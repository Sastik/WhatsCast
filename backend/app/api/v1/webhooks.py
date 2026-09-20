import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.openwa_utils import ack_to_status, inbound_body, inbound_sender_name, session_phone
from app.database import get_db
from app.models.campaign import Campaign, CampaignRecipient
from app.models.chat import Message
from app.models.whatsapp_connection import WhatsAppConnection
from app.services.chat_service import chat_service

router = APIRouter()


async def _update_delivery_status(
    db: AsyncSession, message_id: str, status_val: str
) -> None:
    if status_val in ("delivered", "read"):
        recipient_result = await db.execute(
            select(CampaignRecipient).where(CampaignRecipient.message_id == message_id)
        )
        recipient = recipient_result.scalar_one_or_none()
        if recipient and recipient.status not in ("delivered", "failed"):
            recipient.status = "delivered"
            recipient.delivered_at = datetime.now(UTC)
            campaign_result = await db.execute(
                select(Campaign).where(Campaign.id == recipient.campaign_id)
            )
            campaign = campaign_result.scalar_one_or_none()
            if campaign:
                campaign.delivered_count += 1
    elif status_val == "failed":
        recipient_result = await db.execute(
            select(CampaignRecipient).where(CampaignRecipient.message_id == message_id)
        )
        recipient = recipient_result.scalar_one_or_none()
        if recipient and recipient.status not in ("failed", "delivered"):
            recipient.status = "failed"

    msg_result = await db.execute(select(Message).where(Message.wa_message_id == message_id))
    message = msg_result.scalar_one_or_none()
    if message:
        message.status = status_val


@router.post("/openwa/{connection_id}")
async def openwa_webhook(
    connection_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    payload = await request.json()
    event = payload.get("event") or payload.get("type")
    data = payload.get("data") or payload

    result = await db.execute(
        select(WhatsAppConnection).where(WhatsAppConnection.id == connection_id)
    )
    connection = result.scalar_one_or_none()
    if not connection:
        return {"ok": False}

    if event in ("session.status", "session.authenticated"):
        connection.status = data.get("status", connection.status)
        phone = session_phone(data)
        if phone:
            connection.phone_number = phone

    elif event == "message.received":
        chat_id = data.get("chatId") or data.get("from")
        if chat_id:
            sender_phone = (data.get("from") or chat_id).replace("@c.us", "").replace(
                "@s.whatsapp.net", ""
            )
            chat = await chat_service.get_or_create_chat(
                db,
                connection.user_id,
                connection,
                chat_id,
                name=inbound_sender_name(data),
                phone=sender_phone,
            )
            wa_msg_id = data.get("messageId") or data.get("id") or str(uuid.uuid4())
            existing = await db.execute(
                select(Message).where(Message.chat_id == chat.id, Message.wa_message_id == wa_msg_id)
            )
            if not existing.scalar_one_or_none():
                ts = data.get("timestamp")
                if isinstance(ts, (int, float)):
                    timestamp = datetime.fromtimestamp(ts, tz=UTC)
                else:
                    timestamp = datetime.now(UTC)
                body = inbound_body(data)
                msg = Message(
                    chat_id=chat.id,
                    wa_message_id=wa_msg_id,
                    direction="inbound",
                    body=body,
                    message_type=data.get("type", "text"),
                    status="received",
                    timestamp=timestamp,
                )
                db.add(msg)
                chat.unread_count += 1
                chat.last_message_at = timestamp
                chat.last_message_preview = (body or "")[:500]

    elif event in ("message.ack", "message.status", "message.failed"):
        message_id = data.get("messageId") or data.get("id")
        status_val = ack_to_status(data)
        if event == "message.failed":
            status_val = "failed"
        if message_id and status_val:
            await _update_delivery_status(db, message_id, status_val)

    return {"ok": True}
