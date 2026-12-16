#!/usr/bin/env bash
# Gera o build e publica na Cloudflare. Antes, uma vez só: npx wrangler@4 login
# Uso: scripts/publicar.sh [--dry-run]
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
segredos=$(mktemp)
trap 'rm -f "$segredos"' EXIT
grep -E '^(GEMINI_API_KEY|GEMINI_MODEL|ALLOWED_EMAILS|SUPABASE_URL|SUPABASE_PUBLISHABLE_KEY)=.' .env.local > "$segredos"
for v in GEMINI_API_KEY ALLOWED_EMAILS SUPABASE_URL SUPABASE_PUBLISHABLE_KEY; do
  grep -q "^$v=" "$segredos" || { echo "Falta $v no .env.local"; exit 1; }
done
for v in VITE_SUPABASE_URL VITE_SUPABASE_PUBLISHABLE_KEY; do
  grep -qE "^$v=." .env.local || { echo "Falta $v no .env.local"; exit 1; }
done
npm run build
npx -y wrangler@4 deploy --config .output/server/wrangler.json --name personal-stylish --secrets-file "$segredos" "$@"
