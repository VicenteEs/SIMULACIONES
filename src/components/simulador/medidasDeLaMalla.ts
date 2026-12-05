import * as THREE from 'three'

/**
 * Las normales, la esfera y la caja de una malla que se acaba de mover: lo que hacen `computeVertexNormals`,
 * `computeBoundingSphere` y `computeBoundingBox` de three, con las mismas cifras, en una fracción del tiempo (D-483).
 *
 * three las saca leyendo y escribiendo cada vértice por sus funciones de atributo, que sirven para cualquier formato. La
 * piel de la pierna tiene 28.000 vértices y las rehace en cada cuadro en que una herida se mueve —al abrirse sola, al
 * arrastrar un separador—: eran 9 ms por cuadro, la mitad de lo que costaba mover la herida. Aquí se leen los arreglos
 * directamente, y solo si son los de una malla corriente; con cualquier otra cosa se le pide a three.
 */
export function rehacerLasMedidas(g: THREE.BufferGeometry): void {
  const posicion = g.getAttribute('position') as THREE.BufferAttribute | undefined
  if (!posicion) return
  let normal = g.getAttribute('normal') as THREE.BufferAttribute | undefined
  if (!normal || normal.count !== posicion.count) {
    normal = new THREE.BufferAttribute(new Float32Array(posicion.count * 3), 3)
    g.setAttribute('normal', normal)
  }
  const p = posicion.array
  const n = normal.array
  const indices = g.getIndex()?.array
  const corriente =
    p instanceof Float32Array &&
    n instanceof Float32Array &&
    indices !== undefined &&
    posicion.itemSize === 3 &&
    normal.itemSize === 3 &&
    !('data' in posicion) &&
    !('data' in normal) &&
    !g.morphAttributes.position
  if (!corriente) {
    g.computeVertexNormals()
    g.computeBoundingSphere()
    g.computeBoundingBox()
    return
  }

  n.fill(0)
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3
    const ux = p[c] - p[b], uy = p[c + 1] - p[b + 1], uz = p[c + 2] - p[b + 2]
    const wx = p[a] - p[b], wy = p[a + 1] - p[b + 1], wz = p[a + 2] - p[b + 2]
    const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx
    n[a] += x
    n[a + 1] += y
    n[a + 2] += z
    n[b] += x
    n[b + 1] += y
    n[b + 2] += z
    n[c] += x
    n[c + 1] += y
    n[c + 2] += z
  }
  let x0 = Infinity, y0 = Infinity, z0 = Infinity
  let x1 = -Infinity, y1 = -Infinity, z1 = -Infinity
  for (let i = 0; i < p.length; i += 3) {
    const k = 1 / (Math.sqrt(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2]) || 1)
    n[i] *= k
    n[i + 1] *= k
    n[i + 2] *= k
    const x = p[i], y = p[i + 1], z = p[i + 2]
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
    if (z < z0) z0 = z
    if (z > z1) z1 = z
  }
  normal.needsUpdate = true

  g.boundingBox ??= new THREE.Box3()
  g.boundingBox.min.set(x0, y0, z0)
  g.boundingBox.max.set(x1, y1, z1)
  g.boundingSphere ??= new THREE.Sphere()
  const centro = g.boundingBox.getCenter(g.boundingSphere.center)
  let lejos = 0
  for (let i = 0; i < p.length; i += 3) {
    const dx = centro.x - p[i], dy = centro.y - p[i + 1], dz = centro.z - p[i + 2]
    const d = dx * dx + dy * dy + dz * dz
    if (d > lejos) lejos = d
  }
  g.boundingSphere.radius = Math.sqrt(lejos)
}
