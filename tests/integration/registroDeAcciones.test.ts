import { describe, it, expect, afterAll } from 'vitest'
import type { Payload } from 'payload'
import { commitTransaction, createLocalReq, initTransaction, killTransaction } from 'payload'
import { conElMotivo } from './conElMotivo'

/**
 * O-092 (P-018, C3): una línea del registro que no se puede escribir no deshace
 * el acto que anotaba.
 *
 * Antes, la línea iba en la transacción del acto y sin más resguardo. Si fallaba
 * —aquí, por una cuenta que no existe, que es como se vio: una base recién
 * creada sin la cuenta 1 hacía fallar las 7 de `estructuras.test.ts`—,
 * `payload.create` llamaba a `killTransaction` y deshacía la transacción
 * entera: lo que el gancho guardaba se perdía y la pantalla decía «bien».
 */

type IntentoDeConexion = { payload: Payload; fallo: null } | { payload: null; fallo: string }

const intento: IntentoDeConexion = await (async (): Promise<IntentoDeConexion> => {
  try {
    const { getPayload } = await import('payload')
    const config = (await import('@payload-config')).default
    return { payload: await getPayload({ config }), fallo: null }
  } catch (error) {
    process.on('unhandledRejection', () => {})
    return { payload: null, fallo: error instanceof Error ? error.message : String(error) }
  }
})()

const estaEnIntegracionContinua = !['', 'false', '0'].includes(process.env.CI ?? '')
const seExigen = estaEnIntegracionContinua || process.env.EXIGIR_INTEGRACION === '1'
const permisoParaOmitir = process.env.OMITIR_INTEGRACION === '1' && !seExigen

describe('las pruebas del registro de acciones no se omiten solas', () => {
  it('la base respondió, o alguien pidió omitirlas por escrito', () => {
    if (intento.fallo === null || permisoParaOmitir) return
    expect(permisoParaOmitir, `La base no respondió: ${conElMotivo(intento.fallo)}`).toBe(true)
  })
})

describe.skipIf(intento.payload === null)('el registro de acciones dentro de una transacción', async () => {
  const payload = intento.payload as Payload
  const { registrarAccion } = await import('@/lib/registroServidor')
  const marca = `c3-${Date.now()}`
  const creados: number[] = []
  const titulos: string[] = []

  afterAll(async () => {
    for (const id of creados) {
      await payload.delete({ collection: 'tipos-de-ficha', id, overrideAccess: true }).catch(() => undefined)
    }
    if (titulos.length) {
      await payload.delete({
        collection: 'registro-de-acciones',
        where: { titulo: { in: titulos } },
        overrideAccess: true,
      })
    }
  })

  const lineasCon = async (titulo: string) =>
    (
      await payload.find({
        collection: 'registro-de-acciones',
        where: { titulo: { equals: titulo } },
        overrideAccess: true,
        depth: 0,
      })
    ).totalDocs

  it('si la línea falla, el acto se guarda igual, y la transacción sigue sirviendo', async () => {
    const req = await createLocalReq({}, payload)
    await initTransaction(req)
    const idDeLaTransaccion = req.transactionID
    try {
      const tipo = await payload.create({
        collection: 'tipos-de-ficha',
        data: { nombre: `Tipo ${marca}` },
        overrideAccess: true,
        req,
      })
      creados.push(Number(tipo.id))
      const titulo = `Línea imposible ${marca}`
      titulos.push(titulo)

      // Una cuenta que no existe: la clave ajena de `usuario_id` la rechaza.
      await registrarAccion(
        payload,
        {
          accion: 'creo',
          usuario: { id: 999_999_999, rol: 'admin', activo: true, nombre: 'Nadie', email: 'nadie@prueba.invalid' },
          coleccion: 'tipos-de-ficha',
          documentoId: tipo.id,
          titulo,
        },
        req,
      )

      // La petición sigue en su transacción, la misma de antes, y se puede seguir escribiendo en ella.
      expect(req.transactionID).toBe(idDeLaTransaccion)
      await payload.update({
        collection: 'tipos-de-ficha',
        id: tipo.id,
        data: { orden: 7 },
        overrideAccess: true,
        req,
      })
      await commitTransaction(req)

      const guardado = await payload.findByID({ collection: 'tipos-de-ficha', id: tipo.id, overrideAccess: true, depth: 0 })
      expect(guardado).toMatchObject({ nombre: `Tipo ${marca}`, orden: 7 })
      expect(await lineasCon(titulo)).toBe(0)
    } finally {
      await killTransaction(req)
    }
  })

  it('si la línea entra, entra en la transacción del acto: se confirma con él y se deshace con él', async () => {
    const titulos2 = { confirmada: `Línea confirmada ${marca}`, deshecha: `Línea deshecha ${marca}` }
    titulos.push(titulos2.confirmada, titulos2.deshecha)

    const conConfirmar = await createLocalReq({}, payload)
    await initTransaction(conConfirmar)
    await registrarAccion(payload, { accion: 'creo', origen: 'prueba', titulo: titulos2.confirmada }, conConfirmar)
    await commitTransaction(conConfirmar)
    expect(await lineasCon(titulos2.confirmada)).toBe(1)

    const conDeshacer = await createLocalReq({}, payload)
    await initTransaction(conDeshacer)
    await registrarAccion(payload, { accion: 'creo', origen: 'prueba', titulo: titulos2.deshecha }, conDeshacer)
    await killTransaction(conDeshacer)
    expect(await lineasCon(titulos2.deshecha)).toBe(0)
  })
})
