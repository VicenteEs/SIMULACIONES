import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { SIN_CONTORNO, doblar } from '@/lib/contornoDeLaPlaca'
import { colocarPlaca, crearImplantes } from '@/components/simulador/implantesEnLaEscena'
import { crearMesa } from '@/components/simulador/mesaDeModelado'
import {
  comparacionConLaPlaca,
  dondeEstuvoLaPlantilla,
  estadoDeLaPlantilla,
  moldearLaPlantilla,
  ponerJuntoALaPlaca,
  quitarLaPlantilla,
} from '@/components/simulador/plantillaEnLaEscena'

/**
 * La plantilla de aluminio en la escena (P-017 E14), con piezas de three reales y sin WebGL. El hueso es de cartón y en milímetros
 * (`milimetrosPorUnidad = 1`, como en las pruebas del asiento): dos bloques a lo largo de Y con la cara de arriba hacia +Z, y el segundo
 * levantado 10° desde la junta, en y = 0. Es lo más sencillo que tiene una forma que copiar: una cara que se quiebra en un sitio.
 */

const GRADO = Math.PI / 180
const MM = 1

/** Un bloque de 30 de ancho, 100 de largo y 12 de alto, con la cara de arriba en z = 6 y que va de `desde` a `desde + 100` en Y. */
function bloque(nombre: string, desde: number) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(30, 100, 12, 6, 50, 2), new THREE.MeshStandardMaterial())
  m.name = nombre
  m.position.set(0, desde + 50, 0)
  return m
}

/** El hueso quebrado: el trozo de +Y gira 10° alrededor de la arista de arriba de la junta, y su cara sube a lo largo. */
function huesoQuebrado() {
  const escena = new THREE.Scene()
  const a = bloque('trozo_a', -100)
  const b = bloque('trozo_b', 0)
  const bisagra = new THREE.Group()
  bisagra.position.set(0, 0, 6)
  bisagra.rotation.x = 10 * GRADO
  b.position.sub(new THREE.Vector3(0, 0, 6))
  bisagra.add(b)
  escena.add(a, bisagra)
  escena.updateMatrixWorld(true)
  return { escena, huesos: [a, b] }
}

/** Una tira de caja como las del catálogo: ancho por X, grosor por +Y y largo por −Z, en metros y con la escala del mundo en milímetros. */
function tira(ancho: number, grosor: number, largo: number) {
  const g = new THREE.Group()
  g.add(new THREE.Mesh(new THREE.BoxGeometry(ancho / 1000, grosor / 1000, largo / 1000, 2, 1, Math.round(largo)), new THREE.MeshStandardMaterial()))
  g.scale.setScalar(1000)
  return g
}

const orificios = (n: number): [number, number][] => Array.from({ length: n }, (_, k) => [0, (k - (n - 1) / 2) * 13])

function moldear(escena: THREE.Scene, huesos: THREE.Object3D[], punto = new THREE.Vector3(0, 0, 6)) {
  return moldearLaPlantilla({
    escena,
    modelo: tira(11, 1.6, 162),
    nombre: 'Plantilla maleable de aluminio',
    agujerosMm: orificios(12),
    punto,
    normal: new THREE.Vector3(0, 0, 1),
    ejeDelHueso: new THREE.Vector3(0, 1, 0),
    milimetrosPorUnidad: MM,
    huesos,
  })
}

describe('moldear la plantilla en el hueso', () => {
  it('copia el quiebre: 10° de flexión en el puente de la junta, nada en los demás, y toca casi entera', () => {
    const { escena, huesos } = huesoQuebrado()
    const p = moldear(escena, huesos)
    expect(p).not.toBeNull()
    const plantilla = p!
    expect(plantilla.puentesMm).toHaveLength(11)
    const enLaJunta = plantilla.contorno.dobleces.find((d) => Math.abs(d.sMm) < 1)
    expect(enLaJunta?.flexionGrados).toBeCloseTo(10, 0)
    for (const d of plantilla.contorno.dobleces.filter((x) => x !== enLaJunta)) {
      expect(Math.abs(d.flexionGrados)).toBeLessThan(0.6)
      expect(Math.abs(d.torsionGrados)).toBeLessThan(0.6)
    }
    // Recta, sobre el mismo hueso, la plantilla toca solo por sus puntos altos: la doblada, casi entera.
    const recta = colocarPlaca({
      escena,
      plantilla: tira(11, 1.6, 162),
      nombre: 'recta',
      agujerosMm: orificios(12),
      punto: new THREE.Vector3(0, 0, 6),
      normal: new THREE.Vector3(0, 0, 1),
      ejeDelHueso: new THREE.Vector3(0, 1, 0),
      milimetrosPorUnidad: MM,
      huesos,
      implantes: crearImplantes(),
    })!
    const estado = estadoDeLaPlantilla(plantilla)
    expect(estado.contactoPct).toBeGreaterThanOrEqual(85)
    expect(recta.asiento!.contactoPct).toBeLessThan(estado.contactoPct - 30)
    expect(estado.holguraMediaMm).toBeLessThan(recta.asiento!.holguraMediaMm)
    expect(estado.texto).toMatch(/^1 doblez · flexión total 10°|dobleces · flexión total 1[01]°/)
  })

  it('no es del paciente: no la ve la fluoroscopia y el clic la atraviesa; fuera del hueso no se moldea', () => {
    const { escena, huesos } = huesoQuebrado()
    const p = moldear(escena, huesos)!
    const rayo = new THREE.Raycaster(new THREE.Vector3(0, 10, 50), new THREE.Vector3(0, 0, -1))
    expect(rayo.intersectObject(p.placa.grupo, true)).toEqual([])
    p.placa.grupo.traverse((o) => expect(o.userData.deInterfaz).toBe(true))
    expect(moldear(escena, huesos, new THREE.Vector3(500, 0, 6))).toBeNull()
  })

  it('una placa picada sobre ella va donde se moldeó; picada lejos, donde se pique', () => {
    const { escena, huesos } = huesoQuebrado()
    const p = moldear(escena, huesos)!
    const sobre = dondeEstuvoLaPlantilla(p, new THREE.Vector3(3, 60, 6))
    expect(sobre?.punto.distanceTo(new THREE.Vector3(0, 0, 6))).toBeLessThan(1e-9)
    expect(sobre?.ejeDelHueso.y).toBeCloseTo(1, 9)
    expect(dondeEstuvoLaPlantilla(p, new THREE.Vector3(3, 95, 6))).toBeNull()
    expect(dondeEstuvoLaPlantilla(p, new THREE.Vector3(12, 0, 6))).toBeNull()
  })
})

describe('la plantilla junto a la placa de la mesa', () => {
  function mesaConPlaca(escena: THREE.Scene) {
    const mesa = crearMesa({
      escena,
      plantilla: tira(11, 3, 110),
      nombre: 'Placa de prueba',
      instrumentoId: 'placa-1',
      agujerosMm: orificios(8),
      posicion: new THREE.Vector3(400, 0, 0),
      haciaLaCamara: new THREE.Vector3(0, 0, 1),
      arriba: new THREE.Vector3(0, 1, 0),
      contorno: SIN_CONTORNO,
    })
    if (!mesa) throw new Error('la mesa no se creó')
    return mesa
  }

  it('va al lado de la placa, dentro de su grupo y en su marco: se mueve con ella', () => {
    const { escena, huesos } = huesoQuebrado()
    const p = moldear(escena, huesos)!
    const mesa = mesaConPlaca(escena)
    ponerJuntoALaPlaca(p, mesa)
    expect(p.junto?.parent).toBe(mesa.grupo)
    mesa.grupo.updateMatrixWorld(true)
    const caja = new THREE.Box3().setFromObject(p.junto!)
    const deLaPlaca = new THREE.Box3().setFromObject(mesa.grupo.children[0])
    // Al lado: sin pisarse a lo ancho, con los centros a la misma altura de la pantalla.
    expect(caja.min.x).toBeGreaterThan(deLaPlaca.max.x)
    expect(caja.getCenter(new THREE.Vector3()).y).toBeCloseTo(deLaPlaca.getCenter(new THREE.Vector3()).y, 0)
    // Una sola copia: volver a ponerla quita la anterior.
    ponerJuntoALaPlaca(p, mesa)
    expect(mesa.grupo.children.filter((c) => c.userData.deInterfaz && c !== mesa.marca)).toHaveLength(1)
  })

  it('dice lo que le falta a la placa en cada puente, y calza cuando se dobla lo mismo', () => {
    const { escena, huesos } = huesoQuebrado()
    const p = moldear(escena, huesos)!
    const mesa = mesaConPlaca(escena)
    const antes = comparacionConLaPlaca(p, mesa)
    expect(antes.calza).toBe(false)
    expect(antes.diferencias).toEqual(['Faltan 10° de flexión (+10°) en el centro: entre los orificios 4 y 5.'])
    const enLaJunta = p.contorno.dobleces.find((d) => Math.abs(d.sMm) < 1)!
    mesa.contorno = doblar(mesa.contorno, 0, { flexionGrados: Math.round(enLaJunta.flexionGrados) }).contorno
    expect(comparacionConLaPlaca(p, mesa)).toEqual({ calza: true, diferencias: [] })
  })

  it('la placa doblada como la plantilla asienta sin huelgo donde ella; la recta, no', () => {
    const { escena, huesos } = huesoQuebrado()
    const p = moldear(escena, huesos)!
    const donde = dondeEstuvoLaPlantilla(p, new THREE.Vector3(0, 0, 6))!
    const poner = (contorno = SIN_CONTORNO) =>
      colocarPlaca({
        escena,
        plantilla: tira(11, 3, 110),
        nombre: 'Placa de prueba',
        agujerosMm: orificios(8),
        ...donde,
        milimetrosPorUnidad: MM,
        huesos,
        implantes: crearImplantes(),
        contorno,
      })!
    const recta = poner()
    const doblada = poner(doblar(SIN_CONTORNO, 0, { flexionGrados: 10 }).contorno)
    expect(doblada.asiento!.contactoPct).toBeGreaterThanOrEqual(85)
    expect(doblada.asiento!.holguraMediaMm).toBeLessThanOrEqual(0.3)
    expect(recta.asiento!.holguraMediaMm).toBeGreaterThan(doblada.asiento!.holguraMediaMm + 1)
  })

  it('quitarla la saca del hueso y de junto a la placa', () => {
    const { escena, huesos } = huesoQuebrado()
    const p = moldear(escena, huesos)!
    const mesa = mesaConPlaca(escena)
    ponerJuntoALaPlaca(p, mesa)
    const copia = p.junto!
    quitarLaPlantilla(p)
    expect(p.placa.grupo.parent).toBeNull()
    expect(copia.parent).toBeNull()
    expect(p.junto).toBeNull()
  })
})
