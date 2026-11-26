/**
 * La camisa de protección con trocar y el motor (P-017 E8).
 *
 * Hasta E8 los dos eran decorativos: se podían coger, y no hacían nada. La broca entraba por la piel cerrada sin que nadie lo
 * dijera, como si las partes blandas no estuvieran, y giraba sola, sin motor y sin mano.
 *
 * **La camisa.** En una perforación percutánea —el bloqueo de un clavo a pulso, la placa puesta por una incisión mínima, un
 * tornillo canulado— la broca pasa por piel, grasa, músculo, tendones, nervios y vasos antes de llegar al hueso. Girando, enrolla
 * lo que toca y lo arranca. La técnica de AO lo evita con una camisa: se hace una incisión punzante, el trocar dentro de la camisa
 * abre paso romo hasta el hueso, se retira el trocar, y la broca pasa por la camisa, que aparta el tejido. La guía roscada de la
 * LCP hace lo mismo («protects the soft tissue», dice su ficha) y se pueden apilar dos para llegar más hondo. En abierto, con la
 * herida separada, no hace falta: entre la broca y el hueso no hay nada.
 *
 * **El motor.** La broca, la aguja de Kirschner y la fresa van montadas en el motor, en su acople rápido AO. A mano, con un mango
 * en T, una broca avanza mucho más despacio y se tuerce más. El avellanador y el machuelo van a mano siempre: tallan, y en hueso
 * cortical se hacen despacio.
 */

/**
 * Cuánto avanza la broca a mano respecto de con el motor. No es una cifra medida: es de la escena, para que perforar a mano se
 * note, y lo bastante lenta para que nadie la elija sin querer.
 */
export const FACTOR_DEL_AVANCE_A_MANO = 0.25

/** Lo que avanza por segundo la broca, montada en el motor o a mano. */
export function avanceDeLaBroca(avanceConMotorMmPorSegundo: number, enElMotor: boolean): number {
  return enElMotor ? avanceConMotorMmPorSegundo : avanceConMotorMmPorSegundo * FACTOR_DEL_AVANCE_A_MANO
}

/**
 * Si al instrumento de perforar se le ofrece el motor: a la broca y a la aguja sí; al avellanador y al machuelo no, que van a mano.
 */
export function vaEnElMotor(perfora: { talla?: string | null } | null | undefined): boolean {
  return !!perfora && !perfora.talla
}

/** Qué protege las partes blandas en esta perforación: la camisa puesta, la guía roscada enroscada, o nada. */
export type Proteccion = 'camisa' | 'guia-roscada' | null

/**
 * El aviso de una broca que entra por la piel cerrada. Solo si la cruza: en abierto no hay nada que enrollar. La aguja de
 * Kirschner no avisa: es lisa y fina, y se pasa por la piel sin camisa. Con la camisa o con la guía roscada, nada.
 */
export function avisoDeLasPartesBlandas(p: { cruzaLaPiel: boolean; proteccion: Proteccion; alambre?: boolean }): string | null {
  if (!p.cruzaLaPiel || p.alambre || p.proteccion) return null
  return 'La broca entró por la piel cerrada, sin camisa: girando, enrolla y arranca lo que hay entre la piel y el hueso (grasa, tendones, nervios, vasos). Se hace una incisión punzante, el trocar dentro de la camisa abre paso hasta el hueso, se retira el trocar y la broca va por la camisa.'
}

/** Lo que se dice al terminar de perforar por la camisa o por la guía roscada con la piel cerrada. */
export function textoDeLaProteccion(proteccion: Proteccion, cruzaLaPiel: boolean): string | null {
  if (!cruzaLaPiel || !proteccion) return null
  return proteccion === 'camisa'
    ? 'Por la camisa: la broca no tocó las partes blandas.'
    : 'La guía roscada apartó las partes blandas: la broca no las tocó.'
}

/**
 * Si la camisa se puede poner donde se apunta y, si no, por qué. `cruzaLaPiel`: entre el hueso y fuera hay piel sin abrir.
 * En abierto no se pone: no hay tejido que apartar, y una camisa puesta ahí solo estorbaría la vista del agujero.
 */
export function avisoAlPonerLaCamisa(p: { sobreElHueso: boolean; cruzaLaPiel: boolean }): string | null {
  if (!p.sobreElHueso) return 'Apunte al hueso: el trocar baja por la camisa hasta apoyarse en la cortical.'
  if (!p.cruzaLaPiel)
    return 'Ahí la herida está abierta: entre la broca y el hueso no hay partes blandas, y la camisa no hace falta. Es para perforar a través de la piel cerrada.'
  return null
}

/** Lo que se dice al poner la camisa. */
export function textoDeLaCamisaPuesta(tejidoMm: number | null): string {
  const cuanto = tejidoMm !== null && Number.isFinite(tejidoMm) ? ` (${Math.round(tejidoMm)} mm de partes blandas)` : ''
  return `Incisión punzante y trocar: la camisa bajó hasta el hueso apartando el tejido${cuanto}. Trocar retirado: ahora la broca, por la camisa.`
}

/**
 * Lo que se dice al terminar una perforación a mano, sin el motor. Lo de torcerse se dice del quirófano y no de la escena: aquí la
 * broca a mano va igual de recta que montada, y la primera versión («y a pulso se tuerce más») lo daba por ocurrido.
 */
export function textoAMano(): string {
  return 'A mano, sin el motor: la broca avanzó a un cuarto de lo que avanza montada. En el quirófano, además, con el mango en T cuesta más mantener la dirección. El motor se monta en la consola («Broca en el motor»).'
}
