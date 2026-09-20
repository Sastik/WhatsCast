#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "==> Starting Postgres + OpenWA (dev mode, no Redis)..."
docker compose -f docker-compose.dev.yml up -d --remove-orphans

echo "==> Waiting for Postgres on localhost:5433..."
for i in $(seq 1 30); do
  if docker compose -f docker-compose.dev.yml exec -T postgres pg_isready -U wpsaas -d wpsaas >/dev/null 2>&1; then
    echo "    Postgres ready (database 'wpsaas' on port 5433)"
    break
  fi
  sleep 1
  if [ "$i" -eq 30 ]; then
    echo "ERROR: Postgres failed to start."
    docker compose -f docker-compose.dev.yml logs postgres
    exit 1
  fi
done

echo "==> Waiting for OpenWA on localhost:2785 (may take 1-2 min on first pull)..."
OPENWA_OK=false
for i in $(seq 1 90); do
  if curl -sf http://localhost:2785/api/health >/dev/null 2>&1; then
    echo "    OpenWA ready at http://localhost:2785"
    OPENWA_OK=true
    break
  fi
  sleep 2
done

if [ "$OPENWA_OK" = false ]; then
  echo ""
  echo "ERROR: OpenWA did not become ready."
  echo "Check logs: docker compose -f docker-compose.dev.yml logs openwa"
  echo ""
  docker compose -f docker-compose.dev.yml ps
  exit 1
fi

echo ""
echo "All dev services running."
echo ""
echo "  Terminal 1 — Backend:"
echo "    cd backend && source .venv/bin/activate"
echo "    uvicorn app.main:app --reload --port 8000"
echo ""
echo "  Terminal 2 — Frontend:"
echo "    cd frontend && npm run dev"
echo ""
echo "  App:      http://localhost:5173"
echo "  API:      http://localhost:8000/docs"
echo "  Health:   http://localhost:8000/health"
echo "  Postgres: localhost:5433 (db: wpsaas)"
echo ""
echo "Redis is OFF (REDIS_ENABLED=false). Campaigns run in-process."
