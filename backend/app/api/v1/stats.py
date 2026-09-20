from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user
from app.database import get_db
from app.models.campaign import Campaign, CampaignRecipient
from app.models.chat import Chat, Message
from app.models.contact import Contact
from app.models.user import User
from app.models.whatsapp_connection import WhatsAppConnection

router = APIRouter()


@router.get("/dashboard")
async def dashboard_stats(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    connections = await db.scalar(
        select(func.count()).select_from(WhatsAppConnection).where(WhatsAppConnection.user_id == user.id)
    )
    active_connections = await db.scalar(
        select(func.count())
        .select_from(WhatsAppConnection)
        .where(WhatsAppConnection.user_id == user.id, WhatsAppConnection.status == "ready")
    )
    contacts = await db.scalar(
        select(func.count()).select_from(Contact).where(Contact.user_id == user.id)
    )
    campaigns = await db.scalar(
        select(func.count()).select_from(Campaign).where(Campaign.user_id == user.id)
    )
    total_sent = await db.scalar(
        select(func.coalesce(func.sum(Campaign.sent_count), 0)).where(Campaign.user_id == user.id)
    )
    total_delivered = await db.scalar(
        select(func.coalesce(func.sum(Campaign.delivered_count), 0)).where(Campaign.user_id == user.id)
    )
    total_failed = await db.scalar(
        select(func.coalesce(func.sum(Campaign.failed_count), 0)).where(Campaign.user_id == user.id)
    )
    chats = await db.scalar(select(func.count()).select_from(Chat).where(Chat.user_id == user.id))
    messages = await db.scalar(
        select(func.count()).select_from(Message).join(Chat).where(Chat.user_id == user.id)
    )

    recent_campaigns = await db.execute(
        select(Campaign)
        .where(Campaign.user_id == user.id)
        .order_by(Campaign.created_at.desc())
        .limit(5)
    )

    return {
        "connections": connections or 0,
        "active_connections": active_connections or 0,
        "contacts": contacts or 0,
        "campaigns": campaigns or 0,
        "total_sent": total_sent or 0,
        "total_delivered": total_delivered or 0,
        "total_failed": total_failed or 0,
        "delivery_rate": round((total_delivered or 0) / max(total_sent or 1, 1) * 100, 1),
        "chats": chats or 0,
        "messages": messages or 0,
        "recent_campaigns": [
            {
                "id": str(c.id),
                "name": c.name,
                "status": c.status,
                "sent": c.sent_count,
                "total": c.total_recipients,
            }
            for c in recent_campaigns.scalars().all()
        ],
    }
