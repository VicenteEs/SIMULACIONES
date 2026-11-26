import { describe, expect, it } from 'vitest'
import { cortarMalla, profundidadEn, type IncisionSobreLaMalla, type MallaPlana, type Vec3 } from '@/lib/corteDeMalla'

/**
 * P-018 U3 (O-098): el bisturí profundo se para en el hueso.
 *
 * El lienzo mide, con un rayo por tramo del trazo, a qué hondura está el primer hueso, y se lo pasa al corte como
 * `profundidades`. Aquí se prueba la mitad pura: que el corte respete esa hondura sitio a sitio. Una lámina a 10 mm bajo el
 * trazo hace de lo que hay detrás del hueso: con la hondura de siempre (14 mm) se parte entera; con el hueso a 5 mm en la
 * mitad del trazo, esa mitad queda entera.
 */

/** Una lámina plana a la altura `z`, de `lado` mm y `n` × `n` vértices. */
function lamina(n: number, lado: number, z: number): MallaPlana {
  const posiciones = new Float32Array(n * n * 3)
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = 3 * (j * n + i)
      posiciones[k] = (i * lado) / (n - 1)
      posiciones[k + 1] = (j * lado) / (n - 1)
      posiciones[k + 2] = z
    }
  }
  const indices: number[] = []
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i
      indices.push(a, a + 1, a + n + 1, a, a + n + 1, a + n)
    }
  }
  return { posiciones, indices: Uint32Array.from(indices) }
}

/** Un trazo recto sobre la piel, en z = 0, de `de` a `a` en x. */
function trazo(de: number, a: number, y: number): IncisionSobreLaMalla {
  const puntos: Vec3[] = []
  const normales: Vec3[] = []
  for (let x = de; x <= a + 1e-9; x += 0.5) {
    puntos.push([x, y, 0])
    normales.push([0, 0, 1])
  }
  return { puntos, normales }
}

describe('la hondura a lo largo del trazo', () => {
  const opciones = {
    profundidad: 14,
    profundidades: [
      { t: 0, profundidad: 14 },
      { t: 0.5, profundidad: 4 },
      { t: 1, profundidad: 20 },
    ],
  }

  it('sin muestras es la de siempre', () => {
    expect(profundidadEn({ profundidad: 14 }, 0.3)).toBe(14)
    expect(profundidadEn({ profundidad: 14, profundidades: [] }, 0.3)).toBe(14)
  })

  it('entre dos muestras se interpola, y nunca pasa del tope', () => {
    expect(profundidadEn(opciones, 0)).toBe(14)
    expect(profundidadEn(opciones, 0.25)).toBeCloseTo(9, 9)
    expect(profundidadEn(opciones, 0.5)).toBe(4)
    // 4 + (20 − 4) · 0,5 = 12; y en la punta, 20 acotado a 14.
    expect(profundidadEn(opciones, 0.75)).toBeCloseTo(12, 9)
    expect(profundidadEn(opciones, 1)).toBe(14)
  })

  it('antes de la primera y después de la última, la de la punta', () => {
    const dos = { profundidad: 50, profundidades: [{ t: 0.2, profundidad: 6 }, { t: 0.8, profundidad: 8 }] }
    expect(profundidadEn(dos, 0)).toBe(6)
    expect(profundidadEn(dos, 1)).toBe(8)
  })
})

describe('el corte hondo respeta la hondura de cada sitio', () => {
  const detras = lamina(41, 40, -10)
  const incision = trazo(5, 35, 20.3)
  const xDeLosLabios = (corte: NonNullable<ReturnType<typeof cortarMalla>>) =>
    [...corte.labios.mas, ...corte.labios.menos].map((i) => corte.posiciones[3 * i])

  it('con la hondura de siempre, lo que está a 10 mm se parte en todo el largo', () => {
    const corte = cortarMalla(detras, incision, { profundidad: 14, alcance: 6, holgura: 4 })
    expect(corte).not.toBeNull()
    const xs = xDeLosLabios(corte!)
    expect(Math.min(...xs)).toBeLessThan(8)
    expect(Math.max(...xs)).toBeGreaterThan(32)
  })

  it('con el hueso a 5 mm en la segunda mitad, esa mitad queda entera', () => {
    const corte = cortarMalla(detras, incision, {
      profundidad: 14,
      alcance: 6,
      holgura: 4,
      profundidades: [
        { t: 0, profundidad: 14 },
        { t: 0.45, profundidad: 14 },
        { t: 0.55, profundidad: 5 },
        { t: 1, profundidad: 5 },
      ],
    })
    expect(corte).not.toBeNull()
    const xs = xDeLosLabios(corte!)
    expect(Math.min(...xs)).toBeLessThan(8)
    // El 50 % del trazo cae en x = 20; a partir de ahí la hondura baja de 14 a 5 y la lámina ya no se alcanza.
    expect(Math.max(...xs)).toBeLessThan(22)
  })

  it('con el hueso a 5 mm en todo el largo, no se parte nada', () => {
    const corte = cortarMalla(detras, incision, {
      profundidad: 14,
      alcance: 6,
      holgura: 4,
      profundidades: [
        { t: 0, profundidad: 5 },
        { t: 1, profundidad: 5 },
      ],
    })
    expect(corte).toBeNull()
  })
})
