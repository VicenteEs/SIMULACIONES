import { unstable_isUnrecognizedActionError, unstable_rethrow } from 'next/navigation'
import { pareceCorteDeRed } from './guardadoAutomatico'

/**
 * Una acción de servidor que no llega, contada como una que contestó que no.
 *
 * Las acciones devuelven sus fallos (`accion()`, en `guardias.ts`), y las
 * pantallas los enseñan. Pero si se corta la red, o si el servidor se actualizó
 * con la página abierta, no hay respuesta que leer: la llamada **lanza**. Dentro
 * de `startTransition` eso no se queda en la consola: React lo sube al límite de
 * error más cercano, y la página entera se cambia por «Algo se rompió», con lo
 * que se estuviera escribiendo dentro. Con «Salir», que vive en la plantilla,
 * desaparecía hasta la barra (D-505).
 *
 * Envuelve la llamada y no la transición: así el código de después sigue igual,
 * con su `if (!r.exito)` y su aviso en el sitio de siempre.
 *
 * Lo que Next lanza para mandar a otra página no es un fallo y se deja pasar.
 */

export interface SinRespuesta {
  exito: false
  mensaje: string
  datos?: undefined
}

/** La página es de antes de una actualización: reintentar da lo mismo hasta recargarla. */
export const MENSAJE_DE_PAGINA_VIEJA =
  'La plataforma se actualizó mientras tenía esta página abierta. Copie lo que haya escrito, recargue la página y vuelva a intentarlo.'

export const MENSAJE_DE_CORTE =
  'No hubo respuesta: parece que se cortó la conexión. Revise su red y vuelva a intentarlo.'

/** Llegó al servidor y falló allí. Next tapa el motivo en producción, así que no se inventa uno. */
export const MENSAJE_DE_FALLO_DEL_SERVIDOR = 'El servidor no pudo completarlo. Vuelva a intentarlo en un momento.'

export function mensajeSinRespuesta(fallo: unknown, enLinea: boolean): string {
  if (unstable_isUnrecognizedActionError(fallo)) return MENSAJE_DE_PAGINA_VIEJA
  return pareceCorteDeRed(fallo, enLinea) ? MENSAJE_DE_CORTE : MENSAJE_DE_FALLO_DEL_SERVIDOR
}

export async function sinCorte<R>(llamada: Promise<R>): Promise<R | SinRespuesta> {
  try {
    return await llamada
  } catch (fallo) {
    unstable_rethrow(fallo)
    console.error('[accion] sin respuesta:', fallo)
    return { exito: false, mensaje: mensajeSinRespuesta(fallo, typeof navigator === 'undefined' || navigator.onLine) }
  }
}
