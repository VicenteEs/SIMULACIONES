import { describe, it, expect } from 'vitest'
import {
  cierreDeLaHerida,
  cierreSegunDondeCaen,
  coberturaDeLaHerida,
  crucesConSitio,
  medirLaSutura,
  type PuntoDeSutura,
} from '@/lib/sutura'
import { PASO_DE_LOS_CORCHETES_MM, planDelCierre, type PuntadaDelPlan } from '@/lib/cierreDeUnClic'
import { PESCA_MM, apartarDelDrenaje } from '@/lib/drenaje'
import { SEPARACION_IDEAL_POR_PLANO } from '@/lib/planosDeLaSutura'

// P-018 U2: el cierre mira dónde caen los cruces, no solo cuántos son. El caso que lo pidió es el de D-452: con dos
// corchetes seguidos de menos, el cuadro seguía diciendo «cerrada».

/** Las puntadas de un plan como las pone el lienzo: cosidas al labio de la incisión, con su sitio a lo largo. */
const comoPuntos = (plan: readonly PuntadaDelPlan[], incision = 0): PuntoDeSutura[] =>
  plan.map((p) => ({
    punto: [0, 0, 0],
    normal: [0, 0, 1],
    lado: p.lado,
    nuevaLinea: p.nuevaLinea,
    ref: { malla: 'piel', incision, dir: [1, 0, 0], lado: p.lado, peso: 1, t: p.t, mas0: 0, menos0: 0 },
  }))

const tramoDe = (plano: 'piel' | 'fascia') => SEPARACION_IDEAL_POR_PLANO[plano].max

const cobertura = (plan: readonly PuntadaDelPlan[], largoMm: number, plano: 'piel' | 'fascia', exentos: { incision: number; t: number }[] = []) =>
  coberturaDeLaHerida([{ incision: 0, largoMm }], crucesConSitio(comoPuntos(plan)), tramoDe(plano), exentos, PESCA_MM + 1)

describe('el cierre de un clic sigue saliendo cerrado', () => {
  const largos = [18, 25, 40, 57, 75, 98, 120, 150]
  it.each([
    ['piel', 'hilo', 'corrido'],
    ['piel', 'hilo', 'simple'],
    ['piel', 'corchete', 'corrido'],
    ['fascia', 'hilo', 'corrido'],
    ['fascia', 'hilo', 'simple'],
  ] as const)('%s con %s (%s), en heridas de 18 a 150 mm', (plano, tipo, punto) => {
    for (const largo of largos) {
      expect(cobertura(planDelCierre(largo, plano, tipo, punto), largo, plano), `${largo} mm`).toBe(1)
    }
  })

  it.each([
    ['piel', 'corchete', 'corrido'],
    ['piel', 'hilo', 'corrido'],
    ['piel', 'hilo', 'simple'],
    ['fascia', 'hilo', 'corrido'],
  ] as const)('%s con %s (%s), aunque corra puntadas para no pescar el drenaje', (plano, tipo, punto) => {
    for (const largo of [40, 75, 120]) {
      for (const t of [0.15, 0.3, 0.5, 0.77, 0.9]) {
        const cruce = { t, largoMm: largo }
        // No siempre corre alguna: con el paso de la fascia, a veces ninguna cae a menos de 5 mm del tubo.
        const { plan } = apartarDelDrenaje(planDelCierre(largo, plano, tipo, punto), cruce)
        expect(cobertura(plan, largo, plano, [{ incision: 0, t }]), `${largo} mm, t ${t}`).toBe(1)
      }
    }
  })
})

describe('un hueco deja de salir cerrado', () => {
  // Nueve corchetes o más en 75 mm: la cuenta sobra aunque falten dos.
  const largo = 75
  const corchetes = planDelCierre(largo, 'piel', 'corchete')
  /** Sin los corchetes de esos números (cada corchete son dos puntas seguidas). */
  const sin = (...cuales: number[]) => corchetes.filter((_, i) => !cuales.includes(Math.floor(i / 2)))

  it('con dos corchetes seguidos de menos, la cuenta dice cerrada y la cobertura no', () => {
    const plan = sin(5, 6)
    const cruces = medirLaSutura(comoPuntos(plan), 1).cruces
    expect(cierreDeLaHerida(cruces, largo, tramoDe('piel'))).toBe(1)
    const cubierta = cobertura(plan, largo, 'piel') as number
    expect(cubierta).toBeLessThan(0.95)
    expect(cierreSegunDondeCaen(cruces, largo, tramoDe('piel'), cubierta)).toBe(cubierta)
  })

  it('con uno de menos también queda algo abierto: el hueco pasa del máximo de 10 mm', () => {
    expect(2 * PASO_DE_LOS_CORCHETES_MM).toBeGreaterThan(tramoDe('piel'))
    expect(cobertura(sin(4), largo, 'piel')).toBeLessThan(1)
  })

  it('sin el primero, la punta queda abierta', () => {
    expect(cobertura(sin(0, 1), largo, 'piel')).toBeLessThan(1)
  })

  it('una sola puntada en el medio de una herida larga cubre su tramo y nada más', () => {
    const plan: PuntadaDelPlan[] = [
      { t: 0.5, lado: 1, nuevaLinea: true },
      { t: 0.5, lado: -1, nuevaLinea: false },
    ]
    // 10 mm cubiertos de los 90 que se miden (100 menos 5 en cada punta).
    expect(cobertura(plan, 100, 'piel')).toBeCloseTo(10 / 90, 5)
  })

  it('con dos incisiones, cerrar una deja abierta la otra', () => {
    const una = comoPuntos(planDelCierre(60, 'piel', 'corchete'), 0)
    const c = coberturaDeLaHerida(
      [
        { incision: 0, largoMm: 60 },
        { incision: 1, largoMm: 60 },
      ],
      crucesConSitio(una),
      tramoDe('piel'),
    )
    expect(c).toBeCloseTo(0.5, 5)
  })
})

describe('lo que no dice dónde cae', () => {
  it('un tramo sin sitio cierra lo mismo que con la cuenta', () => {
    const puntos = comoPuntos(planDelCierre(60, 'piel', 'corchete')).map((p) => ({ ...p, ref: undefined }))
    const cruces = crucesConSitio(puntos)
    expect(cruces.conSitio).toHaveLength(0)
    expect(cruces.sinSitio).toBe(medirLaSutura(puntos, 1).cruces)
    expect(coberturaDeLaHerida([{ incision: 0, largoMm: 60 }], cruces, 10)).toBe(1)
  })

  it('un tramo de una incisión a otra no tiene sitio', () => {
    const [a, b] = comoPuntos([
      { t: 0.9, lado: 1, nuevaLinea: true },
      { t: 0.1, lado: -1, nuevaLinea: false },
    ])
    const cruces = crucesConSitio([a, { ...b, ref: { ...b.ref!, incision: 1 } }])
    expect(cruces).toEqual({ conSitio: [], sinSitio: 1 })
  })

  it('sin largo que medir no hay cobertura, y manda la cuenta', () => {
    expect(coberturaDeLaHerida([{ incision: 0, largoMm: 8 }], { conSitio: [], sinSitio: 0 }, 10)).toBeNull()
    expect(cierreSegunDondeCaen(1, 8, 10, null)).toBe(1)
  })

  it('la cobertura nunca da más que la cuenta', () => {
    // Una herida de 20 mm con un cruce en el medio: lo cubre entero, pero la cuenta pide dos.
    const c = coberturaDeLaHerida([{ incision: 0, largoMm: 20 }], { conSitio: [{ incision: 0, t: 0.5 }], sinSitio: 0 }, 10)
    expect(c).toBe(1)
    expect(cierreSegunDondeCaen(1, 20, 10, c)).toBe(0.5)
  })
})
