import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { cortarCapa, sitioEnLaHerida, type HeridaEnCapa } from '@/components/simulador/heridas'
import { prepararHerramienta } from '@/instrumental/herramienta3d'
import {
  aplicarSeparadoresALasHeridas,
  deLadoDeLaHerida,
  labioDelSeparador,
  labioEnLaPosicion,
  posarSeparador,
  posicionBajoLaHerida,
  type SeparadorEnEscena,
} from '@/components/simulador/exposicionEnLaEscena'
import { HONDURA_PARA_CAMBIAR_DE_PLANO_MM, LIMITE_PARA_COLOCAR_MM } from '@/lib/abordajePorPlanos'
import type { CapaDeLaHerida, SeparadorColocado } from '@/lib/exposicion'

/**
 * El separador colocado y el tejido que sostiene (2026-11-03). Dos pedidos del dueño:
 * «que la herramienta se incruste en las estructuras, no que se muevan y la herramienta
 * se vea en el aire», y que la fascia se mueva como la piel y el músculo.
 *
 * Tres cosas que se rompían y que se miden aquí, sin navegador:
 *
 *  1. Un Farabeuf en la fascia abría la fascia y dejaba cerrada la piel de encima: cada
 *     plano se corta con su trazo, cada trazo es una incisión, y el filtro por incisión
 *     dejaba fuera al de la otra (D-222 lo apuntó como pendiente).
 *  2. La hoja se posaba donde **debería** estar el labio —el apoyo más toda la
 *     apertura— y el labio de verdad abre menos: quedaba milímetros en el aire.
 *  3. El Hohmann se trasladaba entero con la apertura y su punta dejaba el hueso.
 *
 * Unidades de 1 mm: unidadesPorMm = 1.
 */

/** Una capa plana de 100 × 100 mm a la altura `z`, con una incisión a lo largo de x. */
function capaCortada(nombre: string, z: number, mitad: number, incision: number, escena: THREE.Scene): HeridaEnCapa {
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(100, 100, 50, 50), new THREE.MeshStandardMaterial())
  malla.name = nombre
  malla.position.z = z
  escena.add(malla)
  escena.updateMatrixWorld(true)
  const puntos: THREE.Vector3[] = []
  const normales: THREE.Vector3[] = []
  for (let x = -mitad; x <= mitad + 0.001; x += 1) {
    puntos.push(new THREE.Vector3(x, 0.3, z))
    normales.push(new THREE.Vector3(0, 0, 1))
  }
  return cortarCapa(malla, puntos, normales, { profundidad: 3, alcance: 10, unidadesPorMm: 1, incision })!
}

/** La piel cortada con la incisión 1 y la fascia de debajo, más corta, con la 2: como en el caso de la tibia. */
function pielYFascia() {
  const escena = new THREE.Scene()
  const piel = capaCortada('Piel', 0, 20, 1, escena)
  const fascia = capaCortada('Fascia', -5, 15, 2, escena)
  const heridas = new Map<CapaDeLaHerida, HeridaEnCapa[]>([
    ['piel', [piel]],
    ['fascia', [fascia]],
  ])
  return { escena, piel, fascia, heridas }
}

const farabeuf = (cambios: Partial<SeparadorColocado> = {}): SeparadorColocado => ({
  id: 1,
  instrumentoId: 'farabeuf',
  nombre: 'Separador de Farabeuf',
  tipo: 'mano',
  plano: 'fascia',
  lado: 1,
  posicion: 0.5,
  maximoMm: 30,
  aperturaMm: 12,
  incision: 2,
  ...cambios,
})

/** Lo que hace el lienzo (`reaplicarSeparadores`): dónde cae el separador en otra herida, si está debajo de ella. */
function posicionEn(sitio: THREE.Vector3) {
  return (_s: SeparadorColocado, h: HeridaEnCapa) => posicionBajoLaHerida(h, sitio, 1)
}

/** Un separador en la escena, sin modelo cargado: lo que importa es dónde queda su grupo. */
function enLaEscena(datos: SeparadorColocado, h: HeridaEnCapa): SeparadorEnEscena {
  const sitio = sitioEnLaHerida(h, datos.posicion, datos.lado)!
  return {
    datos,
    instrumento: { grupo: new THREE.Group(), herramienta: null },
    url: '',
    ajustes: null,
    punto: sitio.punto,
    normal: sitio.normal,
    direccion: sitio.direccion,
    mango: new THREE.Vector3(0, 0, 1),
    sitios: {},
  }
}

/** La distancia de un punto al borde del labio, con la geometría de ahora (la de la sonda del lienzo). */
function alLabio(h: HeridaEnCapa, lado: 1 | -1, punto: THREE.Vector3): number {
  const posiciones = h.malla.geometry.getAttribute('position') as THREE.BufferAttribute
  const cadena = lado > 0 ? h.corte.labios.mas : h.corte.labios.menos
  const v = (i: number) => new THREE.Vector3().fromBufferAttribute(posiciones, i).applyMatrix4(h.malla.matrixWorld)
  const tramo = new THREE.Line3()
  const enElTramo = new THREE.Vector3()
  let cerca = Infinity
  for (let k = 0; k + 1 < cadena.length; k++) {
    tramo.set(v(cadena[k]), v(cadena[k + 1])).closestPointToPoint(punto, true, enElTramo)
    cerca = Math.min(cerca, enElTramo.distanceTo(punto))
  }
  return cerca
}

describe('un separador de la fascia abre también la piel de encima', () => {
  it('con su sitio medido en la piel, la piel abre; sin él, como antes, solo la fascia', () => {
    const { piel, fascia, heridas } = pielYFascia()
    const s = farabeuf()
    const apoyo = sitioEnLaHerida(fascia, s.posicion, 1)!.punto

    aplicarSeparadoresALasHeridas(heridas, [s], [], 1)
    expect(fascia.mas).toBeGreaterThan(5)
    expect(piel.mas).toBe(0)

    aplicarSeparadoresALasHeridas(heridas, [s], [], 1, posicionEn(apoyo))
    expect(fascia.mas).toBeGreaterThan(5)
    expect(piel.mas).toBeCloseTo(fascia.mas, 5)
  })

  it('abre la piel en el sitio que el separador tiene sobre ella, no en el de su incisión', () => {
    // A un décimo de la fascia (x = −12): la piel es más larga, y ese punto cae en otro tanto por ciento de ella, 0,2.
    // A un cuarto caía en un nodo a 0,05 de distancia, lo que mide una hoja de 2 mm en una piel de 40.
    const { piel, fascia, heridas } = pielYFascia()
    // Una hoja angosta: con la de 12 mm, en una piel de 40 el tramo que aparta entero cubriría los dos sitios.
    const s = farabeuf({ posicion: 0.1, anchoMm: 2 })
    const apoyo = sitioEnLaHerida(fascia, 0.1, 1)!.punto
    const t = posicionBajoLaHerida(piel, apoyo, 1)!
    expect(t).toBeCloseTo(0.2, 2)

    aplicarSeparadoresALasHeridas(heridas, [s], [], 1, posicionEn(apoyo))
    // Donde está el separador sobre la piel abre lo más; en el sitio de la fascia, menos.
    expect(piel.perfil!(t).mas).toBeCloseTo(piel.mas, 5)
    expect(piel.perfil!(0.1).mas).toBeLessThan(piel.mas)
  })

  it('lejos de la piel no la abre, y un separador de la piel en otra incisión tampoco', () => {
    const { piel, heridas } = pielYFascia()
    aplicarSeparadoresALasHeridas(heridas, [farabeuf()], [], 1, () => null)
    expect(piel.mas).toBe(0)
    // Lo que P-003 E4 quería evitar: dos incisiones de la misma capa no se abren la una a la otra.
    aplicarSeparadoresALasHeridas(heridas, [farabeuf({ plano: 'piel', incision: 7 })], [], 1, () => 0.5)
    expect(piel.mas).toBe(0)
  })

  it('un separador de la piel no abre la fascia de debajo', () => {
    const { fascia, heridas } = pielYFascia()
    aplicarSeparadoresALasHeridas(heridas, [farabeuf({ plano: 'piel', incision: 1 })], [], 1, () => 0.5)
    expect(fascia.mas).toBe(0)
  })
})

describe('un separador hondo abre lo que tiene encima por estar debajo, no por estar cerca (P-015)', () => {
  // Un Farabeuf bajado al músculo del caso 4 apoyaba a unos 20 mm bajo la piel: a 36,8 mm de los labios de ella y a
  // 30,1 y 29,7 de los de la fascia. Medido en el espacio contra el límite de colocar, sostenía un labio de la fascia y
  // no el otro, y la piel no la habría abierto.
  it('a 32 mm bajo la piel, junto al labio, la abre en su sitio aunque los labios queden a más del límite', () => {
    const { piel, heridas } = pielYFascia()
    const apoyo = new THREE.Vector3(5, 2, -32)
    const cadena = [...piel.corte.labios.mas, ...piel.corte.labios.menos]
    const posiciones = piel.malla.geometry.getAttribute('position') as THREE.BufferAttribute
    const alLabio = Math.min(...cadena.map((v) => new THREE.Vector3().fromBufferAttribute(posiciones, v).distanceTo(apoyo)))
    expect(alLabio).toBeGreaterThan(LIMITE_PARA_COLOCAR_MM)

    const t = posicionBajoLaHerida(piel, apoyo, 1)
    // La piel va de x = −20 a 20: x = 5 cae a 25/40 de su largo.
    expect(t).not.toBeNull()
    expect(t!).toBeCloseTo(25 / 40, 2)
    aplicarSeparadoresALasHeridas(heridas, [farabeuf({ plano: 'musculo', incision: 3 })], [], 1, posicionEn(apoyo))
    expect(piel.mas).toBeGreaterThan(5)
  })

  it('lo que se aparta de lado, o pasa de la punta, más que el límite, no está debajo', () => {
    const { piel } = pielYFascia()
    expect(posicionBajoLaHerida(piel, new THREE.Vector3(0, LIMITE_PARA_COLOCAR_MM + 2, -10), 1)).toBeNull()
    expect(posicionBajoLaHerida(piel, new THREE.Vector3(20 + LIMITE_PARA_COLOCAR_MM + 2, 0, -10), 1)).toBeNull()
    expect(posicionBajoLaHerida(piel, new THREE.Vector3(0, LIMITE_PARA_COLOCAR_MM - 2, -10), 1)).not.toBeNull()
  })

  it('más hondo de lo que un separador baja al cambiar de plano, o por encima, tampoco', () => {
    const { piel } = pielYFascia()
    expect(posicionBajoLaHerida(piel, new THREE.Vector3(0, 0, -HONDURA_PARA_CAMBIAR_DE_PLANO_MM - 2), 1)).toBeNull()
    expect(posicionBajoLaHerida(piel, new THREE.Vector3(0, 0, -HONDURA_PARA_CAMBIAR_DE_PLANO_MM + 2), 1)).not.toBeNull()
    expect(posicionBajoLaHerida(piel, new THREE.Vector3(0, 0, LIMITE_PARA_COLOCAR_MM + 2), 1)).toBeNull()
  })
})

describe('la hoja aparta el borde al milímetro, en su sitio (P-008 E2)', () => {
  // La piel de la prueba mide 40 mm. En el medio, el borde de la hoja de 12 está a 14 mm de cada punta y la piel da
  // 28; a 0,25, a 4 mm de la punta, da 8 (`PENDIENTE_MAXIMA_DEL_LABIO`).
  for (const [posicion, apertura] of [
    [0.5, 6],
    [0.5, 12],
    [0.5, 24],
    [0.25, 4],
    [0.25, 8],
  ] as const) {
    it(`a ${posicion} del largo y abierta ${apertura} mm, el borde se aparta ${apertura} mm donde está la hoja`, () => {
      const { piel, heridas } = pielYFascia()
      aplicarSeparadoresALasHeridas(heridas, [farabeuf({ plano: 'piel', incision: 1, aperturaMm: apertura, posicion })], [], 1)
      const borde = labioEnLaPosicion(piel, 1, posicion)!
      expect(borde.ahora.distanceTo(borde.reposo)).toBeCloseTo(apertura, 1)
    })
  }

  it('el codo de la hoja entra en la herida desde ese borde, y no queda donde decía la cuenta de antes', () => {
    const { piel, heridas } = pielYFascia()
    const s = enLaEscena(farabeuf({ plano: 'piel', incision: 1, aperturaMm: 12 }), piel)
    aplicarSeparadoresALasHeridas(heridas, [s.datos], [], 1)
    posarSeparador(s, 1, heridas)
    const borde = labioDelSeparador(s, heridas)!
    // Un milímetro por encima del borde, para que el mango no se hunda en la piel, y cuatro hacia el centro de la herida
    // (P-009): con el codo sobre el borde, la pala entraba entera en el labio y la hoja se veía por fuera.
    const esperado = borde.ahora.clone().addScaledVector(s.normal, 1).addScaledVector(s.direccion, -4)
    expect(s.instrumento.grupo.position.distanceTo(esperado)).toBeLessThan(1e-6)
    expect(alLabio(piel, 1, s.instrumento.grupo.position)).toBeLessThan(4.2)
  })

  it('con la herida poco abierta, el codo no pasa de la parte que le toca: no cruza al labio de enfrente', () => {
    const { piel, heridas } = pielYFascia()
    const s = enLaEscena(farabeuf({ plano: 'piel', incision: 1, aperturaMm: 2 }), piel)
    aplicarSeparadoresALasHeridas(heridas, [s.datos], [], 1)
    posarSeparador(s, 1, heridas)
    const borde = labioDelSeparador(s, heridas)!
    const enfrente = labioEnLaPosicion(piel, -1, s.datos.posicion)!
    const hasta = enfrente.ahora.clone().sub(borde.ahora).dot(s.direccion.clone().negate())
    const entra = borde.ahora.clone().sub(s.instrumento.grupo.position).dot(s.direccion)
    expect(hasta).toBeGreaterThan(0)
    expect(entra).toBeCloseTo(0.4 * hasta, 6)
  })

  it('con la dirección del labio torcida hacia la normal, el mango sigue a 15° de la piel y la pala abajo', () => {
    // La dirección sale de cómo se mueve el labio y la normal, del clic: en el borde de un músculo se cruzan, y el caso
    // 3053 dejó un Farabeuf con el mango a 63° de la piel y la pala de lado (las capturas de «antes» de P-009).
    const { piel, heridas } = pielYFascia()
    const s = enLaEscena(farabeuf({ plano: 'piel', incision: 1, aperturaMm: 12 }), piel)
    s.direccion = s.direccion.clone().addScaledVector(s.normal, 1.3).normalize()
    aplicarSeparadoresALasHeridas(heridas, [s.datos], [], 1)
    posarSeparador(s, 1, heridas)
    const giro = s.instrumento.grupo.quaternion
    const pala = new THREE.Vector3(0, 0, -1).applyQuaternion(giro)
    const mango = new THREE.Vector3(0, 1, 0).applyQuaternion(giro)
    const grados = (a: THREE.Vector3, b: THREE.Vector3) => (a.angleTo(b) * 180) / Math.PI
    expect(90 - grados(mango, s.normal)).toBeCloseTo(15, 3)
    expect(grados(pala, s.normal.clone().negate())).toBeCloseTo(15, 3)
  })

  it('la pala baja metida en la herida y el mango va tendido hacia fuera, sobre su labio (el dibujo del dueño)', () => {
    const { piel, heridas } = pielYFascia()
    const s = enLaEscena(farabeuf({ plano: 'piel', incision: 1, aperturaMm: 12 }), piel)
    aplicarSeparadoresALasHeridas(heridas, [s.datos], [], 1)
    posarSeparador(s, 1, heridas)
    const giro = s.instrumento.grupo.quaternion
    const pala = new THREE.Vector3(0, 0, -1).applyQuaternion(giro)
    const mango = new THREE.Vector3(0, 1, 0).applyQuaternion(giro)
    const grados = (a: THREE.Vector3, b: THREE.Vector3) => (a.angleTo(b) * 180) / Math.PI
    // La pala, a 15° de la vertical y un poco por debajo del labio que sostiene.
    expect(grados(pala, s.normal.clone().negate())).toBeCloseTo(15, 3)
    expect(pala.dot(s.direccion)).toBeGreaterThan(0)
    // El mango, a 15° de la piel y hacia el lado de su labio: no tapa el centro del campo.
    expect(90 - grados(mango, s.normal)).toBeCloseTo(15, 3)
    expect(mango.dot(s.direccion)).toBeGreaterThan(0.9)
  })

  it('movida a otro sitio de la herida, la hoja sigue al borde de ese sitio', () => {
    const { piel, heridas } = pielYFascia()
    const s = enLaEscena(farabeuf({ plano: 'piel', incision: 1, aperturaMm: 8 }), piel)
    const primero = labioDelSeparador(s, heridas)!.reposo
    s.datos.posicion = 0.8
    s.punto = sitioEnLaHerida(piel, 0.8, 1)!.punto
    const segundo = labioDelSeparador(s, heridas)!.reposo
    expect(segundo.distanceTo(primero)).toBeCloseTo(0.3 * 40, 0)
  })

  it('un autoestático va en el centro, un poco hundido, con los rastrillos hacia los dos bordes', () => {
    const { piel, heridas } = pielYFascia()
    const s = enLaEscena(farabeuf({ plano: 'piel', incision: 1, tipo: 'autoestatico', lado: 0, aperturaMm: 10 }), piel)
    aplicarSeparadoresALasHeridas(heridas, [s.datos], [], 1)
    posarSeparador(s, 1, heridas)
    const mas = labioEnLaPosicion(piel, 1, 0.5)!.ahora
    const menos = labioEnLaPosicion(piel, -1, 0.5)!.ahora
    const centro = mas.clone().lerp(menos, 0.5).addScaledVector(s.normal, -3)
    expect(s.instrumento.grupo.position.distanceTo(centro)).toBeLessThan(1e-6)
    // Las ramas se abren a lo largo de X del modelo: X tiene que ir de un borde al otro.
    const x = new THREE.Vector3(1, 0, 0).applyQuaternion(s.instrumento.grupo.quaternion)
    expect(Math.abs(x.dot(mas.clone().sub(menos).normalize()))).toBeGreaterThan(0.99)
    // Y las argollas se acuestan hacia la punta más cercana, fuera del campo, sin meterse en la piel.
    const mango = new THREE.Vector3(0, 1, 0).applyQuaternion(s.instrumento.grupo.quaternion)
    expect(mango.dot(s.normal)).toBeCloseTo(Math.cos(Math.PI / 4), 5)
  })

  it('lo puesto antes de cortar, sin herida que seguir, se posa como antes', () => {
    const { piel, heridas } = pielYFascia()
    const s = enLaEscena(farabeuf({ plano: 'piel', incision: 9, aperturaMm: 0 }), piel)
    expect(labioDelSeparador(s, heridas)).toBeNull()
    posarSeparador(s, 1, heridas)
    expect(s.instrumento.grupo.position.distanceTo(s.punto.clone().addScaledVector(s.normal, 0.4))).toBeLessThan(1e-9)
  })
})

describe('un Farabeuf de la fascia o del músculo cuelga del borde de la piel, a la vista (D-413)', () => {
  // Cristóbal, 2026-11-17: «desaparecen los farabeuf». El codo iba al labio hondo, un milímetro sobre la fascia, y el
  // mango tendido quedaba bajo la piel de encima: la herida seguía abierta y no se veía qué la sostenía.
  const grados = (a: THREE.Vector3, b: THREE.Vector3) => (a.angleTo(b) * 180) / Math.PI
  const ejes = (s: SeparadorEnEscena) => ({
    pala: new THREE.Vector3(0, 0, -1).applyQuaternion(s.instrumento.grupo.quaternion),
    mango: new THREE.Vector3(0, 1, 0).applyQuaternion(s.instrumento.grupo.quaternion),
  })
  /** El borde de la piel del lado hacia el que se aparta el labio del separador. */
  const bordeDeLaPiel = (piel: HeridaEnCapa, s: SeparadorEnEscena, t: number) => {
    const mas = labioEnLaPosicion(piel, 1, t)!.ahora
    const menos = labioEnLaPosicion(piel, -1, t)!.ahora
    return mas.clone().sub(menos).dot(s.direccion) >= 0 ? mas : menos
  }

  it('el codo queda un milímetro sobre el borde de la piel y la pala baja por la herida hasta el labio de la fascia', () => {
    const { piel, fascia, heridas } = pielYFascia()
    const s = enLaEscena(farabeuf(), fascia)
    aplicarSeparadoresALasHeridas(heridas, [s.datos], [], 1, posicionEn(s.punto))
    posarSeparador(s, 1, heridas)
    const codo = s.instrumento.grupo.position
    const borde = bordeDeLaPiel(piel, s, posicionBajoLaHerida(piel, s.punto, 1)!)
    expect(codo.z).toBeCloseTo(borde.z + 1, 6)
    // Dentro de la herida de la piel, no sobre la piel sana.
    expect(codo.clone().sub(borde).dot(s.direccion)).toBeLessThan(0)
    // La recta de la pala pasa por el labio que sostiene: la hoja lo engancha, cinco milímetros más abajo.
    const { pala } = ejes(s)
    const labio = labioDelSeparador(s, heridas)!.ahora
    const enLaRecta = new THREE.Line3(codo.clone(), codo.clone().add(pala)).closestPointToPoint(labio, false, new THREE.Vector3())
    expect(enLaRecta.distanceTo(labio)).toBeLessThan(1e-6)
  })

  it('con el mango a 15° de la piel, hacia fuera, y la pala a 15° de la vertical, como la hoja de la piel', () => {
    const { fascia, heridas } = pielYFascia()
    const s = enLaEscena(farabeuf(), fascia)
    aplicarSeparadoresALasHeridas(heridas, [s.datos], [], 1, posicionEn(s.punto))
    posarSeparador(s, 1, heridas)
    const { pala, mango } = ejes(s)
    const arriba = new THREE.Vector3(0, 0, 1)
    expect(90 - grados(mango, arriba)).toBeCloseTo(15, 3)
    expect(grados(pala, arriba.clone().negate())).toBeCloseTo(15, 3)
    expect(mango.dot(s.direccion)).toBeGreaterThan(0.9)
  })

  it('con la piel sin abrir, el codo no sale de su herida: no cae sobre la piel sana', () => {
    // Sin `posicionEn` la piel no se entera del separador y sigue cerrada; el labio de la fascia, abierto 12 mm, queda
    // bajo la piel sana, y el codo puesto sobre la recta de la pala caería 10 mm fuera, encima de ella.
    const { piel, fascia, heridas } = pielYFascia()
    const s = enLaEscena(farabeuf(), fascia)
    aplicarSeparadoresALasHeridas(heridas, [s.datos], [], 1)
    expect(piel.mas).toBe(0)
    posarSeparador(s, 1, heridas)
    const codo = s.instrumento.grupo.position
    const borde = bordeDeLaPiel(piel, s, posicionBajoLaHerida(piel, s.punto, 1)!)
    expect(codo.clone().sub(borde).dot(s.direccion)).toBeLessThanOrEqual(1e-6)
    expect(codo.z).toBeCloseTo(borde.z + 1, 6)
  })

  it('con el labio hondo de verdad, el codo no se va al medio de la herida: se queda junto al borde de la piel', () => {
    // El músculo del caso 3 abría a unos 38 mm bajo la piel. La recta de la pala a 15° que pasa por su labio ponía el
    // codo diez milímetros hacia el centro, flotando en medio de la herida, y la hoja de 25 mm no llegaba a nada.
    const escena = new THREE.Scene()
    const piel = capaCortada('Piel', 0, 20, 1, escena)
    const musculo = capaCortada('Musculo', -38, 15, 3, escena)
    const heridas = new Map<CapaDeLaHerida, HeridaEnCapa[]>([
      ['piel', [piel]],
      ['musculo', [musculo]],
    ])
    const s = enLaEscena(farabeuf({ plano: 'musculo', incision: 3 }), musculo)
    aplicarSeparadoresALasHeridas(heridas, [s.datos], [], 1, posicionEn(s.punto))
    expect(piel.mas).toBeGreaterThan(5)
    posarSeparador(s, 1, heridas)
    const codo = s.instrumento.grupo.position
    const borde = bordeDeLaPiel(piel, s, posicionBajoLaHerida(piel, s.punto, 1)!)
    // Cuatro milímetros dentro, como la hoja de la piel, y uno por encima del borde.
    expect(borde.clone().sub(codo).dot(s.direccion)).toBeCloseTo(4, 6)
    expect(codo.z).toBeCloseTo(borde.z + 1, 6)
    const { pala, mango } = ejes(s)
    expect(90 - grados(mango, new THREE.Vector3(0, 0, 1))).toBeCloseTo(15, 3)
    expect(grados(pala, new THREE.Vector3(0, 0, -1))).toBeCloseTo(15, 3)
  })

  it('sin piel cortada encima —un caso sin piel, o fuera de su herida—, como antes: el codo sobre el labio hondo', () => {
    const { fascia } = pielYFascia()
    const heridas = new Map<CapaDeLaHerida, HeridaEnCapa[]>([['fascia', [fascia]]])
    const s = enLaEscena(farabeuf(), fascia)
    aplicarSeparadoresALasHeridas(heridas, [s.datos], [], 1)
    posarSeparador(s, 1, heridas)
    const borde = labioDelSeparador(s, heridas)!
    const esperado = borde.ahora.clone().addScaledVector(s.normal, 1).addScaledVector(s.direccion, -4)
    expect(s.instrumento.grupo.position.distanceTo(esperado)).toBeLessThan(1e-6)
  })
})

describe('con un separador dentro, la incisión deja de marcarse (P-008 E1)', () => {
  it('recién puesto, sin abrir todavía, la herida queda sostenida y su cinta se aparta', () => {
    const { piel, heridas } = pielYFascia()
    const s = farabeuf({ plano: 'piel', incision: 1, aperturaMm: 0 })
    aplicarSeparadoresALasHeridas(heridas, [s], [], 1)
    expect(piel.mas).toBe(0)
    expect(piel.sostenida).toBe(true)
    expect(piel.cinta.visible).toBe(false)
    // Al quitarlo, la incisión cerrada vuelve a verse.
    aplicarSeparadoresALasHeridas(heridas, [], [], 1)
    expect(piel.sostenida).toBe(false)
    expect(piel.cinta.visible).toBe(true)
  })

  it('un separador de la piel no sostiene la fascia de debajo: su cinta sigue a la vista', () => {
    const { fascia, heridas } = pielYFascia()
    aplicarSeparadoresALasHeridas(heridas, [farabeuf({ plano: 'piel', incision: 1, aperturaMm: 0 })], [], 1)
    expect(fascia.sostenida).toBe(false)
    expect(fascia.cinta.visible).toBe(true)
  })
})

describe('el Hohmann apoyado en el hueso', () => {
  it('deja la punta donde está y bascula el mango hacia lo que aparta', () => {
    const { piel } = pielYFascia()
    const s = enLaEscena(farabeuf({ tipo: 'palanca', plano: 'hueso', incision: undefined, aperturaMm: 0 }), piel)
    posarSeparador(s, 1)
    const punta = s.instrumento.grupo.position.clone()
    const mango0 = new THREE.Vector3(0, 1, 0).applyQuaternion(s.instrumento.grupo.quaternion)

    s.datos.aperturaMm = s.datos.maximoMm
    posarSeparador(s, 1)
    expect(s.instrumento.grupo.position.distanceTo(punta)).toBeLessThan(1e-9)
    const mango = new THREE.Vector3(0, 1, 0).applyQuaternion(s.instrumento.grupo.quaternion)
    const grados = (mango.angleTo(mango0) * 180) / Math.PI
    expect(grados).toBeCloseTo(35, 0)
    expect(mango.dot(s.direccion)).toBeGreaterThan(0)
  })

  // D-432: «No he podido utilizar nunca el hohman». Solo se fijaba el mango y el giro alrededor de él quedaba al azar: la
  // pala salía hacia cualquier lado, a menudo cruzada sobre la herida, y la punta no abrazaba el hueso.
  it('la pala va hacia el labio que aparta, cerrado y abierto', () => {
    const { piel } = pielYFascia()
    for (const lado of [1, -1] as const) {
      const s = enLaEscena(farabeuf({ tipo: 'palanca', plano: 'hueso', incision: undefined, aperturaMm: 0, lado }), piel)
      s.direccion.multiplyScalar(lado)
      for (const apertura of [0, s.datos.maximoMm]) {
        s.datos.aperturaMm = apertura
        posarSeparador(s, 1)
        // El modelo lleva la pala hacia −Z, con el origen en la punta, en ángulo recto con el vástago.
        const pala = new THREE.Vector3(0, 0, -1).applyQuaternion(s.instrumento.grupo.quaternion)
        const mango = new THREE.Vector3(0, 1, 0).applyQuaternion(s.instrumento.grupo.quaternion)
        expect(pala.dot(mango)).toBeCloseTo(0, 6)
        // En el plano de la normal y del lado que aparta: ni cruzada sobre la herida ni a lo largo de ella.
        expect(pala.dot(new THREE.Vector3().crossVectors(s.normal, s.direccion).normalize())).toBeCloseTo(0, 6)
        // Hacia el labio que aparta y, cerrado, hacia abajo: rodea el borde del hueso. Abierto, la báscula de 35° la acerca a la
        // normal, pero sigue del lado que aparta.
        expect(pala.dot(s.direccion)).toBeGreaterThan(apertura === 0 ? 0.5 : 0.1)
        if (apertura === 0) expect(pala.dot(s.normal)).toBeLessThan(0)
      }
    }
  })

  it('el hueso hondo bajo el abordaje se reconoce por lo que se aparta de lado, no por lo hondo', () => {
    const { piel } = pielYFascia()
    // Nueve centímetros bajo la piel, como el fémur de un muslo grueso: más de lo que `posicionBajoLaHerida` admite.
    const hueso = new THREE.Vector3(5, 8, -HONDURA_PARA_CAMBIAR_DE_PLANO_MM - 10)
    expect(posicionBajoLaHerida(piel, hueso, 1)).toBeNull()
    const bajo = deLadoDeLaHerida(piel, hueso, 1)!
    expect(bajo.t).toBeCloseTo(25 / 40, 2)
    // El trazo va por y = 0,3.
    expect(bajo.deLadoMm).toBeCloseTo(7.7, 1)
    expect(bajo.deLadoMm).toBeLessThan(LIMITE_PARA_COLOCAR_MM)
    expect(deLadoDeLaHerida(piel, new THREE.Vector3(5, 40, -HONDURA_PARA_CAMBIAR_DE_PLANO_MM - 10), 1)!.deLadoMm).toBeGreaterThan(LIMITE_PARA_COLOCAR_MM)
  })
})

describe('el mango de la hoja no se mete en la piel que alza un hueso (D-423)', () => {
  // En la L de la pierna del taller, el Farabeuf del colgajo quedó sobre el trozo de tibia, que alza la piel uno a tres
  // milímetros bajo ella: el mango, tendido a 15° del plano en el labio, enseñaba la punta cortada por el borde de la piel.
  const grados = (a: THREE.Vector3, b: THREE.Vector3) => (a.angleTo(b) * 180) / Math.PI

  /** Un Farabeuf de mentira: un mango de 100 × 14 mm a lo largo de +Y y una pala de 25 mm hacia −Z, con su caja. */
  function conModelo(s: SeparadorEnEscena) {
    const raiz = new THREE.Group()
    const mango = new THREE.Mesh(new THREE.BoxGeometry(14, 100, 1).translate(0, 50, 0))
    const pala = new THREE.Mesh(new THREE.BoxGeometry(14, 1, 25).translate(0, 0, -12.5))
    raiz.add(mango, pala)
    s.instrumento.grupo.add(raiz)
    s.instrumento.herramienta = prepararHerramienta(raiz)
    return s
  }

  /**
   * Alza la piel por fuera del labio abierto con un bulto de `alto` mm centrado a `lejos` mm de él, como el hueso de
   * debajo. Se mide desde el labio de ahora: desde el sitio del clic, el bulto alzaba también el labio apartado.
   */
  function bulto(piel: HeridaEnCapa, s: SeparadorEnEscena, heridas: Map<CapaDeLaHerida, HeridaEnCapa[]>, alto: number, lejos: number) {
    const borde = labioDelSeparador(s, heridas)!.ahora
    const posiciones = piel.malla.geometry.getAttribute('position') as THREE.BufferAttribute
    const p = new THREE.Vector3()
    for (let i = 0; i < posiciones.count; i++) {
      p.fromBufferAttribute(posiciones, i)
      const fuera = p.clone().sub(borde).dot(s.direccion)
      if (fuera < 2) continue
      posiciones.setZ(i, p.z + alto * Math.exp(-(((fuera - lejos) / 8) ** 2)))
    }
    posiciones.needsUpdate = true
  }

  /** Lo que queda cada vértice de la piel bajo el mango por debajo de él, en mm: el menor. */
  function holguraBajoElMango(piel: HeridaEnCapa, s: SeparadorEnEscena) {
    const giro = s.instrumento.grupo.quaternion
    const codo = s.instrumento.grupo.position
    const m = new THREE.Vector3(0, 1, 0).applyQuaternion(giro)
    const u = new THREE.Vector3(0, 0, 1).applyQuaternion(giro)
    const l = new THREE.Vector3(1, 0, 0).applyQuaternion(giro)
    const posiciones = piel.malla.geometry.getAttribute('position') as THREE.BufferAttribute
    let menor = Infinity
    for (let i = 0; i < posiciones.count; i++) {
      const rel = new THREE.Vector3().fromBufferAttribute(posiciones, i).applyMatrix4(piel.malla.matrixWorld).sub(codo)
      const a = rel.dot(m)
      if (a <= 2 || a > 100 || Math.abs(rel.dot(l)) > 7) continue
      menor = Math.min(menor, -rel.dot(u))
    }
    return menor
  }

  it('sobre la piel plana, el mango sigue tendido a 15° de ella', () => {
    const { piel, heridas } = pielYFascia()
    const s = conModelo(enLaEscena(farabeuf({ plano: 'piel', incision: 1, aperturaMm: 12 }), piel))
    aplicarSeparadoresALasHeridas(heridas, [s.datos], [], 1)
    posarSeparador(s, 1, heridas)
    const mango = new THREE.Vector3(0, 1, 0).applyQuaternion(s.instrumento.grupo.quaternion)
    expect(90 - grados(mango, s.normal)).toBeCloseTo(15, 3)
  })

  it('con la piel alzada 12 mm a 15 mm del labio, el mango sube lo justo para pasar un milímetro por encima', () => {
    const { piel, heridas } = pielYFascia()
    const s = conModelo(enLaEscena(farabeuf({ plano: 'piel', incision: 1, aperturaMm: 12 }), piel))
    aplicarSeparadoresALasHeridas(heridas, [s.datos], [], 1)
    // El bulto se pone después de abrir, como el del lienzo (`abultamiento.alDia`): componer la piel lo borraría.
    bulto(piel, s, heridas, 12, 15)
    // Tendido a 15°, el mango pasaría por debajo de la cima del bulto.
    const antes = enLaEscena(s.datos, piel)
    antes.punto = s.punto
    posarSeparador(antes, 1, heridas)
    expect(holguraBajoElMango(piel, conModelo(antes))).toBeLessThan(0)

    posarSeparador(s, 1, heridas)
    const giro = s.instrumento.grupo.quaternion
    const mango = new THREE.Vector3(0, 1, 0).applyQuaternion(giro)
    const pala = new THREE.Vector3(0, 0, -1).applyQuaternion(giro)
    expect(90 - grados(mango, s.normal)).toBeGreaterThan(20)
    expect(holguraBajoElMango(piel, s)).toBeGreaterThan(1 - 1e-6)
    // Lo justo: medio milímetro más de giro y ya no le haría falta.
    expect(holguraBajoElMango(piel, s)).toBeLessThan(1.3)
    // Es una sola pieza: la pala sigue en ángulo recto con el mango, y el codo, en su sitio.
    expect(Math.abs(pala.dot(mango))).toBeLessThan(1e-9)
    const borde = labioDelSeparador(s, heridas)!
    const codo = borde.ahora.clone().addScaledVector(s.normal, 1).addScaledVector(s.direccion, -4)
    expect(s.instrumento.grupo.position.distanceTo(codo)).toBeLessThan(1e-6)
  })

  it('lo que pide el labio junto al codo no lo levanta: es el que la hoja sostiene', () => {
    const { piel, heridas } = pielYFascia()
    const s = conModelo(enLaEscena(farabeuf({ plano: 'piel', incision: 1, aperturaMm: 12 }), piel))
    aplicarSeparadoresALasHeridas(heridas, [s.datos], [], 1)
    posarSeparador(s, 1, heridas)
    // Un vértice de la piel a milímetro y medio del codo, medio milímetro por encima del mango: girando, pedía 60°.
    const giro = s.instrumento.grupo.quaternion
    const codo = s.instrumento.grupo.position.clone()
    const alli = codo
      .clone()
      .addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(giro), 1.5)
      .addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(giro), 0.5)
    const posiciones = piel.malla.geometry.getAttribute('position') as THREE.BufferAttribute
    const cadena = new Set([...piel.corte.labios.mas, ...piel.corte.labios.menos])
    let cerca = -1
    for (let i = 0; i < posiciones.count; i++) {
      if (cadena.has(i)) continue
      if (cerca < 0 || new THREE.Vector3().fromBufferAttribute(posiciones, i).distanceTo(alli) < new THREE.Vector3().fromBufferAttribute(posiciones, cerca).distanceTo(alli)) cerca = i
    }
    posiciones.setXYZ(cerca, alli.x, alli.y, alli.z)
    posarSeparador(s, 1, heridas)
    const mango = new THREE.Vector3(0, 1, 0).applyQuaternion(s.instrumento.grupo.quaternion)
    expect(90 - grados(mango, s.normal)).toBeCloseTo(15, 3)
  })

  it('sobre un bulto que pide más de 55° de más, el mango se queda en ese tope y no se pone de pie', () => {
    const { piel, heridas } = pielYFascia()
    const s = conModelo(enLaEscena(farabeuf({ plano: 'piel', incision: 1, aperturaMm: 12 }), piel))
    aplicarSeparadoresALasHeridas(heridas, [s.datos], [], 1)
    bulto(piel, s, heridas, 200, 10)
    posarSeparador(s, 1, heridas)
    const mango = new THREE.Vector3(0, 1, 0).applyQuaternion(s.instrumento.grupo.quaternion)
    expect(90 - grados(mango, s.normal)).toBeCloseTo(15 + 55, 3)
  })
})

describe('la hoja de la piel engancha el labio que se ve (D-423)', () => {
  // En la L del caso 3 el Farabeuf del labio de abajo enganchaba la fascia superficial, cortada con el mismo trazo cuatro
  // milímetros y medio por debajo, y no la subía el bulto del trozo de tibia: el mango salía bajo la piel que se veía.

  it('de la piel y la fascia superficial cortadas con el mismo trazo, la de fuera, aunque el clic quede más cerca de la otra', () => {
    const escena = new THREE.Scene()
    const fascia = capaCortada('Fascia_superficial', -4.5, 20, 1, escena)
    const piel = capaCortada('Piel', 0, 20, 1, escena)
    const heridas = new Map<CapaDeLaHerida, HeridaEnCapa[]>([['piel', [fascia, piel]]])
    const s = enLaEscena(farabeuf({ plano: 'piel', incision: 1, aperturaMm: 12 }), fascia)
    aplicarSeparadoresALasHeridas(heridas, [s.datos], [], 1)
    const labio = labioDelSeparador(s, heridas)!
    expect(labio.herida).toBe(piel)
    posarSeparador(s, 1, heridas)
    const codo = labio.ahora.clone().addScaledVector(s.normal, 1).addScaledVector(s.direccion, -4)
    expect(s.instrumento.grupo.position.distanceTo(codo)).toBeLessThan(1e-6)
  })

  it('una herida más alta que no está apilada sobre su labio —la otra rama de una L— no cuenta', () => {
    const escena = new THREE.Scene()
    const piel = capaCortada('Piel', 0, 20, 1, escena)
    const otra = capaCortada('Piel', 3, 20, 1, escena)
    otra.malla.position.y = 20
    escena.updateMatrixWorld(true)
    const heridas = new Map<CapaDeLaHerida, HeridaEnCapa[]>([['piel', [piel, otra]]])
    const s = enLaEscena(farabeuf({ plano: 'piel', incision: 1, aperturaMm: 12 }), piel)
    aplicarSeparadoresALasHeridas(heridas, [s.datos], [], 1)
    expect(labioDelSeparador(s, heridas)!.herida).toBe(piel)
  })

  /** Una losa de piel de 80 mm con sus dos caras, 4 mm de grosor, cortada a lo largo de x con su pared. */
  function losaCortada() {
    const cara = (z: number, alReves: boolean) => {
      const n = 41
      const posiciones: number[] = []
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) posiciones.push(-40 + 2 * i, -40 + 2 * j, z)
      const indices: number[] = []
      const v = (i: number, j: number) => j * n + i
      for (let j = 0; j < n - 1; j++)
        for (let i = 0; i < n - 1; i++) {
          const t =
            (i + j) % 2 === 0
              ? [v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j), v(i + 1, j + 1), v(i, j + 1)]
              : [v(i, j), v(i + 1, j), v(i, j + 1), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1)]
          if (alReves) for (let k = 0; k < t.length; k += 3) indices.push(t[k], t[k + 2], t[k + 1])
          else indices.push(...t)
        }
      return { posiciones, indices }
    }
    const a = cara(0, false)
    const b = cara(-4, true)
    const desde = a.posiciones.length / 3
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from([...a.posiciones, ...b.posiciones]), 3))
    g.setIndex([...a.indices, ...b.indices.map((i) => i + desde)])
    const malla = new THREE.Mesh(g, new THREE.MeshStandardMaterial())
    malla.name = 'Piel'
    malla.updateMatrixWorld(true)
    const puntos: THREE.Vector3[] = []
    const normales: THREE.Vector3[] = []
    for (let x = -25; x <= 25; x++) {
      puntos.push(new THREE.Vector3(x, 0.37, 0))
      normales.push(new THREE.Vector3(0, 0, 1))
    }
    const piel = cortarCapa(malla, puntos, normales, { profundidad: 14, alcance: 30, unidadesPorMm: 1, incision: 1, pared: 6 })!
    return { piel, heridas: new Map<CapaDeLaHerida, HeridaEnCapa[]>([['piel', [piel]]]) }
  }

  it('con el borde alzado sobre la cadena del labio —el bulto del hueso sube la piel y no la cadena—, lo engancha arriba', () => {
    const { piel, heridas } = losaCortada()
    const s = enLaEscena(farabeuf({ plano: 'piel', incision: 1, aperturaMm: 12 }), piel)
    aplicarSeparadoresALasHeridas(heridas, [s.datos], [], 1)
    const cadena = labioDelSeparador(s, heridas)!.ahora.clone()
    // Plano, el borde que se ve es la cadena: el codo, un milímetro sobre ella, como siempre.
    posarSeparador(s, 1, heridas)
    const comoSiempre = cadena.clone().addScaledVector(s.normal, 1).addScaledVector(s.direccion, -4)
    expect(s.instrumento.grupo.position.distanceTo(comoSiempre)).toBeLessThan(1e-6)
    // Todo lo de ese lado sube seis milímetros, salvo la cadena.
    const enLaCadena = new Set(piel.corte.labios.mas)
    const posiciones = piel.malla.geometry.getAttribute('position') as THREE.BufferAttribute
    const p = new THREE.Vector3()
    for (let i = 0; i < posiciones.count; i++) {
      if (enLaCadena.has(i)) continue
      p.fromBufferAttribute(posiciones, i)
      if (p.clone().sub(cadena).dot(s.direccion) > -0.5) posiciones.setZ(i, p.z + 6)
    }
    posarSeparador(s, 1, heridas)
    const arriba = cadena.clone().addScaledVector(s.normal, 6 + 1).addScaledVector(s.direccion, -4)
    expect(s.instrumento.grupo.position.distanceTo(arriba)).toBeLessThan(0.05)
  })
})
