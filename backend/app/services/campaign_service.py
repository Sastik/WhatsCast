import re
import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import get_settings
from app.core.phone import normalize_phone
from app.models.campaign import Campaign, CampaignRecipient
from app.models.contact import Contact
from app.models.whatsapp_connection import WhatsAppConnection

settings = get_settings()


def personalize_message(template: str, name: str | None = None, phone: str | None = None) -> str:
    result = template
    display_name = (name or "").strip() or (phone or "there")
    result = result.replace("{{name}}", display_name)
    if phone:
        result = result.replace("{{phone}}", phone)
    return result


class CampaignService:
    async def create_campaign(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        name: str,
        connection_id: uuid.UUID,
        message: str,
        phones: list[str] | None = None,
        contact_ids: list[uuid.UUID] | None = None,
    ) -> Campaign:
        conn_result = await db.execute(
            select(WhatsAppConnection).where(
                WhatsAppConnection.id == connection_id,
                WhatsAppConnection.user_id == user_id,
            )
        )
        connection = conn_result.scalar_one_or_none()
        if not connection:
            raise ValueError("WhatsApp connection not found")
        if connection.status != "ready":
            raise ValueError("WhatsApp connection is not ready")

        recipients_data: list[tuple[str, str | None]] = []

        if contact_ids:
            result = await db.execute(
                select(Contact).where(Contact.user_id == user_id, Contact.id.in_(contact_ids))
            )
            for contact in result.scalars().all():
                recipients_data.append((contact.phone, contact.name))

        if phones:
            for phone in phones:
                normalized = normalize_phone(phone)
                if normalized:
                    recipients_data.append((normalized, None))

        seen: set[str] = set()
        unique_recipients: list[tuple[str, str | None]] = []
        for phone, name in recipients_data:
            if phone not in seen:
                seen.add(phone)
                unique_recipients.append((phone, name))

        if not unique_recipients:
            raise ValueError("No valid recipients provided")
        if len(unique_recipients) > settings.max_recipients_per_campaign:
            raise ValueError(f"Maximum {settings.max_recipients_per_campaign} recipients allowed")

        campaign = Campaign(
            user_id=user_id,
            connection_id=connection_id,
            name=name,
            message=message,
            status="draft",
            total_recipients=len(unique_recipients),
            pending_count=len(unique_recipients),
        )
        db.add(campaign)
        await db.flush()

        for phone, name in unique_recipients:
            db.add(
                CampaignRecipient(
                    campaign_id=campaign.id,
                    phone=phone,
                    name=name,
                    personalized_message=personalize_message(message, name, phone),
                    status="pending",
                )
            )
        await db.flush()
        return campaign

    async def start_campaign(self, db: AsyncSession, campaign: Campaign) -> Campaign:
        if campaign.status not in ("draft", "paused"):
            raise ValueError(f"Cannot start campaign in status: {campaign.status}")
        campaign.status = "running"
        campaign.started_at = datetime.now(UTC)
        await db.flush()
        return campaign

    async def get_campaign(
        self, db: AsyncSession, user_id: uuid.UUID, campaign_id: uuid.UUID
    ) -> Campaign | None:
        result = await db.execute(
            select(Campaign)
            .options(selectinload(Campaign.recipients))
            .where(Campaign.id == campaign_id, Campaign.user_id == user_id)
        )
        return result.scalar_one_or_none()

    async def list_campaigns(self, db: AsyncSession, user_id: uuid.UUID) -> list[Campaign]:
        result = await db.execute(
            select(Campaign).where(Campaign.user_id == user_id).order_by(Campaign.created_at.desc())
        )
        return list(result.scalars().all())

    def progress(self, campaign: Campaign) -> dict:
        total = campaign.total_recipients or 1
        done = campaign.sent_count + campaign.failed_count
        return {
            "id": campaign.id,
            "name": campaign.name,
            "status": campaign.status,
            "total": campaign.total_recipients,
            "sent": campaign.sent_count,
            "delivered": campaign.delivered_count,
            "failed": campaign.failed_count,
            "pending": campaign.pending_count,
            "progress_percent": round((done / total) * 100, 1),
        }


campaign_service = CampaignService()
