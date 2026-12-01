/**
 * El menú de lo que está puesto en el paciente (P-013, pedidos 7 y 14 de Cristóbal).
 *
 * - 7: «que al pinchar el que está puesto en el paciente se despliegue su propio menú, y no tener que ir a buscarlo en el
 *   listado para manipularlo».
 * - 14: «la gracia de "instrumental en uso" es que al pinchar alguno de esos te permita jugar con las opciones. Si es el
 *   Farabeuf, que sea "mover en este mismo plano", "profundizar", "retirar del campo", etc. Siempre debe aparecer la de
 *   retirar. Si seleccionamos los implantes, que ofrezca "retirar" o "cambiar". Al cambiar, ofrecer longitudes (placa en
 *   orificios, tornillo en mm)».
 *
 * Son el mismo menú visto desde dos sitios: el objeto en la escena (7) y su fila en «En uso» (14). Aquí se decide qué
 * ofrece cada cosa, sin three ni React; la consola lo pinta y hace lo que se elige con los mandos que ya existían.
 *
 * «Cambiar» no cambia el implante en su sitio: lo retira y pone en la mano el de la medida elegida, a un clic del orificio
 * donde estaba. Es lo que pasa en pabellón —se saca, la arsenalera pasa el otro y se pone—, y el tornillo nuevo entra con
 * el gesto de siempre (pedido 13 de P-004), que es parte de lo que se evalúa.
 */

import type { Modo } from '@/components/simulador/LienzoQuirurgico'
import type { SerieDeLargos } from './fijacion'

export type PlanoDelObjeto = 'piel' | 'fascia' | 'musculo' | 'hueso'

/**
 * En qué modos el clic izquierdo sobre algo puesto NO abre su menú, porque ahí el clic ya hace otra cosa con ello: en
 * `fijar` y `perforar` elige el agujero de la placa, en `info` abre la ficha, y en `modelar`, `enclavar` y `elevar` es del
 * gesto del modo. Es un `Record` y no una lista para que un modo nuevo obligue a decidir aquí: sin su entrada, el
 * `typecheck` falla, y la prueba lo vuelve a comprobar contra el tipo `Modo` del lienzo.
 *
 * `coser` es `false` y no `true` a propósito: con la mano vacía su clic no hace nada y el menú sigue siendo útil. Cuándo no
 * se abre en `coser` lo dice `elIzquierdoAbreElMenu`.
 */
export const MODOS_CON_SU_PROPIO_CLIC: Readonly<Record<Modo, boolean>> = {
  orbitar: false,
  trazar: false,
  mover: false,
  senalar: false,
  separar: false,
  pinzar: false,
  perforar: true,
  coser: false,
  fijar: true,
  disecar: false,
  reducir: false,
  modelar: true,
  elevar: true,
  enclavar: true,
  info: true,
}

/**
 * ¿Abre el clic izquierdo el menú de lo puesto en el paciente que tiene debajo, en vez de lo que haría el modo? (P-013,
 * pedido 7). Los modos de `MODOS_CON_SU_PROPIO_CLIC` nunca; y `coser` tampoco mientras haya con qué coser: con el cierre de
 * un clic armado o un instrumento en la mano (el portaagujas con su hilo, la tijera, el extractor de corchetes, el drenaje).
 *
 * Se vio al cerrar la herida sobre la placa del peroné (P-019 E2): la fascia y la piel se cierran justo encima de la placa,
 * el clic caía sobre ella y abría «Retirar la placa» en vez de picar el punto o cerrar. El clic derecho sigue abriendo el
 * menú en todos los modos: es el gesto para pedirlo sin que el modo lo pise.
 */
export function elIzquierdoAbreElMenu(modo: Modo, mano: { cierreArmado: boolean; instrumentoEnLaMano: boolean }): boolean {
  if (MODOS_CON_SU_PROPIO_CLIC[modo]) return false
  if (modo === 'coser' && (mano.cierreArmado || mano.instrumentoEnLaMano)) return false
  return true
}

/** Lo que hay puesto, como lo ve el menú. */
export type ObjetoPuesto =
  | {
      tipo: 'separador'
      id: number
      nombre: string
      plano: PlanoDelObjeto
      /** El Hohmann: se apoya en el hueso y no cambia de plano. */
      palanca: boolean
      aperturaMm: number
      maximoMm: number
      instrumentoId: string
    }
  | { tipo: 'pinza-de-piel'; id: number; alturaMm: number }
  | { tipo: 'pinza-de-reduccion'; id: number; nombre: string; pieza: string }
  | {
      tipo: 'placa'
      nombre: string
      fijada: boolean
      agujeros: number
      /** Los tornillos de sus agujeros: los que se van con ella. */
      tornillos: number
      /** Los que no son de sus agujeros —el de tracción y cualquiera de trayectoria libre, los de bloqueo de un clavo— y se quedan (D-478). */
      quedan?: number
    }
  | {
      tipo: 'tornillo'
      /** La clave con que lo guarda la escena: el agujero de la placa, o un número negativo. */
      id: number
      /** El agujero de la placa (desde 0), o `null` si va por la trayectoria o por el clavo. */
      agujero: number | null
      libre: boolean
      deClavo: string | null
      largoMm: number
      diametroMm: number
      bloqueado: boolean
    }
  | { tipo: 'aguja'; numero: number; total: number }
  | { tipo: 'clavo'; nombre: string }
  | { tipo: 'injerto' }

/** Lo que se puede hacer con él. */
export type AccionDelObjeto =
  | { id: 'mover'; etiqueta: string; ayuda: string }
  /** A qué plano blando llevarlo: al hueso solo va el Hohmann, que no cambia de plano. */
  | { id: 'plano'; etiqueta: string; plano: Exclude<PlanoDelObjeto, 'hueso'> }
  | { id: 'apertura'; etiqueta: string; valorMm: number; maximoMm: number }
  | { id: 'levantar'; etiqueta: string; valorMm: number; maximoMm: number }
  | { id: 'soltar-la-fijacion'; etiqueta: string }
  | { id: 'cambiar'; etiqueta: string; unidad: 'mm' | 'agujeros'; opciones: readonly OpcionDeCambio[] }
  | { id: 'quitar-el-enclavado'; etiqueta: string }
  | { id: 'retirar-todas'; etiqueta: string }
  | { id: 'retirar'; etiqueta: string; pregunta: string | null }

export interface OpcionDeCambio {
  valor: number
  etiqueta: string
  actual: boolean
  /** La que dice el medidor, si se midió. */
  sugerida: boolean
}

/** Lo que el menú necesita saber de fuera del objeto. */
export interface ContextoDelMenu {
  /** Los planos que tienen herida abierta: un separador solo se lleva a uno de ellos. */
  planosConHerida: readonly PlanoDelObjeto[]
  /** La serie de largos del tornillo, para ofrecer otros. */
  serieDelTornillo?: SerieDeLargos | null
  /** El largo que pidió el medidor en ese orificio, si se midió. */
  sugeridoMm?: number | null
  /** Las cantidades de agujeros que se pueden pedir para la placa; vacío si su sistema no se conoce. */
  agujerosPosibles?: readonly number[]
  /** La altura máxima a que una pinza levanta la piel. */
  alturaMaximaDeLaPinzaMm?: number
}

const PROFUNDIDAD: Readonly<Record<PlanoDelObjeto, number>> = { piel: 0, fascia: 1, musculo: 2, hueso: 3 }
const EN_EL_PLANO: Readonly<Record<PlanoDelObjeto, string>> = {
  piel: 'a la piel',
  fascia: 'a la fascia',
  musculo: 'al músculo',
  hueso: 'al hueso',
}

/** El nombre con que el menú lo encabeza y la lista «En uso» lo muestra. */
export function nombreDelObjeto(o: ObjetoPuesto): string {
  switch (o.tipo) {
    case 'separador':
      return o.nombre
    case 'pinza-de-piel':
      return `Pinza de piel ${o.id}`
    case 'pinza-de-reduccion':
      return o.nombre
    case 'placa':
      return o.nombre
    case 'tornillo': {
      const donde = o.deClavo ? `de bloqueo ${o.deClavo}` : o.libre ? 'de la trayectoria' : `del agujero ${(o.agujero ?? 0) + 1}`
      return `Tornillo ${donde} · ${String(o.diametroMm).replace('.', ',')} × ${o.largoMm} mm`
    }
    case 'aguja':
      return `Aguja de Kirschner ${o.numero}`
    case 'clavo':
      return o.nombre
    case 'injerto':
      return 'Injerto óseo'
  }
}

/**
 * Los largos que se ofrecen para cambiar un tornillo: los de su serie alrededor del que tiene, cuatro a cada lado, y el
 * que pidió el medidor aunque quede fuera. Más de nueve no caben en una fila y obligan a leer; el que se busca casi
 * siempre está a dos pasos del puesto.
 */
export function largosParaCambiar(actualMm: number, serie: SerieDeLargos, sugeridoMm?: number | null): OpcionDeCambio[] {
  const valores = new Set<number>()
  for (let i = -4; i <= 4; i++) {
    const v = actualMm + i * serie.pasoMm
    if (v >= serie.minimoMm - 1e-6 && v <= serie.maximoMm + 1e-6) valores.add(Math.round(v * 10) / 10)
  }
  if (sugeridoMm && sugeridoMm >= serie.minimoMm && sugeridoMm <= serie.maximoMm) valores.add(sugeridoMm)
  return [...valores]
    .sort((a, b) => a - b)
    .map((valor) => ({
      valor,
      etiqueta: `${String(valor).replace('.', ',')} mm`,
      actual: Math.abs(valor - actualMm) < 1e-6,
      sugerida: !!sugeridoMm && Math.abs(valor - sugeridoMm) < 1e-6,
    }))
}

/**
 * Cuántos de los tornillos puestos son de los agujeros de la placa y cuántos no (D-478). Quitar la placa se lleva los
 * primeros y deja los otros: el tornillo de tracción de una oblicua, perpendicular al trazo, se pone antes de la placa y es
 * lo que ella protege; retirarla es deshacer lo segundo y no lo primero. Los de bloqueo de un clavo tampoco son suyos.
 */
export function tornillosDeLaPlaca(tornillos: readonly { libre?: boolean; deClavo?: string | null }[]): { propios: number; quedan: number } {
  const quedan = tornillos.filter((t) => t.libre || t.deClavo).length
  return { propios: tornillos.length - quedan, quedan }
}

/** Lo que se queda al retirar la placa, dicho para la pregunta y para el registro; vacío si no queda nada. */
export function loQueSeQueda(quedan: number | undefined): string {
  if (!quedan) return ''
  return quedan === 1
    ? ' Se queda el tornillo de trayectoria libre (el de tracción).'
    : ` Se quedan los ${quedan} tornillos de trayectoria libre (los de tracción).`
}

/**
 * La línea del registro cuando se retira la placa: qué se fue con ella y qué se quedó. Es lo que dice la consola al
 * retirarla y al cambiarla, para que nadie busque el tornillo de tracción creyendo que se fue (D-478).
 */
export function textoDeLaPlacaRetirada(o: Extract<ObjetoPuesto, { tipo: 'placa' }>): string {
  const con = o.tornillos === 0 ? '' : o.tornillos === 1 ? ' con su tornillo' : ` con sus ${o.tornillos} tornillos`
  return `Placa retirada${con}.${loQueSeQueda(o.quedan)}`
}

/**
 * Lo que ofrece cada cosa puesta, en el orden en que se lee. **«Retirar» va siempre, y al final** (Cristóbal: «siempre
 * debe aparecer la de retirar»): al final para que la mano lo encuentre siempre en el mismo sitio, y no arriba, donde un
 * clic de más saca lo que se quería ajustar.
 */
export function accionesDelObjeto(o: ObjetoPuesto, c: ContextoDelMenu): AccionDelObjeto[] {
  const acciones: AccionDelObjeto[] = []
  switch (o.tipo) {
    case 'separador': {
      acciones.push({
        id: 'mover',
        etiqueta: 'Mover en este mismo plano',
        ayuda: 'Queda en la mano, con su apertura; un clic junto al borde lo deja. Esc lo devuelve.',
      })
      if (!o.palanca) {
        // El que está más hondo primero: «profundizar» es lo que más se pide al ir llegando al hueso.
        const otros = c.planosConHerida
          .filter((p): p is Exclude<PlanoDelObjeto, 'hueso'> => p !== o.plano && p !== 'hueso')
          .sort((a, b) => PROFUNDIDAD[b] - PROFUNDIDAD[a])
        for (const plano of otros) {
          const verbo = PROFUNDIDAD[plano] > PROFUNDIDAD[o.plano] ? 'Profundizar' : 'Subir'
          acciones.push({ id: 'plano', etiqueta: `${verbo}: ${EN_EL_PLANO[plano]}`, plano })
        }
      }
      acciones.push({ id: 'apertura', etiqueta: o.palanca ? 'Palanca' : 'Apertura', valorMm: o.aperturaMm, maximoMm: o.maximoMm })
      acciones.push({ id: 'retirar', etiqueta: 'Retirar del campo', pregunta: null })
      break
    }
    case 'pinza-de-piel':
      acciones.push({ id: 'levantar', etiqueta: 'Levantar la piel', valorMm: o.alturaMm, maximoMm: c.alturaMaximaDeLaPinzaMm ?? 10 })
      acciones.push({ id: 'retirar', etiqueta: 'Retirar (soltar la piel)', pregunta: null })
      break
    case 'pinza-de-reduccion':
      acciones.push({ id: 'retirar', etiqueta: 'Retirar (soltar la pinza)', pregunta: null })
      break
    case 'placa': {
      if (o.fijada && o.tornillos === 0) acciones.push({ id: 'soltar-la-fijacion', etiqueta: 'Soltar la fijación para moverla' })
      const posibles = c.agujerosPosibles ?? []
      if (posibles.length > 0) {
        acciones.push({
          id: 'cambiar',
          etiqueta: 'Cambiar por otra de',
          unidad: 'agujeros',
          opciones: posibles.map((n) => ({ valor: n, etiqueta: `${n}`, actual: n === o.agujeros, sugerida: false })),
        })
      }
      acciones.push({
        id: 'retirar',
        etiqueta: 'Retirar la placa',
        pregunta: o.tornillos > 0 ? `Se quitan también ${o.tornillos === 1 ? 'su tornillo' : `sus ${o.tornillos} tornillos`}.${loQueSeQueda(o.quedan)}` : null,
      })
      break
    }
    case 'tornillo': {
      if (c.serieDelTornillo) {
        acciones.push({ id: 'cambiar', etiqueta: 'Cambiar por otro de', unidad: 'mm', opciones: largosParaCambiar(o.largoMm, c.serieDelTornillo, c.sugeridoMm) })
      }
      acciones.push({ id: 'retirar', etiqueta: 'Retirar el tornillo', pregunta: null })
      break
    }
    case 'aguja':
      if (o.total > 1) acciones.push({ id: 'retirar-todas', etiqueta: `Retirar las ${o.total} agujas` })
      acciones.push({ id: 'retirar', etiqueta: 'Retirar esta aguja', pregunta: null })
      break
    case 'clavo':
      acciones.push({ id: 'quitar-el-enclavado', etiqueta: 'Quitar todo el enclavado (guía, arco y clavo)' })
      acciones.push({ id: 'retirar', etiqueta: 'Retirar el clavo', pregunta: null })
      break
    case 'injerto':
      acciones.push({ id: 'retirar', etiqueta: 'Retirar el injerto', pregunta: null })
      break
  }
  return acciones
}

/**
 * Lo que la consola sabe de lo puesto, por los avisos del lienzo. Va con formas mínimas y no con los tipos del lienzo para
 * que esto se pruebe sin three: cada campo es lo que ya trae su estado (`EstadoDeLosSeparadores`, `EstadoDeLaFijacion`…).
 */
export interface LoPuestoEnLaConsola {
  separadores?: {
    lista: readonly { id: number; nombre: string; tipo: string; plano: PlanoDelObjeto; aperturaMm: number; maximoMm: number; instrumentoId: string }[]
  } | null
  pellizcos?: { lista: readonly { id: number; alturaMm: number }[] } | null
  pinzasDeReduccion?: { pinzas: readonly { id: number; nombre: string; pieza: string }[] } | null
  fijacion?: {
    placa: { nombre: string; agujeros: number; fijada?: boolean } | null
    tornillos: readonly { agujero: number; libre?: boolean; deClavo?: string; largoMm: number; diametroMm: number; bloqueado: boolean }[]
  } | null
  alambres?: { lista: readonly { numero: number }[] } | null
  clavo?: { diametroMm: number; largoMm: number } | null
  injerto?: object | null
}

/**
 * Lo que hay puesto, en el orden en que se mira el campo: lo que separa y sostiene, lo que fija, y lo que rellena. Es la
 * lista «En uso» y de ella sale el objeto del menú abierto, para que el menú diga siempre lo de ahora (la apertura que
 * cambia mientras se arrastra el deslizador) y se cierre solo si lo que muestra deja de estar.
 *
 * La separación roma no entra: son las ramas de la tijera abiertas en el plano, no un instrumento que se deja puesto.
 */
export function objetosPuestos(p: LoPuestoEnLaConsola): ObjetoPuesto[] {
  const lista: ObjetoPuesto[] = []
  for (const s of p.separadores?.lista ?? []) {
    if (s.tipo === 'roma') continue
    lista.push({
      tipo: 'separador',
      id: s.id,
      nombre: s.nombre,
      plano: s.plano,
      palanca: s.tipo === 'palanca',
      aperturaMm: s.aperturaMm,
      maximoMm: s.maximoMm,
      instrumentoId: s.instrumentoId,
    })
  }
  for (const q of p.pellizcos?.lista ?? []) lista.push({ tipo: 'pinza-de-piel', id: q.id, alturaMm: q.alturaMm })
  for (const q of p.pinzasDeReduccion?.pinzas ?? []) lista.push({ tipo: 'pinza-de-reduccion', id: q.id, nombre: q.nombre, pieza: q.pieza })
  const f = p.fijacion
  // Solo los tornillos de sus agujeros cuentan para la placa: «Retirar la placa» deja el de tracción y los de trayectoria libre
  // (`quitarLaPlacaYSusTornillos`, D-478), y la pregunta tiene que decir los que de verdad se van y los que se quedan.
  if (f?.placa) {
    const { propios, quedan } = tornillosDeLaPlaca(f.tornillos)
    lista.push({ tipo: 'placa', nombre: f.placa.nombre, fijada: !!f.placa.fijada, agujeros: f.placa.agujeros, tornillos: propios, quedan })
  }
  for (const t of f?.tornillos ?? []) {
    lista.push({
      tipo: 'tornillo',
      id: t.agujero,
      agujero: t.libre || t.deClavo ? null : t.agujero,
      libre: !!t.libre,
      deClavo: t.deClavo ?? null,
      largoMm: t.largoMm,
      diametroMm: t.diametroMm,
      bloqueado: t.bloqueado,
    })
  }
  const agujas = p.alambres?.lista ?? []
  for (const a of agujas) lista.push({ tipo: 'aguja', numero: a.numero, total: agujas.length })
  if (p.clavo) {
    const coma = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')
    lista.push({ tipo: 'clavo', nombre: `Clavo endomedular · Ø ${coma(p.clavo.diametroMm)} × ${Math.round(p.clavo.largoMm)} mm` })
  }
  if (p.injerto) lista.push({ tipo: 'injerto' })
  return lista
}

/** La clave estable de un objeto puesto: para la lista «En uso» y para saber si el menú abierto sigue existiendo. */
export function claveDelObjeto(o: ObjetoPuesto): string {
  switch (o.tipo) {
    case 'separador':
    case 'pinza-de-piel':
    case 'pinza-de-reduccion':
    case 'tornillo':
      return `${o.tipo}:${o.id}`
    case 'aguja':
      return `aguja:${o.numero}`
    default:
      return o.tipo
  }
}
