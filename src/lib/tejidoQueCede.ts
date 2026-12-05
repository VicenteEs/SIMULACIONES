/**
 * El tejido que cede bajo el instrumento (D-489): la física de apoyar una punta en la piel, en prueba en un solo caso.
 *
 * Una malla de resortes que se resolviera entera en cada cuadro ya se descartó dos veces (D-422, D-423): lo que se vería del
 * labio dejaría de ser lo que calculan los separadores, y la pierna tiene 50.000 vértices. Aquí lo único que se resuelve es el
 * punto de apoyo —cuánto se hunde y cómo tarda en hundirse y en volver—, y la forma del hoyo la pone la tarjeta al dibujar
 * (`CEDE_EN_EL_VERTICE`). La geometría no se toca: los cortes, las medidas y lo que se guarda no se enteran, y con el interruptor
 * apagado el simulador es exactamente el de antes.
 */

/**
 * El caso en que se prueba, por su nombre: el de la tibia, que tiene al lado el hueso pegado a la piel y la pantorrilla, que es
 * donde se nota si el tejido se porta distinto. Es una lista de uno mientras sea una prueba; si se queda, pasa a ser un campo del caso.
 */
const CASOS_DE_PRUEBA = ['fractura oblicua de diáfisis tibial']

export const elTejidoCedeEn = (nombreDelCaso: string): boolean => CASOS_DE_PRUEBA.includes(nombreDelCaso.trim().toLowerCase())

/** Cómo se apoya el instrumento: solo posado, apretando, o la hoja del bisturí, que corta en vez de empujar. */
export type Apoyo = 'posado' | 'apretado' | 'hoja'

const FUERZA: Record<Apoyo, number> = { posado: 0.22, apretado: 1, hoja: 0.4 }

/** Lo más que se hunde, en mm, con mucho tejido debajo. */
const HUNDIMIENTO_MAXIMO_MM = 7
/** El grosor, en mm, con que el tejido da unos dos tercios de lo que puede dar. */
const GROSOR_DE_REFERENCIA_MM = 18

/**
 * Cuánto se hunde el tejido, en mm, según lo que hay hasta el hueso. Sobre la cara medial de la tibia son 4 mm de piel y casi no
 * cede; en la pantorrilla hay carne. Nunca pasa de 0,39 del grosor (la pendiente en el origen es 7/18): más, y la piel dibujada
 * se metería en el hueso, que no se mueve.
 */
export function hundimientoMm(grosorMm: number, apoyo: Apoyo): number {
  if (!(grosorMm > 0)) return 0
  return FUERZA[apoyo] * HUNDIMIENTO_MAXIMO_MM * (1 - Math.exp(-grosorMm / GROSOR_DE_REFERENCIA_MM))
}

/** De lo hundido en otro sitio, lo que cabe aquí sin meter la piel en el hueso. */
export const hundimientoQueCabe = (hundido: number, grosorMm: number): number =>
  Math.min(hundido, Math.max(0, grosorMm) * (HUNDIMIENTO_MAXIMO_MM / GROSOR_DE_REFERENCIA_MM))

/** El tejido responde en dos tiempos: lo elástico, enseguida, y el líquido que se aparta, despacio. */
export interface Hundimiento {
  elastico: number
  lento: number
}

const PARTE_ELASTICA = 0.7
/** En segundos. Vuelve más despacio de lo que se hunde: es lo que deja un momento la marca del dedo. */
const TIEMPOS = { alHundirse: { elastico: 0.05, lento: 0.45 }, alVolver: { elastico: 0.09, lento: 0.7 } }

export const sinHundir = (): Hundimiento => ({ elastico: 0, lento: 0 })
export const totalHundido = (h: Hundimiento): number => h.elastico + h.lento

/**
 * Avanza `dt` segundos hacia `objetivoMm`. Es la solución exacta del amortiguador y no un paso de Euler: con un cuadro de 200 ms,
 * que en un equipo lento los hay, un resorte integrado a pasos se dispara. Devuelve si todavía se está moviendo.
 */
export function avanzarElHundimiento(h: Hundimiento, objetivoMm: number, dt: number): boolean {
  const mover = (cual: 'elastico' | 'lento', parte: number): boolean => {
    const objetivo = objetivoMm * parte
    const falta = objetivo - h[cual]
    if (Math.abs(falta) < 0.01) {
      h[cual] = objetivo
      return falta !== 0
    }
    const tiempo = (falta > 0 ? TIEMPOS.alHundirse : TIEMPOS.alVolver)[cual]
    h[cual] += falta * (1 - Math.exp(-Math.max(0, dt) / tiempo))
    return true
  }
  const a = mover('elastico', PARTE_ELASTICA)
  const b = mover('lento', 1 - PARTE_ELASTICA)
  return a || b
}
