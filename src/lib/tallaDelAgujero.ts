/**
 * El avellanador y el machuelo (P-017 E1, D-435): **tallan un agujero que ya existe**, no hacen otro.
 *
 * Hasta D-435 eran brocas de 6,0 y 3,5 mm. Al retirarlos, el agujero se anotaba como perforado con ese calibre y sin medida, y
 * el tornillo de 3,5 que venía después avisaba de un agujero «ancho» que nadie había hecho mal. En el pabellón, el orden de un
 * tornillo de tracción sin placa es brocar, avellanar, medir, roscar con el machuelo y atornillar (AO, técnica del tornillo de
 * tracción), y ninguno de los dos cambia el calibre del túnel:
 *
 * - el **avellanador** talla en la cortical cercana el asiento cónico de la cabeza, para que apoye en toda su cara, no sobresalga
 *   y no raje la cortical al apretar. Se mete por su piloto en el agujero de deslizamiento y baja hasta su hombro. A través de una
 *   placa no se usa: el orificio de la placa ya es el asiento;
 * - el **machuelo** talla la rosca en el agujero piloto (el de 2,5 para el cortical de 3,5) en la cortical densa, a mano, hasta
 *   atravesar la lejana. El cortical de 3,5 del catálogo es autorroscante (la serie actual de AO lo es): el machuelo no es
 *   obligatorio, pero en cortical dura la rosca tallada deja entrar el tornillo con menos torque.
 *
 * Es puro: lo usan el lienzo, que tiene la escena, y las pruebas.
 */

import { AGUJERO_VIRGEN, calibreDeBrocaParaElTornillo, type EstadoDelAgujero } from './fijacion'

export type TallaDelAgujero = 'avellanado' | 'rosca'

/**
 * Cuánto baja el avellanador en la cortical cercana, en mm: el asiento de la cabeza de 6,0 del cortical de 3,5, que es de cara
 * esférica. Por confirmar con Cristóbal: la guía de técnica dice hasta dónde se mete, no cuánto queda tallado.
 */
export const PROFUNDIDAD_DEL_LECHO_MM = 1.5

/** Lo que se da por avellanado: la mitad del asiento. Menos que eso es haber rozado la cortical. */
const ASIENTO_QUE_CUENTA_MM = PROFUNDIDAD_DEL_LECHO_MM / 2

/** La tolerancia al comparar calibres. */
const TOLERANCIA_MM = 0.05

/** La tolerancia para dar por atravesada la cortical opuesta, la misma que la de «bicortical» al perforar. */
const HASTA_LA_OPUESTA_MM = 0.5

const coma = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')

/** El agujero que el machuelo necesita encontrar: el núcleo del tornillo, que es la broca del cortical de su diámetro. */
export function pilotoDelMachuelo(diametroMm: number): number {
  return calibreDeBrocaParaElTornillo(diametroMm, { tipo: 'cortical' })
}

/** Cómo se nombra el instrumento en la consola: «Avellanador Ø 6,0 mm», «Machuelo Ø 3,5 mm». */
export function nombreDeLaTalla(talla: TallaDelAgujero, diametroMm: number): string {
  return `${talla === 'avellanado' ? 'Avellanador' : 'Machuelo'} Ø ${diametroMm.toFixed(1).replace('.', ',')} mm`
}

export interface JuicioAntesDeTallar {
  /** Se puede empezar: el instrumento entra en el agujero. */
  puede: boolean
  /** Por qué no, o lo que conviene saber antes. */
  aviso: string | null
}

/**
 * Si el avellanador o el machuelo pueden entrar en un agujero. Sin agujero no hay qué tallar; a través de la placa no se
 * avellana; el machuelo solo rosca su piloto.
 */
export function juzgarAntesDeTallar(p: {
  talla: TallaDelAgujero
  /** El diámetro del instrumento: la cabeza del avellanador o la rosca del machuelo. */
  diametroMm: number
  estado: EstadoDelAgujero | undefined
  /** El agujero es de una placa, y no la trayectoria de un tornillo sin placa. */
  enPlaca: boolean
}): JuicioAntesDeTallar {
  const estado = p.estado ?? AGUJERO_VIRGEN
  if (p.talla === 'avellanado') {
    if (p.enPlaca) {
      return {
        puede: false,
        aviso: 'A través de la placa no se avellana: el orificio de la placa ya es el asiento de la cabeza. El avellanador es para el tornillo sin placa.',
      }
    }
    if (!estado.perforado) {
      return { puede: false, aviso: 'El avellanador talla el asiento de la cabeza en un agujero hecho: primero se perfora la trayectoria.' }
    }
    if (estado.avellanado) return { puede: false, aviso: 'Este agujero ya tiene su asiento: avellanar más hunde la cabeza y adelgaza la cortical.' }
    return { puede: true, aviso: null }
  }
  const piloto = pilotoDelMachuelo(p.diametroMm)
  if (!estado.perforado) {
    return {
      puede: false,
      aviso: `El machuelo rosca el agujero que dejó la broca: primero se perfora con la de ${coma(piloto)} mm.`,
    }
  }
  const hecho = estado.perforado.diametroMm
  if (Math.abs(hecho - piloto) < TOLERANCIA_MM) return { puede: true, aviso: null }
  if (hecho >= p.diametroMm - TOLERANCIA_MM) {
    return {
      puede: false,
      aviso: `Este agujero es de ${coma(hecho)} mm, como la rosca: es el de deslizamiento, donde el tornillo tiene que correr libre, y el machuelo no encuentra hueso que roscar.`,
    }
  }
  return {
    puede: false,
    aviso:
      `El machuelo de ${coma(p.diametroMm)} rosca el agujero de la broca de ${coma(piloto)} mm, y este se hizo con ${coma(hecho)} mm: ` +
      (hecho > piloto ? 'la rosca quedaría baja y el tornillo sin agarre.' : 'el machuelo no entra sin romperse.'),
  }
}

export interface ResultadoDeLaTalla {
  estado: EstadoDelAgujero
  texto: string
  /** Lo que se hizo merece atención: un asiento a medias o la rosca solo en la cortical cercana. */
  atencion: boolean
}

/**
 * Lo que queda anotado en el agujero al retirar el avellanador o el machuelo. **El calibre no cambia**: sigue siendo el de la
 * broca, y por eso el tornillo que viene después no avisa de nada. Avellanar después de medir deja la medida sin valor, porque
 * la cabeza baja al asiento y el tornillo que hace falta es más corto.
 */
export function estadoTrasTallar(p: {
  talla: TallaDelAgujero
  diametroMm: number
  estado: EstadoDelAgujero
  /** Lo que bajó el instrumento desde la entrada, en mm. */
  profundidadMm: number
  /** A qué profundidad sale por la cortical opuesta, en mm. */
  salidaPorLaOpuestaMm: number
}): ResultadoDeLaTalla {
  const { estado } = p
  if (p.talla === 'avellanado') {
    if (p.profundidadMm < ASIENTO_QUE_CUENTA_MM) {
      return { estado, texto: 'El avellanador apenas rozó la cortical: no quedó asiento. Bájelo hasta su hombro.', atencion: true }
    }
    const completo = p.profundidadMm >= PROFUNDIDAD_DEL_LECHO_MM - 0.1
    const habiaMedida = !!estado.medido
    return {
      estado: { ...estado, avellanado: true, medido: null },
      texto:
        `Asiento de la cabeza tallado en la cortical cercana${completo ? '' : ' (a medias)'}: la cabeza apoya en toda su cara y no sobresale. ` +
        (habiaMedida ? 'La medida de antes ya no vale: la cabeza baja al asiento y el tornillo es más corto. Vuelva a medir.' : 'Ahora se mide.'),
      atencion: !completo || habiaMedida,
    }
  }
  const hastaLaOpuesta = p.profundidadMm >= p.salidaPorLaOpuestaMm - HASTA_LA_OPUESTA_MM
  return {
    estado: { ...estado, roscado: hastaLaOpuesta ? 'bicortical' : 'cercana' },
    texto: hastaLaOpuesta
      ? `Rosca tallada con el machuelo de ${coma(p.diametroMm)} hasta la cortical lejana. El tornillo entra por ella con menos torque y sin calentar el hueso.`
      : `El machuelo no llegó a la cortical lejana: la rosca quedó solo en la cercana. Métalo hasta atravesarla.`,
    atencion: !hastaLaOpuesta,
  }
}

/** Lo que se le dice mientras el instrumento baja: el asiento en mm, o la lectura de siempre para el machuelo. */
export function textoDelAvellanado(profundidadMm: number): string {
  const hecho = Math.min(profundidadMm, PROFUNDIDAD_DEL_LECHO_MM)
  return hecho >= PROFUNDIDAD_DEL_LECHO_MM - 0.1
    ? `asiento de ${coma(PROFUNDIDAD_DEL_LECHO_MM)} mm tallado: retírelo`
    : `asiento de ${coma(hecho)} de ${coma(PROFUNDIDAD_DEL_LECHO_MM)} mm`
}

/** El espesor que se mide en un agujero avellanado: desde el fondo del asiento, donde va a apoyar la cabeza. */
export function espesorDesdeElAsiento(espesorMm: number, avellanado: boolean | undefined): number {
  return avellanado ? Math.max(0, espesorMm - PROFUNDIDAD_DEL_LECHO_MM) : espesorMm
}

/**
 * Lo que se añade al texto del tornillo puesto sin placa: el asiento y la rosca. Un tornillo libre de cabeza normal sin avellanar
 * apoya la cabeza en un borde de la cortical y sobresale; con el asiento, no. Los bloqueados no se ponen sin placa.
 */
export function notaDelTornilloLibre(p: { bloqueado: boolean; estado: EstadoDelAgujero }): string | null {
  const partes: string[] = []
  if (!p.bloqueado && !p.estado.avellanado) {
    partes.push('Sin avellanar, la cabeza apoya en un borde de la cortical y sobresale: en un tornillo sin placa se avellana antes de medir.')
  }
  const rosca = notaDeLaRosca(p.estado)
  if (rosca) partes.push(rosca)
  return partes.length ? partes.join(' ') : null
}

/** Lo que se añade al texto de un tornillo que entró por una rosca tallada. */
export function notaDeLaRosca(estado: EstadoDelAgujero | undefined): string | null {
  if (!estado?.roscado) return null
  return estado.roscado === 'bicortical' ? 'Entró por la rosca tallada con el machuelo.' : 'La rosca tallada llegaba solo a la cortical cercana.'
}
