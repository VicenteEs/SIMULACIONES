import * as THREE from 'three'
import { ejesDelPaciente, type EjeDelHueso } from '@/lib/posicionDelPaciente'
import { huesoDelNodo } from '@/lib/profundidadDeLaBroca'
import type { JuicioDeLaEntrada } from '@/lib/enclavado'
import {
  ANGULO_DEL_PFNA_GRADOS,
  DIAMETRO_DE_LA_APERTURA_MM,
  DIAMETRO_DE_LA_GUIA_CEFALICA_MM,
  DIAMETRO_DE_LA_HOJA_MM,
  HOJA_DESDE_EL_EXTREMO_DEL_CLAVO_MM,
  PROFUNDIDAD_DE_LA_APERTURA_MM,
  distanciaALaArticulacion,
  distanciaPuntaApice,
  juzgarElLargoDeLaHoja,
  juzgarLaAlturaDelClavo,
  juzgarLaEntradaTrocanterea,
  juzgarLaGuiaCefalica,
  juzgarLaPosicionCefalica,
  largoAconsejadoDeLaHoja,
  llevaHoja,
  rayosDeLaCadera,
  zonasDeLaPunta,
  type EstadoDeLaHoja,
  type Vec3,
} from '@/lib/hojaCefalica'
import { enElTrayecto, girarConElClavo, medirElCanal, type CanalMedido, type EnclavadoEnLaEscena } from './enclavadoEnLaEscena'

/**
 * La cadera en la escena (P-017 E11): se mide el fémur proximal sobre sus mallas —el eje de la diáfisis, la cabeza como una esfera, el eje
 * del cuello, la punta del trocánter mayor—, y con eso se pone la entrada del clavo cefalomedular, la línea de la hoja del PFNA por el
 * brazo de puntería a 130°, la aguja guía de 3,2, el túnel y la hoja, y se juzga su TAD. Las reglas están en `src/lib/hojaCefalica.ts`.
 *
 * Por qué medir y no leer del archivo: el modelo del atlas trae el istmo en sus `extras` (D-336) y nada de la cabeza. Medir sobre los
 * vértices sirve para cualquier fémur del atlas, partido o entero, y sigue a los trozos si se reducen.
 */

export interface CaderaMedida {
  /** El eje de la diáfisis, por dos cortes bajo el trocánter menor: un punto y hacia distal, unitario. */
  ejeDelCanal: { punto: THREE.Vector3; haciaDistal: THREE.Vector3 }
  cabeza: { centro: THREE.Vector3; radioMm: number }
  /** Del cuello a la cabeza, unitario. */
  cuello: THREE.Vector3
  /** Donde el eje del cuello sale por la cabeza. */
  apice: THREE.Vector3
  puntaDelTrocanter: THREE.Vector3
  /** Hacia fuera: perpendicular al eje del canal, del lado contrario a la cabeza. */
  lateral: THREE.Vector3
  cervicodiafisarioGrados: number
  anteversionGrados: number
  /** Hacia delante del paciente: con él y el cuello se arma la toma axial, sin volver a pedir el eje. */
  frente: THREE.Vector3
}

/** El nombre del hueso de un nodo, subiendo por sus padres: un nodo con varias primitivas llega como un grupo con el nombre arriba. */
export function huesoDeLaPieza(o: THREE.Object3D | null): string | null {
  for (let x = o; x; x = x.parent) {
    if (x.name) {
      const h = huesoDelNodo(x.name)
      if (h) return h
    }
  }
  return null
}

// El nombre del hueso empieza por «Fémur»: «femoral» también lo llevan el bíceps, el cuadrado y los vasos del muslo.
export const esFemur = (o: THREE.Object3D | null) => /^f[eé]mur(_|$)/i.test(huesoDeLaPieza(o) ?? '')

/** Las mallas del mismo hueso que `de`, entre las que se dan: los trozos de un fémur partido. */
export function trozosDelHueso(huesos: THREE.Object3D[], de: THREE.Object3D): THREE.Mesh[] {
  const suyo = huesoDeLaPieza(de)
  const mallas: THREE.Mesh[] = []
  for (const h of huesos) {
    h.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh && m.visible && huesoDeLaPieza(m) === suyo && !mallas.includes(m)) mallas.push(m)
    })
  }
  return mallas
}

/** Los vértices de las mallas en el mundo, con un tope: medir no necesita los cien mil, y la cuenta se hace en cada paso. */
function puntosDe(mallas: THREE.Mesh[], maximo = 60000): THREE.Vector3[] {
  let total = 0
  for (const m of mallas) total += (m.geometry.attributes.position as THREE.BufferAttribute | undefined)?.count ?? 0
  const paso = Math.max(1, Math.ceil(total / maximo))
  const puntos: THREE.Vector3[] = []
  for (const m of mallas) {
    m.updateMatrixWorld(true)
    const pos = m.geometry.attributes.position as THREE.BufferAttribute | undefined
    if (!pos) continue
    for (let i = 0; i < pos.count; i += paso) puntos.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld))
  }
  return puntos
}

/** La esfera que mejor pasa por los puntos (mínimos cuadrados algebraicos), en coordenadas relativas a `cerca` para no perder cifras. */
function ajustarEsfera(puntos: THREE.Vector3[], cerca: THREE.Vector3): { centro: THREE.Vector3; radio: number } | null {
  if (puntos.length < 20) return null
  // x·a + y·b + z·c + d = −(x² + y² + z²): las ecuaciones normales, 4 × 4.
  const A = Array.from({ length: 4 }, () => [0, 0, 0, 0])
  const B = [0, 0, 0, 0]
  for (const p of puntos) {
    const x = p.x - cerca.x
    const y = p.y - cerca.y
    const z = p.z - cerca.z
    const fila = [x, y, z, 1]
    const w = -(x * x + y * y + z * z)
    for (let i = 0; i < 4; i++) {
      B[i] += fila[i] * w
      for (let j = 0; j < 4; j++) A[i][j] += fila[i] * fila[j]
    }
  }
  const s = resolver4(A, B)
  if (!s) return null
  const c = new THREE.Vector3(-s[0] / 2, -s[1] / 2, -s[2] / 2)
  const r2 = c.lengthSq() - s[3]
  if (!(r2 > 0)) return null
  return { centro: c.add(cerca), radio: Math.sqrt(r2) }
}

function resolver4(A: number[][], B: number[]): number[] | null {
  const M = A.map((fila, i) => [...fila, B[i]])
  for (let c = 0; c < 4; c++) {
    let piv = c
    for (let r = c + 1; r < 4; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r
    if (Math.abs(M[piv][c]) < 1e-18) return null
    ;[M[c], M[piv]] = [M[piv], M[c]]
    for (let r = 0; r < 4; r++) {
      if (r === c) continue
      const k = M[r][c] / M[c][c]
      for (let j = c; j < 5; j++) M[r][j] -= k * M[c][j]
    }
  }
  return M.map((fila, i) => fila[4] / fila[i])
}

/**
 * Mide el fémur proximal sobre sus mallas. `null` si no se puede: un fémur sin su extremo proximal, o recortado tan corto que no hay
 * diáfisis bajo el trocánter menor.
 */
export function medirLaCadera(mallas: THREE.Mesh[], eje: EjeDelHueso, milimetrosPorUnidad: number): CaderaMedida | null {
  const u = 1 / milimetrosPorUnidad
  const ejes = ejesDelPaciente(eje)
  const arriba = new THREE.Vector3(...ejes.hueso)
  const frente = new THREE.Vector3(...ejes.frente)
  const lado = new THREE.Vector3(...ejes.lado)
  const puntos = puntosDe(mallas)
  if (puntos.length < 500) return null
  let tope = -Infinity
  let fondo = Infinity
  let cima = puntos[0]
  for (const p of puntos) {
    const h = p.dot(arriba)
    if (h > tope) {
      tope = h
      cima = p
    }
    if (h < fondo) fondo = h
  }
  const largoMm = (tope - fondo) * milimetrosPorUnidad
  if (largoMm < 170) return null

  // El eje de la diáfisis: el centro de dos cortes bajo el trocánter menor. Los vértices de una malla de superficie forman un anillo en
  // cada corte, y su centro es el del canal.
  const corte = (bajoLaCimaMm: number) => {
    const altura = tope - bajoLaCimaMm * u
    const c = new THREE.Vector3()
    let n = 0
    for (const p of puntos) {
      if (Math.abs(p.dot(arriba) - altura) < 2.5 * u) {
        c.add(p)
        n++
      }
    }
    return n >= 12 ? c.divideScalar(n) : null
  }
  const alto = corte(120)
  const bajo = corte(Math.min(210, largoMm - 25))
  if (!alto || !bajo) return null
  const haciaDistal = bajo.clone().sub(alto).normalize()
  const ejeDelCanal = { punto: alto, haciaDistal }
  const sobreElEje = (p: THREE.Vector3) => {
    const t = (p.dot(arriba) - alto.dot(arriba)) / haciaDistal.dot(arriba)
    return alto.clone().addScaledVector(haciaDistal, t)
  }
  const perpendicular = (v: THREE.Vector3) => v.clone().addScaledVector(haciaDistal, -v.dot(haciaDistal))

  // La cabeza: una esfera ajustada al casquete que mira lejos del cuello, desde la cima del fémur, que es la de la cabeza.
  let radio = 22 * u
  let centro = cima.clone().addScaledVector(arriba, -radio)
  const haciaLaCabeza = () => perpendicular(centro.clone().sub(sobreElEje(centro))).normalize()
  // El cuello, para empezar, a 130° de la diáfisis: hacia medial y hacia arriba.
  let cuello = haciaLaCabeza()
    .multiplyScalar(Math.sin((ANGULO_DEL_PFNA_GRADOS * Math.PI) / 180))
    .addScaledVector(haciaDistal, Math.cos((ANGULO_DEL_PFNA_GRADOS * Math.PI) / 180))
    .normalize()
  for (let vuelta = 0; vuelta < 5; vuelta++) {
    const casquete = puntos.filter((p) => {
      const v = p.clone().sub(centro)
      return v.length() < radio * 1.35 && v.dot(cuello) > 0
    })
    const esfera = ajustarEsfera(casquete, centro)
    if (!esfera || esfera.radio * milimetrosPorUnidad < 12 || esfera.radio * milimetrosPorUnidad > 40) return null
    centro = esfera.centro
    radio = esfera.radio
    // El eje del cuello: del centro de un anillo del cuello, entre 1,25 y 1,75 radios detrás de la cabeza, al centro de la cabeza.
    const anillo = new THREE.Vector3()
    let n = 0
    for (const p of puntos) {
      const v = p.clone().sub(centro)
      const d = v.length()
      if (d > radio * 1.25 && d < radio * 1.75 && v.dot(cuello) < -0.6 * d) {
        anillo.add(p)
        n++
      }
    }
    if (n >= 12) cuello = centro.clone().sub(anillo.divideScalar(n)).normalize()
  }
  // Que sea una cabeza: los puntos del casquete caen sobre la esfera (un trozo de diáfisis suelto también da una «esfera» de 13 mm
  // en su boca), y el centro queda por dentro del eje del canal, a la distancia de un cuello.
  const casquete = puntos.filter((p) => {
    const v = p.clone().sub(centro)
    return v.length() < radio * 1.35 && v.dot(cuello) > 0.3 * v.length()
  })
  if (casquete.length < 50) return null
  const errorMm = Math.sqrt(casquete.reduce((s, p) => s + (p.distanceTo(centro) - radio) ** 2, 0) / casquete.length) * milimetrosPorUnidad
  const alEjeMm = perpendicular(centro.clone().sub(sobreElEje(centro))).length() * milimetrosPorUnidad
  if (errorMm > 1.5 || alEjeMm < 20) return null
  // Medial y lateral, en el plano frontal del paciente: no hacia la cabeza, que lleva la anteversión dentro y la haría cero por definición.
  const medial = perpendicular(lado).normalize()
  if (medial.dot(haciaLaCabeza()) < 0) medial.negate()
  const lateral = medial.clone().negate()

  // La punta del trocánter mayor: lo más alto de lo que está por fuera del eje del canal, cerca de la altura de la cabeza.
  let punta: THREE.Vector3 | null = null
  for (const p of puntos) {
    if (p.dot(arriba) < centro.dot(arriba) - 45 * u) continue
    if (p.clone().sub(sobreElEje(p)).dot(lateral) <= 0) continue
    if (!punta || p.dot(arriba) > punta.dot(arriba)) punta = p
  }
  if (!punta) return null

  const frenteDelCanal = perpendicular(frente).normalize()
  const enElCorte = perpendicular(cuello).normalize()
  return {
    ejeDelCanal,
    cabeza: { centro, radioMm: radio * milimetrosPorUnidad },
    cuello,
    apice: centro.clone().addScaledVector(cuello, radio),
    puntaDelTrocanter: punta.clone(),
    lateral,
    cervicodiafisarioGrados: (Math.acos(Math.max(-1, Math.min(1, cuello.dot(haciaDistal)))) * 180) / Math.PI,
    anteversionGrados: (Math.atan2(enElCorte.dot(frenteDelCanal), enElCorte.dot(medial)) * 180) / Math.PI,
    frente: frente.clone(),
  }
}

/** La clave de dónde están los trozos: si no cambió, la cadera medida sirve. */
function claveDeLosTrozos(mallas: THREE.Mesh[]): string {
  return mallas
    .map((m) => {
      m.updateMatrixWorld(true)
      return `${m.uuid}:${m.matrixWorld.elements.map((x) => x.toFixed(5)).join(',')}`
    })
    .join('|')
}

/** La cadera del enclavado, medida otra vez solo si los trozos se movieron desde la última. */
export function caderaDelEnclavado(e: EnclavadoEnLaEscena, huesos: THREE.Object3D[], eje: EjeDelHueso, milimetrosPorUnidad: number): CaderaMedida | null {
  if (!e.entrada || !esFemur(e.entrada.proximal)) return null
  const mallas = trozosDelHueso(huesos, e.entrada.proximal)
  const clave = claveDeLosTrozos(mallas)
  if (e.cadera?.clave !== clave) e.cadera = { clave, medida: medirLaCadera(mallas, eje, milimetrosPorUnidad) }
  return e.cadera.medida
}

// ------------------------------------------------------------------------------------------------ la entrada en el fémur

/**
 * La entrada del clavo en un fémur (P-017 E11): el canal medido por el eje de la diáfisis, y el juicio en la punta del trocánter mayor.
 * Los trozos: arriba el de la cabeza, abajo la diáfisis, sea cual sea el que se pinchó, porque en una fractura trocantérea la punta del
 * trocánter puede quedar en cualquiera. `null` si no es un fémur o no se pudo medir la cadera: entonces vale la entrada de siempre.
 */
export function medirLaEntradaEnElFemur(p: {
  punto: THREE.Vector3
  pieza: THREE.Object3D
  huesos: THREE.Object3D[]
  eje: EjeDelHueso
  milimetrosPorUnidad: number
  istmoMm: number | null
}): { canal: CanalMedido; juicio: JuicioDeLaEntrada; proximal: THREE.Object3D; distal: THREE.Object3D | null; ejeDelCanal: CaderaMedida['ejeDelCanal'] } | null {
  if (!esFemur(p.pieza)) return null
  const mallas = trozosDelHueso(p.huesos, p.pieza)
  const cadera = medirLaCadera(mallas, p.eje, p.milimetrosPorUnidad)
  if (!cadera) return null
  const arriba = new THREE.Vector3(...ejesDelPaciente(p.eje).hueso)
  const frente = new THREE.Vector3(...ejesDelPaciente(p.eje).frente)
  // Los trozos son los nodos con nombre: un trozo con varias primitivas llega como un grupo, y sus mallas no son trozos distintos.
  const trozos: THREE.Object3D[] = []
  for (const m of mallas) {
    let nodo: THREE.Object3D = m
    while (!nodo.name && nodo.parent) nodo = nodo.parent
    if (!trozos.includes(nodo)) trozos.push(nodo)
  }
  const alto = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).dot(arriba)
  const ordenados = trozos.sort((a, b) => alto(b) - alto(a))
  const proximal = ordenados[0] ?? p.pieza
  const distal = ordenados[1] ?? null
  const canal = medirElCanal({
    entrada: p.punto.clone(),
    cajaProximal: new THREE.Box3().setFromObject(proximal),
    cajaDistal: distal ? new THREE.Box3().setFromObject(distal) : null,
    eje: p.eje,
    milimetrosPorUnidad: p.milimetrosPorUnidad,
    istmoMm: p.istmoMm,
    ejeDelCanal: cadera.ejeDelCanal,
    // Hacia dónde se dobla el cefalomedular (P-017 E12): su extremo va hacia fuera, y fuera es lo contrario de la cabeza.
    haciaFuera: cadera.lateral,
  })
  const mm = p.milimetrosPorUnidad
  const desdeLaPunta = p.punto.clone().sub(cadera.puntaDelTrocanter)
  const enLaAp = desdeLaPunta.clone().addScaledVector(frente, -desdeLaPunta.dot(frente))
  const juicio = juzgarLaEntradaTrocanterea({
    alaPuntaMm: enLaAp.length() * mm,
    lateralMm: desdeLaPunta.dot(cadera.lateral) * mm,
    fueraDelCanalMm: Math.abs(canal.anteriorMm),
  })
  return { canal, juicio, proximal, distal, ejeDelCanal: cadera.ejeDelCanal }
}

// ------------------------------------------------------------------------------------------------ la línea de la hoja

export interface LineaDeLaHoja {
  /** El centro del agujero de la hoja, en el eje del clavo. */
  agujero: THREE.Vector3
  /** Hacia la cabeza, unitario. */
  direccion: THREE.Vector3
  /** Donde la línea entra en el hueso: la cortical lateral. De ahí se mide la guía. */
  cortical: THREE.Vector3
}

/**
 * La línea del brazo de puntería: sale del agujero de la hoja del clavo a 130° de su eje, hacia medial, girada con el clavo. Medial, sin
 * giro, es la transversal del canal hacia el lado de la cabeza: en el plano frontal. Con la anteversión del cuello, la línea sin girar pasa
 * por detrás de la cabeza, y se corrige girando el clavo con el mango, como en la pág. 18 de la técnica.
 */
export function lineaDeLaHoja(e: EnclavadoEnLaEscena, cadera: CaderaMedida, huesos: THREE.Object3D[], milimetrosPorUnidad: number, frente: THREE.Vector3): LineaDeLaHoja | null {
  if (!e.clavo || !e.entrada) return null
  const u = 1 / milimetrosPorUnidad
  const { transversal } = e.entrada.canal
  // Con el clavo curvo (P-017 E12), el agujero está en el tramo proximal, a 60 mm del extremo siguiendo el clavo, y los 130° se miden
  // desde la diáfisis —el tramo distal, recto—, que es lo que dice el ángulo cervicodiafisario: el tramo proximal va 6° más hacia
  // dentro. Medidos desde la recta del canal, como con el clavo recto, la hoja subía 2° de más.
  const agujero = enElTrayecto(e, e.clavo.avanceMm - e.clavo.largoMm + HOJA_DESDE_EL_EXTREMO_DEL_CLAVO_MM, milimetrosPorUnidad)!.punto
  const d = enElTrayecto(e, e.clavo.avanceMm, milimetrosPorUnidad)!.tangente
  const haciaLaCabeza = cadera.cabeza.centro.clone().sub(agujero)
  const medial = transversal.clone().addScaledVector(d, -transversal.dot(d)).normalize()
  if (medial.dot(haciaLaCabeza) < 0) medial.negate()
  // El giro positivo lleva la cabeza hacia delante: el sentido se fija aquí, que es donde se sabe qué es medial.
  e.sentidoDeLaVersion = new THREE.Vector3().crossVectors(d, medial).dot(frente) >= 0 ? 1 : -1
  const m = girarConElClavo(e, medial)
  const a = (ANGULO_DEL_PFNA_GRADOS * Math.PI) / 180
  const direccion = d.clone().multiplyScalar(Math.cos(a)).addScaledVector(m, Math.sin(a)).normalize()
  // La cortical lateral: el primer hueso que toca la línea viniendo de fuera.
  const desde = agujero.clone().addScaledVector(direccion, -150 * u)
  const golpe = new THREE.Raycaster(desde, direccion, 0, 150 * u).intersectObjects(trozosDelHueso(huesos, e.entrada.proximal), false)[0]
  const cortical = golpe ? golpe.point.clone() : agujero.clone().addScaledVector(direccion, -35 * u)
  return { agujero, direccion, cortical }
}

/**
 * Hacia fuera del clavo, girado con él: por ahí van el brazo de puntería, la camisa de la hoja y el bloqueo distal. Es la transversal
 * del canal, del lado contrario a la cabeza; `null` sin la cadera medida, y entonces vale la transversal de siempre.
 */
export function lateralDelClavo(e: EnclavadoEnLaEscena): THREE.Vector3 | null {
  const cadera = e.cadera?.medida
  if (!cadera || !e.entrada) return null
  const { origen, direccion: d, transversal } = e.entrada.canal
  const medial = transversal.clone().addScaledVector(d, -transversal.dot(d)).normalize()
  if (medial.dot(cadera.cabeza.centro.clone().sub(origen)) < 0) medial.negate()
  return girarConElClavo(e, medial).negate()
}

// ------------------------------------------------------------------------------------------------ lo que se ve

const materialDeAcero = () => new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 0.85, roughness: 0.3 })

/** Una barra de `desde` a `hasta`, del radio dado, ya puesta: la guía, la hoja, el túnel. */
function barra(malla: THREE.Mesh, desde: THREE.Vector3, hasta: THREE.Vector3, radio: number) {
  const largo = Math.max(1e-6, desde.distanceTo(hasta))
  malla.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), hasta.clone().sub(desde).normalize())
  malla.scale.set(radio, largo, radio)
  malla.position.copy(desde).add(hasta).multiplyScalar(0.5)
}

/** Lo ámbar que enseña lo que se abrió en el hueso: se ve a través de él y no entra en la fluoroscopia, como el canal fresado. */
function mallaDeTunel(nombre: string): THREE.Mesh {
  const malla = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthTest: false }),
  )
  malla.name = nombre
  malla.userData.deInterfaz = true
  malla.renderOrder = 5
  malla.raycast = () => {}
  return malla
}

/** El fémur abierto con la broca de 17 (P-017 E11): un túnel ámbar desde la entrada, por el canal, del calibre y el largo de la broca. */
export function abrirElFemur(escena: THREE.Scene, e: EnclavadoEnLaEscena, milimetrosPorUnidad: number) {
  if (!e.entrada) return
  const u = 1 / milimetrosPorUnidad
  if (!e.apertura) {
    e.apertura = mallaDeTunel('apertura-del-femur')
    escena.add(e.apertura)
  }
  // La broca de 17 es recta: abre por el tramo proximal del clavo que va a entrar, que en el PFNA es recto hasta los 70 mm (P-017 E12).
  const inicio = enElTrayecto(e, 0, milimetrosPorUnidad)!
  barra(e.apertura, inicio.punto, inicio.punto.clone().addScaledVector(inicio.tangente, PROFUNDIDAD_DE_LA_APERTURA_MM * u), (DIAMETRO_DE_LA_APERTURA_MM / 2) * u)
}

/** Lo que asoma de la guía por fuera de la cortical, dibujado: lo que se agarra, no los 400 mm enteros. */
const GUIA_FUERA_DIBUJADA_MM = 140

/** Dibuja lo del cuello donde va ahora: la guía, el túnel y la hoja, por la línea del brazo. */
export function dibujarLaCefalica(escena: THREE.Scene, e: EnclavadoEnLaEscena, linea: LineaDeLaHoja, milimetrosPorUnidad: number) {
  const u = 1 / milimetrosPorUnidad
  const c = e.cefalica
  const en = (mm: number) => linea.cortical.clone().addScaledVector(linea.direccion, mm * u)
  if (c.guia) {
    if (!c.guia.malla.parent) escena.add(c.guia.malla)
    barra(c.guia.malla, en(-GUIA_FUERA_DIBUJADA_MM), en(c.guia.avanceMm), (DIAMETRO_DE_LA_GUIA_CEFALICA_MM / 2) * u)
  }
  const tunelMm = c.fresadoMm ?? (c.corticalAbierta ? ABIERTO_CON_LA_BROCA_MM : 0)
  if (tunelMm > 0) {
    if (!c.tunel) {
      c.tunel = mallaDeTunel('tunel-de-la-hoja')
      escena.add(c.tunel)
    }
    barra(c.tunel, en(-3), en(tunelMm), (DIAMETRO_DE_LA_HOJA_MM / 2) * u)
  }
  if (c.hoja) {
    if (!c.hoja.malla.parent) escena.add(c.hoja.malla)
    const [vastago, punta] = c.hoja.malla.children as THREE.Mesh[]
    barra(vastago, en(0), en(c.hoja.largoMm - 6), (DIAMETRO_DE_LA_HOJA_MM / 2) * u)
    barra(punta, en(c.hoja.largoMm - 6), en(c.hoja.largoMm), 1)
    punta.scale.set((DIAMETRO_DE_LA_HOJA_MM / 2) * u, 6 * u, (DIAMETRO_DE_LA_HOJA_MM / 2) * u)
  }
}

/** Lo que abre la broca canulada de 11: la cortical lateral y un poco más, hasta su tope contra la camisa. */
export const ABIERTO_CON_LA_BROCA_MM = 25

export function crearLaGuiaCefalica(): THREE.Mesh {
  const malla = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12), materialDeAcero())
  malla.name = 'guia-cefalica'
  // Es de acero y la ve la fluoroscopia; no se pincha, para no estorbar al apuntar al hueso.
  malla.raycast = () => {}
  return malla
}

/** La hoja: un vástago de Ø 11 y la punta en cono. Es de titanio y la ve la fluoroscopia, como el clavo. */
export function crearLaHoja(): THREE.Group {
  const material = new THREE.MeshStandardMaterial({ color: 0x8d939b, metalness: 0.9, roughness: 0.32 })
  const vastago = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24), material)
  const punta = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1, 1, 24), material)
  const grupo = new THREE.Group()
  grupo.name = 'hoja-helicoidal'
  grupo.add(vastago, punta)
  grupo.traverse((o) => {
    o.raycast = () => {}
  })
  return grupo
}

// ------------------------------------------------------------------------------------------------ el estado

const enMm = (v: THREE.Vector3, mm: number): Vec3 => [v.x * mm, v.y * mm, v.z * mm]

/**
 * Mide y juzga lo del cuello, lo dibuja donde va, y deja el estado en `e.cefalica.estado` para la consola. Sin un clavo que lleve hoja,
 * o sin cadera medible, el estado es `null`.
 */
export function actualizarLaCefalica(escena: THREE.Scene | undefined, e: EnclavadoEnLaEscena, huesos: THREE.Object3D[], eje: EjeDelHueso, milimetrosPorUnidad: number): EstadoDeLaHoja | null {
  const c = e.cefalica
  const ejes = ejesDelPaciente(eje)
  const frente = new THREE.Vector3(...ejes.frente)
  const cadera = e.clavo && llevaHoja(e.clavo.nombre) ? caderaDelEnclavado(e, huesos, eje, milimetrosPorUnidad) : null
  const linea = cadera ? lineaDeLaHoja(e, cadera, huesos, milimetrosPorUnidad, frente) : null
  if (!cadera || !linea) {
    c.estado = null
    return null
  }
  if (escena) dibujarLaCefalica(escena, e, linea, milimetrosPorUnidad)
  const mm = milimetrosPorUnidad
  const u = 1 / mm
  const centro = enMm(cadera.cabeza.centro, mm)
  const radioMm = cadera.cabeza.radioMm
  const cuello = enMm(cadera.cuello, 1)
  const fr = ejes.frente
  const arriba = ejes.hueso
  const direccion = enMm(linea.direccion, 1)
  const medirLaPunta = (punta: THREE.Vector3, que: 'guía' | 'hoja') => {
    const p = enMm(punta, mm)
    const aLaArticulacionMm = distanciaALaArticulacion({ punta: p, direccion, centro, radioMm })
    const distancia = distanciaPuntaApice({ punta: p, centro, radioMm, cuello, frente: fr })
    const zonas = zonasDeLaPunta({ punta: p, centro, radioMm, cuello, frente: fr, arriba })
    const juicio = juzgarLaPosicionCefalica({ tadMm: distancia.tadMm, zonaAp: zonas.ap, zonaAxial: zonas.axial, aLaArticulacionMm, que })
    return { aLaArticulacionMm, distancia, zonaAp: zonas.ap, zonaAxial: zonas.axial, juicio }
  }
  // Dónde cruza la línea la cabeza: el punto de la línea más cercano a su centro.
  const t = cadera.cabeza.centro.clone().sub(linea.cortical).dot(linea.direccion)
  const cruce = zonasDeLaPunta({ punta: enMm(linea.cortical.clone().addScaledVector(linea.direccion, t), mm), centro, radioMm, cuello, frente: fr, arriba })
  const en = (avanceMm: number) => linea.cortical.clone().addScaledVector(linea.direccion, avanceMm * u)
  const guia = c.guia ? { avanceMm: c.guia.avanceMm, ...medirLaPunta(en(c.guia.avanceMm), 'guía') } : null
  const estado: EstadoDeLaHoja = {
    versionGrados: e.versionGrados,
    linea: {
      arribaMm: cruce.arribaMm,
      delanteMm: cruce.delanteMm,
      zonaAp: cruce.ap,
      zonaAxial: cruce.axial,
      altura: juzgarLaAlturaDelClavo({ arribaMm: cruce.arribaMm, radioMm }),
    },
    guia: guia ? { ...guia, articulacion: juzgarLaGuiaCefalica(guia.aLaArticulacionMm) } : null,
    medida: c.medida
      ? {
          lecturaMm: c.medida.lecturaMm,
          aconsejadoMm: guia?.aLaArticulacionMm != null ? largoAconsejadoDeLaHoja({ lecturaMm: c.medida.lecturaMm, guiaALaArticulacionMm: guia.aLaArticulacionMm }) : null,
        }
      : null,
    corticalAbierta: c.corticalAbierta,
    fresadoMm: c.fresadoMm,
    hoja: c.hoja
      ? {
          largoMm: c.hoja.largoMm,
          bloqueada: c.hoja.bloqueada,
          ...medirLaPunta(en(c.hoja.largoMm), 'hoja'),
          largo:
            c.medida && guia?.aLaArticulacionMm != null
              ? juzgarElLargoDeLaHoja({ largoMm: c.hoja.largoMm, lecturaMm: c.medida.lecturaMm, guiaALaArticulacionMm: guia.aLaArticulacionMm + (guia.avanceMm - c.medida.lecturaMm) })
              : null,
        }
      : null,
    guiaRetirada: c.guiaRetirada,
  }
  c.estado = estado
  return estado
}

/**
 * Los rayos de la toma axial de la cadera, en el mundo, para la fluoroscopia: el haz cruza el cuello en el plano frontal, y el cuello
 * queda hacia arriba en la imagen. `null` sin cadera medida.
 */
export function axialDeLaCadera(e: EnclavadoEnLaEscena | undefined): { direccion: THREE.Vector3; arriba: THREE.Vector3 } | null {
  const cadera = e?.cadera?.medida
  if (!cadera) return null
  const { axial } = rayosDeLaCadera({ cuello: enMm(cadera.cuello, 1), frente: enMm(cadera.frente, 1) })
  return { direccion: new THREE.Vector3(...axial), arriba: cadera.cuello.clone() }
}
