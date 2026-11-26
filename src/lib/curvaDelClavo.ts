/**
 * La forma de los clavos endomedulares (P-017 E12). Hasta aquí la escena los dibujaba como cilindros rectos, y ningún clavo lo es:
 *
 * - El **tibial** (Expert Tibial Nail de AO) lleva la curva de Herzog, 10,5° con un radio fijo de 100 mm que empieza a 65 mm del extremo
 *   proximal, y una curva distal de 3° a unos 52 mm de la punta. Las dos llevan los extremos hacia delante: el proximal, para que el
 *   clavo entre por delante de la meseta y baje al canal; la punta, para que resbale por la cortical y no se clave en ella.
 * - El **femoral** anterógrado tiene el arco anterior del fémur, de radio 1,5 m («PFNA long, R = 1500 mm» en la técnica de Synthes; la
 *   mayoría de los diseños, entre 1,5 y 2 m). Su centro queda por delante de sus extremos.
 * - El **PFN y el PFNA** tienen su angulación mediolateral de 6° («medial-lateral angle of 6°», técnicas de Synthes): el extremo proximal
 *   se desvía hacia fuera, y por eso el clavo entra por la punta del trocánter mayor y no por la fosa piriforme. Las técnicas no acotan
 *   dónde se dobla; en sus figuras, entre los 70 y los 100 mm del extremo, donde el cuerpo de 17 mm se adelgaza al calibre distal.
 *
 * Cada forma se describe por cuánto gira el clavo en cada tramo, y de ahí sale su línea media con la **cuerda** —del extremo proximal a
 * la punta— por eje. En la escena la cuerda va por la línea del canal, de la entrada al fondo, y la curva se aparta de ella hacia
 * delante o hacia fuera; así el extremo queda en la entrada y la punta en el fondo, como con el clavo recto de antes.
 *
 * Es puro y sin `three`, como `enclavado.ts`: lo que importa —cuánto se aparta, dónde cae cada punto, hacia dónde va— se prueba con
 * números, y la escena solo lo pone en su sitio.
 */

/** Hacia dónde se dobla el clavo: delante es el plano sagital (tibial, femoral); fuera, el frontal (cefalomedular), hacia lateral. */
export type HaciaDondeSeDobla = 'delante' | 'fuera'

/**
 * Un tramo donde el clavo se dobla: de `desdeMm` a `hastaMm`, contados desde su extremo proximal, gira `grados` hacia `hacia` yendo
 * hacia la punta, a ritmo constante (un arco de circunferencia). Negativo, hacia el lado contrario.
 */
export interface DobladoDelClavo {
  desdeMm: number
  hastaMm: number
  grados: number
  hacia: HaciaDondeSeDobla
}

export interface FormaDelClavo {
  tipo: 'tibial' | 'femoral' | 'cefalomedular'
  doblados: DobladoDelClavo[]
  /**
   * El cuerpo proximal más grueso del cefalomedular, por donde cruza la hoja: su diámetro, hasta dónde llega desde el extremo, y en
   * cuántos milímetros se adelgaza al calibre distal. `null` si el clavo es del mismo calibre de punta a punta.
   */
  cuerpoProximal: { diametroMm: number; hastaMm: number; transicionMm: number } | null
}

/** La curva de Herzog del Expert tibial: 10,5° con radio fijo de 100 mm, desde los 65 mm del extremo proximal (AO Foundation). */
export const CURVA_DE_HERZOG = { grados: 10.5, radioMm: 100, desdeMm: 65 } as const
/**
 * La curva distal del Expert tibial: 3°. AO la sitúa a 52 mm de la punta en una página y a 57 en otra, sin decir desde dónde mide; el
 * tramo de 57 a 47 mm las abarca a las dos y deja los tres orificios distales (a 45 mm o menos) en la punta ya doblada.
 */
export const CURVA_DISTAL_DEL_TIBIAL = { grados: 3, desdeLaPuntaMm: 57, hastaLaPuntaMm: 47 } as const
/** El arco anterior del clavo femoral, en mm. */
export const RADIO_DEL_ARCO_FEMORAL_MM = 1500
/** La angulación mediolateral del PFN y del PFNA, y el tramo donde se dobla. */
export const ANGULO_MEDIOLATERAL_DEL_CEFALOMEDULAR = { grados: 6, desdeMm: 70, hastaMm: 100 } as const
/** El cuerpo proximal del PFN y del PFNA: 17 mm («proximal diameter 17.0 mm», técnica del PFN), hasta donde empieza a doblarse. */
export const CUERPO_PROXIMAL_DEL_CEFALOMEDULAR = { diametroMm: 17, hastaMm: 70, transicionMm: 30 } as const

const RAD = Math.PI / 180

/**
 * La forma de un clavo por lo que dice su nombre, con el mismo criterio que sus orificios (`orificiosDelClavo`): el cefalomedular
 * primero, porque «PFNA» no dice «fémur» pero un «cefalomedular femoral» sí. `null` si el nombre no dice qué clavo es: se queda recto.
 */
export function formaDelClavo(nombre: string, largoMm: number): FormaDelClavo | null {
  const n = nombre.toLowerCase()
  if (/cefalomedular|pfn/.test(n)) {
    const a = ANGULO_MEDIOLATERAL_DEL_CEFALOMEDULAR
    return { tipo: 'cefalomedular', doblados: [{ desdeMm: a.desdeMm, hastaMm: a.hastaMm, grados: a.grados, hacia: 'fuera' }], cuerpoProximal: { ...CUERPO_PROXIMAL_DEL_CEFALOMEDULAR } }
  }
  if (/tibi/.test(n)) {
    const h = CURVA_DE_HERZOG
    const d = CURVA_DISTAL_DEL_TIBIAL
    return {
      tipo: 'tibial',
      doblados: [
        { desdeMm: h.desdeMm, hastaMm: h.desdeMm + h.radioMm * h.grados * RAD, grados: h.grados, hacia: 'delante' },
        { desdeMm: largoMm - d.desdeLaPuntaMm, hastaMm: largoMm - d.hastaLaPuntaMm, grados: d.grados, hacia: 'delante' },
      ],
      cuerpoProximal: null,
    }
  }
  if (/f[eé]mur|femor/.test(n)) {
    // Un arco de punta a punta: yendo hacia la punta gira hacia atrás, y el centro queda por delante de los extremos.
    return { tipo: 'femoral', doblados: [{ desdeMm: 0, hastaMm: largoMm, grados: -(largoMm / RADIO_DEL_ARCO_FEMORAL_MM) / RAD, hacia: 'delante' }], cuerpoProximal: null }
  }
  return null
}

/**
 * La línea media de un clavo, muestreada a lo largo de él (`s`, en mm desde su extremo proximal): dónde cae cada muestra a lo largo
 * de la cuerda (`a`), cuánto se aparta hacia delante (`d`) y hacia fuera (`f`), y su tangente en esos mismos tres ejes.
 */
export interface TrazoDelClavo {
  largoMm: number
  pasoMm: number
  a: Float64Array
  d: Float64Array
  f: Float64Array
  ta: Float64Array
  td: Float64Array
  tf: Float64Array
}

export interface PuntoDelTrazo {
  a: number
  d: number
  f: number
  /** La tangente hacia la punta, unitaria, en los ejes de la cuerda. */
  ta: number
  td: number
  tf: number
}

/** Cuánto ha girado el clavo hasta `s`, hacia delante y hacia fuera, en radianes. */
function giroHasta(forma: FormaDelClavo | null, s: number): { d: number; f: number } {
  let d = 0
  let f = 0
  for (const t of forma?.doblados ?? []) {
    const tramo = t.hastaMm - t.desdeMm
    const x = tramo > 0 ? Math.min(1, Math.max(0, (s - t.desdeMm) / tramo)) : s >= t.desdeMm ? 1 : 0
    if (t.hacia === 'delante') d += t.grados * RAD * x
    else f += t.grados * RAD * x
  }
  return { d, f }
}

function tangenteEn(forma: FormaDelClavo | null, s: number): [number, number, number] {
  const g = giroHasta(forma, s)
  const v: [number, number, number] = [1, Math.tan(g.d), Math.tan(g.f)]
  const n = Math.hypot(...v)
  return [v[0] / n, v[1] / n, v[2] / n]
}

/**
 * Traza el clavo: integra su tangente de medio en medio milímetro y lo gira para que la cuerda quede en el eje `a`. Sin forma, recto:
 * `a` es la distancia y no se aparta.
 */
export function trazarElClavo(forma: FormaDelClavo | null, largoMm: number, pasoPedidoMm = 0.5): TrazoDelClavo {
  const n = Math.max(1, Math.ceil(largoMm / pasoPedidoMm))
  const pasoMm = largoMm / n
  const crudo = { x: new Float64Array(n + 1), y: new Float64Array(n + 1), z: new Float64Array(n + 1) }
  const tangentes: [number, number, number][] = []
  for (let i = 0; i <= n; i++) {
    tangentes.push(tangenteEn(forma, i * pasoMm))
    if (i === 0) continue
    // Por el punto medio del paso: con medio milímetro, el error en 400 mm de clavo no llega a una centésima.
    const t = tangenteEn(forma, (i - 0.5) * pasoMm)
    crudo.x[i] = crudo.x[i - 1] + t[0] * pasoMm
    crudo.y[i] = crudo.y[i - 1] + t[1] * pasoMm
    crudo.z[i] = crudo.z[i - 1] + t[2] * pasoMm
  }
  // Los ejes de la cuerda: `e1` del extremo a la punta; delante, lo que queda de +Y sin la cuerda; fuera, perpendicular a los dos.
  const c: [number, number, number] = [crudo.x[n], crudo.y[n], crudo.z[n]]
  const largoDeLaCuerda = Math.hypot(...c)
  const e1 = c.map((x) => x / largoDeLaCuerda) as [number, number, number]
  const eD0: [number, number, number] = [-e1[1] * e1[0], 1 - e1[1] * e1[1], -e1[1] * e1[2]]
  const nD = Math.hypot(...eD0)
  const eD = eD0.map((x) => x / nD) as [number, number, number]
  const eF: [number, number, number] = [e1[1] * eD[2] - e1[2] * eD[1], e1[2] * eD[0] - e1[0] * eD[2], e1[0] * eD[1] - e1[1] * eD[0]]
  const punto = (v: [number, number, number], e: [number, number, number]) => v[0] * e[0] + v[1] * e[1] + v[2] * e[2]
  const trazo: TrazoDelClavo = {
    largoMm,
    pasoMm,
    a: new Float64Array(n + 1),
    d: new Float64Array(n + 1),
    f: new Float64Array(n + 1),
    ta: new Float64Array(n + 1),
    td: new Float64Array(n + 1),
    tf: new Float64Array(n + 1),
  }
  for (let i = 0; i <= n; i++) {
    const p: [number, number, number] = [crudo.x[i], crudo.y[i], crudo.z[i]]
    trazo.a[i] = punto(p, e1)
    trazo.d[i] = punto(p, eD)
    trazo.f[i] = punto(p, eF)
    trazo.ta[i] = punto(tangentes[i], e1)
    trazo.td[i] = punto(tangentes[i], eD)
    trazo.tf[i] = punto(tangentes[i], eF)
  }
  return trazo
}

/**
 * Dónde cae el punto que está a `sMm` del extremo proximal del clavo, siguiendo su línea media. Más allá de sus extremos sigue recto,
 * por la tangente del extremo: hacia fuera de la entrada, por donde asoma el clavo que no ha entrado del todo; más allá de la punta,
 * por donde sigue la guía, o el clavo que entró de más.
 */
export function enElTrazo(t: TrazoDelClavo, sMm: number): PuntoDelTrazo {
  const ultimo = t.a.length - 1
  const extremo = (i: number, fuera: number): PuntoDelTrazo => ({
    a: t.a[i] + fuera * t.ta[i],
    d: t.d[i] + fuera * t.td[i],
    f: t.f[i] + fuera * t.tf[i],
    ta: t.ta[i],
    td: t.td[i],
    tf: t.tf[i],
  })
  if (sMm <= 0) return extremo(0, sMm)
  if (sMm >= t.largoMm) return extremo(ultimo, sMm - t.largoMm)
  const x = sMm / t.pasoMm
  const i = Math.min(ultimo - 1, Math.floor(x))
  const w = x - i
  const mezcla = (v: Float64Array) => v[i] + (v[i + 1] - v[i]) * w
  const ta = mezcla(t.ta)
  const td = mezcla(t.td)
  const tf = mezcla(t.tf)
  const n = Math.hypot(ta, td, tf)
  return { a: mezcla(t.a), d: mezcla(t.d), f: mezcla(t.f), ta: ta / n, td: td / n, tf: tf / n }
}

/**
 * Lo contrario de `enElTrazo` a lo largo de la cuerda: a qué distancia del extremo, siguiendo el clavo, está el punto que cae a `aMm`
 * por la cuerda. Lo que se mide en la escena —a qué altura del clavo se apunta— se mide por la línea del canal, y los orificios están
 * a lo largo del clavo.
 */
export function sobreLaCuerda(t: TrazoDelClavo, aMm: number): number {
  const ultimo = t.a.length - 1
  if (aMm <= t.a[0]) return (aMm - t.a[0]) / t.ta[0]
  if (aMm >= t.a[ultimo]) return t.largoMm + (aMm - t.a[ultimo]) / t.ta[ultimo]
  let bajo = 0
  let alto = ultimo
  while (alto - bajo > 1) {
    const medio = (bajo + alto) >> 1
    if (t.a[medio] <= aMm) bajo = medio
    else alto = medio
  }
  return (bajo + (aMm - t.a[bajo]) / (t.a[alto] - t.a[bajo])) * t.pasoMm
}

/** Lo más que se aparta el clavo de su cuerda, en mm: la flecha de su curva. */
export function flechaDelClavoMm(t: TrazoDelClavo): number {
  let mayor = 0
  for (let i = 0; i < t.a.length; i++) mayor = Math.max(mayor, Math.hypot(t.d[i], t.f[i]))
  return mayor
}

/**
 * El diámetro del clavo a `sMm` de su extremo proximal: el del cuerpo proximal arriba, el calibre de la etiqueta abajo, y entre los
 * dos se adelgaza con un coseno, como en el modelo de Blender (`barrer_clavo`), para que la escena y el modelo enseñen el mismo clavo.
 */
export function diametroDelClavoEn(forma: FormaDelClavo | null, diametroMm: number, sMm: number): number {
  const c = forma?.cuerpoProximal
  if (!c || c.diametroMm <= diametroMm) return diametroMm
  if (sMm <= c.hastaMm) return c.diametroMm
  if (sMm >= c.hastaMm + c.transicionMm) return diametroMm
  const u = (sMm - c.hastaMm) / c.transicionMm
  return c.diametroMm + (diametroMm - c.diametroMm) * (0.5 - 0.5 * Math.cos(Math.PI * u))
}
