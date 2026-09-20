import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user
from app.core.phone import normalize_phone
from app.database import get_db
from app.models.user import User
from app.schemas.chat import ChatDetail, ChatListItem, ComposeMessageRequest, MessageResponse, SendMessageRequest
from app.services.chat_service import chat_service
from app.services.whatsapp_service import whatsapp_service

router = APIRouter()


@router.get("", response_model=list[ChatListItem])
async def list_chats(
    connection_id: uuid.UUID | None = Query(None),
    campaign_id: uuid.UUID | None = Query(None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await chat_service.list_chats(db, user.id, connection_id, campaign_id)


@router.post("/sync/{connection_id}")
async def sync_chats(
    connection_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    connection = await whatsapp_service.get_user_connection(db, user.id, connection_id)
    if not connection:
        raise HTTPException(status_code=404, detail="Connection not found")
    count = await chat_service.sync_chats_from_openwa(db, connection)
    return {"synced": count}


@router.post("/compose", response_model=ChatDetail, status_code=status.HTTP_201_CREATED)
async def compose_message(
    data: ComposeMessageRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    connection = await whatsapp_service.get_user_connection(db, user.id, data.connection_id)
    if not connection:
        raise HTTPException(status_code=404, detail="Connection not found")
    if not normalize_phone(data.phone):
        raise HTTPException(status_code=400, detail="Invalid phone number")
    try:
        chat, _message = await chat_service.send_to_phone(
            db, user.id, connection, data.phone, data.text, data.contact_name
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return ChatDetail(
        id=chat.id,
        chat_id=chat.chat_id,
        name=chat.name,
        phone=chat.phone,
        is_group=chat.is_group,
        messages=[MessageResponse.model_validate(m) for m in chat.messages],
    )


@router.get("/{chat_id}", response_model=ChatDetail)
async def get_chat(
    chat_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    chat = await chat_service.get_chat_with_messages(db, user.id, chat_id)
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")
    return ChatDetail(
        id=chat.id,
        chat_id=chat.chat_id,
        name=chat.name,
        phone=chat.phone,
        is_group=chat.is_group,
        messages=[MessageResponse.model_validate(m) for m in chat.messages],
    )


@router.post("/{chat_id}/messages", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
async def send_message(
    chat_id: uuid.UUID,
    data: SendMessageRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        message = await chat_service.send_message(db, user.id, chat_id, data.text)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return message
