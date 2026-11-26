import { avisoDeQueNoCalza, cabezaDelTornillo, destornilladorDelNombre, torqueDelTornillo } from '@/lib/bloqueoDelClavo'
import { comportamientoDelInstrumento } from '@/lib/comportamientoDelInstrumento'

/**
 * Con qué se mete cada tornillo (P-017 E4, D-440).
 *
 * Hasta D-440 el tornillo de la mano entraba solo, con el arrastre, y el destornillador servía únicamente para apretar lo ya
 * puesto, con un segundo clic. Así se podía meter un cortical de 4,5 en una mesa sin el hexagonal de 3,5, que es el único que
 * le calza, y la bandeja no enseñaba nada de lo que lleva cada tornillo. De verdad el tornillo se carga en la punta del
 * destornillador —con vaina de sujeción o con una punta que lo retiene—, se lleva al agujero y se gira con él; en los
 * bloqueados de placa, el último giro se da con el limitador de su torque.
 *
 * Aquí no se decide qué calza: eso es `avisoDeQueNoCalza` (`bloqueoDelClavo.ts`), la misma tabla con que se juzga el apriete.
 * Aquí se elige, de lo que hay en la mesa, el destornillador y el limitador con que entra el tornillo de la mano.
 */

/** Lo que hace falta saber de un instrumento de la mesa para saber si atornilla y con qué. */
export interface PiezaDeLaMesa {
  id: string
  nombre: string
  slug?: string | null
  icono?: string | null
}

/** El tornillo que se va a meter: la cabeza la deciden el diámetro elegido y si es bloqueado; el de clavo no lleva limitador. */
export interface TornilloQueSeMete {
  bloqueado: boolean
  diametroMm: number
  deClavo: boolean
}

export interface ConQueSeMete<P extends PiezaDeLaMesa> {
  destornillador: P
  /** El limitador de la mesa con el torque de esta cabeza. Solo en un bloqueado de placa, y `null` si la mesa no lo trae. */
  limitador: P | null
  limitadorNm: number | null
}

/**
 * El ancho de la punta, en mm, para elegir entre varios que calzan en una cabeza que no se juzga (los de 1,5 y 2,0: D-439). Un
 * Torx se mide entre puntas de la estrella: T8 2,3, T15 3,3 y T25 4,4, los de `fijacion.destornillador`. Sin talla, el último.
 */
function anchoDeLaPunta(d: { tipo: 'hexagonal' | 'stardrive'; talla: number | null }): number {
  if (d.talla === null) return Number.POSITIVE_INFINITY
  if (d.tipo === 'hexagonal') return d.talla
  return d.talla <= 8 ? 2.3 : d.talla <= 15 ? 3.3 : 4.4
}

const esDestornillador = (i: PiezaDeLaMesa) => comportamientoDelInstrumento(i).atornilla?.tipo === 'destornillador'

/**
 * El destornillador de la mesa en que se carga el tornillo, y el limitador de su torque si es bloqueado de placa. `null`: la mesa
 * no tiene ninguno que le calce, y el tornillo no entra.
 *
 * Entre varios que calzan se prefiere, en este orden:
 * 1. `preferido`, el que se usó antes, si calza: no cambiar de mano a cada tornillo;
 * 2. el de la talla justa antes que el Stardrive sin talla (el «Atornillador de bloqueo» de la base vieja, que calza en toda cabeza
 *    Stardrive): el nombre que sale en pantalla es el del destornillador de verdad;
 * 3. en una cabeza que no se juzga, el de punta más fina;
 * 4. el primero de la mesa.
 *
 * El limitador se elige solo si es el de su torque. Uno equivocado no se pone de oficio: si la mesa no trae el justo, el apriete lo
 * dice («sin limitador… para este tornillo, limitador de 0,8 N·m»), que es lo que hay que aprender, en vez de saltar antes de
 * apretar con uno que nadie eligió.
 */
export function conQueSeMete<P extends PiezaDeLaMesa>(
  tornillo: TornilloQueSeMete,
  mesa: readonly P[],
  preferido?: string | null,
): ConQueSeMete<P> | null {
  const cabeza = cabezaDelTornillo(tornillo)
  const calzan = mesa.filter((i) => esDestornillador(i) && avisoDeQueNoCalza(tornillo, destornilladorDelNombre(i.nombre)) === null)
  if (calzan.length === 0) return null
  const delPreferido = preferido ? calzan.find((i) => i.id === preferido) : undefined
  const conTalla = calzan.filter((i) => destornilladorDelNombre(i.nombre).talla !== null)
  const porPunta = [...(conTalla.length > 0 ? conTalla : calzan)].sort(
    (a, b) => anchoDeLaPunta(destornilladorDelNombre(a.nombre)) - anchoDeLaPunta(destornilladorDelNombre(b.nombre)),
  )
  const destornillador = delPreferido ?? (cabeza.tipo === null ? porPunta[0] : (conTalla[0] ?? calzan[0]))
  if (!tornillo.bloqueado || tornillo.deClavo) return { destornillador, limitador: null, limitadorNm: null }
  const justo = torqueDelTornillo(tornillo.diametroMm)
  const limitador =
    mesa.find((i) => {
      const a = comportamientoDelInstrumento(i).atornilla
      return a?.tipo === 'limitador' && a.torqueNm !== null && Math.abs(a.torqueNm - justo) < 0.05
    }) ?? null
  return { destornillador, limitador, limitadorNm: limitador ? justo : null }
}

const coma = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')

/** Lo que pide la cabeza, para un aviso: «el destornillador hexagonal de 3,5», «el Stardrive T8». `null` en las que no se juzgan. */
export function destornilladorQuePide(tornillo: Pick<TornilloQueSeMete, 'bloqueado' | 'diametroMm'>): string | null {
  const cabeza = cabezaDelTornillo(tornillo)
  if (cabeza.tipo === null || cabeza.talla === null) return null
  return cabeza.tipo === 'hexagonal' ? `el destornillador hexagonal de ${coma(cabeza.talla)}` : `el Stardrive T${cabeza.talla}`
}

/**
 * El `slug` del catálogo del destornillador que pide la cabeza (D-439): con él se ofrece en la bandeja del editor cuando falta. La
 * tabla es la de `cabezaDelTornillo`, con los nombres que llevan los destornilladores en `instrumental.ts`.
 */
export function slugDelDestornilladorQuePide(tornillo: Pick<TornilloQueSeMete, 'bloqueado' | 'diametroMm'>): string | null {
  const cabeza = cabezaDelTornillo(tornillo)
  if (cabeza.tipo === 'hexagonal') return cabeza.talla === 3.5 ? 'destornillador-hexagonal-3-5' : 'destornillador-hexagonal'
  if (cabeza.tipo === 'stardrive') {
    if (cabeza.talla === 8) return 'destornillador-stardrive-t8'
    if (cabeza.talla === 25) return 'destornillador-stardrive-t25'
    return 'destornillador-stardrive'
  }
  return null
}

/** El `slug` del limitador que pide un bloqueado de placa (D-439); `null` en los demás, que no lo llevan. */
export function slugDelLimitadorQuePide(tornillo: TornilloQueSeMete): string | null {
  if (!tornillo.bloqueado || tornillo.deClavo) return null
  const nm = torqueDelTornillo(tornillo.diametroMm)
  return nm === 0.8 ? 'limitador-torque-0-8' : nm === 4 ? 'limitador-torque-4-0' : 'limitador-torque'
}

/** El aviso de cuando la mesa no tiene con qué meterlo: el tornillo no entra. */
export function avisoSinDestornillador(tornillo: Pick<TornilloQueSeMete, 'bloqueado' | 'diametroMm'>): string {
  const pide = destornilladorQuePide(tornillo)
  return `El tornillo de ${coma(tornillo.diametroMm)} mm se mete con ${pide ?? 'un destornillador'}, y la mesa no lo tiene: sin un destornillador que le calce, el tornillo no entra.`
}

/**
 * Lo que dice la consola junto al tornillo de la mano: en qué destornillador va cargado y, en un bloqueado de placa, con qué
 * limitador se le da el último giro o que la mesa no trae el suyo.
 */
export function textoDeConQueSeMete(tornillo: TornilloQueSeMete, con: ConQueSeMete<PiezaDeLaMesa>): string {
  const base = `Va cargado en la punta del ${con.destornillador.nombre.replace(/^Destornillador/, 'destornillador')}`
  if (!tornillo.bloqueado || tornillo.deClavo) return `${base}.`
  if (con.limitador) return `${base}; el último giro, con el ${con.limitador.nombre.replace(/^Limitador/, 'limitador')}.`
  return `${base}. La mesa no trae el limitador de ${coma(torqueDelTornillo(tornillo.diametroMm))} N·m: se apretará sin él.`
}
