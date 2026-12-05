/**
 * Un índice para los rayos del simulador (D-482).
 *
 * Saber qué hay bajo el cursor, dónde apoya la punta de un tornillo o a qué hondura está el hueso es lanzar un rayo, y
 * three lo resuelve preguntándole a **todos** los triángulos de cada malla. La pierna tiene 238.000: un solo rayo cuesta
 * 5 ms, y mover el bisturí lanza varios por cada movimiento del ratón. En el computador del doctor que validaba la
 * página, con el procesador cuatro veces más lento, eso solo ya se comía el cuadro entero.
 *
 * El índice (`three-mesh-bvh`) no decide si el rayo toca: solo dice **qué triángulos vale la pena preguntar**. La
 * pregunta se la sigue haciendo three a cada uno, acotando `drawRange` a ese triángulo. Se hace así y no con el rayo que
 * trae la biblioteca porque de este modo el golpe es el mismo objeto, con los mismos campos y en el mismo orden que sin
 * índice, y no hay nada que revisar en las decenas de sitios que leen esos golpes.
 *
 * `indirect` no es opcional: sin él la biblioteca **reordena los triángulos de la malla** para su comodidad, y los cortes,
 * las tapas y el registro de la sesión los nombran por su número.
 */

import * as THREE from 'three'
import { MeshBVH, type MeshBVHOptions } from 'three-mesh-bvh'

/** Por debajo de esto preguntarles a todos cuesta menos que mantener el índice. */
export const TRIANGULOS_PARA_INDEXAR = 2000

/**
 * Cuántos rayos tiene que recibir una malla antes de indexarla. Cada corte estrena mallas, y muchas no llegan a recibir
 * ni un rayo antes del corte siguiente: indexarlas todas sería pagar 20 ms por corte para nada.
 */
const RAYOS_ANTES_DE_INDEXAR = 2

/** `indirect` y `resolveTriangleIndex` están en el manual de la biblioteca y no en sus tipos (0.8.3). */
type Arbol = MeshBVH & { resolveTriangleIndex: (i: number) => number }
const OPCIONES: MeshBVHOptions & { indirect: boolean } = { indirect: true, setBoundingBox: false }

interface Indice {
  arbol: Arbol | null
  /** Lo que se miró al armarlo: si cambia algo de esto, los triángulos son otros y el árbol no sirve. */
  indice: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | null
  versionDelIndice: number
  cantidad: number
  /** Si solo cambió esto, los triángulos son los mismos en otro sitio, y basta con ajustarles las cajas. */
  posicion: THREE.BufferAttribute | THREE.InterleavedBufferAttribute
  versionDeLaPosicion: number
  rayos: number
  pedido: boolean
}

const INDICES = new WeakMap<THREE.BufferGeometry, Indice>()

const versionDe = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | null): number =>
  !a ? 0 : 'data' in a ? a.data.version : a.version

const cantidadDeTriangulos = (g: THREE.BufferGeometry): number => {
  const elementos = g.index ? g.index.count : (g.attributes.position?.count ?? 0)
  return Math.floor(elementos / 3)
}

/** El apunte de la geometría, puesto al día. No arma el árbol: de eso se encarga `armarElIndice`. */
function apunteDe(g: THREE.BufferGeometry): Indice {
  const posicion = g.attributes.position as THREE.BufferAttribute
  const cantidad = g.index ? g.index.count : posicion.count
  const versionDelIndice = versionDe(g.index)
  const guardado = INDICES.get(g)
  if (guardado && guardado.indice === g.index && guardado.versionDelIndice === versionDelIndice && guardado.cantidad === cantidad) {
    const versionDeLaPosicion = versionDe(posicion)
    if (guardado.posicion !== posicion || guardado.versionDeLaPosicion !== versionDeLaPosicion) {
      // La piel que se abulta o se aparta mueve los mismos triángulos: ajustar las cajas es diez veces más barato que
      // armar el árbol otra vez, y un poco menos apretado, que aquí da igual.
      guardado.arbol?.refit()
      guardado.posicion = posicion
      guardado.versionDeLaPosicion = versionDeLaPosicion
    }
    return guardado
  }
  const nuevo: Indice = {
    arbol: null,
    indice: g.index,
    versionDelIndice,
    cantidad,
    posicion,
    versionDeLaPosicion: versionDe(posicion),
    rayos: 0,
    pedido: false,
  }
  INDICES.set(g, nuevo)
  return nuevo
}

/** Arma el árbol de una geometría ahora mismo. Cuesta unos 20 ms en la piel de la pierna: de ahí que se haga en los ratos libres. */
export function armarElIndice(g: THREE.BufferGeometry): void {
  if (!g.attributes.position || cantidadDeTriangulos(g) < TRIANGULOS_PARA_INDEXAR) return
  const apunte = apunteDe(g)
  if (apunte.arbol) return
  // `setBoundingBox: false`: three mira `boundingBox` antes de cada rayo y no la recalcula cuando la forma cambia. A la malla
  // que no la trae —las que deja un corte— no se le pone una, que quedaría vieja y se comería los golpes de la piel abultada.
  apunte.arbol = new MeshBVH(g, OPCIONES) as Arbol
}

const pendientes: THREE.BufferGeometry[] = []
let esperando = false

/**
 * Lo más que espera una malla a que haya un rato libre. Con el ratón moviéndose en un equipo lento no lo hay nunca —cada
 * movimiento lanza los rayos que el índice vendría a aliviar—, y con un segundo de espera el paseo del bisturí entero se
 * hacía sin índice.
 */
const ESPERA_MAXIMA_MS = 60

const enUnRatoLibre = (f: () => void): void => {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(f, { timeout: ESPERA_MAXIMA_MS })
  else setTimeout(f, 0)
}

/** Lo que se arma de una vez antes de devolver el hilo. Las mallas de la pierna juntas son 100 ms: justo la pausa que se quiere evitar. */
const TURNO_MS = 8

function armarLoPendiente(): void {
  esperando = false
  const alEmpezar = performance.now()
  while (pendientes.length && performance.now() - alEmpezar < TURNO_MS) armarElIndice(pendientes.shift()!)
  if (pendientes.length) pedirUnRato()
}

function pedirUnRato(): void {
  if (esperando) return
  esperando = true
  enUnRatoLibre(armarLoPendiente)
}

/** Encarga el índice de todo lo que cuelga de ahí, para que el primer movimiento del ratón ya lo encuentre. */
export function encargarElIndice(raiz: THREE.Object3D): void {
  raiz.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh && m.geometry?.attributes.position && cantidadDeTriangulos(m.geometry) >= TRIANGULOS_PARA_INDEXAR) pendientes.push(m.geometry)
  })
  if (pendientes.length) pedirUnRato()
}

const inversa = new THREE.Matrix4()
const rayoLocal = new THREE.Ray()
const esfera = new THREE.Sphere()
const caja = new THREE.Box3()

const rayoDeThree = THREE.Mesh.prototype.raycast

/** El rayo de una malla: los mismos golpes de siempre, preguntando solo a los triángulos por donde pasa. */
function rayoConIndice(this: THREE.Mesh, lanzador: THREE.Raycaster, golpes: THREE.Intersection[]): void {
  const g = this.geometry
  // Lo que se deforma en la tarjeta (esqueleto, morfos) no está donde dice la geometría: ahí el árbol mentiría.
  const seDeforma = 'isSkinnedMesh' in this || (g.morphAttributes?.position?.length ?? 0) > 0
  if (this.material === undefined || !g.attributes.position || seDeforma || cantidadDeTriangulos(g) < TRIANGULOS_PARA_INDEXAR) {
    rayoDeThree.call(this, lanzador, golpes)
    return
  }
  // Las mismas dos puertas que pone three, antes de gastar nada en el índice: casi todas las mallas quedan fuera aquí.
  if (g.boundingSphere === null) g.computeBoundingSphere()
  esfera.copy(g.boundingSphere!).applyMatrix4(this.matrixWorld)
  if (!lanzador.ray.intersectsSphere(esfera)) return

  const apunte = apunteDe(g)
  if (!apunte.arbol) {
    apunte.rayos++
    if (apunte.rayos >= RAYOS_ANTES_DE_INDEXAR && !apunte.pedido) {
      apunte.pedido = true
      pendientes.push(g)
      pedirUnRato()
    }
    rayoDeThree.call(this, lanzador, golpes)
    return
  }

  rayoLocal.copy(lanzador.ray).applyMatrix4(inversa.copy(this.matrixWorld).invert())
  const arbol = apunte.arbol
  const radio = g.boundingSphere!.radius
  const candidatos: number[] = []
  arbol.shapecast({
    intersectsBounds: (b) => {
      // Un pelo de margen: un triángulo plano sobre un eje tiene una caja sin grosor, y el redondeo la dejaría pasar de largo.
      caja.copy(b).expandByScalar(radio * 1e-6)
      return rayoLocal.intersectsBox(caja)
    },
    intersectsRange: (desde, cuantos) => {
      for (let i = desde; i < desde + cuantos; i++) candidatos.push(arbol.resolveTriangleIndex(i))
      return false
    },
  })
  if (candidatos.length === 0) return
  // En el orden de la malla, que es en el que los encuentra three: con dos golpes a la misma distancia —el borde común de
  // dos triángulos— gana el primero, y tiene que seguir ganando el mismo.
  candidatos.sort((a, b) => a - b)

  const { start, count } = g.drawRange
  const fin = start + count
  try {
    for (let i = 0; i < candidatos.length; ) {
      let j = i + 1
      while (j < candidatos.length && candidatos[j] === candidatos[j - 1] + 1) j++
      const desde = Math.max(start, candidatos[i] * 3)
      const hasta = Math.min(fin, (candidatos[j - 1] + 1) * 3)
      if (hasta > desde) {
        g.drawRange.start = desde
        g.drawRange.count = hasta - desde
        rayoDeThree.call(this, lanzador, golpes)
      }
      i = j
    }
  } finally {
    g.drawRange.start = start
    g.drawRange.count = count
  }
}

/**
 * Pone el índice a todas las mallas de three, una sola vez por página. Va al prototipo y no malla por malla porque los
 * cortes, los implantes y las copias crean mallas sin parar, y una que se olvidara seguiría igual de lenta sin avisar. Las
 * que ya renunciaron a los rayos con `raycast = () => {}` siguen renunciando: lo propio manda sobre el prototipo.
 */
export function instalarElIndiceDeRayos(): void {
  if (THREE.Mesh.prototype.raycast !== rayoConIndice) THREE.Mesh.prototype.raycast = rayoConIndice
}

/** Deja los rayos como los trae three. Solo para comparar en las pruebas. */
export function quitarElIndiceDeRayos(): void {
  THREE.Mesh.prototype.raycast = rayoDeThree
}
