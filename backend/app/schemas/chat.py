import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class ChatListItem(BaseModel):
    id: uuid.UUID
    chat_id: str
    name: str | None
    phone: str | None
    is_group: bool
    unread_count: int
    last_message_at: datetime | None
    last_message_preview: str | None

    model_config = {"from_attributes": True}


class MessageResponse(BaseModel):
    id: uuid.UUID
    wa_message_id: str
    direction: str
    body: str | None
    message_type: str
    status: str
    timestamp: datetime

    model_config = {"from_attributes": True}


class ChatDetail(BaseModel):
    id: uuid.UUID
    chat_id: str
    name: str | None
    phone: str | None
    is_group: bool
    messages: list[MessageResponse]


class SendMessageRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4096)


class ComposeMessageRequest(BaseModel):
    connection_id: uuid.UUID
    phone: str = Field(min_length=8, max_length=20)
    text: str = Field(min_length=1, max_length=4096)
    contact_name: str | None = None
