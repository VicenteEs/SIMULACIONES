import { describe, expect, it } from 'vitest'
import {
  ANGULO_MEDIOLATERAL_DEL_CEFALOMEDULAR,
  CUERPO_PROXIMAL_DEL_CEFALOMEDULAR,
  CURVA_DE_HERZOG,
  RADIO_DEL_ARCO_FEMORAL_MM,
  diametroDelClavoEn,
  enElTrazo,
  flechaDelClavoMm,
  formaDelClavo,
  sobreLaCuerda,
  trazarElClavo,
} from '@/lib/curvaDelClavo'

/**
 * Los clavos curvos (P-017 E12): el tibial con su curva de Herzog y la distal, el femoral con su arco anterior y el cefalomedular con
 * su angulación mediolateral. Las cifras son las de las técnicas de AO y de Synthes, y lo que se prueba es lo que la escena usa:
 * dónde cae cada punto respecto de la cuerda, hacia dónde va el clavo, y que los extremos sigan en la entrada y en el fondo.
 */

const grados = (x: number) => (Math.atan2(x, 1) * 180) / Math.PI
const anguloEntre = (p: { ta: number; td: number; tf: number }, q: { ta: number; td: number; tf: number }) =>
  (Math.acos(Math.min(1, p.ta * q.ta + p.td * q.td + p.tf * q.tf)) * 180) / Math.PI

describe('formaDelClavo', () => {
  it('cada clavo de la bandeja tiene su forma, y el que no dice qué es se queda recto', () => {
    expect(formaDelClavo('Clavo tibial 9 × 330 mm', 330)?.tipo).toBe('tibial')
    expect(formaDelClavo('Clavo femoral 11 × 380 mm', 380)?.tipo).toBe('femoral')
    expect(formaDelClavo('Clavo cefalomedular PFNA 10 × 240 mm', 240)?.tipo).toBe('cefalomedular')
    expect(formaDelClavo('Clavo cefalomedular PFN 10 × 240 mm', 240)?.tipo).toBe('cefalomedular')
    expect(formaDelClavo('Clavo 9 × 300 mm', 300)).toBeNull()
  })

  it('el tibial dobla 10,5° hacia delante en Herzog y 3° más en la punta; el cefalomedular, 6° hacia fuera', () => {
    const tibial = formaDelClavo('Clavo tibial 9 × 330 mm', 330)!
    expect(tibial.doblados.map((d) => [d.grados, d.hacia])).toEqual([
      [10.5, 'delante'],
      [3, 'delante'],
    ])
    // Con radio fijo de 100 mm, los 10,5° ocupan 18,3 mm de clavo.
    expect(tibial.doblados[0].hastaMm - tibial.doblados[0].desdeMm).toBeCloseTo((CURVA_DE_HERZOG.radioMm * 10.5 * Math.PI) / 180, 6)
    const pfna = formaDelClavo('Clavo cefalomedular PFNA 10 × 240 mm', 240)!
    expect(pfna.doblados).toEqual([{ ...ANGULO_MEDIOLATERAL_DEL_CEFALOMEDULAR, hacia: 'fuera' }])
  })
})

describe('trazarElClavo', () => {
  it('recto, sin forma: la cuerda es el clavo y no se aparta', () => {
    const t = trazarElClavo(null, 300)
    expect(enElTrazo(t, 150)).toEqual({ a: 150, d: 0, f: 0, ta: 1, td: 0, tf: 0 })
    expect(flechaDelClavoMm(t)).toBe(0)
  })

  it('los dos extremos quedan en la cuerda: el proximal en la entrada y la punta en el fondo', () => {
    for (const [nombre, largo] of [
      ['Clavo tibial 9 × 330 mm', 330],
      ['Clavo femoral 11 × 380 mm', 380],
      ['Clavo cefalomedular PFNA 10 × 240 mm', 240],
    ] as const) {
      const t = trazarElClavo(formaDelClavo(nombre, largo), largo)
      const inicio = enElTrazo(t, 0)
      const punta = enElTrazo(t, largo)
      expect(Math.hypot(inicio.a, inicio.d, inicio.f), nombre).toBeLessThan(1e-9)
      expect(Math.abs(punta.d) + Math.abs(punta.f), nombre).toBeLessThan(1e-9)
      // La cuerda es un poco más corta que el clavo: lo que se lleva la curva.
      expect(punta.a, nombre).toBeLessThan(largo)
      expect(punta.a, nombre).toBeGreaterThan(largo - 3)
    }
  })

  it('el femoral: un arco de 1,5 m con el centro por delante, y su flecha es la del arco', () => {
    const largo = 380
    const t = trazarElClavo(formaDelClavo('Clavo femoral 11 × 380 mm', largo), largo)
    const R = RADIO_DEL_ARCO_FEMORAL_MM
    const mitadDeLaCuerda = R * Math.sin(largo / R / 2)
    expect(flechaDelClavoMm(t)).toBeCloseTo(R - Math.sqrt(R * R - mitadDeLaCuerda * mitadDeLaCuerda), 2)
    expect(enElTrazo(t, largo / 2).d).toBeGreaterThan(11)
    expect(enElTrazo(t, largo / 2).f).toBeCloseTo(0, 9)
  })

  it('el tibial: el cuerpo queda por detrás de la cuerda, y la parte de arriba baja hacia atrás desde la entrada', () => {
    const largo = 330
    const t = trazarElClavo(formaDelClavo('Clavo tibial 9 × 330 mm', largo), largo)
    expect(enElTrazo(t, 150).d).toBeLessThan(-5)
    expect(enElTrazo(t, 0).td).toBeLessThan(0)
    expect(enElTrazo(t, largo).td).toBeGreaterThan(0)
    // Entre el tramo proximal y el cuerpo, los 10,5° de Herzog; entre el cuerpo y la punta, los 3°.
    expect(anguloEntre(enElTrazo(t, 30), enElTrazo(t, 150))).toBeCloseTo(10.5, 1)
    expect(anguloEntre(enElTrazo(t, 150), enElTrazo(t, largo - 10))).toBeCloseTo(3, 1)
    expect(flechaDelClavoMm(t)).toBeGreaterThan(8)
    expect(flechaDelClavoMm(t)).toBeLessThan(12)
  })

  it('el PFNA: el extremo de 70 mm baja hacia dentro a 6° del cuerpo, y el cuerpo, de la curva a la punta, va recto', () => {
    const largo = 240
    const t = trazarElClavo(formaDelClavo('Clavo cefalomedular PFNA 10 × 240 mm', largo), largo)
    expect(anguloEntre(enElTrazo(t, 30), enElTrazo(t, 200))).toBeCloseTo(6, 6)
    expect(anguloEntre(enElTrazo(t, 110), enElTrazo(t, 230))).toBeCloseTo(0, 6)
    // El cuerpo queda por dentro de la cuerda (f < 0) y apenas se separa delante o detrás.
    expect(enElTrazo(t, 100).f).toBeLessThan(-4)
    expect(Math.abs(enElTrazo(t, 100).d)).toBeLessThan(1e-9)
    // La cuerda va del extremo, fuera, a la punta: el cuerpo, que es la diáfisis, se inclina hacia fuera respecto de ella unos 2°.
    expect(grados(enElTrazo(t, largo).tf)).toBeGreaterThan(1.5)
    expect(grados(enElTrazo(t, largo).tf)).toBeLessThan(2.8)
  })

  it('fuera de los extremos sigue recto por su tangente', () => {
    const t = trazarElClavo(formaDelClavo('Clavo cefalomedular PFNA 10 × 240 mm', 240), 240)
    const inicio = enElTrazo(t, 0)
    const fuera = enElTrazo(t, -20)
    expect(fuera.a).toBeCloseTo(-20 * inicio.ta, 9)
    expect(fuera.f).toBeCloseTo(-20 * inicio.tf, 9)
    const punta = enElTrazo(t, 240)
    expect(enElTrazo(t, 250).a).toBeCloseTo(punta.a + 10 * punta.ta, 9)
  })
})

describe('sobreLaCuerda', () => {
  it('es lo contrario de enElTrazo a lo largo de la cuerda, también fuera de los extremos', () => {
    const t = trazarElClavo(formaDelClavo('Clavo tibial 9 × 330 mm', 330), 330)
    for (const s of [-30, 0, 15, 77.7, 200, 329, 360]) expect(sobreLaCuerda(t, enElTrazo(t, s).a)).toBeCloseTo(s, 6)
  })
})

describe('diametroDelClavoEn', () => {
  const forma = formaDelClavo('Clavo cefalomedular PFNA 10 × 240 mm', 240)
  const c = CUERPO_PROXIMAL_DEL_CEFALOMEDULAR

  it('el cefalomedular: 17 mm arriba, el calibre de la etiqueta abajo, y se adelgaza en la curva', () => {
    expect(diametroDelClavoEn(forma, 10, 0)).toBe(17)
    expect(diametroDelClavoEn(forma, 10, c.hastaMm)).toBe(17)
    expect(diametroDelClavoEn(forma, 10, c.hastaMm + c.transicionMm / 2)).toBeCloseTo(13.5, 9)
    expect(diametroDelClavoEn(forma, 10, 200)).toBe(10)
  })

  it('el tibial, de un solo calibre; y un cuerpo que no es más grueso que el clavo no lo cambia', () => {
    expect(diametroDelClavoEn(formaDelClavo('Clavo tibial 9 × 330 mm', 330), 9, 10)).toBe(9)
    expect(diametroDelClavoEn(forma, 18, 10)).toBe(18)
  })
})
