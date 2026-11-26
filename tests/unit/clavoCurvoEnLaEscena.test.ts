import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import {
  alLargoDelTrayecto,
  colocarElClavo,
  colocarLaGuia,
  crearEnclavado,
  enElTrayecto,
  extremoDelClavo,
  medirElCanal,
  ponerElCanal,
  ponerLaEntrada,
  quitarElClavo,
} from '@/components/simulador/enclavadoEnLaEscena'
import { posicionDelOrificioMm } from '@/lib/bloqueoDelClavo'
import { enElTrazo, formaDelClavo, trazarElClavo } from '@/lib/curvaDelClavo'

/**
 * El clavo curvo en la escena (P-017 E12): la guía, el canal fresado y el clavo van por un mismo trayecto, el de la curva del clavo
 * —el previsto en la bandeja antes de que entre, el puesto después—, y los orificios, el extremo donde se enrosca el arco y la línea
 * por donde se apunta siguen esa curva y no la recta del canal.
 */

const MM = 1000
const TIBIAL = 'Clavo tibial 9 × 330 mm'
const FEMORAL = 'Clavo femoral 11 × 380 mm'

/** Una tibia de 420 mm en dos trozos, con el eje en Y y delante en +Z, y la entrada 12 mm por delante, a 10 mm del extremo. */
function tibiaConEntrada(previsto: string | null = TIBIAL) {
  const escena = new THREE.Scene()
  const material = new THREE.MeshBasicMaterial()
  const proximal = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.03), material)
  proximal.position.set(0, 0.1, 0)
  const distal = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.03), material)
  distal.position.set(0, -0.12, 0)
  escena.add(proximal, distal)
  escena.updateMatrixWorld(true)
  const punto = new THREE.Vector3(0, 0.19, 0.012)
  const canal = medirElCanal({
    entrada: punto,
    cajaProximal: new THREE.Box3().setFromObject(proximal),
    cajaDistal: new THREE.Box3().setFromObject(distal),
    eje: 'y',
    milimetrosPorUnidad: MM,
  })
  const e = crearEnclavado()
  e.nombreDelClavoPrevisto = previsto
  ponerLaEntrada(escena, e, punto, new THREE.Vector3(0, 0, 1), canal, MM, { proximal, distal })
  return { escena, e }
}

/** Lo que se aparta de la recta del canal un punto, en mm. */
const fueraDeLaRecta = (e: ReturnType<typeof tibiaConEntrada>['e'], p: THREE.Vector3) => {
  const { origen, direccion } = e.entrada!.canal
  const q = p.clone().sub(origen)
  return q.addScaledVector(direccion, -q.dot(direccion)).length() * MM
}

/** El centro de los anillos primero y último de un tubo de `lados` lados: por ahí pasa su línea media. */
function centroDelAnillo(malla: THREE.Mesh, anillo: number, lados: number): THREE.Vector3 {
  const p = malla.geometry.getAttribute('position')
  const c = new THREE.Vector3()
  for (let k = 0; k < lados; k++) c.add(new THREE.Vector3().fromBufferAttribute(p, anillo * lados + k))
  return c.divideScalar(lados)
}

describe('el canal y su trayecto', () => {
  it('el canal sabe dónde es delante, perpendicular a su recta; fuera, solo con la cadera', () => {
    const { e } = tibiaConEntrada()
    const c = e.entrada!.canal
    expect(c.delante!.z).toBeGreaterThan(0.99)
    expect(Math.abs(c.delante!.dot(c.direccion))).toBeLessThan(1e-9)
    expect(c.fuera).toBeNull()
  })

  it('con el tibial previsto, el trayecto se aparta de la recta hacia atrás; sin clavo previsto, es la recta', () => {
    const { e } = tibiaConEntrada()
    const medio = enElTrayecto(e, 160, MM)!.punto
    expect(fueraDeLaRecta(e, medio)).toBeGreaterThan(5)
    expect(medio.clone().sub(e.entrada!.canal.origen).dot(e.entrada!.canal.delante!)).toBeLessThan(0)
    const recta = tibiaConEntrada(null).e
    expect(fueraDeLaRecta(recta, enElTrayecto(recta, 160, MM)!.punto)).toBeLessThan(1e-9)
  })

  it('apuntar por la recta del canal se lleva a lo largo del trayecto', () => {
    const { e } = tibiaConEntrada()
    for (const s of [20, 120, 300]) {
      const a = enElTrayecto(e, s, MM)!.punto.clone().sub(e.entrada!.canal.origen).dot(e.entrada!.canal.direccion) * MM
      expect(alLargoDelTrayecto(e, a)).toBeCloseTo(s, 4)
    }
  })
})

describe('la guía y la fresa van por la curva', () => {
  it('la oliva de la guía está en el trayecto, y el canal fresado también', () => {
    const { escena, e } = tibiaConEntrada()
    colocarLaGuia(escena, e, 300, MM)
    expect(e.guia!.punta.position.distanceTo(enElTrayecto(e, 300, MM)!.punto)).toBeLessThan(1e-9)
    expect(fueraDeLaRecta(e, e.guia!.punta.position)).toBeGreaterThan(2)
    e.cabezasMm = [8.5, 9, 9.5]
    ponerElCanal(escena, e, 9.5, 300, MM)
    // El canal es un tubo abierto de 24 lados: su primer anillo rodea la entrada y el último, la oliva.
    expect(centroDelAnillo(e.canal!, 0, 24).distanceTo(e.entrada!.canal.origen) * MM).toBeLessThan(0.01)
    const ultimo = e.canal!.geometry.getAttribute('position').count / 24 - 1
    expect(centroDelAnillo(e.canal!, ultimo, 24).distanceTo(e.guia!.punta.position) * MM).toBeLessThan(0.01)
  })

  it('con el clavo dentro, la guía va por su cánula; al sacarlo, vuelve al trayecto del previsto', () => {
    // La bandeja prevé un femoral, pero entra el tibial: la guía sigue al que está dentro.
    const { escena, e } = tibiaConEntrada(FEMORAL)
    colocarLaGuia(escena, e, 300, MM)
    const conElFemoral = e.guia!.punta.position.clone()
    colocarElClavo(escena, e, { diametroMm: 9, largoMm: 330, nombre: TIBIAL }, 330, MM)
    expect(e.guia!.punta.position.distanceTo(conElFemoral) * MM).toBeGreaterThan(2)
    expect(e.guia!.punta.position.distanceTo(enElTrayecto(e, 300, MM)!.punto)).toBeLessThan(1e-9)
    quitarElClavo(e)
    expect(e.guia!.punta.position.distanceTo(conElFemoral)).toBeLessThan(1e-9)
  })
})

describe('el clavo avanza por su curva', () => {
  it('lo de dentro va por el trayecto: el extremo, la punta y cada orificio, a medio camino y asentado', () => {
    const { escena, e } = tibiaConEntrada()
    for (const avance of [120, 330]) {
      colocarElClavo(escena, e, { diametroMm: 9, largoMm: 330, nombre: TIBIAL }, avance, MM)
      const c = e.clavo!
      expect(centroDelAnillo(c.malla, 0, 20).distanceTo(enElTrayecto(e, avance - 330, MM)!.punto) * MM).toBeLessThan(0.01)
      const anillos = (c.malla.geometry.getAttribute('position').count - 2 * 21) / 20
      expect(centroDelAnillo(c.malla, anillos - 1, 20).distanceTo(enElTrayecto(e, avance, MM)!.punto) * MM).toBeLessThan(0.01)
      c.orificios.forEach((o, i) => {
        const donde = enElTrayecto(e, posicionDelOrificioMm(c, o), MM)!
        expect(c.marcas[i].position.distanceTo(donde.punto)).toBeLessThan(1e-9)
        // La marca cruza el clavo perpendicular a él donde está, también en el tramo doblado.
        const eje = new THREE.Vector3(0, 1, 0).applyQuaternion(c.marcas[i].quaternion)
        expect(Math.abs(eje.dot(donde.tangente)), o.id).toBeLessThan(1e-6)
      })
    }
  })

  it('asentado, el clavo tiene exactamente su forma: la de su trazo, con la cuerda por la recta del canal', () => {
    const { escena, e } = tibiaConEntrada()
    colocarElClavo(escena, e, { diametroMm: 9, largoMm: 330, nombre: TIBIAL }, 330, MM)
    const trazo = trazarElClavo(formaDelClavo(TIBIAL, 330), 330)
    const { origen, direccion, delante } = e.entrada!.canal
    for (const s of [0, 75, 160, 300, 330]) {
      const p = enElTrazo(trazo, s)
      const esperado = origen.clone().addScaledVector(direccion, p.a / MM).addScaledVector(delante!, p.d / MM)
      expect(enElTrayecto(e, s, MM)!.punto.distanceTo(esperado) * MM).toBeLessThan(1e-6)
    }
  })

  it('el arco se enrosca en el tramo proximal: fuera por su eje, a la curva de Herzog de la recta del canal', () => {
    const { escena, e } = tibiaConEntrada()
    colocarElClavo(escena, e, { diametroMm: 9, largoMm: 330, nombre: TIBIAL }, 324, MM)
    const extremo = extremoDelClavo(e, MM)!
    expect(extremo.punto.distanceTo(enElTrayecto(e, -6, MM)!.punto)).toBeLessThan(1e-9)
    expect(extremo.fuera.dot(enElTrayecto(e, -6, MM)!.tangente)).toBeCloseTo(-1, 9)
    const grados = (Math.acos(-extremo.fuera.dot(e.entrada!.canal.direccion)) * 180) / Math.PI
    expect(grados).toBeGreaterThan(7)
    expect(grados).toBeLessThan(10)
  })
})
