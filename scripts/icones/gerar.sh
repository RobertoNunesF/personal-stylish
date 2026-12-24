#!/usr/bin/env bash
# Gera os ícones do PWA em public/ a partir de icone.svg (e favicon-16.svg para o 16px).
# Uso: scripts/icones/gerar.sh
set -euo pipefail
cd "$(dirname "$0")"
pub=../../public
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
fundo='<rect width="512" height="512" fill="#281c17"/>'
# "any": cantos arredondados, transparente fora deles.
sed "s|$fundo|<rect width=\"512\" height=\"512\" rx=\"112\" fill=\"#281c17\"/>|" icone.svg > "$tmp/arredondado.svg"
# "maskable": fundo sangrado e desenho reduzido para caber no círculo seguro do Android.
python3 - icone.svg > "$tmp/maskable.svg" <<'PY'
import sys
s = open(sys.argv[1]).read()
s = s.replace('<g id="desenho"', '<g transform="translate(256 256) scale(0.8) translate(-256 -256)"><g', 1)
i = s.rindex("</g>")
print(s[:i] + "</g></g>" + s[i + 4 :])
PY
install -m 644 "$tmp/arredondado.svg" "$pub/icon.svg"
rsvg-convert -w 192 -h 192 "$tmp/arredondado.svg" -o "$pub/icon-192.png"
rsvg-convert -w 512 -h 512 "$tmp/arredondado.svg" -o "$pub/icon-512.png"
rsvg-convert -w 512 -h 512 "$tmp/maskable.svg" -o "$pub/icon-maskable-512.png"
rsvg-convert -w 180 -h 180 icone.svg -o "$pub/apple-touch-icon.png"
rsvg-convert -w 16 -h 16 favicon-16.svg -o "$tmp/16.png"
for s in 32 48; do rsvg-convert -w $s -h $s "$tmp/arredondado.svg" -o "$tmp/$s.png"; done
magick "$tmp/16.png" "$tmp/32.png" "$tmp/48.png" "$pub/favicon.ico"
echo "Ícones gerados em public/"
