import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class CampaignCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    connection_id: uuid.UUID
    message: str = Field(min_length=1, max_length=4096)
    phones: list[str] | None = None
    contact_ids: list[uuid.UUID] | None = None


class CampaignResponse(BaseModel):
    id: uuid.UUID
    name: str
    message: str
    status: str
    connection_id: uuid.UUID
    total_recipients: int
    sent_count: int
    delivered_count: int
    failed_count: int
    pending_count: int
    started_at: datetime | None
    completed_at: datetime | None
    created_at: datetime

    model_config = {"from_attributes": True}


class CampaignProgress(BaseModel):
    id: uuid.UUID
    name: str
    status: str
    total: int
    sent: int
    delivered: int
    failed: int
    pending: int
    progress_percent: float
