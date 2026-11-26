import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import {
  DEDO_PASADO_EL_FOCO_MM,
  colocarElDedo,
  crearEnclavado,
  enElTrayecto,
  medirElCanal,
  ponerLaEntrada,
  quitarElDedo,
  quitarTodoElEnclavado,
} from '@/components/simulador/enclavadoEnLaEscena'

/**
 * El dedo reductor dentro del canal (P-017 E13): hasta E13 era un interruptor que ayudaba a la guía sin que nada se viera. Ahora su
 * modelo va en el canal, con la punta pasado el foco y la varilla hacia la entrada, y se quita con él.
 */

const MM = 1000

/** Una tibia de 420 mm partida en dos, eje en Y, con la entrada marcada arriba y el foco entre los dos trozos. */
function tibia() {
  const escena = new THREE.Scene()
  const material = new THREE.MeshBasicMaterial()
  const proximal = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.03), material)
  proximal.position.set(0, 0.1, 0)
  const distal = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.03), material)
  distal.position.set(0, -0.12, 0)
  escena.add(proximal, distal)
  escena.updateMatrixWorld(true)
  const punto = new THREE.Vector3(0, 0.19, 0.004)
  const canal = medirElCanal({
    entrada: punto,
    cajaProximal: new THREE.Box3().setFromObject(proximal),
    cajaDistal: new THREE.Box3().setFromObject(distal),
    eje: 'y',
    milimetrosPorUnidad: MM,
  })
  const e = crearEnclavado()
  ponerLaEntrada(escena, e, punto, new THREE.Vector3(0, 0, 1), canal, MM, { proximal, distal })
  return { escena, e }
}

describe('el dedo reductor en el canal', () => {
  it('la punta queda pasado el foco, en el trayecto, y la varilla sube hacia la entrada', () => {
    const { escena, e } = tibia()
    const dedo = new THREE.Object3D()
    escena.add(dedo)
    expect(colocarElDedo(e, dedo, MM)).toBe(true)
    const foco = e.entrada!.canal.distanciaAlFocoMm!
    expect(dedo.position.distanceTo(enElTrayecto(e, foco + DEDO_PASADO_EL_FOCO_MM, MM)!.punto)).toBeLessThan(1e-9)
    const arriba = new THREE.Vector3(0, 1, 0).applyQuaternion(dedo.quaternion)
    const haciaLaEntrada = e.entrada!.canal.origen.clone().sub(dedo.position).normalize()
    expect(arriba.dot(haciaLaEntrada)).toBeCloseTo(1, 9)
    expect(e.dedo).toBe(dedo)
  })

  it('sin entrada no hay canal donde ponerlo; al quitarlo, o con todo el enclavado, sale de la escena', () => {
    const vacio = crearEnclavado()
    expect(colocarElDedo(vacio, new THREE.Object3D(), MM)).toBe(false)

    const { escena, e } = tibia()
    const dedo = new THREE.Object3D()
    escena.add(dedo)
    colocarElDedo(e, dedo, MM)
    quitarElDedo(e)
    expect(dedo.parent).toBeNull()
    expect(e.dedo).toBeNull()

    const otro = new THREE.Object3D()
    escena.add(otro)
    colocarElDedo(e, otro, MM)
    e.dedoPuesto = true
    quitarTodoElEnclavado(e)
    expect(otro.parent).toBeNull()
    expect(e.dedoPuesto).toBe(false)
  })
})
