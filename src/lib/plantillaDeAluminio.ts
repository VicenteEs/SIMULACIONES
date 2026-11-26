import type { ContornoDeLaPlaca, Doblez } from './contornoDeLaPlaca'

/**
 * La plantilla de aluminio (P-017 E14, pedido del dueño: «la plantilla puesta sobre el hueso copia su contorno; al modelar la placa, la consola
 * dice la diferencia por tramo»).
 *
 * De verdad es una tira de aluminio blando, sin resorte, con los orificios de la placa al mismo paso. Se aprieta con los dedos sobre el hueso,
 * donde irá la placa, y se queda con su forma. Después se dobla la placa con el alicate y las grifas, tramo a tramo y empezando por un extremo,
 * mirándola contra la plantilla hasta que calzan. Hasta E14 la plantilla del simulador no hacía nada: la consola decía «todavía no copia el
 * contorno del hueso» y la placa se doblaba a ojo.
 *
 * Aquí está lo que se puede probar sin lienzo:
 *
 * - **Copiar el hueso** (`copiarElHueso`). La escena apoya la plantilla recta como una placa y mide, en cada celda de su cara de abajo, cuánto
 *   queda hasta el hueso (`asientoDeLaPlaca.ts`). Con esas holguras se aprieta, tramo a tramo entre dos puentes, como se aprieta con el pulgar
 *   (`tramosDeLaPlantilla`): cada tramo sube a lo largo y se ladea a lo ancho lo que el hueso le obliga para apoyarse. La diferencia entre un
 *   tramo y el siguiente es el doblez de ese puente: la flexión, por lo que cambia la subida, y la torsión, por lo que cambia el ladeo. Es el mismo contorno con que la mesa de modelado dobla las placas (`contornoDeLaPlaca.ts`), así
 *   que la plantilla se dibuja doblada con el mismo código y se compara con la placa en las mismas unidades.
 * - **Compararla con la placa** (`compararConLaPlantilla`): en cada puente de la plantilla, lo que la plantilla se dobla ahí menos lo que la
 *   placa se dobló cerca. Lo que pase de `TOLERANCIA_DEL_CALCE_GRADOS` se dice: «faltan 6° de flexión a 39 mm».
 *
 * Lo que no copia: la curva **en el plano** de la placa, hacia un lado (la que la guía de AO dobla primero, con las ranuras del alicate). El
 * contorno de la mesa no la tiene todavía, y en la diáfisis de la tibia, que es donde se moldea, casi no hace falta.
 */

/** Lo que se midió del hueso bajo la plantilla recta apoyada: la holgura de cada celda de su cara de abajo. */
export interface HuesoBajoLaPlantilla {
  /** En mm, fila a fila (la fila `j` a lo largo, la columna `i` a lo ancho, en `j * columnas + i`); `NaN` sin hueso debajo. */
  holgurasMm: ArrayLike<number>
  /** Dónde cae cada fila a lo largo (la `s` del contorno, en mm desde el centro) y cada columna a lo ancho (la `u`, en mm). */
  sMm: readonly number[]
  uMm: readonly number[]
}

/** Un tramo de la plantilla entre dos puentes, con lo que el hueso sube a lo largo y se ladea a lo ancho bajo él. */
export interface TramoDeLaPlantilla {
  desdeMm: number
  hastaMm: number
  /** Cuánto sube el hueso a lo largo del tramo (hacia la cara de arriba), en grados; `null` si bajo el tramo no hay hueso que medir. */
  subidaGrados: number | null
  /** Cuánto sube el hueso hacia el lado +u, en grados; `null` igual que la subida. */
  ladeoGrados: number | null
}

/**
 * Por debajo de esto un tramo no tiene hueso que medir. Una celda mide 2 mm a lo largo y la quinta parte del ancho, así que un tramo de 13 mm
 * entero tiene unas treinta.
 */
const CELDAS_MINIMAS = 4

/**
 * Lo que puede faltar o sobrar en un puente para que la placa siga calzando con la plantilla, en grados. El alicate y las grifas de la mesa
 * doblan de grado en grado, así que con un grado de margen siempre se puede llegar. Es una propuesta para que la corrija el traumatólogo:
 * ningún texto da un número, solo que la placa se mire contra la plantilla hasta que calce.
 */
export const TOLERANCIA_DEL_CALCE_GRADOS = 1

const GRADOS = 180 / Math.PI

/**
 * Redondea a la décima: el contorno se lee en grados con una cifra, y más decimales solo serían el ruido de la malla del hueso. El `|| 0` quita
 * el cero negativo, que en un doblez se leería «−0°».
 */
const decima = (x: number) => Math.round(x * 10) / 10 || 0

/** Las pendientes (alto por mm) del plano más cercano a unas celdas `(s, u, altura)`; `null` la que no se puede medir. */
function planoPorMinimosCuadrados(celdas: readonly [number, number, number][]): { aLoLargo: number | null; aLoAncho: number | null } {
  const n = celdas.length
  const sm = celdas.reduce((a, c) => a + c[0], 0) / n
  const um = celdas.reduce((a, c) => a + c[1], 0) / n
  const hm = celdas.reduce((a, c) => a + c[2], 0) / n
  let ss = 0
  let su = 0
  let uu = 0
  let sh = 0
  let uh = 0
  for (const [s, u, h] of celdas) {
    const ds = s - sm
    const du = u - um
    const dh = h - hm
    ss += ds * ds
    su += ds * du
    uu += du * du
    sh += ds * dh
    uh += du * dh
  }
  // Con una sola fila no hay subida que medir; con una sola columna, no hay ladeo.
  if (ss < 1e-9) return { aLoLargo: null, aLoAncho: uu < 1e-9 ? null : uh / uu }
  const det = ss * uu - su * su
  if (uu < 1e-9 || Math.abs(det) < 1e-9 * ss * uu) return { aLoLargo: sh / ss, aLoAncho: null }
  return { aLoLargo: (sh * uu - uh * su) / det, aLoAncho: (uh * ss - sh * su) / det }
}

/**
 * Cuánto puede inclinarse un tramo apretado en `centro` sin dejar de apoyar ahí. `perfil` es el hueso visto de lado: (posición, altura) a lo
 * largo de una dirección. Devuelve el intervalo de pendientes (alto por mm) con que el tramo, puesto encima, se sostiene en `centro`; un
 * extremo infinito es que por ese lado nada lo para.
 *
 * Es la envolvente de arriba del perfil —lo que toca una regla puesta encima— mirada en `centro`. Si `centro` cae en mitad de uno de sus
 * lados, la pendiente es la de ese lado y no hay otra: apretado ahí, el tramo se apoya en los dos extremos del lado. Si cae en uno de sus
 * vértices, cualquiera entre la del lado de la derecha y la de la izquierda, porque el tramo se mece sobre él.
 *
 * `null` si no hay postura que medir: todo el hueso queda a un lado de `centro` —apretado ahí, el tramo se vuelca sin que nada lo pare— o el
 * tramo se mece hacia los dos lados sin tope, como sobre un solo punto.
 */
function pendientesQueApoyan(perfil: readonly [number, number][], centro: number): [number, number] | null {
  const CASI = 1e-6
  // De dos puntos en la misma posición cuenta el más alto: es el que toca.
  const ordenados = [...perfil].sort((a, b) => a[0] - b[0] || b[1] - a[1]).filter((p, k, t) => k === 0 || p[0] - t[k - 1][0] > CASI)
  const envolvente: [number, number][] = []
  for (const p of ordenados) {
    while (envolvente.length >= 2) {
      const o = envolvente[envolvente.length - 2]
      const a = envolvente[envolvente.length - 1]
      // `a` queda por debajo de la recta que va de `o` a `p`, o sobre ella: la regla no lo toca.
      if ((a[0] - o[0]) * (p[1] - o[1]) - (a[1] - o[1]) * (p[0] - o[0]) >= 0) envolvente.pop()
      else break
    }
    envolvente.push(p)
  }
  const n = envolvente.length
  if (n === 0 || centro < envolvente[0][0] - CASI || centro > envolvente[n - 1][0] + CASI) return null
  const pendiente = (a: [number, number], b: [number, number]) => (b[1] - a[1]) / (b[0] - a[0])
  for (let k = 0; k < n; k++) {
    if (Math.abs(envolvente[k][0] - centro) <= CASI) {
      const izquierda = k > 0 ? pendiente(envolvente[k - 1], envolvente[k]) : Infinity
      const derecha = k + 1 < n ? pendiente(envolvente[k], envolvente[k + 1]) : -Infinity
      return derecha === -Infinity && izquierda === Infinity ? null : [derecha, izquierda]
    }
    if (k + 1 < n && envolvente[k][0] < centro && centro < envolvente[k + 1][0]) {
      const m = pendiente(envolvente[k], envolvente[k + 1])
      return [m, m]
    }
  }
  return null
}

/**
 * Lo que se deja sin mirar a cada lado de un puente, en mm, al apretar el tramo que gira en él. Ahí la plantilla se está doblando y no es del
 * tramo; y con la holgura de la malla, de una décima, una celda a un milímetro del puente torcería el tramo 6°. A 4 mm, menos de 1,5°.
 */
const ZONA_DEL_PUENTE_MM = 4

/**
 * Lo más que se dobla la plantilla en un puente al apretarla, en grados. Donde el hueso se aparta más —el extremo que queda en el aire sobre
 * el foco de fractura, o pasado el final del hueso— nadie la apretaría hasta allí: se deja en el tope y sigue sin tocar.
 */
const TOPE_DEL_DOBLEZ_GRADOS = 30

/** Una postura de un tramo, en pendientes (alto por mm): lo que sube a lo largo y lo que sube hacia +u. */
interface Postura {
  subida: number
  ladeo: number
}

/**
 * Los tramos de la plantilla, de un extremo al otro, cortados en `puentesMm` (la `s` del medio de cada par de orificios, que es por donde se
 * dobla), cada uno con lo que sube y se ladea apretado contra el hueso.
 *
 * **Cómo se aprieta.** Con el pulgar, desde el medio hacia los extremos. Cada tramo es rígido —el aluminio se dobla por los puentes, donde no
 * hay orificio— y está unido al anterior por el puente.
 *
 * - El primero, el más cercano al centro que tiene hueso, se aprieta suelto en su centro: se queda como estaba apoyada la plantilla recta
 *   mientras el hueso lo deje apoyar ahí, y si no, se mece hasta apoyar (`pendientesQueApoyan`).
 * - Cada uno de los siguientes gira en el puente que lo une al anterior, a la altura que dejó aquel, hasta tocar el hueso: baja si el hueso se
 *   aparta y sube si se le mete debajo. A lo ancho se mece como el primero, y solo se tuerce lo que el hueso le obliga.
 * - Donde no hay hueso debajo —un hueco, el foco de fractura— la plantilla pasa en el aire: el tramo que vuelve a tocar se aprieta suelto, y
 *   los del hueco van en recta desde el último puente que tocó hasta él.
 *
 * Hasta el primer ensayo en la tibia del caso 2833 cada tramo se medía solo, con el plano de mínimos cuadrados de sus celdas, y la
 * diferencia entre dos tramos era el doblez. Sobre caras planas o que se curvan suave daba lo mismo, y en el hueso de verdad fallaba dos
 * veces. Lo que importa entre dos tramos no es solo cuánto cambia la inclinación, sino a qué altura llega cada uno al puente: medido suelto, el
 * último tramo, donde el hueso se aparta, se inclinaba −16° desde una altura que no era la del puente, y unido a los demás se clavaba en el
 * hueso; la plantilla doblada quedaba levantada 1,3 mm en todo lo demás, tocando el 3 % de su cara. Y sobre una cresta, donde el hueso cae a
 * un lado del tramo, el plano se ladeaba hacia la caída: de 42° a −15° de un extremo al otro, y la plantilla salía torcida 102° en total.
 *
 * `subidaGrados` y `ladeoGrados` son `null` donde no hay nada que medir (un tramo en el aire pasado el último que toca, o sin hueso a los dos
 * lados de su eje para mecerse): ahí el tramo sigue como el de al lado.
 */
export function tramosDeLaPlantilla(hueso: HuesoBajoLaPlantilla, puentesMm: readonly number[]): TramoDeLaPlantilla[] {
  if (hueso.sMm.length === 0) return []
  const extremos = [Math.min(...hueso.sMm), ...[...puentesMm].sort((a, b) => a - b), Math.max(...hueso.sMm) + 1e-6]
  const columnas = hueso.uMm.length
  const tramos: TramoDeLaPlantilla[] = []
  // Las celdas de cada tramo, como (s, u, altura): la altura es menos la holgura, porque lo que más sube es lo que menos holgura deja.
  const celdasDe: [number, number, number][][] = []
  for (let k = 0; k + 1 < extremos.length; k++) {
    const celdas: [number, number, number][] = []
    hueso.sMm.forEach((s, j) => {
      if (s < extremos[k] || s >= extremos[k + 1]) return
      for (let i = 0; i < columnas; i++) {
        const h = hueso.holgurasMm[j * columnas + i]
        if (Number.isFinite(h)) celdas.push([s, hueso.uMm[i], -h])
      }
    })
    celdasDe.push(celdas)
    tramos.push({ desdeMm: extremos[k], hastaMm: extremos[k + 1], subidaGrados: null, ladeoGrados: null })
  }
  const medio = (t: TramoDeLaPlantilla) => (t.desdeMm + t.hastaMm) / 2
  const alPrevio = (previa: number, [desde, hasta]: [number, number]) => Math.min(hasta, Math.max(desde, previa))

  // De lado, a lo largo: en cada fila toca la columna que más sube con el ladeo que lleve el tramo.
  const subidaQueApoya = (celdas: readonly [number, number, number][], ladeo: number, centro: number, previa: number) => {
    const filas = new Map<number, number>()
    for (const [s, u, h] of celdas) filas.set(s, Math.max(filas.get(s) ?? -Infinity, h - ladeo * u))
    const intervalo = pendientesQueApoyan([...filas], centro)
    return intervalo ? alPrevio(previa, intervalo) : null
  }
  // De frente, a lo ancho: en cada columna toca la fila que más sube con la subida que lleve el tramo.
  const ladeoQueApoya = (celdas: readonly [number, number, number][], subida: number, previa: number) => {
    const porColumna = new Map<number, number>()
    for (const [s, u, h] of celdas) porColumna.set(u, Math.max(porColumna.get(u) ?? -Infinity, h - subida * s))
    const intervalo = pendientesQueApoyan([...porColumna], 0)
    return intervalo ? alPrevio(previa, intervalo) : null
  }

  /**
   * Un tramo apretado suelto en su centro, viniendo de `previa`: su postura, si se midió el ladeo, y la altura a la que queda su centro.
   * `null` si a lo largo no tiene en qué apoyarse. Una cosa depende de la otra: se parte del plano de las celdas, se aprieta a lo largo, luego
   * a lo ancho, y otra vez a lo largo con ese ladeo. Sobre una cara plana las tres dan lo mismo.
   */
  const apretarSuelto = (k: number, previa: Postura) => {
    const celdas = celdasDe[k]
    if (celdas.length < CELDAS_MINIMAS) return null
    const centro = medio(tramos[k])
    const plano = planoPorMinimosCuadrados(celdas)
    const primera = subidaQueApoya(celdas, plano.aLoAncho ?? previa.ladeo, centro, previa.subida)
    const ladeoMedido = ladeoQueApoya(celdas, primera ?? plano.aLoLargo ?? previa.subida, previa.ladeo)
    const ladeo = ladeoMedido ?? previa.ladeo
    const subida = subidaQueApoya(celdas, ladeo, centro, previa.subida)
    if (subida === null) return null
    const altura = Math.max(...celdas.map(([s, u, h]) => h - subida * (s - centro) - ladeo * u))
    return { subida, ladeo, ladeoMedido: ladeoMedido !== null, altura }
  }

  /**
   * Un tramo que gira en `bisagra` (la `s` del puente y la altura a la que llega ahí el eje del anterior) hacia `sentido`: baja hasta tocar el
   * hueso, o sube si el hueso se le mete debajo, con el tope de `TOPE_DEL_DOBLEZ_GRADOS`. `null` si pasado el puente no tiene hueso debajo.
   */
  const apretarDesde = (k: number, bisagra: { s: number; altura: number }, previa: Postura, sentido: 1 | -1) => {
    const lejos = celdasDe[k].filter(([s]) => sentido * (s - bisagra.s) >= ZONA_DEL_PUENTE_MM)
    if (lejos.length < CELDAS_MINIMAS) return null
    const previo = Math.atan(previa.subida) * GRADOS
    const palanca = (ladeo: number) => {
      // Ninguna celda por encima de la plantilla: z = altura + subida·(s − puente) + ladeo·u ≥ h. Hacia +s eso es subida ≥ cada cociente, y
      // apretar es quedarse con el menor que cumple; hacia −s se da la vuelta.
      let subida = sentido > 0 ? -Infinity : Infinity
      for (const [s, u, h] of lejos) {
        const cociente = (h - bisagra.altura - ladeo * u) / (s - bisagra.s)
        subida = sentido > 0 ? Math.max(subida, cociente) : Math.min(subida, cociente)
      }
      const grados = Math.min(previo + TOPE_DEL_DOBLEZ_GRADOS, Math.max(previo - TOPE_DEL_DOBLEZ_GRADOS, Math.atan(subida) * GRADOS))
      return Math.tan(grados / GRADOS)
    }
    const primerLadeo = ladeoQueApoya(celdasDe[k], previa.subida, previa.ladeo) ?? previa.ladeo
    const ladeoMedido = ladeoQueApoya(celdasDe[k], palanca(primerLadeo), previa.ladeo)
    const ladeo = ladeoMedido ?? previa.ladeo
    return { subida: palanca(ladeo), ladeo, ladeoMedido: ladeoMedido !== null }
  }

  const poner = (k: number, subida: number, ladeo: number | null) => {
    tramos[k].subidaGrados = Math.atan(subida) * GRADOS
    tramos[k].ladeoGrados = ladeo === null ? null : Math.atan(ladeo) * GRADOS
  }

  // El primero: el más cercano al centro que se pueda apretar, partiendo de como estaba apoyada la plantilla recta.
  const porCercania = tramos.map((_, k) => k).sort((a, b) => Math.abs(medio(tramos[a])) - Math.abs(medio(tramos[b])) || a - b)
  let primero = -1
  let suelto: ReturnType<typeof apretarSuelto> = null
  for (const k of porCercania) {
    suelto = apretarSuelto(k, { subida: 0, ladeo: 0 })
    if (suelto) {
      primero = k
      break
    }
  }
  if (!suelto) return tramos
  poner(primero, suelto.subida, suelto.ladeoMedido ? suelto.ladeo : null)

  for (const sentido of [1, -1] as const) {
    const delPrimero = tramos[primero]
    const desdeElPrimero = sentido > 0 ? delPrimero.hastaMm : delPrimero.desdeMm
    let bisagra = { s: desdeElPrimero, altura: suelto.altura + suelto.subida * (desdeElPrimero - medio(delPrimero)) }
    let previa: Postura = { subida: suelto.subida, ladeo: suelto.ladeo }
    let enElAire: number[] = []
    for (let k = primero + sentido; k >= 0 && k < tramos.length; k += sentido) {
      const tramo = tramos[k]
      const lejos = sentido > 0 ? tramo.hastaMm : tramo.desdeMm
      const cerca = sentido > 0 ? tramo.desdeMm : tramo.hastaMm
      const apretado = enElAire.length === 0 ? apretarDesde(k, bisagra, previa, sentido) : null
      if (apretado) {
        poner(k, apretado.subida, apretado.ladeoMedido ? apretado.ladeo : null)
        bisagra = { s: lejos, altura: bisagra.altura + apretado.subida * (lejos - bisagra.s) }
        previa = { subida: apretado.subida, ladeo: apretado.ladeo }
        continue
      }
      // Pasado un hueco, el que vuelve a tocar se aprieta suelto, y los del hueco van en recta hasta él.
      const vuelve = enElAire.length > 0 ? apretarSuelto(k, previa) : null
      if (!vuelve) {
        enElAire.push(k)
        continue
      }
      const alturaCerca = vuelve.altura + vuelve.subida * (cerca - medio(tramo))
      const recta = (alturaCerca - bisagra.altura) / (cerca - bisagra.s)
      for (const j of enElAire) poner(j, recta, null)
      poner(k, vuelve.subida, vuelve.ladeoMedido ? vuelve.ladeo : null)
      bisagra = { s: lejos, altura: vuelve.altura + vuelve.subida * (lejos - medio(tramo)) }
      previa = { subida: vuelve.subida, ladeo: vuelve.ladeo }
      enElAire = []
    }
    // Lo que queda en el aire pasado el último que toca sigue recto: sin nada que medir, como el de al lado.
  }
  return tramos
}

/**
 * Lo que copia la plantilla apretada sobre el hueso: un doblez en cada puente, con la flexión que cambia la subida de un tramo al siguiente y
 * la torsión que cambia su ladeo. Un tramo sin postura que medir (la plantilla pasa en el aire sobre un hueco) no se dobla: sigue como venía
 * hasta el siguiente tramo que toca, y el doblez va en el puente donde vuelve a tocar. La subida y el ladeo se siguen cada uno por su lado: un
 * tramo puede tener subida que medir y no ladeo.
 *
 * Los signos son los de `contornoDeLaPlaca`: la flexión + lleva el largo hacia la cara de arriba, y la torsión + sube el lado +u. Si el hueso
 * sube a lo largo (holgura que baja), la plantilla también sube, y eso es flexión +.
 */
export function copiarElHueso(
  hueso: HuesoBajoLaPlantilla,
  puentesMm: readonly number[],
): { contorno: ContornoDeLaPlaca; tramos: TramoDeLaPlantilla[] } {
  const tramos = tramosDeLaPlantilla(hueso, puentesMm)
  const dobleces: Doblez[] = []
  let subida: number | null = null
  let ladeo: number | null = null
  for (const tramo of tramos) {
    let flexion = 0
    let torsion = 0
    if (tramo.subidaGrados !== null) {
      if (subida !== null) flexion = decima(tramo.subidaGrados - subida)
      subida = tramo.subidaGrados
    }
    if (tramo.ladeoGrados !== null) {
      if (ladeo !== null) torsion = decima(tramo.ladeoGrados - ladeo)
      ladeo = tramo.ladeoGrados
    }
    // El doblez va en el puente donde empieza este tramo: si hubo tramos sin postura entre los dos, es donde la plantilla vuelve a tocar.
    if (flexion !== 0 || torsion !== 0) dobleces.push({ sMm: tramo.desdeMm, flexionGrados: flexion, torsionGrados: torsion })
  }
  return { contorno: { dobleces, maniobras: [] }, tramos }
}

/**
 * Suma a la plantilla lo que le faltó por copiar: la escena la vuelve a apoyar ya doblada, mide otra vez, y lo que queda entre su cara y el
 * hueso es otro contorno, pequeño, en los mismos puentes. Con una sola pasada la plantilla copia el hueso desde la postura de la recta, que se
 * apoyaba en los puntos más altos; doblada, se asienta de otra manera, y la segunda pasada lo corrige.
 */
export function sumarContornos(a: ContornoDeLaPlaca, b: ContornoDeLaPlaca): ContornoDeLaPlaca {
  const porSitio = new Map<number, Doblez>()
  for (const d of [...a.dobleces, ...b.dobleces]) {
    const clave = decima(d.sMm)
    const previo = porSitio.get(clave)
    porSitio.set(clave, {
      sMm: d.sMm,
      flexionGrados: decima((previo?.flexionGrados ?? 0) + d.flexionGrados),
      torsionGrados: decima((previo?.torsionGrados ?? 0) + d.torsionGrados),
    })
  }
  const dobleces = [...porSitio.values()].filter((d) => d.flexionGrados !== 0 || d.torsionGrados !== 0).sort((x, y) => x.sMm - y.sMm)
  return { dobleces, maniobras: [] }
}

/** Lo que le falta (o le sobra) a la placa en un puente de la plantilla para calzar con ella. */
export interface DiferenciaConLaPlantilla {
  /** El puente de la plantilla, en mm desde el centro. */
  sMm: number
  /** Lo que hay que doblar ahí para llegar a la plantilla, con el signo de los botones de la mesa (+ hacia la cara de arriba). */
  flexionGrados: number
  torsionGrados: number
  /** Si la placa ya se dobló ahí más que la plantilla, hacia el mismo lado: entonces sobra, no falta. */
  sobraFlexion: boolean
  sobraTorsion: boolean
}

/**
 * Compara la placa de la mesa con la plantilla, puente a puente. Cada doblez de la placa se cuenta en el puente de la plantilla más cercano:
 * el alicate se pone entre dos orificios de la placa, y si los orificios de la placa no caen donde los de la plantilla, el doblez cae unos
 * milímetros más allá. Se miran solo los puentes que caen sobre la placa (`alcanceMm`, la mitad de su largo): la plantilla puede ser más
 * larga.
 *
 * Devuelve solo los puentes donde falta o sobra más que `TOLERANCIA_DEL_CALCE_GRADOS`; la lista vacía es que la placa calza.
 */
export function compararConLaPlantilla(
  placa: ContornoDeLaPlaca,
  plantilla: ContornoDeLaPlaca,
  puentesMm: readonly number[],
  alcanceMm: number,
): DiferenciaConLaPlantilla[] {
  if (puentesMm.length === 0) return []
  const masCercano = (s: number) => puentesMm.reduce((mejor, p) => (Math.abs(p - s) < Math.abs(mejor - s) ? p : mejor), puentesMm[0])
  const suma = (contorno: ContornoDeLaPlaca, puente: number) =>
    contorno.dobleces
      .filter((d) => masCercano(d.sMm) === puente)
      .reduce((a, d) => ({ flexion: a.flexion + d.flexionGrados, torsion: a.torsion + d.torsionGrados }), { flexion: 0, torsion: 0 })
  const sobra = (deLaPlaca: number, deLaPlantilla: number) =>
    deLaPlaca !== 0 && (deLaPlantilla === 0 || Math.sign(deLaPlaca) === Math.sign(deLaPlantilla)) && Math.abs(deLaPlaca) > Math.abs(deLaPlantilla)
  const diferencias: DiferenciaConLaPlantilla[] = []
  for (const puente of [...puentesMm].sort((a, b) => a - b)) {
    if (Math.abs(puente) > alcanceMm) continue
    const p = suma(placa, puente)
    const t = suma(plantilla, puente)
    const flexion = decima(t.flexion - p.flexion)
    const torsion = decima(t.torsion - p.torsion)
    if (Math.abs(flexion) <= TOLERANCIA_DEL_CALCE_GRADOS && Math.abs(torsion) <= TOLERANCIA_DEL_CALCE_GRADOS) continue
    diferencias.push({
      sMm: puente,
      flexionGrados: Math.abs(flexion) > TOLERANCIA_DEL_CALCE_GRADOS ? flexion : 0,
      torsionGrados: Math.abs(torsion) > TOLERANCIA_DEL_CALCE_GRADOS ? torsion : 0,
      sobraFlexion: sobra(p.flexion, t.flexion),
      sobraTorsion: sobra(p.torsion, t.torsion),
    })
  }
  return diferencias
}

const enteros = (x: number) => String(Math.round(Math.abs(x)))
const conSigno = (x: number) => (Math.round(x) > 0 ? `+${Math.round(x)}°` : `−${Math.round(-x)}°`)

/**
 * La diferencia de un puente dicha como la diría quien mira la placa contra la plantilla: «Faltan 6° de flexión a 39 mm del centro (hacia un
 * extremo): +6°». El número con signo es el que hay que pulsar en los botones de la mesa, que doblan con ese mismo signo.
 */
export function textoDeLaDiferencia(d: DiferenciaConLaPlantilla): string {
  const partes: string[] = []
  // «Falta 1°» y no «faltan 1°»: con la tolerancia de un grado, lo que pasa de ella por poco se redondea a uno.
  const verbo = (grados: number, sobra: boolean) => (sobra ? 'sobra' : 'falta') + (enteros(grados) === '1' ? '' : 'n')
  if (d.flexionGrados !== 0) partes.push(`${verbo(d.flexionGrados, d.sobraFlexion)} ${enteros(d.flexionGrados)}° de flexión (${conSigno(d.flexionGrados)})`)
  if (d.torsionGrados !== 0) partes.push(`${verbo(d.torsionGrados, d.sobraTorsion)} ${enteros(d.torsionGrados)}° de torsión (${conSigno(d.torsionGrados)})`)
  // El puente del medio cae en el centro de la caja del modelo, que no es exactamente el del contorno: en la plantilla del catálogo, a 0,07 mm.
  // Decía «a 0 mm del centro (hacia un extremo)».
  const donde = enteros(d.sMm) === '0' ? 'en el centro' : `a ${enteros(d.sMm)} mm del centro (${d.sMm > 0 ? 'hacia un extremo' : 'hacia el otro'})`
  const texto = `${partes.join(' y ')} ${donde}`
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/** Una línea para decir cómo quedó la plantilla: «8 dobleces · flexión total 14° · torsión total 9°». */
export function textoDeLaPlantilla(contorno: ContornoDeLaPlaca): string {
  if (contorno.dobleces.length === 0) return 'Recta: el hueso bajo ella no tiene curva que copiar.'
  const n = contorno.dobleces.length
  const flexion = contorno.dobleces.reduce((s, d) => s + Math.abs(d.flexionGrados), 0)
  const torsion = contorno.dobleces.reduce((s, d) => s + Math.abs(d.torsionGrados), 0)
  const partes = [`${n} ${n === 1 ? 'doblez' : 'dobleces'}`]
  if (flexion > 0) partes.push(`flexión total ${enteros(flexion)}°`)
  if (torsion > 0) partes.push(`torsión total ${enteros(torsion)}°`)
  return partes.join(' · ')
}
