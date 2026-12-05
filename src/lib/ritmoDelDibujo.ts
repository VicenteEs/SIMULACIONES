/**
 * Cuánto detalle se dibuja mientras algo se mueve, según lo que da la tarjeta (D-488).
 *
 * El lienzo pide todo lo que la pantalla tiene, y en un portátil a pantalla completa son millón y medio de puntos por cuadro:
 * la gráfica integrada de un equipo bueno da 29 cuadros por segundo al girar la pierna, y la de uno de pabellón, diez. El
 * detalle no se baja a ojo ni por el nombre de la tarjeta: se mide lo que tarda de verdad.
 *
 * Dos reglas:
 *
 * - **Solo mientras se mueve.** En cuanto la vista se queda quieta se repite el cuadro con toda la nitidez. Lo que se mira con
 *   detenimiento —una reducción, el apoyo de una placa— se mira quieto, y ahí no se pierde nada.
 * - **Solo con la cámara.** El tiempo se mide en los cuadros en que no cambió nada más: en los de un corte el que tarda es el
 *   procesador, y bajarle los puntos a la imagen no lo alivia.
 */

export interface DetalleDelDibujo {
  /** Por cuánto se multiplica la resolución, en cada lado. */
  factor: number
  /** El sombreado de los rincones. Es lo último que se quita: quitarlo se ve más que bajar los puntos. */
  oclusion: boolean
}

export const DETALLES: readonly DetalleDelDibujo[] = [
  { factor: 1, oclusion: true },
  { factor: 0.8, oclusion: true },
  { factor: 0.65, oclusion: true },
  { factor: 0.65, oclusion: false },
  { factor: 0.5, oclusion: false },
]

/** Más despacio que esto (40 por segundo) el giro deja de seguir a la mano. */
const CUADRO_LENTO_MS = 25
/** Cuántos cuadros seguidos se miran antes de decidir: uno lento suelto no dice nada. */
const CUADROS_POR_DECISION = 16
/** Dos dibujos más separados que esto no son un movimiento: cada uno se hace con todo el detalle. */
const SEGUIDO_MS = 250
/** Cuánto se espera quieto antes de repetir el cuadro nítido. */
const REPOSO_MS = 160

export interface RitmoDelDibujo {
  /**
   * Se llama en cada cuadro del navegador, haya o no algo que dibujar. Lo que tarda en llegar el cuadro **siguiente** a un
   * dibujo es lo que costó el dibujo. El tiempo de un dibujo a otro no sirve: girando despacio, el ratón manda pocos, y un
   * equipo desocupado parecía lento.
   */
  cuadro(ahora: number): void
  /** Se llama antes de cada dibujo: dice con cuánto detalle hacerlo. `soloCamara`: no cambió nada más que la vista. */
  detalle(ahora: number, soloCamara: boolean): DetalleDelDibujo
  /** Se llama cuando no hay nada que dibujar: ¿el último cuadro quedó a medio detalle y ya toca repetirlo? */
  faltaNitidez(ahora: number): boolean
  /** Ese cuadro ya se repitió entero. */
  quieto(): void
  /** El lienzo cambió de tamaño: lo medido ya no vale. */
  reiniciar(): void
}

export function crearRitmoDelDibujo(): RitmoDelDibujo {
  let nivel = 0
  let tiempos: number[] = []
  let ultimoCuadro = -Infinity
  let ultimoDibujo = -Infinity
  let midiendo = false
  let aMedias = false
  /** Lo que tardaba con todo el detalle, para saber si bajarlo sirvió de algo. */
  let alPrincipio = 0
  let rendido = false

  const decidir = () => {
    // La media y no la mediana: la pantalla redondea cada cuadro a su refresco, y una tarjeta que tarda 18 ms da cuadros de 17 y
    // de 33. Con la mediana parecía de 33 y se le quitaba el doble de lo que le sobraba. Sin los dos peores, que son tirones.
    const limpios = [...tiempos].sort((a, b) => a - b).slice(0, -2)
    const media = limpios.reduce((suma, t) => suma + t, 0) / limpios.length
    tiempos = []
    if (media <= CUADRO_LENTO_MS) return
    if (nivel === 0) alPrincipio = media
    if (nivel < DETALLES.length - 1) nivel++
    else if (media > alPrincipio * 0.85) {
      // Al mínimo y tarda lo mismo: no es la tarjeta. Es una pantalla de 30 Hz, o el portátil ahorrando batería. Se devuelve todo.
      nivel = 0
      rendido = true
    }
  }

  return {
    cuadro(ahora) {
      if (midiendo && !rendido) {
        tiempos.push(ahora - ultimoCuadro)
        if (tiempos.length >= CUADROS_POR_DECISION) decidir()
      }
      midiendo = false
      ultimoCuadro = ahora
    },
    detalle(ahora, soloCamara) {
      const seguido = ahora - ultimoDibujo < SEGUIDO_MS
      if (!seguido) tiempos = []
      midiendo = seguido && soloCamara
      ultimoDibujo = ahora
      const elegido = DETALLES[seguido ? nivel : 0]
      aMedias = elegido !== DETALLES[0]
      return elegido
    },
    faltaNitidez: (ahora) => aMedias && ahora - ultimoDibujo >= REPOSO_MS,
    quieto() {
      aMedias = false
    },
    reiniciar() {
      nivel = 0
      tiempos = []
      midiendo = false
      rendido = false
      ultimoDibujo = -Infinity
    },
  }
}
