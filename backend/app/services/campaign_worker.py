import asyncio
import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import selectinload

from app.config import get_settings
from app.core.phone import to_whatsapp_chat_id
from app.models.campaign import Campaign, CampaignRecipient
from app.services.chat_service import chat_service
from app.services.openwa_client import OpenWAClient

settings = get_settings()
_engine = create_async_engine(settings.database_url, echo=False)
_Session = async_sessionmaker(_engine, class_=AsyncSession, expire_on_commit=False)


async def process_campaign_job(campaign_id: uuid.UUID) -> None:
    """Send campaign messages with rate limiting."""
    async with _Session() as db:
        result = await db.execute(
            select(Campaign)
            .options(selectinload(Campaign.recipients), selectinload(Campaign.connection))
            .where(Campaign.id == campaign_id)
        )
        campaign = result.scalar_one_or_none()
        if not campaign or campaign.status not in ("running",):
            return

        connection = campaign.connection
        if not connection or connection.status != "ready":
            campaign.status = "failed"
            await db.commit()
            return

        client = OpenWAClient()
        delay = 60.0 / settings.campaign_rate_limit_per_minute

        for recipient in campaign.recipients:
            if recipient.status != "pending":
                continue
            if campaign.status != "running":
                break

            try:
                chat_id = to_whatsapp_chat_id(recipient.phone)
                text = recipient.personalized_message or campaign.message
                response = await client.send_text(connection.openwa_session_id, chat_id, text)
                wa_message_id = response.get("messageId") or response.get("id") or f"local_{uuid.uuid4()}"
                recipient.status = "sent"
                recipient.message_id = wa_message_id
                recipient.sent_at = datetime.now(UTC)
                campaign.sent_count += 1
                campaign.pending_count = max(0, campaign.pending_count - 1)

                await chat_service.record_outbound_message(
                    db,
                    connection,
                    campaign.user_id,
                    chat_id,
                    text,
                    wa_message_id,
                    recipient_name=recipient.name,
                    recipient_phone=recipient.phone,
                    campaign_id=campaign.id,
                    status="sent",
                )
            except Exception as exc:
                recipient.status = "failed"
                recipient.error = str(exc)[:500]
                campaign.failed_count += 1
                campaign.pending_count = max(0, campaign.pending_count - 1)

            await db.commit()
            await asyncio.sleep(delay)

        if campaign.pending_count == 0:
            campaign.status = "completed"
            campaign.completed_at = datetime.now(UTC)
            await db.commit()


async def enqueue_campaign(campaign_id: uuid.UUID) -> None:
    """Queue campaign for processing — Redis worker or in-process fallback."""
    if settings.redis_enabled:
        from arq import create_pool
        from arq.connections import RedisSettings

        redis = await create_pool(RedisSettings.from_dsn(settings.redis_url))
        await redis.enqueue_job("process_campaign", str(campaign_id))
        await redis.close()
    else:
        asyncio.create_task(process_campaign_job(campaign_id))
