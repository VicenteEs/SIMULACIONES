/**
 * El perno de bloqueo del clavo, con su ciclo (P-017 E10): se broca con la de 4,2 las dos corticales a través del orificio del clavo, se
 * mide —con el medidor, o leyendo la broca calibrada contra la camisa apoyada en el hueso— y se pone el perno de 5,0 con el T25. Es el
 * mismo orden que en un agujero de placa (`loQueFaltaPara`), con lo que tiene de suyo el orificio de un clavo: la broca, y no el perno,
 * es la que acierta o no el orificio, y la que no lo acierta choca con el clavo.
 *
 * Hasta E10 el perno entraba sin brocar ni medir, con el largo que hubiera en el panel, y la puntería se juzgaba al ponerlo.
 *
 * Puro y sin `three`, como `bloqueoDelClavo.ts`: la línea del orificio la pone la escena.
 */
import { juzgarLaPunteria, type Punteria } from './bloqueoDelClavo'
import { avisoDeCalibre, avisoDelLargo, largoSugerido, SERIES_DE_LARGOS, type EstadoDelAgujero } from './fijacion'

/** Lo que se hizo en un orificio del clavo: lo de un agujero de placa, y cómo entró la broca en él. */
export interface EstadoDelOrificio extends EstadoDelAgujero {
  /** Si la broca acertó el orificio: lo decide ella, y el perno entra por donde ella pasó. */
  punteria?: Punteria
  /** Cuánto se corrió la broca del centro del orificio, a lo largo del clavo y con signo, en mm. 0 si acertó. */
  corrimientoMm?: number
  /** Entró por la camisa del arco de inserción: un proximal con el arco montado. */
  guiadoPorElArco?: boolean
  /** El largo se leyó en la escala de la broca calibrada, sin el medidor. */
  leidoEnLaBroca?: boolean
}

/** Una broca calibrada lleva la escala del largo del perno grabada: la de 4,2 de los clavos. Se reconoce por el nombre. */
export function esBrocaCalibrada(nombre: string | null | undefined): boolean {
  return /calibrad/i.test(nombre ?? '')
}

/**
 * Cómo entra la broca en el orificio. Con el arco, por su camisa, siempre al centro. A pulso, la distancia al centro decide: acierta,
 * roza el borde —pasa, y el perno traba poco— o choca con el clavo, que es macizo por encima y por debajo del orificio, y no pasa.
 * `aviso` lo dice de la broca, que es la que se acaba de meter.
 */
export function punteriaDeLaBroca(p: { desviacionMm: number; guiadoPorElArco: boolean; orificio: string }): {
  punteria: Punteria
  /** Atraviesa el clavo: acierta o roza. */
  pasa: boolean
  aviso: string | null
} {
  const j = juzgarLaPunteria(p)
  const f = (n: number) => String(Math.round(Math.abs(n) * 10) / 10).replace('.', ',')
  if (j.punteria === 'acierta') return { punteria: 'acierta', pasa: true, aviso: null }
  if (j.punteria === 'roza') {
    return {
      punteria: 'roza',
      pasa: true,
      aviso: `La broca de ${p.orificio} roza el borde del orificio (${f(p.desviacionMm)} mm fuera del centro): el perno trabará poco el clavo. Mejor volver a brocar, con el orificio en círculo perfecto.`,
    }
  }
  return {
    punteria: 'falla',
    pasa: false,
    aviso: `La broca chocó con el clavo, ${f(p.desviacionMm)} mm fuera del orificio ${p.orificio}: no lo atraviesa. Se retira y se apunta de nuevo, con el orificio en círculo perfecto en la fluoroscopia.`,
  }
}

/**
 * El largo leído en la broca calibrada (P-017 E10): con la camisa apoyada en el hueso, la escala de la broca dice cuánto entró. Sin
 * camisa no hay contra qué leerla; sin atravesar las dos corticales, lo leído no es el perno. `null` en esos casos y con una broca sin
 * escala: se mide con el medidor. Se lee donde está la punta: la broca que se pasó de la cortical lejana pide un perno más largo, como
 * en el quirófano.
 */
export function lecturaDeLaBrocaCalibrada(p: { calibrada: boolean; conCamisa: boolean; bicortical: boolean; profundidadMm: number }): {
  espesorMm: number
  sugeridoMm: number
  aviso: string | null
} | null {
  if (!p.calibrada || !p.conCamisa || !p.bicortical || !(p.profundidadMm > 0)) return null
  const serie = SERIES_DE_LARGOS.pernoDeClavo
  return { espesorMm: p.profundidadMm, sugeridoMm: largoSugerido(p.profundidadMm, 0, serie), aviso: avisoDelLargo(p.profundidadMm, 0, serie) }
}

/** Lo que se dice cuando falta un paso en un orificio del clavo, con el perno o el medidor en la mano. */
export function textoDeLoQueFaltaEnElOrificio(falta: 'perforar' | 'medir', orificio: string, paso: 'medir' | 'atornillar'): string {
  if (falta === 'perforar') {
    return paso === 'medir'
      ? `El orificio ${orificio} todavía no está brocado: el medidor entra en el túnel que hace la broca de 4,2.`
      : `El orificio ${orificio} todavía no está brocado: se broca con la de 4,2 las dos corticales a través del clavo, se mide y después se pone el perno.`
  }
  return `Falta medir el orificio ${orificio}: el perno se pide del largo que dice el medidor, o la escala de la broca calibrada leída contra la camisa.`
}

/**
 * Si el perno puede entrar en lo brocado (P-017 E10), y qué se le dice. Antes que lo que falta en el orden —brocar y medir—, lo del
 * túnel: la broca que chocó con el clavo no dejó por dónde, y la que no llegó a la cortical lejana, tampoco. Después, el calibre, que
 * no impide: un túnel de otra broca deja el perno flojo o lo fuerza, y eso se dice.
 */
export function juicioDelPerno(p: { estado: EstadoDelOrificio | undefined; orificio: string; diametroMm: number }): {
  puede: boolean
  texto: string | null
  calibre: string | null
} {
  const e = p.estado
  if (!e?.perforado) return { puede: false, texto: textoDeLoQueFaltaEnElOrificio('perforar', p.orificio, 'atornillar'), calibre: null }
  if (e.punteria === 'falla') {
    return {
      puede: false,
      texto: `En ${p.orificio} la broca chocó con el clavo y no hay túnel por donde pase el perno: vuelva a brocar, apuntando al orificio.`,
      calibre: null,
    }
  }
  if (!e.perforado.bicortical) {
    return {
      puede: false,
      texto: `El orificio ${p.orificio} está brocado solo en la cortical cercana: el perno atraviesa el clavo y las dos corticales. Termine de brocar.`,
      calibre: null,
    }
  }
  if (!e.medido) return { puede: false, texto: textoDeLoQueFaltaEnElOrificio('medir', p.orificio, 'atornillar'), calibre: null }
  return { puede: true, texto: null, calibre: avisoDeCalibre(e.perforado.diametroMm, p.diametroMm, { deClavo: true }) }
}
