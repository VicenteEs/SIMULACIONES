/**
 * Los cabos de la sutura y las tijeras que los cortan (P-017 E15).
 *
 * Desde D-434 cada nudo se dibujaba con sus cabos ya cortados, de 4 mm: nadie los cortaba. En el pabellón, quien cose anuda y el
 * ayudante corta los cabos con la tijera de hilos, o con la de Mayo, al largo que pide el hilo. Hasta entonces los cabos
 * quedan largos, y la sutura no está terminada.
 *
 * **Qué tijera.** La de hilos y la de Mayo recta cortan hilo. La de Metzenbaum no: es fina, de disección, y el hilo le mella
 * el filo, que después ya no corta tejido limpio. Las fichas de la Metzenbaum lo dicen así: no se recomienda para cortar
 * suturas.
 *
 * **A qué largo.** Lo que queda del cabo depende del hilo:
 * - el de piel no absorbible (nailon), unos 5 mm, para poder tomarlo al sacar los puntos;
 * - el absorbible trenzado de los planos hondos (Vicryl), unos 3 mm: menos cuerpo extraño, y el nudo trenzado no se suelta;
 * - el intradérmico absorbible (Monocryl), a ras, porque queda bajo la piel.
 *
 * **El reparo.** Una pinza hemostática (Kelly o mosquito) puesta en los cabos los sostiene: se usa para tener a mano un hilo
 * que se anudará o se tensará después. Un cabo en reparo no se corta hasta quitar la pinza.
 *
 * Los nudos salen de las mismas reglas que el dibujo (`reconstruirHilo`): un nudo por punto simple, dos (uno en cada extremo)
 * en una línea corrida o intradérmica, y en lo cosido a mano, que es una línea corrida. Los corchetes no llevan cabos.
 */

import type { HiloDeSutura, PuntoDeSutura } from './sutura'

/** Lo que mide cada cabo mientras no se corta, en mm: el resto de la hebra, con la aguja del lado que se cosió. */
export const LARGO_DEL_CABO_SIN_CORTAR_MM = 25

export type EstadoDelCabo = 'largo' | 'cortado' | 'reparo'

export interface NudoDeLaSutura {
  /**
   * El índice, en la sutura, de la puntada donde está el nudo: la primera del punto simple, o la del extremo de la línea. Es lo
   * que lo identifica: deshacer la última puntada no cambia el de los anteriores.
   */
  clave: number
  /** Con qué hilo está hecho. */
  hilo: HiloDeSutura
  /** El extremo de la línea en que está (las corridas y las intradérmicas tienen uno en cada punta), o el punto simple. */
  donde: 'inicio' | 'final' | 'punto'
}

/**
 * Los nudos que tiene la sutura, en el orden de sus puntadas. Una línea es una racha de puntadas con el mismo hilo y sin
 * `nuevaLinea` entre ellas, como en el dibujo.
 */
export function nudosDeLaSutura(puntos: readonly PuntoDeSutura[], hiloDeLaSutura: HiloDeSutura): NudoDeLaSutura[] {
  const nudos: NudoDeLaSutura[] = []
  let desde = 0
  const clave = (h: HiloDeSutura) => `${h.nombre}|${h.tipo ?? 'hilo'}|${h.color}|${h.grosorMm}|${h.punto ?? ''}`
  const cerrar = (hasta: number) => {
    const largo = hasta - desde
    if (largo <= 0) return
    const hilo = puntos[desde].hilo ?? hiloDeLaSutura
    if (hilo.tipo === 'corchete') return
    if (hilo.punto === 'simple') {
      for (let i = desde; i + 1 < hasta; i += 2) nudos.push({ clave: i, hilo, donde: 'punto' })
      return
    }
    // Corrido, intradérmico o a mano: se anuda en las dos puntas, si la línea tiene al menos dos puntadas.
    if (largo < 2) return
    nudos.push({ clave: desde, hilo, donde: 'inicio' }, { clave: hasta - 1, hilo, donde: 'final' })
  }
  puntos.forEach((p, i) => {
    if (i > desde && (p.nuevaLinea || clave(p.hilo ?? hiloDeLaSutura) !== clave(puntos[desde].hilo ?? hiloDeLaSutura))) {
      cerrar(i)
      desde = i
    }
  })
  cerrar(puntos.length)
  return nudos
}

/** A qué largo se dejan los cabos de este hilo al cortarlos, en mm. */
export function largoAlCortarMm(hilo: Pick<HiloDeSutura, 'nombre' | 'punto' | 'planos'>): number {
  if (hilo.punto === 'intradermico' || /monocryl|poliglecaprona/i.test(hilo.nombre)) return 1
  if (/vicryl|poliglactina|absorbible/i.test(hilo.nombre)) return 3
  return 5
}

/** Lo que mide el cabo en la escena, según cómo esté. */
export function largoDelCaboMm(estado: EstadoDelCabo, hilo: Pick<HiloDeSutura, 'nombre' | 'punto' | 'planos'>): number {
  return estado === 'cortado' ? largoAlCortarMm(hilo) : LARGO_DEL_CABO_SIN_CORTAR_MM
}

/** Qué tijera: la de hilos y la de Mayo cortan hilo; la de Metzenbaum, no. */
export type TijeraDelHilo = 'hilos' | 'mayo' | 'metzenbaum'

export interface ResultadoSobreElCabo {
  estado: EstadoDelCabo
  texto: string
  juicio: 'bien' | 'atencion' | 'info'
}

/** Cortar los cabos de un nudo con una tijera. */
export function cortarLosCabos(estado: EstadoDelCabo, hilo: Pick<HiloDeSutura, 'nombre' | 'punto' | 'planos'>, tijera: TijeraDelHilo): ResultadoSobreElCabo {
  if (tijera === 'metzenbaum') {
    return {
      estado,
      texto:
        'La Metzenbaum no corta hilo: es de disección, y el hilo le mella el filo, que después ya no corta el tejido limpio. Los cabos se cortan con la tijera de hilos o con la de Mayo.',
      juicio: 'atencion',
    }
  }
  if (estado === 'reparo') {
    return { estado, texto: 'Ese hilo está en reparo: quite primero la pinza (un clic con ella sobre el cabo).', juicio: 'atencion' }
  }
  if (estado === 'cortado') return { estado, texto: 'Esos cabos ya están cortados.', juicio: 'info' }
  const mm = largoAlCortarMm(hilo)
  const porque =
    mm >= 5
      ? 'para poder tomarlo al sacar los puntos'
      : mm >= 3
        ? 'que es lo que pide un nudo trenzado para no soltarse'
        : 'a ras, porque queda bajo la piel'
  return { estado: 'cortado', texto: `Cabos cortados a ${mm} mm del nudo, ${porque}.`, juicio: 'bien' }
}

/** Poner o quitar una pinza hemostática de reparo en los cabos de un nudo. */
export function alternarElReparo(estado: EstadoDelCabo, pinza: 'kelly' | 'mosquito'): ResultadoSobreElCabo {
  const nombre = pinza === 'kelly' ? 'el Kelly' : 'el mosquito'
  if (estado === 'cortado') return { estado, texto: 'Los cabos ya están cortados: no queda hilo que tomar.', juicio: 'info' }
  if (estado === 'reparo') return { estado: 'largo', texto: `Reparo retirado: los cabos quedan libres para cortarlos.`, juicio: 'info' }
  return {
    estado: 'reparo',
    texto: `Cabos en reparo con ${nombre}: la pinza sostiene el hilo, a mano para anudarlo o tensarlo después. Se quita con otro clic.`,
    juicio: 'bien',
  }
}

/** Cuántos nudos tienen los cabos largos o en reparo: la sutura no está terminada mientras los haya. */
export function cabosPorCortar(nudos: readonly NudoDeLaSutura[], estados: ReadonlyMap<number, EstadoDelCabo>): number {
  return nudos.filter((n) => (estados.get(n.clave) ?? 'largo') !== 'cortado').length
}

/** El aviso de los cabos sin cortar, o `null`. */
export function avisoDeLosCabos(porCortar: number): string | null {
  if (porCortar === 0) return null
  return porCortar === 1
    ? 'Queda un nudo con los cabos largos: córtelos con la tijera de hilos o con la de Mayo.'
    : `Quedan ${porCortar} nudos con los cabos largos: córtelos con la tijera de hilos o con la de Mayo.`
}
