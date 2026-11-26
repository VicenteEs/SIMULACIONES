import * as THREE from 'three'

import { PERFORADO_MM, RADIO_DEL_DRENAJE_MM, type CruceDelDrenaje } from '@/lib/drenaje'

/**
 * El drenaje de Redon puesto en la herida (P-017 E16). La regla —si se acepta, cuánto se recorta, qué puntada lo pesca— está en
 * `src/lib/drenaje.ts`; aquí se dibuja el tubo por donde va y se mide lo que la regla necesita.
 *
 * **Por dónde va.** Lo marcan dos clics: la punta, en el lecho de la herida, y la salida, en la piel de un lado. Entre los
 * dos el tubo sigue el lecho hasta el labio de ese lado, lo cruza unos milímetros bajo la piel —es el sitio que una puntada
 * puede pescar— y hace un túnel por el celular subcutáneo hasta la contraabertura. Fuera, sube un poco y se aparta de la
 * herida, camino del frasco. El trocar ya se cortó: no se dibuja.
 *
 * **Lo que se ve.** El tubo de PVC translúcido, la franja azul que se ve en la radiografía y, en el tramo perforado, los
 * agujeros de a dos, en cruz. Nada de esto se pica: es de la escena pero no estorba al clic que cose encima
 * (`userData.deInterfaz`, como el sangrado).
 */

/** Cuánto baja el cruce del labio bajo la piel, en mm: el tubo pasa por el celular subcutáneo, no por la dermis. */
const CRUCE_BAJO_LA_PIEL_MM = 5
/** Cada cuánto hay un par de agujeros en el tramo perforado, en mm. */
const PASO_DE_LOS_AGUJEROS_MM = 9

export interface DrenajeEnEscena {
  grupo: THREE.Group
  /** El camino del tubo, de la punta a donde se corta fuera. */
  curva: THREE.CatmullRomCurve3
  punta: THREE.Vector3
  /** Donde cruza el labio camino de la contraabertura. */
  cruce: THREE.Vector3
  salida: THREE.Vector3
  /** Lo que mide el tubo bajo la piel, en mm. */
  dentroMm: number
  /** Lo que queda del tramo perforado bajo la piel, en mm. */
  perforadoDentroMm: number
  /** Lo que se recortó de la punta, en mm. */
  recorteMm: number
  /** A cuántos mm de la línea de la incisión salió. */
  salidaALaLineaMm: number
  /** Dónde cruza el labio de cada herida que atraviesa: lo que mira la regla de la pesca. */
  cruces: CruceDelDrenaje[]
  /**
   * La normal de la piel en la salida y hacia dónde se aparta el tramo de fuera: con la punta, el cruce y la salida, es lo que hace
   * falta para volver a ponerlo igual al recargar la página (P-018 U6).
   */
  normal: THREE.Vector3
  fuera: THREE.Vector3
}

/** Los puntos que marcan el camino del tubo bajo la piel, y lo que mide. */
export interface CaminoDelDrenaje {
  puntos: THREE.Vector3[]
  dentroMm: number
}

/**
 * El camino bajo la piel: de la punta al cruce por el lecho, un poco hundido en el medio, y del cruce a la salida por el
 * túnel, que va algo por debajo de la piel. `normal` es la de la piel en la salida. Lo que mide es la suma de los tramos
 * rectos entre esos puntos: la curva suave que pasa por ellos mide casi lo mismo, y así no depende de cómo se muestree.
 */
export function caminoBajoLaPiel(
  punta: THREE.Vector3,
  cruce: THREE.Vector3,
  salida: THREE.Vector3,
  normal: THREE.Vector3,
  unidadesPorMm: number,
): CaminoDelDrenaje {
  const n = normal.clone().normalize()
  const medioDelLecho = punta.clone().lerp(cruce, 0.5).addScaledVector(n, -1.5 * unidadesPorMm)
  const medioDelTunel = cruce.clone().lerp(salida, 0.5).addScaledVector(n, -0.4 * CRUCE_BAJO_LA_PIEL_MM * unidadesPorMm)
  const puntos = [punta.clone(), medioDelLecho, cruce.clone(), medioDelTunel, salida.clone()]
  let largo = 0
  for (let i = 1; i < puntos.length; i++) largo += puntos[i].distanceTo(puntos[i - 1])
  return { puntos, dentroMm: largo / unidadesPorMm }
}

/** El sitio del cruce bajo el borde de la piel: el labio de ese lado, hundido en el celular subcutáneo. */
export function cruceBajoElLabio(borde: THREE.Vector3, normal: THREE.Vector3, unidadesPorMm: number): THREE.Vector3 {
  return borde.clone().addScaledVector(normal.clone().normalize(), -CRUCE_BAJO_LA_PIEL_MM * unidadesPorMm)
}

function noSePica(o: THREE.Object3D) {
  o.userData.deInterfaz = true
  o.raycast = () => {}
}

/**
 * Pone el tubo en la escena por `camino`, con el tramo de fuera: sube 5 mm de la piel y se aparta de la herida hacia
 * `fuera`, unos 6 cm, donde se dibuja cortado. El tramo perforado son los primeros `perforadoDentroMm` desde la punta.
 */
export function colocarElDrenaje(
  escena: THREE.Object3D,
  camino: CaminoDelDrenaje,
  datos: Omit<DrenajeEnEscena, 'grupo' | 'curva' | 'punta' | 'cruce' | 'salida' | 'dentroMm' | 'normal' | 'fuera'>,
  normal: THREE.Vector3,
  fuera: THREE.Vector3,
  unidadesPorMm: number,
): DrenajeEnEscena {
  const mm = unidadesPorMm
  const n = normal.clone().normalize()
  const lejos = fuera.clone().addScaledVector(n, -fuera.dot(n))
  if (lejos.lengthSq() < 1e-12) lejos.set(1, 0, 0)
  lejos.normalize()
  const salida = camino.puntos[camino.puntos.length - 1]
  const afuera = [
    salida.clone().addScaledVector(n, 5 * mm),
    salida.clone().addScaledVector(n, 12 * mm).addScaledVector(lejos, 18 * mm),
    salida.clone().addScaledVector(n, 16 * mm).addScaledVector(lejos, 60 * mm),
  ]
  const curva = new THREE.CatmullRomCurve3([...camino.puntos, ...afuera], false, 'centripetal')
  const grupo = new THREE.Group()
  grupo.name = 'drenaje'
  const radio = RADIO_DEL_DRENAJE_MM * mm
  const tubo = new THREE.Mesh(
    new THREE.TubeGeometry(curva, 160, radio, 12, false),
    new THREE.MeshStandardMaterial({ color: 0xdfe9ee, roughness: 0.22, transparent: true, opacity: 0.6, depthWrite: false }),
  )
  tubo.name = 'drenaje_tubo'
  grupo.add(tubo)

  // La franja radiopaca, por un costado del tubo: los marcos de la curva no se tuercen, así que va recta a lo largo.
  const marcos = curva.computeFrenetFrames(160, false)
  const franja = curva.getSpacedPoints(160).map((p, i) => p.clone().addScaledVector(marcos.normals[i], radio * 0.92))
  const tiraDeLaFranja = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(franja), 160, 0.35 * mm, 6, false),
    new THREE.MeshStandardMaterial({ color: 0x2b5da6, roughness: 0.4 }),
  )
  tiraDeLaFranja.name = 'drenaje_franja'
  grupo.add(tiraDeLaFranja)

  // Los agujeros del tramo perforado, de a dos y en cruz: uno por cada costado, alternando el plano en cada par.
  const total = curva.getLength()
  const agujero = new THREE.SphereGeometry(0.75 * mm, 10, 8)
  const oscuro = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.7 })
  let k = 0
  for (let d = 4 * mm; d < Math.min(datos.perforadoDentroMm * mm, total); d += PASO_DE_LOS_AGUJEROS_MM * mm) {
    const u = d / total
    const i = Math.min(160, Math.round(u * 160))
    const lado = k % 2 === 0 ? marcos.binormals[i] : marcos.normals[i]
    const p = curva.getPointAt(u)
    for (const s of [1, -1]) {
      const a = new THREE.Mesh(agujero, oscuro)
      a.name = 'drenaje_agujero'
      a.position.copy(p).addScaledVector(lado, s * radio * 0.98)
      a.scale.set(1, 1, 0.35)
      a.lookAt(p)
      grupo.add(a)
    }
    k += 1
  }
  grupo.traverse(noSePica)
  escena.add(grupo)
  return {
    ...datos,
    grupo,
    curva,
    punta: camino.puntos[0].clone(),
    cruce: camino.puntos[2].clone(),
    salida: salida.clone(),
    dentroMm: camino.dentroMm,
    normal: n.clone(),
    fuera: fuera.clone(),
  }
}

/** Saca el drenaje de la escena y suelta lo que ocupaba. */
export function quitarElDrenaje(d: DrenajeEnEscena) {
  d.grupo.removeFromParent()
  const materiales = new Set<THREE.Material>()
  d.grupo.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    m.geometry.dispose()
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) materiales.add(mat)
  })
  for (const m of materiales) m.dispose()
}

/** Cuántos agujeros tiene el tramo perforado que queda bajo la piel: de a dos cada `PASO_DE_LOS_AGUJEROS_MM`. */
export function agujerosBajoLaPiel(perforadoDentroMm: number): number {
  if (!(perforadoDentroMm > 4)) return 0
  return 2 * Math.ceil((Math.min(perforadoDentroMm, PERFORADO_MM) - 4) / PASO_DE_LOS_AGUJEROS_MM)
}
