#!/usr/bin/env bash
# Respaldo de la base de datos y de los archivos subidos (decision D-036).
#
# Pensado para el temporizador diario, pero tambien util a mano antes de una
# maniobra arriesgada. Es seguro repetirlo: cada ejecucion crea su propio
# archivo fechado.
#
#   ./scripts/respaldar.sh
#   ./scripts/respaldar.sh --verificar        # comprueba que el volcado se lea
#
# Variables opcionales:
#   DIAS_A_CONSERVAR=30       cuantos dias de volcados de la base se guardan
#   MEDIOS_DIAS_A_CONSERVAR=14  cuantos dias de paquetes de medios (D-467)
#   MEDIOS_REPETIR_CADA=7     cada cuantos dias se copian los medios aunque no
#                             hayan cambiado (D-467)
#   MEDIOS_SIEMPRE=1          copiar los medios esta vez aunque no cambiaran
#   RESERVA_DE_DISCO_MB=5120  lo que el respaldo deja libre en el disco
#   COPIA_REMOTA=usuario@maquina:/ruta   destino rsync para la copia externa
#   RESPALDOS_DESTINATARIO=age1...       llave publica con que se cifran (D-295)
#
# La base se vuelca cada noche y pesa poco. Los medios pesan cincuenta veces
# mas y casi nunca cambian: en Contabo, 21 de 32 paquetes seguidos eran el
# mismo, 2 GB cada uno, y entre todos ocupaban 59 GB de un disco de 193
# (2026-11-28). Por eso se copian solo cuando algo cambio, y por lo menos una
# vez por semana. Ver D-467.
#
# Un respaldo que vive en la misma maquina que la base protege del error, no
# del incendio: si hay a donde copiarlo fuera, se define COPIA_REMOTA.
#
# Con RESPALDOS_DESTINATARIO cada archivo sale cifrado (base-....sql.gz.age y
# medios-....tar.gz.age) y solo lo abre la llave privada, que no esta en el
# servidor. Las piezas del cifrado estan en comun.sh.
set -euo pipefail

cd "$(dirname "$0")/.."
. scripts/comun.sh

elegir_compose
cargar_env

DIAS_A_CONSERVAR="${DIAS_A_CONSERVAR:-30}"
MEDIOS_DIAS_A_CONSERVAR="${MEDIOS_DIAS_A_CONSERVAR:-14}"
MEDIOS_REPETIR_CADA="${MEDIOS_REPETIR_CADA:-7}"
RESERVA_DE_DISCO_MB="${RESERVA_DE_DISCO_MB:-5120}"
DESTINO="backups"
MARCA="$(date +%Y%m%d-%H%M%S)"
# Lo que se sabia de los medios la ultima vez que se miraron: su huella y el
# paquete que la tiene. Oculto, para que ni el panel ni la retencion lo tomen
# por un respaldo; la copia de ved se lo lleva, y con el la nota de abajo.
HUELLA="$DESTINO/.huella-de-medios"
# Una linea por noche en que los medios no cambiaron: «MARCA paquete». Es lo
# que deja a restaurar.sh reponer los medios de un volcado que no tiene un
# paquete de su misma marca, sin adivinar (D-467).
IGUALES="$DESTINO/.medios-iguales"

for variable in DIAS_A_CONSERVAR MEDIOS_DIAS_A_CONSERVAR MEDIOS_REPETIR_CADA RESERVA_DE_DISCO_MB; do
  case "${!variable}" in
    ''|*[!0-9]*) morir "$variable tiene que ser un numero entero, y es '${!variable}'." ;;
  esac
done
# El aviso de privacidad promete que lo borrado de la plataforma no sigue en
# las copias mas de DIAS_A_CONSERVAR dias (treinta). Los medios no pueden
# quedarse mas que la base sin romperlo.
if [ "$MEDIOS_DIAS_A_CONSERVAR" -gt "$DIAS_A_CONSERVAR" ]; then
  ambar "    MEDIOS_DIAS_A_CONSERVAR ($MEDIOS_DIAS_A_CONSERVAR) pasa de DIAS_A_CONSERVAR: se recorta a $DIAS_A_CONSERVAR"
  MEDIOS_DIAS_A_CONSERVAR="$DIAS_A_CONSERVAR"
fi
# Un paquete que no se repite en mas dias de los que se guarda venceria sin
# reemplazo, y la poda se llevaria la unica copia de los medios. Con la
# repeticion por debajo de la retencion, el ultimo paquete es siempre mas joven
# que lo que se poda, y no hace falta protegerlo aparte.
if [ "$MEDIOS_REPETIR_CADA" -gt "$MEDIOS_DIAS_A_CONSERVAR" ] || [ "$MEDIOS_REPETIR_CADA" -lt 1 ]; then
  ambar "    MEDIOS_REPETIR_CADA ($MEDIOS_REPETIR_CADA) tiene que ir de 1 a $MEDIOS_DIAS_A_CONSERVAR: se usa $MEDIOS_DIAS_A_CONSERVAR"
  MEDIOS_REPETIR_CADA="$MEDIOS_DIAS_A_CONSERVAR"
fi

mkdir -p "$DESTINO"
chmod 770 "$DESTINO" 2>/dev/null || true

tamano_de() { stat -c%s "$1" 2>/dev/null || stat -f%z "$1"; }
dias_desde() { echo $(( ( $(date +%s) - $(stat -c %Y "$1" 2>/dev/null || stat -f %m "$1") ) / 86400 )); }

# Lo que cambia cuando cambian los medios: el nombre, el tamano y la fecha de
# cada archivo, no su contenido. Leer los 2 GB para sacarles un sha256 costaria
# casi lo mismo que copiarlos, y el disco de Contabo es lento (O-105); listar
# siete mil archivos tarda segundos. Un archivo reemplazado por otro con el
# mismo nombre (D-427) cambia de fecha y casi siempre de tamano, asi que se ve.
#
# Se lee en el contenedor, como el tar de mas abajo, y se ordena y se resume en
# el anfitrion. Si algo falla sale vacia, y una huella vacia nunca coincide: en
# la duda, se copia.
huella_de_medios() {
  local listar='cd /app && find medios -type f -exec stat -c "%n %s %Y" {} +'
  if servicio_en_marcha app; then
    dc exec -T app sh -c "$listar" 2>/dev/null
  else
    dc run --rm --no-deps --entrypoint sh app -c "$listar" 2>/dev/null
  fi | LC_ALL=C sort | sha256sum | cut -d' ' -f1
}

paso "Comprobando el cifrado"
preparar_cifrado
if [ "$CIFRAR" -eq 1 ]; then
  # Solo el final de la llave: basta para reconocer cual es en el registro.
  verde "    se cifra para la llave ...${RESPALDOS_DESTINATARIO: -8}"
fi

# Los nombres definitivos, sin el .age: guardar_respaldo se lo pone si cifra.
archivo="$DESTINO/base-$MARCA.sql.gz"
archivo_medios="$DESTINO/medios-$MARCA.tar.gz"
# Los temporales, ocultos y con otro final para que ni el listado, ni el panel,
# ni la retencion, ni la copia a ved los confundan con un respaldo.
claro="$DESTINO/.base-$MARCA.sql.gz.parcial"
claro_medios="$DESTINO/.medios-$MARCA.tar.gz.parcial"

# Si el volcado falla a mitad, gzip ya creo el archivo: se borra al salir con
# error para no dejar respaldos truncados que parezcan buenos en el listado.
#
# Se borra SIEMPRE que el codigo de salida no sea cero, sin mirar el tamano.
# La version anterior solo descartaba lo que pesara menos de 1 KB, y ese es
# justo el caso que no ocurre: si el disco se llena a mitad o pg_dump muere sin
# memoria, lo que queda son cientos de megabytes truncados. El archivo se
# quedaba, la verificacion no llegaba a ejecutarse porque el guion moria antes,
# y al dia siguiente el panel y salud.sh lo daban por bueno solo por su fecha.
# El gemelo en TypeScript ya lo hacia bien (src/lib/respaldosServidor.ts).
#
# Los temporales en claro se borran siempre, salga bien o mal: uno olvidado
# seria un volcado legible en un servidor que promete no tenerlos.
limpiar_al_salir() {
  local codigo=$? borrados=0 f
  rm -f "$claro" "$claro_medios"
  if [ "$codigo" -ne 0 ]; then
    # Solo los de esta marca de tiempo, que son de esta ejecucion: los de
    # noches anteriores no se tocan aunque esta falle.
    for f in "$archivo" "$archivo.age" "$archivo_medios" "$archivo_medios.age"; do
      if [ -n "$f" ] && [ -f "$f" ]; then
        rm -f "$f"
        borrados=1
      fi
    done
    if [ "$borrados" -eq 1 ]; then rojo "Se descarto el respaldo incompleto."; fi
  fi
  exit "$codigo"
}
trap limpiar_al_salir EXIT

paso "Mirando si los medios cambiaron"
# Antes de volcar nada: un archivo que cambie mientras tanto deja la huella
# guardada atras, y la noche siguiente se copia. Mirar despues del tar podria
# dar por copiado lo que llego a mitad.
ultimo_medios=$(listar_paquetes_de_medios | head -1)
huella=$(huella_de_medios) || huella=""
guardada=""
[ -f "$HUELLA" ] && guardada=$(cat "$HUELLA")
copiar_medios=1
if [ -z "${MEDIOS_SIEMPRE:-}" ] && [ -n "$huella" ] && [ -n "$ultimo_medios" ] \
    && [ "$guardada" = "$huella $(basename "$ultimo_medios")" ] \
    && [ "$(dias_desde "$ultimo_medios")" -lt "$MEDIOS_REPETIR_CADA" ]; then
  copiar_medios=0
  verde "    sin cambios desde $(basename "$ultimo_medios"), de hace $(dias_desde "$ultimo_medios") dia(s): no se repite la copia"
elif [ -n "${MEDIOS_SIEMPRE:-}" ]; then
  echo "    se copian aunque no hayan cambiado (MEDIOS_SIEMPRE)"
elif [ -z "$huella" ]; then
  echo "    no se pudieron listar: se copian, por si acaso"
elif [ -n "$ultimo_medios" ] && [ "$guardada" = "$huella $(basename "$ultimo_medios")" ]; then
  echo "    sin cambios, pero el ultimo paquete ya tiene $(dias_desde "$ultimo_medios") dias: se copian otra vez"
else
  echo "    cambiaron, o no habia paquete: se copian"
fi

paso "Comprobando el espacio en disco"
# Un respaldo que llena el disco no solo falla: la base de la plataforma, que
# escribe en el mismo disco, se queda sin donde escribir hasta que la trampa de
# salida borra lo a medio hacer. Por eso se mira antes de empezar, con lo que
# ocupo la ultima vez: el temporal en claro y el cifrado conviven un momento, y
# se cuenta el doble.
ultima_base=$(listar_volcados | head -1)
necesario_mb="$RESERVA_DE_DISCO_MB"
[ -n "$ultima_base" ] && necesario_mb=$(( necesario_mb + 2 * $(tamano_de "$ultima_base") / 1048576 ))
if [ "$copiar_medios" -eq 1 ] && [ -n "$ultimo_medios" ]; then
  necesario_mb=$(( necesario_mb + 2 * $(tamano_de "$ultimo_medios") / 1048576 ))
fi
libre_mb=$(( $(df -Pk "$DESTINO" | awk 'NR == 2 { print $4 }') / 1024 ))
if [ "$libre_mb" -lt "$necesario_mb" ]; then
  morir "Quedan $libre_mb MB libres y este respaldo necesita unos $necesario_mb, con
$RESERVA_DE_DISCO_MB de reserva para que la base siga escribiendo. No se respalda.
Mire que ocupa con  du -sh backups/* | sort -h  y libere espacio, o baje
MEDIOS_DIAS_A_CONSERVAR en el .env (BITACORA, D-467)."
fi
verde "    $libre_mb MB libres; este respaldo necesita unos $necesario_mb"

paso "Volcando la base de datos"
servicio_en_marcha db || morir "El contenedor de la base no esta en marcha."
dc exec -T db \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists \
  | gzip -9 > "$claro"

# Un volcado vacio pesa unos cientos de bytes: menos de 1 KB indica que algo
# fallo aunque pg_dump no lo haya dicho.
tamano=$(stat -c%s "$claro" 2>/dev/null || stat -f%z "$claro")
if [ "$tamano" -lt 1024 ]; then
  morir "El respaldo pesa $tamano bytes: demasiado poco. Se aborta."
fi

if [ "${1:-}" = "--verificar" ]; then
  paso "Verificando que el volcado se pueda leer"
  # Antes de cifrar, porque despues ya no se puede: la llave que lo abriria no
  # esta en este servidor. Lo que se comprueba es lo mismo que antes.
  #
  # El contenido se captura antes de examinarlo: encadenar gzip con head bajo
  # "pipefail" hace fallar el conducto entero por SIGPIPE, aunque el contenido
  # sea correcto.
  cabecera=$(gzip -dc "$claro" 2>/dev/null | head -50 || true)
  if gzip -t "$claro" && printf '%s' "$cabecera" | grep -q "PostgreSQL database dump"; then
    verde "    integro y con la cabecera esperada"
  else
    morir "El volcado no supera la verificacion."
  fi
fi

guardar_respaldo "$claro" "$archivo"
archivo="$RESPALDO_FINAL"
verde "    $archivo ($(stat -c%s "$archivo" 2>/dev/null || stat -f%z "$archivo") bytes)"

paso "Respaldando los archivos subidos"
# Es lo unico irreemplazable de la plataforma: la base se puede volver a
# escribir, pero las imagenes, los videos y los modelos 3D que subio el
# traumatologo no. Por eso aqui no se sale nunca en silencio: si no se puede
# leer de donde estan, el guion falla y el respaldo no se da por bueno.
medios_ok=0

if [ "$copiar_medios" -eq 0 ]; then
  # No cambiaron: no hay nada que leer. Lo que queda por hacer esta abajo.
  :
elif servicio_en_marcha app; then
  # Con la aplicacion viva se lee de su propio contenedor.
  if dc exec -T app tar czf - -C /app medios 2>/dev/null > "$claro_medios"; then
    medios_ok=1
  fi
else
  # Sin ella, un contenedor desechable con los mismos volumenes montados.
  # `--no-deps` evita arrastrar la base solo para leer archivos.
  rm -f "$claro_medios"
  if dc run --rm --no-deps --entrypoint sh app \
      -c 'tar czf - -C /app medios' 2>/dev/null > "$claro_medios"; then
    medios_ok=1
  fi
fi

if [ "$copiar_medios" -eq 0 ]; then
  # La nota es lo que hace de este volcado un respaldo completo: sin ella,
  # restaurar.sh buscaria unos medios de su misma marca, no los encontraria y
  # dejaria los archivos sin reponer. La huella se toca para que salud.sh sepa
  # que esta noche se miraron, aunque el paquete tenga dias.
  archivo_medios=""
  printf '%s %s\n' "$MARCA" "$(basename "$ultimo_medios")" >> "$IGUALES"
  touch "$HUELLA"
  echo "    los de este respaldo son los de $(basename "$ultimo_medios")"
elif [ "$medios_ok" -eq 1 ]; then
  tam_medios=$(stat -c%s "$claro_medios" 2>/dev/null || stat -f%z "$claro_medios" 2>/dev/null || echo 0)
  # Un tar.gz de un directorio vacio pesa unas decenas de bytes: eso es
  # «todavia no hay medios», no un fallo.
  if [ "$tam_medios" -lt 200 ]; then
    rm -f "$claro_medios" "$HUELLA"
    archivo_medios=""
    echo "    sin archivos subidos todavia"
  else
    guardar_respaldo "$claro_medios" "$archivo_medios"
    archivo_medios="$RESPALDO_FINAL"
    verde "    $archivo_medios ($(stat -c%s "$archivo_medios" 2>/dev/null || stat -f%z "$archivo_medios") bytes)"
    # La huella de antes del tar, con el nombre del paquete que la tiene. Sin
    # huella no se guarda ninguna: la proxima vez se copia de nuevo.
    if [ -n "$huella" ]; then
      printf '%s %s\n' "$huella" "$(basename "$archivo_medios")" > "$HUELLA"
    else
      rm -f "$HUELLA"
    fi
  fi
else
  morir "No se pudieron leer los archivos subidos. El respaldo NO esta completo:
la base se volco pero los medios no. Compruebe que el servicio 'app' existe en
este despliegue con:  ./scripts/salud.sh"
fi

if [ -n "${COPIA_REMOTA:-}" ]; then
  paso "Copiando fuera del servidor"
  if command -v rsync >/dev/null 2>&1; then
    a_copiar=("$archivo")
    [ -n "$archivo_medios" ] && [ -f "$archivo_medios" ] && a_copiar+=("$archivo_medios")
    if rsync -az --partial "${a_copiar[@]}" "$COPIA_REMOTA/" 2>/dev/null; then
      verde "    copiado a $COPIA_REMOTA"
    else
      # No es motivo para fallar: el respaldo local existe y es valido.
      ambar "    no se pudo copiar a $COPIA_REMOTA; el respaldo local si esta"
    fi
  else
    ambar "    falta rsync; se omite la copia externa"
  fi
fi

paso "Descartando la base de mas de $DIAS_A_CONSERVAR dias y los medios de mas de $MEDIOS_DIAS_A_CONSERVAR"
# Los cifrados y los de antes del cifrado por igual: un volcado en claro de
# hace dos meses no se queda por haber nacido antes de D-295.
find "$DESTINO" \( -name "base-*.sql.gz" -o -name "base-*.sql.gz.age" \) -mtime "+$DIAS_A_CONSERVAR" -print -delete || true
# Los medios, antes, treinta dias como la base: 30 paquetes de 2 GB iguales.
# Con la copia solo cuando cambian bastaria con eso para no llenar el disco
# hoy, pero los medios crecen con cada modelo que se sube, y la copia de ved
# los guarda treinta dias igual, porque poda por su cuenta (D-467).
find "$DESTINO" \( -name "medios-*.tar.gz" -o -name "medios-*.tar.gz.age" \) -mtime "+$MEDIOS_DIAS_A_CONSERVAR" -print -delete || true
# Un temporal que sobrevivio a un corte de luz a mitad de respaldo, cuando la
# trampa de salida no llega a correr. Un dia basta: ninguno legitimo dura tanto.
find "$DESTINO" -maxdepth 1 -name ".*.parcial" -mtime +0 -print -delete || true
# Las notas de las noches sin cambios viven lo que vive su volcado: una nota
# cuya base ya se descarto no sirve para restaurar nada. Se miran los volcados
# y no los paquetes, porque en ved la copia guarda los medios mas tiempo que
# aqui y la nota le sigue sirviendo.
if [ -f "$IGUALES" ]; then
  vigentes="$IGUALES.nuevas"
  : > "$vigentes"
  while read -r marca paquete; do
    [ -n "$marca" ] || continue
    if [ -f "$DESTINO/base-$marca.sql.gz" ] || [ -f "$DESTINO/base-$marca.sql.gz.age" ]; then
      printf '%s %s\n' "$marca" "$paquete" >> "$vigentes"
    fi
  done < "$IGUALES"
  mv "$vigentes" "$IGUALES"
fi

echo
verde "Respaldo completado. Conservados: $(listar_volcados | wc -l) volcados y $(listar_paquetes_de_medios | wc -l) paquetes de medios"
