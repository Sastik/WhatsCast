#!/usr/bin/env bash
# Reset OpenWA container + volume (fixes crash loops from corrupted session data)
set -euo pipefail
cd "$(dirname "$0")/.."

echo "Stopping OpenWA..."
docker compose -f docker-compose.dev.yml stop openwa 2>/dev/null || true
docker compose -f docker-compose.dev.yml rm -f openwa 2>/dev/null || true

echo "Removing OpenWA volume (session data will be lost)..."
docker volume rm wp_saas_int_openwa_dev_data 2>/dev/null || docker volume rm openwa_dev_data 2>/dev/null || true

echo "Starting fresh OpenWA..."
docker compose -f docker-compose.dev.yml up -d openwa

echo "Waiting for OpenWA (up to 2 min)..."
for i in $(seq 1 60); do
  if curl -sf http://localhost:2785/api/health >/dev/null 2>&1; then
    echo "OpenWA is ready!"
    curl -s http://localhost:2785/api/health
    echo ""
    exit 0
  fi
  sleep 2
done

echo "Still not ready. Check logs:"
echo "  docker compose -f docker-compose.dev.yml logs openwa --tail 50"
exit 1
