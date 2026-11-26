import { FRACCION_DEL_CENTRO, formaDelAgujero, type AgujerosDeLaPlaca } from './compresion'

/**
 * Dónde se traba un tornillo bloqueado (P-017 E5, D-441).
 *
 * La cabeza del bloqueado es un cono roscado: se traba enroscándose en la rosca del agujero de la placa, y así la placa y el
 * tornillo quedan en un ángulo fijo, sin apretar la placa contra el hueso. Sin rosca no hay nada en que enroscarse, y la cabeza
 * queda suelta en el agujero. Hasta D-441 nada lo miraba: un bloqueado puesto en una DCP contaba como bloqueado, y con todos
 * los de un fragmento así, en el fémur o el húmero se aceptaban tres tornillos donde la AO pide cuatro
 * (`tornillosPorFragmentoPorOmision`, `simulador.ts`).
 *
 * Lo que dicen las guías de técnica de la LCP de Synthes:
 * - el combinado tiene dos partes: la roscada, para el bloqueado, y la DCU, oval y lisa, para el cortical y el esponjosa;
 * - el bloqueado se traba en la parte roscada, y la guía roscada se enrosca en ella para que la broca y el tornillo la sigan;
 * - en las placas rectas, la parte DCU de cada combinado queda más lejos del medio de la placa que la roscada. Por eso la
 *   orientación cambia en el medio, y la compresión con la técnica de siempre empuja hacia él.
 */

/** Si el agujero tiene rosca: entero (`roscado`), en una de sus dos partes (`combinado`) o nada (`liso`). */
export type RoscaDelAgujero = 'roscado' | 'combinado' | 'liso'

/** En qué parte de un combinado entró la broca: la roscada, que mira al medio de la placa, o la oval de compresión. */
export type ParteDelCombinado = 'roscada' | 'oval'

/**
 * Si la placa es de las bloqueadas: LCP, y no LC-DCP. Es el mismo criterio que `formaDeLosAgujeros` para darle combinados a una
 * placa sin modelo que los declare: una LC-DCP lleva «lcp» dentro de su nombre y no tiene ninguna rosca.
 */
export function esPlacaBloqueada(nombre: string): boolean {
  const texto = nombre.toLowerCase()
  return /\blcp\b|lcp[-_ ]/.test(texto) && !/dcp/.test(texto)
}

/**
 * La rosca de un agujero, sacada de su forma (D-426) y de la placa.
 *
 * La forma no basta: `redondo` es tanto el agujero de bloqueo de la cabeza de una LCP anatómica (roscado) como el de la cabeza
 * de una T, de una L o el de la placa en gancho, que son lisos. Lo que los separa es la placa: en una bloqueada, el redondo es de
 * bloqueo; en las demás, liso. El óvalo nunca tiene rosca, y el combinado la tiene en una de sus dos partes.
 */
export function roscaDelAgujero(placa: AgujerosDeLaPlaca, indice: number): RoscaDelAgujero {
  const forma = formaDelAgujero(placa, indice)
  if (forma === 'combi') return 'combinado'
  if (forma === 'oval') return 'liso'
  return esPlacaBloqueada(placa.nombre) ? 'roscado' : 'liso'
}

/**
 * Hacia qué sentido del eje de la placa queda su medio, visto desde un agujero: 1 o −1, o `null` si el agujero está en el medio
 * (a menos de medio milímetro) y no se sabe hacia dónde mira su combinado. `posicionMm` y `medioMm` van a lo largo del mismo
 * eje, el de la desviación de la broca.
 */
export function ladoDelMedio(posicionMm: number, medioMm: number): 1 | -1 | null {
  const d = medioMm - posicionMm
  if (Math.abs(d) < 0.5) return null
  return d > 0 ? 1 : -1
}

/**
 * La parte del combinado donde entró la broca. La roscada mira al medio de la placa; la oval, al extremo.
 *
 * Si no se puede saber —la broca entró al centro del combinado, o el agujero está en el medio de la placa—, la roscada: es
 * donde la deja la guía roscada, que se enrosca en ella, y lo que pide el plan de la etapa. Corrida hacia el extremo más allá
 * del centro (el mismo quinto del semilargo que `zonaDelOval` cuenta como centro), la oval.
 */
export function parteDelCombinado(desviacionMm: number, haciaElMedio: 1 | -1 | null, semilargoMm: number): ParteDelCombinado {
  if (haciaElMedio === null) return 'roscada'
  if (Math.abs(desviacionMm) <= FRACCION_DEL_CENTRO * semilargoMm) return 'roscada'
  return desviacionMm * haciaElMedio > 0 ? 'roscada' : 'oval'
}

/** Si el bloqueado quedó trabado en la placa, y lo que se dice al asentarlo: dónde se trabó o por qué no. */
export interface TrabaDelBloqueado {
  trabado: boolean
  texto: string
  /**
   * Por qué no se trabó, si había rosca: el agujero se perforó a estos grados del eje de la rosca, más de los que admite
   * (P-017 E7). Sin él, no se trabó porque no había rosca.
   */
  cruzadoGrados?: number
}

/**
 * Cuánto puede apartarse la broca del eje de la rosca sin que la cabeza del bloqueado deje de trabarse, en grados (P-017 E7).
 *
 * Sale del ensayo de Kääb y colaboradores (J Orthop Trauma 2004;18(8):483-487): el bloqueado puesto con 5° de desviación en el
 * combinado de una LCP de 4,5 conservaba una estabilidad alta, y pasados los 5° caía de forma significativa (en el agujero
 * aislado del PC-Fix, de 1480 N a 0° a 780 N a 5° y 550 N a 10°). La guía de técnica de la LCP de Synthes lo dice sin cifra: «la
 * estabilidad angular se reduce si el bloqueado entra oblicuo», y por eso pide enroscar la guía antes de perforar.
 */
export const DESVIACION_QUE_TRABA_GRADOS = 5

/** Los grados con una cifra decimal y coma, como se dicen en la consola. */
export const textoDeGrados = (g: number) => String(Math.round(g * 10) / 10).replace('.', ',')

/**
 * Si un tornillo se traba en el agujero donde entró. `null` si no es un bloqueado de placa: el cortical y el esponjosa no se
 * traban en ninguno, y el perno del clavo se juzga por su puntería (`bloqueoDelClavo.ts`).
 */
export function seTraba(
  tornillo: { bloqueado: boolean; deClavo?: boolean },
  agujero: {
    rosca: RoscaDelAgujero
    parte?: ParteDelCombinado
    /**
     * A cuántos grados del eje de la rosca se perforó (P-017 E7): 0 por la guía roscada. Sin dato —los agujeros de antes de E7, o
     * uno sin rosca—, 0: es lo que se suponía.
     */
    anguloGrados?: number
  },
): TrabaDelBloqueado | null {
  if (!tornillo.bloqueado || tornillo.deClavo) return null
  const enRosca = agujero.rosca === 'roscado' || (agujero.rosca === 'combinado' && (agujero.parte ?? 'roscada') === 'roscada')
  // Con rosca, pero perforado torcido: la cabeza llega a la rosca con el ángulo del túnel, cruza los filetes y no se enrosca.
  const angulo = agujero.anguloGrados ?? 0
  if (enRosca && angulo > DESVIACION_QUE_TRABA_GRADOS) {
    return {
      trabado: false,
      cruzadoGrados: angulo,
      texto: `El bloqueado no se traba: el agujero se perforó a ${textoDeGrados(angulo)}° del eje de la rosca, y pasados ${DESVIACION_QUE_TRABA_GRADOS}° la cabeza cruza la rosca en vez de enroscarse en ella. La placa pierde el ángulo fijo. Va por la guía roscada, enroscada antes de perforar.`,
    }
  }
  if (agujero.rosca === 'roscado') return { trabado: true, texto: 'Trabado en la rosca del agujero: ángulo fijo.' }
  if (agujero.rosca === 'combinado') {
    if ((agujero.parte ?? 'roscada') === 'roscada') return { trabado: true, texto: 'Trabado en la parte roscada del combinado: ángulo fijo.' }
    return {
      trabado: false,
      texto:
        'El bloqueado no se traba: se perforó en la parte oval del combinado, que no tiene rosca, y la cabeza queda suelta. Va en la parte roscada, la que mira al medio de la placa, con la guía roscada.',
    }
  }
  return {
    trabado: false,
    texto:
      'El bloqueado no se traba: esta placa no tiene rosca, y la cabeza queda suelta en el agujero, sin ángulo fijo. En una placa sin rosca va un cortical.',
  }
}

/**
 * Lo que se dice al apretar con un clic un bloqueado que no se trabó. Antes se juzgaba como cualquier otro y decía «apretado con
 * Stardrive T25 y limitador de 4 N·m»: el limitador salta cuando la cabeza se traba en la rosca, y sin rosca no hay en qué.
 */
export function avisoAlApretarSinTrabar(agujero: number, cruzadoGrados?: number): string {
  // El que cruzó la rosca (P-017 E7) tiene rosca, pero torcida respecto de su túnel: apretarlo más rompe los filetes.
  if (cruzadoGrados)
    return `El bloqueado del agujero ${agujero} cruzó la rosca: el túnel va a ${textoDeGrados(cruzadoGrados)}° de su eje, y más vueltas solo dañan los filetes de la placa y de la cabeza. Sáquelo: en otro agujero, la guía roscada antes de la broca; en este, un cortical.`
  return `El bloqueado del agujero ${agujero} no tiene rosca en que trabarse: más vueltas no lo traban, solo lo hunden contra el hueso. Sáquelo y ponga un cortical, o perfore en la rosca.`
}
