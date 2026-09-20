import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.contact import ContactCreate, ContactImportResult, ContactResponse
from app.services.contact_service import contact_service

router = APIRouter()


class BulkPhonesRequest(BaseModel):
    phones: list[str] = Field(min_length=1)


@router.get("", response_model=list[ContactResponse])
async def list_contacts(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await contact_service.list_contacts(db, user.id)


@router.post("", response_model=ContactResponse, status_code=status.HTTP_201_CREATED)
async def create_contact(
    data: ContactCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    contact = await contact_service.create_contact(db, user.id, data.phone, data.name)
    if not contact:
        raise HTTPException(status_code=400, detail="Invalid or duplicate phone number")
    return contact


@router.post("/import/file", response_model=ContactImportResult)
async def import_contacts_file(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename required")
    content = await file.read()
    try:
        df = await contact_service.parse_file(content, file.filename)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to parse file: {exc}") from exc
    imported, skipped, errors = await contact_service.import_from_dataframe(db, user.id, df)
    return ContactImportResult(imported=imported, skipped=skipped, errors=errors[:50])


@router.post("/import/phones", response_model=ContactImportResult)
async def import_contacts_phones(
    data: BulkPhonesRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    imported, skipped, errors = await contact_service.import_phones_list(db, user.id, data.phones)
    return ContactImportResult(imported=imported, skipped=skipped, errors=errors[:50])
