/**
 * La placa en gancho de clavícula (P-017 E17): cuánto reduce la acromioclavicular según la profundidad del gancho.
 *
 * **Cómo trabaja.** El cuerpo va atornillado sobre la cara de arriba de la clavícula distal, y el gancho baja por detrás
 * de la articulación y pasa bajo el acromion. Es una palanca: el gancho se apoya contra la cara de abajo del acromion y
 * el cuerpo empuja la clavícula hacia abajo. Con los tornillos apretados, la cara de abajo de la placa queda sobre la
 * clavícula y la de arriba del gancho contra el acromion, así que la clavícula queda exactamente a la profundidad del
 * gancho por encima de la cara de abajo del acromion. Por eso la caja trae tres —12, 15 y 18 mm— y se prueba con los
 * ganchos de prueba antes de elegir (AO Surgery Reference, «ORIF – hook plate»).
 *
 * **Lo que se mide.** Con la clavícula donde la tiene quien opera —reducida y sostenida mientras pone la placa—, la
 * holgura entre la cara de arriba del gancho y la de abajo del acromion: es la profundidad que sobra (positiva, un hueco
 * bajo el acromion) o la que falta (negativa, el gancho se mete en él). De ahí sale la regla:
 * - Un gancho hondo de más deja ese hueco. Al soltar la reducción, la clavícula sube hasta que el gancho toca el acromion
 *   y queda alta lo que medía el hueco: reducción insuficiente.
 * - Uno corto no cabe: para pasarlo bajo el acromion hay que bajar la clavícula lo que falta, por debajo del acromion, y
 *   el gancho queda apretado contra su cara de abajo: sobrerreducción, con más erosión del acromion.
 *
 * **Lo que no se juzga: el pinzamiento.** La primera versión avisaba de que el gancho rozaba el manguito cuando su
 * profundidad pasaba en más de 6 mm el grosor del acromion sobre la punta. Daba por hecho que la cara de arriba de la
 * clavícula queda a ras de la del acromion justo sobre la punta, y no es así: el acromion baja hacia fuera, y en el hombro
 * del atlas la clavícula queda unos 10 mm por encima de él donde apoya el gancho. Allí marcaba como pinzamiento justo el
 * gancho que reduce, y también el corto, al que se le pedía otro más hondo en la misma frase. Con los tornillos
 * apretados, la punta termina siempre contra la cara de abajo del acromion, sea cual sea su profundidad; lo que ocupa del
 * espacio subacromial depende de lo grueso del gancho y de dónde apoya bajo el acromion, y eso no se mide. El
 * pinzamiento y la erosión del acromion siguen siendo lo que se ve al retirar la placa (J Orthop Surg Res 2022,
 * s13018-022-03338-4; PMC7944884; PMC3922330), pero no salen de la profundidad sola.
 *
 * **El margen.** ±2 mm se dan por reducidos: es lo que se ve como una acromioclavicular alineada en la radiografía, y lo
 * que el periostio y la bursa bajo el gancho dejan pasar sin que se note. Más allá, el error ya se mide en la placa
 * de control.
 *
 * La escena mide (`ganchoEnLaEscena.ts`); aquí solo se decide.
 */

/** Las profundidades de gancho que trae la caja, en mm: la de 15 es la de partida. */
export const PROFUNDIDADES_DEL_GANCHO_MM = [12, 15, 18] as const

/** Hasta cuánto de holgura, en un sentido o en el otro, se da por reducida la articulación. */
export const TOLERANCIA_DE_LA_REDUCCION_MM = 2

/** Qué hay sobre la punta del gancho: lo que tiene que haber es el acromion. */
export type BajoQue = 'acromion' | 'clavicula' | 'nada'

export interface MedidaDelGancho {
  /** La profundidad del gancho de esta placa, en mm. */
  profundidadMm: number
  bajo: BajoQue
  /**
   * De la cara de arriba del gancho a la de abajo del acromion, en mm, a lo largo de la normal de la placa: positiva si
   * queda un hueco bajo el acromion, negativa si el gancho se mete en él. Solo con `bajo === 'acromion'`.
   */
  holguraMm?: number
  /** Lo que mide el acromion de grueso sobre la punta, en mm. */
  grosorDelAcromionMm?: number
  /** Si el cuerpo de la placa se apoya en la clavícula. */
  sobreLaClavicula: boolean
}

export type EstadoDelGancho = 'reduce' | 'hondo' | 'corto' | 'fuera' | 'bajoLaClavicula' | 'fueraDeLaClavicula'

export interface JuicioDelGancho {
  estado: EstadoDelGancho
  juicio: 'bien' | 'atencion'
  texto: string
  /** Cuánto quedará la clavícula por encima (+) o por debajo (−) de donde está ahora, en mm. Solo bajo el acromion. */
  residualMm?: number
  /** La profundidad que la dejaría donde está: la de este gancho menos su holgura, en mm. */
  idealMm?: number
  /** La de la caja que más se acerca a la ideal. */
  sugeridaMm?: number
}

const mm = (n: number) => {
  const r = Math.round(Math.abs(n) * 10) / 10
  return String(r).replace('.', ',')
}

/**
 * La de la caja más cercana a `idealMm`. Entre dos a la misma distancia, la más honda: un milímetro y medio de clavícula
 * alta se tolera mejor que un gancho apretado contra el acromion, y la AO empieza por la de 15 y pasa a la de 18 si la
 * clavícula no baja.
 */
export function profundidadSugerida(idealMm: number): number {
  let mejor: number = PROFUNDIDADES_DEL_GANCHO_MM[0]
  for (const d of PROFUNDIDADES_DEL_GANCHO_MM) {
    if (Math.abs(d - idealMm) <= Math.abs(mejor - idealMm) + 1e-9) mejor = d
  }
  return mejor
}

/** Lo que dice la regla de un gancho puesto así. */
export function juicioDelGancho(m: MedidaDelGancho): JuicioDelGancho {
  const d = m.profundidadMm
  if (!m.sobreLaClavicula) {
    return {
      estado: 'fueraDeLaClavicula',
      juicio: 'atencion',
      texto:
        'La placa en gancho va con el cuerpo sobre la cara de arriba de la clavícula distal y el gancho hacia fuera, por detrás de la articulación acromioclavicular: llévela a la clavícula.',
    }
  }
  if (m.bajo === 'nada') {
    return {
      estado: 'fuera',
      juicio: 'atencion',
      texto:
        'La punta del gancho no queda bajo el acromion: no tiene hueso encima, y así no sostiene nada. Córrala hacia fuera o gírela, para que el gancho pase por detrás de la articulación acromioclavicular y entre bajo el acromion.',
    }
  }
  if (m.bajo === 'clavicula') {
    return {
      estado: 'bajoLaClavicula',
      juicio: 'atencion',
      texto:
        'La punta del gancho queda bajo la propia clavícula, no bajo el acromion: la placa está demasiado medial. Córrala hacia fuera hasta que el gancho pase la articulación y entre bajo el acromion.',
    }
  }
  const holgura = m.holguraMm ?? 0
  const ideal = d - holgura
  const sugerida = profundidadSugerida(ideal)
  const acromion =
    m.grosorDelAcromionMm !== undefined ? ` (el acromion mide ${mm(m.grosorDelAcromionMm)} mm de grueso sobre la punta)` : ''
  // Dentro del margen también importa hacia dónde: en el navegador, «a 0,8 mm» se leía como un hueco cuando la punta se metía
  // 0,8 mm en el acromion.
  const cuanto =
    holgura >= 0.5 ? ` (le queda ${mm(holgura)} mm)` : holgura <= -0.5 ? ` (se mete ${mm(holgura)} mm en él)` : ''
  const otra = (texto: string) =>
    sugerida !== d
      ? ` Pruebe el de ${sugerida} mm.`
      : ` ${texto}`
  if (Math.abs(holgura) <= TOLERANCIA_DE_LA_REDUCCION_MM) {
    return {
      estado: 'reduce',
      juicio: 'bien',
      residualMm: holgura,
      idealMm: ideal,
      sugeridaMm: sugerida,
      texto: `Gancho de ${d} mm bajo el acromion${acromion}: su punta llega a la cara de abajo del acromion${cuanto}, y con el cuerpo atornillado a la clavícula, la clavícula se queda donde está, a la altura del acromion. Es la profundidad que pide este hombro.`,
    }
  }
  if (holgura > 0) {
    return {
      estado: 'hondo',
      juicio: 'atencion',
      residualMm: holgura,
      idealMm: ideal,
      sugeridaMm: sugerida,
      texto: `Gancho hondo de más: con el de ${d} mm, la punta queda ${mm(holgura)} mm por debajo del acromion${acromion}. Al soltar la reducción, la clavícula sube hasta que el gancho toca el acromion y queda ${mm(holgura)} mm alta: reducción insuficiente.${otra('Es el menos hondo de la caja: ninguno la deja más baja.')}`,
    }
  }
  return {
    estado: 'corto',
    juicio: 'atencion',
    residualMm: holgura,
    idealMm: ideal,
    sugeridaMm: sugerida,
    texto: `Gancho corto: con el de ${d} mm, la punta se mete ${mm(holgura)} mm en el acromion${acromion}. Para pasarlo debajo hay que bajar la clavícula ${mm(holgura)} mm por debajo del acromion: sobrerreducción, con el gancho apretado contra su cara de abajo.${otra('Es el más hondo de la caja: ninguno cabe sin bajarla de más.')}`,
  }
}
