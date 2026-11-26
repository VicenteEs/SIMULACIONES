/**
 * El portaagujas en la sutura (P-017 E15).
 *
 * Hasta E15 el portaagujas estaba en el catálogo y no hacía nada: se cosía con el hilo en la mano, como si la aguja se pudiera
 * empujar con los dedos. En el pabellón la aguja curva va siempre montada en el portaagujas. Se toma entre un tercio y la mitad
 * de su largo desde el engaste (el manual de cierre de heridas de Ethicon y la guía de agujas de AORN dicen un tercio): ahí
 * aguanta sin doblarse. Tomada por el engaste, la aguja se dobla o se suelta; por la punta, se despunta.
 *
 * Desde E15 coser pide el portaagujas, a mano o con el cierre de un clic. La consola lo ofrece: viaja con la sutura como los
 * tornillos con su placa (`COMPANEROS_DE_LA_SUTURA`), y la escena dibuja la aguja montada en sus mandíbulas.
 */

/** Dónde se toma la aguja, como fracción de su largo desde el engaste: a un tercio, o sea a dos tercios de su punta. */
export const TOMA_DESDE_EL_ENGASTE = 1 / 3

/**
 * El ángulo, a lo largo de la aguja curva, del punto donde la toman las mandíbulas. La aguja es un arco de `arcoGrados`
 * (135° la de 3/8 de círculo) que empieza en la punta (0) y acaba en el engaste. Se cuenta desde la punta, que es como la
 * dibuja el modelo de la sutura.
 */
export function anguloDeLaToma(arcoGrados: number): number {
  return arcoGrados * (1 - TOMA_DESDE_EL_ENGASTE)
}

/** Lo que se dice al querer coser sin el portaagujas en la mesa. */
export function avisoSinPortaagujas(): string {
  return 'La aguja no se empuja con los dedos: va montada en el portaagujas, tomada a un tercio de su largo desde el engaste. Pida el portaagujas («Pedir instrumento») y vuelva a coser.'
}

/** Lo que se dice al empezar a coser con el portaagujas. */
export function textoDeLaAgujaMontada(nombreDelHilo: string): string {
  return `${nombreDelHilo}: la aguja va montada en el portaagujas, a un tercio de su engaste. Así no se dobla ni se despunta.`
}
