#!/usr/bin/env bash
# Regenera los iconos de la app desde app-icon.svg (requiere ImageMagick).
# Uso: bash scripts/brand/generate-icons.sh  (desde mobile/)
set -euo pipefail
cd "$(dirname "$0")/../.."
SRC=scripts/brand/app-icon.svg
TMP=$(mktemp -d)
BASE="$TMP/icon-1024.png"
# Sin transparencia (App Store la rechaza): fondo papel y canal alfa fuera.
magick -density 96 "$SRC" -background '#F6F2EA' -alpha remove -alpha off -depth 8 "$BASE"

IOS=ios/mobile/Images.xcassets/AppIcon.appiconset
cp "$BASE" "$IOS/AppIcon-1024.png"
for spec in 20@2x:40 20@3x:60 29@2x:58 29@3x:87 40@2x:80 40@3x:120 60@2x:120 60@3x:180; do
  name=${spec%%:*}; px=${spec##*:}
  magick "$BASE" -filter Lanczos -resize "${px}x${px}" -alpha off -depth 8 "$IOS/AppIcon-$name.png"
done

RES=android/app/src/main/res
for spec in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
  d=${spec%%:*}; px=${spec##*:}
  magick "$BASE" -filter Lanczos -resize "${px}x${px}" -depth 8 "$RES/mipmap-$d/ic_launcher.png"
  # Redondo: el mismo icono recortado en círculo.
  magick "$BASE" -filter Lanczos -resize "${px}x${px}" \
    \( +clone -alpha transparent -fill white -draw "circle $((px/2)),$((px/2)) $((px/2)),0" \) \
    -compose copy_opacity -composite -depth 8 "$RES/mipmap-$d/ic_launcher_round.png"
done
rm -rf "$TMP"
echo "Iconos regenerados."
