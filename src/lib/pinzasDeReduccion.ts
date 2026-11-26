/**
 * Lo que hace cada pinza de reducción, y lo que sostiene la reducción mientras se fija (P-017 E13).
 *
 * Hasta E13 las tres pinzas —la de puntas (Weber), la de bola y la de Verbrugge— hacían lo mismo: agarraban un trozo y lo dejaban
 * mover con el menú o arrastrándolo, y al soltarlas el trozo se quedaba donde estuviera. En el pabellón son tres herramientas
 * distintas, y lo que enseñan está justo en la diferencia:
 *
 * - **La Weber** se clava con una punta a cada lado del foco, perpendicular al plano de fractura, y al cerrarla **aprieta**: junta
 *   los dos trozos a lo largo de la línea entre sus puntas. No separa nada —es una pinza— ni corrige un giro. Mientras está cerrada
 *   sostiene lo ganado (AO Surgery Reference, fractura oblicua del cúbito con tornillo de tracción y placa: la pinza se queda puesta
 *   mientras se pone el tornillo y se retira después). Una revisión de técnica (PMC11111237) añade que una segunda pinza
 *   perpendicular a la primera asegura la reducción.
 * - **La de bola** empuja: la esfera reparte la fuerza para no hundir una cortical fina, y su espiga impide que resbale (gSource,
 *   «Ball Spike»). Solo traslada, y solo hacia dentro del hueso: no tira ni gira.
 * - **La de Verbrugge** sujeta la placa contra el hueso: un gancho abraza el hueso por el lado contrario y la otra rama aprieta la
 *   placa (US9642641B2). Sin ella, la placa sin tornillos **se corre** cuando la broca empieza a morder la cortical.
 *
 * Y lo que la sostiene al soltar la pinza: un tornillo o una placa que bloquee el foco (`focoBloqueado`, `fijacion.ts`), una aguja de
 * Kirschner que lo cruce —que no comprime, pero sostiene hasta la fijación definitiva (AO, principios de las agujas K)— u otra
 * pinza cerrada. Sin ninguna de las tres, **la reducción se pierde**: el trozo vuelve a donde estaba antes de ponerla.
 *
 * Supuesto por validar con el equipo (va en `BITACORA.md` con la decisión): cuánto se corre una placa sin sujetar,
 * `CORRIMIENTO_SIN_SUJETAR_MM`. Es un orden de magnitud —el de un agujero oval de una DCP—, no una medida.
 *
 * Es puro y sin three: se prueba con números. Los vectores van en milímetros, en los ejes de la escena.
 */

export type V3 = [number, number, number]

const punto = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const largo = (a: V3) => Math.hypot(a[0], a[1], a[2])
const por = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k]
const menos = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const unitario = (a: V3): V3 | null => {
  const l = largo(a)
  return l > 1e-9 ? por(a, 1 / l) : null
}
const coma = (n: number) => n.toFixed(1).replace('.', ',')

/** Cuánto se corre una placa sin sujetar al perforar su primer agujero, en mm. Supuesto: ver la cabecera. */
export const CORRIMIENTO_SIN_SUJETAR_MM = 2

/** Por debajo de esto, lo que cierra una pinza no se cuenta: es el error de apoyar las puntas, no reducción. */
const CIERRE_QUE_CUENTA_MM = 0.1

export interface CierreDeLaWeber {
  /** Lo que queda del desplazamiento del trozo después de cerrar, en mm. */
  residuoMm: V3
  /** Cuánto cerró a lo largo de su línea, en mm; 0 si no tenía nada que cerrar. */
  cerradoMm: number
  texto: string
}

/**
 * Cierra la Weber sobre un trozo desplazado `residuoMm` de su sitio reducido. `haciaLaOtraPunta` va de la punta clavada en ese
 * trozo a la clavada en el otro: hacia ahí tira la pinza al cerrar.
 *
 * Quita del residuo su componente a lo largo de esa línea, **solo si el trozo se ha apartado** de la otra punta: si se ha metido
 * hacia ella —acabalgado, impactado—, la pinza no lo saca, porque aprieta y no separa. Lo que no está en su línea no lo toca: por
 * eso la Weber se pone perpendicular al plano de fractura, y lo que no corrija lo corrige otra pinza o el menú antes de cerrar.
 */
export function cerrarLaWeber(residuoMm: V3, haciaLaOtraPunta: V3): CierreDeLaWeber {
  const u = unitario(haciaLaOtraPunta)
  if (!u) return { residuoMm: [...residuoMm], cerradoMm: 0, texto: 'Las dos puntas están en el mismo sitio: la pinza no tiene nada que cerrar.' }
  const alLargo = punto(residuoMm, u)
  // Negativo: el trozo está más lejos de la otra punta que en su sitio. Eso es lo que cierra la pinza.
  if (alLargo >= -CIERRE_QUE_CUENTA_MM) {
    return {
      residuoMm: [...residuoMm],
      cerradoMm: 0,
      texto:
        alLargo > CIERRE_QUE_CUENTA_MM
          ? 'La Weber aprieta, no separa: el trozo ya está metido hacia el otro a lo largo de su línea. Sepárelo antes con el menú, o ponga la pinza en otra dirección.'
          : 'La Weber cerrada: a lo largo de su línea no había separación. Sostiene el trozo donde está.',
    }
  }
  const queda = menos(residuoMm, por(u, alLargo))
  const resto = largo(queda)
  return {
    residuoMm: queda,
    cerradoMm: -alLargo,
    texto:
      `La Weber cerró ${coma(-alLargo)} mm a lo largo de su línea y sostiene la reducción.` +
      (resto >= 1
        ? ` Quedan ${coma(resto)} mm fuera de su línea: una pinza solo cierra en la dirección de sus puntas; póngala perpendicular al trazo o corrija el resto antes de cerrarla.`
        : ''),
  }
}

/**
 * Lo que mueve la pinza de bola cuando se le pide `pedidoMm`: solo lo que empuja hacia dentro del hueso por donde apoya
 * (`haciaDentro`), que es lo único que puede hacer una esfera. `perdidoMm` es lo que se pidió y no hizo: el que tiraba o iba de lado.
 */
export function empujarConLaBola(pedidoMm: V3, haciaDentro: V3): { movimientoMm: V3; perdidoMm: number } {
  const n = unitario(haciaDentro)
  if (!n) return { movimientoMm: [0, 0, 0], perdidoMm: largo(pedidoMm) }
  const empuje = Math.max(0, punto(pedidoMm, n))
  const movimientoMm = por(n, empuje)
  return { movimientoMm, perdidoMm: largo(menos(pedidoMm, movimientoMm)) }
}

/** Lo que hay puesto que sostenga la reducción aparte de la pinza que se suelta. */
export interface LoQueSostiene {
  /** Otras pinzas cerradas sobre el mismo foco. */
  otrasPinzasCerradas: number
  /** Agujas de Kirschner puestas que cruzan el foco. */
  alambresQueCruzan: number
  /** Si la fijación ya bloquea el foco (`focoBloqueado`): un tornillo que lo cruza, la placa con tornillos a los dos lados… */
  focoBloqueado: boolean
}

/** Al soltar una pinza que sostenía la reducción: si se pierde o no, y lo que se le dice a quien opera. */
export function alSoltarLaPinza(s: LoQueSostiene): { sePierde: boolean; texto: string } {
  if (s.focoBloqueado) return { sePierde: false, texto: 'Pinza retirada: la fijación ya sostiene el foco y la reducción no se mueve.' }
  if (s.alambresQueCruzan > 0) {
    return {
      sePierde: false,
      texto:
        'Pinza retirada: la aguja de Kirschner que cruza el foco sostiene la reducción. Sostiene, no comprime; falta la fijación definitiva.',
    }
  }
  if (s.otrasPinzasCerradas > 0) return { sePierde: false, texto: 'Pinza retirada: la otra pinza sigue cerrada y sostiene la reducción.' }
  return {
    sePierde: true,
    texto:
      'Pinza retirada sin nada que sostuviera la reducción: el trozo vuelve a donde estaba antes de ponerla. Antes de soltarla, fije (un tornillo de tracción, una aguja que cruce el foco) o deje otra pinza puesta.',
  }
}

/**
 * Cuánto se corre la placa al perforar: nada si la sujeta la Verbrugge o si ya lleva un tornillo —que la ancla—, ni la segunda vez:
 * la placa se corre cuando la broca muerde por primera vez sin nada que la tenga, y después ya está donde quedó.
 */
export function corrimientoDeLaPlacaAlPerforar(s: { sujetaConVerbrugge: boolean; tornillosEnLaPlaca: number; yaSeCorrio: boolean }): {
  mm: number
  texto: string | null
} {
  if (s.sujetaConVerbrugge || s.tornillosEnLaPlaca > 0 || s.yaSeCorrio) return { mm: 0, texto: null }
  return {
    mm: CORRIMIENTO_SIN_SUJETAR_MM,
    texto: `La placa no estaba sujeta: al morder la broca se corrió ${coma(CORRIMIENTO_SIN_SUJETAR_MM)} mm a lo largo del hueso. Antes del primer agujero se sujeta contra el hueso, con la Verbrugge o con una pinza.`,
  }
}

/** Una aguja cruza el foco si atraviesa al menos dos trozos distintos de hueso. */
export function alambreCruzaElFoco(trozos: readonly string[]): boolean {
  return new Set(trozos).size >= 2
}

/** Por qué no se deja mover un trozo, o `null` si nada lo sostiene. */
export function porQueNoSeMueve(s: { weberCerrada: boolean; alambresQueCruzan: number }): string | null {
  if (s.weberCerrada) return 'La Weber cerrada sostiene este trozo: para moverlo, suéltela (un clic en ella abre su menú).'
  if (s.alambresQueCruzan > 0) return 'Una aguja de Kirschner cruza el foco y fija este trozo: para moverlo, quítela.'
  return null
}

/**
 * La apertura de una pinza que deja sus puntas a `objetivoMm` una de otra, buscada por bisección sobre `medir` —la distancia entre
 * las puntas con la pinza abierta tantos grados—, que se supone creciente. Se mide sobre el modelo y no con una fórmula: la forma de
 * las mandíbulas la decide el dibujo de Blender, y una fórmula dejaría de valer al primer cambio. `alcanza` es `false` si ni abierta
 * del todo llega: la pinza queda abierta al máximo.
 */
export function buscarLaApertura(objetivoMm: number, medir: (grados: number) => number, maximoGrados: number): { grados: number; alcanza: boolean } {
  if (objetivoMm <= medir(0)) return { grados: 0, alcanza: true }
  if (medir(maximoGrados) < objetivoMm) return { grados: maximoGrados, alcanza: false }
  let bajo = 0
  let alto = maximoGrados
  for (let i = 0; i < 30; i++) {
    const medio = (bajo + alto) / 2
    if (medir(medio) < objetivoMm) bajo = medio
    else alto = medio
  }
  return { grados: (bajo + alto) / 2, alcanza: true }
}
