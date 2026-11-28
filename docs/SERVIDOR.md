# Poner la plataforma en el servidor privado

Guía única para llevar esto a un servidor Ubuntu al que solo usted tiene
acceso. Está escrita para leerse de arriba abajo la primera vez y para
consultarse por secciones después.

Resumen de lo que hay que teclear, si tiene prisa:

```bash
git clone git@github.com:VicenteEs/SIMULACIONES.git plataforma
cd plataforma
./scripts/instalar-servidor.sh
```

Eso es todo. El script instala Docker si falta, genera los secretos, construye
la imagen, levanta los contenedores, programa el respaldo diario y comprueba
que todo responda. Lo único que no hace es el proxy con HTTPS que publica la
plataforma, que en cada servidor es distinto (sección 2).

---

## 1. Qué hace falta antes

| Requisito | Detalle |
|---|---|
| Ubuntu Server 22.04 o 24.04 LTS | Es la base para la que está escrito el script (D-023) |
| Un usuario normal con `sudo` | **No** se despliega como root; el script se niega |
| Clave SSH registrada en GitHub | Para poder clonar el repositorio privado |
| Un proxy inverso con HTTPS en la red docker `proxy` | Es la vía de entrada por omisión (D-223): Nginx Proxy Manager en `ved`, Caddy en Contabo |

Docker **no** hace falta instalarlo a mano: si no está, el script lo instala
desde el repositorio oficial y pide confirmación antes.

Comprobación rápida, ya en el servidor:

```bash
whoami && sudo -v && ssh -T git@github.com
```

---

## 2. La instalación

```bash
git clone git@github.com:VicenteEs/SIMULACIONES.git plataforma
cd plataforma
./scripts/instalar-servidor.sh
```

El script pregunta una sola cosa: la **dirección pública** de la plataforma,
con el prefijo al final, porque la aplicación se compila bajo `/traumahub`: por
ejemplo `https://NOMBRE-DEL-SERVIDOR/traumahub`. En lo que sigue, SU-DIRECCION
es esa dirección completa.

Lo demás lo resuelve solo:

1. Instala Docker si falta y comprueba que su usuario pueda usarlo.
2. Genera `.env` con una contraseña de base y un `PAYLOAD_SECRET` aleatorios,
   con permisos `600`. **Si ya existe un `.env`, no lo toca.**
3. Prepara `backups/` con los permisos que necesitan a la vez el contenedor
   (que corre como uid 1001) y su usuario del servidor.
4. Copia el override de `despliegue/paginas` como `docker-compose.override.yml`
   y crea la red docker `proxy` si no existe. Un override que ya esté no lo
   toca: puede llevar cambios propios del servidor.
5. Llama a `scripts/deploy.sh`, que construye y levanta todo.
6. Programa el respaldo diario con un temporizador de `systemd`, o en el
   `crontab` si la máquina no lo trae.
7. Ejecuta `scripts/salud.sh` y muestra el estado final.

Si algo falla, el script se detiene y dice qué pasó. Volver a ejecutarlo es
seguro: todo lo que ya está hecho se detecta y se salta.

### Publicar el servicio

Al terminar, la plataforma corre pero nadie llega a ella desde fuera: falta el
proxy. Tiene que estar en la red docker `proxy`, poner el HTTPS y llevar
`/traumahub` a `http://traumahub:3000`. Cómo se hizo en `ved`, con Nginx Proxy
Manager, está en `despliegue/paginas/LEEME.md`; en Contabo es un Caddy en su
propio compose. Mientras el proxy no esté, `./scripts/salud.sh` dice que todo
va bien, porque mira por dentro: la prueba de verdad es abrir SU-DIRECCION.

### La primera cuenta

Abra `https://SU-DIRECCION/instalar` y cree la primera cuenta. **Esa primera
queda como administradora y activa automáticamente** (D-028), y la pantalla
desaparece en cuanto existe: no se puede crear una segunda por ahí. Todas las
siguientes nacen como lectoras desactivadas y se habilitan desde el panel.

Al terminar queda dentro de `https://SU-DIRECCION/admin-panel`. Ese es el único
panel de la plataforma: contenido, cuentas, permisos, actividad, estadísticas,
respaldos y estado del sistema se gestionan desde ahí. Los residentes entran
por `https://SU-DIRECCION/entrar`.

> La interfaz de administración de Payload ya no existe en esta plataforma
> (D-038). La ruta `/admin` se conserva solo para que los enlaces y marcadores
> antiguos no den en un 404 sin explicación: `/admin/login` y `/admin/logout`
> van a `/entrar`, todo lo demás va a `/admin-panel`, y en una instalación sin
> ninguna cuenta todo va a `/instalar`. Los `/admin/reset/<testigo>` de algún
> correo antiguo ya no tienen pantalla propia a la que llegar: acaban en
> `/admin-panel` y, sin sesión, en la portada. No se pierde nada, porque el
> testigo caduca al cabo de una hora y ninguno de aquellos enlaces sigue vivo.
> El correo actual se arma en `src/collections/Usuarios.ts` y apunta a
> `/clave/<testigo>`.

---

## 3. Operación del día a día

Todos los comandos se ejecutan desde el directorio del clon.

| Qué quiere | Comando |
|---|---|
| Ver si todo está bien | `./scripts/salud.sh` |
| Actualizar a la última versión | `./scripts/actualizar.sh` |
| Respaldar ahora | `./scripts/respaldar.sh --verificar` |
| Restaurar un respaldo | `./scripts/restaurar.sh backups/base-AAAAMMDD-HHMMSS.sql.gz` |
| Restaurar uno cifrado | `./scripts/restaurar.sh backups/base-AAAAMMDD-HHMMSS.sql.gz.age ~/llave-respaldos.txt` |
| Ver el registro en vivo | `docker compose logs -f app` |
| Reiniciar la aplicación | `docker compose restart app` |

`salud.sh` devuelve un código distinto de cero si algo va mal, así que sirve
también para encadenarlo con otra cosa o para vigilarlo desde fuera.

### Actualizar

```bash
./scripts/actualizar.sh
```

Comprueba que no haya cambios sin confirmar en el servidor, trae lo nuevo,
respalda la base, reconstruye y espera a que la aplicación responda. **Si la
versión nueva no arranca, vuelve sola a la anterior** —imagen y código— y
muestra el registro. Un despliegue que deja la plataforma caída y se marcha es
peor que uno que falla.

Entre reconstruir y cambiar el contenedor **ensaya los casos del simulador**
(D-373, D-386): copia el contenido de la base, sin cuentas ni actividad, a una
base temporal, le aplica las migraciones nuevas y abre en ella cada caso con el
código nuevo. Si alguno deja de leerse, o su resolución de referencia cambia de
nota sin que el caso cambiara, el despliegue se para sin haber tocado nada. Para
desplegar igual, sabiendo lo que se rompe:

```bash
SIN_ENSAYO=1 ./scripts/actualizar.sh
```

---

## 4. Respaldos

Es la parte que conviene entender bien, porque el día que importe será tarde
para leerla.

### Qué se respalda y cuándo

- **Automático:** todos los días a las 03:00, por un temporizador de `systemd`.
  Si el servidor estaba apagado a esa hora, el respaldo se hace al encender
  (`Persistent=true`) en lugar de perderse. Si la máquina no trae `systemd`,
  `instalar-servidor.sh` deja la misma orden en el `crontab` del usuario, a la
  misma hora: es el camino de repuesto y pierde la recuperación al encender.
- **Qué incluye:** un volcado completo de PostgreSQL (`base-*.sql.gz`) y un
  archivo con los medios subidos (`medios-*.tar.gz`). Con la llave puesta, los
  dos salen cifrados y llevan `.age` al final (ver «Cifrado», más abajo).
- **Dónde:** el directorio `backups/` del clon, en el servidor, fuera del
  contenedor. Sobrevive a cualquier despliegue.
- **Los medios, solo cuando cambian** (D-467). Antes de copiarlos se comparan
  el nombre, el tamaño y la fecha de cada archivo con los de la última copia; si
  no cambió nada y esa copia tiene menos de 7 días (`MEDIOS_REPETIR_CADA`), no
  se repite, y `backups/.medios-iguales` anota qué paquete vale para ese
  volcado. La base sí se vuelca cada noche: pesa unos 40 MB, y los medios, 2 GB
  que casi nunca cambian.
- **Cuánto se guarda:** la base, 30 días (`DIAS_A_CONSERVAR`); los medios, 14
  (`MEDIOS_DIAS_A_CONSERVAR`), que nunca pueden pasar de los de la base: el
  aviso de privacidad promete treinta. Se cambian en el `.env`.
- **Espacio:** el respaldo no empieza si después no quedarían libres 5 GB
  (`RESERVA_DE_DISCO_MB`), porque la base de la plataforma escribe en el mismo
  disco. Falla, lo dice y no toca nada.
- **Verificación:** cada respaldo automático se comprueba (`--verificar`): se
  descomprime y se busca la cabecera de un volcado real. Si no la tiene, la
  tarea falla y queda constancia en el registro, en lugar de dejar un archivo
  corrupto que parece bueno en el listado.

Estado y registro del temporizador:

```bash
systemctl status plataforma-respaldo.timer
systemctl list-timers plataforma-respaldo.timer
journalctl -u plataforma-respaldo.service -n 50
```

### Cifrado

Los respaldos se cifran con [age](https://age-encryption.org) para una llave
**pública** (decisión D-295). El servidor puede cifrar sus copias pero no
leerlas: la llave **privada**, la única que las abre, no está en ningún
servidor. Una copia robada —del disco, de la que se lleva otra máquina, de un
portátil— no sirve sin ella.

**La llave, una sola vez y en su propio equipo, no en el servidor:**

```bash
age-keygen -o llave-respaldos.txt
```

Escribe la privada en el archivo y enseña la pública por pantalla (`Public key:
age1…`). La privada se guarda en **dos lugares distintos**, por ejemplo el
gestor de contraseñas y un pendrive que se guarda aparte. Perderla es perder
todos los respaldos cifrados con ella, y no hay manera de recuperarla.

**En el servidor**, `age` y la pública:

```bash
sudo apt install age
```

```bash
RESPALDOS_DESTINATARIO=age1…   # en .env, la línea que enseñó age-keygen
```

y recrear la aplicación para que el botón del panel también la use
(`docker compose up -d app`). `./scripts/salud.sh` comprueba las piezas en su
apartado «Cifrado de los respaldos»: que la llave del `.env` sea válida, que
haya `age` en el servidor y en la imagen, y que la aplicación cifre para la
misma llave que el cron.

Lo que conviene saber:

- **Sin `RESPALDOS_DESTINATARIO`** los respaldos salen en claro, con un aviso,
  y `salud.sh` lo marca como problema. Con la llave puesta pero sin `age`, o
  con la llave mal copiada, no se respalda: el guion se detiene antes que dejar
  un volcado legible donde se prometió que no lo habría.
- **La verificación de cada noche se hace antes de cifrar**, porque después el
  servidor ya no puede leer lo que escribió.
- **Comprobar un respaldo** sin escribirlo descifrado en ninguna parte, en su
  propio equipo y después de descargarlo:

  ```bash
  age -d -i llave-respaldos.txt base-AAAAMMDD-HHMMSS.sql.gz.age | gzip -t && echo integro
  ```

- **Los respaldos de antes de la llave** siguen en claro hasta que vencen sus
  treinta días, y `salud.sh` dice cuántos quedan. Para no esperar, se cifran a
  mano sin perder su fecha, que es la que mira la retención:

  ```bash
  destinatario=$(grep '^RESPALDOS_DESTINATARIO=' .env | cut -d= -f2-)
  for f in backups/base-*.sql.gz backups/medios-*.tar.gz; do
    [ -f "$f" ] || continue
    age -r "$destinatario" -o "$f.age" "$f" && touch -r "$f" "$f.age" && rm "$f"
  done
  ```

### Respaldar y descargar desde el panel

En `/admin-panel/respaldos` puede crear un respaldo con un botón, ver los que
hay con su fecha y tamaño, **descargarlos** y eliminar los que sobren. La
página es solo para administradores.

El archivo que sale del botón se llama igual y vive en el mismo directorio que
el del respaldo automático: un solo sistema, no dos que se ignoran, y
`restaurar.sh` restaura por igual uno hecho a mano y uno de las 03:00. Con un
límite que conviene tener claro: el panel vuelca **solo la base**
(`base-*.sql.gz`). El archivo de los medios (`medios-*.tar.gz`) lo escribe
únicamente `scripts/respaldar.sh`. Una copia completa son los dos archivos, así
que llevarse solo el del panel deja fuera las imágenes, los videos y los
modelos subidos.

El panel avisa en el resumen si el último respaldo tiene más de dos días, y
marca cada uno como «Cifrado» o «Sin cifrar». Lo que se descarga de un
respaldo cifrado sigue cifrado: se abre con la llave privada, en el propio
equipo.

### Copia fuera del servidor

Un respaldo que vive en la misma máquina que la base protege del error, no del
incendio. Si tiene otra máquina en la tailnet, agregue al `.env`:

```bash
COPIA_REMOTA=usuario@otra-maquina:/ruta/respaldos-trauma
```

`respaldar.sh` copiará ahí cada volcado con `rsync` después de crearlo. Si la
copia falla, el respaldo local se conserva igual y el script avisa: perder la
copia externa no es motivo para perder también la local.

La alternativa manual, igual de válida: descargar de vez en cuando un respaldo
desde el panel y guardarlo donde corresponda.

### Restaurar

```bash
./scripts/restaurar.sh backups/base-20260906-030000.sql.gz
```

El script, en este orden: comprueba que el archivo sea un volcado legible, pide
que escriba `RESTAURAR` con esas letras, **respalda el estado actual**, detiene
la aplicación para que no escriba a mitad de la restauración, restaura, cuenta
las cuentas recuperadas y vuelve a levantar la aplicación.

Un respaldo cifrado se abre con la llave privada, que se trae al servidor solo
para esto y se borra al terminar:

```bash
scp llave-respaldos.txt servidor:~/llave-respaldos.txt     # desde su equipo
./scripts/restaurar.sh backups/base-20260906-030000.sql.gz.age ~/llave-respaldos.txt
rm -f ~/llave-respaldos.txt
```

El volcado descifrado pasa por un temporal que el guion borra siempre, salga
bien o mal, y el respaldo del estado previo sale cifrado como cualquier otro.

> **Nunca se restaura un respaldo de producción en un servidor de pruebas ni en
> un equipo de desarrollo** (BITACORA, D-295). Son los datos de personas reales,
> y el aviso de privacidad dice dónde están y quién los ve. Para probar una
> restauración, se respalda y se restaura el propio servidor de pruebas.

Restaurar devuelve a la base todo lo que había en la fecha del respaldo,
también las cuentas que se eliminaron después a petición de su dueño. Antes de
volver a abrir la plataforma hay que eliminarlas otra vez, con el registro de
solicitudes que se lleva fuera de los servidores: el procedimiento está en la
BITACORA, D-296 («Cómo se atiende una solicitud sobre los datos», paso 6).

Los archivos subidos los repone en el mismo paso, pero solo si en `backups/`
hay un `medios-*.tar.gz` con la **misma marca de tiempo** que el volcado, o si
`backups/.medios-iguales` dice que esa noche los medios eran los de un paquete
anterior (D-467). Restaurar medios de otro día junto a una base de hoy deja
fichas apuntando a archivos que no existen, así que ante la duda no los toca y
lo dice. Es la otra
cara del límite del panel: un volcado creado desde ahí nunca tiene medios de su
misma fecha.

> **Un respaldo que nunca se restauró no es un respaldo.** Pruebe una
> restauración ahora, con la plataforma todavía vacía, y no el día que haga
> falta de verdad.

### Traer los datos desde el servidor de Windows

El contenido no viaja por git: `medios/`, `backups/` y `ejemplos/` están
ignorados a propósito, y la base nunca estuvo en el repositorio. Un `git clone`
en el Ubuntu deja la plataforma **vacía**. Lo que ya hay —las fichas de ejemplo,
los catálogos del simulador, las preparaciones del atlas, las cuentas y los
archivos subidos— se trae con un respaldo de allí restaurado aquí.

**1. En el Windows, el respaldo final.** Con el servicio parado, para que nadie
escriba entre el respaldo y el cambio de servidor:

```powershell
Set-Location C:\Users\vicen\simulaciones
Stop-Service traumahub
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\respaldar.ps1
```

Deja en `backups\` un `base-MARCA.sql.gz` y un `medios-MARCA.tar.gz` con **la
misma marca**. Hacen falta los dos.

**2. En el Ubuntu, instalar primero.** `./scripts/instalar-servidor.sh` como en
la sección 2, hasta que `./scripts/salud.sh` salga bien. **No cree la primera
cuenta en `/instalar`**: las cuentas vienen en el respaldo, y la que se creara
ahí se borraría al restaurar.

**3. Copiar los dos archivos** a la carpeta `backups/` del repositorio en el
Ubuntu —`RUTA` es donde se clonó—, desde el Windows:

```powershell
scp backups\base-MARCA.sql.gz backups\medios-MARCA.tar.gz usuario@servidor:RUTA/backups/
```

**4. Restaurar:**

```bash
./scripts/restaurar.sh backups/base-MARCA.sql.gz
```

Repone la base y, al ver el `medios-` de la misma marca, los archivos.

**5. Comprobar antes de apagar nada.** Entrar con la cuenta de siempre —la
contraseña es la misma—, abrir una ficha con imagen y el caso del simulador, y
ver que el modelo 3D carga. Solo entonces se retira el Windows; hasta ese
momento es la copia buena. No se le vuelve a arrancar `traumahub` para escribir:
lo que se escriba allí después del paso 1 no está en el Ubuntu.

Lo que se comprobó para que esto funcione, y lo que lo rompería:

- **La versión de PostgreSQL.** Allí 17.11, aquí `postgres:17-alpine`: la misma
  mayor. El volcado trae `\restrict`, que exige un `psql` 17.6 o posterior; una
  imagen `17-alpine` bajada hace meses no lo entiende. `docker compose pull db`
  antes de restaurar.
- **El usuario de la base.** El volcado dice `OWNER TO trauma` en cada tabla. El
  instalador crea ese mismo usuario; si en el `.env` del Ubuntu se cambió
  `POSTGRES_USER`, la restauración falla en la primera tabla —sin dañar nada,
  porque va en una transacción—.
- **El prefijo no importa.** Una base de antes del 2026-11-15 guarda
  direcciones con el prefijo de quien la escribió (`/simulaciones` en el
  Windows, `/traumahub` en ved), pero Payload recalcula la de cada archivo al
  leerla, con el nombre del archivo y la configuración del servidor que la
  sirve. Desde la migración `20261115_130004_datos_sin_prefijo` la base ya no
  guarda ninguno (D-370), y la migración se lo quita a la que llegue con él. El
  Ubuntu puede salir con otro prefijo o sin ninguno.
- **Las migraciones.** El volcado trae su tabla `payload_migrations`, sin la
  marca de modo desarrollo. Si el código del Ubuntu es más nuevo que el
  respaldo, las pendientes se aplican solas al levantar la aplicación.
- **`PAYLOAD_SECRET` es otro**, porque el instalador genera el suyo. Las
  contraseñas no dependen de él y siguen valiendo; las sesiones abiertas y los
  enlaces de contraseña ya enviados, no.
- **El `.env` no se copia del Windows.** Trae su dirección pública, su prefijo y
  rutas de Windows. Del de allí solo se pasan a mano los `SMTP_*`, si se quiere
  el mismo correo saliente.

`ejemplos/tibia-de-prueba.glb` está ignorado por git, pero no se pierde: es el
origen de un modelo ya subido, que viaja dentro del `medios-`. Si se quiere
conservar también el archivo suelto, se copia con `scp` como los otros.

---

## 5. Cómo está montado

```
                    ┌─────────────────────────────┐
   internet ───────▶│ proxy con HTTPS (su compose)│
                    └──────────────┬──────────────┘
                                   │ red docker «proxy»
                                   │ traumahub:3000
                    ┌──────────────▼──────────────┐
                    │  traumahub-app  (uid 1001)  │
                    │  Next.js + Payload          │
                    └──────┬───────────────┬──────┘
                           │ red interna   │ volúmenes
                    ┌──────▼──────┐  ┌─────▼────────────────┐
                    │  trauma-db  │  │ medios: /app/medios  │
                    │ PostgreSQL  │  │ ./backups: /backups  │
                    └─────────────┘  └──────────────────────┘
```

Puntos que conviene tener presentes:

- La aplicación **no publica ningún puerto** en el anfitrión: la única entrada
  es el proxy, por la red `proxy`, igual que las demás páginas del servidor.
- La base publica el 5432 **solo en `127.0.0.1`**, nunca en `0.0.0.0`, para
  respaldos e inspección desde el propio servidor: sigue invisible para la red
  local y para internet.
- El contenedor no corre como root (uid 1001).
- Los medios subidos y los respaldos viven fuera de la imagen, de modo que
  reconstruirla no borra nada.
- `/api/salud` es el único extremo propio de la API que no pide sesión, y no
  revela nada: solo si la aplicación está en pie y si la base responde. Los de
  autenticación de Payload tampoco la piden, porque son justamente los que la
  abren. Entre las pantallas, tampoco piden sesión `/entrar`, `/clave`,
  `/instalar` y `/creditos`: ninguna de ellas muestra contenido docente. La
  portada sin sesión enseña la presentación y el enlace a `/entrar`, nada más.

### La alternativa: Cloudflare

Si algún día hay dominio propio, existe la otra vía (D-223):

```bash
TUNEL=cloudflare ./scripts/instalar-servidor.sh
```

Con ella el túnel corre como contenedor dentro del compose y la aplicación no
publica **ningún** puerto en el anfitrión. Hace falta el token del túnel en
`CLOUDFLARE_TUNNEL_TOKEN`. Ver `docs/CLOUDFLARE.md`.

---

## 6. Cuando algo va mal

Empiece siempre por lo mismo:

```bash
./scripts/salud.sh
```

Dice, en una pantalla, si los contenedores corren, si la base acepta
conexiones y cuánto pesa, si la aplicación responde y alcanza la base, cuándo
fue el último respaldo y cuánto disco queda.

| Síntoma | Dónde mirar |
|---|---|
| La página no carga | `docker compose logs --tail 100 app`, y si la aplicación está sana, el proxy |
| «No autorizado» en todo | La cuenta existe pero no está activa; actívela en `/admin-panel/usuarios` |
| Nadie recibe correos | No hay SMTP configurado; el panel entrega el enlace de clave a mano (`docs/CORREO.md`) |
| Se quedó fuera del panel | `npx tsx scripts/restablecer-clave.ts correo@ejemplo.cl` genera un enlace de un solo uso |
| El disco se llenó | `du -sh backups/* \| sort -h`; casi todo son los `medios-*`: baje `MEDIOS_DIAS_A_CONSERVAR` |

La plataforma se niega a dejar sin administrador activo: no se puede quitar el
rol ni desactivar la única cuenta que administra. La regla no vive en el panel
sino en la colección —`src/collections/hooks/autobloqueo.ts`, enganchado desde
`src/collections/Usuarios.ts`—, de modo que la respeta también cualquier
escritura que entre por la API. Eso evita el modo más común de quedarse
encerrado fuera.

---

## 7. Qué guardar en lugar seguro

Del servidor, dos cosas:

1. El archivo **`.env`**. Sin `PAYLOAD_SECRET` no se puede leer ninguna sesión;
   sin `POSTGRES_PASSWORD` no se abre la base de un respaldo restaurado en otra
   máquina.
2. Un **respaldo reciente** descargado fuera del servidor.

Con esas dos cosas, la plataforma se reconstruye en una máquina nueva con el
mismo `git clone` y `./scripts/instalar-servidor.sh`, copiando el `.env` antes
de ejecutarlo y restaurando el volcado después.
