#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
PHONE_IP=""
for interface in en0 en1; do
  PHONE_IP="$(ipconfig getifaddr "$interface" 2>/dev/null || true)"
  if [[ -n "$PHONE_IP" ]]; then break; fi
done
if [[ -z "$PHONE_IP" ]]; then
  echo "Connect your Mac to Wi-Fi, then run this command again."
  exit 1
fi
if lsof -nP -iTCP:8001 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port 8001 is already in use. Stop the server using it with Control+C, then try again."
  exit 1
fi
if [[ ! -x "$PROJECT_DIR/backend/.venv/bin/python" || ! -x "$PROJECT_DIR/mobile/node_modules/.bin/expo" ]]; then
  echo "The backend or mobile dependencies are missing. Share this message so we can finish setup."
  exit 1
fi

SERVER_LOG="$(mktemp -t spotme-phone)"
cd "$PROJECT_DIR/backend"
CORS_ORIGINS="http://localhost:8081,http://localhost:19006,http://localhost:8082,http://$PHONE_IP:8082" \
  .venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8001 >"$SERVER_LOG" 2>&1 &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

SERVER_READY=false
for attempt in {1..30}; do
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    cat "$SERVER_LOG"
    exit 1
  fi
  if curl --silent --fail http://127.0.0.1:8001/health >/dev/null; then
    SERVER_READY=true
    break
  fi
  sleep 1
done
if [[ "$SERVER_READY" != true ]]; then
  echo "SpotMe's server did not start. Details: $SERVER_LOG"
  exit 1
fi

echo "Connect your iPhone to the same Wi-Fi as this Mac."
if [[ "${1:-}" == "--web" ]]; then
  echo "Open this link in Safari on your iPhone: http://$PHONE_IP:8082"
else
  echo "Scan the QR code below with your iPhone Camera and open Expo Go."
fi
echo "Keep this Terminal open. Control+C stops SpotMe."
cd "$PROJECT_DIR/mobile"
if [[ "${1:-}" == "--web" ]]; then
  EXPO_PUBLIC_API_URL="http://$PHONE_IP:8001" ./node_modules/.bin/expo start --web --lan --port 8082 --clear
else
  EXPO_PUBLIC_API_URL="http://$PHONE_IP:8001" ./node_modules/.bin/expo start --go --lan --port 8082 --clear
fi
