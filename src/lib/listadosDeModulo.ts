/**
 * Lo que comparten los listados de los módulos: cuántas fichas piden, cuántas pintan de una vez y qué recuerdan al volver
 * de una ficha (D-498).
 *
 * Sin importaciones, para que lo use igual la página de servidor que el componente de cliente.
 */

/**
 * Cuántas fichas trae un listado de la base.
 *
 * Eran 500 en la biblioteca y 200 en los otros tres, escritos cuando un módulo tenía decenas. Con las 1.773 patologías y
 * las 711 técnicas que trajo la ingesta, quien escribe veía «500 fichas» como si fueran todas, y como el buscador filtra
 * en el navegador sobre lo que llegó, las demás no se encontraban ni por su nombre.
 *
 * No es un número que se espere alcanzar: es un techo para que una colección desbocada no se coma la memoria. Y si se
 * alcanza, `AvisoDeListadoCortado` lo dice en la página en vez de presentar la parte como el todo.
 */
export const TOPE_DEL_LISTADO = 5_000

/**
 * Cuántas tarjetas se pintan de una vez.
 *
 * Quinientas tarjetas con su figura eran 2 MB de página. El filtro sigue trabajando sobre la lista entera, que ya está en
 * el navegador; lo que va por tandas es solo pintarla. Múltiplo de dos, de tres y de cuatro, para que la rejilla no
 * termine nunca en una fila a medias.
 */
export const FICHAS_POR_TANDA = 48

/** El campo de `history.state` donde se guarda. Con nombre propio: Next escribe los suyos en el mismo objeto. */
export const CAMPO_DE_LA_VISTA = 'vistaDelListado'

/** Cómo estaba el listado al salir de él: cada campo es un texto, y `mostradas` cuántas tarjetas había a la vista. */
export interface VistaDelListado {
  filtros: Record<string, string>
  mostradas: number
}

/**
 * La vista guardada en un `history.state`, o `null` si no hay ninguna que valga.
 *
 * Desconfía de lo que lee: ese objeto sobrevive a un despliegue —la pestaña sigue abierta con lo que guardó la versión
 * anterior— y lo pueden escribir otros.
 */
export function vistaGuardada(estado: unknown): VistaDelListado | null {
  if (!estado || typeof estado !== 'object') return null
  const cruda = (estado as Record<string, unknown>)[CAMPO_DE_LA_VISTA]
  if (!cruda || typeof cruda !== 'object') return null
  const { filtros, mostradas } = cruda as Record<string, unknown>
  if (!filtros || typeof filtros !== 'object' || Array.isArray(filtros)) return null
  const limpios = Object.fromEntries(
    Object.entries(filtros).filter((par): par is [string, string] => typeof par[1] === 'string'),
  )
  const cuantas = typeof mostradas === 'number' && Number.isFinite(mostradas) ? Math.floor(mostradas) : 0
  return { filtros: limpios, mostradas: Math.min(Math.max(cuantas, FICHAS_POR_TANDA), TOPE_DEL_LISTADO) }
}
