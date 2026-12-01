import * as THREE from 'three'
import { juzgarTornillo, type EstadoDelAgujero, type ResumenDelAsiento, type TornilloPuesto } from '@/lib/fijacion'
import { agujerosUniformes, avisoDeOrificios, orificiosValidos } from '@/lib/agujerosDeLaPlaca'
import type { RangosDelAjuste } from '@/lib/ejesAnatomicos'
import { textoDelContorno, type ContornoDeLaPlaca } from '@/lib/contornoDeLaPlaca'
import { huesoDelNodo, salidaPorLaCorticalOpuesta } from '@/lib/profundidadDeLaBroca'
import type { FormaDelAgujero } from '@/lib/compresion'
import type { GanchoDeclarado, MetaDeRaiz } from '@/instrumental/modelo'
import { deformarLasMallas, guardarOriginales, mapaEnElMarcoDelGrupo } from './deformacionDeLaPlaca'
import {
  buscarAsiento,
  caraDeLasMallas,
  caraRecta,
  celdaDe,
  ejeDelHuesoCerca,
  HOLGURA_DEL_ASIENTO_MM,
  normalMediaCerca,
  puntosDelHuesoCerca,
  type Asiento,
  type CaraDeAbajo,
  type PuntosDelHueso,
} from './asientoDeLaPlaca'

/**
 * La placa y los tornillos sobre el hueso, dentro de la escena (D-169).
 *
 * El instrumento que el residente lleva en la mano es **una sola copia** del
 * modelo, que sigue al cursor y se descarta al soltarlo. Lo que se coloca sobre
 * el hueso es otra cosa: una copia propia, con su geometría y su material, que
 * se queda aunque el residente coja otro instrumento. Por eso se clona con los
 * recursos: compartir la geometría con la copia de la mano la dejaría sin
 * dibujar en cuanto esa se liberara.
 *
 * Todo el espacio es el del mundo del lienzo, donde una unidad mide
 * `milimetrosPorUnidad` mm. El marco de la placa es el de Blender pasado a glTF:
 * lo ancho en X, lo largo en −Z (el Y de Blender) y el grosor en +Y (su Z). Por
 * eso los agujeros, dados en el marco de Blender, se leen aquí como `(x, 0, −y)`.
 */

export interface PlacaColocada {
  grupo: THREE.Group
  nombre: string
  /** La dirección del modelo 3D de la placa y los orificios que escribió el editor: con ellos se vuelve a colocar la misma placa al recargar la página. */
  url?: string
  orificiosEscritos?: number | null
  /** Los agujeros, en milímetros y en el marco de Blender: (ancho, largo). */
  agujerosMm: [number, number][]
  /**
   * Los agujeros salen del modelo (`true`) o se repartieron a partes iguales por la cantidad que escribió el editor
   * (`false`, P-004 E6): en el segundo caso la posición es una aproximación y el panel lo dice.
   */
  agujerosDelModelo: boolean
  /** Si el modelo y el instrumento no coinciden en cuántos agujeros hay: el aviso para el editor. */
  avisoDeOrificios: string | null
  /** Lo que mide la placa de ancho, en mm: de ahí salen los rangos del ajuste (P-004 E6). */
  anchoMm: number
  /** Cuánto se puede mover cada ajuste, según el hueso donde se apoyó (P-004 E6): lo pone quien conoce el hueso. */
  rangos?: RangosDelAjuste
  /** A qué sentido anatómico lleva el signo + de «de lado a lado»: 1 hacia anterior, −1 hacia posterior, 0 si no se sabe. */
  sentidoDelLado?: 1 | -1 | 0
  /** Hacia dónde mira la cara de arriba de la placa: la normal del hueso donde se apoyó. */
  normal: THREE.Vector3
  /** El de la chapa si el modelo lo dice (D-426); si no, el alto de su caja, que en una placa recta es lo mismo. */
  grosorMm: number
  /**
   * Lo que dice el modelo de cada agujero, en el orden de `agujerosMm` (D-426): dónde están su cara de abajo y la de arriba (en mm,
   * en la Z de Blender) y qué forma tiene. Solo si los agujeros salen del modelo y hay uno por agujero; sin esto, la caja y el nombre.
   */
  alturasDelModeloMm?: [number, number][]
  formasDelModelo?: FormaDelAgujero[]
  /** Lo que mide a lo largo el óvalo de sus agujeros, si el modelo lo dice (D-426); si no, sale de su nombre. */
  largoDelOvalMm?: number
  /**
   * El gancho de la placa de clavícula, como lo declara su modelo (P-017 E17): no se asienta en el hueso —va bajo el
   * acromion— y se juzga contra él (`ganchoEnLaEscena.ts`). Solo en la placa en gancho.
   */
  ganchoDelModelo?: GanchoDeclarado
  /** Cuánto queda la placa separada del hueso en su punto de apoyo, en mm. */
  separadaDelHuesoMm: number
  /**
   * Si ya se corrió al perforar sin sujetarla (P-017 E13, `corrimientoDeLaPlacaAlPerforar`): se corre la primera vez que la broca
   * muerde sin nada que la tenga, y después ya está donde quedó.
   */
  seCorrioAlPerforar?: boolean
  /** Cuántos milímetros mide una unidad del mundo. */
  milimetrosPorUnidad: number
  /** Las caras de abajo y de arriba, en la coordenada Y local del modelo (metros). */
  yMinimoLocal: number
  yMaximoLocal: number
  /** Cuánto mide el contorno de la placa a lo largo, en mm: de ahí salen los puntos de apoyo al asentarla. */
  largoMm: number
  /**
   * Dónde se apoyó la primera vez y hacia dónde iba el hueso: el origen de los tres ajustes (subir y bajar a lo largo,
   * rodear el hueso de lado a lado, angular) que se miden desde ahí (P-003 E6).
   */
  anclaje: { punto: THREE.Vector3; normal: THREE.Vector3; ejeDelHueso: THREE.Vector3 }
  /** Cuánto se ha movido desde el anclaje: a lo largo y de lado en mm, y el giro sobre la normal en grados. */
  ajuste: { largoMm: number; ladoMm: number; giroGrados: number }
  /** El punto de la caja del modelo (sin girar, en el mundo) que va sobre el punto de apoyo: se vuelve a usar al reasentar. */
  desdeElOrigen: THREE.Vector3
  /** La placa se dio por buena: ya no se mueve y solo entonces se perfora por sus agujeros. */
  fijada: boolean
  /** Lo que se perforó y se midió en cada agujero, por su índice. */
  agujeros: Map<number, EstadoDelAgujero>
  /**
   * La placa llegó doblada de la mesa de modelado (P-005 E1): `mapa` lleva un punto del marco local del modelo recto adonde quedó con la placa
   * doblada —los agujeros se leen a través de él— y `texto` dice cómo está. Sin esto, la placa es la recta de siempre.
   */
  contorno?: { mapa: (local: THREE.Vector3) => THREE.Vector3; texto: string; contorno: ContornoDeLaPlaca }
  /** La cara de abajo en celdas, para asentarla (P-009): se calcula una vez, con el doblez si lo trae. */
  cara?: CaraDeAbajo
  /** Lo que toca la placa después del último asiento: qué trozos la sostienen y cuántos agujeros caen en cada uno (P-009). */
  asiento?: ResumenDelAsiento
  /**
   * Lo que quedó entre su cara de abajo y el hueso en cada celda de `cara`, en el último asiento (unidades del mundo, `NaN` sin hueso). El
   * resumen solo guarda la media y el contacto; la plantilla de aluminio (P-017 E14) copia el hueso de aquí, celda a celda.
   */
  holgurasDelAsiento?: Float32Array
}

export interface TornilloEnEscena {
  grupo: THREE.Group
  datos: TornilloPuesto
  /** La dirección del modelo 3D del tornillo: con ella se vuelve a poner al recargar la página. */
  url?: string
}

export interface ImplantesEnEscena {
  placa?: PlacaColocada
  tornillos: Map<number, TornilloEnEscena>
}

export function crearImplantes(): ImplantesEnEscena {
  return { tornillos: new Map() }
}

/**
 * Clona un modelo con su propio material y, salvo que se pida compartirla, su propia geometría: sobrevive a quien lo copió.
 *
 * `compartirGeometria` es para lo que no se deforma —los tornillos—: cada copia usa los mismos buffers del modelo y no los duplica. Con ocho tornillos de un
 * modelo pesado eran ocho copias de la misma malla en la memoria de la tarjeta, justo cuando la cirugía más carga la escena (la fluoroscopia, la placa, los
 * músculos), y es de lo que se sospecha cuando el navegador le quita el contexto a la página en pleno atornillado. La placa sí se deforma y sigue con la suya.
 */
export function clonarConRecursos(origen: THREE.Object3D, compartirGeometria = false): THREE.Group {
  const copia = origen.clone(true) as THREE.Group
  copia.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    if (compartirGeometria) m.userData.geometriaCompartida = true
    else m.geometry = m.geometry.clone()
    m.material = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone()
  })
  copia.visible = true
  return copia
}

/** Saca un modelo de la escena y suelta lo suyo. Lo usa también el lienzo para el tornillo que se saca a medio entrar. */
export function soltarGrupo(grupo: THREE.Object3D) {
  grupo.removeFromParent()
  grupo.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    // La geometría compartida es del modelo y de los demás tornillos: se queda.
    if (!m.userData.geometriaCompartida) m.geometry.dispose()
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) mat.dispose()
  })
}

/** Quita un tornillo por su número (el de un orificio de placa, o el negativo de uno libre). */
export function quitarUnTornillo(imp: ImplantesEnEscena, id: number) {
  const t = imp.tornillos.get(id)
  if (!t) return
  soltarGrupo(t.grupo)
  imp.tornillos.delete(id)
}

export function quitarTornillos(imp: ImplantesEnEscena) {
  for (const t of imp.tornillos.values()) soltarGrupo(t.grupo)
  imp.tornillos.clear()
}

export function quitarImplantes(imp: ImplantesEnEscena) {
  quitarTornillos(imp)
  if (imp.placa) soltarGrupo(imp.placa.grupo)
  imp.placa = undefined
}

/**
 * La placa puesta y los tornillos de sus agujeros, sin los que no son suyos: el de una trayectoria de dos clics (`libre`) y
 * los de bloqueo de un clavo (`deClavo`). Es lo que se va al apoyar una placa nueva. Antes `colocarPlaca` llamaba a
 * `quitarImplantes`, y el tornillo de tracción puesto primero desaparecía sin aviso al apoyar la placa: el orden de la técnica
 * AO en una oblicua —tracción primero y después la placa que la neutraliza— no se podía hacer (D-475).
 */
export function quitarLaPlacaYSusTornillos(imp: ImplantesEnEscena) {
  for (const [id, t] of imp.tornillos) {
    if (t.datos.libre || t.datos.deClavo) continue
    soltarGrupo(t.grupo)
    imp.tornillos.delete(id)
  }
  if (imp.placa) soltarGrupo(imp.placa.grupo)
  imp.placa = undefined
}

/**
 * Una base ortonormal con `y` y `z` dados (z se ajusta para ser perpendicular a y):
 * el cuaternión que lleva los ejes locales del modelo a esos del mundo.
 */
function orientar(y: THREE.Vector3, zAproximado: THREE.Vector3): THREE.Quaternion {
  const ejeY = y.clone().normalize()
  const ejeZ = zAproximado.clone().addScaledVector(ejeY, -zAproximado.dot(ejeY))
  if (ejeZ.lengthSq() < 1e-12) {
    // La dirección pedida es paralela a la normal: se elige cualquier perpendicular.
    ejeZ.copy(Math.abs(ejeY.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1))
    ejeZ.addScaledVector(ejeY, -ejeZ.dot(ejeY))
  }
  ejeZ.normalize()
  const ejeX = new THREE.Vector3().crossVectors(ejeY, ejeZ).normalize()
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ejeX, ejeY, ejeZ))
}

/**
 * Apoya una placa sobre el hueso en `punto`, con su cara de arriba hacia `normal` y
 * su largo siguiendo el eje del hueso (`ejeDelHueso`, en el mundo).
 *
 * Devuelve la placa colocada, o `null` si el modelo no trae la posición de sus
 * agujeros: sin ellos no se sabe dónde atornillar, y es mejor decirlo que dejar
 * una placa en la que no se puede hacer nada.
 */
export function colocarPlaca(p: {
  escena: THREE.Scene
  plantilla: THREE.Object3D
  nombre: string
  agujerosMm: [number, number][]
  /** Cuántos orificios escribió el editor en el instrumento: reparte los agujeros cuando el modelo no los trae (P-004 E6). */
  orificios?: number | null
  punto: THREE.Vector3
  normal: THREE.Vector3
  ejeDelHueso: THREE.Vector3
  milimetrosPorUnidad: number
  huesos: THREE.Object3D[]
  implantes: ImplantesEnEscena
  /** La placa doblada en la mesa de modelado: se apoya con su forma (P-005 E1). */
  contorno?: ContornoDeLaPlaca
  /** La dirección de su modelo 3D, para guardarla con la sesión. */
  url?: string
  /**
   * Lo que el modelo dice de la placa además de sus agujeros (D-426): el grosor de la chapa, la altura y la forma de cada agujero
   * y lo que mide su óvalo.
   */
  meta?: Pick<MetaDeRaiz, 'grosor' | 'alturas' | 'formas' | 'largoDelOval' | 'gancho'> | null
}): PlacaColocada | null {
  const orificios = orificiosValidos(p.orificios)
  // Sin agujeros en el modelo y sin una cantidad escrita no hay dónde atornillar: es mejor decirlo que dejar una placa
  // en la que no se puede hacer nada.
  if (p.agujerosMm.length === 0 && orificios === null) return null
  const unidadesPorMm = 1 / p.milimetrosPorUnidad
  const grupo = clonarConRecursos(p.plantilla)
  grupo.position.set(0, 0, 0)
  grupo.quaternion.identity()
  // `plantilla` ya trae la escala de metros a unidades del mundo; la copia la conserva.
  grupo.updateMatrixWorld(true)
  const caja = new THREE.Box3().setFromObject(grupo)
  if (caja.isEmpty()) {
    soltarGrupo(grupo)
    return null
  }
  // El grupo está en el origen y sin girar: el mundo y lo local solo difieren en la escala.
  const escalaLocal = grupo.scale.y || 1
  const tamano = caja.getSize(new THREE.Vector3())
  const centro = caja.getCenter(new THREE.Vector3())
  // La caja de una placa doblada mide más que su chapa: la volar de radio distal, 5,2 mm por los 2,2 de la chapa, porque la
  // cabeza sube 10° (D-426). Con el alto de la caja, el medidor pedía tornillos 3 mm más largos y el juicio daba por cortos
  // los que alcanzaban. Si el modelo dice su grosor, manda ese.
  const grosorMm = p.meta?.grosor ?? tamano.y / unidadesPorMm
  // Sin los agujeros del modelo, a partes iguales a lo largo de la caja (marco de Blender: x a lo ancho, y a lo largo, que
  // es −Z del modelo). El grupo está en el origen y sin girar, así que lo local es el mundo entre la escala.
  let agujerosMm = p.agujerosMm
  const delModelo = agujerosMm.length > 0
  // Uno por agujero o nada: una sesión guardada con otra versión del modelo puede traer otra cantidad de agujeros, y entonces
  // la altura del 5 sería la del 6.
  const unoPorAgujero = <T>(lista: T[] | undefined) => (delModelo && lista?.length === agujerosMm.length ? lista : undefined)
  const alturasDelModeloMm = unoPorAgujero(p.meta?.alturas)
  const formasDelModelo = unoPorAgujero(p.meta?.formas)
  if (!delModelo && orificios !== null) {
    const aMm = 1000 / escalaLocal
    agujerosMm = agujerosUniformes(orificios, {
      centroXMm: centro.x * aMm,
      yMinimoMm: -caja.max.z * aMm,
      yMaximoMm: -caja.min.z * aMm,
    })
    if (agujerosMm.length === 0) {
      soltarGrupo(grupo)
      return null
    }
  }

  // El largo de la placa va por −Z (el Y de Blender): hacia donde apunta el eje del hueso.
  const q = orientar(p.normal, p.ejeDelHueso.clone().negate())
  grupo.quaternion.copy(q)
  // La cara de abajo sobre el hueso, y el centro del contorno en el punto señalado.
  const desdeElOrigen = new THREE.Vector3(centro.x, caja.min.y, centro.z).applyQuaternion(q)
  grupo.position.copy(p.punto).addScaledVector(p.normal, 0.2 * unidadesPorMm).sub(desdeElOrigen)
  p.escena.add(grupo)
  grupo.updateMatrixWorld(true)

  // La placa que viene doblada de la mesa: se deforma la malla con el mismo contorno, partiendo de la recta, y los agujeros se leerán a través
  // del mismo mapa. El centro del contorno es el de la caja de la recta (el punto de apoyo no se mueve al doblar).
  let doblada: PlacaColocada['contorno']
  if (p.contorno && p.contorno.dobleces.length > 0) {
    const centroLocal = centro.clone().divideScalar(escalaLocal)
    const mitadMm = (tamano.z / escalaLocal) * 500
    deformarLasMallas(guardarOriginales(grupo), centroLocal, p.contorno, mitadMm)
    doblada = { mapa: mapaEnElMarcoDelGrupo(p.contorno, centroLocal, mitadMm), texto: textoDelContorno(p.contorno, mitadMm), contorno: p.contorno }
  }

  quitarLaPlacaYSusTornillos(p.implantes)
  const placa: PlacaColocada = {
    grupo,
    nombre: p.nombre,
    agujerosMm,
    agujerosDelModelo: delModelo,
    avisoDeOrificios: delModelo ? avisoDeOrificios(agujerosMm.length, orificios) : null,
    anchoMm: tamano.x / unidadesPorMm,
    normal: p.normal.clone().normalize(),
    grosorMm,
    alturasDelModeloMm,
    formasDelModelo,
    largoDelOvalMm: p.meta?.largoDelOval,
    ganchoDelModelo: delModelo ? p.meta?.gancho : undefined,
    separadaDelHuesoMm: 0,
    milimetrosPorUnidad: p.milimetrosPorUnidad,
    yMinimoLocal: caja.min.y / escalaLocal,
    yMaximoLocal: caja.max.y / escalaLocal,
    largoMm: tamano.z / unidadesPorMm,
    url: p.url,
    orificiosEscritos: orificios,
    anclaje: { punto: p.punto.clone(), normal: p.normal.clone().normalize(), ejeDelHueso: p.ejeDelHueso.clone().normalize() },
    ajuste: { largoMm: 0, ladoMm: 0, giroGrados: 0 },
    desdeElOrigen: desdeElOrigen.clone().applyQuaternion(q.clone().invert()),
    fijada: false,
    agujeros: new Map(),
    contorno: doblada,
  }
  // Cuánto queda separada del hueso en el agujero más cercano al punto de apoyo.
  const medida = medirBajoElAgujero(placa, indiceDelAgujeroMasCercano(placa, p.punto), p.huesos)
  placa.separadaDelHuesoMm = medida ? Math.max(0, medida.distanciaAlHuesoMm) : 0
  p.implantes.placa = placa
  // Y se asienta como un sólido (P-009): la postura de arriba es solo la de partida, con la normal de un triángulo. Si
  // no se puede asentar —un modelo de prueba sin hueso alrededor—, se queda en ella, como antes.
  ajustarPlaca(placa, p.huesos, placa.ajuste)
  return placa
}

/**
 * Vuelve a asentar la placa después de moverla (P-003 E6, pedido de Cristóbal: «moverla arriba y abajo, angularla,
 * sobre el hueso»): `largoMm` la sube o la baja a lo largo del hueso, `ladoMm` la rodea de lado a lado y `giroGrados`
 * la angula alrededor de la normal; los tres se miden desde donde se apoyó la primera vez.
 *
 * Tras cada movimiento se **vuelve a asentar como un sólido** (P-009, `asientoDeLaPlaca`): un rayo da el punto del
 * hueso bajo el sitio pedido; la normal es la media de la superficie alrededor y el largo, el eje del trozo donde se
 * apoya; y la placa cabecea y se ladea hasta quedar lo más pegada posible, subida lo justo para que ningún punto del
 * hueso bajo su huella quede por encima de su cara de abajo. Antes eran tres rayos a lo largo del eje del mundo, y
 * entre ellos —o a lo ancho— el hueso atravesaba la placa. Devuelve `false` (y no mueve nada) si bajo el punto pedido
 * no hay hueso.
 */
export function ajustarPlaca(
  placa: PlacaColocada,
  huesos: THREE.Object3D[],
  ajuste: { largoMm: number; ladoMm: number; giroGrados: number },
): boolean {
  const unidades = 1 / placa.milimetrosPorUnidad
  const { normal: normalInicial, ejeDelHueso } = placa.anclaje
  const objetivo = objetivoDelAjuste(placa.anclaje, ajuste, unidades)
  const golpe = new THREE.Raycaster(objetivo.clone().addScaledVector(normalInicial, 60 * unidades), normalInicial.clone().negate(), 0, 200 * unidades)
    .intersectObjects(huesos, false)
    .find((g) => g.object.visible)
  if (!golpe) return false
  const apoyo = golpe.point.clone()
  // Los puntos del hueso alrededor: los de la huella para asentarla y, más lejos, los del trozo para sacar su eje.
  const radioDelAsiento = Math.hypot(placa.largoMm / 2, placa.anchoMm / 2) + 8
  const radioDelEje = Math.max(40, placa.largoMm / 2 + 15)
  const mallas = huesos.filter((h): h is THREE.Mesh => (h as THREE.Mesh).isMesh && h.visible)
  const puntos = puntosDelHuesoCerca(mallas, apoyo, Math.max(radioDelAsiento, radioDelEje) * unidades, placa.milimetrosPorUnidad)
  if (puntos.cantidad === 0) return false
  const deLaCara = golpe.face ? golpe.face.normal.clone().transformDirection(golpe.object.matrixWorld) : normalInicial.clone()
  if (deLaCara.dot(normalInicial) < 0) deLaCara.negate()
  const normal = normalMediaCerca(puntos, apoyo, 6 * unidades, deLaCara, golpe.object) ?? deLaCara
  const delHueso = ejeDelHuesoCerca(puntos, apoyo, radioDelEje * unidades, ejeDelHueso, golpe.object) ?? ejeDelHueso
  // El eje de la placa, sobre el plano de la normal y girado lo que pida el ajuste. Con la normal casi a lo largo del
  // hueso (su extremo, la meseta) no hay largo del hueso sobre el que tender la placa: se dice que no, en vez de un eje de
  // ceros que dejaba la placa en NaN y fuera de la escena (P-008 E4: arrastrándola se llega a cualquier cara).
  const eje = delHueso.clone().addScaledVector(normal, -delHueso.dot(normal))
  if (eje.lengthSq() < 0.04) return false
  eje.normalize()
  eje.applyAxisAngle(normal, (ajuste.giroGrados * Math.PI) / 180)
  placa.cara ??= caraDeLaPlaca(placa)
  const asiento = buscarAsiento({ puntos, apoyo, normal, eje, cara: placa.cara, milimetrosPorUnidad: placa.milimetrosPorUnidad })
  if (!asiento) return false
  const q = orientar(asiento.normal, asiento.eje.clone().negate())
  placa.grupo.quaternion.copy(q)
  const base = apoyo.clone().addScaledVector(asiento.normal, asiento.altura + HOLGURA_DEL_ASIENTO_MM * unidades)
  placa.grupo.position.copy(base).sub(placa.desdeElOrigen.clone().applyQuaternion(q))
  placa.grupo.updateMatrixWorld(true)
  placa.normal.copy(asiento.normal)
  placa.ajuste = { ...ajuste }
  placa.asiento = resumirAsiento(placa, asiento, puntos)
  placa.holgurasDelAsiento = asiento.holguras
  const medida = medirBajoElAgujero(placa, indiceDelAgujeroMasCercano(placa, apoyo), huesos)
  placa.separadaDelHuesoMm = medida ? Math.max(0, medida.distanciaAlHuesoMm) : 0
  return true
}

/**
 * La cara de abajo de la placa en celdas, desde el centro que se apoya (`desdeElOrigen`). En una placa doblada en la
 * mesa (P-005 E1), cada celda lleva lo que su doblez la sube o la baja: una placa contorneada para el hueso se asienta
 * con su forma, y no como la recta que era.
 *
 * Una placa cuyo modelo dice la altura de sus agujeros se asienta con la cara que tiene de verdad (D-427,
 * `caraDeLasMallas`): son las que no son una lámina recta —la volar, la anatómica de tibia, la de gancho, la T y la L—,
 * y en ellas el fondo de la caja no es la cara que toca el hueso. Las otras siguen con la caja. La cara de verdad va con
 * las alturas de verdad: sin ellas los agujeros se leen a la altura del fondo de la caja, y en la de gancho, apoyada por
 * su cuerpo, quedarían 15 mm por debajo de su metal.
 */
function caraDeLaPlaca(placa: PlacaColocada): CaraDeAbajo {
  const unidades = 1 / placa.milimetrosPorUnidad
  const cara = caraRecta(placa.anchoMm * unidades, placa.largoMm * unidades, placa.milimetrosPorUnidad)
  const escala = placa.grupo.scale.x || 1
  const d = placa.desdeElOrigen
  if (!placa.contorno) {
    const deVerdad = placa.alturasDelModeloMm && caraDeLasMallas(placa.grupo, d, escala, cara, placa.milimetrosPorUnidad)
    return deVerdad ? sinElGancho(deVerdad, placa, escala) : cara
  }
  for (let j = 0; j < cara.filas; j++) {
    for (let i = 0; i < cara.columnas; i++) {
      const x = -cara.medioAncho + ((i + 0.5) * 2 * cara.medioAncho) / cara.columnas
      const z = -cara.medioLargo + ((j + 0.5) * 2 * cara.medioLargo) / cara.filas
      const recto = new THREE.Vector3((x + d.x) / escala, placa.yMinimoLocal, (z + d.z) / escala)
      cara.alturas[j * cara.columnas + i] = placa.contorno.mapa(recto).y * escala - d.y
    }
  }
  return cara
}

/**
 * La cara sin el gancho de la placa de clavícula (P-017 E17): lo que pasa de `desde` hacia la punta no es cara que apoya.
 *
 * El asiento sube la placa hasta que ningún hueso quede por encima del metal que tiene encima, y la punta del gancho va
 * bajo el acromion, con el acromion por encima de ella. Con el gancho en la cara, el asiento subía la placa hasta dejar el
 * gancho sobre el acromion y el cuerpo en el aire, a la profundidad del gancho sobre la clavícula. El gancho no se
 * asienta: se juzga contra el acromion. Se vacían las celdas y las muestras, porque el asiento mide con las dos.
 */
function sinElGancho(cara: CaraDeAbajo, placa: PlacaColocada, escala: number): CaraDeAbajo {
  const g = placa.ganchoDelModelo
  if (!g) return cara
  // El largo de la placa va por −Z del modelo (el Y de Blender), y la cara está desde `desdeElOrigen`: el Y de Blender
  // mayor que `desde` es una Z de la cara menor que este límite.
  const limite = (-g.desde / 1000) * escala - placa.desdeElOrigen.z
  const vaciar = (c: CaraDeAbajo): CaraDeAbajo => {
    const alturas = Float32Array.from(c.alturas)
    for (let j = 0; j < c.filas; j++) {
      const z = -c.medioLargo + ((j + 0.5) * 2 * c.medioLargo) / c.filas
      if (z >= limite) continue
      for (let i = 0; i < c.columnas; i++) alturas[j * c.columnas + i] = Infinity
    }
    return { ...c, alturas }
  }
  return { ...vaciar(cara), muestras: cara.muestras ? vaciar(cara.muestras) : undefined }
}

/** Lo que queda del asiento para decírselo a quien opera: cuánto toca, sobre qué trozos y con cuántos agujeros en cada uno. */
function resumirAsiento(placa: PlacaColocada, asiento: Asiento, puntos: PuntosDelHueso): ResumenDelAsiento {
  const cara = placa.cara!
  const mm = placa.milimetrosPorUnidad
  const porTrozo = new Map<number, { agujeros: number; minima: number }>()
  const deTrozo = (t: number) => {
    let e = porTrozo.get(t)
    if (!e) porTrozo.set(t, (e = { agujeros: 0, minima: Infinity }))
    return e
  }
  // Solo las celdas con metal y hueso debajo (D-427): con la cara de verdad, la caja de una T tiene celdas sin placa, y el
  // trozo que solo está bajo ellas no está bajo la placa.
  asiento.trozoDeLaCelda.forEach((t, c) => {
    if (t < 0 || Number.isNaN(asiento.holguras[c])) return
    const e = deTrozo(t)
    e.minima = Math.min(e.minima, asiento.holguras[c])
  })
  // Cada agujero, en la celda en que cae: el trozo de esa celda es el que recibe su tornillo.
  const escala = placa.grupo.scale.x || 1
  const d = placa.desdeElOrigen
  let agujerosSinHueso = 0
  // El trozo de cada agujero, por su índice (D-309): con él se cuentan los tornillos por fragmento y se sabe cuándo la
  // placa ya toma los dos, que es cuando bloquea el foco (D-308).
  const trozoDeCadaAgujero: (string | null)[] = []
  for (const [x, y] of placa.agujerosMm) {
    const c = celdaDe(cara, (x / 1000) * escala - d.x, (-y / 1000) * escala - d.z)
    const t = c < 0 ? -1 : asiento.trozoDeLaCelda[c]
    if (t < 0) agujerosSinHueso++
    else deTrozo(t).agujeros++
    // El mismo nombre que lleva su trozo en `trozos`, vacío incluido, para que contar por fragmento los encuentre.
    trozoDeCadaAgujero.push(t < 0 ? null : (puntos.mallas[t]?.name ?? ''))
  }
  const decima = (n: number) => Math.round(n * 10) / 10
  // Un trozo que solo está bajo un agujero, sin metal sobre él en ninguna celda, no tiene a cuánto queda: se deja en cero,
  // porque el «no apoya, queda a ∞ mm» que saldría no dice nada útil. Con los agujeros cerrados de la cara de verdad no
  // debería pasar; sí en el borde de la placa, donde la celda del agujero tiene metal y su hueso queda fuera de él.
  const minimaMm = (minima: number) => (Number.isFinite(minima) ? decima(Math.max(0, minima) * mm) : 0)
  return {
    contactoPct: Math.round(asiento.contacto * 100),
    sinHuesoPct: Math.round(asiento.sinHueso * 100),
    holguraMediaMm: decima(asiento.holguraMedia * mm),
    trozos: [...porTrozo]
      .map(([t, e]) => ({ nodo: puntos.mallas[t]?.name ?? '', agujeros: e.agujeros, holguraMinimaMm: minimaMm(e.minima) }))
      .sort((a, b) => b.agujeros - a.agujeros),
    agujerosSinHueso,
    trozoDeCadaAgujero,
  }
}

/** Adónde lleva un ajuste: el punto de anclaje corrido lo que pide a lo largo del hueso y de lado. */
function objetivoDelAjuste(anclaje: PlacaColocada['anclaje'], ajuste: PlacaColocada['ajuste'], unidades: number): THREE.Vector3 {
  const lateral = new THREE.Vector3().crossVectors(anclaje.normal, anclaje.ejeDelHueso).normalize()
  return anclaje.punto
    .clone()
    .addScaledVector(anclaje.ejeDelHueso, ajuste.largoMm * unidades)
    .addScaledVector(lateral, ajuste.ladoMm * unidades)
}

/** Dónde se apoya ahora la placa, en el mundo: el anclaje corrido lo que pide su ajuste. Lo que el arrastre agarra. */
export function apoyoDeLaPlaca(placa: PlacaColocada): THREE.Vector3 {
  return objetivoDelAjuste(placa.anclaje, placa.ajuste, 1 / placa.milimetrosPorUnidad)
}

/**
 * Lleva la placa a otro sitio del hueso (P-008 E4): la apoya en `punto`, con `normal`, como si se hubiera apoyado ahí la
 * primera vez, y conserva el giro. Es lo que hace el arrastre: antes la placa solo se corría desde donde se apoyó y
 * dentro de un rango, y a la otra cara del hueso no llegaba. El eje del hueso es el de siempre. Si ahí no se puede
 * asentar, la deja donde estaba y devuelve `false`.
 */
export function reanclarPlaca(
  placa: PlacaColocada,
  huesos: THREE.Object3D[],
  punto: THREE.Vector3,
  normal: THREE.Vector3,
  giroGrados = placa.ajuste.giroGrados,
): boolean {
  const antes = { anclaje: placa.anclaje, ajuste: placa.ajuste }
  placa.anclaje = { punto: punto.clone(), normal: normal.clone().normalize(), ejeDelHueso: placa.anclaje.ejeDelHueso.clone() }
  if (ajustarPlaca(placa, huesos, { largoMm: 0, ladoMm: 0, giroGrados })) return true
  placa.anclaje = antes.anclaje
  placa.ajuste = antes.ajuste
  return false
}

/** El agujero cuyo centro, en el mundo, queda más cerca de `punto`. */
export function indiceDelAgujeroMasCercano(placa: PlacaColocada, punto: THREE.Vector3): number {
  let mejor = 0
  let mejorDistancia = Infinity
  placa.agujerosMm.forEach((_, i) => {
    const d = posicionDelAgujero(placa, i, 'abajo').distanceTo(punto)
    if (d < mejorDistancia) {
      mejorDistancia = d
      mejor = i
    }
  })
  return mejor
}

/**
 * La dirección de la placa a lo largo, en el mundo, unitaria: del primer agujero al último (P-004 E10). Con un solo agujero, la
 * del largo del modelo. Es el eje a lo largo del cual se corre la broca en un orificio oval y el que mira hacia la fractura.
 */
export function ejeDeLaPlaca(placa: PlacaColocada): THREE.Vector3 {
  if (placa.agujerosMm.length >= 2) {
    // A la altura de la caja y no a la de cada agujero: en la volar de radio distal el último está en la cabeza, 1,5 mm más
    // arriba que el primero (D-426), y el eje se habría salido del plano de la placa.
    const a = puntoDelAgujero(placa, 0, placa.yMinimoLocal)
    const b = puntoDelAgujero(placa, placa.agujerosMm.length - 1, placa.yMinimoLocal)
    const eje = b.sub(a)
    if (eje.lengthSq() > 1e-12) return eje.normalize()
  }
  placa.grupo.updateMatrixWorld(true)
  return new THREE.Vector3(0, 0, -1).transformDirection(placa.grupo.matrixWorld).normalize()
}

/** El centro de un agujero en el mundo, en la cara de arriba o en la de abajo de la placa. */
export function posicionDelAgujero(placa: PlacaColocada, indice: number, cara: 'arriba' | 'abajo'): THREE.Vector3 {
  // La altura de cada agujero, si el modelo la dice (D-426). Con la de la caja, en una placa con la cabeza subida la cabeza del
  // tornillo del vástago quedaba 3 mm en el aire, y los de la cabeza se medían desde más abajo de su cara. Si no la dice, la
  // de la caja, medida al colocarla, y no la del origen: el origen de Blender puede estar en cualquier parte del grosor.
  const propia = placa.alturasDelModeloMm?.[indice]
  const altura = propia ? propia[cara === 'arriba' ? 1 : 0] / 1000 : cara === 'arriba' ? placa.yMaximoLocal : placa.yMinimoLocal
  return puntoDelAgujero(placa, indice, altura)
}

/** El centro de un agujero en el mundo, a una altura dada en el marco del modelo (en metros, como el modelo). */
function puntoDelAgujero(placa: PlacaColocada, indice: number, alturaLocal: number): THREE.Vector3 {
  const [x, y] = placa.agujerosMm[indice]
  // Los agujeros están en el marco del modelo, en mm; el modelo está en metros.
  const recto = new THREE.Vector3(x / 1000, alturaLocal, -y / 1000)
  // Una placa doblada en la mesa (P-005 E1) lleva sus agujeros a donde los dejó el doblez.
  const local = placa.contorno ? placa.contorno.mapa(recto) : recto
  placa.grupo.updateMatrixWorld(true)
  return placa.grupo.localToWorld(local)
}

/**
 * Lo que mide la placa de grosor en un agujero, en mm: lo que hay entre sus dos caras en el modelo (D-426), o el grosor de la placa
 * si el modelo no lo dice. Es lo que el tornillo cruza antes de llegar al hueso.
 */
export function grosorEnElAgujero(placa: PlacaColocada, indice: number): number {
  const propia = placa.alturasDelModeloMm?.[indice]
  return propia ? propia[1] - propia[0] : placa.grosorMm
}

/**
 * Cuánto hay de la placa al hueso y cuánto hueso hay bajo un agujero.
 *
 * El rayo sale de la cara de abajo del agujero hacia el hueso, contra la normal.
 * Contra una malla cerrada cruza dos superficies: la cortical cercana y la
 * opuesta. De la primera sale la separación; la distancia entre las dos es el
 * espesor, que es lo que lee el medidor de profundidad.
 */
export function medirBajoElAgujero(
  placa: PlacaColocada,
  indice: number,
  huesos: THREE.Object3D[],
): { distanciaAlHuesoMm: number; espesorMm: number } | null {
  return medirAlLoLargoDeUnaLinea(posicionDelAgujero(placa, indice, 'abajo'), placa.normal.clone().negate(), placa.milimetrosPorUnidad, huesos)
}

/**
 * Lo mismo que `medirBajoElAgujero` para una línea cualquiera (P-004 E9, la trayectoria de dos clics): `origen` está sobre la
 * cortical o un poco por fuera y `haciaElHueso` es unitario. La separación al hueso de una trayectoria que arranca sobre la
 * cortical es casi cero.
 *
 * La broca y su línea de vista previa miden también con esta (P-009): si cada una midiera a su modo, la línea diría un largo,
 * la broca pararía en otro y el medidor pediría un tercero.
 */
export function medirAlLoLargoDeUnaLinea(
  origen: THREE.Vector3,
  haciaElHueso: THREE.Vector3,
  milimetrosPorUnidad: number,
  huesos: THREE.Object3D[],
): MedidaAlLoLargoDeUnaLinea | null {
  const unidadesPorMm = 1 / milimetrosPorUnidad
  const alcance = 120 * unidadesPorMm
  const abajo = haciaElHueso.clone().normalize()
  const arriba = abajo.clone().negate()
  // La cortical cercana: el primer cruce yendo de fuera al hueso. Se sale medio milímetro
  // por fuera para no depender de dónde caiga exactamente el origen.
  const salida = origen.clone().addScaledVector(arriba, 0.5 * unidadesPorMm)
  const desdeArriba = new THREE.Raycaster(salida, abajo, 0, alcance).intersectObjects(huesos, false).filter((g) => g.object.visible)
  const cercana = desdeArriba[0]
  if (!cercana) return null
  // La línea se mira también desde el otro lado, y se juntan los cruces de las dos pasadas. three solo cuenta las caras que
  // su material dibuja: con un material de una cara, al salir de un hueso la superficie «mira» hacia dentro y el rayo no la
  // ve, y desde abajo sí es una cara de frente. Juntas, las dos pasadas tienen todas las caras sea cual sea el material.
  //
  // Antes la cortical opuesta era el primer cruce desde abajo, a 120 mm: con el peroné detrás de la tibia, la cara de fuera
  // del peroné (P-009, `salidaPorLaCorticalOpuesta`).
  const desdeAbajo = origen.clone().addScaledVector(abajo, alcance)
  const vistosDesdeAbajo = new THREE.Raycaster(desdeAbajo, arriba, 0, alcance).intersectObjects(huesos, false).filter((g) => g.object.visible)
  // Dónde cae cada cruce en la línea, en mm desde `origen` hacia el hueso.
  const distanciaCercanaMm = cercana.distance / unidadesPorMm - 0.5
  const cruces = [
    ...desdeArriba.map((g) => ({ distanciaMm: g.distance / unidadesPorMm - 0.5, pieza: g.object })),
    ...vistosDesdeAbajo.map((g) => ({ distanciaMm: (alcance - g.distance) / unidadesPorMm, pieza: g.object })),
  ]
    // La misma cara vista desde los dos lados cae dos veces en el mismo sitio; la de la cortical cercana se descarta así.
    .filter((c) => c.distanciaMm > distanciaCercanaMm + 0.01)
    .sort((a, b) => a.distanciaMm - b.distanciaMm)
    .map((c) => ({ distanciaMm: c.distanciaMm - distanciaCercanaMm, pieza: c.pieza }))
  // Entre trozos de un mismo hueso y nunca a otro (P-013, pedido 9): el peroné distal, con la tibia y el astrágalo a menos
  // de 3 mm, medía 60 mm donde el tornillo lleva 12.
  const mismoHueso = (a: THREE.Object3D, b: THREE.Object3D) => huesoDelNodo(nombreDelNodo(a)) === huesoDelNodo(nombreDelNodo(b))
  // Y por el canal medular de una diáfisis partida (D-436): el hueco entre los dos trozos es del hueso si su punto medio
  // queda rodeado por ese hueso.
  const porDentro = (desdeMm: number, hastaMm: number, de: THREE.Object3D) => {
    const medio = origen.clone().addScaledVector(abajo, ((desdeMm + hastaMm) / 2 + distanciaCercanaMm) * unidadesPorMm)
    const delMismo = huesos.filter((h) => h.visible && mismoHueso(h, de))
    return rodeadoPorElHueso(medio, de as THREE.Mesh, delMismo, ALCANCE_DEL_CANAL_MM * unidadesPorMm)
  }
  const espesorMm = salidaPorLaCorticalOpuesta(cruces, undefined, mismoHueso, porDentro)
  if (espesorMm === null) return null
  // Dónde pasa la línea del trozo de la cortical cercana a otro trozo del mismo hueso, antes de la cortical opuesta: el trazo.
  // A medio camino entre la última cara del primero y la primera del otro, que con el foco reducido coinciden y por el canal
  // son las dos paredes de dentro.
  let trazoMm: number | undefined
  let anterior = distanciaCercanaMm
  for (const c of cruces) {
    if (c.distanciaMm > espesorMm + 0.01) break
    if (c.pieza !== cercana.object && mismoHueso(c.pieza, cercana.object)) {
      trazoMm = (anterior + c.distanciaMm + distanciaCercanaMm) / 2
      break
    }
    anterior = c.distanciaMm + distanciaCercanaMm
  }
  const nombreCercano = nombreDelNodo(cercana.object)
  return {
    distanciaAlHuesoMm: distanciaCercanaMm,
    espesorMm,
    ...(trazoMm !== undefined ? { trazoMm } : {}),
    ...(huesoDelNodo(nombreCercano) !== nombreCercano ? { entraPorUnTrozo: true } : {}),
  }
}

/** Lo que se mide a lo largo de una línea: hasta el hueso, de hueso, y si cruza el trazo de una fractura y dónde. */
export interface MedidaAlLoLargoDeUnaLinea {
  /** De `origen` a la cortical cercana, en mm. */
  distanciaAlHuesoMm: number
  /** De la cortical cercana a la opuesta, en mm. */
  espesorMm: number
  /**
   * A qué distancia de `origen` cruza la línea el trazo de una fractura, en mm (D-436): dónde pasa del trozo en que entró a
   * otro trozo del mismo hueso. Sin él, no lo cruza antes de la cortical opuesta. Sale de la geometría y no de un plano
   * supuesto, así que vale igual para un trazo oblicuo, que es donde va un tornillo de compresión, que para uno transversal.
   */
  trazoMm?: number
  /**
   * La línea entra por un trozo de un hueso partido, nombrado como lo nombra el exportador («…_fragmento_distal»). Solo con
   * eso la falta de `trazoMm` dice que la línea no cruza el trazo; si no, no se sabe qué piezas son del mismo hueso.
   */
  entraPorUnTrozo?: boolean
}

/**
 * Hasta dónde se busca la cortical alrededor de un punto del canal, en mm. Holgado para una diáfisis de adulto —el canal de
 * un fémur en la metáfisis pasa de 20 mm— y corto para no encontrar el otro extremo de un hueso desplazado.
 */
const ALCANCE_DEL_CANAL_MM = 40

/** Cuántas direcciones alrededor del eje tienen que dar en el hueso para que un punto esté en su canal. */
const DIRECCIONES_ALREDEDOR = 8

/**
 * Si `punto` está dentro de un hueso, en su canal medular (D-436): las ocho direcciones perpendiculares a su eje dan
 * todas en él antes de `alcance`. Todas, y no la mayoría, por el trazo sin reducir: en el hueco entre dos fragmentos
 * separados, las direcciones que van por el plano del trazo salen sin tocar hueso, y las que lo cruzan dan en las caras
 * del trazo, que en un trazo oblicuo son casi todas. Una sola que escape basta para que el hueco sea de partes blandas.
 *
 * Perpendiculares al eje, y no a la línea de la broca: dentro del canal, lo que va a lo largo del hueso no encuentra la
 * cortical hasta la metáfisis, y la broca suele ir de través.
 */
function rodeadoPorElHueso(punto: THREE.Vector3, pieza: THREE.Mesh, delMismo: THREE.Object3D[], alcance: number): boolean {
  const eje = ejeLargoDeLaPieza(pieza)
  if (!eje || !delMismo.length) return false
  const base = new THREE.Vector3(1, 0, 0)
  if (Math.abs(base.dot(eje)) > 0.9) base.set(0, 1, 0)
  base.addScaledVector(eje, -base.dot(eje)).normalize()
  const rayo = new THREE.Raycaster()
  rayo.far = alcance
  const direccion = new THREE.Vector3()
  for (let k = 0; k < DIRECCIONES_ALREDEDOR; k++) {
    direccion.copy(base).applyAxisAngle(eje, (k * 2 * Math.PI) / DIRECCIONES_ALREDEDOR)
    rayo.set(punto, direccion)
    if (!rayo.intersectObjects(delMismo, false).some((g) => g.object.visible)) return false
  }
  return true
}

/** El eje largo de cada geometría, en sus coordenadas: un trozo de hueso no cambia de forma, solo de sitio. */
const ejesDeLasGeometrias = new WeakMap<THREE.BufferGeometry, THREE.Vector3 | null>()

/**
 * El eje largo de una pieza en el mundo, por componentes principales de sus vértices: lo que un traumatólogo llama el eje
 * del hueso (D-436). Se calcula una vez por geometría y en sus coordenadas, porque la vista previa de la broca mide a cada
 * movimiento del ratón; mover o girar el fragmento solo cambia la matriz por la que se pasa al mundo.
 */
function ejeLargoDeLaPieza(pieza: THREE.Mesh): THREE.Vector3 | null {
  const geometria = pieza.geometry
  if (!geometria) return null
  let local = ejesDeLasGeometrias.get(geometria)
  if (local === undefined) {
    local = ejePrincipal(geometria.getAttribute('position') as THREE.BufferAttribute | undefined)
    ejesDeLasGeometrias.set(geometria, local)
  }
  if (!local) return null
  pieza.updateMatrixWorld(true)
  return local.clone().transformDirection(pieza.matrixWorld)
}

/** El autovector dominante de la covarianza de unos puntos (con signo arbitrario), a partir de unos 6000 de ellos. */
function ejePrincipal(posiciones: THREE.BufferAttribute | undefined): THREE.Vector3 | null {
  if (!posiciones || posiciones.count < 3) return null
  const paso = Math.max(1, Math.floor(posiciones.count / 6000))
  const media = new THREE.Vector3()
  const punto = new THREE.Vector3()
  let n = 0
  for (let i = 0; i < posiciones.count; i += paso) {
    media.add(punto.fromBufferAttribute(posiciones, i))
    n++
  }
  media.divideScalar(n)
  let xx = 0
  let xy = 0
  let xz = 0
  let yy = 0
  let yz = 0
  let zz = 0
  for (let i = 0; i < posiciones.count; i += paso) {
    const x = posiciones.getX(i) - media.x
    const y = posiciones.getY(i) - media.y
    const z = posiciones.getZ(i) - media.z
    xx += x * x
    xy += x * y
    xz += x * z
    yy += y * y
    yz += y * z
    zz += z * z
  }
  // Iteración de potencias, como el eje de la sonda: en un hueso largo, el autovector dominante es el eje.
  let v = new THREE.Vector3(0.3, 1, 0.2).normalize()
  for (let k = 0; k < 60; k++) {
    v = new THREE.Vector3(xx * v.x + xy * v.y + xz * v.z, xy * v.x + yy * v.y + yz * v.z, xz * v.x + yz * v.y + zz * v.z)
    if (v.lengthSq() < 1e-30) return null
    v.normalize()
  }
  return v
}

/**
 * El nombre de nodo de una malla: el suyo o, si three la dejó sin nombre (una primitiva de un nodo con varias), el del
 * primer padre que lo tenga.
 */
export function nombreDelNodo(objeto: THREE.Object3D): string {
  for (let o: THREE.Object3D | null = objeto; o; o = o.parent) if (o.name) return o.name
  return ''
}

/**
 * Pone un tornillo en un agujero de la placa, entrando por el eje del agujero
 * (perpendicular a la placa) y con el largo pedido.
 *
 * Devuelve lo que se pudo medir y juzgar, o `null` si no hay hueso bajo el agujero.
 */
export function colocarTornillo(p: {
  escena: THREE.Scene
  plantilla: THREE.Object3D
  placa: PlacaColocada
  agujero: number
  largoMm: number
  diametroMm: number
  /** El diámetro del modelo 3D: con otro elegido en la consola (P-004 E9) el tornillo se ensancha o se afina en proporción. */
  diametroDelModeloMm?: number
  largoDelModeloMm: number
  bloqueado: boolean
  huesos: THREE.Object3D[]
  implantes: ImplantesEnEscena
  /** La dirección del modelo 3D del tornillo, para guardarla con la sesión. */
  url?: string
}): TornilloPuesto | null {
  const medida = medirBajoElAgujero(p.placa, p.agujero, p.huesos)
  if (!medida) return null
  const unidadesPorMm = 1 / p.placa.milimetrosPorUnidad
  const juicio = juzgarTornillo({
    largoMm: p.largoMm,
    grosorDeLaPlacaMm: grosorEnElAgujero(p.placa, p.agujero),
    distanciaAlHuesoMm: medida.distanciaAlHuesoMm,
    espesorMm: medida.espesorMm,
  })

  // Un tornillo anterior en el mismo agujero se cambia por este.
  const anterior = p.implantes.tornillos.get(p.agujero)
  if (anterior) soltarGrupo(anterior.grupo)

  const grupo = clonarConRecursos(p.plantilla, true)
  const normal = p.placa.normal
  // El tornillo del modelo va con la punta en el origen y la cabeza a +Y: se escala a lo largo y se
  // orienta con la cabeza hacia fuera del hueso, que es la normal de la placa.
  const escalaBase = grupo.scale.x
  const ancho = escalaBase * (p.diametroDelModeloMm && p.diametroDelModeloMm > 0 ? p.diametroMm / p.diametroDelModeloMm : 1)
  grupo.scale.set(ancho, escalaBase * (p.largoMm / p.largoDelModeloMm), ancho)
  grupo.quaternion.copy(orientar(normal, new THREE.Vector3().crossVectors(normal, new THREE.Vector3(1, 0, 0))))
  const cabeza = posicionDelAgujero(p.placa, p.agujero, 'arriba')
  grupo.position.copy(cabeza).addScaledVector(normal, -p.largoMm * unidadesPorMm)
  p.escena.add(grupo)
  grupo.updateMatrixWorld(true)

  const datos: TornilloPuesto = {
    agujero: p.agujero,
    largoMm: p.largoMm,
    diametroMm: p.diametroMm,
    bicortical: juicio.bicortical,
    puntaFueraMm: juicio.puntaFueraMm,
    espesorMm: medida.espesorMm,
    bloqueado: p.bloqueado,
    aviso: juicio.aviso,
  }
  p.implantes.tornillos.set(p.agujero, { grupo, datos, url: p.url })
  return datos
}

/**
 * Pone un tornillo en una trayectoria de dos clics, sin placa (P-004 E9): la cabeza sobre la entrada y la punta hacia dentro,
 * por la dirección de la trayectoria. Es el tornillo de tracción entre dos fragmentos, el interfragmentario. Se anota con un
 * número negativo (`id`) y `libre: true`: no hay agujero de placa que lo nombre.
 */
export function colocarTornilloEnLinea(p: {
  escena: THREE.Scene
  plantilla: THREE.Object3D
  id: number
  entrada: THREE.Vector3
  /** Hacia dónde avanza el tornillo, unitario. */
  haciaDentro: THREE.Vector3
  largoMm: number
  diametroMm: number
  diametroDelModeloMm?: number
  largoDelModeloMm: number
  bloqueado: boolean
  milimetrosPorUnidad: number
  huesos: THREE.Object3D[]
  implantes: ImplantesEnEscena
  /** La dirección del modelo 3D del tornillo, para guardarla con la sesión. */
  url?: string
  /**
   * Cuánto baja la cabeza en el asiento del avellanador, en mm (D-435). La cabeza no apoya en la superficie sino en el fondo del
   * asiento, y la punta llega eso más lejos. Se mide desde la entrada de siempre: medir desde dentro del hueso confunde la
   * cortical cercana con la opuesta.
   */
  asientoMm?: number
}): TornilloPuesto | null {
  const medida = medirAlLoLargoDeUnaLinea(p.entrada, p.haciaDentro, p.milimetrosPorUnidad, p.huesos)
  if (!medida) return null
  const unidadesPorMm = 1 / p.milimetrosPorUnidad
  const asiento = p.asientoMm ?? 0
  const juicio = juzgarTornillo({
    largoMm: p.largoMm,
    grosorDeLaPlacaMm: 0,
    distanciaAlHuesoMm: medida.distanciaAlHuesoMm,
    espesorMm: medida.espesorMm - asiento,
  })
  const anterior = p.implantes.tornillos.get(p.id)
  if (anterior) soltarGrupo(anterior.grupo)

  const grupo = clonarConRecursos(p.plantilla, true)
  const haciaFuera = p.haciaDentro.clone().negate()
  const escalaBase = grupo.scale.x
  const ancho = escalaBase * (p.diametroDelModeloMm && p.diametroDelModeloMm > 0 ? p.diametroMm / p.diametroDelModeloMm : 1)
  grupo.scale.set(ancho, escalaBase * (p.largoMm / p.largoDelModeloMm), ancho)
  grupo.quaternion.copy(orientar(haciaFuera, new THREE.Vector3().crossVectors(haciaFuera, new THREE.Vector3(1, 0, 0))))
  // La punta en el origen del modelo: la cabeza queda en la entrada (o en el fondo del asiento) y la punta `largo` hacia dentro.
  grupo.position.copy(p.entrada).addScaledVector(p.haciaDentro, (p.largoMm + asiento) * unidadesPorMm)
  p.escena.add(grupo)
  grupo.updateMatrixWorld(true)

  const datos: TornilloPuesto = {
    agujero: p.id,
    libre: true,
    largoMm: p.largoMm,
    diametroMm: p.diametroMm,
    bicortical: juicio.bicortical,
    puntaFueraMm: juicio.puntaFueraMm,
    espesorMm: medida.espesorMm,
    bloqueado: p.bloqueado,
    aviso: juicio.aviso,
  }
  p.implantes.tornillos.set(p.id, { grupo, datos, url: p.url })
  return datos
}

/** El agujero de la placa bajo el punto que el rayo tocó en ella, o `null` si cae lejos de todos. */
export function agujeroBajoElPunto(placa: PlacaColocada, punto: THREE.Vector3, maximoMm: number): number | null {
  const unidadesPorMm = 1 / placa.milimetrosPorUnidad
  let mejor: number | null = null
  let mejorDistancia = maximoMm * unidadesPorMm
  placa.agujerosMm.forEach((_, i) => {
    const centro = posicionDelAgujero(placa, i, 'arriba')
    // Distancia en el plano de la placa: sin contar la altura del punto sobre ella.
    const d = centro.clone().sub(punto)
    d.addScaledVector(placa.normal, -d.dot(placa.normal))
    if (d.length() <= mejorDistancia) {
      mejorDistancia = d.length()
      mejor = i
    }
  })
  return mejor
}
