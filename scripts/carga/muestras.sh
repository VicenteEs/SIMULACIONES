#!/usr/bin/env bash
# Cada 5 s, mientras corra el contenedor «carga»: CPU y memoria de la aplicación,
# de la base y del propio generador, la carga del sistema y las conexiones abiertas
# a PostgreSQL. Escribe en ~/carga/muestras.txt.
set -u
SALIDA="$HOME/carga/muestras.txt"
: > "$SALIDA"
# Hasta un minuto a que aparezca el generador, en vez de los 3 s fijos de antes: el
# LEEME lanza esto antes del `docker run`, y si crear el contenedor tarda más que
# la espera, el bucle de abajo lo da por terminado antes de empezar y la prueba
# corre sin muestras. Con el disco de Contabo como estaba el 2026-11-27 (O-105),
# crear un contenedor llegó a tardar 40 s.
for _ in $(seq 60); do docker ps --format '{{.Names}}' | grep -qx carga && break; sleep 1; done
while docker ps --format '{{.Names}}' | grep -qx carga; do
  {
    printf '%s carga=%s ' "$(date +%H:%M:%S)" "$(cut -d' ' -f1 /proc/loadavg)"
    docker stats --no-stream --format '{{.Name}}={{.CPUPerc}}/{{.MemUsage}}' traumahub-app trauma-db carga 2>/dev/null | tr '\n' ' '
    printf 'conexiones=%s\n' "$(docker exec trauma-db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At -c "select count(*) from pg_stat_activity where datname = current_database()"' < /dev/null 2>/dev/null)"
  } >> "$SALIDA"
  sleep 5
done
echo fin >> "$SALIDA"
