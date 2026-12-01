/**
 * Solo para la copia «video» (55441): carga cuentas y recorridos **de prueba** para grabar el panel «Dónde se
 * equivocan más» en el video «Equivócate aquí». Nada de esto es uso real: las cuentas se llaman «Residente de prueba»,
 * los correos son de `prueba.invalid` y el video lleva el rótulo «Datos de prueba» toda la escena.
 *
 * Los recorridos son del caso 2833 y nombran sus tres pasos reales. El detalle de cada complicación es el texto que dio
 * la consola al grabar los errores (`avisos.json`), para que la tabla de abajo, si se ve, diga lo mismo que el video.
 *
 * Se puede correr más de una vez: borra antes lo que cargó la vez anterior (por el dominio del correo).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { randomBytes } from 'node:crypto'

process.loadEnvFile(resolve(process.cwd(), '.env'))
if (!process.env.DATABASE_URI?.includes(':55441/video')) {
  console.error('No es la copia del video; no hago nada.')
  process.exit(1)
}

// La carpeta de trabajo del video, con avisos.json: se corre desde la copia de la aplicación, no desde ella.
const S = process.env.CARPETA
if (!S) {
  console.error('Falta CARPETA: la carpeta de trabajo del video, con avisos.json.')
  process.exit(1)
}
const DOMINIO = '@panel-de-prueba.invalid'
const CASO = '2833'
const PASOS = [
  { paso: '6b076f136482145fe8055423', numero: 1, titulo: 'Abordaje medial de la tibia' },
  { paso: '6b076f136482145fe8055424', numero: 2, titulo: 'Reducción de la fractura oblicua' },
  { paso: '6b076f136482145fe8055425', numero: 3, titulo: 'Tornillo de compresión interfragmentaria' },
]

// Quién se equivocó dónde, residente por residente (15 cuentas; tres sin ninguna complicación). Las cifras no imitan
// a ningún programa: están puestas para que las tres barras se distingan y se lean.
type Gesto = [paso: number, resultado: string]
const RECORRIDOS: Gesto[][] = [
  [[1, 'lesion-vascular'], [2, 'fijacion-sin-reducir']],
  [[2, 'fijacion-sin-reducir'], [3, 'perforacion-pasada']],
  [[1, 'lesion-vascular'], [2, 'fijacion-sin-reducir']],
  [[2, 'fijacion-sin-reducir']],
  [[1, 'trazo-largo'], [2, 'fijacion-sin-reducir'], [3, 'perforacion-pasada']],
  [[2, 'fijacion-sin-reducir'], [2, 'fijacion-sin-reducir']],
  [[1, 'lesion-vascular']],
  [[2, 'reduccion-insuficiente'], [3, 'perforacion-pasada']],
  [[1, 'lesion-vascular'], [2, 'fijacion-sin-reducir']],
  [[2, 'fijacion-sin-reducir'], [3, 'perforacion-pasada'], [3, 'perforacion-pasada']],
  [[1, 'trazo-largo']],
  [[2, 'reduccion-insuficiente']],
  [],
  [],
  [],
]

async function main() {
  const avisos = JSON.parse(readFileSync(`${S}/avisos.json`, 'utf8'))
  const sinNumero = (t: string) => t.replace(/^\d+\.\s*/, '')
  const DETALLE: Record<string, string> = {
    'lesion-vascular': sinNumero(avisos[1].lesiones[0]),
    'fijacion-sin-reducir': sinNumero(avisos[2].bloqueo[0]),
    'perforacion-pasada': 'La broca pasó de largo la cortical opuesta: riesgo para las partes blandas.',
    'trazo-largo': 'La incisión es mayor de lo necesario.',
    'reduccion-insuficiente': 'La reducción no quedó dentro de los topes del paso.',
  }

  const { getPayload } = await import('payload')
  const config = (await import('@payload-config')).default
  const payload = await getPayload({ config })

  const viejas = await payload.find({ collection: 'usuarios', where: { email: { like: DOMINIO } }, limit: 100, overrideAccess: true, depth: 0 })
  for (const u of viejas.docs) {
    await payload.delete({ collection: 'actividad', where: { usuario: { equals: u.id } }, overrideAccess: true })
    await payload.delete({ collection: 'usuarios', id: u.id, overrideAccess: true })
  }
  console.log('borradas de antes:', viejas.docs.length)

  let n = 0
  for (const [i, gestos] of RECORRIDOS.entries()) {
    const numero = String(i + 1).padStart(2, '0')
    const cuenta = await payload.create({
      collection: 'usuarios',
      data: {
        nombre: `Residente de prueba ${numero}`,
        email: `residente-${numero}${DOMINIO}`,
        // Nadie entra con estas cuentas: la clave es aleatoria y no se guarda en ningún sitio.
        password: randomBytes(24).toString('base64url'),
        rol: 'lector',
        activo: true,
        pendiente: false,
        etapaDeFormacion: ['r1', 'r2', 'r3'][i % 3] as 'r1' | 'r2' | 'r3',
        procedencia: 'Programa de prueba',
      },
      overrideAccess: true,
      disableVerificationEmail: true,
    })
    const complicaciones = gestos.map(([p, resultado]) => ({ ...PASOS[p - 1], resultado, detalle: DETALLE[resultado] }))
    await payload.create({
      collection: 'actividad',
      data: {
        // El gancho de la colección lo pisa con `req.user` al crear (`Actividad.ts`), así que el valor no cambia nada;
        // se pone porque el tipo de `create` lo exige y, sin él, TypeScript lo reporta como un error de `draft`.
        usuario: cuenta.id,
        coleccion: 'cirugias',
        documentoId: CASO,
        puntaje: Math.max(0, 30 - 10 * new Set(gestos.map(([p]) => p)).size),
        puntajeMaximo: 30,
        complicaciones,
        modoDelRecorrido: 'practica',
      },
      user: cuenta,
      overrideAccess: true,
    })
    n++
  }
  console.log('cuentas y recorridos de prueba:', n)
  process.exit(0)
}

main().catch((e: unknown) => {
  console.error('Fallo:', e instanceof Error ? e.message : e)
  process.exit(1)
})
