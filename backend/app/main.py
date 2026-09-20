import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import router as v1_router
from app.config import get_settings
from app.database import Base, engine
from app.services.openwa_client import openwa_client

logger = logging.getLogger("wpsaas")
settings = get_settings()


async def _ensure_schema() -> None:
    from sqlalchemy import text

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.execute(
            text(
                "ALTER TABLE chats ADD COLUMN IF NOT EXISTS campaign_id UUID "
                "REFERENCES campaigns(id) ON DELETE SET NULL"
            )
        )
        await conn.execute(
            text(
                "ALTER TABLE messages ADD COLUMN IF NOT EXISTS campaign_id UUID "
                "REFERENCES campaigns(id) ON DELETE SET NULL"
            )
        )


@asynccontextmanager
async def lifespan(app: FastAPI):
    await _ensure_schema()

    if await openwa_client.is_available():
        logger.info("OpenWA gateway connected at %s", settings.openwa_base_url)
    else:
        logger.warning(
            "OpenWA gateway NOT reachable at %s — "
            "run: docker compose -f docker-compose.dev.yml up -d",
            settings.openwa_base_url,
        )

    yield

    await openwa_client.close()
    await engine.dispose()


app = FastAPI(
    title=settings.app_name,
    description="WhatsApp SaaS Gateway - Connect, Campaign, Chat & External API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(v1_router)


@app.get("/health")
async def health():
    openwa_ok = await openwa_client.is_available()
    return {
        "status": "healthy" if openwa_ok else "degraded",
        "service": settings.app_name,
        "openwa": {
            "reachable": openwa_ok,
            "url": settings.openwa_base_url,
        },
        "database": settings.database_url.split("@")[-1],
    }
