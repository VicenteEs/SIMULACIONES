import * as THREE from 'three'
import { aplicarPose, type HerramientaCargada } from '@/instrumental/herramienta3d'
import type { AjustesDeInstrumento } from '@/instrumental/modelo'
import { buscarLaApertura } from '@/lib/pinzasDeReduccion'

/**
 * La pinza de reducción puesta entre dos puntos del hueso (P-017 E13): abierta lo justo para que sus puntas lleguen a los dos, y
 * girada para que caigan en ellos con el mango hacia fuera.
 *
 * Se mide sobre el modelo y no con cuentas: la Weber y la Verbrugge llevan en su `.glb` un nodo vacío en cada punta (`punta_a` y
 * `punta_b`, hijos de su rama), y aquí se abre la pinza y se mira dónde quedan. Así el dibujo de Blender manda: si mañana cambian las
 * mandíbulas, esto sigue valiendo sin tocarlo. Una pinza de antes de E13, sin esos nodos, no se abre ni se gira: se queda donde se
 * puso, y la reducción se hace igual.
 */

/** Las dos puntas, si el modelo las nombra y ya cargó. */
export function puntasDe(h: HerramientaCargada | null): [THREE.Object3D, THREE.Object3D] | null {
  if (!h) return null
  const a = h.raiz.getObjectByName('punta_a')
  const b = h.raiz.getObjectByName('punta_b')
  return a && b ? [a, b] : null
}

/**
 * Abre la pinza hasta que sus puntas queden a `separacion`, en unidades del mundo, y la deja así. Devuelve los grados, y si llegó:
 * más separadas de lo que da la pinza abierta del todo, queda abierta al máximo. `null` si el modelo no tiene puntas o articulación.
 */
export function abrirHasta(
  h: HerramientaCargada | null,
  ajustes: AjustesDeInstrumento | null,
  separacion: number,
): { grados: number; alcanza: boolean; nombre: string } | null {
  const puntas = puntasDe(h)
  const articulacion = h?.meta?.articulaciones?.[0]
  if (!h || !puntas || !articulacion) return null
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const medir = (grados: number) => {
    aplicarPose(h, ajustes, { [articulacion.nombre]: grados })
    h.raiz.updateMatrixWorld(true)
    return puntas[0].getWorldPosition(a).distanceTo(puntas[1].getWorldPosition(b))
  }
  const r = buscarLaApertura(separacion, medir, articulacion.max)
  aplicarPose(h, ajustes, { [articulacion.nombre]: r.grados })
  h.raiz.updateMatrixWorld(true)
  return { ...r, nombre: articulacion.nombre }
}

/** Deja la pinza abierta `grados` por su articulación: al recargar una sesión, con la apertura que tenía. */
export function abrirLaPinza(h: HerramientaCargada | null, ajustes: AjustesDeInstrumento | null, grados: number) {
  const articulacion = h?.meta?.articulaciones?.[0]
  if (!h || !articulacion) return
  aplicarPose(h, ajustes, { [articulacion.nombre]: grados })
  h.raiz.updateMatrixWorld(true)
}

/** La base ortonormal (x por `x`, y lo más cerca posible de `y`) como matriz de giro. */
function base(x: THREE.Vector3, y: THREE.Vector3): THREE.Matrix4 | null {
  const ex = x.clone().normalize()
  const ey = y.clone().addScaledVector(ex, -y.dot(ex))
  if (ey.lengthSq() < 1e-12) {
    // Con el mango pedido a lo largo de la línea de las puntas no hay plano: cualquier perpendicular sirve.
    ey.set(1, 0, 0).cross(ex)
    if (ey.lengthSq() < 1e-12) ey.set(0, 1, 0).cross(ex)
  }
  ey.normalize()
  const ez = ex.clone().cross(ey)
  return new THREE.Matrix4().makeBasis(ex, ey, ez)
}

/**
 * Gira y lleva la pinza para que la punta A caiga en `a` y la B en la recta de `a` a `b`, con su mango (el +Y del modelo, por donde
 * suben las ramas) lo más cerca posible de `fuera`. Los puntos y `fuera` van en el mundo. La pinza conserva su padre: se suelta en la
 * escena para colocarla y se vuelve a colgar de donde estaba, con `attach`, que respeta la posición en el mundo.
 *
 * El modelo se abre en su X (`anillado.py`: la rama A en +X, la B en −X, simétricas respecto del eje del mango), así que la línea
 * de las puntas es su X a cualquier apertura, también cerrada, cuando las dos puntas están en el mismo sitio y no dan dirección.
 */
export function posarEntrePuntas(grupo: THREE.Object3D, puntas: [THREE.Object3D, THREE.Object3D], a: THREE.Vector3, b: THREE.Vector3, fuera: THREE.Vector3) {
  const padre = grupo.parent
  let escena: THREE.Object3D = grupo
  while (escena.parent) escena = escena.parent
  escena.attach(grupo)
  grupo.updateMatrixWorld(true)
  const pa = grupo.worldToLocal(puntas[0].getWorldPosition(new THREE.Vector3()))
  // Abierta, la punta A queda en el +X del modelo y la B en el −X: el +X va de B hacia A.
  const mundo = b.distanceToSquared(a) > 1e-18 ? base(a.clone().sub(b), fuera) : null
  if (mundo) {
    grupo.quaternion.setFromRotationMatrix(mundo)
    grupo.position.copy(a).sub(pa.multiply(grupo.scale).applyQuaternion(grupo.quaternion))
  }
  grupo.updateMatrixWorld(true)
  if (padre && padre !== escena) padre.attach(grupo)
}
