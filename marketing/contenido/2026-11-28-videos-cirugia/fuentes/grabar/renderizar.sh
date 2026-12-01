#!/bin/bash
# Saca los cuadros de los seis videos, uno tras otro, y los codifica.
G="$(cd "$(dirname "$0")" && pwd)"
for c in v1v v1h v2v v2h v3v v3h; do
  VIDEO=${c:1:1} FORMATO=${c:2:1} timeout 1500 node "$G/cdp.mjs" "$G/montar2.mjs" 2>&1 | grep -E "^video|rror" || exit 1
  n=$(ls cuadros/$c | wc -l); echo "$c $n cuadros"
  bash "$G/codificar.sh" $c || exit 1
done
echo TERMINADO
