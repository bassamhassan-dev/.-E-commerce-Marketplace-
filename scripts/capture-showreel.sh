#!/bin/bash
# Capture the screens that sit inside the phones on the showreel section.
#
# They are real screenshots of the running site at phone width, taken here and
# committed to client/public/showreel/, so the section never shows a mockup and
# never shows another site's product. Re-run this whenever the pages change.
#
#   bash scripts/capture-showreel.sh
#
# It boots the real API on :4000, seeds it, serves the built client on :5173,
# shoots four pages at 390x844, and shuts everything down.
set -e
cd "$(dirname "$0")/.."
ROOT="$(pwd)"

echo "== build"
npm run build:client 2>&1 | tail -3

echo "== api"
rm -f /tmp/harness-mongo-uri
node /downloads/verify/test-api.mjs > /tmp/api.log 2>&1 &
API_PID=$!
for i in $(seq 1 40); do
  [ -f /tmp/harness-mongo-uri ] && break
  sleep 1
done

echo "== seed"
MONGODB_URI="$(cat /tmp/harness-mongo-uri)" NODE_ENV=test \
  JWT_ACCESS_SECRET=test-access-secret-0123456789-abcdefghijkl \
  JWT_REFRESH_SECRET=test-refresh-secret-0123456789-abcdefghijkl \
  BCRYPT_ROUNDS=4 LOG_LEVEL=silent \
  PAYOUT_ENCRYPTION_KEY=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef \
  node server/scripts/seed.js 2>&1 | tail -3

echo "== spa"
python3 /tmp/spa.py > /tmp/spa.log 2>&1 &
SPA_PID=$!
sleep 1

echo "== capture"
node "$ROOT/scripts/capture-showreel.mjs"

kill $SPA_PID $API_PID 2>/dev/null || true
wait 2>/dev/null || true
echo "== done"
