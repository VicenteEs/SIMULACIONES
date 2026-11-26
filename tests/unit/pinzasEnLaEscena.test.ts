import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { prepararHerramienta } from '@/instrumental/herramienta3d'
import { abrirHasta, abrirLaPinza, posarEntrePuntas, puntasDe } from '@/components/simulador/pinzasEnLaEscena'

/**
 * La pinza de reducción puesta entre dos puntos (P-017 E13): se abre por su articulación hasta que las puntas quedan a la distancia
 * pedida, y se gira y se lleva para que caigan en los dos puntos con el mango hacia fuera. Se arma una pinza como la que sale de
 * Blender —el mismo árbol de nodos y los mismos extras que escribe `anillado.py`— sin cargar ningún archivo.
 */

/** Una Weber de mentira: dos pivotes a 64 mm de las puntas, que giran en sentidos opuestos alrededor del eje del tornillo. */
function weber(): ReturnType<typeof prepararHerramienta> {
  const archivo = new THREE.Group()
  const instrumento = new THREE.Object3D()
  instrumento.name = 'instrumento'
  instrumento.userData = {
    th: JSON.stringify({
      instrumento: 'pinza-reduccion-puntas',
      nombre: 'Weber',
      medidas: '',
      articulaciones: [{ nombre: 'Apertura', etiqueta: 'Abrir las puntas', min: 0, max: 44, unidad: '°', inicial: 0 }],
      notas: '',
      agujeros: [],
    }),
  }
  archivo.add(instrumento)
  for (const [letra, factor] of [
    ['a', -0.5],
    ['b', 0.5],
  ] as const) {
    const pivote = new THREE.Object3D()
    pivote.name = `pivote_rama_${letra}`
    pivote.position.set(0, 0.064, 0)
    // El eje Y de Blender, en los ejes de glTF: (0, 0, −1).
    pivote.userData = { th: JSON.stringify({ mueve: 'Apertura', tipo: 'giro', eje: [0, 0, -1], factor, reposo: 0 }) }
    const punta = new THREE.Object3D()
    punta.name = `punta_${letra}`
    punta.position.set(0, -0.0648, 0)
    pivote.add(punta)
    instrumento.add(pivote)
  }
  return prepararHerramienta(archivo)
}

const separacion = (h: ReturnType<typeof weber>) => {
  const [a, b] = puntasDe(h)!
  h.raiz.updateMatrixWorld(true)
  return a.getWorldPosition(new THREE.Vector3()).distanceTo(b.getWorldPosition(new THREE.Vector3()))
}

describe('abrir la pinza hasta abarcar', () => {
  it('lee las puntas por su nombre; una pinza sin ellas no se abre', () => {
    expect(puntasDe(weber())).not.toBeNull()
    expect(puntasDe(null)).toBeNull()
    expect(abrirHasta(null, null, 0.03)).toBeNull()
  })

  it('abre lo justo para que las puntas queden a la distancia pedida, con la rama A hacia +X', () => {
    const h = weber()
    const r = abrirHasta(h, null, 0.028)!
    expect(r.alcanza).toBe(true)
    expect(r.nombre).toBe('Apertura')
    expect(separacion(h)).toBeCloseTo(0.028, 6)
    const [a, b] = puntasDe(h)!
    expect(a.getWorldPosition(new THREE.Vector3()).x).toBeGreaterThan(b.getWorldPosition(new THREE.Vector3()).x)
  })

  it('más lejos de lo que da, queda abierta del todo y lo dice', () => {
    const h = weber()
    const r = abrirHasta(h, null, 0.2)!
    expect(r).toMatchObject({ grados: 44, alcanza: false })
  })

  it('al recargar, se abre con los grados guardados', () => {
    const h = weber()
    const r = abrirHasta(h, null, 0.031)!
    const otra = weber()
    abrirLaPinza(otra, null, r.grados)
    expect(separacion(otra)).toBeCloseTo(0.031, 6)
  })
})

describe('posar la pinza entre dos puntos', () => {
  it('las puntas caen en los dos puntos, el mango hacia fuera, y sigue colgando de su trozo', () => {
    const escena = new THREE.Scene()
    const trozo = new THREE.Object3D()
    trozo.position.set(0.1, -0.2, 0.05)
    trozo.rotation.set(0.3, -0.7, 0.2)
    escena.add(trozo)
    const grupo = new THREE.Group()
    const h = weber()
    grupo.add(h.raiz)
    trozo.add(grupo)
    escena.updateMatrixWorld(true)

    const a = new THREE.Vector3(0.02, 0.01, -0.01)
    const b = new THREE.Vector3(-0.005, 0.012, 0.012)
    const fuera = new THREE.Vector3(0, 1, 0)
    abrirHasta(h, null, a.distanceTo(b))
    posarEntrePuntas(grupo, puntasDe(h)!, a, b, fuera)
    escena.updateMatrixWorld(true)

    const [pa, pb] = puntasDe(h)!
    expect(pa.getWorldPosition(new THREE.Vector3()).distanceTo(a)).toBeLessThan(1e-6)
    expect(pb.getWorldPosition(new THREE.Vector3()).distanceTo(b)).toBeLessThan(1e-6)
    expect(grupo.parent).toBe(trozo)
    const mango = new THREE.Vector3(0, 1, 0).applyQuaternion(grupo.getWorldQuaternion(new THREE.Quaternion()))
    expect(mango.dot(fuera)).toBeGreaterThan(0.9)
    // El mango es perpendicular a la línea de las puntas.
    expect(Math.abs(mango.dot(b.clone().sub(a).normalize()))).toBeLessThan(1e-9)
  })
})
