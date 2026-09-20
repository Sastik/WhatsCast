import uuid
from datetime import UTC, datetime

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.openwa_utils import ack_to_status, inbound_body, phone_from_chat_id
from app.core.phone import normalize_phone, to_whatsapp_chat_id
from app.models.campaign import CampaignRecipient
from app.models.chat import Chat, Message
from app.models.whatsapp_connection import WhatsAppConnection
from app.services.openwa_client import openwa_client


class ChatService:
    async def list_chats(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        connection_id: uuid.UUID | None = None,
        campaign_id: uuid.UUID | None = None,
    ) -> list[Chat]:
        query = select(Chat).where(Chat.user_id == user_id)
        if connection_id:
            query = query.where(Chat.connection_id == connection_id)
        if campaign_id:
            phones_result = await db.execute(
                select(CampaignRecipient.phone).where(CampaignRecipient.campaign_id == campaign_id)
            )
            phones = [row[0] for row in phones_result.all()]
            if not phones:
                return []
            query = query.where(Chat.phone.in_(phones))
        query = query.order_by(Chat.last_message_at.desc().nullslast(), Chat.created_at.desc())
        result = await db.execute(query)
        return list(result.scalars().all())

    async def get_chat_with_messages(
        self, db: AsyncSession, user_id: uuid.UUID, chat_id: uuid.UUID
    ) -> Chat | None:
        result = await db.execute(
            select(Chat)
            .options(selectinload(Chat.messages))
            .where(Chat.id == chat_id, Chat.user_id == user_id)
        )
        chat = result.scalar_one_or_none()
        if chat:
            await db.execute(update(Chat).where(Chat.id == chat.id).values(unread_count=0))
            chat.unread_count = 0
            chat.messages.sort(key=lambda m: m.timestamp)
        return chat

    async def get_or_create_chat(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        connection: WhatsAppConnection,
        wa_chat_id: str,
        name: str | None = None,
        phone: str | None = None,
        is_group: bool = False,
        campaign_id: uuid.UUID | None = None,
    ) -> Chat:
        resolved_phone = phone or phone_from_chat_id(wa_chat_id)
        if resolved_phone:
            resolved_phone = normalize_phone(resolved_phone) or resolved_phone

        result = await db.execute(
            select(Chat).where(Chat.connection_id == connection.id, Chat.chat_id == wa_chat_id)
        )
        chat = result.scalar_one_or_none()
        if chat:
            if name and (not chat.name or chat.name == chat.phone):
                chat.name = name
            if resolved_phone and not chat.phone:
                chat.phone = resolved_phone
            if campaign_id and not chat.campaign_id:
                chat.campaign_id = campaign_id
            return chat

        chat = Chat(
            user_id=user_id,
            connection_id=connection.id,
            chat_id=wa_chat_id,
            name=name or resolved_phone,
            phone=resolved_phone,
            is_group=is_group,
            campaign_id=campaign_id,
        )
        db.add(chat)
        await db.flush()
        return chat

    async def record_outbound_message(
        self,
        db: AsyncSession,
        connection: WhatsAppConnection,
        user_id: uuid.UUID,
        wa_chat_id: str,
        text: str,
        wa_message_id: str,
        *,
        recipient_name: str | None = None,
        recipient_phone: str | None = None,
        campaign_id: uuid.UUID | None = None,
        status: str = "sent",
    ) -> Message:
        chat = await self.get_or_create_chat(
            db,
            user_id,
            connection,
            wa_chat_id,
            name=recipient_name,
            phone=recipient_phone or phone_from_chat_id(wa_chat_id),
            campaign_id=campaign_id,
        )
        now = datetime.now(UTC)
        message = Message(
            chat_id=chat.id,
            wa_message_id=wa_message_id,
            direction="outbound",
            body=text,
            message_type="text",
            status=status,
            timestamp=now,
            campaign_id=campaign_id,
        )
        db.add(message)
        chat.last_message_at = now
        chat.last_message_preview = text[:500]
        await db.flush()
        return message

    async def send_message(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        chat_uuid: uuid.UUID,
        text: str,
    ) -> Message:
        result = await db.execute(
            select(Chat)
            .options(selectinload(Chat.connection))
            .where(Chat.id == chat_uuid, Chat.user_id == user_id)
        )
        chat = result.scalar_one_or_none()
        if not chat:
            raise ValueError("Chat not found")
        connection = chat.connection
        if not connection or connection.status != "ready":
            raise ValueError("WhatsApp connection not ready")

        wa_response = await openwa_client.send_text(connection.openwa_session_id, chat.chat_id, text)
        wa_message_id = wa_response.get("messageId") or wa_response.get("id") or f"local_{uuid.uuid4()}"
        return await self.record_outbound_message(
            db,
            connection,
            user_id,
            chat.chat_id,
            text,
            wa_message_id,
            recipient_name=chat.name,
            recipient_phone=chat.phone,
            campaign_id=chat.campaign_id,
        )

    async def send_to_phone(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        connection: WhatsAppConnection,
        phone: str,
        text: str,
        contact_name: str | None = None,
    ) -> tuple[Chat, Message]:
        if connection.status != "ready":
            raise ValueError("WhatsApp connection not ready")
        normalized = normalize_phone(phone)
        if not normalized:
            raise ValueError("Invalid phone number")
        wa_chat_id = to_whatsapp_chat_id(normalized)
        wa_response = await openwa_client.send_text(connection.openwa_session_id, wa_chat_id, text)
        wa_message_id = wa_response.get("messageId") or wa_response.get("id") or f"local_{uuid.uuid4()}"
        message = await self.record_outbound_message(
            db,
            connection,
            user_id,
            wa_chat_id,
            text,
            wa_message_id,
            recipient_name=contact_name,
            recipient_phone=normalized,
        )
        chat = await self.get_chat_with_messages(db, user_id, message.chat_id)
        if not chat:
            raise ValueError("Failed to load chat")
        return chat, message

    async def _upsert_message_from_openwa(
        self, db: AsyncSession, chat: Chat, wa_msg: dict
    ) -> None:
        wa_msg_id = wa_msg.get("id") or wa_msg.get("messageId")
        if not wa_msg_id:
            return
        existing = await db.execute(
            select(Message).where(Message.chat_id == chat.id, Message.wa_message_id == wa_msg_id)
        )
        if existing.scalar_one_or_none():
            return

        ts = wa_msg.get("timestamp")
        if isinstance(ts, (int, float)):
            timestamp = datetime.fromtimestamp(ts, tz=UTC)
        else:
            timestamp = datetime.now(UTC)

        from_me = wa_msg.get("fromMe", wa_msg.get("from_me", False))
        direction = "outbound" if from_me else "inbound"
        status = ack_to_status(wa_msg) or ("sent" if from_me else "received")

        body = wa_msg.get("body") or wa_msg.get("text") or wa_msg.get("content")
        msg = Message(
            chat_id=chat.id,
            wa_message_id=wa_msg_id,
            direction=direction,
            body=body,
            message_type=wa_msg.get("type", "text"),
            status=status,
            timestamp=timestamp,
        )
        db.add(msg)
        if not chat.last_message_at or timestamp >= chat.last_message_at:
            chat.last_message_at = timestamp
            chat.last_message_preview = (body or "")[:500]

    async def sync_chats_from_openwa(
        self, db: AsyncSession, connection: WhatsAppConnection
    ) -> int:
        if not connection.openwa_session_id or connection.status != "ready":
            return 0
        wa_chats = await openwa_client.get_chats(connection.openwa_session_id)
        synced = 0
        for wa_chat in wa_chats:
            chat_id = wa_chat.get("id") or wa_chat.get("chatId")
            if not chat_id:
                continue
            phone = phone_from_chat_id(chat_id) or wa_chat.get("phone")
            chat = await self.get_or_create_chat(
                db,
                connection.user_id,
                connection,
                chat_id,
                name=wa_chat.get("name"),
                phone=phone,
                is_group=wa_chat.get("isGroup", False),
            )
            if wa_chat.get("name") and not chat.is_group:
                chat.name = wa_chat.get("name")

            try:
                wa_messages = await openwa_client.get_messages(
                    connection.openwa_session_id, chat_id, limit=30
                )
                for wa_msg in wa_messages:
                    await self._upsert_message_from_openwa(db, chat, wa_msg)
            except Exception:
                pass

            synced += 1
        return synced


chat_service = ChatService()
