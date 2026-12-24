#!/usr/bin/env bash
# Gera os ícones do PWA em public/ a partir de icone.svg. Uso: scripts/icones/gerar.sh
set -euo pipefail
cd "$(dirname "$0")"
pub=../../public
arredondado=$(mktemp --suffix=.svg); trap 'rm -f "$arredondado"' EXIT
# Versão "any": mesmo desenho com cantos arredondados e fundo transparente fora deles.
sed 's|<rect width="512" height="512" fill="#281c17"/>|<rect width="512" height="512" rx="112" fill="#281c17"/>|' icone.svg > "$arredondado"
cp "$arredondado" "$pub/icon.svg" && chmod 644 "$pub/icon.svg"
rsvg-convert -w 192 -h 192 "$arredondado" -o "$pub/icon-192.png"
rsvg-convert -w 512 -h 512 "$arredondado" -o "$pub/icon-512.png"
rsvg-convert -w 512 -h 512 icone.svg -o "$pub/icon-maskable-512.png"
rsvg-convert -w 180 -h 180 icone.svg -o "$pub/apple-touch-icon.png"
for s in 16 32 48; do rsvg-convert -w $s -h $s "$arredondado" -o "/tmp/ico-$s.png"; done
magick /tmp/ico-16.png /tmp/ico-32.png /tmp/ico-48.png "$pub/favicon.ico"
rm -f /tmp/ico-{16,32,48}.png
echo "Ícones gerados em public/"
