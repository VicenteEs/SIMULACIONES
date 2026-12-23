/**
 * Cómo se entienden la casilla «Marcar como leída» de la cabecera y el botón del final de la lectura (D-499).
 *
 * Son dos controles de la misma marca en sitios distintos de la página, y escribe uno solo: `RastreadorActividad`, que ya
 * sabía hacerlo —moverse antes de que conteste el servidor y volver a su sitio si la escritura falla—. El botón del final
 * se lo pide con un aviso de la ventana y se entera del resultado con otro. Así no hay dos escrituras de la misma fila ni
 * dos estados que puedan decir cosas distintas.
 *
 * Por avisos y no subiendo el estado a un padre: la cabecera la pinta el servidor y el final vive dentro de las pestañas,
 * que son otro componente de cliente. No tienen un padre de cliente en común, y crearlo sería meter la ficha entera en él.
 */

const PEDIR = 'traumahub:pedir-lectura'
const CAMBIO = 'traumahub:cambio-de-lectura'

interface Ficha {
  coleccion: string
  documentoId: string
}

const esLaMisma = (a: Ficha, b: Ficha): boolean =>
  a.coleccion === b.coleccion && String(a.documentoId) === String(b.documentoId)

/** Lo que hace el botón del final: pedir que se cambie la marca. */
export function pedirCambioDeLectura(ficha: Ficha): void {
  window.dispatchEvent(new CustomEvent(PEDIR, { detail: ficha }))
}

/** Lo que hace la casilla: contar cómo quedó la marca. */
export function contarCambioDeLectura(ficha: Ficha, leida: boolean): void {
  window.dispatchEvent(new CustomEvent(CAMBIO, { detail: { ...ficha, leida } }))
}

/** Escucha los pedidos para esta ficha. Devuelve cómo dejar de escuchar. */
export function alPedirCambioDeLectura(ficha: Ficha, hacer: () => void): () => void {
  const oir = (e: Event) => {
    if (esLaMisma((e as CustomEvent<Ficha>).detail, ficha)) hacer()
  }
  window.addEventListener(PEDIR, oir)
  return () => window.removeEventListener(PEDIR, oir)
}

/** Escucha los cambios de esta ficha. Devuelve cómo dejar de escuchar. */
export function alCambiarLaLectura(ficha: Ficha, hacer: (leida: boolean) => void): () => void {
  const oir = (e: Event) => {
    const detalle = (e as CustomEvent<Ficha & { leida: boolean }>).detail
    if (esLaMisma(detalle, ficha)) hacer(detalle.leida)
  }
  window.addEventListener(CAMBIO, oir)
  return () => window.removeEventListener(CAMBIO, oir)
}
