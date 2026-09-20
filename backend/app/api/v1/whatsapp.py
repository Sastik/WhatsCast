import uuid

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user
from app.core.exceptions import OpenWANotAvailableError
from app.database import get_db
from app.models.user import User
from app.models.whatsapp_connection import WhatsAppConnection
from app.schemas.whatsapp import ConnectionCreate, ConnectionResponse, QRResponse
from app.services.openwa_client import openwa_client
from app.services.whatsapp_service import whatsapp_service

router = APIRouter()


def _handle_openwa_error(exc: Exception) -> HTTPException:
    if isinstance(exc, OpenWANotAvailableError):
        return HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        )
    if isinstance(exc, httpx.HTTPStatusError):
        return HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"WhatsApp gateway error: {exc}",
        )
    return HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc))


@router.get("/gateway-status")
async def gateway_status():
    available = await openwa_client.is_available()
    return {
        "available": available,
        "url": openwa_client.base_url,
        "message": "Ready" if available else "Start OpenWA: docker compose -f docker-compose.dev.yml up -d",
    }


@router.post("/connect", response_model=ConnectionResponse, status_code=status.HTTP_201_CREATED)
async def connect_whatsapp(
    data: ConnectionCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        connection = await whatsapp_service.create_connection(db, user.id, data.name)
        connection = await whatsapp_service.start_connection(db, connection)
        return connection
    except (OpenWANotAvailableError, httpx.HTTPStatusError) as exc:
        raise _handle_openwa_error(exc) from exc


@router.get("/connections", response_model=list[ConnectionResponse])
async def list_connections(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(WhatsAppConnection)
        .where(WhatsAppConnection.user_id == user.id)
        .order_by(WhatsAppConnection.created_at.desc())
    )
    connections = list(result.scalars().all())
    if await openwa_client.is_available():
        for conn in connections:
            try:
                await whatsapp_service.sync_status(db, conn)
            except (OpenWANotAvailableError, httpx.HTTPStatusError):
                break
    return connections


@router.get("/connections/{connection_id}/qr", response_model=QRResponse)
async def get_qr_code(
    connection_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    connection = await whatsapp_service.get_user_connection(db, user.id, connection_id)
    if not connection:
        raise HTTPException(status_code=404, detail="Connection not found")
    try:
        if connection.status in ("created", "disconnected"):
            connection = await whatsapp_service.start_connection(db, connection)
        qr_code, _ = await whatsapp_service.get_qr(db, connection)
        await whatsapp_service.sync_status(db, connection)
        return QRResponse(qr_code=qr_code, status=connection.status)
    except (OpenWANotAvailableError, httpx.HTTPStatusError) as exc:
        raise _handle_openwa_error(exc) from exc


@router.get("/connections/{connection_id}/status", response_model=ConnectionResponse)
async def get_connection_status(
    connection_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    connection = await whatsapp_service.get_user_connection(db, user.id, connection_id)
    if not connection:
        raise HTTPException(status_code=404, detail="Connection not found")
    try:
        connection = await whatsapp_service.sync_status(db, connection)
    except (OpenWANotAvailableError, httpx.HTTPStatusError) as exc:
        raise _handle_openwa_error(exc) from exc
    return connection


@router.post("/connections/{connection_id}/disconnect", response_model=ConnectionResponse)
async def disconnect_whatsapp(
    connection_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    connection = await whatsapp_service.get_user_connection(db, user.id, connection_id)
    if not connection:
        raise HTTPException(status_code=404, detail="Connection not found")
    await whatsapp_service.disconnect(db, connection)
    return connection


@router.delete("/connections/{connection_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_connection(
    connection_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    connection = await whatsapp_service.get_user_connection(db, user.id, connection_id)
    if not connection:
        raise HTTPException(status_code=404, detail="Connection not found")
    await whatsapp_service.delete_connection(db, connection)
