import io
import uuid

import pandas as pd
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.phone import normalize_phone
from app.models.contact import Contact


class ContactService:
    async def create_contact(
        self, db: AsyncSession, user_id: uuid.UUID, phone: str, name: str | None = None
    ) -> Contact | None:
        normalized = normalize_phone(phone)
        if not normalized:
            return None
        existing = await db.execute(
            select(Contact).where(Contact.user_id == user_id, Contact.phone == normalized)
        )
        if existing.scalar_one_or_none():
            return None
        contact = Contact(user_id=user_id, phone=normalized, name=name)
        db.add(contact)
        await db.flush()
        return contact

    async def import_from_dataframe(
        self, db: AsyncSession, user_id: uuid.UUID, df: pd.DataFrame
    ) -> tuple[int, int, list[str]]:
        imported = 0
        skipped = 0
        errors: list[str] = []

        phone_col = None
        name_col = None
        for col in df.columns:
            lower = str(col).lower().strip()
            if lower in (
                "phone",
                "mobile",
                "number",
                "whatsapp",
                "phone_number",
                "tel",
                "cell",
                "msisdn",
            ):
                phone_col = col
            if lower in ("name", "full_name", "contact_name") and "campaign" not in lower:
                name_col = col
        if phone_col is None:
            phone_col = df.columns[0]
            if name_col is None and len(df.columns) > 1:
                name_col = df.columns[1]

        for idx, row in df.iterrows():
            raw_phone = str(row[phone_col]) if pd.notna(row[phone_col]) else ""
            name = str(row[name_col]).strip() if name_col and pd.notna(row.get(name_col)) else None
            normalized = normalize_phone(raw_phone)
            if not normalized:
                errors.append(f"Row {idx + 2}: invalid phone '{raw_phone}'")
                skipped += 1
                continue
            existing = await db.execute(
                select(Contact).where(Contact.user_id == user_id, Contact.phone == normalized)
            )
            if existing.scalar_one_or_none():
                skipped += 1
                continue
            db.add(Contact(user_id=user_id, phone=normalized, name=name))
            imported += 1
        await db.flush()
        return imported, skipped, errors

    async def parse_file(self, content: bytes, filename: str) -> pd.DataFrame:
        if filename.endswith((".xlsx", ".xls")):
            return pd.read_excel(io.BytesIO(content))
        return pd.read_csv(io.BytesIO(content))

    async def import_phones_list(
        self, db: AsyncSession, user_id: uuid.UUID, phones: list[str]
    ) -> tuple[int, int, list[str]]:
        imported = 0
        skipped = 0
        errors: list[str] = []
        for phone in phones:
            normalized = normalize_phone(phone)
            if not normalized:
                errors.append(f"Invalid phone: {phone}")
                skipped += 1
                continue
            existing = await db.execute(
                select(Contact).where(Contact.user_id == user_id, Contact.phone == normalized)
            )
            if existing.scalar_one_or_none():
                skipped += 1
                continue
            db.add(Contact(user_id=user_id, phone=normalized))
            imported += 1
        await db.flush()
        return imported, skipped, errors

    async def list_contacts(self, db: AsyncSession, user_id: uuid.UUID) -> list[Contact]:
        result = await db.execute(
            select(Contact).where(Contact.user_id == user_id).order_by(Contact.created_at.desc())
        )
        return list(result.scalars().all())


contact_service = ContactService()
