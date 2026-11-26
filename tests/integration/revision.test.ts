import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { randomBytes } from 'node:crypto'
import type { Payload } from 'payload'
import { Patologias } from '@/admin/esquema'
import { depurarDocumento } from '@/admin/depurar'
import { textoLlanoALexical } from '@/lib/textoRico'
import { conElMotivo } from './conElMotivo'

/**
 * La revisión del contenido contra una base de verdad (D-142).
 *
 * Las cuentas puras están en `tests/unit/revision.test.ts`; aquí se comprueba
 * que llegan a la base como se promete: que la versión original se toma al
 * registrar y no se vuelve a tocar, que el tiempo que manda el navegador se
 * recorta al que de verdad pasó, que una validación sin tiempo se para antes de
 * escribir, y que cada cambio de estado deja su línea en el historial.
 *
 * Con la misma guardia que las demás de integración: sin base, falla en rojo
 * salvo que se pida omitirlas por escrito (ver `acceso.test.ts`).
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

describe('las pruebas de la revisión no se omiten solas', () => {
  it('la base respondió, o alguien pidió omitirlas por escrito', () => {
    if (intento.fallo === null || permisoParaOmitir) return
    expect(permisoParaOmitir, `La base no respondió: ${conElMotivo(intento.fallo)}`).toBe(true)
  })
})

describe.skipIf(intento.payload === null)('la revisión de una ficha, de punta a punta', async () => {
  const payload = intento.payload as Payload
  const servidor = await import('@/lib/revisionServidor')
  const { armarAuditoria } = await import('@/lib/auditoria')
  const { leerEntradaDeAuditoria } = await import('@/lib/auditoriaServidor')

  const marca = `revision-${randomBytes(4).toString('hex')}`
  let segmentoId = ''
  let editorId = ''
  let adminId = ''
  let kinesiologoId = ''
  let fichaId = ''

  const documentoCon = (manejo: string) => ({
    nombre: `Fractura de prueba ${marca}`,
    segmento: Number(segmentoId),
    definicion: [{ blockType: 'texto', cuerpo: textoLlanoALexical('Una fractura de la diáfisis tibial en el adulto joven.') }],
    manejo: [{ blockType: 'texto', cuerpo: textoLlanoALexical(manejo) }],
  })

  beforeAll(async () => {
    const segmento = await payload.create({
      collection: 'segmentos',
      data: { nombre: `Segmento ${marca}`, orden: 999 },
      overrideAccess: true,
    })
    segmentoId = String(segmento.id)
    const cuentaDe = async (rol: string, profesion?: string, nombre = rol) =>
      String(
        (
          await payload.create({
            collection: 'usuarios',
            data: {
              nombre: `${nombre} ${marca}`,
              email: `${nombre}-${marca}@prueba.invalid`,
              password: randomBytes(18).toString('base64url'),
              rol,
              activo: true,
              ...(profesion ? { profesion } : {}),
            } as never,
            overrideAccess: true,
          })
        ).id,
      )
    // El editor es médico; el kinesiólogo, otra cuenta de editor (D-240). El
    // administrador queda sin profesión: es la cuenta que no puede firmar.
    editorId = await cuentaDe('editor', 'medico')
    adminId = await cuentaDe('admin')
    kinesiologoId = await cuentaDe('editor', 'kinesiologo', 'kinesiologo')
    const ficha = await payload.create({
      collection: 'patologias',
      data: { ...documentoCon('Reducción cerrada y clavo endomedular fresado.'), _status: 'draft' } as never,
      draft: true,
      overrideAccess: true,
    })
    fichaId = String(ficha.id)
  })

  afterAll(async () => {
    await servidor.quitarDeRevision(payload, 'patologias', fichaId).catch(() => {})
    if (fichaId) await payload.delete({ collection: 'patologias', id: fichaId, overrideAccess: true }).catch(() => {})
    for (const id of [editorId, adminId, kinesiologoId]) {
      if (id) await payload.delete({ collection: 'usuarios', id, overrideAccess: true }).catch(() => {})
    }
    if (segmentoId) await payload.delete({ collection: 'segmentos', id: segmentoId, overrideAccess: true }).catch(() => {})
  })

  it('registrar toma la versión original y la deja pendiente; dos veces, no', async () => {
    await servidor.registrarParaRevision(payload, {
      coleccion: 'patologias',
      documentoId: fichaId,
      usuarioId: adminId,
      origen: 'ia',
      libro: 'Rockwood y Green',
      capitulo: '54',
      lote: marca,
      asignadaA: editorId,
    })
    const revision = (await servidor.revisionDe(payload, 'patologias', fichaId, { conOriginal: true }))!
    expect(revision).toMatchObject({ estado: 'pendiente', origen: 'ia', libro: 'Rockwood y Green', porcentajeEditado: 0 })
    expect(Number(revision.palabrasOriginales)).toBeGreaterThan(10)
    expect((revision.historial as { accion: string }[]).map((h) => h.accion)).toEqual(['registrada', 'asignada'])
    await expect(
      servidor.registrarParaRevision(payload, { coleccion: 'patologias', documentoId: fichaId, usuarioId: adminId }),
    ).rejects.toThrow(/ya está en revisión/)
  })

  it('el latido del editor suma tiempo, pero no más del que pasó', async () => {
    const latir = (abiertos: number, activos: number) =>
      servidor.anotarLatido(payload, {
        esquema: Patologias,
        documentoId: fichaId,
        usuarioId: editorId,
        sesion: `${marca}-sesion`,
        abiertos,
        activos,
        porSeccion: { Manejo: activos, 'Sección inventada': 99 },
        ediciones: 3,
      })
    expect(await latir(20, 15)).toBe(true)
    // Enseguida otro latido que dice llevar una hora: se recorta a lo que pasó.
    expect(await latir(3600, 3600)).toBe(true)
    const tiempo = await servidor.tiempoDe(payload, 'patologias', fichaId, editorId)
    expect(tiempo.segundosAbiertos).toBeGreaterThanOrEqual(20)
    expect(tiempo.segundosAbiertos).toBeLessThan(40)
    expect(tiempo.porSeccion).not.toHaveProperty('Sección inventada')
    // Y la ficha deja de estar pendiente: alguien la tiene delante.
    expect((await servidor.revisionDe(payload, 'patologias', fichaId))!.estado).toBe('en-revision')
    // La sesión es de esta cuenta y esta ficha: otra no la puede reutilizar.
    await expect(
      servidor.anotarLatido(payload, {
        esquema: Patologias,
        documentoId: fichaId,
        usuarioId: adminId,
        sesion: `${marca}-sesion`,
        abiertos: 5,
        activos: 5,
        porSeccion: {},
        ediciones: 0,
      }),
    ).rejects.toThrow(/otra ficha o de otra cuenta/)
  })

  it('ni sesiones inventadas ni latidos en paralelo suman más que el reloj', async () => {
    // O-069: cada identificador nuevo traía su minuto de primera fila, y una
    // consola en bucle se abonaba horas. Ahora manda el último latido de la
    // cuenta, y los de una misma cuenta van en fila.
    const antes = (await servidor.tiempoDe(payload, 'patologias', fichaId, editorId)).segundosActivos
    const inicio = Date.now()
    const latir = (n: number) =>
      servidor.anotarLatido(payload, {
        esquema: Patologias,
        documentoId: fichaId,
        usuarioId: editorId,
        sesion: `${marca}-rafaga-${n}`,
        abiertos: 60,
        activos: 60,
        porSeccion: {},
        ediciones: 0,
      })
    for (let n = 0; n < 10; n++) await latir(n)
    await Promise.all(Array.from({ length: 10 }, (_, n) => latir(10 + n)))
    const ganado = (await servidor.tiempoDe(payload, 'patologias', fichaId, editorId)).segundosActivos - antes
    // Lo que pasó desde el latido anterior de la prueba de arriba, más lo que
    // tardó esta: unos pocos segundos, nunca los veinte minutos pedidos.
    expect(ganado).toBeLessThanOrEqual(Math.ceil((Date.now() - inicio) / 1000) + 5)
  })

  it('cada guardado mide cuánto se editó contra el original', async () => {
    const editado = depurarDocumento(Patologias, documentoCon('Reducción abierta y placa bloqueada de compresión.'))
    await payload.update({
      collection: 'patologias',
      id: fichaId,
      data: editado as never,
      draft: true,
      overrideAccess: true,
    })
    await servidor.anotarGuardado(payload, {
      esquema: Patologias,
      documentoId: fichaId,
      documento: editado,
      usuarioId: editorId,
      esAdmin: false,
      publicada: false,
    })
    const revision = (await servidor.revisionDe(payload, 'patologias', fichaId))!
    expect(Number(revision.porcentajeEditado)).toBeGreaterThan(0)
    expect(Number(revision.porcentajeEditado)).toBeLessThan(50)
    const manejo = (revision.porSeccion as { seccion: string; porcentaje: number }[]).find((s) => s.seccion === 'Manejo')!
    expect(manejo.porcentaje).toBeGreaterThan(50)
    // La original no se toca al guardar.
    const conOriginal = (await servidor.revisionDe(payload, 'patologias', fichaId, { conOriginal: true }))!
    expect(JSON.stringify(conOriginal.original)).toContain('clavo endomedular')
  })

  const firmar = (usuarioId: string, nota?: string) =>
    servidor.validarRevision(payload, { esquema: Patologias, documentoId: fichaId, usuarioId, nota, confirmada: true })

  it('firmar con poco tiempo se para antes de escribir; confirmada, es la primera firma y queda señalada', async () => {
    const sinConfirmar = await servidor.validarRevision(payload, {
      esquema: Patologias,
      documentoId: fichaId,
      usuarioId: editorId,
      confirmada: false,
    })
    expect(sinConfirmar.necesitaConfirmacion).toBe(true)
    expect(sinConfirmar.juicio.rapida).toBe(true)
    expect((await servidor.revisionDe(payload, 'patologias', fichaId))!.estado).toBe('en-revision')

    const confirmada = await firmar(editorId, 'Cotejado con el capítulo 54.')
    expect(confirmada).toMatchObject({ necesitaConfirmacion: false, profesion: 'medico', completa: false })
    // Con una sola firma la ficha sigue en revisión (D-240).
    const revision = (await servidor.revisionDe(payload, 'patologias', fichaId))!
    expect(revision).toMatchObject({
      estado: 'en-revision',
      validacionRapida: true,
      notaDeRevision: 'Como médico: Cotejado con el capítulo 54.',
    })
    expect(String(revision.firmaMedicoPor)).toBe(editorId)
    expect(revision.firmaKinesiologoEn ?? null).toBeNull()
    expect(revision.listaEn ?? null).toBeNull()
    await expect(firmar(editorId)).rejects.toThrow(/Usted ya la firmó como médico/)
  })

  it('sin profesión no se firma', async () => {
    await expect(firmar(adminId)).rejects.toThrow(/no dice si es médico o kinesiólogo/)
  })

  it('guardar sin cambiar nada no borra la firma; cambiar lo firmado, sí', async () => {
    const guardar = async (manejo: string, esAdmin = false) => {
      const documento = depurarDocumento(Patologias, documentoCon(manejo))
      await payload.update({ collection: 'patologias', id: fichaId, data: documento as never, draft: true, overrideAccess: true })
      await servidor.anotarGuardado(payload, {
        esquema: Patologias,
        documentoId: fichaId,
        documento,
        usuarioId: esAdmin ? adminId : kinesiologoId,
        esAdmin,
        publicada: false,
      })
      return (await servidor.revisionDe(payload, 'patologias', fichaId))!
    }
    // El mismo texto que firmó el médico: la firma sigue.
    const igual = await guardar('Reducción abierta y placa bloqueada de compresión.')
    expect(String(igual.firmaMedicoPor)).toBe(editorId)
    // Otro texto, aunque lo guarde el administrador: la firma se va.
    const otro = await guardar('Reducción abierta y placa bloqueada de compresión con tornillo interfragmentario.', true)
    expect(otro.firmaMedicoEn ?? null).toBeNull()
    expect(otro.huellaFirmada ?? null).toBeNull()
    expect(otro.estado).toBe('en-revision')
    const ultima = (otro.historial as { accion: string; detalle?: string }[]).at(-1)!
    expect(ultima).toMatchObject({ accion: 'reabierta' })
    expect(ultima.detalle).toMatch(/se borraron la firma de un médico/)
  })

  it('con las dos firmas queda lista, y la segunda es la que valida', async () => {
    await firmar(editorId)
    const segunda = await firmar(kinesiologoId, 'Revisada la rehabilitación.')
    expect(segunda).toMatchObject({ profesion: 'kinesiologo', completa: true })
    const revision = (await servidor.revisionDe(payload, 'patologias', fichaId))!
    expect(revision.estado).toBe('lista')
    expect(String(revision.listaPor)).toBe(kinesiologoId)
    expect(String(revision.firmaMedicoPor)).toBe(editorId)
    expect(String(revision.firmaKinesiologoPor)).toBe(kinesiologoId)
    expect(revision.notaDeRevision).toBe('Como kinesiólogo: Revisada la rehabilitación.')
    await expect(firmar(kinesiologoId)).rejects.toThrow(/ya tiene las dos firmas/)
    // En el papel salen las dos, con su nombre.
    const papel = (await servidor.auditorDeLaFicha(payload, 'patologias', fichaId))!
    expect(papel.firmas.medico?.nombre).toBe(`editor ${marca}`)
    expect(papel.firmas.kinesiologo?.nombre).toBe(`kinesiologo ${marca}`)
  })

  it('el administrador la devuelve, y publicarla sin validar queda anotado', async () => {
    await servidor.devolverRevision(payload, {
      coleccion: 'patologias',
      documentoId: fichaId,
      usuarioId: adminId,
      motivo: 'Falta la clasificación de Gustilo.',
    })
    const devuelta = (await servidor.revisionDe(payload, 'patologias', fichaId))!
    expect(devuelta).toMatchObject({
      estado: 'devuelta',
      devoluciones: 1,
      motivoDeDevolucion: 'Falta la clasificación de Gustilo.',
    })
    // Devuelta, las firmas se van con ella.
    expect(devuelta.firmaMedicoEn ?? null).toBeNull()
    expect(devuelta.firmaKinesiologoEn ?? null).toBeNull()
    await servidor.anotarPublicacion(payload, {
      coleccion: 'patologias',
      documentoId: fichaId,
      usuarioId: adminId,
      publicar: true,
    })
    const revision = (await servidor.revisionDe(payload, 'patologias', fichaId))!
    expect(revision).toMatchObject({ estado: 'publicada', publicadaSinValidar: true })
    expect((revision.historial as { accion: string }[]).map((h) => h.accion)).toEqual([
      'registrada',
      'asignada',
      'firmada',
      'reabierta',
      'firmada',
      'lista',
      'devuelta',
      'publicada',
    ])
  })

  it('la auditoría la cuenta con su revisor, su tiempo y su devolución', async () => {
    const entrada = await leerEntradaDeAuditoria(payload)
    const auditoria = armarAuditoria(entrada)
    const fila = auditoria.contenidos.find((c) => c.documentoId === fichaId)!
    // Validó quien completó las firmas, el kinesiólogo; a él se le cuenta la
    // devolución, que llegó después de su firma.
    expect(fila).toMatchObject({ estado: 'publicada', validador: `kinesiologo ${marca}`, publicadaSinValidar: true })
    expect(fila).toMatchObject({ firmaMedico: '', firmaKinesiologo: '' })
    const kinesiologo = auditoria.revisores.find((r) => r.id === kinesiologoId)!
    expect(kinesiologo).toMatchObject({ validadas: 1, senaladas: 1, devueltas: 1 })
    const revisor = auditoria.revisores.find((r) => r.id === editorId)!
    expect(revisor).toMatchObject({ validadas: 0, firmadas: 0 })
    expect(revisor.minutosActivos).toBeGreaterThan(0)
  })

  it('sacarla de revisión borra su rastro, y borrar la cuenta del revisor no rompe la base', async () => {
    await payload.delete({ collection: 'usuarios', id: editorId, overrideAccess: true })
    editorId = ''
    await servidor.quitarDeRevision(payload, 'patologias', fichaId)
    expect(await servidor.revisionDe(payload, 'patologias', fichaId)).toBeNull()
    const { totalDocs } = await payload.count({
      collection: 'sesiones-de-revision',
      where: { documentoId: { equals: fichaId } },
      overrideAccess: true,
    })
    expect(totalDocs).toBe(0)
  })
})
