# WhatsApp SaaS Gateway

A multi-tenant WhatsApp messaging platform built with **FastAPI + React + OpenWA**.

Connect WhatsApp via QR code, import contacts, send bulk campaigns, track engagement, chat in a WhatsApp-like UI, and integrate via a public REST API.

## Architecture

```
React Dashboard (Tailwind CSS + TypeScript)
        │
        ▼
FastAPI Backend (Python)
   ├── PostgreSQL (users, campaigns, chats, contacts)
   ├── Redis + ARQ Worker (bulk message queue)
   └── OpenWA Gateway (WhatsApp sessions, QR, messaging)
```

## Features

- **QR Connect** — Link any WhatsApp account in seconds
- **Bulk Campaigns** — CSV/Excel import, paste numbers, personalized messages (`{{name}}`)
- **Engagement Stats** — Sent, delivered, failed tracking with live progress
- **Chat UI** — WhatsApp-style conversation list and messaging window
- **External API** — API keys for third-party platform integrations

## Quick Start (Dev Demo — no Redis needed)

Fastest way to demo locally:

```bash
# 1. Start Postgres + OpenWA only (creates DB 'wpsaas' automatically)
./scripts/dev-start.sh

# 2. Backend (new terminal)
cd backend && source .venv/bin/activate
pip install -r requirements.txt   # first time only
uvicorn app.main:app --reload --port 8000

# 3. Frontend (new terminal)
cd frontend && npm install && npm run dev
```

Open http://localhost:5173 — register, connect WhatsApp via QR, send a campaign.

**Dev `.env` settings:**
- `DATABASE_URL=postgresql+asyncpg://wpsaas:wpsaas_secret@localhost:5433/wpsaas`
- `REDIS_ENABLED=false` — campaigns run in-process, no Redis/worker needed

### Prerequisites

- Docker & Docker Compose (for Postgres + OpenWA)
- Node.js 20+ (for local frontend dev)
- Python 3.12+ (for local backend dev)

### Run with Docker (full stack)

```bash
cp .env.example .env
docker compose up -d
```

Services:
- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/docs
- OpenWA: http://localhost:2785

### Local Development

**Backend:**
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Worker:**
```bash
python -m app.worker
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

**Start OpenWA separately:**
```bash
docker compose up -d openwa postgres redis
```

## External API

Generate an API key from Settings → API Keys, then:

```bash
# Connect WhatsApp
curl -X POST http://localhost:8000/api/v1/external/whatsapp/connect \
  -H "X-API-Key: wps_your_key" \
  -H "Content-Type: application/json" \
  -d '{"name": "My Integration"}'

# Get QR code
curl http://localhost:8000/api/v1/external/whatsapp/{connection_id}/qr \
  -H "X-API-Key: wps_your_key"

# Quick send to multiple numbers
curl -X POST http://localhost:8000/api/v1/external/send \
  -H "X-API-Key: wps_your_key" \
  -H "Content-Type: application/json" \
  -d '{
    "connection_id": "...",
    "phones": ["919876543210", "918765432109"],
    "message": "Hello from API!",
    "campaign_name": "API Campaign"
  }'

# Check progress
curl http://localhost:8000/api/v1/external/campaigns/{campaign_id}/progress \
  -H "X-API-Key: wps_your_key"
```

## Project Structure

```
wp_saas_int/
├── backend/
│   ├── app/
│   │   ├── api/v1/        # REST endpoints (auth, whatsapp, campaigns, chats, external)
│   │   ├── core/          # Security, phone utils, dependencies
│   │   ├── models/        # SQLAlchemy models
│   │   ├── schemas/       # Pydantic schemas
│   │   ├── services/      # Business logic + OpenWA client
│   │   ├── worker.py      # ARQ campaign worker
│   │   └── main.py
│   └── tests/
├── frontend/
│   └── src/
│       ├── pages/         # Dashboard, Connect, Contacts, Campaigns, Chats, Settings
│       ├── components/
│       └── lib/api.ts
└── docker-compose.yml
```

## Important Notes

- OpenWA is an **unofficial** WhatsApp integration. Use responsibly with opted-in contacts only.
- Rate limiting is built in (default: 20 messages/minute per campaign).
- Always use a dedicated WhatsApp Business number for production campaigns.

## License

MIT
