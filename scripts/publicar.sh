#!/usr/bin/env bash
# Publica na Cloudflare. Antes, uma vez só: npx wrangler@4 login
# Uso: scripts/publicar.sh producao|teste [--dry-run]
#   producao: só da branch master, sem mudanças pendentes e igual ao GitHub; usa .env.local
#   teste:    qualquer branch; usa .env.teste.local e o banco de teste
set -euo pipefail
cd "$(dirname "$0")/.."
ambiente=${1:-}; shift || true
case "$ambiente" in
  producao) config=.env.local; worker=personal-stylish ;;
  teste) config=.env.teste.local; worker=personal-stylish-teste ;;
  *) echo "Uso: scripts/publicar.sh producao|teste [--dry-run]"; exit 1 ;;
esac
[ -f "$config" ] || { echo "Falta o arquivo $config"; exit 1; }

if [ "$ambiente" = producao ]; then
  branch=$(git branch --show-current)
  [ "$branch" = master ] || { echo "Produção só sai da master (você está em '$branch')."; exit 1; }
  [ -z "$(git status --porcelain)" ] || { echo "Há mudanças não commitadas."; exit 1; }
  git fetch -q origin master
  [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/master)" ] || {
    echo "A master local está diferente da do GitHub. Rode git pull antes."; exit 1; }
fi

umask 077
segredos=$(mktemp)
trap 'rm -f "$segredos"' EXIT
grep -E '^(GEMINI_API_KEY|GEMINI_MODEL|GEMINI_SEARCH|ALLOWED_EMAILS|SUPABASE_URL|SUPABASE_PUBLISHABLE_KEY)=.' "$config" > "$segredos"
for v in GEMINI_API_KEY ALLOWED_EMAILS SUPABASE_URL SUPABASE_PUBLISHABLE_KEY; do
  grep -q "^$v=" "$segredos" || { echo "Falta $v no $config"; exit 1; }
done
for v in VITE_SUPABASE_URL VITE_SUPABASE_PUBLISHABLE_KEY; do
  grep -qE "^$v=." "$config" || { echo "Falta $v no $config"; exit 1; }
done
# O navegador recebe o endereço do banco no build: cada ambiente precisa do seu.
set -a; . "./$config"; set +a
[ "$(grep -E '^VITE_SUPABASE_URL=' "$config" | cut -d= -f2-)" = "$SUPABASE_URL" ] || {
  echo "VITE_SUPABASE_URL e SUPABASE_URL não batem no $config"; exit 1; }
if [ "$ambiente" = teste ] && [ "$SUPABASE_URL" = "$(sed -n 's/^SUPABASE_URL=//p' .env.local 2>/dev/null)" ]; then
  echo "O teste está apontando para o banco de produção. Use outro projeto do Supabase."; exit 1
fi

npm run build
npx -y wrangler@4 deploy --config .output/server/wrangler.json --name "$worker" --secrets-file "$segredos" "$@"
