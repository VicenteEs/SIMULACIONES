/**
 * El sangrado de las partes blandas (P-017 E15).
 *
 * Hasta E15 la incisión no sangraba: el electrobisturí en coagulación no tenía qué coagular, y las pinzas hemostáticas no
 * estaban en el catálogo. Lo que se aprende al abrir la piel es justo esto: cada punto que sangra se detiene antes de seguir, y
 * cada uno con lo suyo.
 *
 * **De dónde sangra.** Al cortar la piel y el celular subcutáneo se abren los vasos del plexo subdérmico, en el borde de la
 * piel, y los de la grasa. En una incisión larga de la pierna suele haber además una perforante, que sube de la fascia a la
 * piel. El simulador los pone en las paredes de la herida de la piel en cuanto se corta: la malla de la piel lleva la dermis y
 * la grasa, y su pared es la del celular subcutáneo.
 *
 * **Cómo se detiene cada uno**, según las técnicas de electrocirugía y de hemostasia de las fuentes de D-451:
 * - El del **borde** (dérmico) se coagula tomándolo con la pinza sin dientes y tocando la pinza con el electrobisturí, breve.
 *   Tocado de frente coagula, pero quema la dermis desde abajo: el borde cicatriza peor. La pinza hemostática no se pone
 *   ahí, porque aplasta el borde de la piel.
 * - El **vaso de la grasa** coagulado de frente se carboniza por fuera y sigue sangrando. Se pinza con el mosquito, que lo
 *   toma con su punta fina y casi nada alrededor, y se coagula la pinza. El Kelly también lo cierra, pero toma mucho más
 *   tejido, y se quema todo lo que tomó.
 * - La **perforante** necesita el Kelly: el mosquito es fino para ella y se suelta.
 * - En **corte** (amarillo) el electrobisturí casi no coagula, en ningún caso.
 *
 * Cada pinza hace así algo que las otras no hacen: la sin dientes, el borde sin quemarlo; el mosquito, el vaso fino sin tomar
 * de más; el Kelly, la perforante. La de dientes desgarra el vaso y no sirve para esto.
 *
 * Está aparte y sin `three` porque es lo que se puede equivocar sin que se note en la escena: qué punto para con qué, y qué
 * se le dice a quien opera.
 */

export type TipoDeSangrado = 'dermico' | 'vaso' | 'perforante'

/**
 * - `sangra`: no se ha hecho nada, o lo hecho no lo detuvo.
 * - `tomado`: la pinza sin dientes lo sostiene, a la espera del electrobisturí.
 * - `pinzado`: una pinza hemostática lo cierra; deja de sangrar mientras está puesta, pero hay que coagularlo o ligarlo.
 * - `coagulado`: ya no sangra.
 */
export type EstadoDelSangrado = 'sangra' | 'tomado' | 'pinzado' | 'coagulado'

export type PinzaHemostatica = 'mosquito' | 'kelly'

export interface PuntoQueSangra {
  id: number
  /** La incisión de la piel en cuya pared está. */
  incision: number
  /** Dónde cae a lo largo de la incisión, de 0 (su inicio) a 1 (su final). */
  t: number
  /** En qué labio. */
  lado: 1 | -1
  tipo: TipoDeSangrado
  estado: EstadoDelSangrado
  /** Qué lo sostiene, si `tomado` o `pinzado`. */
  pinza?: PinzaHemostatica | 'sin-dientes'
  /** Se coaguló de frente en el borde: quedó quemada la dermis. */
  quemoElBorde?: boolean
}

/**
 * Si la piel recién cortada sangra en el simulador (D-453). Apagado el 2026-11-26 a pedido del dueño: no le gustó cómo se ve la
 * sangre —las gotas y la mancha de D-451— y la quiere fuera hasta rehacerla. Lo demás queda como estaba y probado (las reglas de
 * este archivo, `partesBlandasEnLaEscena.ts`, la pinza en el punto que sangra): volver a `true` lo trae de vuelta entero. Con
 * esto en `false` ningún corte crea puntos que sangran, así que tampoco hay nada que pinzar ni aviso al cerrar encima.
 */
export const LA_PIEL_SANGRA = false

/** Cada cuántos milímetros de incisión sangra un punto, con el bisturí. Es de la escena: que haya unos pocos que atender. */
export const MM_POR_PUNTO_QUE_SANGRA = 14

/** Desde qué largo de incisión aparece una perforante. */
export const LARGO_CON_PERFORANTE_MM = 60

/**
 * Un número entre 0 y 1 que sale siempre igual de la incisión y del orden del punto. Con él, la misma incisión sangra en los
 * mismos sitios al repetir el paso, y las pruebas no dependen del azar.
 */
function dado(incision: number, k: number, sal: number): number {
  let h = (Math.imul(incision + 1, 2654435761) ^ Math.imul(k + 7, 2246822519) ^ Math.imul(sal + 3, 3266489917)) >>> 0
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/**
 * Los puntos que sangran en una incisión de la piel recién hecha.
 *
 * Uno cada `MM_POR_PUNTO_QUE_SANGRA` y al menos dos, repartidos a lo largo y alternando labios. Con el electrobisturí en corte
 * la mitad: la corriente de corte coagula algo al pasar, y una incisión hecha con él sangra menos. Desde
 * `LARGO_CON_PERFORANTE_MM` uno de ellos, hacia el medio, es una perforante. De los otros, más o menos dos de cada cinco son del
 * borde y el resto vasos de la grasa.
 *
 * `primerId` numera los puntos: el lienzo lleva la cuenta para que no se repitan entre incisiones.
 */
export function puntosDeLaIncision(incision: number, largoMm: number, conElectrobisturi: boolean, primerId = 1): PuntoQueSangra[] {
  if (!(largoMm > 0)) return []
  const porLargo = Math.max(2, Math.round(largoMm / MM_POR_PUNTO_QUE_SANGRA))
  const n = conElectrobisturi ? Math.max(1, Math.ceil(porLargo / 2)) : porLargo
  const conPerforante = largoMm >= LARGO_CON_PERFORANTE_MM
  // La perforante, en el punto más cercano al medio: es donde la fascia suele darla en la cara de la pierna.
  const kPerforante = conPerforante ? Math.floor((n - 1) / 2) : -1
  const puntos: PuntoQueSangra[] = []
  for (let k = 0; k < n; k++) {
    // Repartidos sin tocar las puntas, donde la incisión apenas tiene pared, y con un poco de juego para que no queden en fila.
    const t = Math.min(0.92, Math.max(0.08, (k + 0.5) / n + (dado(incision, k, 1) - 0.5) * (0.6 / n)))
    const lado: 1 | -1 = (k + (dado(incision, 0, 2) < 0.5 ? 0 : 1)) % 2 === 0 ? 1 : -1
    const tipo: TipoDeSangrado = k === kPerforante ? 'perforante' : dado(incision, k, 3) < 0.4 ? 'dermico' : 'vaso'
    puntos.push({ id: primerId + k, incision, t: Math.round(t * 1000) / 1000, lado, tipo, estado: 'sangra' })
  }
  return puntos
}

/** Lo que se le hace a un punto que sangra. */
export type AccionSobreElPunto =
  | { tipo: 'electrobisturi'; modo: 'corte' | 'coag' }
  | { tipo: 'hemostatica'; pinza: PinzaHemostatica }
  | { tipo: 'pinza-de-diseccion'; conDientes: boolean }

export interface ResultadoSobreElPunto {
  punto: PuntoQueSangra
  texto: string
  juicio: 'bien' | 'atencion' | 'info'
}

const NOMBRE_DE_LA_PINZA: Record<PinzaHemostatica | 'sin-dientes', string> = {
  mosquito: 'el mosquito',
  kelly: 'el Kelly',
  'sin-dientes': 'la pinza sin dientes',
}

/** Qué pasa con el punto. Devuelve el punto como queda (otro objeto si cambió) y lo que se le dice a quien opera. */
export function actuarSobreElPunto(p: PuntoQueSangra, accion: AccionSobreElPunto): ResultadoSobreElPunto {
  const igual = (texto: string, juicio: ResultadoSobreElPunto['juicio'] = 'atencion') => ({ punto: p, texto, juicio })
  if (p.estado === 'coagulado') return igual('Ese punto ya está coagulado.', 'info')

  if (accion.tipo === 'electrobisturi') {
    if (accion.modo === 'corte') {
      return igual('En corte (amarillo) el electrobisturí casi no coagula: el punto sigue sangrando. Pase a coagulación (azul).')
    }
    if (p.estado === 'tomado' || p.estado === 'pinzado') {
      const pinza = NOMBRE_DE_LA_PINZA[p.pinza ?? 'sin-dientes']
      return {
        punto: { ...p, estado: 'coagulado', pinza: undefined },
        texto:
          p.estado === 'tomado'
            ? `Coagulado por la pinza: la corriente pasó por ella al vaso, sin tocar el borde de la piel. Se suelta ${pinza}.`
            : `Coagulado por la pinza: la corriente pasó por ${pinza} al vaso cerrado. Se retira ${pinza} y el vaso queda sellado.`,
        juicio: 'bien',
      }
    }
    if (p.tipo === 'dermico') {
      return {
        punto: { ...p, estado: 'coagulado', quemoElBorde: true },
        texto:
          'Coaguló, pero tocando el borde de la piel: la dermis se quema desde abajo, y ese borde cicatriza peor. En el borde se toma el punto con la pinza sin dientes y se toca la pinza, breve.',
        juicio: 'atencion',
      }
    }
    return igual(
      p.tipo === 'vaso'
        ? 'Es un vaso de la grasa: coagulado de frente, se carboniza por fuera y sigue sangrando. Píncelo con el mosquito y coagule la pinza.'
        : 'Es una perforante: de frente no se cierra. Píncela con el Kelly y coagule la pinza.',
    )
  }

  if (accion.tipo === 'pinza-de-diseccion') {
    if (accion.conDientes) {
      return igual('Los dientes desgarran el vaso, y sangra más: un punto que sangra se toma con la pinza sin dientes.')
    }
    if (p.estado !== 'sangra') return igual(`Ya lo sostiene ${NOMBRE_DE_LA_PINZA[p.pinza ?? 'sin-dientes']}.`, 'info')
    if (p.tipo === 'perforante') {
      return igual('Una perforante no se sostiene con una pinza de disección: se escapa entre las puntas. Píncela con el Kelly.')
    }
    return {
      punto: { ...p, estado: 'tomado', pinza: 'sin-dientes' },
      texto: 'Punto tomado con la pinza sin dientes. Ahora, toque la pinza con el electrobisturí en coagulación (azul).',
      juicio: 'bien',
    }
  }

  // Una pinza hemostática.
  const nombre = NOMBRE_DE_LA_PINZA[accion.pinza]
  if (p.estado === 'pinzado' || p.estado === 'tomado') return igual(`Ya lo sostiene ${NOMBRE_DE_LA_PINZA[p.pinza ?? 'sin-dientes']}.`, 'info')
  if (p.tipo === 'dermico') {
    return igual(
      `En el borde de la piel no se pinza: ${nombre} aplasta la dermis. Tome el punto con la pinza sin dientes y toque la pinza con el electrobisturí.`,
    )
  }
  if (accion.pinza === 'mosquito') {
    if (p.tipo === 'perforante') {
      return igual('El mosquito es fino para una perforante: se suelta. Para un vaso de este calibre, el Kelly.')
    }
    return {
      punto: { ...p, estado: 'pinzado', pinza: 'mosquito' },
      texto: 'Pinzado con el mosquito: su punta fina toma el vaso y casi nada alrededor. Ahora, toque la pinza con el electrobisturí en coagulación.',
      juicio: 'bien',
    }
  }
  return {
    punto: { ...p, estado: 'pinzado', pinza: 'kelly' },
    texto:
      p.tipo === 'perforante'
        ? 'Perforante pinzada con el Kelly. Ahora, toque la pinza con el electrobisturí en coagulación.'
        : 'Pinzado, pero el Kelly toma mucho tejido para un vaso de la grasa, y al coagular se quema todo lo que tomó. Para un vaso así, el mosquito.',
    juicio: p.tipo === 'perforante' ? 'bien' : 'atencion',
  }
}

/** Cuántos hay de cada cosa. Un punto pinzado no sangra mientras la pinza esté puesta, pero no se puede cerrar encima. */
export function resumenDelSangrado(puntos: readonly PuntoQueSangra[]): {
  sangran: number
  sostenidos: number
  coagulados: number
  bordesQuemados: number
} {
  return {
    sangran: puntos.filter((p) => p.estado === 'sangra').length,
    sostenidos: puntos.filter((p) => p.estado === 'tomado' || p.estado === 'pinzado').length,
    coagulados: puntos.filter((p) => p.estado === 'coagulado').length,
    bordesQuemados: puntos.filter((p) => p.quemoElBorde).length,
  }
}

const enPlural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

/** Lo que se dice cuando la incisión empieza a sangrar: cuántos, de qué clase, y con qué se para cada uno. */
export function textoAlSangrar(puntos: readonly PuntoQueSangra[]): string | null {
  if (puntos.length === 0) return null
  const de = (tipo: TipoDeSangrado) => puntos.filter((p) => p.tipo === tipo).length
  const partes = [
    de('dermico') > 0 ? enPlural(de('dermico'), 'del borde', 'del borde') : null,
    de('vaso') > 0 ? enPlural(de('vaso'), 'vaso de la grasa', 'vasos de la grasa') : null,
    de('perforante') > 0 ? 'una perforante' : null,
  ].filter((x): x is string => !!x)
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}` : partes[0]
  return `La incisión sangra en ${enPlural(puntos.length, 'punto', 'puntos')}: ${lista}. Los del borde, con la pinza sin dientes y el electrobisturí en coagulación sobre ella; los vasos de la grasa, pinzados con el mosquito, y la perforante con el Kelly, y después se coagula la pinza.`
}

/**
 * El aviso al cerrar la piel o la fascia sobre lo que todavía sangra: cerrado encima, la sangre se junta debajo y hace un
 * hematoma, que se infecta y abre la herida. Un punto pinzado tampoco se cierra encima: la pinza tiene que salir. `null` si no
 * queda nada.
 */
export function avisoAlCerrarSobreElSangrado(puntos: readonly PuntoQueSangra[]): string | null {
  const r = resumenDelSangrado(puntos)
  if (r.sangran === 0 && r.sostenidos === 0) return null
  const que = [
    r.sangran > 0 ? `${enPlural(r.sangran, 'punto que sangra', 'puntos que sangran')}` : null,
    r.sostenidos > 0 ? `${enPlural(r.sostenidos, 'pinza puesta', 'pinzas puestas')} sin coagular` : null,
  ]
    .filter(Boolean)
    .join(' y ')
  return `Queda${r.sangran + r.sostenidos === 1 ? '' : 'n'} ${que} bajo lo que se está cerrando: la sangre se junta debajo y hace un hematoma. Se coagula todo antes de cerrar.`
}
