#!/usr/bin/env bash
set -e

SERVER="root@46.224.128.44"
REMOTE_DIR="~/SkyLine"

echo "📦 Dosyalar gönderiliyor..."
rsync -avz --delete \
  --exclude 'node_modules' \
  --exclude '.next' \
  --exclude '.git' \
  --exclude 'print-bridge/node_modules' \
  ./ ${SERVER}:${REMOTE_DIR}/ | tail -3

echo "🔨 Build alınıyor..."
ssh ${SERVER} "cd ${REMOTE_DIR} && docker compose build app 2>&1" | tail -5

echo "🚀 Yeniden başlatılıyor..."
ssh ${SERVER} "cd ${REMOTE_DIR} && docker compose up -d app 2>&1"

sleep 3

echo "✅ Kontrol..."
ssh ${SERVER} "cd ${REMOTE_DIR} && docker compose ps --format '{{.Name}} {{.Status}}'"
curl -s -o /dev/null -w "HTTPS: %{http_code}\n" https://skylounge.nixlab.ai
