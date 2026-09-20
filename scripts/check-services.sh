#!/usr/bin/env bash
set -euo pipefail

echo "=== Docker containers ==="
docker compose -f docker-compose.dev.yml ps 2>/dev/null || docker ps --filter "name=wp_saas" 2>/dev/null || docker ps

echo ""
echo "=== Postgres (localhost:5433) ==="
if docker compose -f docker-compose.dev.yml exec -T postgres pg_isready -U wpsaas -d wpsaas 2>/dev/null; then
  echo "OK"
else
  echo "NOT READY — run: docker compose -f docker-compose.dev.yml up -d postgres"
fi

echo ""
echo "=== OpenWA (localhost:2785) ==="
if curl -sf http://localhost:2785/api/health >/dev/null 2>&1; then
  echo "OK"
  curl -s http://localhost:2785/api/health | head -c 200
  echo ""
else
  echo "NOT REACHABLE"
  echo "Start with: docker compose -f docker-compose.dev.yml up -d openwa"
  echo "Logs:       docker compose -f docker-compose.dev.yml logs openwa --tail 50"
fi

echo ""
echo "=== Backend health (localhost:8000) ==="
if curl -sf http://localhost:8000/health >/dev/null 2>&1; then
  curl -s http://localhost:8000/health
  echo ""
else
  echo "Backend not running — start: uvicorn app.main:app --reload --port 8000"
fi
