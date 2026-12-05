import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { rehacerLasMedidas } from '@/components/simulador/medidasDeLaMalla'

/** Una malla movida a mano, con sus medidas viejas: lo que deja una herida que se abre. */
const movida = () => {
  const g = new THREE.SphereGeometry(40, 40, 24)
  g.computeBoundingBox()
  g.computeBoundingSphere()
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 1.3 + Math.sin(i) * 2, p.getY(i) + 11, p.getZ(i) * 0.6)
  return g
}

describe('las medidas de una malla que se movió (D-483)', () => {
  it('da lo mismo que three', () => {
    const propia = movida()
    const deThree = movida()
    rehacerLasMedidas(propia)
    deThree.computeVertexNormals()
    deThree.computeBoundingBox()
    deThree.computeBoundingSphere()
    const a = propia.attributes.normal.array, b = deThree.attributes.normal.array
    let peor = 0
    for (let i = 0; i < a.length; i++) peor = Math.max(peor, Math.abs(a[i] - b[i]))
    expect(peor).toBeLessThan(1e-6)
    expect(propia.boundingBox).toEqual(deThree.boundingBox)
    expect(propia.boundingSphere!.center.distanceTo(deThree.boundingSphere!.center)).toBeLessThan(1e-9)
    expect(propia.boundingSphere!.radius).toBeCloseTo(deThree.boundingSphere!.radius, 6)
  })

  it('lo que no es una malla corriente se lo deja a three', () => {
    const suelta = movida().toNonIndexed()
    suelta.deleteAttribute('normal')
    rehacerLasMedidas(suelta)
    expect(suelta.attributes.normal.count).toBe(suelta.attributes.position.count)
    expect(suelta.boundingSphere!.radius).toBeGreaterThan(40)
    expect(() => rehacerLasMedidas(new THREE.BufferGeometry())).not.toThrow()
  })
})
