import re
import secrets
import uuid
from datetime import UTC, datetime

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.core.openwa_utils import session_phone
from app.models.campaign import Campaign
from app.models.chat import Chat
from app.models.whatsapp_connection import WhatsAppConnection
from app.services.openwa_client import openwa_client

settings = get_settings()


def sanitize_session_name(name: str, user_id: uuid.UUID) -> str:
    base = re.sub(r"[^a-zA-Z0-9-]", "-", name.lower())[:30]
    suffix = str(user_id).replace("-", "")[:8]
    return f"{base}-{suffix}"[:50]


class WhatsAppService:
    async def create_connection(
        self, db: AsyncSession, user_id: uuid.UUID, name: str
    ) -> WhatsAppConnection:
        session_name = sanitize_session_name(name, user_id)
        openwa_session = await openwa_client.create_session(session_name)

        connection = WhatsAppConnection(
            user_id=user_id,
            name=name,
            openwa_session_id=openwa_session["id"],
            status=openwa_session.get("status", "created"),
        )
        db.add(connection)
        await db.flush()
        return connection

    async def start_connection(self, db: AsyncSession, connection: WhatsAppConnection) -> WhatsAppConnection:
        if not connection.openwa_session_id:
            raise ValueError("Connection has no OpenWA session")
        result = await openwa_client.start_session(connection.openwa_session_id)
        connection.status = result.get("status", "initializing")
        connection.updated_at = datetime.now(UTC)
        return connection

    async def get_qr(self, db: AsyncSession, connection: WhatsAppConnection) -> tuple[str | None, str]:
        if not connection.openwa_session_id:
            return None, connection.status
        try:
            qr_data = await openwa_client.get_qr(connection.openwa_session_id)
            connection.qr_code = qr_data.get("qrCode")
            connection.status = qr_data.get("status", connection.status)
        except Exception:
            session = await openwa_client.get_session(connection.openwa_session_id)
            connection.status = session.get("status", connection.status)
            if session.get("status") == "ready":
                connection.phone_number = session_phone(session) or connection.phone_number
                connection.qr_code = None
        connection.updated_at = datetime.now(UTC)
        return connection.qr_code, connection.status

    async def sync_status(self, db: AsyncSession, connection: WhatsAppConnection) -> WhatsAppConnection:
        if not connection.openwa_session_id:
            return connection
        session = await openwa_client.get_session(connection.openwa_session_id)
        connection.status = session.get("status", connection.status)
        connection.phone_number = session_phone(session) or connection.phone_number
        if session.get("lastActive"):
            try:
                connection.last_active_at = datetime.fromisoformat(
                    session["lastActive"].replace("Z", "+00:00")
                )
            except (ValueError, TypeError):
                pass
        if connection.status == "ready" and not connection.webhook_id:
            await self._register_webhook(db, connection)
        connection.updated_at = datetime.now(UTC)
        return connection

    async def _register_webhook(self, db: AsyncSession, connection: WhatsAppConnection) -> None:
        base = settings.webhook_public_url.rstrip("/")
        webhook_url = f"{base}/api/v1/webhooks/openwa/{connection.id}"
        secret = secrets.token_hex(32)
        try:
            webhook = await openwa_client.create_webhook(
                connection.openwa_session_id,
                webhook_url,
                [
                    "message.received",
                    "message.ack",
                    "message.failed",
                    "session.status",
                    "session.authenticated",
                ],
                secret,
            )
            connection.webhook_id = webhook.get("id")
        except Exception:
            pass

    async def disconnect(self, db: AsyncSession, connection: WhatsAppConnection) -> None:
        if connection.openwa_session_id:
            try:
                await openwa_client.stop_session(connection.openwa_session_id)
            except Exception:
                pass
        connection.status = "disconnected"
        connection.updated_at = datetime.now(UTC)

    async def delete_connection(self, db: AsyncSession, connection: WhatsAppConnection) -> None:
        if connection.openwa_session_id:
            try:
                await openwa_client.stop_session(connection.openwa_session_id)
            except Exception:
                pass
            try:
                await openwa_client.delete_session(connection.openwa_session_id)
            except Exception:
                pass
        # Delete dependents first — connection_id on campaigns is NOT NULL, so ORM
        # must not try to nullify it when removing the connection row.
        await db.execute(delete(Campaign).where(Campaign.connection_id == connection.id))
        await db.execute(delete(Chat).where(Chat.connection_id == connection.id))
        await db.delete(connection)

    async def get_user_connection(
        self, db: AsyncSession, user_id: uuid.UUID, connection_id: uuid.UUID
    ) -> WhatsAppConnection | None:
        result = await db.execute(
            select(WhatsAppConnection).where(
                WhatsAppConnection.id == connection_id,
                WhatsAppConnection.user_id == user_id,
            )
        )
        return result.scalar_one_or_none()


whatsapp_service = WhatsAppService()
