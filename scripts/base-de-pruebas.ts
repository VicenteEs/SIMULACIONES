/**
 * Crea la base de las pruebas de integración, la marca como desechable y la
 * deja con las migraciones al día (P-018, C2).
 *
 *   npm run db:pruebas                # la crea si no está, y la pone al día
 *   npm run db:pruebas -- --rehacer   # la borra y la rehace desde cero
 *
 * Cuál es la base lo dice `src/lib/baseDePruebas.ts`: `BASE_DE_PRUEBAS`, o la
 * del `.env` con `_pruebas` al final, en el mismo servidor y con las mismas
 * credenciales. Las pruebas solo usan una base con la marca, y la marca solo la
 * pone este guion, sobre una base que crea él mismo: nunca marca una que ya
 * existía sin ella, porque esa podría ser una de verdad con un nombre parecido.
 * Si hace falta usar otra que ya es de pruebas, se marca a mano, sabiendo cuál.
 *
 * Por qué se migra aquí y no al arrancar las pruebas: en las pruebas Payload no
 * ajusta el esquema solo (`push` es únicamente de `next dev`, ver
 * `payload.config.ts`), así que una base vacía da `relation "segmentos" does
 * not exist`. Y `payload migrate` sobre una base por la que pasó `next dev`
 * abre una pregunta que se queda esperando para siempre (AGENTS.md); por eso,
 * si la encuentra así, se niega y pide `--rehacer`.
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import pg from 'pg'
import { MARCA_DE_DESECHABLE, nombreDeLaBase, uriDeLaBaseDePruebas } from '../src/lib/baseDePruebas'

const archivoEnv = resolve(process.cwd(), '.env')
if (existsSync(archivoEnv)) process.loadEnvFile(archivoEnv)

function salir(mensaje: string): never {
  console.error(mensaje)
  process.exit(1)
}

async function conectar(uri: string): Promise<pg.Client> {
  const cliente = new pg.Client({ connectionString: uri, connectionTimeoutMillis: 10_000 })
  cliente.on('error', () => undefined)
  await cliente.connect()
  return cliente
}

async function main() {
  const rehacer = process.argv.includes('--rehacer')
  const uri = uriDeLaBaseDePruebas(process.env)
  if (!uri) salir('No hay de dónde sacar la base de pruebas: faltan BASE_DE_PRUEBAS y DATABASE_URI (en la shell o en .env).')
  const url = new URL(uri)
  const nombre = decodeURIComponent(url.pathname.replace(/^\//, ''))
  // El nombre va dentro de `create database` y `drop database`, que no admiten
  // parámetros: solo se aceptan nombres que no hace falta escapar.
  if (!/^[a-z0-9_]+$/.test(nombre)) salir(`El nombre «${nombre}» no se acepta: solo minúsculas, cifras y «_».`)
  const legible = nombreDeLaBase(uri)

  // Las órdenes sobre la base (crearla, borrarla, comentarla) se dan desde la
  // de mantenimiento del mismo servidor, `postgres`, que existe siempre.
  const mantenimiento = new URL(uri)
  mantenimiento.pathname = '/postgres'
  const servidor = await conectar(mantenimiento.toString()).catch((error: Error) =>
    salir(`No se pudo conectar al servidor de ${legible}: ${error.message}`),
  )
  try {
    const { rows } = await servidor.query<{ marca: string | null }>(
      "select shobj_description(oid, 'pg_database') as marca from pg_database where datname = $1",
      [nombre],
    )
    const existe = rows.length > 0
    if (existe && rows[0].marca !== MARCA_DE_DESECHABLE) {
      salir(
        `La base ${legible} ya existe y no está marcada como desechable: no se toca. ` +
          'Si es de pruebas, se marca a mano; si no, BASE_DE_PRUEBAS dice cuál usar.',
      )
    }
    if (existe && rehacer) {
      await servidor.query(`drop database ${nombre} with (force)`)
      console.log(`borrada ${legible}`)
    }
    if (!existe || rehacer) {
      await servidor.query(`create database ${nombre}`)
      await servidor.query(`comment on database ${nombre} is '${MARCA_DE_DESECHABLE}'`)
      console.log(`creada ${legible}, marcada como desechable`)
    } else {
      console.log(`ya estaba ${legible}, marcada como desechable`)
    }
  } finally {
    await servidor.end().catch(() => undefined)
  }

  const base = await conectar(uri)
  try {
    const { rows } = await base.query<{ hay: boolean }>(
      "select to_regclass('public.payload_migrations') is not null as hay",
    )
    if (rows[0]?.hay) {
      const conDev = await base.query('select 1 from payload_migrations where batch = -1 limit 1')
      if (conDev.rowCount) {
        salir(
          `Por ${legible} pasó «next dev» (tiene la fila de batch = -1), y «payload migrate» se quedaría ` +
            'esperando una respuesta. Se rehace con «npm run db:pruebas -- --rehacer».',
        )
      }
    }
  } finally {
    await base.end().catch(() => undefined)
  }

  // `payload migrate` con la base de pruebas y sin correo, como las pruebas. El
  // tope de tiempo es por si alguna vez abre una pregunta que este guion no
  // previó: mejor un error a los diez minutos que un proceso esperando sin fin.
  const resultado = spawnSync(process.execPath, [resolve('node_modules/payload/bin.js'), 'migrate'], {
    env: { ...process.env, DATABASE_URI: uri, SMTP_HOST: '' },
    stdio: ['ignore', 'inherit', 'inherit'],
    timeout: 600_000,
  })
  if (resultado.status !== 0) salir(`«payload migrate» sobre ${legible} no terminó bien.`)
  console.log(`${legible} lista para las pruebas de integración`)
}

main().catch((error: unknown) => salir(error instanceof Error ? error.message : String(error)))
