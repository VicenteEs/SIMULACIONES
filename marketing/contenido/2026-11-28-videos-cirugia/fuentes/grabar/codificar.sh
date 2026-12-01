#!/bin/bash
# Codifica los seis videos desde sus cuadros y saca una portada por cada uno. Uso: bash codificar.sh [v1v v1h …]
S="${CARPETA:-$PWD}"
DESTINO="$(cd "$(dirname "$0")/../.." && pwd)"
declare -A NOMBRE=([1]=cirugia-entera [2]=antes-y-despues [3]=cada-gesto-medido)
declare -A PORTADA=([1]=2200 [2]=500 [3]=835)
lista=("$@"); [ ${#lista[@]} -eq 0 ] && lista=(v1v v1h v2v v2h v3v v3h)
for c in "${lista[@]}"; do
  n=${c:1:1}; f=${c:2:1}
  [ "$f" = v ] && forma=vertical || forma=horizontal
  sal="$DESTINO/traumahub-${NOMBRE[$n]}-$forma.mp4"
  ffmpeg -y -loglevel error -framerate 30 -i "$S/cuadros/$c/%04d.jpg" -vf "scale=in_range=full:out_range=tv,format=yuv420p" -color_range tv -c:v libx264 -preset slow -crf 18 -profile:v high -movflags +faststart -an "$sal" || exit 1
  p=$(printf '%04d' ${PORTADA[$n]})
  [ -f "$S/cuadros/$c/$p.jpg" ] || p=$(ls "$S/cuadros/$c" | tail -200 | head -1 | cut -d. -f1)
  cp "$S/cuadros/$c/$p.jpg" "$DESTINO/traumahub-${NOMBRE[$n]}-$forma-portada.jpg"
  echo "$c → $(basename "$sal") $(ffprobe -v error -show_entries stream=width,height,r_frame_rate,nb_frames -show_entries format=duration,size -of csv=p=0 "$sal" | tr '\n' ' ')"
done
