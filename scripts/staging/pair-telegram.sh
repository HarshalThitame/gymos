#!/usr/bin/env bash
set -euo pipefail
set +x
cd "$(dirname "$0")/../.."
umask 077
if [[ -e .env.gymos-telegram.local ]]; then
  echo "Existing Telegram configuration preserved." >&2
  exit 1
fi
read -rs -p "GYMOS BotFather token (hidden): " bot_token
printf '\n'
printf '%s' "$bot_token" | node scripts/staging/pair-telegram.mjs
