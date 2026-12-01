import type { Anotacion } from './registroDeLaConsola'
import { textoAMano, textoDeLaProteccion, type Proteccion } from './camisaYMotor'

/**
 * La línea del registro que deja cada agujero de la broca.
 *
 * Vivía dentro de `alPerforar`, en la consola, y en los dos modos decía lo mismo: la descripción del agujero —calibre,
 * profundidad, si es bicortical, los grados— y detrás su juicio, «no quedó perpendicular» o «se pasó … riesgo para las
 * partes blandas», en verde o en ámbar. En evaluación ese juicio es el veredicto que D-313 sacó del recorrido, dicho en el
 * registro (O-095). Y «perpendicular» es lo que pide un paso que la pida: en un tornillo de tracción en oblicuo, la frase
 * era falsa. Se sacó aquí para poder probar los dos modos sin montar la consola.
 */

/** Lo que la línea necesita de la perforación hecha: el `PerforacionHecha` del lienzo cumple esta forma. */
export interface AgujeroHecho {
  diametroMm: number
  profundidadMm: number
  anguloConElEje: number
  bicortical: boolean
  sePasoMm: number
  aMano?: boolean
  partesBlandas?: { cruzaLaPiel: boolean; proteccion: Proteccion }
  /**
   * Va por la trayectoria de dos clics y no por el agujero de una placa (P-019 E3, D-478). Ahí «perpendicular al eje del
   * hueso» no es lo que se pide: un tornillo de tracción va perpendicular al trazo de la fractura, y en una oblicua queda
   * a 40° o 50° del eje. La línea describe el ángulo, pero no lo juzga.
   */
  libre?: boolean
}

/** Más de esto fuera del eje se dice en práctica: una broca a ojo cae siempre a unos grados de los 90. */
export const GRADOS_FUERA_DE_LA_PERPENDICULAR = 10

/**
 * Lo que asoma la broca por la cortical opuesta a partir de lo cual se dice. Por debajo es lo que tiene que pasar para que
 * el agujero sea bicortical.
 */
export const MM_QUE_SE_PASA_Y_SE_DICE = 3

/**
 * La línea del agujero. `juzga`: en práctica y en el editor, sí; en evaluación, no. Sin juicio, la línea dice lo mismo
 * con medidas —cuánto asoma la broca sigue siendo un dato del agujero— y sale con el tono neutro, ni verde ni ámbar.
 */
export function lineaDeLaPerforacion(hecha: AgujeroHecho, juzga: boolean): Anotacion {
  const mm = (n: number) => n.toFixed(1).replace('.', ',')
  const partes = [
    `Perforación de Ø ${String(hecha.diametroMm).replace('.', ',')} mm y ${mm(hecha.profundidadMm)} mm`,
    hecha.bicortical ? 'bicortical' : 'solo la cortical cercana',
    `${Math.round(hecha.anguloConElEje)}° con el eje del hueso`,
  ]
  // La regla es la del tornillo de una placa: el de una trayectoria libre (el de tracción) no la juzga, aunque se juzgue lo demás.
  const torcida = juzga && !hecha.libre && Math.abs(90 - hecha.anguloConElEje) > GRADOS_FUERA_DE_LA_PERPENDICULAR
  const larga = hecha.sePasoMm > MM_QUE_SE_PASA_Y_SE_DICE
  const sePaso = !larga
    ? ''
    : juzga
      ? ` Se pasó ${mm(hecha.sePasoMm)} mm de la cortical opuesta: riesgo para las partes blandas.`
      : ` Asoma ${mm(hecha.sePasoMm)} mm por la cortical opuesta.`
  // Cómo se perforó (P-017 E8): por la camisa o la guía roscada a través de la piel, y a mano. Las dos frases describen, y
  // salen en los dos modos. El aviso de la que entró por la piel sin protección ya salió al entrar.
  const protegida = hecha.partesBlandas ? textoDeLaProteccion(hecha.partesBlandas.proteccion, hecha.partesBlandas.cruzaLaPiel) : null
  const texto = `${partes.join(', ')}.${sePaso}${torcida ? ' No quedó perpendicular al eje del hueso.' : ''}${
    protegida ? ` ${protegida}` : ''
  }${hecha.aMano ? ` ${textoAMano()}` : ''}`
  return { texto, clase: !juzga ? 'neutro' : larga || torcida ? 'atencion' : 'bien' }
}
