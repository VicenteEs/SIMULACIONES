import { afterEach, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { armarElIndice, instalarElIndiceDeRayos, quitarElIndiceDeRayos, TRIANGULOS_PARA_INDEXAR } from '@/components/simulador/indiceDeRayos'
import { cortarCapa } from '@/components/simulador/heridas'

/**
 * El índice de los rayos (D-482) promete una sola cosa: que los golpes son los mismos. Todo el simulador decide con ellos
 * —dónde se corta, qué hueso se agarra, hasta dónde llega un tornillo—, así que se compara golpe a golpe contra el rayo de
 * three, con las mallas tal como las deja una cirugía: movidas, deformadas y cortadas.
 */

afterEach(quitarElIndiceDeRayos)

/** Un azar que se repite: con `Math.random` una prueba que falla no se puede volver a mirar. */
function azar(semilla: number) {
  let s = semilla
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

/** Lo que se compara de cada golpe: todo lo que three entrega, sin el objeto. */
const resumen = (golpes: THREE.Intersection[]) =>
  golpes.map((g) => ({
    distancia: g.distance,
    punto: g.point.toArray(),
    cara: g.face && { a: g.face.a, b: g.face.b, c: g.face.c, normal: g.face.normal.toArray(), material: g.face.materialIndex },
    numero: g.faceIndex,
    normal: g.normal?.toArray(),
    uv: g.uv?.toArray(),
    baricentrica: g.barycoord?.toArray(),
  }))

/** Lanza los mismos rayos con y sin índice y exige lo mismo. Devuelve cuántos tocaron, para saber que la prueba prueba algo. */
function comparar(malla: THREE.Mesh, semilla = 1, rayos = 200): number {
  const al = azar(semilla)
  malla.updateMatrixWorld(true)
  const esfera = new THREE.Sphere()
  if (!malla.geometry.boundingSphere) malla.geometry.computeBoundingSphere()
  esfera.copy(malla.geometry.boundingSphere!).applyMatrix4(malla.matrixWorld)
  let tocaron = 0
  for (let i = 0; i < rayos; i++) {
    const punto = () => new THREE.Vector3(al() - 0.5, al() - 0.5, al() - 0.5).multiplyScalar(2 * esfera.radius).add(esfera.center)
    const desde = punto().addScaledVector(new THREE.Vector3(al() - 0.5, al() - 0.5, al() - 0.5), 3 * esfera.radius)
    const lanzador = new THREE.Raycaster(desde, punto().sub(desde).normalize(), 0, i % 4 === 0 ? 2 * esfera.radius : Infinity)
    quitarElIndiceDeRayos()
    const sin = resumen(lanzador.intersectObject(malla, false))
    instalarElIndiceDeRayos()
    const con = resumen(lanzador.intersectObject(malla, false))
    expect(con).toEqual(sin)
    if (sin.length) tocaron++
  }
  return tocaron
}

/** Con los triángulos justos para llevar índice: el rayo de three los recorre todos, y con la suite entera corriendo no cabía en 5 s. */
const hueso = (): THREE.Mesh => {
  const g = new THREE.TorusKnotGeometry(3, 1, 120, 12)
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial())
  m.position.set(1, -2, 0.5)
  m.rotation.set(0.3, 1.1, -0.4)
  m.scale.setScalar(0.7)
  return m
}

describe('el índice de los rayos', () => {
  it('da los mismos golpes que three, por delante, por detrás y por los dos lados', () => {
    for (const lado of [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide]) {
      const m = hueso()
      ;(m.material as THREE.Material).side = lado
      armarElIndice(m.geometry)
      expect(comparar(m)).toBeGreaterThan(25)
    }
  })

  it('no reordena los triángulos de la malla: los cortes los nombran por su número', () => {
    const m = hueso()
    const antes = Array.from(m.geometry.index!.array)
    armarElIndice(m.geometry)
    expect(Array.from(m.geometry.index!.array)).toEqual(antes)
  })

  it('sigue a la malla que se deforma, aunque no cambien sus triángulos', () => {
    const m = hueso()
    armarElIndice(m.geometry)
    const p = m.geometry.attributes.position
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + Math.sin(p.getY(i)), p.getY(i) * 1.2, p.getZ(i) + 0.5)
    p.needsUpdate = true
    expect(comparar(m)).toBeGreaterThan(25)
  })

  it('se rehace cuando cambian los triángulos', () => {
    const m = hueso()
    armarElIndice(m.geometry)
    const mitad = Array.from(m.geometry.index!.array).slice(0, 3 * TRIANGULOS_PARA_INDEXAR)
    m.geometry.setIndex(mitad)
    armarElIndice(m.geometry)
    expect(comparar(m)).toBeGreaterThan(10)
  })

  it('respeta el trozo dibujado y los grupos con varios materiales', () => {
    const m = hueso()
    const total = m.geometry.index!.count
    armarElIndice(m.geometry)
    m.geometry.setDrawRange(900, total - 3000)
    expect(comparar(m)).toBeGreaterThan(25)
    expect(m.geometry.drawRange).toMatchObject({ start: 900, count: total - 3000 })

    const conGrupos = hueso()
    conGrupos.geometry.addGroup(0, total / 2, 0)
    conGrupos.geometry.addGroup(total / 2, total / 2, 1)
    conGrupos.material = [new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide })]
    armarElIndice(conGrupos.geometry)
    expect(comparar(conGrupos)).toBeGreaterThan(25)
  })

  it('funciona con mallas sin índice de vértices', () => {
    const m = hueso()
    m.geometry = m.geometry.toNonIndexed()
    armarElIndice(m.geometry)
    expect(comparar(m)).toBeGreaterThan(25)
  })

  it('da lo mismo sobre la piel recién cortada', () => {
    const g = new THREE.PlaneGeometry(20, 20, 40, 40)
    const piel = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }))
    piel.name = 'Piel'
    piel.updateMatrixWorld(true)
    armarElIndice(piel.geometry)
    expect(comparar(piel)).toBeGreaterThan(10)

    const puntos: THREE.Vector3[] = []
    const normales: THREE.Vector3[] = []
    for (let x = -5; x <= 5.001; x += 0.5) {
      puntos.push(new THREE.Vector3(x, 0.3, 0))
      normales.push(new THREE.Vector3(0, 0, 1))
    }
    expect(cortarCapa(piel, puntos, normales, { profundidad: 4, alcance: 6 })).not.toBeNull()
    armarElIndice(piel.geometry)
    expect(comparar(piel)).toBeGreaterThan(10)
  })
})
