import type { Payload, Where } from 'payload'
import type { EstadoDeRevision } from '@/lib/revision'

/**
 * La lista de «Por revisar», contada y paginada.
 *
 * Antes se leían de una vez las 1000 más antiguas y la pestaña contaba el largo
 * de esa lista: con 2671 fichas en la cola de Contabo, la bandeja decía «1000
 * fichas en esta vista» mientras el Resumen y la barra lateral decían 2671, y las
 * 1671 más nuevas no salían hasta resolver las de delante. Nada avisaba de que
 * faltaban.
 *
 * **Por qué en tramos.** El orden de la bandeja no es una columna: primero lo
 * devuelto —alguien espera esa corrección—, dentro de eso lo asignado a quien
 * mira, y después de lo más antiguo a lo más nuevo. Ese orden se hacía en
 * memoria sobre la lista entera, y con una página no se puede: la página 3
 * tiene que saber cuántas hay delante de ella. Así que la cola se parte en los
 * tramos de ese orden —devueltas suyas, devueltas del resto, pendientes suyas,
 * pendientes del resto—, cada uno se cuenta en la base y cada uno sí está
 * ordenado por una columna. Con las cuentas se sabe qué trozo de qué tramo cae
 * en cada página. Se intentó antes ordenar por `estado` en la base, que pone
 * «devuelta» delante por orden alfabético, pero separa «en revisión» de
 * «pendiente», que la bandeja trata igual, y no sabe nada de «asignada a mí».
 */

/** Las filas de cada página: con 200 la tabla aún se recorre y la página no pesa. */
export const FICHAS_POR_PAGINA = 200

// El mismo orden que tenía la bandeja: lo devuelto antes, y pendiente y en
// revisión juntos, porque las dos esperan a un revisor.
const PRIORIDAD: Record<EstadoDeRevision, number> = {
  devuelta: 0,
  pendiente: 1,
  'en-revision': 1,
  lista: 2,
  publicada: 3,
}

export interface Tramo {
  estados: EstadoDeRevision[]
  /** `true`, las asignadas a quien mira; `false`, las de cualquier otro o de nadie. */
  suyas: boolean
}

/** Los tramos de una vista, en el orden en que salen en la bandeja. */
export function tramosDeLaVista(estados: readonly EstadoDeRevision[], soloSuyas: boolean): Tramo[] {
  const grupos = new Map<number, EstadoDeRevision[]>()
  for (const estado of estados) grupos.set(PRIORIDAD[estado], [...(grupos.get(PRIORIDAD[estado]) ?? []), estado])
  return [...grupos.keys()]
    .sort((a, b) => a - b)
    .flatMap((p) => {
      const delGrupo = grupos.get(p)!
      return soloSuyas
        ? [{ estados: delGrupo, suyas: true }]
        : [
            { estados: delGrupo, suyas: true },
            { estados: delGrupo, suyas: false },
          ]
    })
}

export interface Trozo {
  /** El índice del tramo en la lista de tramos. */
  tramo: number
  /** Cuántas filas de ese tramo se saltan. */
  desde: number
  /** Cuántas se leen. */
  cuantas: number
}

/**
 * Qué filas de qué tramo caen en una página, sabiendo cuántas tiene cada tramo.
 * La página empieza en 1; una fuera de rango no trae nada, y quien llama la
 * acota antes con `paginasDe`.
 */
export function trozosDeLaPagina(cuentas: readonly number[], pagina: number, porPagina: number): Trozo[] {
  let saltar = (pagina - 1) * porPagina
  let faltan = porPagina
  const trozos: Trozo[] = []
  cuentas.forEach((total, tramo) => {
    if (faltan <= 0) return
    if (saltar >= total) {
      saltar -= total
      return
    }
    const cuantas = Math.min(total - saltar, faltan)
    trozos.push({ tramo, desde: saltar, cuantas })
    faltan -= cuantas
    saltar = 0
  })
  return trozos
}

/** Cuántas páginas hacen falta: una al menos, para que la vacía también sea la página 1. */
export const paginasDe = (total: number, porPagina: number) => Math.max(1, Math.ceil(total / porPagina))

/** La página pedida en la dirección, acotada a las que hay: `?pagina=99` lleva a la última. */
export function paginaPedida(valor: unknown, paginas: number): number {
  const n = Number.parseInt(typeof valor === 'string' ? valor : '', 10)
  return Number.isFinite(n) ? Math.min(Math.max(1, n), paginas) : 1
}

/** El filtro de un tramo: sus módulos, sus estados y de quién es. */
export function filtroDelTramo(modulos: readonly string[], tramo: Tramo, usuarioId: string): Where {
  return {
    and: [
      { coleccion: { in: [...modulos] } },
      { estado: { in: tramo.estados } },
      tramo.suyas
        ? { asignadaA: { equals: usuarioId } }
        : // `not_equals` se vuelve un `<>` en SQL, y `<>` con NULL no es
          // verdadero: sin la segunda rama, las que no tienen a nadie asignado
          // no saldrían en ningún tramo.
          { or: [{ asignadaA: { not_equals: usuarioId } }, { asignadaA: { exists: false } }] },
    ],
  }
}

export interface ColaLeida<F> {
  filas: F[]
  /** Las fichas de la vista entera, no solo de esta página. */
  total: number
  /** De ellas, las asignadas a quien mira. */
  suyas: number
  pagina: number
  paginas: number
  /** La posición de la primera fila de la página en la vista, contando desde 1. */
  primera: number
}

/**
 * Lee una página de la vista. `select` se pasa tal cual a cada consulta.
 *
 * Cada trozo se lee con `page` y `limit`, porque Payload no deja pedir un
 * desplazamiento suelto: un trozo que empieza a media página de su tramo cae
 * entre dos páginas de su mismo tamaño, y se leen las dos.
 */
export async function leerColaDeRevision<F = Record<string, unknown>>(
  payload: Payload,
  opciones: {
    modulos: readonly string[]
    estados: readonly EstadoDeRevision[]
    usuarioId: string
    soloSuyas: boolean
    pagina: unknown
    porPagina?: number
    select?: Record<string, true>
  },
): Promise<ColaLeida<F>> {
  const porPagina = opciones.porPagina ?? FICHAS_POR_PAGINA
  const tramos = tramosDeLaVista(opciones.estados, opciones.soloSuyas)
  const filtros = tramos.map((t) => filtroDelTramo(opciones.modulos, t, opciones.usuarioId))
  const cuentas = await Promise.all(
    filtros.map((where) =>
      payload.count({ collection: 'revisiones', where, overrideAccess: true }).then((c) => c.totalDocs),
    ),
  )
  const total = cuentas.reduce((a, b) => a + b, 0)
  const suyas = cuentas.reduce((a, c, i) => a + (tramos[i].suyas ? c : 0), 0)
  const paginas = paginasDe(total, porPagina)
  const pagina = paginaPedida(opciones.pagina, paginas)

  const leerPagina = (where: Where, page: number, limit: number) =>
    payload
      .find({
        collection: 'revisiones',
        where,
        page,
        limit,
        depth: 1,
        // El `id` desempata dos fichas que llegaron en el mismo lote con la misma
        // hora: sin él, una podría salir en dos páginas y otra en ninguna.
        sort: ['createdAt', 'id'],
        overrideAccess: true,
        pagination: false,
        ...(opciones.select ? { select: opciones.select } : {}),
      })
      .then((r) => r.docs as unknown as F[])

  const leidos = await Promise.all(
    trozosDeLaPagina(cuentas, pagina, porPagina).map(async ({ tramo, desde, cuantas }) => {
      const page = Math.floor(desde / cuantas) + 1
      const inicio = (page - 1) * cuantas
      const partes = [leerPagina(filtros[tramo], page, cuantas)]
      if (desde > inicio) partes.push(leerPagina(filtros[tramo], page + 1, cuantas))
      return (await Promise.all(partes)).flat().slice(desde - inicio, desde - inicio + cuantas)
    }),
  )

  return { filas: leidos.flat(), total, suyas, pagina, paginas, primera: (pagina - 1) * porPagina + 1 }
}
