/**
 * Los tornillos por tipo, sus diámetros y la secuencia brocar · medir · atornillar (P-004 E9, pedidos 11 y 12 de Cristóbal).
 *
 * «Los tornillos, separados por tipo (bloqueado, cortical, esponjosa, rosca parcial…); al elegir uno, escribir el diámetro de un
 * listado y luego el largo en números.» «La secuencia brocar–medir–poner tornillo: que se despliegue el instrumento que viene
 * después, porque siempre es ese orden.» Aquí está lo que se puede decidir sin pantalla: de qué tipo es un tornillo, qué diámetros
 * ofrece cada tipo, qué viene después en la secuencia y qué instrumento de la bandeja corresponde a cada tiempo.
 *
 * Es puro y sin three: lo lee la consola y se prueba con números.
 */

import { BROCA_DEL_TORNILLO, calibreDeBrocaParaElTornillo, type ClaseDelTornillo, type EstadoDelAgujero } from './fijacion'

export type TipoDeTornillo = 'cortical' | 'esponjosa' | 'rosca-parcial' | 'bloqueado' | 'canulado' | 'otro'

export interface DefinicionDeTipo {
  tipo: TipoDeTornillo
  etiqueta: string
  /** Los diámetros que se ofrecen, en mm. */
  diametrosMm: readonly number[]
  /** Cuánto mide la parte roscada, en mm, si el tipo es de rosca parcial (lo usa la compresión, E10). */
  roscaMm?: number
}

/**
 * El orden es el de los subgrupos de la bandeja. «Otro» es lo que no se reconoce y va al final.
 *
 * El cortical de 2,4 llegó con la placa volar de radio distal (D-426): es el que el sistema 2,4 pone primero, en el combinado del
 * vástago, para llevar la placa al hueso, y el que la consola propone al fijar una placa de 2,4 (`preferenciasDeLaPlacaFijada`).
 * Sin él, la propuesta pedía un diámetro que la lista no tenía. Su broca, la de 1,8, ya estaba en la tabla de D-300.
 *
 * Los corticales de 1,5 y 2,0 de los minifragmentos llegaron con la broca de 1,1 (D-438): la de 1,5 ya estaba en la bandeja
 * desde D-168, y ninguno de los dos tornillos que la piden se podía elegir.
 */
export const TIPOS_DE_TORNILLO: readonly DefinicionDeTipo[] = [
  { tipo: 'cortical', etiqueta: 'Corticales', diametrosMm: [1.5, 2.0, 2.4, 2.7, 3.5, 4.5] },
  { tipo: 'esponjosa', etiqueta: 'De esponjosa', diametrosMm: [4.0, 6.5] },
  { tipo: 'rosca-parcial', etiqueta: 'De rosca parcial', diametrosMm: [4.0, 6.5], roscaMm: 16 },
  { tipo: 'bloqueado', etiqueta: 'Bloqueados', diametrosMm: [2.4, 3.5, 5.0] },
  { tipo: 'canulado', etiqueta: 'Canulados', diametrosMm: [3.5, 4.0, 7.0] },
  { tipo: 'otro', etiqueta: 'Otros', diametrosMm: [2.7, 3.5, 4.0, 4.5, 5.0, 6.5] },
]

export const TIPOS_VALIDOS: readonly string[] = TIPOS_DE_TORNILLO.map((t) => t.tipo)

/** Lo que se acepta como tipo declarado: uno de la lista o nada. */
export function tipoDeTornilloValido(valor: unknown): TipoDeTornillo | null {
  return typeof valor === 'string' && TIPOS_VALIDOS.includes(valor) ? (valor as TipoDeTornillo) : null
}

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * De qué tipo es un tornillo: el que escribió el editor en el instrumento y, si no escribió ninguno, el que se deduce del
 * nombre y del identificador. «Bloqueo de clavo» es un tornillo bloqueado; «maleolar» y «parcial», de rosca parcial.
 */
export function tipoDelTornillo(i: { slug?: string | null; nombre?: string | null; tipoDeTornillo?: string | null }): TipoDeTornillo {
  const declarado = tipoDeTornilloValido(i.tipoDeTornillo)
  if (declarado) return declarado
  const texto = sinTildes(`${i.slug ?? ''} ${i.nombre ?? ''}`)
  if (/canulad|cannulad/.test(texto)) return 'canulado'
  if (/bloqueo|bloqueado|locking/.test(texto)) return 'bloqueado'
  if (/rosca[- ]?parcial|parcial|maleolar/.test(texto)) return 'rosca-parcial'
  if (/esponjosa|cancellous/.test(texto)) return 'esponjosa'
  if (/cortical/.test(texto)) return 'cortical'
  return 'otro'
}

export function definicionDelTipo(tipo: TipoDeTornillo): DefinicionDeTipo {
  return TIPOS_DE_TORNILLO.find((t) => t.tipo === tipo) as DefinicionDeTipo
}

/**
 * Los diámetros que se ofrecen para un tipo, con el del propio modelo siempre incluido (un tornillo de 5,5 que el editor
 * cargó no se queda sin poder elegirse), ordenados de menor a mayor.
 */
export function diametrosDelTipo(tipo: TipoDeTornillo, delModeloMm?: number | null): number[] {
  const lista = new Set<number>(definicionDelTipo(tipo).diametrosMm)
  if (typeof delModeloMm === 'number' && Number.isFinite(delModeloMm) && delModeloMm > 0) lista.add(Math.round(delModeloMm * 10) / 10)
  return [...lista].sort((a, b) => a - b)
}

/**
 * Los diámetros que se ofrecen para un tornillo de la bandeja: los de su tipo y, si es un perno de bloqueo de clavo, los de los
 * pernos (D-438): 4,0 y 5,0, los de la tabla de sus brocas. Hasta D-438 el perno era un «bloqueado» más y ofrecía 2,4 y 3,5, que no
 * son de ningún perno y cuya broca salía de la regla del 70 %.
 */
export function diametrosDelTornillo(tipo: TipoDeTornillo, coloca: { diametroMm: number; soloConClavo?: boolean }): number[] {
  if (!coloca.soloConClavo) return diametrosDelTipo(tipo, coloca.diametroMm)
  const lista = new Set(Object.keys(BROCA_DEL_TORNILLO['perno-de-clavo']).map(Number))
  if (Number.isFinite(coloca.diametroMm) && coloca.diametroMm > 0) lista.add(Math.round(coloca.diametroMm * 10) / 10)
  return [...lista].sort((a, b) => a - b)
}

// ------------------------------------------------------------------ la rosca

/** Lo que vale la rosca completa en la lista de roscas: no hay parte lisa. */
export const ROSCA_COMPLETA = null

/**
 * Las roscas del esponjosa de 6,5 de AO: 16 y 32 mm de rosca parcial, y la completa (P-017 E2, D-438). El de 4,0 no se separa:
 * sigue como de rosca completa, como antes de D-438, hasta tener su tabla.
 *
 * El 6,5 del catálogo se dibuja con 16 mm de rosca, pero era del tipo «esponjosa», que se juzgaba como de rosca completa. Puesto
 * por una trayectoria que cruzaba la fractura, la compresión pedía la técnica de la broca de deslizamiento —el fragmento cercano
 * «con Ø 6,5 mm o más»—, y no hay broca de 6,5. Un tornillo de rosca parcial no necesita deslizamiento: su parte lisa desliza
 * sola, y comprime si toda la rosca queda pasada la fractura (`resultadoDeLaRoscaParcial`).
 */
const ROSCAS_DEL_6_5: readonly (number | null)[] = [16, 32, ROSCA_COMPLETA]

/** Las roscas que se pueden elegir para un tornillo, en mm, y `null` para la completa. Vacía: no se elige, es completa. */
export function roscasDelTornillo(tipo: TipoDeTornillo, diametroMm: number): readonly (number | null)[] {
  const es65 = Math.abs(diametroMm - 6.5) < 0.05
  if (tipo === 'esponjosa') return es65 ? ROSCAS_DEL_6_5 : []
  if (tipo === 'rosca-parcial') return es65 ? ROSCAS_DEL_6_5.filter((r) => r !== ROSCA_COMPLETA) : [definicionDelTipo(tipo).roscaMm ?? 16]
  return []
}

/**
 * La rosca con que se ofrece un tornillo, en mm, o `null` si es de rosca completa. La primera de su lista: la de 16 en el 6,5,
 * que es la que tiene el modelo del catálogo.
 */
export function roscaPorOmision(tipo: TipoDeTornillo, diametroMm: number): number | null {
  return roscasDelTornillo(tipo, diametroMm)[0] ?? ROSCA_COMPLETA
}

/** La rosca elegida, si es una de las que ofrece el tornillo; si no, la de por omisión. */
export function roscaDelTornillo(tipo: TipoDeTornillo, diametroMm: number, elegida: number | null | undefined): number | null {
  const lista = roscasDelTornillo(tipo, diametroMm)
  return elegida !== undefined && lista.includes(elegida) ? elegida : roscaPorOmision(tipo, diametroMm)
}

/** Cómo se nombra una rosca en la lista: «16 mm», «completa». */
export function nombreDeLaRosca(roscaMm: number | null): string {
  return roscaMm === ROSCA_COMPLETA ? 'completa' : `${roscaMm} mm`
}

// ------------------------------------------------------------------ la secuencia

export type EtapaDeFijacion = 'brocar' | 'medir' | 'atornillar'

export const ETAPAS_DE_FIJACION: readonly { etapa: EtapaDeFijacion; numero: number; etiqueta: string }[] = [
  { etapa: 'brocar', numero: 1, etiqueta: 'Brocar' },
  { etapa: 'medir', numero: 2, etiqueta: 'Medir' },
  { etapa: 'atornillar', numero: 3, etiqueta: 'Atornillar' },
]

/**
 * Qué toca ahora en un orificio: **brocar, medir, atornillar**, siempre en ese orden. Con el orificio ya atornillado, lo que
 * viene es el orificio siguiente, que empieza por brocar. Sin ningún orificio en curso (`undefined`), también se empieza por brocar.
 */
export function siguienteDeLaSecuencia(estado: EstadoDelAgujero | null | undefined, tieneTornillo: boolean): EtapaDeFijacion {
  if (!estado?.perforado) return 'brocar'
  // Tras el agujero de deslizamiento viene la broca de núcleo por el mismo agujero (D-438), no el medidor: sin ella, la rosca no
  // tiene dónde agarrar en el fragmento lejano y no hay largo que medir. Hasta D-438 se ofrecía el medidor (se vio en D-435).
  if (!estado.medido && !tieneTornillo && esAgujeroDeDeslizamiento(estado.perforado)) return 'brocar'
  if (!estado.medido) return 'medir'
  if (!tieneTornillo) return 'atornillar'
  return 'brocar'
}

/** Los calibres que son la broca de algún tornillo (D-300): los de núcleo. Una broca de estas no hace un agujero de deslizamiento. */
const BROCAS_DE_NUCLEO = new Set(Object.values(BROCA_DEL_TORNILLO).flatMap((porDiametro) => Object.values(porDiametro)))

/**
 * El tornillo cortical del que un calibre es la broca de deslizamiento: el de su mismo diámetro exterior (la de 3,5 para el
 * cortical de 3,5, la de 4,5 para el de 4,5). `null` si el calibre es la broca de núcleo de algún tornillo —la de 1,5 y la de 2,0
 * son las del cortical de 2,0 y del de 2,7—, porque entonces no se puede saber qué se quiso hacer.
 */
export function tornilloDelDeslizamiento(diametroMm: number): number | null {
  const nucleo = [...BROCAS_DE_NUCLEO].some((d) => Math.abs(d - diametroMm) < 0.05)
  if (nucleo) return null
  return definicionDelTipo('cortical').diametrosMm.find((d) => Math.abs(d - diametroMm) < 0.05) ?? null
}

/**
 * Si un agujero es el de deslizamiento de un tornillo de tracción: hecho con la broca del diámetro exterior de un cortical, y solo
 * en la cortical cercana (AO: el fragmento cercano con la grande, y después la de núcleo por el mismo agujero hasta la lejana).
 * El que atraviesa las dos corticales con la grande no es un deslizamiento sino un error, y lo juzga el tornillo.
 */
export function esAgujeroDeDeslizamiento(perforado: EstadoDelAgujero['perforado']): boolean {
  return !!perforado && !perforado.bicortical && tornilloDelDeslizamiento(perforado.diametroMm) !== null
}

/** Un instrumento de la bandeja, con lo mínimo que hace falta para elegirlo por su tiempo. */
export interface CandidatoDeLaSecuencia {
  id: string
  slug?: string | null
  nombre?: string | null
}

export interface QueHaceElCandidato {
  perfora: boolean
  mide: boolean
  tornillo: boolean
  /** Diámetro de la broca o del tornillo, si lo declara. */
  diametroMm?: number
  /**
   * Los diámetros que la bandeja ofrece para ese tornillo (`diametrosDelTipo`), además del de su modelo (D-438). El cortical de 4,5
   * y el bloqueado de 5,0 son los modelos de 3,5 con otro diámetro elegido: sin esta lista, la secuencia los daba por tornillos de
   * 3,5, y en un agujero de 3,2 de una DCP 4,5 ofrecía el esponjosa de 6,5, el único cuyo modelo lleva esa broca.
   */
  diametrosMm?: readonly number[]
  /** La clase del tornillo (cortical, bloqueado, perno de clavo…): con el diámetro, dice qué broca lleva. */
  clase?: ClaseDelTornillo
}

/** Los diámetros de un candidato, el de su modelo primero. */
const diametrosDelCandidato = (q: QueHaceElCandidato): number[] =>
  [...new Set([...(q.diametroMm ? [q.diametroMm] : []), ...(q.diametrosMm ?? [])])]

/** Los diámetros de un tornillo con los que entra en lo hecho con esa broca. */
const diametrosQueEntran = (q: QueHaceElCandidato, brocaMm: number) =>
  diametrosDelCandidato(q).filter((d) => mismoCalibre(calibreDeBrocaParaElTornillo(d, q.clase), brocaMm))

/**
 * Con qué diámetro se ofrece un tornillo que la secuencia pone en la mano (D-438): el que pide la placa o el último, si entra en
 * lo perforado; si no, el de su modelo, si entra; si no, el primero que entre. Sin broca, el pedido o el del modelo. Sin esto, el
 * cortical que la secuencia daba para un agujero de 3,2 llegaba a la mano con el 3,5 de su modelo, y el aviso de la broca
 * equivocada era de la consola y no del residente.
 */
export function diametroQueEntra(q: QueHaceElCandidato, brocaMm: number | null | undefined, preferidoMm?: number | null): number | undefined {
  const todos = diametrosDelCandidato(q)
  const posibles = typeof brocaMm === 'number' ? diametrosQueEntran(q, brocaMm) : todos
  return (
    posibles.find((d) => mismoCalibre(d, preferidoMm)) ??
    posibles.find((d) => mismoCalibre(d, q.diametroMm)) ??
    posibles[0] ??
    q.diametroMm
  )
}

/** Con qué se elige el instrumento de un tiempo: lo que ya se usó, lo que pide la placa y lo que se perforó. */
export interface PreferenciasDeLaSecuencia {
  ultimoTornilloId?: string | null
  diametroDelTornilloMm?: number | null
  claseDelTornillo?: ClaseDelTornillo
  /**
   * El calibre con que se perforó el orificio que toca atornillar. Manda sobre lo demás: entra el tornillo de esa broca, como en
   * pabellón, donde la broca ya decidió entre el cortical (2,5) y el bloqueado (2,8) de 3,5.
   */
  brocaDelOrificioMm?: number | null
}

const mismoCalibre = (a: number | null | undefined, b: number | null | undefined) =>
  typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 0.05

/**
 * Qué instrumento de la bandeja corresponde a un tiempo de la secuencia, o `null` si no hay ninguno. Para **brocar**, la broca cuyo
 * calibre es el que lleva el último tornillo (o la primera que haya); para **medir**, el medidor; para **atornillar**, uno que
 * entre en lo perforado y, de esos, el último que se usó, el del diámetro que pide la placa o el primero. No decide en qué orden
 * ofrecer cosas distintas: elige el mejor de entre los que pueden hacer ese tiempo.
 */
export function instrumentoDeLaEtapa<T extends CandidatoDeLaSecuencia>(
  etapa: EtapaDeFijacion,
  bandeja: readonly T[],
  queHace: (i: T) => QueHaceElCandidato,
  preferencias: PreferenciasDeLaSecuencia = {},
): T | null {
  if (etapa === 'medir') return bandeja.find((i) => queHace(i).mide) ?? null
  if (etapa === 'atornillar') {
    // Hasta P-013 salía el último tornillo y, sin él, el primero de la bandeja. En una placa de tercio de caña recién fijada
    // ese primero era el bloqueado LCP de 3,5, que no se traba en sus orificios y lleva la broca de 2,8 en un orificio hecho
    // con la de 2,5. Ahora se filtra por lo perforado o, sin ese dato, por la broca del diámetro y la clase que pide la placa.
    const tornillos = bandeja.filter((i) => queHace(i).tornillo)
    const broca =
      preferencias.brocaDelOrificioMm ??
      (preferencias.diametroDelTornilloMm ? calibreDeBrocaParaElTornillo(preferencias.diametroDelTornilloMm, preferencias.claseDelTornillo) : null)
    // Entra con cualquiera de los diámetros que ofrece (D-438), no solo con el de su modelo.
    const queEntran = broca ? tornillos.filter((i) => diametrosQueEntran(queHace(i), broca).length > 0) : []
    // Si ninguno entra (se perforó con una broca que no es de ningún tornillo de la bandeja), se elige entre todos, como antes:
    // el aviso de la broca equivocada es de la evaluación, no de la secuencia.
    const entre = queEntran.length > 0 ? queEntran : tornillos
    const filtro = queEntran.length > 0 ? broca : null
    const ofrece = (i: T, d: number | null | undefined) =>
      (filtro ? diametrosQueEntran(queHace(i), filtro) : diametrosDelCandidato(queHace(i))).some((x) => mismoCalibre(x, d))
    return (
      entre.find((i) => i.id === preferencias.ultimoTornilloId) ??
      entre.find((i) => ofrece(i, preferencias.diametroDelTornilloMm)) ??
      // Antes que uno que solo entra con otro diámetro, el que entra tal como es su modelo: lo que se ofrecía antes de D-438.
      entre.find((i) => ofrece(i, queHace(i).diametroMm)) ??
      entre[0] ??
      null
    )
  }
  const brocas = bandeja.filter((i) => queHace(i).perfora)
  if (preferencias.diametroDelTornilloMm) {
    // Con la clase (D-300): después de un bloqueado de 3,5 se ofrece la de 2,8, no la de 2,5 del cortical.
    const calibre = calibreDeBrocaParaElTornillo(preferencias.diametroDelTornilloMm, preferencias.claseDelTornillo)
    const justa = brocas.find((i) => Math.abs((queHace(i).diametroMm ?? -1) - calibre) < 0.05)
    if (justa) return justa
  }
  return brocas[0] ?? null
}

/** El último tornillo que se usó, con lo que hace falta para elegir la broca que le corresponde. */
export interface UltimoTornilloDeLaSecuencia {
  id: string
  diametroMm: number
  clase: ClaseDelTornillo
}

/**
 * Con qué se elige la broca al **fijar la placa** (P-013, pedido 3 de Cristóbal: «al fijar la placa, que se despliegue al tiro
 * la broca, y no ir a buscarla al menú»). Hasta aquí la secuencia arrancaba con el primer orificio perforado y el primer tiempo,
 * el de buscar la broca, quedaba a cargo del residente.
 *
 * El diámetro lo pone el sistema de la placa (el 3,5 de una LC-DCP 3,5; el 4,5 de una ancha), no el último tornillo de la
 * consola, que puede ser de otra placa. La clase, **cortical**: en una placa de orificios combinados lo primero que entra es un
 * tornillo convencional, que aprieta la placa contra el hueso; un bloqueado puesto antes la deja fija donde quedó, separada (la
 * regla de AO del montaje híbrido). Si la placa se soltó y se volvió a fijar y ya hubo un tornillo de ese mismo diámetro, manda
 * ese: el residente ya eligió con qué seguir.
 */
export function preferenciasDeLaPlacaFijada(
  diametroDelSistemaMm: number,
  ultimo: UltimoTornilloDeLaSecuencia | null,
): { ultimoTornilloId: string | null; diametroDelTornilloMm: number; claseDelTornillo: ClaseDelTornillo } {
  if (ultimo && Math.abs(ultimo.diametroMm - diametroDelSistemaMm) < 0.05) {
    return { ultimoTornilloId: ultimo.id, diametroDelTornilloMm: ultimo.diametroMm, claseDelTornillo: ultimo.clase }
  }
  return { ultimoTornilloId: null, diametroDelTornilloMm: diametroDelSistemaMm, claseDelTornillo: { tipo: 'cortical' } }
}

/**
 * La frase de qué viene ahora, para el panel. `hayTornilloPuesto` separa el primer orificio («Primero se broca») de los que
 * siguen («Orificio terminado»). La consola lo sacaba de que hubiera algo ofrecido en la bandeja, y desde que fijar la placa
 * ofrece la broca (P-013, pedido 3) la frase daba por terminado un orificio que nadie había empezado.
 *
 * `perforado` es lo hecho en el orificio en curso: si es un agujero de deslizamiento, lo que viene es la broca de núcleo por el
 * mismo agujero (D-438), y la frase lo dice en vez de dar el orificio por terminado.
 */
export function textoDeLaSecuencia(etapa: EtapaDeFijacion, hayTornilloPuesto: boolean, perforado?: EstadoDelAgujero['perforado']): string {
  const deslizamiento = perforado && esAgujeroDeDeslizamiento(perforado) ? tornilloDelDeslizamiento(perforado.diametroMm) : null
  if (etapa === 'brocar' && deslizamiento) {
    const f = (n: number) => String(n).replace('.', ',')
    return `Agujero de deslizamiento de ${f(deslizamiento)} hecho. Siguiente: la broca de ${f(calibreDeBrocaParaElTornillo(deslizamiento, { tipo: 'cortical' }))} por el mismo agujero, hasta la cortical lejana.`
  }
  if (etapa === 'brocar') return hayTornilloPuesto ? 'Orificio terminado. Siguiente: broque el siguiente.' : 'Primero se broca.'
  if (etapa === 'medir') return 'Perforado. Siguiente: medir con el medidor de profundidad.'
  return 'Medido. Siguiente: el tornillo, del largo que dijo el medidor.'
}

/**
 * Lo que sigue a una perforación, para el registro del lienzo (D-438). El agujero de deslizamiento es unicortical a propósito: el
 * registro decía «ahora se mide con el medidor» mientras la secuencia ya ponía en la mano la broca de núcleo, y lo marcaba como
 * atención, el color de un error, cuando es justo lo que pide la técnica. Medir ese agujero daría el largo de la cortical cercana.
 */
export function loQueSigueTrasPerforar(perforado: NonNullable<EstadoDelAgujero['perforado']>): { texto: string; atencion: boolean } {
  const deslizamiento = esAgujeroDeDeslizamiento(perforado) ? tornilloDelDeslizamiento(perforado.diametroMm) : null
  if (deslizamiento) {
    const nucleo = String(calibreDeBrocaParaElTornillo(deslizamiento, { tipo: 'cortical' })).replace('.', ',')
    return {
      texto: `Es el agujero de deslizamiento: ahora la broca de ${nucleo} por el mismo agujero, hasta la cortical lejana.`,
      atencion: false,
    }
  }
  return { texto: 'Ahora se mide con el medidor.', atencion: !perforado.bicortical }
}
