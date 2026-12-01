#!/bin/bash
# Saca los cuadros del video promocional nuevo en los dos formatos, los codifica y deja una portada de cada uno.
# Uso: bash p2-codificar.sh [v h]. Con CUADROS_LISTOS=1 solo codifica.
S="${CARPETA:-$PWD}"
G="$(cd "$(dirname "$0")" && pwd)"
DESTINO="${DESTINO:-$G/../..}"
PORTADA=${PORTADA:-75}
mkdir -p "$DESTINO"
lista=("$@"); [ ${#lista[@]} -eq 0 ] && lista=(h)
for f in "${lista[@]}"; do
  [ "$f" = v ] && forma=vertical || forma=horizontal
  if [ "${CUADROS_LISTOS:-0}" != 1 ]; then
    rm -rf "$S/cuadros/p2$f"
    FORMATO=$f timeout 7200 node "$G/cdp.mjs" "$G/p2-montar.mjs" | grep -E "^promo|rror" || exit 1
  fi
  sal="$DESTINO/${NOMBRE:-traumahub-promo}-$forma.mp4"
  # Los JPEG salen en rango completo (yuvj420p): se pasan a rango de video, o el reproductor los ve lavados (D-471).
  ffmpeg -y -loglevel error -framerate 30 -i "$S/cuadros/p2$f/%04d.jpg" -vf "scale=in_range=full:out_range=tv,format=yuv420p" -color_range tv \
    -c:v libx264 -preset slow -crf 18 -profile:v high -movflags +faststart -an "$sal" || exit 1
  cp "$S/cuadros/p2$f/$(printf '%04d' $PORTADA).jpg" "$DESTINO/${NOMBRE:-traumahub-promo}-$forma-portada.jpg"
  echo "$f → $(basename "$sal") $(ffprobe -v error -show_entries stream=width,height,r_frame_rate,nb_frames,pix_fmt -show_entries format=duration,size -of csv=p=0 "$sal" | tr '\n' ' ')"
done
