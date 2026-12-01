#!/usr/bin/env bash
# Segundo Edge sin cabeza (las páginas del recorrido), con la GPU, para manejarlo por CDP desde guiones cortos (puerto 9342).
# El perfil va en la carpeta de trabajo (CARPETA), no en el repositorio.
S="${CARPETA:-$PWD}"
EDGE="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
exec "$EDGE" --headless=new --remote-debugging-port=9342 --user-data-dir="$(cygpath -w "$S/edge-perfil-paginas")" \
  --use-angle=d3d11 --ignore-gpu-blocklist --enable-gpu-rasterization --window-size=1600,900 \
  --force-device-scale-factor=2 --disable-background-timer-throttling --disable-renderer-backgrounding \
  --disable-backgrounding-occluded-windows --no-first-run about:blank
