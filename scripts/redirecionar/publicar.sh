#!/usr/bin/env bash
# Troca o app nos endereços antigos por um redirecionamento para o endereço novo.
# Uso: scripts/redirecionar/publicar.sh producao|teste
# Só rode depois que o endereço novo estiver no ar e com o login liberado no Supabase.
set -euo pipefail
cd "$(dirname "$0")"
case "${1:-}" in
  producao) antigo=personal-stylish; novo=https://arara.rnf-apps.workers.dev ;;
  teste) antigo=personal-stylish-teste; novo=https://arara-teste.rnf-apps.workers.dev ;;
  *) echo "Uso: scripts/redirecionar/publicar.sh producao|teste"; exit 1 ;;
esac
curl -fsS -o /dev/null "$novo/auth" || { echo "O endereço novo ($novo) não respondeu. Publique o app nele antes."; exit 1; }
npx -y wrangler@4 deploy index.js --name "$antigo" --compatibility-date 2026-12-01 --var "DESTINO:$novo"
