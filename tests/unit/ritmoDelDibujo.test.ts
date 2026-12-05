import { describe, expect, it } from 'vitest'
import { DETALLES, crearRitmoDelDibujo } from '@/lib/ritmoDelDibujo'

/** Gira la vista `cuadros` veces en una tarjeta que tarda `ms(factor)`, y devuelve el último detalle pedido y la hora. */
function girar(ritmo: ReturnType<typeof crearRitmoDelDibujo>, desde: number, cuadros: number, ms: (factor: number) => number, cadaCuantos = 1) {
  let ahora = desde
  let detalle = DETALLES[0]
  for (let i = 0; i < cuadros; i++) {
    ritmo.cuadro(ahora)
    // Con el ratón despacio no hay algo que dibujar en todos los cuadros, y los vacíos no cuestan nada.
    if (i % cadaCuantos === 0) {
      detalle = ritmo.detalle(ahora, true)
      ahora += ms(detalle.factor)
    } else ahora += 16.7
  }
  return { ahora, detalle }
}

describe('el detalle mientras algo se mueve', () => {
  it('un equipo que da los 60 cuadros no pierde nada', () => {
    const { detalle } = girar(crearRitmoDelDibujo(), 0, 300, () => 16.7)
    expect(detalle).toBe(DETALLES[0])
  })

  it('girar despacio no es ir lento: entre dibujo y dibujo pasan varios cuadros vacíos', () => {
    const { detalle } = girar(crearRitmoDelDibujo(), 0, 900, () => 16.7, 3)
    expect(detalle).toBe(DETALLES[0])
  })

  it('uno justo baja lo que necesita y ahí se queda', () => {
    // Lo medido en la gráfica integrada a pantalla completa: 35 ms, casi todos de pintar puntos.
    const { detalle } = girar(crearRitmoDelDibujo(), 0, 300, (f) => 3 + 32 * f * f)
    expect(detalle.factor).toBeLessThan(1)
    expect(3 + 32 * detalle.factor ** 2).toBeLessThanOrEqual(24)
    expect(detalle.oclusion).toBe(true)
  })

  it('al quedarse quieto se repite el cuadro entero, una sola vez', () => {
    const ritmo = crearRitmoDelDibujo()
    const { ahora } = girar(ritmo, 0, 100, (f) => 60 * f * f)
    expect(ritmo.faltaNitidez(ahora + 20)).toBe(false)
    expect(ritmo.faltaNitidez(ahora + 200)).toBe(true)
    ritmo.quieto()
    expect(ritmo.faltaNitidez(ahora + 400)).toBe(false)
  })

  it('un dibujo suelto va siempre con todo el detalle', () => {
    const ritmo = crearRitmoDelDibujo()
    const { ahora } = girar(ritmo, 0, 100, (f) => 60 * f * f)
    expect(ritmo.detalle(ahora + 1000, false)).toBe(DETALLES[0])
  })

  it('los cuadros de un corte no cuentan: ahí tarda el procesador', () => {
    const ritmo = crearRitmoDelDibujo()
    for (let t = 0; t < 20_000; t += 200) {
      ritmo.cuadro(t)
      ritmo.detalle(t, false)
    }
    expect(ritmo.detalle(20_000, false)).toBe(DETALLES[0])
  })

  it('si bajar el detalle no sirve de nada, lo devuelve: es la pantalla, no la tarjeta', () => {
    const { detalle } = girar(crearRitmoDelDibujo(), 0, 400, () => 33.3)
    expect(detalle).toBe(DETALLES[0])
  })

  it('con otro tamaño de lienzo se empieza a medir de nuevo', () => {
    const ritmo = crearRitmoDelDibujo()
    const { ahora } = girar(ritmo, 0, 100, (f) => 60 * f * f)
    ritmo.reiniciar()
    expect(ritmo.detalle(ahora + 16, true)).toBe(DETALLES[0])
  })
})
