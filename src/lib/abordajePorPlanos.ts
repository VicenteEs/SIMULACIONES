/**
 * Qué hace un clic del separador en un abordaje por planos (P-004 E5).
 *
 * Antes el residente tenía que decir en un selector si apoyaba el separador en «Piel» o en «Músculo», y un clic en el
 * plano equivocado no encontraba herida: el Farabeuf «no quedaba puesto» (pedido 8 de Cristóbal). Ahora el plano sale
 * de lo que se pincha: lo que se ve bajo el cursor y la herida más cercana. Con el plano forzado (el selector del
 * panel, que sigue existiendo para quien lo quiera) el clic se comporta como antes.
 *
 * Es una decisión pura, sin three.js, para poder probarla con todas las combinaciones. El lienzo mide —qué hay bajo el
 * cursor y a cuántos milímetros está el borde de cada herida— y esta función dice qué hacer con eso.
 */

import type { PlanoBlando } from './planosBlandos'

/** Los planos donde puede haber herida: la piel, la fascia (si el caso la trae) y el músculo (P-006, E10). */
export type PlanoDeHerida = PlanoBlando

/** Una herida abierta en un plano, y a qué distancia de su borde más cercano cayó el clic (`null`: no hay herida ahí). */
export interface CandidatoDeHerida {
  plano: PlanoDeHerida
  cercaMm: number | null
}

export type DecisionDelClic =
  /** Apoyar el separador en el borde de la herida de ese plano. */
  | { accion: 'colocar'; plano: PlanoDeHerida }
  /** Retraer el músculo que se pinchó, sin herida de por medio. */
  | { accion: 'separar-musculo' }
  /** No hay nada que hacer con este clic; `motivo` decide qué se le dice a quien lo hizo. */
  | { accion: 'nada'; motivo: 'sin-herida' | 'lejos' }

/**
 * Hasta dónde un clic cuenta como «en el labio de la herida». Más lejos que esto, sobre un músculo, el clic es para el
 * músculo y no para la herida: una incisión abierta deja a la vista el músculo de debajo, y pincharlo en la ventana
 * tiene que retraerlo en vez de ir a buscar el borde de la piel.
 */
export const LIMITE_DEL_LABIO_MM = 8

/** Hasta dónde se acepta un clic como «junto a la herida» para apoyar el separador (lo de siempre). */
export const LIMITE_PARA_COLOCAR_MM = 30

/**
 * Hasta qué hondura baja un separador que cambia de plano, buscando la superficie del plano nuevo por la normal; y, por
 * lo mismo, hasta qué hondura bajo una herida un separador de un plano más hondo sigue abriéndola (P-015). Las dos
 * cosas tienen que medir lo mismo: un separador que se pudo bajar y luego no abre la piel por la que pasó la hoja se
 * vería atravesándola.
 */
export const HONDURA_PARA_CAMBIAR_DE_PLANO_MM = 80

/**
 * Lo que hay bajo la ventana que sostiene un separador, mirado desde su herida hacia dentro: un músculo o un tendón, el
 * hueso (sin nada blando delante), la fascia sin abrir (una hoja de la piel en un caso sin herida en ella), o nada al
 * alcance de la hoja.
 */
export type LoQueHayBajoLaHoja = 'musculo' | 'hueso' | 'fascia-cerrada' | 'nada'

export type BajadaAlMusculo =
  /** Hay herida del músculo bajo la hoja: se apoya en su labio, lo de siempre. */
  | { accion: 'a-su-herida' }
  /** No la hay, pero sí un músculo o un tendón entero: la hoja baja, lo engancha por el borde y lo aparta hacia su lado. */
  | { accion: 'apartar-entero' }
  /** El separador se queda donde está; `aviso` dice por qué y qué hacer. */
  | { accion: 'quedarse'; aviso: string }

export interface EntradaDeLaBajada {
  /** Hay una herida del músculo junto a la hoja (la que tenía guardada, o una a menos de 40 mm de donde baja). */
  heridaBajoLaHoja: boolean
  /** Hay alguna herida del músculo en el campo, aunque no bajo esta hoja. */
  hayHeridasEnElMusculo: boolean
  /** Solo una hoja de mano tira de un lado; un autoestático abre los dos y necesita una herida que abrir. */
  deMano: boolean
  debajo: LoQueHayBajoLaHoja
  /** Otro separador ya aparta esa misma estructura hacia su lado: un tendón entero no se aparta hacia los dos. */
  loApartaOtro: boolean
  /** Cómo se llama lo de debajo, para decirlo («Recto femoral izquierdo»). */
  nombre?: string
  /**
   * Apartado de prueba con la hoja abierta del todo, lo de debajo sigue tapando la línea de la herida: es una banda más ancha
   * de lo que la hoja corre, como la cintilla iliotibial sobre el trocánter. Se sabe después de probarlo, así que quien llama
   * pregunta dos veces: la primera sin esto, y la segunda con lo que vio.
   */
  demasiadoAncho?: boolean
}

/**
 * Qué hace «Al músculo» con un separador que sostiene la fascia (D-466).
 *
 * Bajar un separador al músculo exigía una herida en el músculo, y en un abordaje por planos eso es lo de menos: abierto el
 * peritenon, el tendón rotuliano no se corta, se aparta. Cristóbal (2026-11-28), en el caso del clavo: «hice incisión a
 * peritenon y logré separar. Cuando quise pasar los farabeuf para separar el tendón, no se profundizaron más allá de la
 * fascia». El separador decía «Todavía no hay herida en el músculo» y se quedaba arriba: la única salida era dividir el
 * tendón, que es la otra técnica y no la que él hacía.
 *
 * Ahora, sin herida del músculo bajo la hoja, una de mano baja por la ventana y aparta entero lo que encuentra, sea un tendón
 * o un vientre muscular, que es lo que se hace con un Farabeuf. La herida sigue mandando donde la hay: quien dividió el
 * tendón a lo largo lo abre como siempre, por sus dos labios.
 */
export function bajarAlMusculo(e: EntradaDeLaBajada): BajadaAlMusculo {
  if (e.heridaBajoLaHoja) return { accion: 'a-su-herida' }
  const deSiempre = e.hayHeridasEnElMusculo
    ? 'Ahí no hay herida en el músculo: el separador se queda donde está.'
    : 'Todavía no hay herida en el músculo: ábrala con el bisturí profundo o con la disección roma.'
  // Un autoestático abre los dos labios a la vez: sin herida no tiene qué abrir, y tirar de un tendón entero hacia los dos
  // lados no se puede.
  if (!e.deMano || e.debajo === 'nada') return { accion: 'quedarse', aviso: deSiempre }
  // Lo que se aparta tiene que estar a la vista: por una fascia sin abrir la hoja no llega al tendón de debajo.
  if (e.debajo === 'fascia-cerrada') {
    return { accion: 'quedarse', aviso: 'Bajo la hoja la fascia sigue cerrada: ábrala con el bisturí profundo antes de apartar lo de debajo.' }
  }
  if (e.debajo === 'hueso') {
    return { accion: 'quedarse', aviso: 'Bajo la hoja está el hueso: ahí no hay músculo ni tendón que apartar. El separador se queda donde está.' }
  }
  if (e.loApartaOtro) {
    // El nombre va entre comillas y la frase sin género: es la etiqueta del modelo, y en la cadera es «Cintilla iliotibial
    // derecha». Con «ya lo aparta… divídalo» la frase salía en masculino para una cintilla.
    const que = e.nombre ? `«${e.nombre}»` : 'eso'
    return {
      accion: 'quedarse',
      aviso: `El otro separador ya aparta ${que} hacia su lado: este sigue sosteniendo el borde. Para abrir por el medio, corte a lo largo con el bisturí profundo.`,
    }
  }
  // Un tendón de 30 mm se corre de una pieza, una cintilla de 5 cm no: apartada, la herida seguiría mostrando cintilla, y la
  // hoja diría que la aparta sin que se viera nada nuevo. Probado en la cadera del PFNA (2026-11-28): la hoja del lado al que la
  // cintilla se extiende 19 mm la despejaba; la de enfrente, a 29 mm, no.
  if (e.demasiadoAncho) {
    const que = e.nombre ? `«${e.nombre}»` : 'lo de debajo'
    return {
      accion: 'quedarse',
      aviso: `Ni con la hoja abierta del todo se despeja la herida: ${que} sigue debajo, de lado a lado. Para pasar, corte a lo largo con el bisturí profundo.`,
    }
  }
  return { accion: 'apartar-entero' }
}

export interface EntradaDelClic {
  /** El papel de la pieza que se ve primero bajo el cursor (`piel`, `musculo`, `hueso`…), o `null` si no hay ninguna. */
  rolDelGolpe: string | null
  /** Las heridas que hay, una por plano. */
  candidatos: readonly CandidatoDeHerida[]
  /** El plano que el usuario fijó en el panel, o `auto`/`undefined` para que lo decida el clic. */
  planoForzado?: PlanoDeHerida | 'auto'
  /** ¿El separador en la mano puede retraer un músculo? (todos los de mano; el Hohmann se apoya en el hueso). */
  puedeSepararMusculos: boolean
  /**
   * Cuántos milímetros cuenta como «el labio» en la vista de ahora. Con la pierna entera en pantalla un píxel son varios
   * milímetros y 8 mm serían cuatro píxeles: el lienzo lo sube a lo que mide un puñado de píxeles. Nunca baja de
   * `LIMITE_DEL_LABIO_MM`.
   */
  limiteDelLabioMm?: number
}

/**
 * Los planos en el orden en que se prueban: primero lo que se ve bajo el cursor y, después, lo más profundo.
 *
 * `conFascia` solo es verdad en un caso que trae fascia (hay una herida candidata en ella): sin eso el orden es el de
 * siempre, de dos planos, y lo que ya estaba probado no cambia.
 */
export function ordenDeLosPlanos(rolDelGolpe: string | null, conFascia = false): PlanoDeHerida[] {
  if (!conFascia) {
    const profundoPrimero: PlanoDeHerida[] = ['musculo', 'piel']
    if (rolDelGolpe === 'piel') return ['piel', 'musculo']
    return profundoPrimero
  }
  if (rolDelGolpe === 'piel') return ['piel', 'fascia', 'musculo']
  if (rolDelGolpe === 'fascia') return ['fascia', 'musculo', 'piel']
  return ['musculo', 'fascia', 'piel']
}

export function decidirElClicDelSeparador(entrada: EntradaDelClic): DecisionDelClic {
  const { rolDelGolpe, candidatos, planoForzado, puedeSepararMusculos } = entrada
  const limiteDelLabio = Math.max(LIMITE_DEL_LABIO_MM, entrada.limiteDelLabioMm ?? 0)
  const conHerida = candidatos.filter((c) => c.cercaMm !== null)

  // Plano forzado: lo de antes, un solo plano y un solo criterio.
  if (planoForzado === 'piel' || planoForzado === 'fascia' || planoForzado === 'musculo') {
    const c = candidatos.find((x) => x.plano === planoForzado)
    if (!c || c.cercaMm === null) return { accion: 'nada', motivo: 'sin-herida' }
    return c.cercaMm <= LIMITE_PARA_COLOCAR_MM ? { accion: 'colocar', plano: planoForzado } : { accion: 'nada', motivo: 'lejos' }
  }

  const orden = ordenDeLosPlanos(rolDelGolpe, candidatos.some((c) => c.plano === 'fascia'))
  const mejorEn = (limite: number): PlanoDeHerida | null => {
    for (const plano of orden) {
      const c = conHerida.find((x) => x.plano === plano)
      if (c && (c.cercaMm as number) <= limite) return plano
    }
    return null
  }

  // 1. Un clic sobre el labio de una herida es para la herida, en el plano que se ve.
  const enElLabio = mejorEn(limiteDelLabio)
  if (enElLabio) return { accion: 'colocar', plano: enElLabio }

  // 2. Lejos del labio y sobre un músculo: el músculo se retrae de una vez, sin pasar por la ficha.
  if (rolDelGolpe === 'musculo' && puedeSepararMusculos) return { accion: 'separar-musculo' }

  // 3. Junto a una herida, aunque no sobre su labio.
  const cerca = mejorEn(Math.max(LIMITE_PARA_COLOCAR_MM, limiteDelLabio))
  if (cerca) return { accion: 'colocar', plano: cerca }

  if (conHerida.length === 0) return { accion: 'nada', motivo: 'sin-herida' }
  return { accion: 'nada', motivo: 'lejos' }
}

/** La frase para cuando el clic no hizo nada: dice qué falta y no solo «no se pudo». */
export function avisoDelClicSinEfecto(motivo: 'sin-herida' | 'lejos', hayHeridas: boolean, puedeSepararMusculos: boolean): string {
  if (motivo === 'sin-herida' && !hayHeridas) {
    return puedeSepararMusculos
      ? 'No hay herida que separar: corte primero con un bisturí, o haga clic en un músculo para retraerlo.'
      : 'No hay herida que separar: corte primero con un bisturí, en modo Trazar.'
  }
  if (motivo === 'sin-herida') return 'No hay herida en ese plano: elija «Automático» para que el clic busque la herida donde esté.'
  return 'Acerque el separador al borde de la herida y haga clic para colocarlo.'
}

/**
 * Cambia el sentido en que se retrae un músculo (pedido 10: «que se desplace hacia delante o hacia atrás»). El apoyo
 * se queda donde se pinchó y la dirección se invierte; la cuenta de `retraccion.ts` parte siempre de las posiciones
 * originales, así que alternar no acumula nada.
 */
export function invertirLaDireccion(direccion: readonly [number, number, number]): [number, number, number] {
  return [-direccion[0], -direccion[1], -direccion[2]]
}

/**
 * Corre el apoyo de una retracción a lo largo de un eje (el del hueso) para desplazar la zona que se retrae por el
 * músculo sin volver a pinchar. `eje` es unitario; `delta` está en las unidades del espacio del apoyo.
 */
export function correrElApoyo(
  apoyo: readonly [number, number, number],
  eje: readonly [number, number, number],
  delta: number,
): [number, number, number] {
  return [apoyo[0] + eje[0] * delta, apoyo[1] + eje[1] * delta, apoyo[2] + eje[2] * delta]
}
