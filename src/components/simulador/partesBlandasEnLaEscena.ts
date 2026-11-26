import * as THREE from 'three'
import { colocarInstrumento, labioEnLaPosicion, posarEn, soltarInstrumento, type InstrumentoColocado } from './exposicionEnLaEscena'
import { reposoVigente, sitioEnLaHerida, type HeridaEnCapa } from './heridas'
import { TOMA_DESDE_EL_ENGASTE } from '@/lib/portaagujas'
import {
  actuarSobreElPunto,
  puntosDeLaIncision,
  type AccionSobreElPunto,
  type PuntoQueSangra,
  type ResultadoSobreElPunto,
} from '@/lib/sangrado'

/**
 * Las partes blandas de P-017 E15 en la escena: los puntos que sangran, las pinzas que quedan puestas en ellos y el portaagujas
 * que monta la aguja. Las reglas —qué detiene cada punto, qué se dice— están en `src/lib/sangrado.ts` y `src/lib/portaagujas.ts`;
 * esto es el pegamento con three, aparte del lienzo para poder probarlo con piezas de verdad y sin WebGL.
 *
 * **Dónde se dibuja un punto.** En la pared de la herida de la piel, del labio que le toca, a la fracción de su largo que dice
 * la regla: junto al borde de ese labio como está ahora (`labioEnLaPosicion`). Se vuelve a posar cada vez que la herida se
 * mueve —un separador que abre, una sutura que cierra—, como las puntadas, que siguen al labio. Cada punto es una gota roja (más grande cuanto más grueso el vaso) y una mancha de sangre en
 * la piel junto al labio; coagulado, la gota queda chica y parda, y sin mancha. El que se coaguló de frente en el borde deja
 * la mancha negra de la quemadura.
 *
 * **Las pinzas puestas.** El mosquito o el Kelly que pinzan un vaso, y la pinza sin dientes que toma un punto del borde, se
 * quedan colgando de él con el mango hacia fuera de la herida, hasta que el electrobisturí coagula por ellas.
 *
 * Nada de esto es del paciente: el rayo del lienzo no lo toca (`raycast` vacío) y la fluoroscopia no lo ve (`deInterfaz`).
 * Los puntos se eligen por su sitio en la pantalla (`puntoQueSangraEn`), no por el rayo, porque una gota de un milímetro y medio
 * no se acierta.
 */

export interface MarcaDelPunto {
  gota: THREE.Mesh
  mancha: THREE.Mesh
}

export interface SangradoEnEscena {
  grupo: THREE.Group
  puntos: PuntoQueSangra[]
  marcas: Map<number, MarcaDelPunto>
  /** Las pinzas puestas en un punto, por su id. */
  pinzas: Map<number, InstrumentoColocado>
  /** Dónde está cada punto ahora, en el mundo: la gota, la normal de la piel y hacia fuera de la herida. */
  sitios: Map<number, { punto: THREE.Vector3; normal: THREE.Vector3; fuera: THREE.Vector3 }>
  /** Dónde se apoya la mancha de cada punto en la piel de ahora, hacia dónde mira esa piel y con qué apertura se midió. */
  apoyos: Map<number, { abre: number; malla: THREE.Mesh; punto: THREE.Vector3; normal: THREE.Vector3 }>
  siguiente: number
}

const RADIO_DE_LA_GOTA_MM: Record<PuntoQueSangra['tipo'], number> = { dermico: 0.9, vaso: 1.3, perforante: 1.8 }
const COLOR_DE_LA_SANGRE: Record<PuntoQueSangra['tipo'], number> = { dermico: 0xb3191b, vaso: 0x9c0d10, perforante: 0x7e0508 }
const COLOR_COAGULADO = 0x3a2519
const COLOR_DE_LA_QUEMADURA = 0x1d140f
/**
 * Lo que mide la mancha de la sangre en la piel, junto al labio, en mm: alargada a lo largo de la herida, que es por donde corre
 * la sangre que asoma, y angosta hacia fuera. Redonda, de 3,2 mm, parecía una moneda roja puesta sobre la piel. Son los semiejes
 * hasta donde se pierde del todo (`bordeDeLaMancha`): llena, se ve la mitad; con 3,4 × 1,5 quedaba escondida tras la gota.
 */
const LARGO_DE_LA_MANCHA_MM = 5
const ANCHO_DE_LA_MANCHA_MM = 2.4

const gotaComun = new THREE.SphereGeometry(1, 14, 10)
const manchaComun = new THREE.CircleGeometry(1, 20)

/**
 * El borde de la mancha, que se pierde en la piel: llena en el medio y desvaneciéndose hacia fuera, con el contorno algo
 * irregular, como la sangre que se corre. Sin él era un disco de borde neto, una pegatina roja sobre la piel. Es un mapa de
 * opacidad (three lo lee del canal verde) hecho a mano, sin lienzo del navegador: así se arma igual en las pruebas, y el
 * ruido sale de una cuenta fija y no de `Math.random`, para que cada mancha sea la misma al volver a cargar.
 */
const bordeDeLaMancha = (() => {
  const n = 64
  const datos = new Uint8Array(n * n * 4)
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * 2 - 1
      const y = ((j + 0.5) / n) * 2 - 1
      const angulo = Math.atan2(y, x)
      // El contorno: un radio que ondula un poco alrededor, con tres ondas que no se repiten igual.
      const contorno = 0.86 + 0.06 * Math.sin(3 * angulo + 0.7) + 0.04 * Math.sin(7 * angulo + 2.1) + 0.03 * Math.sin(11 * angulo)
      const r = Math.hypot(x, y) / contorno
      // Llena hasta la mitad del radio y se pierde del todo en el contorno.
      const a = r <= 0.5 ? 1 : r >= 1 ? 0 : 1 - (r - 0.5) / 0.5
      const v = Math.round(255 * a * a * (3 - 2 * a))
      const k = (j * n + i) * 4
      datos[k] = datos[k + 1] = datos[k + 2] = v
      datos[k + 3] = 255
    }
  }
  const t = new THREE.DataTexture(datos, n, n, THREE.RGBAFormat)
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
})()

function marcarDeInterfaz(o: THREE.Object3D) {
  o.traverse((x) => {
    x.userData.deInterfaz = true
    x.raycast = () => {}
  })
}

export function crearSangrado(escena: THREE.Scene): SangradoEnEscena {
  const grupo = new THREE.Group()
  grupo.name = 'sangrado'
  marcarDeInterfaz(grupo)
  escena.add(grupo)
  return { grupo, puntos: [], marcas: new Map(), pinzas: new Map(), sitios: new Map(), apoyos: new Map(), siguiente: 1 }
}

const rayoDeLaMancha = new THREE.Raycaster()

/**
 * Dónde está la piel de ahora bajo `punto`, y hacia dónde mira: el labio abierto mueve la piel del borde y la inclina hacia la
 * herida. La mancha puesta a la altura del trazo, y después de plano con la normal del trazo, quedaba medio enterrada en ella,
 * como una media luna roja. Se mira con un rayo desde arriba, solo cuando el labio cambió de apertura: el bucle de dibujo pasa
 * por aquí en cada cuadro, y un rayo contra la piel entera en cada cuadro se nota.
 */
function apoyoEnLaPiel(
  s: SangradoEnEscena,
  id: number,
  malla: THREE.Mesh,
  punto: THREE.Vector3,
  normal: THREE.Vector3,
  abre: number,
  unidadesPorMm: number,
): { punto: THREE.Vector3; normal: THREE.Vector3 } {
  const guardado = s.apoyos.get(id)
  if (guardado && guardado.malla === malla && Math.abs(guardado.abre - abre) < 0.05 * unidadesPorMm) return guardado
  rayoDeLaMancha.set(punto.clone().addScaledVector(normal, 6 * unidadesPorMm), normal.clone().negate())
  rayoDeLaMancha.far = 12 * unidadesPorMm
  malla.updateMatrixWorld()
  const golpe = rayoDeLaMancha.intersectObject(malla, false)[0]
  const haciaFuera = golpe?.face ? golpe.face.normal.clone().transformDirection(malla.matrixWorld) : normal.clone()
  // La cara puede venir con la normal al revés (la piel del atlas no siempre está bien orientada): hacia el lado del trazo.
  if (haciaFuera.dot(normal) < 0) haciaFuera.negate()
  const apoyo = { abre, malla, punto: golpe ? golpe.point.clone() : punto.clone(), normal: haciaFuera.normalize() }
  s.apoyos.set(id, apoyo)
  return apoyo
}

function crearMarca(s: SangradoEnEscena, p: PuntoQueSangra): MarcaDelPunto {
  const gota = new THREE.Mesh(gotaComun, new THREE.MeshStandardMaterial({ color: COLOR_DE_LA_SANGRE[p.tipo], roughness: 0.18, metalness: 0.05 }))
  const mancha = new THREE.Mesh(
    manchaComun,
    // Por delante de la piel en la profundidad, sin moverla: apoyada en ella, sin esto parpadea con ella al girar.
    new THREE.MeshStandardMaterial({
      color: COLOR_DE_LA_SANGRE[p.tipo],
      roughness: 0.25,
      transparent: true,
      opacity: 0.85,
      alphaMap: bordeDeLaMancha,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  )
  gota.name = `sangra_${p.id}`
  mancha.name = `mancha_${p.id}`
  marcarDeInterfaz(gota)
  marcarDeInterfaz(mancha)
  s.grupo.add(gota, mancha)
  const marca = { gota, mancha }
  s.marcas.set(p.id, marca)
  return marca
}

/** Pinta la marca según el estado del punto: roja y con mancha mientras sangra o la sostiene una pinza; parda y chica, coagulado. */
function pintarMarca(marca: MarcaDelPunto, p: PuntoQueSangra) {
  const gota = marca.gota.material as THREE.MeshStandardMaterial
  const mancha = marca.mancha.material as THREE.MeshStandardMaterial
  if (p.estado === 'coagulado') {
    gota.color.set(COLOR_COAGULADO)
    gota.roughness = 0.8
    marca.mancha.visible = !!p.quemoElBorde
    mancha.color.set(COLOR_DE_LA_QUEMADURA)
    mancha.opacity = 0.9
  } else {
    gota.color.set(COLOR_DE_LA_SANGRE[p.tipo])
    gota.roughness = 0.18
    marca.mancha.visible = true
    mancha.color.set(COLOR_DE_LA_SANGRE[p.tipo])
    // Pinzado o tomado, ya no corre: la mancha se queda, más apagada.
    mancha.opacity = p.estado === 'sangra' ? 0.85 : 0.55
  }
}

/**
 * Los puntos que sangran de una incisión de la piel recién cortada, en la herida `h`. Una incisión que ya los tiene no suma
 * más: rehacerla o volver a cortarla por otra incisión de la misma malla no la hace sangrar de nuevo.
 */
export function sangrarEnLaIncision(s: SangradoEnEscena, h: HeridaEnCapa, largoMm: number, conElectrobisturi: boolean): PuntoQueSangra[] {
  if (s.puntos.some((p) => p.incision === h.incision)) return []
  const nuevos = puntosDeLaIncision(h.incision, largoMm, conElectrobisturi, s.siguiente)
  s.siguiente += nuevos.length
  for (const p of nuevos) {
    s.puntos.push(p)
    pintarMarca(crearMarca(s, p), p)
  }
  return nuevos
}

/**
 * Lo que el labio de ese lado se aparta en `t`: lo que lo sostiene y lo que se retrae solo, como la puntada que lo sigue. Es
 * la cuenta de reserva, para cuando el labio no tiene cadena de vértices que seguir (`labioEnLaPosicion`): en la pierna del
 * caso 2833 se quedaba 2,5 mm corta frente al borde de verdad, y la gota caía en medio de la herida.
 */
function aperturaDelLabio(h: HeridaEnCapa, t: number, lado: 1 | -1): number {
  const sostenida = h.perfil ? h.perfil(t) : { mas: h.mas, menos: h.menos }
  // La retracción propia es un huso: nada en las puntas y toda en lo más ancho. El seno lo aproxima sin repetir el del corte.
  const sola = (reposoVigente(h) / 2) * Math.sin(Math.PI * Math.min(1, Math.max(0, t)))
  return (lado > 0 ? sostenida.mas : sostenida.menos) + sola
}

/**
 * Vuelve a poner cada punto en su sitio de la herida, y las pinzas con él. `heridas` son las de la piel; un punto cuya
 * herida ya no está (la incisión se deshizo) se esconde.
 */
export function posarElSangrado(s: SangradoEnEscena, heridas: readonly HeridaEnCapa[], unidadesPorMm: number) {
  for (const p of s.puntos) {
    const marca = s.marcas.get(p.id)
    if (!marca) continue
    const h = heridas.find((x) => x.incision === p.incision)
    const sitio = h ? sitioEnLaHerida(h, p.t, p.lado) : null
    if (!h || !sitio) {
      marca.gota.visible = false
      marca.mancha.visible = false
      s.sitios.delete(p.id)
      s.apoyos.delete(p.id)
      continue
    }
    const normal = sitio.normal.clone().normalize()
    const fuera = sitio.direccion.clone().normalize()
    // El borde del labio como está ahora: lo aparta el separador, lo retrae el tejido, lo acerca la sutura.
    const labio = labioEnLaPosicion(h, p.lado, p.t)
    const borde = labio ? labio.ahora : sitio.punto.clone().addScaledVector(fuera, aperturaDelLabio(h, p.t, p.lado))
    const abre = Math.max(0, borde.clone().sub(sitio.punto).dot(fuera))
    // La gota, en la pared del labio y algo por debajo de la piel; con la herida cerrada, sobre la línea de la incisión.
    const hondo = Math.min(0.8 * unidadesPorMm, abre * 0.4)
    const gota = borde
      .clone()
      .addScaledVector(fuera, -hondo * 0.5)
      .addScaledVector(normal, 0.3 * unidadesPorMm - hondo)
    const radio = RADIO_DE_LA_GOTA_MM[p.tipo] * (p.estado === 'coagulado' ? 0.7 : 1) * unidadesPorMm
    marca.gota.position.copy(gota)
    marca.gota.scale.setScalar(radio)
    marca.gota.visible = true
    // La mancha, sobre la piel del borde: la sangre que asoma por el labio, alargada a lo largo de la herida y apoyada en la piel
    // de ahora, apenas por encima para que no parpadee con ella.
    // Su borde de dentro, en el del labio: la sangre asoma por él y se queda en la piel de fuera.
    const apoyo = apoyoEnLaPiel(s, p.id, h.malla, borde.clone().addScaledVector(fuera, ANCHO_DE_LA_MANCHA_MM * unidadesPorMm), normal, abre, unidadesPorMm)
    const piel = apoyo.normal
    const hacia = fuera.clone().addScaledVector(piel, -fuera.dot(piel))
    if (hacia.lengthSq() < 1e-12) hacia.copy(fuera)
    hacia.normalize()
    const largo = new THREE.Vector3().crossVectors(hacia, piel).normalize()
    marca.mancha.position.copy(apoyo.punto).addScaledVector(piel, 0.15 * unidadesPorMm)
    marca.mancha.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(largo, hacia, piel))
    const mayor = p.tipo === 'perforante' ? 1.4 : 1
    marca.mancha.scale.set(LARGO_DE_LA_MANCHA_MM * mayor * unidadesPorMm, ANCHO_DE_LA_MANCHA_MM * mayor * unidadesPorMm, 1)
    pintarMarca(marca, p)
    s.sitios.set(p.id, { punto: gota, normal, fuera })
    const pinza = s.pinzas.get(p.id)
    if (pinza) posarEn(pinza.grupo, gota, normal.clone().multiplyScalar(0.75).addScaledVector(fuera, 0.66).normalize())
  }
}

/**
 * El punto que hay bajo el cursor, por su sitio en la pantalla: el más cercano a menos de `maximoPx`. Prefiere uno que todavía
 * sangra o está sostenido a uno ya coagulado, que puede estar al lado.
 */
export function puntoQueSangraEn(
  s: SangradoEnEscena,
  camara: THREE.Camera,
  ancho: number,
  alto: number,
  x: number,
  y: number,
  maximoPx = 18,
): PuntoQueSangra | null {
  let mejor: { p: PuntoQueSangra; d: number } | null = null
  for (const p of s.puntos) {
    const sitio = s.sitios.get(p.id)
    if (!sitio) continue
    const v = sitio.punto.clone().project(camara)
    if (v.z > 1) continue
    const px = ((v.x + 1) / 2) * ancho
    const py = ((1 - v.y) / 2) * alto
    const d = Math.hypot(px - x, py - y) + (p.estado === 'coagulado' ? maximoPx / 2 : 0)
    if (d <= maximoPx && (!mejor || d < mejor.d)) mejor = { p, d }
  }
  return mejor?.p ?? null
}

/** El modelo de una pinza que queda puesta: su archivo, sus retoques y la escala del caso. */
export interface ModeloDeLaPinza {
  url: string
  escena: THREE.Scene
  entorno: THREE.Texture | null
  escala: number
  alCargar?: () => void
}

/**
 * Hace algo sobre un punto: le aplica la regla, cambia su marca y pone o quita la pinza. `pinza` es el modelo de lo que queda
 * puesto, si la acción lo deja (el mosquito, el Kelly, la pinza sin dientes). Devuelve lo que dice la regla, o `null` si no hay
 * ese punto.
 */
export function actuarEnElPunto(
  s: SangradoEnEscena,
  id: number,
  accion: AccionSobreElPunto,
  pinza: ModeloDeLaPinza | null,
  unidadesPorMm: number,
): ResultadoSobreElPunto | null {
  const i = s.puntos.findIndex((p) => p.id === id)
  if (i < 0) return null
  const antes = s.puntos[i]
  const r = actuarSobreElPunto(antes, accion)
  s.puntos[i] = r.punto
  const marca = s.marcas.get(id)
  if (marca) pintarMarca(marca, r.punto)
  const sostenidoAntes = antes.estado === 'tomado' || antes.estado === 'pinzado'
  const sostenidoAhora = r.punto.estado === 'tomado' || r.punto.estado === 'pinzado'
  if (sostenidoAntes && !sostenidoAhora) {
    const puesta = s.pinzas.get(id)
    if (puesta) soltarInstrumento(puesta)
    s.pinzas.delete(id)
  }
  if (!sostenidoAntes && sostenidoAhora && pinza) {
    const puesta = colocarInstrumento(pinza.escena, pinza.url, null, pinza.entorno, pinza.escala, () => {
      marcarDeInterfaz(puesta.grupo)
      pinza.alCargar?.()
    })
    marcarDeInterfaz(puesta.grupo)
    s.pinzas.set(id, puesta)
    const sitio = s.sitios.get(id)
    if (sitio) posarEn(puesta.grupo, sitio.punto, sitio.normal.clone().multiplyScalar(0.75).addScaledVector(sitio.fuera, 0.66).normalize())
  }
  // La gota cambia de tamaño al coagular.
  const sitio = s.sitios.get(id)
  if (marca && sitio) marca.gota.scale.setScalar(RADIO_DE_LA_GOTA_MM[r.punto.tipo] * (r.punto.estado === 'coagulado' ? 0.7 : 1) * unidadesPorMm)
  return r
}

/** Saca de la escena todo lo del sangrado: las marcas, las pinzas puestas y el grupo. */
export function quitarElSangrado(s: SangradoEnEscena) {
  for (const pinza of s.pinzas.values()) soltarInstrumento(pinza)
  s.pinzas.clear()
  for (const marca of s.marcas.values()) {
    ;(marca.gota.material as THREE.Material).dispose()
    ;(marca.mancha.material as THREE.Material).dispose()
  }
  s.marcas.clear()
  s.sitios.clear()
  s.apoyos.clear()
  s.puntos = []
  s.grupo.removeFromParent()
}

// ------------------------------------------------------------------ el portaagujas

/**
 * Monta el portaagujas en la aguja de la sutura que se tiene en la mano. La aguja del modelo (`partes_blandas.py`) es un arco
 * de radio R con la punta en el origen y su centro en (R, 0, 0), en el plano XY: el punto que está a un tercio del engaste, en
 * la de 3/8 de círculo, cae a 90° de la punta, en (R, R, 0), y ahí la aguja va a lo largo de X. Las mandíbulas la toman ahí, con
 * el portaagujas perpendicular a ella y hacia fuera del arco (+Y), y se abren a través de ella (su X va a la Z de la aguja).
 * La aguja queda a 1,5 mm de la punta de las mandíbulas, como se toma de verdad.
 *
 * `sutura` es la raíz del modelo de la sutura y `portaagujas` la del portaagujas, los dos en metros, como salen del archivo:
 * el portaagujas va de hijo de la sutura y la acompaña sin más cuentas. Devuelve si lo montó; sin la malla `aguja` no hay
 * dónde, y lo deja sin padre.
 */
export function montarElPortaagujas(sutura: THREE.Object3D, portaagujas: THREE.Object3D): boolean {
  const aguja = sutura.getObjectByName('aguja')
  if (!aguja || !(aguja as THREE.Mesh).isMesh) {
    portaagujas.removeFromParent()
    return false
  }
  // La caja de la aguja en el marco de la raíz de la sutura, en metros: sin su posición, su giro ni su escala.
  const caja = new THREE.Box3()
  const geometria = (aguja as THREE.Mesh).geometry
  if (!geometria.boundingBox) geometria.computeBoundingBox()
  caja.copy(geometria.boundingBox!)
  aguja.updateMatrix()
  let o: THREE.Object3D | null = aguja.parent
  const matriz = aguja.matrix.clone()
  while (o && o !== sutura) {
    o.updateMatrix()
    matriz.premultiply(o.matrix)
    o = o.parent
  }
  caja.applyMatrix4(matriz)
  const radio = caja.max.y
  if (!(radio > 0)) {
    portaagujas.removeFromParent()
    return false
  }
  // A un tercio del engaste de un arco de 135°: 90° desde la punta. Para otro arco, el ángulo de la toma.
  const arco = Math.PI * 0.75
  const a = arco * (1 - TOMA_DESDE_EL_ENGASTE)
  const toma = new THREE.Vector3(radio * (1 - Math.cos(a)), radio * Math.sin(a), 0)
  const radial = new THREE.Vector3(-Math.cos(a), Math.sin(a), 0).normalize()
  const metido = 0.0015
  if (portaagujas.parent !== sutura) sutura.add(portaagujas)
  portaagujas.position.copy(toma).addScaledVector(radial, -metido)
  // +Y del portaagujas hacia fuera del arco, y su X (hacia donde abre) a la Z de la aguja.
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), radial)
  const xGirada = new THREE.Vector3(1, 0, 0).applyQuaternion(q)
  const giro = new THREE.Quaternion().setFromUnitVectors(xGirada, new THREE.Vector3(0, 0, 1))
  // El segundo giro tiene que ser alrededor del eje del portaagujas: se proyecta para no torcerlo.
  const eje = radial.clone()
  const angulo = Math.atan2(new THREE.Vector3().crossVectors(xGirada, new THREE.Vector3(0, 0, 1)).dot(eje), xGirada.dot(new THREE.Vector3(0, 0, 1)))
  giro.setFromAxisAngle(eje, angulo)
  portaagujas.quaternion.copy(giro.multiply(q))
  portaagujas.scale.setScalar(1)
  portaagujas.visible = true
  return true
}
