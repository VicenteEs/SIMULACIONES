import { calibreDeBrocaParaElTornillo } from './fijacion'
import { DESVIACION_QUE_TRABA_GRADOS, esPlacaBloqueada, textoDeGrados, type ParteDelCombinado, type RoscaDelAgujero } from './roscaDelAgujero'

/**
 * La guía de broca roscada de la LCP (P-017 E7).
 *
 * Hasta E7 era peor que decorativa: su nombre dice «broca», y `comportamientoDelInstrumento` la tomaba por una broca de 2,8 que
 * perforaba. Y la broca en un agujero de placa entraba siempre perpendicular, con guía o sin ella, así que perforar a pulso no
 * costaba nada.
 *
 * Lo que dice la guía de técnica de la LCP de Synthes (pasos 4 y 6 del bloqueado): la guía («LCP drill sleeve», 323.027 la de 2,8 y
 * 323.042 la de 4,3) se enrosca en el agujero de bloqueo hasta que la rosca la toma entera; la broca pasa por ella, y después se
 * retira. Así la broca sigue el eje de la rosca y el bloqueado, que entra por el mismo túnel, se traba bien: «la estabilidad angular
 * se reduce si el bloqueado entra oblicuo». Sin guía, la broca va por donde la lleva la mano, que en el simulador es la mirada, y el
 * bloqueado que entra por un túnel torcido más de `DESVIACION_QUE_TRABA_GRADOS` cruza la rosca (`seTraba`).
 *
 * Cada guía es de su rosca: la de 2,8 entra en la LCP de 3,5 y la de 4,3 en la de 4,5/5,0. La de 2,8 no se enrosca en el agujero de
 * una LCP de 4,5, ni en el de la de 2,4 de radio distal, que lleva la suya de 1,8.
 */

/**
 * Hasta cuánto se tuerce la broca a pulso en un agujero de placa, en grados. No es una cifra de la técnica sino un tope de la
 * escena: la broca dentro del agujero no puede ir más torcida que lo que le deja el borde de la placa, y sin tope una mirada
 * rasante la haría entrar casi paralela a la placa. Con 15°, de frente (menos de 5°) se traba y de lado no.
 */
export const INCLINACION_MAXIMA_SIN_GUIA_GRADOS = 15

/** La broca para la que está hecha la guía roscada, leída de su nombre: «Guía de broca roscada LCP 4,3» es la de 4,3. */
export function calibreDeLaGuiaRoscada(nombre: string): number | null {
  const m = /(\d)[,.](\d)/.exec(nombre)
  return m ? Number(`${m[1]}.${m[2]}`) : null
}

/**
 * El bloqueado de una placa bloqueada, por su nombre: 5,0 en la LCP de 4,5/5,0, 2,4 en la de 2,4 (la recta y la volar), 2,7 en la de
 * 2,7 y 3,5 en las demás (la recta de 3,5 y la anatómica de tibia proximal). `null` si la placa no tiene rosca.
 */
export function bloqueadoDeLaPlaca(nombre: string): number | null {
  if (!esPlacaBloqueada(nombre)) return null
  if (/5[,.]0|4[,.]5/.test(nombre)) return 5
  if (/2[,.]4/.test(nombre)) return 2.4
  if (/2[,.]7/.test(nombre)) return 2.7
  return 3.5
}

/** La guía roscada que entra en la rosca de esa placa: la de la broca de su bloqueado (D-300). `null` si no tiene rosca. */
export function guiaRoscadaDeLaPlaca(nombre: string): number | null {
  const bloqueado = bloqueadoDeLaPlaca(nombre)
  return bloqueado === null ? null : calibreDeBrocaParaElTornillo(bloqueado, { bloqueado: true })
}

const mm = (n: number) => String(n).replace('.', ',')

/** Si la guía roscada se puede enroscar en el agujero, y si no, por qué. */
export function avisoAlPonerLaGuiaRoscada(p: {
  fijada: boolean
  nombreDeLaPlaca: string
  rosca: RoscaDelAgujero
  perforado: boolean
  calibreMm: number | null
  /** El agujero, contado desde 1. */
  agujero: number
}): string | null {
  if (!p.fijada) return 'Fije primero la placa (botón «Fijar la placa»): la guía roscada se enrosca en un agujero de la placa ya fijada.'
  if (p.rosca === 'liso') {
    return esPlacaBloqueada(p.nombreDeLaPlaca)
      ? `El agujero ${p.agujero} no tiene rosca: la guía roscada se enrosca en un agujero de bloqueo o en la parte roscada de un combinado.`
      : 'Esta placa no tiene rosca: la guía roscada es de la LCP. En los óvalos de una DCP va la guía doble.'
  }
  const debida = guiaRoscadaDeLaPlaca(p.nombreDeLaPlaca)
  if (debida !== null && p.calibreMm !== null && Math.abs(debida - p.calibreMm) > 0.05) {
    const bloqueado = bloqueadoDeLaPlaca(p.nombreDeLaPlaca)!
    return `La guía de ${mm(p.calibreMm)} no se enrosca en esta placa: su rosca es la del bloqueado de ${bloqueado.toFixed(1).replace('.', ',')}, que lleva la guía de ${mm(debida)}.`
  }
  if (p.perforado) return `El agujero ${p.agujero} ya está perforado: la guía roscada va antes que la broca.`
  return null
}

/** Lo que se dice al enroscar la guía. */
export function textoDeLaGuiaRoscadaPuesta(agujero: number, parte: ParteDelCombinado | null): string {
  const donde = parte === 'roscada' ? `en la parte roscada del combinado ${agujero}` : `en el agujero ${agujero}`
  return `Guía roscada enroscada ${donde}, hasta que la rosca la toma entera: la broca que pase por ella seguirá el eje de la rosca. Ahora la broca.`
}

/**
 * A cuántos grados del eje del agujero entra la broca a pulso: los que hay entre la mirada y ese eje, con el tope de la escena.
 * `cosenoConElEje` es el producto de la dirección de la mirada (hacia dentro) con la del eje del agujero hacia el hueso.
 */
export function anguloSinGuia(cosenoConElEje: number): number {
  const c = Math.max(-1, Math.min(1, cosenoConElEje))
  // De espaldas a la placa (c ≤ 0) la broca no podría entrar; si llega a pasar, se queda en el tope.
  const angulo = c <= 0 ? 90 : (Math.acos(c) * 180) / Math.PI
  return Math.min(angulo, INCLINACION_MAXIMA_SIN_GUIA_GRADOS)
}

/**
 * Lo que se dice al terminar de perforar un agujero con rosca: por la guía, que siguió el eje; a pulso, el ángulo, y en ámbar si pasa
 * de lo que la rosca admite. A pulso y con otra broca que la del bloqueado (`deBloqueado: false`), nada: es la de un cortical, que no
 * se traba, y el ángulo no le cambia nada.
 */
export function textoDeLaPerforacionEnRosca(p: { anguloGrados: number; conGuia: boolean; deBloqueado: boolean }): { texto: string; atencion: boolean } | null {
  if (p.conGuia) return { texto: 'Por la guía roscada: la broca siguió el eje de la rosca.', atencion: false }
  if (!p.deBloqueado) return null
  const g = textoDeGrados(p.anguloGrados)
  if (p.anguloGrados > DESVIACION_QUE_TRABA_GRADOS) {
    return {
      texto: `Perforado a pulso, sin la guía roscada, a ${g}° del eje de la rosca: más de ${DESVIACION_QUE_TRABA_GRADOS}°. Un bloqueado en este agujero no se trabará. La guía roscada, enroscada antes, lleva la broca por el eje.`,
      atencion: true,
    }
  }
  return {
    texto: `Perforado a pulso, sin la guía roscada, a ${g}° del eje de la rosca: dentro de los ${DESVIACION_QUE_TRABA_GRADOS}° que admite. Con la guía no se depende del pulso.`,
    atencion: false,
  }
}
