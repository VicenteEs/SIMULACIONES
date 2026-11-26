import { describe, expect, it } from 'vitest'
import { crearMapaDelContorno, type ContornoDeLaPlaca } from '@/lib/contornoDeLaPlaca'
import {
  TOLERANCIA_DEL_CALCE_GRADOS,
  compararConLaPlantilla,
  copiarElHueso,
  sumarContornos,
  textoDeLaDiferencia,
  textoDeLaPlantilla,
  tramosDeLaPlantilla,
  type HuesoBajoLaPlantilla,
} from '@/lib/plantillaDeAluminio'

/**
 * La plantilla de aluminio (P-017 E14): copia el hueso donde se apoya y dice, puente a puente, lo que le falta a la placa para calzar con ella.
 * Los huesos de estas pruebas son superficies escritas a mano —una cara plana, una que se dobla en un sitio, una que se tuerce, una curva
 * suave—, medidas como las mide la escena: la holgura de cada celda de la cara de abajo de la plantilla recta.
 */

const RAD = Math.PI / 180
/** Los 12 orificios de la plantilla del catálogo, a 13 mm, y sus puentes: el medio de cada par. */
const ORIFICIOS = Array.from({ length: 12 }, (_, k) => (k - 5.5) * 13)
const PUENTES = ORIFICIOS.slice(1).map((s, k) => (s + ORIFICIOS[k]) / 2)

/** El plano `z = a + b·x + c·y` más cercano a unos puntos, por las ecuaciones normales y Gauss. */
function planoPorMinimosCuadrados(puntos: [number, number, number][]): [number, number, number] {
  const A = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]
  const y = [0, 0, 0]
  for (const [px, py, pz] of puntos) {
    const f = [1, px, py]
    for (let i = 0; i < 3; i++) {
      y[i] += f[i] * pz
      for (let j = 0; j < 3; j++) A[i][j] += f[i] * f[j]
    }
  }
  for (let i = 0; i < 3; i++) {
    for (let k = i + 1; k < 3; k++) {
      const m = A[k][i] / A[i][i]
      for (let j = i; j < 3; j++) A[k][j] -= m * A[i][j]
      y[k] -= m * y[i]
    }
  }
  const x = [0, 0, 0]
  for (let i = 2; i >= 0; i--) {
    let s = y[i]
    for (let j = i + 1; j < 3; j++) s -= A[i][j] * x[j]
    x[i] = s / A[i][i]
  }
  return [x[0], x[1], x[2]]
}

/** Mide una superficie `altura(s, u)` bajo la plantilla: celdas de 2 mm a lo largo y cinco a lo ancho, como `caraRecta`. */
function medir(altura: (s: number, u: number) => number): HuesoBajoLaPlantilla {
  const sMm = Array.from({ length: 81 }, (_, j) => -80 + 1 + j * 2)
  const uMm = [-4.4, -2.2, 0, 2.2, 4.4]
  const holgurasMm: number[] = []
  // La holgura es lo que queda desde la cara de la plantilla, puesta 20 mm por encima, hasta el hueso: lo que más sube, menos holgura deja.
  for (const s of sMm) for (const u of uMm) holgurasMm.push(20 - altura(s, u))
  return { holgurasMm, sMm, uMm }
}

/**
 * Como `medir`, pero con lo más alto de cada celda a lo ancho, como la mide la escena (la holgura de una celda es la del punto del hueso que
 * más sube bajo ella). Hace falta donde el hueso tiene una arista: una cresta que pasa entre dos centros de columna no la vería `medir`.
 */
function medirPorCeldas(altura: (s: number, u: number) => number): HuesoBajoLaPlantilla {
  // Cada centésima: cada décima, la punta de la cresta se escapaba hasta 0,05 mm entre dos muestras, y eso salía como 0,2° de flexión.
  return medir((s, u) => Math.max(...Array.from({ length: 221 }, (_, k) => altura(s, u - 1.1 + k * 0.01))))
}

describe('la plantilla copia el hueso', () => {
  it('sobre una cara plana se queda recta, aunque la cara esté inclinada', () => {
    const { contorno, tramos } = copiarElHueso(medir((s, u) => 0.1 * s + 0.05 * u), PUENTES)
    expect(contorno.dobleces).toEqual([])
    expect(tramos).toHaveLength(PUENTES.length + 1)
    // La subida y el ladeo de cada tramo son los de la cara entera: la plantilla los ve, pero no hay nada que doblar entre uno y otro.
    for (const t of tramos) {
      expect(t.subidaGrados).toBeCloseTo(Math.atan(0.1) / RAD, 6)
      expect(t.ladeoGrados).toBeCloseTo(Math.atan(0.05) / RAD, 6)
    }
    expect(textoDeLaPlantilla(contorno)).toBe('Recta: el hueso bajo ella no tiene curva que copiar.')
  })

  it('donde el hueso cambia de subida, en un puente, la plantilla se dobla ahí y solo ahí, con flexión +', () => {
    const { contorno } = copiarElHueso(medir((s) => (s > 13 ? Math.tan(10 * RAD) * (s - 13) : 0)), PUENTES)
    expect(contorno.dobleces).toEqual([{ sMm: 13, flexionGrados: 10, torsionGrados: 0 }])
    expect(textoDeLaPlantilla(contorno)).toBe('1 doblez · flexión total 10°')
  })

  it('donde la cara se ladea más de un tramo al siguiente, la plantilla se tuerce: torsión + si sube el lado +u', () => {
    const { contorno } = copiarElHueso(medir((s, u) => (s > -26 ? Math.tan(8 * RAD) * u : 0)), PUENTES)
    expect(contorno.dobleces).toEqual([{ sMm: -26, flexionGrados: 0, torsionGrados: 8 }])
  })

  it('doblada con su contorno, sigue al hueso: una tibia que se curva y se tuerce queda a menos de medio milímetro en todo su largo', () => {
    // Una cara que se curva a lo largo (radio de 500 mm) y que se tuerce 0,15° por milímetro, como la cara medial de la tibia hacia el tobillo.
    const R = 500
    const giro = 0.15 * RAD
    const altura = (s: number, u: number) => (s * s) / (2 * R) + Math.tan(giro * s) * u
    const { contorno } = copiarElHueso(medir(altura), PUENTES)
    expect(contorno.dobleces.length).toBe(PUENTES.length)
    // Doblada así, la plantilla tiene que poder ponerse sobre el hueso: el eje y los dos cantos, a la altura del hueso bajo ellos, salvo un
    // movimiento de sólido rígido (la escena la vuelve a asentar). El hueso se mira donde queda cada punto de la plantilla doblada, y no en su
    // `s` de recta: doblada, se acorta un poco a lo largo.
    const mapa = crearMapaDelContorno(contorno, 82)
    const puntos = [-4.4, 0, 4.4].flatMap((u) =>
      ORIFICIOS.map((s) => {
        const p = mapa(u, 0, s)
        return { s: p[2], u: p[0], resto: p[1] - altura(p[2], p[0]) }
      }),
    )
    // Lo que se aparta del hueso, menos un plano común a los tres cantos: subirla, cabecearla y ladearla entera. Un plano para los tres y no
    // una recta por canto: con una recta por canto, una torsión al revés se quedaba en 1,6 mm de error y pasaba por un cabeceo distinto en
    // cada canto, cosa que un sólido no puede hacer.
    const [a, b, c] = planoPorMinimosCuadrados(puntos.map((p) => [p.s, p.u, p.resto]))
    for (const p of puntos) expect(Math.abs(p.resto - a - b * p.s - c * p.u)).toBeLessThan(0.5)
  })

  it('sobre un hueco cruza en recta desde el último puente que toca hasta donde vuelve a tocar, y se dobla en los dos', () => {
    const hueso = medir((s) => (s > 0 ? Math.tan(6 * RAD) * s : 0))
    // Sin hueso bajo los tramos que van de −13 a +13: la plantilla pasa en el aire. Al otro lado el hueso sube 6° desde s = 0, así que en
    // 13 mm ya está 1,37 mm más alto: no basta con doblar 6° en el 13, porque la plantilla llegaría ahí por debajo del hueso. Cruza en recta
    // de (−13, 0) a (13, 1,37), unos 3°, y en el 13 se dobla lo que falta hasta los 6°.
    const holguras = Array.from(hueso.holgurasMm)
    hueso.sMm.forEach((s, j) => {
      if (s >= -13 && s < 13) for (let i = 0; i < 5; i++) holguras[j * 5 + i] = NaN
    })
    const { contorno, tramos } = copiarElHueso({ ...hueso, holgurasMm: holguras }, PUENTES)
    const enElHueco = tramos.filter((t) => t.desdeMm >= -13 && t.hastaMm <= 13)
    for (const t of enElHueco) {
      expect(t.subidaGrados).toBeCloseTo(Math.atan((Math.tan(6 * RAD) * 13) / 26) / RAD, 6)
      expect(t.ladeoGrados).toBeNull()
    }
    expect(contorno.dobleces).toEqual([
      { sMm: -13, flexionGrados: 3, torsionGrados: 0 },
      { sMm: 13, flexionGrados: 3, torsionGrados: 0 },
    ])
  })

  it('un tramo con una sola fila no tiene subida que medir; con una sola columna, mide la subida sin ladeo', () => {
    const fila = tramosDeLaPlantilla({ holgurasMm: [1, 1, 1, 1, 1], sMm: [0], uMm: [-4, -2, 0, 2, 4] }, [])
    expect(fila[0].subidaGrados).toBeNull()
    const columna = tramosDeLaPlantilla({ holgurasMm: [3, 2, 1, 0], sMm: [0, 1, 2, 3], uMm: [0] }, [])
    expect(columna[0].subidaGrados).toBeCloseTo(45, 6)
    expect(columna[0].ladeoGrados).toBeNull()
  })

  it('sobre una cresta que serpentea bajo su centro no se tuerce: apretada ahí, se apoya en ella como venía', () => {
    // El borde anterior de la tibia: el hueso cae a 45° a cada lado de una cresta que va de 0,8 mm a un lado a 0,8 mm al otro. Con el plano
    // de mínimos cuadrados de cada tramo, la plantilla se ladeaba hacia donde caía más hueso, ±12°, y salía torcida 24° de punta a punta.
    const cresta = (s: number) => 0.01 * s
    const { contorno, tramos } = copiarElHueso(medirPorCeldas((s, u) => -Math.abs(u - cresta(s))), PUENTES)
    expect(contorno.dobleces).toEqual([])
    for (const t of tramos) expect(t.ladeoGrados).toBe(0)
  })

  it('apartada a un lado de la cresta, se vuelca hacia donde cae hasta tocar: eso sí lo copia', () => {
    // Desde el puente de 13 mm la cresta queda 2 mm hacia +u, bajo la columna de 2,2: la celda del centro, que llega hasta 1,1 mm, queda
    // 0,9 mm por debajo. Apretado en su centro, el tramo se vuelca hacia −u hasta apoyarla, y ahí se queda: 0,9 mm en 2,2, unos 22°. Es lo que
    // haría la de verdad, y lo que dice que ahí no está sobre la cara.
    const { contorno, tramos } = copiarElHueso(medirPorCeldas((s, u) => -Math.abs(u - (s > 12 ? 2 : 0))), PUENTES)
    for (const t of tramos.filter((x) => x.desdeMm >= 13)) expect(t.ladeoGrados).toBeCloseTo(Math.atan(0.9 / 2.2) / RAD, 6)
    for (const t of tramos.filter((x) => x.hastaMm <= 13)) expect(t.ladeoGrados).toBe(0)
    expect(contorno.dobleces.find((d) => d.sMm === 13)?.torsionGrados).toBe(22.2)
    expect(contorno.dobleces.filter((d) => d.torsionGrados !== 0)).toHaveLength(1)
  })

  it('la segunda pasada se suma en los mismos puentes, y un puente que queda en cero desaparece', () => {
    const a: ContornoDeLaPlaca = { dobleces: [{ sMm: 13, flexionGrados: 9.4, torsionGrados: 2 }, { sMm: 26, flexionGrados: -1, torsionGrados: 0 }], maniobras: [] }
    const b: ContornoDeLaPlaca = { dobleces: [{ sMm: 13, flexionGrados: 0.6, torsionGrados: -0.5 }, { sMm: 26, flexionGrados: 1, torsionGrados: 0 }], maniobras: [] }
    expect(sumarContornos(a, b).dobleces).toEqual([{ sMm: 13, flexionGrados: 10, torsionGrados: 1.5 }])
  })
})

describe('la placa contra la plantilla', () => {
  const plantilla: ContornoDeLaPlaca = {
    dobleces: [
      { sMm: -39, flexionGrados: -3, torsionGrados: 0 },
      { sMm: 39, flexionGrados: 6, torsionGrados: 4 },
      { sMm: 65, flexionGrados: 8, torsionGrados: 0 },
    ],
    maniobras: [],
  }
  const recta: ContornoDeLaPlaca = { dobleces: [], maniobras: [] }

  it('una placa recta: en cada puente con doblez, lo que falta, con el signo del botón que lo dobla', () => {
    // Una placa de 8 orificios a 13 mm mide unos 110 mm: el puente de 65 mm cae fuera de ella y no se pide.
    const d = compararConLaPlantilla(recta, plantilla, PUENTES, 55)
    expect(d.map((x) => [x.sMm, x.flexionGrados, x.torsionGrados])).toEqual([
      [-39, -3, 0],
      [39, 6, 4],
    ])
    expect(textoDeLaDiferencia(d[1])).toBe('Faltan 6° de flexión (+6°) y faltan 4° de torsión (+4°) a 39 mm del centro (hacia un extremo)')
    expect(textoDeLaDiferencia(d[0])).toBe('Faltan 3° de flexión (−3°) a 39 mm del centro (hacia el otro)')
  })

  it('un doblez de la placa cuenta en el puente más cercano de la plantilla, aunque caiga unos milímetros al lado', () => {
    const placa: ContornoDeLaPlaca = {
      dobleces: [
        { sMm: -36, flexionGrados: -3, torsionGrados: 0 },
        { sMm: 41, flexionGrados: 6, torsionGrados: 4 },
      ],
      maniobras: [],
    }
    expect(compararConLaPlantilla(placa, plantilla, PUENTES, 55)).toEqual([])
  })

  it('doblada de más hacia el mismo lado, sobra; hacia el otro lado, sigue faltando', () => {
    const demas: ContornoDeLaPlaca = { dobleces: [{ sMm: 39, flexionGrados: 10, torsionGrados: 4 }, { sMm: -39, flexionGrados: 2, torsionGrados: 0 }], maniobras: [] }
    const d = compararConLaPlantilla(demas, plantilla, PUENTES, 55)
    expect(d.map((x) => [x.sMm, x.flexionGrados, x.sobraFlexion])).toEqual([
      [-39, -5, false],
      [39, -4, true],
    ])
    expect(textoDeLaDiferencia(d[1])).toBe('Sobran 4° de flexión (−4°) a 39 mm del centro (hacia un extremo)')
  })

  it(`lo que no pasa de ${TOLERANCIA_DEL_CALCE_GRADOS}° calza; un doblez donde la plantilla no tiene ninguno, sobra`, () => {
    const casi: ContornoDeLaPlaca = {
      dobleces: [
        { sMm: -39, flexionGrados: -2, torsionGrados: 0 },
        { sMm: 39, flexionGrados: 7, torsionGrados: 3 },
        { sMm: 0, flexionGrados: 4, torsionGrados: 0 },
      ],
      maniobras: [],
    }
    const d = compararConLaPlantilla(casi, plantilla, PUENTES, 55)
    expect(d).toHaveLength(1)
    expect(d[0]).toMatchObject({ sMm: 0, flexionGrados: -4, sobraFlexion: true })
    expect(textoDeLaDiferencia(d[0])).toBe('Sobran 4° de flexión (−4°) en el centro')
  })

  it('un grado se dice en singular, y un puente a menos de medio milímetro del centro está en el centro', () => {
    const d = { sMm: 0.07, flexionGrados: 1.3, torsionGrados: -2, sobraFlexion: false, sobraTorsion: true }
    expect(textoDeLaDiferencia(d)).toBe('Falta 1° de flexión (+1°) y sobran 2° de torsión (−2°) en el centro')
  })
})
