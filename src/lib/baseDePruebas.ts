/**
 * La base contra la que corren las pruebas de integración (P-018, C2).
 *
 * Las de integración crean, cambian y borran filas de verdad: cuentas,
 * carpetas, casos, instituciones. Hasta aquí tomaban `DATABASE_URI` del `.env`,
 * y el `.env` es el de la aplicación: en Windows apunta a la base de desarrollo
 * del dueño, y en un servidor a la de producción. Bastaba olvidar poner otra
 * delante para que una pasada dejara filas de prueba en una base que no era de
 * pruebas. Pasó dos veces (D-244 y D-447), y la segunda dejó en la base del
 * dueño carpetas, bandejas y patologías que nadie había pedido.
 *
 * Lo que decide ahora no es el nombre de la base ni su puerto, sino una marca
 * que la propia base lleva: un comentario de base de datos (`COMMENT ON
 * DATABASE`) con el texto de `MARCA_DE_DESECHABLE`. Una base de producción o
 * de desarrollo no la tiene, y no la tiene por accidente: hay que ponerla a
 * propósito, y eso es justo lo que `npm run db:pruebas` hace al crear la suya.
 * Se pensó en una lista de puertos «de pruebas» (55432 a 55439), y se descartó:
 * un puerto no dice qué hay detrás, y cualquiera puede publicar la base de
 * producción en uno de ellos para mirarla.
 *
 * Cuál es la base de pruebas:
 *   - `BASE_DE_PRUEBAS`, si está puesta (en la shell o en el `.env`);
 *   - si no, la misma del `.env` con `_pruebas` al final del nombre. Así, sin
 *     escribir nada más, `trauma` se prueba en `trauma_pruebas`, del mismo
 *     servidor y con las mismas credenciales, y nunca en `trauma`.
 *
 * Una base que no lleva la marca, o que no responde, no se usa: las pruebas
 * reciben `URI_RECHAZADA`, que no lleva a ninguna base, y un motivo que dice
 * qué pasó y qué hacer. Con `EXIGIR_INTEGRACION=1` (D-108) eso es un fallo en
 * rojo; con `OMITIR_INTEGRACION=1`, una omisión pedida por escrito.
 */

export const MARCA_DE_DESECHABLE = 'traumahub:desechable'

/**
 * Lo que reciben las pruebas en vez de una base que no se puede usar.
 *
 * El puerto 1 en la propia máquina: la conexión se rechaza al instante y no
 * llega a ningún servidor. Una cadena vacía no valía: `pg`, sin cadena, se
 * conecta con sus valores por omisión —`localhost:5432` y el usuario del
 * sistema—, que en Windows es justo la base de desarrollo del dueño.
 */
export const URI_RECHAZADA = 'postgres://base-de-pruebas-rechazada@127.0.0.1:1/rechazada'

export const SUFIJO_DE_PRUEBAS = '_pruebas'

export type DecisionDeLaBase =
  | { uri: string; nombre: string; motivo: null }
  | { uri: typeof URI_RECHAZADA; nombre: string | null; motivo: string }

/** Lo que se mira del entorno. La firma abierta deja pasar `process.env` tal cual. */
interface Entorno {
  BASE_DE_PRUEBAS?: string
  DATABASE_URI?: string
  [variable: string]: string | undefined
}

/** La cadena de conexión de la base de pruebas, o `null` si no hay de dónde sacarla. */
export function uriDeLaBaseDePruebas(entorno: Entorno): string | null {
  const explicita = entorno.BASE_DE_PRUEBAS?.trim()
  if (explicita) return explicita
  const deLaAplicacion = entorno.DATABASE_URI?.trim()
  if (!deLaAplicacion) return null
  let url: URL
  try {
    url = new URL(deLaAplicacion)
  } catch {
    return null
  }
  const nombre = decodeURIComponent(url.pathname.replace(/^\//, ''))
  if (!nombre) return null
  // Si la del `.env` ya es una de pruebas, no se le añade otro sufijo: la base
  // de un worktree suele llamarse así, y `trauma_pruebas_pruebas` no existe.
  if (nombre.endsWith(SUFIJO_DE_PRUEBAS)) return url.toString()
  url.pathname = '/' + encodeURIComponent(nombre + SUFIJO_DE_PRUEBAS)
  return url.toString()
}

/**
 * `servidor:puerto/base`, para los mensajes.
 *
 * Nunca la cadena entera: lleva la contraseña, y los mensajes de las pruebas
 * acaban en la terminal, en el registro de un guion o pegados en un chat.
 */
export function nombreDeLaBase(uri: string): string {
  try {
    const url = new URL(uri)
    return `${url.hostname}:${url.port || '5432'}/${decodeURIComponent(url.pathname.replace(/^\//, ''))}`
  } catch {
    return '(una cadena de conexión que no se entiende)'
  }
}

/**
 * Decide la base de las pruebas. `leerMarca` devuelve el comentario de la base
 * (o `null` si no tiene), y lanza si no puede conectarse.
 */
export async function decidirLaBaseDePruebas(
  entorno: Entorno,
  leerMarca: (uri: string) => Promise<string | null>,
): Promise<DecisionDeLaBase> {
  const uri = uriDeLaBaseDePruebas(entorno)
  if (!uri) {
    return {
      uri: URI_RECHAZADA,
      nombre: null,
      motivo:
        'No hay base de pruebas: no están ni BASE_DE_PRUEBAS ni DATABASE_URI. ' +
        'Se crea con «npm run db:pruebas», que usa el servidor de DATABASE_URI.',
    }
  }
  const nombre = nombreDeLaBase(uri)
  let marca: string | null
  try {
    marca = await leerMarca(uri)
  } catch (error) {
    const causa = error instanceof Error ? error.message : String(error)
    return {
      uri: URI_RECHAZADA,
      nombre,
      motivo:
        `No se pudo comprobar la base de pruebas ${nombre} (${causa}). ` +
        'Si no existe, se crea con «npm run db:pruebas»; si es otra, se dice cuál con BASE_DE_PRUEBAS.',
    }
  }
  if (marca !== MARCA_DE_DESECHABLE) {
    return {
      uri: URI_RECHAZADA,
      nombre,
      motivo:
        `La base ${nombre} no está marcada como desechable, y las pruebas de integración escriben y borran filas: ` +
        'no se usa. Una base de pruebas se crea con «npm run db:pruebas»; una que ya lo es se marca con ' +
        `COMMENT ON DATABASE <nombre> IS '${MARCA_DE_DESECHABLE}'.`,
    }
  }
  return { uri, nombre, motivo: null }
}

/** El comentario de la base a la que lleva `uri`, con `pg`. Lanza si no se puede conectar. */
export async function leerLaMarca(uri: string): Promise<string | null> {
  // `pg` y `@types/pg` están en `devDependencies` con la versión que ya trae
  // `@payloadcms/db-postgres`, así que el árbol tiene un solo cliente y el
  // `package-lock.json` solo ganó las dos líneas de la raíz. Se intentó usar el
  // de esa dependencia sin declararlo, y `tests/unit/dependencias.test.ts` lo
  // rechaza con razón: el día que Payload cambie de cliente, esto caería con un
  // «Cannot find module» que no dice de dónde venía. Dinámico, para que lo
  // demás de este archivo se pueda leer sin cargar el cliente.
  const { Client } = (await import('pg')).default
  const cliente = new Client({ connectionString: uri, connectionTimeoutMillis: 5000 })
  // Sin esto, un corte de la conexión después de conectar (el servidor que se
  // reinicia) sale como evento `error` sin escuchar y tumba el proceso entero.
  cliente.on('error', () => undefined)
  await cliente.connect()
  try {
    const { rows } = await cliente.query<{ marca: string | null }>(
      "select shobj_description(oid, 'pg_database') as marca from pg_database where datname = current_database()",
    )
    return rows[0]?.marca ?? null
  } finally {
    await cliente.end().catch(() => undefined)
  }
}
