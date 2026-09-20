"""Public API for third-party platform integrations."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_user_from_api_key
from app.database import get_db
from app.models.user import User
from app.schemas.campaign import CampaignCreate, CampaignProgress, CampaignResponse
from app.schemas.contact import ContactCreate, ContactResponse
from app.schemas.whatsapp import ConnectionCreate, ConnectionResponse, QRResponse
from app.services.campaign_service import campaign_service
from app.services.contact_service import contact_service
from app.services.whatsapp_service import whatsapp_service
from app.services.campaign_worker import enqueue_campaign

router = APIRouter()


class ExternalSendRequest(BaseModel):
    connection_id: uuid.UUID
    phones: list[str] = Field(min_length=1)
    message: str = Field(min_length=1, max_length=4096)
    campaign_name: str = "API Campaign"


@router.get("/health")
async def health():
    return {"status": "ok", "service": "WhatsApp SaaS Gateway API"}


@router.post("/whatsapp/connect", response_model=ConnectionResponse, status_code=status.HTTP_201_CREATED)
async def external_connect(
    data: ConnectionCreate,
    user: User = Depends(get_user_from_api_key),
    db: AsyncSession = Depends(get_db),
):
    connection = await whatsapp_service.create_connection(db, user.id, data.name)
    connection = await whatsapp_service.start_connection(db, connection)
    return connection


@router.get("/whatsapp/{connection_id}/qr", response_model=QRResponse)
async def external_qr(
    connection_id: uuid.UUID,
    user: User = Depends(get_user_from_api_key),
    db: AsyncSession = Depends(get_db),
):
    connection = await whatsapp_service.get_user_connection(db, user.id, connection_id)
    if not connection:
        raise HTTPException(status_code=404, detail="Connection not found")
    qr_code, _ = await whatsapp_service.get_qr(db, connection)
    await whatsapp_service.sync_status(db, connection)
    return QRResponse(qr_code=qr_code, status=connection.status)


@router.get("/whatsapp/{connection_id}/status", response_model=ConnectionResponse)
async def external_status(
    connection_id: uuid.UUID,
    user: User = Depends(get_user_from_api_key),
    db: AsyncSession = Depends(get_db),
):
    connection = await whatsapp_service.get_user_connection(db, user.id, connection_id)
    if not connection:
        raise HTTPException(status_code=404, detail="Connection not found")
    connection = await whatsapp_service.sync_status(db, connection)
    return connection


@router.post("/contacts", response_model=ContactResponse, status_code=status.HTTP_201_CREATED)
async def external_create_contact(
    data: ContactCreate,
    user: User = Depends(get_user_from_api_key),
    db: AsyncSession = Depends(get_db),
):
    contact = await contact_service.create_contact(db, user.id, data.phone, data.name)
    if not contact:
        raise HTTPException(status_code=400, detail="Invalid or duplicate phone")
    return contact


@router.post("/campaigns", response_model=CampaignResponse, status_code=status.HTTP_201_CREATED)
async def external_create_campaign(
    data: CampaignCreate,
    user: User = Depends(get_user_from_api_key),
    db: AsyncSession = Depends(get_db),
):
    try:
        campaign = await campaign_service.create_campaign(
            db, user.id, data.name, data.connection_id, data.message,
            phones=data.phones, contact_ids=data.contact_ids,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return campaign


@router.post("/campaigns/{campaign_id}/start", response_model=CampaignResponse)
async def external_start_campaign(
    campaign_id: uuid.UUID,
    user: User = Depends(get_user_from_api_key),
    db: AsyncSession = Depends(get_db),
):
    campaign = await campaign_service.get_campaign(db, user.id, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    campaign = await campaign_service.start_campaign(db, campaign)
    await enqueue_campaign(campaign.id)
    return campaign


@router.get("/campaigns/{campaign_id}/progress", response_model=CampaignProgress)
async def external_campaign_progress(
    campaign_id: uuid.UUID,
    user: User = Depends(get_user_from_api_key),
    db: AsyncSession = Depends(get_db),
):
    campaign = await campaign_service.get_campaign(db, user.id, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return campaign_service.progress(campaign)


@router.post("/send", response_model=CampaignResponse)
async def external_quick_send(
    data: ExternalSendRequest,
    user: User = Depends(get_user_from_api_key),
    db: AsyncSession = Depends(get_db),
):
    """One-shot: create and start a campaign in a single call."""
    try:
        campaign = await campaign_service.create_campaign(
            db, user.id, data.campaign_name, data.connection_id, data.message, phones=data.phones
        )
        campaign = await campaign_service.start_campaign(db, campaign)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    await enqueue_campaign(campaign.id)
    return campaign
