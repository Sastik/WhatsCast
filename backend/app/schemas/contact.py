import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class ContactCreate(BaseModel):
    phone: str
    name: str | None = None
    tags: list[str] = Field(default_factory=list)


class ContactResponse(BaseModel):
    id: uuid.UUID
    phone: str
    name: str | None
    tags: list | None
    created_at: datetime

    model_config = {"from_attributes": True}


class ContactImportResult(BaseModel):
    imported: int
    skipped: int
    errors: list[str]
