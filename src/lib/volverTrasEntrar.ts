/**
 * Dónde estaba quien va a entrar, para devolverlo ahí (D-506).
 *
 * La sesión dura ocho horas y una cuenta tiene una sola a la vez, así que entrar
 * de nuevo con una ficha delante es de todos los días. Se caía en el inicio, y
 * había que volver a buscarla.
 *
 * En `sessionStorage` y no en la dirección (`/entrar?volver=…`): un parámetro lo
 * escribe cualquiera en un enlace y acaba en los registros del camino; esto solo
 * lo escribe esta pestaña, se borra al usarlo y se va con ella. Se comprueba
 * igual, porque a lo guardado en el navegador no se le cree sin mirar.
 */

const CLAVE = 'traumahub:volver'

/** Pasado este rato ya no es «seguir donde estaba», y en un equipo del servicio puede ser otra persona. */
const VIGENCIA_MS = 60 * 60 * 1000

/** Una dirección de dentro de la plataforma, sin el prefijo: lo que entiende `router.push`. */
const DE_DENTRO =
  /^\/(biblioteca|tecnica-ao|examen-fisico|imagenes|simulador|planificacion|equipo)(\/[\w-]+)*(\?[\w%&=.,+-]*)?(#[\w-]*)?$/

export const esDireccionDeDentro = (valor: unknown): valor is string =>
  typeof valor === 'string' && valor.length <= 300 && DE_DENTRO.test(valor)

export function recordarDonde(direccion: string, ahora = Date.now()): void {
  if (!esDireccionDeDentro(direccion)) return
  try {
    window.sessionStorage.setItem(CLAVE, JSON.stringify({ direccion, ahora }))
  } catch {
    // Sin almacenamiento se entra al inicio, como antes.
  }
}

export function olvidarDonde(): void {
  try {
    window.sessionStorage.removeItem(CLAVE)
  } catch {
    // Nada guardado que olvidar.
  }
}

/** La dirección recordada, una sola vez. `null` si no hay, si es vieja o si no es de dentro. */
export function sacarDonde(ahora = Date.now()): string | null {
  try {
    const crudo = window.sessionStorage.getItem(CLAVE)
    olvidarDonde()
    const guardado = JSON.parse(crudo ?? 'null') as { direccion?: unknown; ahora?: unknown } | null
    if (typeof guardado?.ahora !== 'number' || ahora - guardado.ahora > VIGENCIA_MS) return null
    return esDireccionDeDentro(guardado.direccion) ? guardado.direccion : null
  } catch {
    return null
  }
}
