import { randomBytes, randomInt } from 'node:crypto'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { CollectionSlug, Payload } from 'payload'
import { leerColaDeRevision } from '@/app/(frontend)/admin-panel/revision/cola'

/**
 * «Por revisar» paginada contra PostgreSQL de verdad (`revision/cola.ts`).
 *
 * De integración porque la falla que arregla estaba en la consulta y no en la
 * cuenta: con `limit: 1000` la bandeja traía las 1000 más antiguas y decía que
 * eran 1000. Aquí se recorren todas las páginas y se compara con un recuento
 * hecho aparte, y se mira que los filtros de cada tramo —sobre todo el de «de
 * cualquier otro o de nadie», que en SQL tropieza con los NULL— dejen cada
 * ficha en un sitio y en uno solo.
 *
 * La base puede traer revisiones de otras pruebas en el mismo módulo, así que
 * de las fichas ajenas solo se exige que salgan una vez; el orden se comprueba
 * entre las que siembra esta prueba.
 */

const payload: Payload | null = await (async () => {
  try {
    const { getPayload } = await import('payload')
    const config = (await import('@payload-config')).default
    return await getPayload({ config })
  } catch {
    // Ver `acceso.test.ts`: el adaptador deja una promesa rechazada sin dueño.
    process.on('unhandledRejection', () => {})
    return null
  }
})()

type Fila = Record<string, unknown>
const POR_REVISAR = ['devuelta', 'pendiente', 'en-revision'] as const
const MODULO = 'maniobras'

describe.skipIf(payload === null)('la cola de revisión, por páginas', () => {
  const base = payload as Payload
  const marca = randomBytes(5).toString('hex')
  const sembradas: { coleccion: CollectionSlug; id: number }[] = []
  let quienMira = ''
  // El nombre de cada ficha sembrada por su número de ficha.
  const nombres = new Map<string, string>()

  const sembrar = async (coleccion: CollectionSlug, data: Fila) => {
    const fila = (await base.db.create({ collection: coleccion, data })) as unknown as Fila
    sembradas.push({ coleccion, id: fila.id as number })
    return fila
  }

  beforeAll(async () => {
    const cuenta = await sembrar('usuarios', { nombre: 'Revisora', rol: 'editor', email: `cola-${marca}@prueba.invalid` })
    const otra = await sembrar('usuarios', { nombre: 'Otro', rol: 'editor', email: `cola-otro-${marca}@prueba.invalid` })
    quienMira = String(cuenta.id)
    // Las fechas, viejas y distintas, para que el orden dentro de cada tramo
    // no dependa de la hora a la que corre la prueba.
    const fichas: [string, string, number | null, string][] = [
      ['devuelta-de-nadie', 'devuelta', null, '2020-01-01'],
      ['pendiente-1', 'pendiente', null, '2020-01-02'],
      ['pendiente-2', 'pendiente', null, '2020-01-03'],
      ['en-revision-de-otro', 'en-revision', otra.id as number, '2020-01-04'],
      ['devuelta-suya', 'devuelta', cuenta.id as number, '2020-01-05'],
      ['pendiente-suya', 'pendiente', cuenta.id as number, '2020-01-06'],
      ['lista', 'lista', cuenta.id as number, '2020-01-07'],
    ]
    for (const [nombre, estado, asignadaA, dia] of fichas) {
      const documentoId = String(randomInt(100_000_000, 999_999_999))
      nombres.set(documentoId, nombre)
      await sembrar('revisiones', {
        coleccion: MODULO,
        documentoId,
        titulo: `${nombre} ${marca}`,
        origen: 'manual',
        estado,
        asignadaA,
        createdAt: `${dia}T12:00:00.000Z`,
      })
    }
  })

  afterAll(async () => {
    for (const { coleccion, id } of sembradas.reverse()) {
      await base.db.deleteOne({ collection: coleccion, where: { id: { equals: id } } }).catch(() => {})
    }
  })

  const recorrer = async (soloSuyas: boolean, porPagina: number) => {
    const primera = await leerColaDeRevision(base, {
      modulos: [MODULO],
      estados: POR_REVISAR,
      usuarioId: quienMira,
      soloSuyas,
      pagina: '1',
      porPagina,
    })
    const filas = [...primera.filas]
    for (let p = 2; p <= primera.paginas; p++) {
      const siguiente = await leerColaDeRevision(base, {
        modulos: [MODULO],
        estados: POR_REVISAR,
        usuarioId: quienMira,
        soloSuyas,
        pagina: String(p),
        porPagina,
      })
      expect(siguiente.total).toBe(primera.total)
      filas.push(...siguiente.filas)
    }
    return { ...primera, todas: filas }
  }
  const lasSembradas = (filas: Fila[]) =>
    filas.map((f) => nombres.get(String(f.documentoId))).filter((n): n is string => n !== undefined)

  it('cuenta la vista entera y cada ficha sale en una sola página', async () => {
    const { totalDocs } = await base.count({
      collection: 'revisiones',
      where: { and: [{ coleccion: { equals: MODULO } }, { estado: { in: [...POR_REVISAR] } }] },
      overrideAccess: true,
    })
    // Al menos tres páginas, para que haya una que cruce de un tramo a otro.
    const porPagina = Math.max(2, Math.floor(totalDocs / 3))
    const { total, todas, paginas } = await recorrer(false, porPagina)

    expect(total).toBe(totalDocs)
    expect(paginas).toBeGreaterThanOrEqual(3)
    expect(todas).toHaveLength(totalDocs)
    expect(new Set(todas.map((f) => f.id)).size).toBe(totalDocs)
  })

  it('pone delante lo devuelto, y dentro de cada grupo lo suyo y lo más antiguo', async () => {
    const { todas, suyas } = await recorrer(false, 2)
    expect(lasSembradas(todas)).toEqual([
      'devuelta-suya',
      'devuelta-de-nadie',
      'pendiente-suya',
      'pendiente-1',
      'pendiente-2',
      'en-revision-de-otro',
    ])
    expect(suyas).toBe(2)
  })

  it('con «solo las asignadas a mí» trae las suyas y nada más', async () => {
    const { todas, total } = await recorrer(true, 1)
    expect(total).toBe(2)
    expect(lasSembradas(todas)).toEqual(['devuelta-suya', 'pendiente-suya'])
  })

  it('una página que no existe lleva a la última', async () => {
    const cola = await leerColaDeRevision(base, {
      modulos: [MODULO],
      estados: POR_REVISAR,
      usuarioId: quienMira,
      soloSuyas: true,
      pagina: '99',
      porPagina: 1,
    })
    expect(cola.pagina).toBe(2)
    expect(lasSembradas(cola.filas)).toEqual(['pendiente-suya'])
  })
})
