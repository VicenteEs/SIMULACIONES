#!/usr/bin/env bash
# Estado de la instalacion en el servidor, de un vistazo.
#
#   ./scripts/salud.sh
#
# Responde a las seis preguntas que se hacen cuando algo va mal, en el orden en
# que conviene hacerselas: contenedores, base, aplicacion, respaldos, su cifrado
# y espacio.
# Devuelve codigo distinto de cero si algo esta mal, para poder encadenarlo.
set -uo pipefail

cd "$(dirname "$0")/.."
. scripts/comun.sh

elegir_compose
cargar_env

problemas=0
fallo() { rojo "  ✗ $*"; problemas=$((problemas + 1)); }
bien()  { verde "  ✓ $*"; }
nota()  { ambar "  · $*"; }

echo
echo "Plataforma docente de traumatologia — estado"
echo "  compose: $COMPOSE   ·   $(date '+%Y-%m-%d %H:%M')"
echo

echo "Contenedores"
for servicio in db app; do
  if servicio_en_marcha "$servicio"; then
    bien "$servicio en marcha"
  else
    fallo "$servicio NO esta en marcha"
  fi
done
if [ "$TUNEL" = "cloudflare" ]; then
  servicio_en_marcha tunel && bien "tunel en marcha" || fallo "el tunel de Cloudflare no esta en marcha"
fi
# En el servidor de paginas, el override no se versiona: se copia a mano de su
# plantilla. Cuando la plantilla cambia y nadie lo vuelve a copiar, el servidor
# sigue con lo de antes y nada lo dice. Paso dos veces: los medios dentro del
# contenedor (O-054) y el endurecimiento de ee5f463, que no llego nunca al
# contenedor de `ved` y se descubrio al arreglar los permisos de los respaldos
# (O-067). Solo se compara si estan los dos archivos: fuera de ese servidor no
# hay override.
if [ -f docker-compose.override.yml ] && [ -f despliegue/paginas/docker-compose.override.yml ]; then
  if cmp -s docker-compose.override.yml despliegue/paginas/docker-compose.override.yml; then
    bien "docker-compose.override.yml es copia de su plantilla"
  else
    fallo "docker-compose.override.yml no es la plantilla de despliegue/paginas; copiela y recree la app:"
    echo "      cp despliegue/paginas/docker-compose.override.yml . && docker compose up -d app"
  fi
fi
echo

echo "Base de datos"
if dc exec -T db pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null 2>&1; then
  peso=$(dc exec -T db \
    psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc \
    "select pg_size_pretty(pg_database_size(current_database()));" 2>/dev/null | tr -d '\r ')
  cuentas=$(dc exec -T db \
    psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "select count(*) from usuarios;" 2>/dev/null | tr -d '\r ')
  bien "acepta conexiones · ${peso:-?} · ${cuentas:-?} cuentas"
else
  fallo "la base no acepta conexiones"
fi
echo

echo "Aplicacion"
# El prefijo se le pregunta al contenedor y no se deduce de una variable del
# anfitrion: se graba en la imagen al compilar y aqui no existe, asi que antes
# se consultaba /api/salud en una instalacion que sirve /traumahub/api/salud, y
# se informaba de que no responde una aplicacion perfectamente sana.
PREFIJO=$(prefijo_de_la_app)
respuesta=$(dc exec -T app wget -qO- "http://127.0.0.1:3000${PREFIJO}/api/salud" 2>/dev/null || true)
case "$respuesta" in
  *'"estado":"ok"'*) bien "responde y alcanza la base" ;;
  *'"estado"'*)      fallo "responde pero no alcanza la base: $respuesta" ;;
  *)                 fallo "no responde en /api/salud" ;;
esac
echo

echo "Respaldos"
# Cifrados (D-295) o no: los de antes de la llave siguen contando como respaldo
# mientras no venzan sus treinta dias.
ultimo=$(listar_volcados | head -1)
if [ -z "$ultimo" ]; then
  fallo "no hay ningun respaldo de la base"
else
  edad=$(( ( $(date +%s) - $(stat -c %Y "$ultimo") ) / 86400 ))
  tam=$(du -h "$ultimo" | cut -f1)
  if [ "$edad" -le 2 ]; then
    bien "$ultimo · $tam · hace $edad dia(s)"
  else
    fallo "el ultimo respaldo tiene $edad dias: $ultimo"
  fi
  echo "    conservados: $(listar_volcados | wc -l)"
fi

# Los medios se miran aparte. La base se puede volver a escribir; las imagenes,
# los videos y los modelos 3D que subio el traumatologo, no. Mirar solo el
# volcado dejaba el estado en verde mientras lo irreemplazable no se respaldaba.
ultimo_medios=$(listar_paquetes_de_medios | head -1)
if [ -z "$ultimo_medios" ]; then
  ambar "  ·  no hay ningun respaldo de los archivos subidos"
  echo "     (normal si todavia no se ha subido ninguna imagen ni modelo)"
else
  edad_medios=$(( ( $(date +%s) - $(stat -c %Y "$ultimo_medios") ) / 86400 ))
  # Desde D-467 el paquete solo se repite cuando los medios cambian, o a la
  # semana, asi que su edad ya no dice si el respaldo de anoche los miro. Lo
  # dice la huella: respaldar.sh la toca cada vez que los compara, y nombra el
  # paquete que sigue valiendo. Si la huella tiene dias, o nombra otro paquete,
  # nadie los esta mirando y se marca como antes.
  edad_huella=""
  if [ -f backups/.huella-de-medios ] \
      && [ "$(cut -d' ' -f2 backups/.huella-de-medios)" = "$(basename "$ultimo_medios")" ]; then
    edad_huella=$(( ( $(date +%s) - $(stat -c %Y backups/.huella-de-medios) ) / 86400 ))
  fi
  if [ "$edad_medios" -le 2 ]; then
    bien "$ultimo_medios · $(du -h "$ultimo_medios" | cut -f1) · hace $edad_medios dia(s)"
  elif [ -n "$edad_huella" ] && [ "$edad_huella" -le 2 ]; then
    bien "$ultimo_medios · $(du -h "$ultimo_medios" | cut -f1) · hace $edad_medios dia(s), sin cambios desde entonces (mirado hace $edad_huella dia(s))"
  else
    fallo "el ultimo respaldo de archivos subidos tiene $edad_medios dias"
  fi
  echo "    conservados: $(listar_paquetes_de_medios | wc -l)"
fi
# Se pregunta si el temporizador existe con "systemctl cat", que sale con 1 si
# no hay tal unidad. Antes era "systemctl list-timers", que sale con 0 aunque no
# encuentre ninguno ("0 timers listed"): en una maquina que respalda por cron,
# como ved, el cron no se llegaba a mirar y el estado decia "el temporizador de
# respaldo esta detenido" cada dia, con el respaldo de las 03:00 hecho (O-068).
if command -v systemctl >/dev/null 2>&1 && systemctl cat plataforma-respaldo.timer >/dev/null 2>&1; then
  if systemctl is-active --quiet plataforma-respaldo.timer; then
    bien "temporizador diario activo"
  else
    fallo "el temporizador de respaldo esta detenido"
  fi
elif crontab -l 2>/dev/null | grep -q respaldar.sh; then
  bien "respaldo programado en cron"
else
  fallo "el respaldo diario no esta programado"
fi
echo

# El aviso de privacidad dice que las copias van cifradas, asi que un respaldo
# en claro en un servidor es un problema y no una nota. Se miran las piezas que
# tienen que coincidir, porque cada una falla por su lado y en silencio: la
# llave del .env (la usa el cron), la del contenedor (la usa el boton del
# panel, y le llega por una linea del override, que en el servidor no se
# versiona) y el age de cada uno.
echo "Cifrado de los respaldos"
destinatario="${RESPALDOS_DESTINATARIO:-}"
if [ -z "$destinatario" ]; then
  fallo "los respaldos salen SIN CIFRAR: falta RESPALDOS_DESTINATARIO en .env (D-295)"
elif ! printf '%s' "$destinatario" | grep -Eq "$PATRON_DESTINATARIO_AGE"; then
  fallo "RESPALDOS_DESTINATARIO no es una llave publica de age: el respaldo de la noche no se hara"
else
  # Solo el final: basta para reconocerla.
  bien "se cifra para la llave ...${destinatario: -8}"
  if command -v age >/dev/null 2>&1; then
    bien "age instalado en el servidor"
  else
    fallo "falta age en el servidor: el respaldo de la noche no se hara (sudo apt install age)"
  fi
  if servicio_en_marcha app; then
    en_la_app=$(dc exec -T app printenv RESPALDOS_DESTINATARIO 2>/dev/null | tr -d '\r')
    if [ -z "$en_la_app" ]; then
      fallo "el panel respalda SIN CIFRAR: a la app no le llega RESPALDOS_DESTINATARIO"
      echo "      copie la plantilla del override y recree la app:"
      echo "      cp despliegue/paginas/docker-compose.override.yml . && docker compose up -d app"
    elif [ "$en_la_app" != "$destinatario" ]; then
      fallo "el panel cifra para otra llave (...${en_la_app: -8}); recree la app: $(orden_compose) up -d app"
    else
      bien "el panel cifra para la misma llave"
    fi
    if ! dc exec -T app sh -c 'command -v age' >/dev/null 2>&1; then
      fallo "la imagen de la app no trae age: el boton del panel no respalda; vuelva a desplegar"
    fi
  fi
  if [ -n "$ultimo" ] && ! es_archivo_age "$ultimo"; then
    fallo "el ultimo respaldo esta SIN CIFRAR aunque hay llave: $ultimo"
  fi
  # Los de antes de la llave no se cifran solos: se descartan a los treinta
  # dias, o se cifran a mano (BITACORA, D-295). Mientras, que se vea cuantos son.
  en_claro=0
  while IFS= read -r f; do
    [ -n "$f" ] || continue
    es_archivo_age "$f" || en_claro=$((en_claro + 1))
  done <<EN_CLARO
$(listar_volcados)
$(listar_paquetes_de_medios)
EN_CLARO
  if [ "$en_claro" -gt 0 ]; then
    nota "$en_claro respaldo(s) de antes del cifrado siguen en claro en backups/"
  fi
fi
echo

echo "Espacio en disco"
df -h . | tail -1 | awk '{print "  " $4 " libres de " $2 " (" $5 " usado)"}'
uso=$(df --output=pcent . | tail -1 | tr -dc '0-9')
[ "${uso:-0}" -lt 90 ] || fallo "el disco esta al ${uso}%"
echo

if [ "$problemas" -eq 0 ]; then
  verde "Todo en orden."
else
  rojo "$problemas problema(s) detectado(s)."
fi
exit "$problemas"
