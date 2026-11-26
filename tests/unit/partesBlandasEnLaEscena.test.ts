import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'

/**
 * Las partes blandas de P-017 E15 en la escena (`partesBlandasEnLaEscena.ts`): los puntos que sangran sobre una piel cortada de
 * verdad, las pinzas que quedan puestas en ellos y el portaagujas montado en la aguja. Las reglas —qué detiene cada punto— se
 * prueban en `partesBlandas.test.ts`; aquí, que lo que dicen se vea donde tiene que verse.
 *
 * El modelo de la pinza puesta no se baja: `colocarInstrumento` abre un glTF por la red, y aquí no hay red. Se cambia por un
 * grupo vacío, que es lo que la escena mueve; el modelo cuelga de él.
 *
 * Unidades de 1 mm: unidadesPorMm = 1.
 */

vi.mock('@/components/simulador/exposicionEnLaEscena', async (original) => {
  const real = await original<typeof import('@/components/simulador/exposicionEnLaEscena')>()
  return {
    ...real,
    colocarInstrumento: (escena: THREE.Scene, url: string) => {
      const grupo = new THREE.Group()
      grupo.name = `pinza:${url}`
      escena.add(grupo)
      return { grupo, herramienta: null }
    },
  }
})

const { abrirCapa, cortarCapa } = await import('@/components/simulador/heridas')
const { labioEnLaPosicion } = await import('@/components/simulador/exposicionEnLaEscena')
const { actuarEnElPunto, crearSangrado, montarElPortaagujas, posarElSangrado, puntoQueSangraEn, quitarElSangrado, sangrarEnLaIncision } =
  await import('@/components/simulador/partesBlandasEnLaEscena')

/** Una piel plana de 100 × 100 mm con triángulos de 4 mm, como la del atlas. */
function piel(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(100, 100, 25, 25), new THREE.MeshStandardMaterial())
  m.name = 'Piel'
  m.updateMatrixWorld(true)
  return m
}

/** Una incisión recta de 80 mm a lo largo de X, abierta 5 mm de cada lado. */
function pielCortada() {
  const puntos: THREE.Vector3[] = []
  const normales: THREE.Vector3[] = []
  for (let x = -40; x <= 40.001; x += 1) {
    puntos.push(new THREE.Vector3(x, 0.3, 0))
    normales.push(new THREE.Vector3(0, 0, 1))
  }
  const h = cortarCapa(piel(), puntos, normales, { profundidad: 4, alcance: 30, unidadesPorMm: 1 })!
  abrirCapa(h, 5, 5)
  return h
}

function escenaConSangrado() {
  const escena = new THREE.Scene()
  const h = pielCortada()
  const s = crearSangrado(escena)
  const nuevos = sangrarEnLaIncision(s, h, 80, false)
  posarElSangrado(s, [h], 1)
  return { escena, h, s, nuevos }
}

/** Una cámara que mira la piel desde arriba, en un lienzo de 800 × 800. */
function camaraDesdeArriba() {
  const c = new THREE.PerspectiveCamera(40, 1, 1, 1000)
  c.position.set(0, 0, 200)
  c.lookAt(0, 0, 0)
  c.updateMatrixWorld(true)
  return c
}

function enPantalla(c: THREE.Camera, p: THREE.Vector3) {
  const v = p.clone().project(c)
  return { x: ((v.x + 1) / 2) * 800, y: ((1 - v.y) / 2) * 800 }
}

describe('los puntos que sangran en la piel cortada', () => {
  it('se dibujan a lo largo de la incisión, en el labio que le toca a cada uno y algo por debajo de la piel', () => {
    const { s, nuevos } = escenaConSangrado()
    expect(nuevos.length).toBe(6)
    for (const p of s.puntos) {
      const sitio = s.sitios.get(p.id)!
      expect(sitio).toBeTruthy()
      const marca = s.marcas.get(p.id)!
      expect(marca.gota.visible).toBe(true)
      expect(marca.gota.position.x).toBeGreaterThan(-40)
      expect(marca.gota.position.x).toBeLessThan(40)
      // Con la herida abierta, la gota está en la pared de su labio: del lado que dice el punto, y no sobre la línea del corte.
      expect(Math.sign(marca.gota.position.y - 0.3)).toBe(p.lado)
      expect(marca.gota.position.z).toBeLessThan(0.4)
      // La mancha, sobre la piel junto al labio y más afuera que la gota.
      expect(Math.abs(marca.mancha.position.y - 0.3)).toBeGreaterThan(Math.abs(marca.gota.position.y - 0.3))
    }
  })

  it('no vuelve a sangrar al cortar otra vez la misma incisión', () => {
    const { s, h } = escenaConSangrado()
    expect(sangrarEnLaIncision(s, h, 80, false)).toEqual([])
    expect(s.puntos.length).toBe(6)
  })

  it('se esconde cuando la incisión ya no está', () => {
    const { s } = escenaConSangrado()
    posarElSangrado(s, [], 1)
    for (const marca of s.marcas.values()) {
      expect(marca.gota.visible).toBe(false)
      expect(marca.mancha.visible).toBe(false)
    }
    expect(s.sitios.size).toBe(0)
  })

  it('se elige por su sitio en la pantalla, y no más allá de 18 px', () => {
    const { s } = escenaConSangrado()
    const c = camaraDesdeArriba()
    const p = s.puntos[2]
    const donde = enPantalla(c, s.sitios.get(p.id)!.punto)
    expect(puntoQueSangraEn(s, c, 800, 800, donde.x + 3, donde.y - 2)?.id).toBe(p.id)
    // A 60 px de cualquier punto no hay ninguno.
    expect(puntoQueSangraEn(s, c, 800, 800, 20, 20)).toBeNull()
  })

  it('no es del paciente: ni el rayo ni la radiografía lo ven', () => {
    const { s } = escenaConSangrado()
    const rayo = new THREE.Raycaster(new THREE.Vector3(0, 0, 50), new THREE.Vector3(0, 0, -1))
    expect(rayo.intersectObject(s.grupo, true)).toEqual([])
    s.grupo.traverse((o) => expect(o.userData.deInterfaz).toBe(true))
  })
})

describe('lo que se le hace a un punto, en la escena', () => {
  it('el mosquito queda puesto en el vaso, con la punta en la gota, hasta que se coagula por él', () => {
    const { s, escena } = escenaConSangrado()
    const vaso = s.puntos.find((p) => p.tipo === 'vaso')!
    const r = actuarEnElPunto(s, vaso.id, { tipo: 'hemostatica', pinza: 'mosquito' }, { url: 'mosquito.glb', escena, entorno: null, escala: 1 }, 1)
    expect(r?.punto.estado).toBe('pinzado')
    const puesta = s.pinzas.get(vaso.id)!
    expect(puesta.grupo.parent).toBe(escena)
    expect(puesta.grupo.position.distanceTo(s.sitios.get(vaso.id)!.punto)).toBeLessThan(1e-9)
    // El mango, hacia fuera de la herida y hacia arriba: no se hunde en el paciente.
    const mango = new THREE.Vector3(0, 1, 0).applyQuaternion(puesta.grupo.quaternion)
    expect(mango.z).toBeGreaterThan(0.5)
    expect(Math.sign(mango.y)).toBe(vaso.lado)
    const marca = s.marcas.get(vaso.id)!
    expect(marca.gota.scale.x).toBeCloseTo(1.3, 5)

    const c = actuarEnElPunto(s, vaso.id, { tipo: 'electrobisturi', modo: 'coag' }, null, 1)
    expect(c?.punto.estado).toBe('coagulado')
    expect(s.pinzas.has(vaso.id)).toBe(false)
    expect(puesta.grupo.parent).toBeNull()
    // Coagulado, la gota queda más chica y parda, y sin mancha.
    expect(marca.gota.scale.x).toBeCloseTo(1.3 * 0.7, 5)
    expect(marca.mancha.visible).toBe(false)
  })

  it('la pinza puesta sigue al labio cuando la herida se mueve', () => {
    const { s, escena, h } = escenaConSangrado()
    // El vaso más cerca del medio de la herida: junto a las puntas el labio apenas se mueve al abrir más.
    const vaso = s.puntos.filter((p) => p.tipo === 'vaso').sort((a, b) => Math.abs(a.t - 0.5) - Math.abs(b.t - 0.5))[0]
    actuarEnElPunto(s, vaso.id, { tipo: 'hemostatica', pinza: 'mosquito' }, { url: 'mosquito.glb', escena, entorno: null, escala: 1 }, 1)
    const grupo = s.pinzas.get(vaso.id)!.grupo
    const antes = Math.abs(grupo.position.y - 0.3)
    const labioAntes = Math.abs(labioEnLaPosicion(h, vaso.lado, vaso.t)!.ahora.y - 0.3)
    // Abierta el doble, la pared del labio se aleja de la línea del corte, y la pinza con ella: lo mismo que el borde de verdad,
    // que abre en huso —todo en el medio y poco junto a las puntas—, y no lo que dice la apertura máxima.
    abrirCapa(h, 10, 10)
    posarElSangrado(s, [h], 1)
    const labio = labioEnLaPosicion(h, vaso.lado, vaso.t)!.ahora
    const seAparto = Math.abs(labio.y - 0.3) - labioAntes
    expect(seAparto).toBeGreaterThan(1)
    expect(Math.abs(grupo.position.y - 0.3) - antes).toBeCloseTo(seAparto, 1)
    // Y junto al borde que se ve: a menos de un milímetro de él, no en medio de la herida.
    expect(grupo.position.distanceTo(labio)).toBeLessThan(1)
    expect(grupo.position.distanceTo(s.sitios.get(vaso.id)!.punto)).toBeLessThan(1e-9)
  })

  it('el electrobisturí de frente en el borde coagula, pero deja la quemadura a la vista', () => {
    const { s, h } = escenaConSangrado()
    const dermico = s.puntos.find((p) => p.tipo === 'dermico')!
    const r = actuarEnElPunto(s, dermico.id, { tipo: 'electrobisturi', modo: 'coag' }, null, 1)
    expect(r?.juicio).toBe('atencion')
    posarElSangrado(s, [h], 1)
    const marca = s.marcas.get(dermico.id)!
    expect(marca.mancha.visible).toBe(true)
    expect((marca.mancha.material as THREE.MeshStandardMaterial).color.getHex()).toBe(0x1d140f)
  })

  it('la pinza sin dientes toma el punto del borde, y la corriente pasa por ella sin quemarlo', () => {
    const { s, escena, h } = escenaConSangrado()
    const dermico = s.puntos.find((p) => p.tipo === 'dermico')!
    actuarEnElPunto(s, dermico.id, { tipo: 'pinza-de-diseccion', conDientes: false }, { url: 'sin-dientes.glb', escena, entorno: null, escala: 1 }, 1)
    expect(s.pinzas.has(dermico.id)).toBe(true)
    actuarEnElPunto(s, dermico.id, { tipo: 'electrobisturi', modo: 'coag' }, null, 1)
    posarElSangrado(s, [h], 1)
    expect(s.puntos.find((p) => p.id === dermico.id)?.quemoElBorde).toBeFalsy()
    expect(s.marcas.get(dermico.id)!.mancha.visible).toBe(false)
  })

  it('un punto que no se detuvo no deja nada puesto', () => {
    const { s, escena } = escenaConSangrado()
    const perforante = s.puntos.find((p) => p.tipo === 'perforante')!
    actuarEnElPunto(s, perforante.id, { tipo: 'hemostatica', pinza: 'mosquito' }, { url: 'mosquito.glb', escena, entorno: null, escala: 1 }, 1)
    expect(s.pinzas.has(perforante.id)).toBe(false)
    expect(escena.children.filter((o) => o.name.startsWith('pinza:'))).toEqual([])
  })

  it('quitar el sangrado suelta las marcas y las pinzas', () => {
    const { s, escena } = escenaConSangrado()
    const vaso = s.puntos.find((p) => p.tipo === 'vaso')!
    actuarEnElPunto(s, vaso.id, { tipo: 'hemostatica', pinza: 'mosquito' }, { url: 'mosquito.glb', escena, entorno: null, escala: 1 }, 1)
    quitarElSangrado(s)
    expect(s.grupo.parent).toBeNull()
    expect(escena.children.filter((o) => o.name.startsWith('pinza:'))).toEqual([])
    expect(s.puntos).toEqual([])
  })
})

describe('el portaagujas montado en la aguja', () => {
  const R = 0.008
  const ARCO = (135 * Math.PI) / 180

  /**
   * El arco de la aguja. `THREE.Curve` no se construye suelta —su constructor es protegido—, así que va en una clase que lo
   * abre.
   */
  class ArcoDeLaAguja extends THREE.Curve<THREE.Vector3> {
    constructor() {
      super()
    }
    getPoint(u: number, destino = new THREE.Vector3()) {
      const a = u * ARCO
      return destino.set(R - R * Math.cos(a), R * Math.sin(a), 0)
    }
  }

  /** Una sutura como la de `partes_blandas.py`: la aguja de 3/8 de círculo, en metros, con la punta en el origen y el centro en (R, 0, 0). */
  function sutura(conAguja = true): THREE.Group {
    const raiz = new THREE.Group()
    const aguja = new THREE.Mesh(new THREE.TubeGeometry(new ArcoDeLaAguja(), 48, 0.0003, 6, false), new THREE.MeshStandardMaterial())
    aguja.name = conAguja ? 'aguja' : 'hilo'
    // Dentro de un grupo, como sale del glTF.
    const grupo = new THREE.Group()
    grupo.add(aguja)
    raiz.add(grupo)
    // En la mano, la sutura va escalada a las unidades del caso y girada: el portaagujas va con ella sin más cuentas.
    raiz.scale.setScalar(1000)
    raiz.rotation.set(0.4, -0.7, 0.2)
    return raiz
  }

  it('la toma a un tercio de su engaste, de través, con el mango hacia fuera del arco', () => {
    const s = sutura()
    const p = new THREE.Group()
    expect(montarElPortaagujas(s, p)).toBe(true)
    expect(p.parent).toBe(s)
    // Donde las mandíbulas cierran, a 1,5 mm de su punta, está la aguja: el punto del arco a 90° de la punta, (R, R, 0).
    p.updateMatrix()
    const contacto = new THREE.Vector3(0, 0.0015, 0).applyMatrix4(p.matrix)
    const toma = new THREE.Vector3(R, R, 0)
    expect(contacto.distanceTo(toma)).toBeLessThan(0.0004)
    // El mango (+Y) hacia fuera del centro del arco, y las mandíbulas se abren a través de la aguja (su X a la Z de la aguja).
    const mango = new THREE.Vector3(0, 1, 0).applyQuaternion(p.quaternion)
    expect(mango.y).toBeGreaterThan(0.999)
    const abre = new THREE.Vector3(1, 0, 0).applyQuaternion(p.quaternion)
    expect(Math.abs(abre.z)).toBeGreaterThan(0.999)
    // En el mundo, el portaagujas mide lo que la sutura en la mano: la escala la pone ella.
    expect(p.scale.x).toBe(1)
  })

  it('sin la aguja no hay dónde montarlo, y lo descuelga', () => {
    const s = sutura(false)
    const p = new THREE.Group()
    s.add(p)
    expect(montarElPortaagujas(s, p)).toBe(false)
    expect(p.parent).toBeNull()
  })
})
