from fastapi import APIRouter

from app.api.v1 import auth, campaigns, chats, contacts, external, stats, webhooks, whatsapp

router = APIRouter(prefix="/api/v1")

router.include_router(auth.router, prefix="/auth", tags=["Auth"])
router.include_router(whatsapp.router, prefix="/whatsapp", tags=["WhatsApp"])
router.include_router(contacts.router, prefix="/contacts", tags=["Contacts"])
router.include_router(campaigns.router, prefix="/campaigns", tags=["Campaigns"])
router.include_router(chats.router, prefix="/chats", tags=["Chats"])
router.include_router(stats.router, prefix="/stats", tags=["Statistics"])
router.include_router(webhooks.router, prefix="/webhooks", tags=["Webhooks"])
router.include_router(external.router, prefix="/external", tags=["External API"])
