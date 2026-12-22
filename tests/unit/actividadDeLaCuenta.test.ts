import { describe, expect, it } from 'vitest'
import {
  contarActosDeLaCuenta,
  datosDeLaCuenta,
  diaPorDia,
  duracionDeLaEntrada,
  tiempoDeLaCuenta,
  type ActoDeLaCuenta,
} from '@/lib/actividadDeLaCuenta'
import { VERSION_DEL_AVISO_DE_PRIVACIDAD } from '@/lib/avisoDePrivacidad'
import type { EntradaDeLaAuditoria } from '@/lib/entradasServidor'

/**
 * La página de cada cuenta (D-493): lo que cuenta y cómo ordena lo que ya se
 * guardaba.
 *
 * Lo que más importa es que cuente como Auditoría de cuentas y como Uso: si la
 * misma cuenta tuviera aquí otro número de sesiones que en su fila de la tabla,
 * la página que se hizo para no cruzar pantallas obligaría a cruzarlas.
 *
 * Las fechas, en hora local, como en `tableroDeActividad.test.ts`: los días se
 * deciden en la zona del servidor.
 */

const AHORA = new Date(2026, 11, 22, 18, 0)
const local = (mes: number, dia: number, hora = 12, minuto = 0) => new Date(2026, mes - 1, dia, hora, minuto).toISOString()
const diaDe = (mes: number, dia: number) => `2026-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`

const entrada = (fecha: string, extra: Partial<EntradaDeLaAuditoria> = {}): EntradaDeLaAuditoria => ({
  id: `e-${fecha}`,
  usuarioId: '7',
  fecha,
  cerradaEn: null,
  equipo: 'Chrome en Windows',
  ip: '10.0.0.1',
  pais: 'CL',
  cerroOtroEquipo: false,
  fin: 'salio',
  ...extra,
})
const acto = (fecha: string, accion: string, extra: Partial<ActoDeLaCuenta> = {}): ActoDeLaCuenta => ({
  id: `a-${fecha}-${accion}`,
  fecha,
  accion,
  coleccion: '',
  documentoId: '',
  titulo: '',
  detalle: '',
  soporteEn: '',
  ...extra,
})

describe('los datos de la cuenta', () => {
  it('dice si el aviso aceptado es el de hoy, y una solicitud lo es solo con `true`', () => {
    const al = datosDeLaCuenta({ id: 7, nombre: 'Ana', email: 'ana@x.cl', versionDelAvisoDePrivacidad: VERSION_DEL_AVISO_DE_PRIVACIDAD })
    expect(al).toMatchObject({ id: '7', nombre: 'Ana', avisoAlDia: true, pendiente: false, origen: 'panel' })
    const vieja = datosDeLaCuenta({ id: 8, email: 'b@x.cl', versionDelAvisoDePrivacidad: '2026-11-15', pendiente: null })
    expect(vieja).toMatchObject({ nombre: 'b@x.cl', avisoAlDia: false, pendiente: false })
    // Sin aceptar nunca: ni fecha ni versión, y no está al día.
    expect(datosDeLaCuenta({ id: 9, email: 'c@x.cl' })).toMatchObject({ avisoAceptadoEn: null, versionDelAviso: null, avisoAlDia: false })
  })
})

describe('el tiempo activo de la cuenta', () => {
  it('suma los treinta días con hoy incluido, como Auditoría de cuentas, y cuenta los días con algún segundo', () => {
    const t = tiempoDeLaCuenta(
      [
        { dia: diaDe(12, 22), segundos: 600, porHora: { '10': 600 } },
        { dia: diaDe(11, 23), segundos: 120 }, // el primero de los treinta
        { dia: diaDe(11, 22), segundos: 9999 }, // uno antes: no entra
        { dia: diaDe(12, 1), segundos: 0 },
      ],
      AHORA,
    )
    expect(t.segundos30d).toBe(720)
    expect(t.diasActivos30d).toBe(2)
    expect(t.minutosPorDia).toHaveLength(14)
    expect(t.minutosPorDia.at(-1)).toBe(10)
    // El martes 22 a las 10, en el mapa de lunes a domingo.
    expect(t.mapa[1][10]).toBe(600)
  })
})

describe('las sesiones, las acciones y las aperturas', () => {
  it('cuenta como la fila de Auditoría de cuentas: entrar y el soporte son sesiones, salir no cuenta, lo demás son acciones', () => {
    const c = contarActosDeLaCuenta(
      [
        { fecha: local(12, 22, 9), accion: 'sesion-iniciada' },
        { fecha: local(12, 22, 9, 5), accion: 'lectura', coleccion: 'patologias', documentoId: '1', detalle: 'la abrió' },
        { fecha: local(12, 22, 9, 6), accion: 'lectura', coleccion: 'patologias', documentoId: '1', detalle: 'la marcó como leída' },
        { fecha: local(12, 22, 10), accion: 'sesion-cerrada' },
        { fecha: local(12, 10), accion: 'entrada-como-soporte' },
        { fecha: local(12, 10, 13), accion: 'modifico', coleccion: 'patologias' },
        // Hace 40 días: fuera de las cifras, dentro de la flecha de las aperturas.
        { fecha: local(11, 12), accion: 'lectura', coleccion: 'patologias', documentoId: '2', detalle: 'la abrió' },
      ],
      AHORA,
    )
    expect(c.sesiones30d).toBe(2)
    expect(c.acciones30d).toBe(3)
    expect(c.aperturas).toBe(1)
    expect(c.aperturasAntes).toBe(1)
    expect(c.aperturasPorDia.at(-1)).toBe(1)
  })
})

describe('día por día', () => {
  it('junta entradas y actos del más reciente al más antiguo, por día, sin repetir el inicio y el cierre de sesión', () => {
    const { dias, total, mostrados } = diaPorDia(
      [entrada(local(12, 22, 9)), entrada(local(12, 20, 8))],
      [
        acto(local(12, 22, 9), 'sesion-iniciada'),
        acto(local(12, 22, 9, 30), 'lectura', { titulo: 'Fractura de radio' }),
        acto(local(12, 22, 11), 'sesion-cerrada'),
        acto(local(12, 21, 15), 'entrada-como-soporte', { soporteEn: 'Hospital A' }),
      ],
    )
    expect(dias.map((d) => d.dia)).toEqual([diaDe(12, 22), diaDe(12, 21), diaDe(12, 20)])
    expect(dias[0].sucesos.map((s) => (s.tipo === 'entrada' ? 'entró' : s.acto.accion))).toEqual(['lectura', 'entró'])
    // El soporte no deja entrada: se queda.
    expect(dias[1].sucesos.map((s) => s.tipo)).toEqual(['acto'])
    expect([total, mostrados]).toEqual([4, 4])
  })

  it('en el mismo segundo, la entrada va debajo de lo que hizo al entrar', () => {
    const { dias } = diaPorDia([entrada(local(12, 22, 10))], [acto(local(12, 22, 10), 'lectura')])
    expect(dias[0].sucesos.map((s) => s.tipo)).toEqual(['acto', 'entrada'])
  })

  it('sin entradas que leer, el inicio y el cierre del registro se quedan: no parece que nunca entró', () => {
    const { dias } = diaPorDia(null, [acto(local(12, 22, 9), 'sesion-iniciada'), acto(local(12, 22, 11), 'sesion-cerrada')])
    expect(dias[0].sucesos.map((s) => (s.tipo === 'acto' ? s.acto.accion : 'entró'))).toEqual(['sesion-cerrada', 'sesion-iniciada'])
  })

  it('corta en el tope y dice cuántos había, y deja fuera lo anterior a `desde`', () => {
    const actos = Array.from({ length: 10 }, (_, i) => acto(local(12, 22, 8, i), 'lectura'))
    const cortado = diaPorDia([], actos, { tope: 3 })
    expect([cortado.total, cortado.mostrados]).toEqual([10, 3])
    expect(cortado.dias[0].sucesos[0].fecha).toBe(local(12, 22, 8, 9))

    const desde = new Date(2026, 11, 22, 8, 5).getTime()
    expect(diaPorDia([], actos, { desde }).total).toBe(5)
  })
})

describe('cuánto duró una entrada', () => {
  it('solo se sabe con el cierre anotado', () => {
    expect(duracionDeLaEntrada({ fecha: local(12, 22, 9), cerradaEn: local(12, 22, 10, 30) })).toBe(5400)
    expect(duracionDeLaEntrada({ fecha: local(12, 22, 9), cerradaEn: null })).toBeNull()
    // Un cierre anterior a la entrada es un dato roto, no una duración negativa.
    expect(duracionDeLaEntrada({ fecha: local(12, 22, 9), cerradaEn: local(12, 22, 8) })).toBeNull()
  })
})
