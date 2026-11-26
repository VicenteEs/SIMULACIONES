import { COMPRESION_MAXIMA_POR_TORNILLO_MM, type FormaDelAgujero, type ResultadoDeCompresion } from './compresion'

/**
 * La guía de broca doble de las placas de compresión dinámica (P-017 E6, D-442).
 *
 * Hasta D-442 era decorativa: el punto de la broca en un óvalo se elegía a mano en el panel de compresión, al décimo de milímetro, y
 * la guía de la bandeja no hacía nada. En pabellón el punto lo pone la guía, que tiene dos extremos:
 * - el **neutro**, verde: se apoya contra el hueso y centra la broca en el óvalo. El tornillo sujeta la placa sin comprimir;
 * - el **de carga**, dorado: se apoya en el borde del óvalo con la flecha hacia la fractura y corre la broca alrededor de 1 mm, lejos
 *   del foco. Al apretar, la cabeza baja por la rampa del óvalo y empuja el fragmento hacia el foco, alrededor de 1 mm.
 *
 * Lo habitual es un tornillo de carga por fragmento principal. Un segundo de carga en el mismo fragmento no comprime mientras el
 * primero siga apretado, porque su cabeza sujeta la placa: se afloja el primero, se aprieta el segundo y se vuelve a apretar el
 * primero. Fuentes: AO Surgery Reference (inserción en modo neutro y en modo de compresión) y la guía de técnica de la LCP de Synthes,
 * que avisa que la guía de la LC-DCP y la de la DCP no sirven en una LCP: en la parte oval del combinado va la guía universal.
 */

export type ExtremoDeLaGuia = 'neutro' | 'carga'

/** Cómo se perforó un óvalo: por uno de los dos extremos de la guía, o sin ella. */
export type ComoSePerforoElOval = ExtremoDeLaGuia | 'libre'

/** Cuánto corre la broca el extremo de carga, lejos del foco, en mm. Con la regla de `resultadoDelOval` da 1 mm de compresión. */
export const EXCENTRICIDAD_DE_CARGA_MM = 1

/** El nombre de cada extremo, con su color, como se le dice a quien opera. */
export const NOMBRE_DEL_EXTREMO: Record<ExtremoDeLaGuia, string> = {
  neutro: 'neutro (verde)',
  carga: 'de carga (dorado)',
}

/**
 * La broca para la que está hecha la guía, leída de su nombre: «Guía de broca doble DCP 3,2 / 4,5» es la de 3,2. `null` si no lo
 * dice: entonces no se juzga la broca que pasa por ella.
 */
export function calibreDeLaGuia(nombre: string): number | null {
  const m = /(\d)[,.](\d)/.exec(nombre)
  return m ? Number(`${m[1]}.${m[2]}`) : null
}

/** Si la guía se puede poner en el agujero, y si no, por qué. */
export function avisoAlPonerLaGuia(p: {
  fijada: boolean
  forma: FormaDelAgujero
  perforado: boolean
  extremo: ExtremoDeLaGuia
  /** Hacia qué sentido del eje de la placa está la fractura, visto desde el agujero; `null` si no se sabe. */
  ladoDeLaFractura: 1 | -1 | null
  agujero: number
}): string | null {
  if (!p.fijada) return 'Fije primero la placa (botón «Fijar la placa»): la guía va en un óvalo de la placa ya fijada.'
  if (p.forma === 'combi')
    return 'La guía de la DCP no sirve en una LCP: en la parte oval del combinado va la guía universal, y en la roscada, la guía roscada.'
  if (p.forma === 'redondo') return 'En un agujero redondo no hay dónde correr la broca: la guía doble es para los óvalos de la DCP.'
  if (p.perforado) return `El agujero ${p.agujero} ya está perforado: la guía va antes que la broca.`
  if (p.extremo === 'carga' && p.ladoDeLaFractura === null)
    return 'No se sabe de qué lado está la fractura: la guía de carga no tiene hacia dónde apuntar su flecha. Use el extremo neutro.'
  return null
}

/**
 * Dónde deja la guía la broca, corrida del centro del óvalo a lo largo de la placa (con el mismo signo que `desviacionMm`): el neutro
 * al centro; el de carga, `EXCENTRICIDAD_DE_CARGA_MM` lejos de la fractura.
 */
export function desviacionDeLaGuia(extremo: ExtremoDeLaGuia, ladoDeLaFractura: 1 | -1): number {
  return extremo === 'neutro' ? 0 : -ladoDeLaFractura * EXCENTRICIDAD_DE_CARGA_MM
}

/** Lo que se dice al poner la guía en el agujero. */
export function textoDeLaGuiaPuesta(extremo: ExtremoDeLaGuia, agujero: number): string {
  return extremo === 'neutro'
    ? `Guía neutra (verde) en el agujero ${agujero}, apoyada contra el hueso: la broca entra al centro del óvalo, y el tornillo sujetará la placa sin comprimir. Ahora la broca.`
    : `Guía de carga (dorada) en el agujero ${agujero}, con la flecha hacia la fractura: la broca entra 1 mm excéntrica, lejos del foco, y el tornillo comprimirá al apretarlo. Ahora la broca.`
}

/**
 * Si la broca pasa por la guía: la de 3,2 no entra en la de 2,5, y la de 2,5 baila en la de 3,2 y no queda centrada. `null` si
 * pasa justa, o si la guía no dice su calibre.
 */
export function avisoDeLaBrocaEnLaGuia(brocaMm: number, guiaMm: number | null): { entra: boolean; aviso: string } | null {
  if (guiaMm === null) return null
  const f = (n: number) => String(n).replace('.', ',')
  if (brocaMm > guiaMm + 0.15)
    return { entra: false, aviso: `La broca de ${f(brocaMm)} no pasa por la guía de ${f(guiaMm)}: por esta guía va la broca de ${f(guiaMm)}.` }
  if (brocaMm < guiaMm - 0.4)
    return { entra: true, aviso: `La broca de ${f(brocaMm)} baila en la guía de ${f(guiaMm)}: la guía no la centra, y el punto queda donde cae.` }
  return null
}

/**
 * Si la placa se perfora con la guía doble: la DCP y la LC-DCP, las dos que la traen en su bandeja (`COMPANEROS_DE_LA_PLACA`,
 * `fijacion.ts`). El tercio de caña, la reconstrucción y la T también tienen óvalos, pero su bandeja no trae la guía: avisarles
 * que perforaron sin ella sería pedirles lo que no tienen.
 */
export function llevaGuiaDoble(nombreDeLaPlaca: string): boolean {
  return /dcp/i.test(nombreDeLaPlaca)
}

/** Lo que se dice al perforar un óvalo sin la guía. */
export function avisoSinGuia(agujero: number): string {
  return `Agujero ${agujero} perforado sin guía: la broca queda donde cae, sin control de la compresión. En un óvalo de la DCP se perfora con la guía doble: la verde para un tornillo neutro, la dorada para uno de carga.`
}

/**
 * Lo que comprime un tornillo que asienta en un óvalo, a partir de lo que dijo `resultadoDelOval`, de cómo se perforó y de cuántos
 * tornillos que ya comprimieron hay apretados en el mismo fragmento.
 *
 * - Con uno ya apretado que comprimió, el siguiente no comprime: la cabeza del primero sujeta la placa. Vale para el de carga y para
 *   el que se perforó excéntrico sin guía, porque la rampa es la misma.
 * - Por la guía neutra el tornillo no comprime: la guía lo dejó al centro.
 * - Por la guía de carga comprime lo que comprime la guía, y se dice que es de carga.
 */
export function juzgarLaCarga(p: {
  resultado: ResultadoDeCompresion
  guia: ComoSePerforoElOval | null
  yaComprimieronEnElFragmento: number
}): ResultadoDeCompresion & { atencion?: boolean } {
  const { resultado, guia } = p
  if ((resultado.mm > 0 || guia === 'carga') && p.yaComprimieronEnElFragmento > 0) {
    // En ámbar: se buscaba comprimir y el tornillo no lo hizo. En verde parecía un tornillo más que había salido bien.
    return {
      mm: 0,
      tecnica: null,
      atencion: true,
      texto:
        'Segundo tornillo de carga en el mismo fragmento: no comprime mientras el primero siga apretado, porque su cabeza sujeta la placa. Para comprimir más se afloja el primero, se aprieta este y se vuelve a apretar el primero.',
    }
  }
  if (guia === 'neutro' && resultado.mm === 0) return { ...resultado, texto: 'Tornillo neutro, por la guía verde: sujeta la placa sin comprimir.' }
  // Por la de carga comprime siempre lo que comprime la guía, aunque la cuenta del óvalo hubiera dicho «céntrico»: esa cuenta toma
  // como centro un quinto del semilargo, y en un óvalo de más de 10 mm el milímetro de la guía caería dentro. La guía está hecha
  // para que la cabeza baje por la rampa, y eso no depende del largo del óvalo.
  if (guia === 'carga') {
    const mm = COMPRESION_MAXIMA_POR_TORNILLO_MM
    return {
      mm,
      tecnica: 'excentrico',
      texto: `Tornillo de carga, por la guía dorada: al apretarlo, la cabeza baja por la rampa del óvalo y empuja el fragmento hacia el foco. Comprime ${String(mm.toFixed(1)).replace('.', ',')} mm.`,
    }
  }
  return resultado
}
