import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class ConnectionCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)


class ConnectionResponse(BaseModel):
    id: uuid.UUID
    name: str
    phone_number: str | None
    status: str
    last_active_at: datetime | None
    created_at: datetime

    model_config = {"from_attributes": True}


class QRResponse(BaseModel):
    qr_code: str | None
    status: str
