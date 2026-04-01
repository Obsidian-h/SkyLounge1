#!/usr/bin/env bash
set -e
SERVER="root@46.224.128.44"
REMOTE="~/SkyLine"

echo "📦 Dosyalar gönderiliyor..."
rsync -avz --delete --exclude node_modules --exclude .next --exclude .git --exclude print-bridge/node_modules ./ ${SERVER}:${REMOTE}/ | tail -3

echo "🔨 Build..."
ssh ${SERVER} "cd ${REMOTE} && docker compose build app 2>&1" | tail -5

echo "🚀 Başlatılıyor..."
ssh ${SERVER} "cd ${REMOTE} && docker compose up -d 2>&1"

sleep 3
echo "✅ Kontrol..."
ssh ${SERVER} "cd ${REMOTE} && docker compose ps --format '{{.Name}} {{.Status}}'"
curl -s -o /dev/null -w "HTTPS: %{http_code}\n" https://skylounge.nixlab.ai
