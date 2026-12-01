#!/bin/bash
# Saca los cuadros de «Equivócate aquí» en sus dos cortes (general y linkedin), los codifica y deja una portada de cada
# uno. Uso: CARPETA=<carpeta de trabajo> bash eq-codificar.sh [general linkedin]. Con CUADROS_LISTOS=1 solo codifica.
# La carpeta de trabajo lleva tomas/, escopia/, consola/, avisos.json, placa-v1.json, eq-extra.json y montaje/ (con
# equivocate.html y recursos/); los guiones se quedan aquí, en el repositorio.
S="${CARPETA:-$PWD}"
AQUI="$(cd "$(dirname "$0")" && pwd)"
CDP2="$AQUI/../../../2026-11-28-video-promocional-2/fuentes/grabar/cdp2.mjs"
DESTINO="${DESTINO:-$AQUI/../..}"
PORTADA=${PORTADA:-90}
mkdir -p "$DESTINO"
CARPETA="$S" node "$AQUI/eq-manifiesto.mjs" || exit 1
lista=("$@"); [ ${#lista[@]} -eq 0 ] && lista=(general linkedin)
for c in "${lista[@]}"; do
  if [ "${CUADROS_LISTOS:-0}" != 1 ]; then
    rm -rf "$S/cuadros/eq-$c"
    CARPETA="$S" CORTE=$c timeout 2400 node "$CDP2" "$AQUI/eq-montar.mjs" | grep -E "^corte|rror|fallo" || exit 1
  fi
  sal="$DESTINO/traumahub-equivocate-aqui-$c.mp4"
  # Los JPEG salen en rango completo (yuvj420p): se pasan a rango de video, o el reproductor los ve lavados (D-471).
  ffmpeg -y -loglevel error -framerate 30 -i "$S/cuadros/eq-$c/%04d.jpg" -vf "scale=in_range=full:out_range=tv,format=yuv420p" -color_range tv \
    -c:v libx264 -preset slow -crf 18 -profile:v high -movflags +faststart -an "$sal" || exit 1
  cp "$S/cuadros/eq-$c/$(printf '%04d' $PORTADA).jpg" "$DESTINO/traumahub-equivocate-aqui-$c-portada.jpg"
  echo "$c → $(basename "$sal") $(ffprobe -v error -show_entries stream=width,height,r_frame_rate,nb_frames,pix_fmt -show_entries format=duration,size -of csv=p=0 "$sal" | tr '\n' ' ')"
done
