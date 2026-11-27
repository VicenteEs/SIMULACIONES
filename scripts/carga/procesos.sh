#!/usr/bin/env bash
# Cada 5 s, mientras corra el contenedor «carga»: la CPU y la memoria residente de cada proceso del contenedor de la
# aplicación, y cómo anda el disco. Escribe en ~/carga/procesos.txt. Se sumó al repetir la prueba (D-464).
#
# `muestras.sh` da la suma del contenedor, y desde D-393 adentro corren cuatro procesos y su principal: la suma no
# dice si el trabajo se reparte o si uno carga con todo. Sale de /proc del anfitrión (utime + stime, lo mismo que mira
# `top`), porque el `pcpu` de `ps` es el promedio desde que el proceso nació, no el de ahora.
#
# El disco va como `disco=lecturas/s,ms por lectura,ms por escritura,% ocupado`, de /proc/diskstats. El 2026-11-27 el
# de Contabo tardaba de 150 a 400 ms por lectura en reposo (O-105): una página lenta por el disco no es una página
# lenta por la CPU, y sin esta columna las dos se confunden.
set -u
SALIDA="$HOME/carga/procesos.txt"
: > "$SALIDA"
# Hasta un minuto a que aparezca el generador: si el contenedor tarda más en crearse que la primera mirada, el bucle
# de abajo lo da por terminado antes de empezar y la prueba corre sin muestras.
for _ in $(seq 60); do docker ps --format '{{.Names}}' < /dev/null | grep -qx carga && break; sleep 1; done
hz=$(getconf CLK_TCK)
pagina=$(getconf PAGESIZE)
declare -A antes
t0=$(date +%s%N)
read -r -a d0 <<< "$(grep ' sda ' /proc/diskstats)"
while docker ps --format '{{.Names}}' < /dev/null | grep -qx carga; do
  t1=$(date +%s%N)
  linea="$(date +%H:%M:%S)"
  for pid in $(docker top traumahub-app -o pid < /dev/null | sed 1d); do
    s="$(cat "/proc/$pid/stat" 2>/dev/null)" || continue
    # El nombre del proceso va entre paréntesis y puede llevar espacios («next-server (v16…)»): se corta tras el
    # último paréntesis, y desde ahí el campo 3 de /proc/PID/stat es el 0.
    read -r -a r <<< "${s##*) }"
    ticks=$(( r[11] + r[12] ))
    if [ -n "${antes[$pid]:-}" ]; then
      linea+=" $pid=$(( (ticks - antes[$pid]) * 100 * 1000000000 / hz / (t1 - t0) ))%/$(( r[21] * pagina / 1048576 ))MB"
    fi
    antes[$pid]=$ticks
  done
  read -r -a d1 <<< "$(grep ' sda ' /proc/diskstats)"
  lecturas=$(( d1[3] - d0[3] ))
  escrituras=$(( d1[7] - d0[7] ))
  ms_lectura=$(( lecturas > 0 ? (d1[6] - d0[6]) / lecturas : 0 ))
  ms_escritura=$(( escrituras > 0 ? (d1[10] - d0[10]) / escrituras : 0 ))
  ocupado=$(( (d1[12] - d0[12]) * 100 * 1000000 / (t1 - t0) ))
  linea+=" disco=$(( lecturas * 1000000000 / (t1 - t0) ))/s,${ms_lectura}ms,${ms_escritura}ms,${ocupado}%"
  d0=("${d1[@]}")
  t0=$t1
  echo "$linea" >> "$SALIDA"
  sleep 5
done
echo fin >> "$SALIDA"
