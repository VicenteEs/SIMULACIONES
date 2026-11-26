import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import {
  actualizarLaCefalica,
  axialDeLaCadera,
  crearLaGuiaCefalica,
  crearLaHoja,
  esFemur,
  lateralDelClavo,
  lineaDeLaHoja,
  medirLaCadera,
  medirLaEntradaEnElFemur,
  trozosDelHueso,
} from '@/components/simulador/caderaEnLaEscena'
import { colocarElClavo, crearEnclavado, enElTrayecto, ponerLaEntrada, transversalDelClavo } from '@/components/simulador/enclavadoEnLaEscena'
import { restaurarLoColocado, serializarLoColocado } from '@/components/simulador/sesionDeLoColocado'
import type { Taller } from '@/components/simulador/LienzoQuirurgico'

/**
 * La cadera en la escena (P-017 E11): se mide sobre un fémur derecho de prueba, armado con piezas de geometría cuya respuesta se
 * conoce —la diáfisis vertical por el origen, la cabeza de 22 mm de radio a 130° y 10° de anteversión, la punta del trocánter en un
 * cono—, y se recorre con él lo del PFNA: la entrada, la línea de la hoja, la aguja, la medida y la hoja.
 */

const MM = 1000
const u = 1 / MM
const NOMBRE = 'Clavo cefalomedular PFNA 10 × 240 mm'

// El fémur derecho: lateral es −X, medial +X, delante +Z, arriba +Y (`ejesDelPaciente('y')`).
const RADIO_DE_LA_CABEZA_MM = 22
const CCD = 130
const ANTEVERSION = 10
const BASE_DEL_CUELLO = new THREE.Vector3(0, 0.04, 0)
const LARGO_DEL_CUELLO_MM = 55
const PUNTA_DEL_TROCANTER = new THREE.Vector3(-0.012, 0.075, 0)

function cuelloEsperado(): THREE.Vector3 {
  const a = (CCD * Math.PI) / 180
  const v = (ANTEVERSION * Math.PI) / 180
  // A 130° de la diáfisis (hacia distal es −Y) y girado 10° hacia delante.
  return new THREE.Vector3(Math.sin(a) * Math.cos(v), -Math.cos(a), Math.sin(a) * Math.sin(v)).normalize()
}
const centroEsperado = () => BASE_DEL_CUELLO.clone().addScaledVector(cuelloEsperado(), LARGO_DEL_CUELLO_MM * u)

/** Una barra de `desde` a `hasta` con anillos cada 2 mm: los cortes de la medida buscan vértices a ±2,5 mm. */
function barra(desde: THREE.Vector3, hasta: THREE.Vector3, radioMm: number): THREE.BufferGeometry {
  const largo = desde.distanceTo(hasta)
  const g = new THREE.CylinderGeometry(radioMm * u, radioMm * u, largo, 32, Math.max(1, Math.round((largo * MM) / 2)), true)
  const m = new THREE.Matrix4().compose(
    desde.clone().add(hasta).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), hasta.clone().sub(desde).normalize()),
    new THREE.Vector3(1, 1, 1),
  )
  return g.applyMatrix4(m)
}

/** El fémur partido en dos trozos con los nombres del atlas, y un bíceps femoral al lado que no es fémur. */
function femurDePrueba(): { raiz: THREE.Group; proximal: THREE.Object3D; distal: THREE.Mesh } {
  const material = new THREE.MeshBasicMaterial()
  const raiz = new THREE.Group()
  const proximal = new THREE.Group()
  proximal.name = 'Femur_derecho_2_fragmento_proximal'
  const cabeza = new THREE.Mesh(new THREE.SphereGeometry(RADIO_DE_LA_CABEZA_MM * u, 48, 32).translate(...centroEsperado().toArray()), material)
  const cuello = new THREE.Mesh(barra(BASE_DEL_CUELLO, centroEsperado().addScaledVector(cuelloEsperado(), -12 * u), 15), material)
  const trocanter = new THREE.Mesh(new THREE.ConeGeometry(10 * u, 40 * u, 24).translate(PUNTA_DEL_TROCANTER.x, PUNTA_DEL_TROCANTER.y - 0.02, 0), material)
  const metafisis = new THREE.Mesh(barra(new THREE.Vector3(0, -0.02, 0), new THREE.Vector3(0, 0.03, 0), 16), material)
  proximal.add(cabeza, cuello, trocanter, metafisis)
  const distal = new THREE.Mesh(barra(new THREE.Vector3(0, -0.36, 0), new THREE.Vector3(0, -0.022, 0), 13), material)
  distal.name = 'Femur_derecho_1_fragmento_distal'
  const biceps = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.2, 0.02), material)
  biceps.name = 'Cabeza_larga_del_biceps_femoral_derecho_1'
  biceps.position.set(-0.04, -0.1, -0.04)
  raiz.add(proximal, distal, biceps)
  raiz.updateMatrixWorld(true)
  return { raiz, proximal, distal }
}

/** Entrada en la punta del trocánter y el PFNA metido `avanceMm`, con la cadera ya medida por el primer aviso. */
function conElClavo(avanceMm: number) {
  const { raiz, proximal } = femurDePrueba()
  const escena = new THREE.Scene()
  escena.add(raiz)
  escena.updateMatrixWorld(true)
  const pieza = proximal.children[2] as THREE.Mesh
  const m = medirLaEntradaEnElFemur({ punto: PUNTA_DEL_TROCANTER.clone(), pieza, huesos: [raiz], eje: 'y', milimetrosPorUnidad: MM, istmoMm: 12 })!
  const e = crearEnclavado()
  ponerLaEntrada(escena, e, PUNTA_DEL_TROCANTER.clone(), new THREE.Vector3(0, 1, 0), m.canal, MM, { proximal: m.proximal, distal: m.distal, ejeDelCanal: m.ejeDelCanal }, m.juicio)
  colocarElClavo(escena, e, { diametroMm: 10, largoMm: 240, nombre: NOMBRE }, avanceMm, MM)
  return { escena, raiz, e, entrada: m }
}

/** Mete el clavo hasta donde la línea de la hoja cruza la cabeza más cerca de 5 mm por debajo de su centro, como pide la técnica. */
function conElClavoASuAltura() {
  let mejor: { avance: number; arriba: number } | null = null
  for (let avance = 200; avance <= 270; avance += 1) {
    const { escena, raiz, e } = conElClavo(avance)
    const estado = actualizarLaCefalica(escena, e, [raiz], 'y', MM)
    const arriba = estado?.linea?.arribaMm
    if (arriba !== undefined && (!mejor || Math.abs(arriba + 5) < Math.abs(mejor.arriba + 5))) mejor = { avance, arriba }
  }
  return conElClavo(mejor!.avance)
}

describe('medir la cadera sobre las mallas', () => {
  it('reconoce el fémur por el nombre del hueso, y no por «femoral»', () => {
    const { raiz, proximal, distal } = femurDePrueba()
    expect(esFemur(distal)).toBe(true)
    expect(esFemur(proximal.children[0])).toBe(true)
    expect(esFemur(raiz.children[2])).toBe(false)
    expect(trozosDelHueso([raiz], distal)).toHaveLength(5)
  })

  it('encuentra la cabeza, el cuello, el ángulo, la anteversión y la punta del trocánter', () => {
    const { raiz, distal } = femurDePrueba()
    const c = medirLaCadera(trozosDelHueso([raiz], distal), 'y', MM)!
    expect(c.cabeza.centro.distanceTo(centroEsperado()) * MM).toBeLessThan(0.5)
    expect(c.cabeza.radioMm).toBeCloseTo(RADIO_DE_LA_CABEZA_MM, 0)
    expect(c.cuello.angleTo(cuelloEsperado()) * (180 / Math.PI)).toBeLessThan(2)
    expect(c.cervicodiafisarioGrados).toBeCloseTo(CCD, -0.5)
    expect(c.anteversionGrados).toBeCloseTo(ANTEVERSION, -0.5)
    expect(c.puntaDelTrocanter.distanceTo(PUNTA_DEL_TROCANTER) * MM).toBeLessThan(0.5)
    expect(c.lateral.x).toBeLessThan(-0.99)
    expect(c.ejeDelCanal.haciaDistal.y).toBeLessThan(-0.999)
  })

  it('no mide lo que no es un fémur proximal: un trozo de diáfisis solo', () => {
    const { distal } = femurDePrueba()
    expect(medirLaCadera([distal], 'y', MM)).toBeNull()
  })
})

describe('la entrada del PFNA', () => {
  it('en la punta del trocánter es buena, y el canal baja por el eje de la diáfisis', () => {
    const { raiz, proximal } = femurDePrueba()
    const m = medirLaEntradaEnElFemur({ punto: PUNTA_DEL_TROCANTER.clone(), pieza: proximal.children[0], huesos: [raiz], eje: 'y', milimetrosPorUnidad: MM, istmoMm: null })!
    expect(m.juicio).toEqual({ buena: true, aviso: null })
    expect(m.proximal.name).toBe('Femur_derecho_2_fragmento_proximal')
    expect(m.distal?.name).toBe('Femur_derecho_1_fragmento_distal')
    // Apunta al eje a 240 mm: baja hacia medial, desde los 12 mm por fuera del eje.
    expect(m.canal.direccion.y).toBeLessThan(-0.99)
    expect(m.canal.direccion.x).toBeGreaterThan(0)
    expect(m.canal.largoDelCanalMm).toBeGreaterThan(400)
  })

  it('hacia la fosa piriforme, o lejos de la punta, no sirve', () => {
    const { raiz, proximal } = femurDePrueba()
    const medir = (punto: THREE.Vector3) =>
      medirLaEntradaEnElFemur({ punto, pieza: proximal.children[0], huesos: [raiz], eje: 'y', milimetrosPorUnidad: MM, istmoMm: null })!.juicio
    expect(medir(PUNTA_DEL_TROCANTER.clone().add(new THREE.Vector3(0.012, -0.005, 0))).buena).toBe(false)
    expect(medir(PUNTA_DEL_TROCANTER.clone().add(new THREE.Vector3(0, -0.03, 0))).buena).toBe(false)
    expect(medir(PUNTA_DEL_TROCANTER.clone().add(new THREE.Vector3(0, 0, 0.012))).buena).toBe(false)
  })

  it('no es un fémur: vale la entrada de siempre', () => {
    const { raiz } = femurDePrueba()
    expect(medirLaEntradaEnElFemur({ punto: new THREE.Vector3(), pieza: raiz.children[2], huesos: [raiz], eje: 'y', milimetrosPorUnidad: MM, istmoMm: null })).toBeNull()
  })
})

describe('la línea de la hoja y lo del cuello', () => {
  it('el clavo más hundido baja la línea, y el giro la lleva hacia delante', () => {
    // 35 mm fuera, la hoja va alta. Con el clavo curvo (P-017 E12) la línea sale a 130° de la diáfisis y no de la recta del canal, y
    // a igual avance pasa unos 10 mm más abajo: con 25 mm fuera, como antes de E12, ya llega a su altura.
    const alto = conElClavo(205)
    const bajo = conElClavo(245)
    const a = actualizarLaCefalica(alto.escena, alto.e, [alto.raiz], 'y', MM)!.linea!
    const b = actualizarLaCefalica(bajo.escena, bajo.e, [bajo.raiz], 'y', MM)!.linea!
    expect(b.arribaMm).toBeLessThan(a.arribaMm - 20)
    expect(a.altura.bien).toBe(false)
    // Sin girar, la línea va en el plano frontal y pasa por detrás de una cabeza con 10° de anteversión.
    expect(b.delanteMm).toBeLessThan(-3)
    bajo.e.versionGrados = 10
    const girada = actualizarLaCefalica(bajo.escena, bajo.e, [bajo.raiz], 'y', MM)!.linea!
    expect(girada.delanteMm).toBeGreaterThan(b.delanteMm + 5)
    // El clavo gira sobre su eje, por fuera de la base del cuello: el giro que centra la línea se acerca a la anteversión, sin ser ella.
    let centrada = { version: 0, delante: Infinity }
    for (let v = 0; v <= 20; v++) {
      bajo.e.versionGrados = v
      const d = actualizarLaCefalica(bajo.escena, bajo.e, [bajo.raiz], 'y', MM)!.linea!.delanteMm
      if (Math.abs(d) < Math.abs(centrada.delante)) centrada = { version: v, delante: d }
    }
    expect(centrada.version).toBeGreaterThanOrEqual(5)
    expect(centrada.version).toBeLessThanOrEqual(12)
    expect(Math.abs(centrada.delante)).toBeLessThan(1)
  })

  it('la hoja sale a 130° de la diáfisis del clavo curvo, y su extremo va 6° hacia fuera de ella (P-017 E12)', () => {
    const { escena, raiz, e } = conElClavoASuAltura()
    actualizarLaCefalica(escena, e, [raiz], 'y', MM)
    const angulo = (a: THREE.Vector3, b: THREE.Vector3) => (Math.acos(Math.min(1, a.dot(b))) * 180) / Math.PI
    const linea = lineaDeLaHoja(e, e.cadera!.medida!, [raiz], MM, new THREE.Vector3(0, 0, 1))!
    const diafisis = enElTrayecto(e, e.clavo!.avanceMm, MM)!.tangente
    expect(angulo(linea.direccion, diafisis)).toBeCloseTo(CCD, 6)
    // El tramo proximal, de 70 mm, y la diáfisis: los 6° del desvío, en el plano frontal.
    const proximal = enElTrayecto(e, e.clavo!.avanceMm - 240 + 30, MM)!.tangente
    expect(angulo(proximal, diafisis)).toBeCloseTo(6, 3)
    // Fuera es −X en este fémur derecho, y el agujero de la hoja está en el tramo proximal, a 60 mm del extremo.
    expect(e.entrada!.canal.fuera!.x).toBeLessThan(-0.99)
    expect(linea.agujero.distanceTo(enElTrayecto(e, e.clavo!.avanceMm - 240 + 60, MM)!.punto)).toBeLessThan(1e-9)
  })

  it('el brazo y el bloqueo van por fuera, y giran con el clavo', () => {
    const { escena, raiz, e } = conElClavoASuAltura()
    actualizarLaCefalica(escena, e, [raiz], 'y', MM)
    expect(lateralDelClavo(e)!.x).toBeLessThan(-0.99)
    e.versionGrados = 10
    const girado = lateralDelClavo(e)!
    // Girar la cabeza hacia delante lleva el lado de fuera hacia atrás.
    expect(girado.z).toBeLessThan(-0.15)
    expect(transversalDelClavo(e)!.angleTo(new THREE.Vector3(1, 0, 0)) * (180 / Math.PI)).toBeCloseTo(10, 0)
  })

  it('a su altura y girado, la aguja al centro da un TAD bajo; pasada, entra en la articulación', () => {
    const { escena, raiz, e } = conElClavoASuAltura()
    e.versionGrados = 10
    e.cefalica.guia = { avanceMm: 0, malla: crearLaGuiaCefalica() }
    const juicios: { avance: number; art: number | null; tad: number; buena: boolean }[] = []
    for (let avance = 60; avance <= 140; avance += 1) {
      e.cefalica.guia.avanceMm = avance
      const g = actualizarLaCefalica(escena, e, [raiz], 'y', MM)!.guia!
      juicios.push({ avance, art: g.aLaArticulacionMm, tad: g.distancia.tadMm, buena: g.juicio.buena })
    }
    const ideal = juicios.find((j) => j.art !== null && j.art <= 7 && j.art >= 5)!
    expect(ideal.buena).toBe(true)
    expect(ideal.tad).toBeLessThan(25)
    const pasada = juicios.find((j) => j.art !== null && j.art < 0)!
    expect(pasada.buena).toBe(false)
    expect(escena.getObjectByName('guia-cefalica')).toBeTruthy()
  })

  it('medir, abrir, fresar y meter la hoja aconsejada la deja a 5–10 mm de la articulación', () => {
    const { escena, raiz, e } = conElClavoASuAltura()
    e.versionGrados = 10
    e.cefalica.guia = { avanceMm: 0, malla: crearLaGuiaCefalica() }
    for (let avance = 60; avance <= 140; avance += 1) {
      e.cefalica.guia.avanceMm = avance
      const art = actualizarLaCefalica(escena, e, [raiz], 'y', MM)!.guia!.aLaArticulacionMm
      if (art !== null && art <= 6) break
    }
    e.cefalica.medida = { lecturaMm: Math.round(e.cefalica.guia.avanceMm) }
    const conMedida = actualizarLaCefalica(escena, e, [raiz], 'y', MM)!
    const aconsejado = conMedida.medida!.aconsejadoMm!
    expect(aconsejado).toBeGreaterThan(0)
    e.cefalica.corticalAbierta = true
    e.cefalica.fresadoMm = e.cefalica.medida.lecturaMm
    e.cefalica.hoja = { largoMm: aconsejado, bloqueada: true, malla: crearLaHoja() }
    const final = actualizarLaCefalica(escena, e, [raiz], 'y', MM)!
    expect(final.hoja!.aLaArticulacionMm!).toBeGreaterThanOrEqual(5)
    expect(final.hoja!.aLaArticulacionMm!).toBeLessThanOrEqual(10)
    expect(final.hoja!.largo!.bien).toBe(true)
    expect(final.hoja!.juicio.buena).toBe(true)
    expect(escena.getObjectByName('tunel-de-la-hoja')?.userData.deInterfaz).toBe(true)
    expect(escena.getObjectByName('hoja-helicoidal')).toBeTruthy()
  })

  it('sin un clavo con hoja no hay nada del cuello, y la toma axial sale de la cadera medida', () => {
    const { escena, raiz, e } = conElClavo(240)
    expect(axialDeLaCadera(e)).toBeNull()
    actualizarLaCefalica(escena, e, [raiz], 'y', MM)
    const axial = axialDeLaCadera(e)!
    expect(Math.abs(axial.direccion.dot(e.cadera!.medida!.cuello))).toBeLessThan(1e-6)
    expect(Math.abs(axial.direccion.dot(new THREE.Vector3(0, 0, 1)))).toBeLessThan(1e-6)
    e.clavo!.nombre = 'Clavo tibial 9 × 330 mm'
    expect(actualizarLaCefalica(escena, e, [raiz], 'y', MM)).toBeNull()
  })
})

describe('lo del PFNA sobrevive a recargar', () => {
  it('la entrada en el trocánter, la apertura, el giro, la aguja, la medida y la hoja vuelven', async () => {
    const { escena, raiz, e } = conElClavoASuAltura()
    e.apertura = new THREE.Mesh()
    e.versionGrados = 10
    e.cefalica.guia = { avanceMm: 92, malla: crearLaGuiaCefalica() }
    e.cefalica.medida = { lecturaMm: 92 }
    e.cefalica.corticalAbierta = true
    e.cefalica.fresadoMm = 92
    e.cefalica.hoja = { largoMm: 95, bloqueada: true, malla: crearLaHoja() }
    actualizarLaCefalica(escena, e, [raiz], 'y', MM)
    const tad = e.cefalica.estado!.hoja!.distancia.tadMm
    const texto = serializarLoColocado({ escena, raiz, enclavado: e, rolesAplicados: new Map(), heridas: new Map(), agujeros: [] } as unknown as Taller)

    const otra = femurDePrueba()
    const escena2 = new THREE.Scene()
    escena2.add(otra.raiz)
    escena2.updateMatrixWorld(true)
    const t2 = { escena: escena2, raiz: otra.raiz, rolesAplicados: new Map(), heridas: new Map(), agujeros: [] } as unknown as Taller
    await restaurarLoColocado(texto, { t: t2, milimetrosPorUnidad: MM, ejeLargo: 'y', huesos: () => [otra.raiz], vivo: () => true })
    const r = t2.enclavado!
    expect(r.entrada?.juicio.buena).toBe(true)
    expect(r.apertura).toBeTruthy()
    expect(r.versionGrados).toBe(10)
    expect(r.cefalica.estado?.hoja?.largoMm).toBe(95)
    expect(r.cefalica.estado?.hoja?.bloqueada).toBe(true)
    expect(r.cefalica.estado?.hoja?.distancia.tadMm).toBeCloseTo(tad, 3)
    expect(r.cefalica.estado?.medida?.lecturaMm).toBe(92)
    expect(escena2.getObjectByName('hoja-helicoidal')).toBeTruthy()
  })
})
