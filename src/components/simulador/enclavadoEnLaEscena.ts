import * as THREE from 'three'
import { ejesDelPaciente, type EjeDelHueso } from '@/lib/posicionDelPaciente'
import { juzgarElBloqueo, orificiosDelClavo, posicionDelOrificioMm, type OrificioDelClavo, type Punteria } from '@/lib/bloqueoDelClavo'
import type { EstadoDelOrificio } from '@/lib/pernoDelClavo'
import { esClavoCefalomedular, type EstadoDeLaHoja } from '@/lib/hojaCefalica'
import type { CaderaMedida } from './caderaEnLaEscena'
import type { AjustesDeInstrumento } from '@/instrumental/modelo'
import { diametroDelClavoEn, enElTrazo, formaDelClavo, sobreLaCuerda, trazarElClavo, type FormaDelClavo, type TrazoDelClavo } from '@/lib/curvaDelClavo'
import {
  ISTMO_POR_OMISION_MM,
  LARGO_DE_LA_GUIA_MM,
  DIAMETRO_DE_LA_GUIA_MM,
  avanceMaximoDeLaGuia,
  guiaPasada,
  juzgarElAsiento,
  juzgarElCalibreDelClavo,
  juzgarElFresado,
  juzgarElLargoDelClavo,
  juzgarElPasoDeLaGuia,
  juzgarLaEntrada,
  medidasDelClavoEnElNombre,
  type EstadoDelEnclavado,
  type JuicioDeLaEntrada,
  type ReduccionDelFoco,
} from '@/lib/enclavado'

/**
 * El enclavado endomedular, dentro de la escena (P-005 E4): la marca de la entrada, la guía de punta de oliva y el canal que va dejando la fresa.
 *
 * La **guía** es un alambre de acero que la fluoroscopia ve; el **canal fresado** es solo para enseñar —un tubo ámbar que se ve a través del hueso
 * y no entra en la fluoroscopia (`deInterfaz`)—, porque un canal ensanchado no absorbe rayos. Las reglas —si la entrada es buena, cuándo se atasca la
 * guía, cuánto hay que fresar— están en `src/lib/enclavado.ts`; aquí solo se mide sobre el hueso y se dibuja.
 */

export interface CanalMedido {
  origen: THREE.Vector3
  /** Hacia distal, unitario. */
  direccion: THREE.Vector3
  largoDelCanalMm: number
  /** A qué distancia de la entrada cruza la fractura; `null` si el hueso no está partido. */
  distanciaAlFocoMm: number | null
  desdeElExtremoMm: number
  desviacionMm: number
  anteriorMm: number
  /** Por dónde cruza un tornillo de bloqueo el clavo: perpendicular al canal, hacia el lado del paciente. Unitario. */
  transversal: THREE.Vector3
  /** Lo más estrecho del canal, en mm: el que trae el hueso en su archivo (D-336), o el de partida (`ISTMO_POR_OMISION_MM`). */
  istmoMm: number
  /**
   * Hacia delante, perpendicular al canal y unitario (P-017 E12): por ahí se doblan el tibial y el femoral. Opcional para los canales
   * guardados o armados a mano antes de E12; sin él, el clavo va recto.
   */
  delante?: THREE.Vector3
  /**
   * Hacia fuera —lateral—, perpendicular al canal y unitario, solo donde se sabe qué es fuera: en el fémur medido con su cadera
   * (`caderaEnLaEscena.ts`). Por ahí se dobla el cefalomedular. En la tibia no hace falta: su clavo se dobla hacia delante.
   */
  fuera?: THREE.Vector3 | null
}

/**
 * El istmo que trae un hueso en los `extras` de su nodo (D-336, `istmoMm`), mirando también a sus padres: un nodo con
 * varias primitivas llega como un grupo, y los `extras` quedan en él. `null` si no lo trae, como un caso de antes.
 */
export function istmoDelHueso(objeto: THREE.Object3D | null): number | null {
  for (let o = objeto; o; o = o.parent) {
    const istmo = o.userData?.istmoMm
    if (typeof istmo === 'number' && istmo > 0) return istmo
  }
  return null
}

/**
 * Mide el canal desde un punto de entrada: cuánto falta al extremo proximal, cuánto se aparta de la línea del canal (el centro del fragmento proximal
 * en los otros dos ejes), hacia delante o hacia atrás de ella, y por dónde baja la guía hasta el extremo distal. `cajaDistal` es la del fragmento de
 * más abajo, o `null` si el hueso es uno solo.
 */
export function medirElCanal(p: {
  entrada: THREE.Vector3
  cajaProximal: THREE.Box3
  cajaDistal: THREE.Box3 | null
  eje: EjeDelHueso
  milimetrosPorUnidad: number
  /** El del hueso (`istmoDelHueso`), si lo trae. */
  istmoMm?: number | null
  /**
   * El eje del canal medido en la diáfisis (P-017 E11), por un punto y hacia distal. En el fémur proximal, el trozo de arriba es la
   * cabeza y el cuello, y su centro está por dentro del canal: la línea iba hacia medial. Con él, la línea baja por la diáfisis.
   */
  ejeDelCanal?: { punto: THREE.Vector3; haciaDistal: THREE.Vector3 } | null
  /** Lo lateral del hueso, si se sabe (P-017 E12): la cadera lo mide por la cabeza, que está por dentro. */
  haciaFuera?: THREE.Vector3 | null
}): CanalMedido {
  const mm = p.milimetrosPorUnidad
  const e = ejesDelPaciente(p.eje)
  const hueso = new THREE.Vector3(...e.hueso)
  const frente = new THREE.Vector3(...e.frente)
  const lado = new THREE.Vector3(...e.lado)

  const extremoProximal = p.cajaProximal.max.dot(hueso)
  const extremoDistal = (p.cajaDistal ?? p.cajaProximal).min.dot(hueso)
  // El centro del canal a la altura de la entrada: el del fragmento proximal en los otros dos ejes o, con el eje medido, el punto del eje.
  const sobreElEje = (altura: number) => {
    const a = p.ejeDelCanal!
    const t = (altura - a.punto.dot(hueso)) / a.haciaDistal.dot(hueso)
    return a.punto.clone().addScaledVector(a.haciaDistal, t)
  }
  const usaElEje = !!p.ejeDelCanal && Math.abs(p.ejeDelCanal.haciaDistal.dot(hueso)) > 0.5
  const centro = usaElEje ? sobreElEje(p.entrada.dot(hueso)) : p.cajaProximal.getCenter(new THREE.Vector3())

  // La línea del canal: por el centro del fragmento proximal en los otros dos ejes, hasta el extremo distal. Con el eje medido, la línea
  // apunta al eje a `CONVERGE_EN_EL_EJE_MM` de la entrada, donde queda la punta de un PFNA corto: la entrada en la punta del trocánter está
  // unos 8 mm por fuera del eje, y el clavo de verdad lo recupera con su desvío de 6° a 70 mm de su extremo. El de la escena es recto, y
  // apuntado al fondo del fémur iba paralelo al eje y por fuera de él, contra la cortical lateral bajo el trocánter.
  const alturaDelFondo = usaElEje ? Math.max(extremoDistal, p.entrada.dot(hueso) - CONVERGE_EN_EL_EJE_MM / mm) : extremoDistal
  const fondo = usaElEje ? sobreElEje(alturaDelFondo) : centro.clone().addScaledVector(hueso, extremoDistal - centro.dot(hueso))
  const direccion = fondo.clone().sub(p.entrada).normalize()
  const bajada = -direccion.dot(hueso)
  const largoDelCanalMm = usaElEje && bajada > 1e-6 ? ((p.entrada.dot(hueso) - extremoDistal) / bajada) * mm : p.entrada.distanceTo(fondo) * mm

  let distanciaAlFocoMm: number | null = null
  if (p.cajaDistal) {
    const foco = (p.cajaProximal.min.dot(hueso) + p.cajaDistal.max.dot(hueso)) / 2
    const alLargo = direccion.dot(hueso)
    if (Math.abs(alLargo) > 1e-6) {
      const s = (foco - p.entrada.dot(hueso)) / alLargo
      distanciaAlFocoMm = s > 0 ? s * mm : null
    }
  }

  const transversal = lado.clone().addScaledVector(direccion, -lado.dot(direccion)).normalize()
  const perpendicular = (v: THREE.Vector3) => {
    const p = v.clone().addScaledVector(direccion, -v.dot(direccion))
    return p.lengthSq() > 1e-12 ? p.normalize() : null
  }

  return {
    origen: p.entrada.clone(),
    direccion,
    transversal,
    largoDelCanalMm,
    distanciaAlFocoMm,
    desdeElExtremoMm: (extremoProximal - p.entrada.dot(hueso)) * mm,
    desviacionMm: Math.abs(p.entrada.dot(lado) - centro.dot(lado)) * mm,
    anteriorMm: (p.entrada.dot(frente) - centro.dot(frente)) * mm,
    istmoMm: p.istmoMm ?? ISTMO_POR_OMISION_MM,
    delante: perpendicular(frente) ?? undefined,
    fuera: p.haciaFuera ? perpendicular(p.haciaFuera) : null,
  }
}

/** Dónde alcanza el eje de la diáfisis la línea de un clavo cefalomedular, desde la entrada: la punta de un PFNA de 240 mm. */
const CONVERGE_EN_EL_EJE_MM = 240

export interface EnclavadoEnLaEscena {
  /** La entrada con lo que se midió, y los trozos de hueso entre los que baja el canal: se vuelve a medir si el fragmento se mueve. */
  entrada: {
    canal: CanalMedido
    juicio: JuicioDeLaEntrada
    marca: THREE.Mesh
    normal: THREE.Vector3
    proximal: THREE.Object3D
    distal: THREE.Object3D | null
    /** El eje de la diáfisis con que se midió, si se midió así (P-017 E11): al volver a medir, se usa el mismo. */
    ejeDelCanal?: { punto: THREE.Vector3; haciaDistal: THREE.Vector3 } | null
  } | null
  guia: {
    avanceMm: number
    atascada: boolean
    aviso: string | null
    grupo: THREE.Group
    punta: THREE.Mesh
    cuerpo: THREE.Mesh
    /** Con qué escala se tendió: para volver a tenderla cuando el clavo entra o sale, que no la traen (P-017 E12). */
    mmPorUnidad?: number
  } | null
  dedoPuesto: boolean
  /**
   * El dedo reductor dentro del canal (P-017 E13): su modelo, que pone el lienzo, con la punta pasado el foco. Hasta E13 era solo
   * `dedoPuesto`, que ayudaba a la guía sin que nada se viera ni en la escena ni en la fluoroscopia.
   */
  dedo?: THREE.Object3D | null
  /**
   * De qué archivo sale el dedo puesto, para volver a ponerlo al recargar la sesión: el enclavado solo conoce el instrumento mientras
   * está en la mano. Sin esto, al recargar quedaba `dedoPuesto` —la guía seguía teniendo su ayuda— y el canal, vacío.
   */
  dedoModelo?: { url: string; ajustes: AjustesDeInstrumento | null } | null
  cabezasMm: number[]
  canal: THREE.Mesh | null
  guiaCambiada: boolean
  /** El arco de inserción montado en el clavo (P-005 E5). */
  arcoMontado: boolean
  /** El impactador enroscado en el arco (P-017 E9): el martillo golpea su cabeza. Sin arco no hay impactador. */
  impactadorMontado: boolean
  /** El clavo puesto en el canal (P-005 E5): su punta está `avanceMm` de la entrada. */
  clavo: {
    diametroMm: number
    largoMm: number
    nombre: string
    avanceMm: number
    golpes: number
    avisoDelGolpe: string | null
    malla: THREE.Mesh
    /** Los orificios de bloqueo, y una marca oscura en cada uno para verlos a través del hueso (P-005 E6). */
    orificios: OrificioDelClavo[]
    marcas: THREE.Mesh[]
    /** Su forma y su línea media (P-017 E12): por ella avanza, y con ella sus orificios. `forma` es `null` en un clavo recto. */
    forma: FormaDelClavo | null
    trazo: TrazoDelClavo
  } | null
  /** Los tornillos de bloqueo puestos por los orificios del clavo: de cuál, con qué puntería y qué número de tornillo es (P-005 E6). */
  bloqueos: { orificio: string; zona: OrificioDelClavo['zona']; tornilloId: number; punteria: Punteria; bloquea: boolean }[]
  /**
   * Lo brocado y medido en cada orificio del clavo, por su nombre (P-017 E10): el perno lo pide, como el tornillo de placa pide lo de su
   * agujero. Se olvida con el clavo, y cuando el clavo se mueve: el túnel del hueso queda, y el orificio ya no está detrás.
   */
  orificios: Map<string, EstadoDelOrificio>
  /**
   * El giro del clavo con el mango, en grados (P-017 E11): + lleva la hoja hacia delante, a la anteversión del cuello. Gira también el
   * brazo y el orificio distal. Se olvida con el clavo.
   */
  versionGrados: number
  /**
   * Hacia qué lado gira el clavo con la versión positiva, alrededor de su eje hacia distal: el que lleva lo medial —la cabeza— hacia
   * delante. Depende del lado del paciente; lo fija `caderaEnLaEscena.ts` al medir la cabeza. Hasta entonces, 1.
   */
  sentidoDeLaVersion: 1 | -1
  /** El fémur abierto con la broca de 17 (P-017 E11): el túnel ámbar donde entra el clavo cefalomedular. */
  apertura: THREE.Mesh | null
  /** El clavo de la bandeja es cefalomedular: lo pone el lienzo, que la conoce (P-017 E11). */
  cefalomedularPrevisto: boolean
  /**
   * El nombre del clavo de la bandeja (P-017 E12): antes de que entre, la guía y el canal fresado siguen ya la curva del que va a entrar.
   * Lo pone el lienzo, como `cefalomedularPrevisto`.
   */
  nombreDelClavoPrevisto: string | null
  /** La línea media del clavo previsto, guardada por su nombre: se traza una vez y no a cada paso de la guía. */
  trazoPrevisto?: { nombre: string; trazo: TrazoDelClavo }
  /** Lo hecho en el cuello con el PFNA (P-017 E11). Lo maneja `caderaEnLaEscena.ts`. */
  cefalica: CefalicaEnLaEscena
  /** La cadera medida, con la clave de dónde estaban los trozos al medirla: se vuelve a medir solo si se movieron. */
  cadera?: { clave: string; medida: CaderaMedida | null }
}

/** El cuello femoral con el PFNA (P-017 E11): lo hecho para la hoja, lo que se ve de ello y su último estado juzgado. */
export interface CefalicaEnLaEscena {
  /** La aguja guía de 3,2: su punta está `avanceMm` más allá de la cortical lateral, por la línea del brazo. */
  guia: { avanceMm: number; malla: THREE.Mesh } | null
  medida: { lecturaMm: number } | null
  corticalAbierta: boolean
  fresadoMm: number | null
  /** El túnel de la broca y la fresa, ámbar como el canal fresado: se ve a través del hueso y no en la fluoroscopia. */
  tunel: THREE.Mesh | null
  hoja: { largoMm: number; bloqueada: boolean; malla: THREE.Object3D } | null
  guiaRetirada: boolean
  /** El estado juzgado la última vez que se midió (`actualizarLaCefalica`): lo lee la consola por `estadoDelEnclavado`. */
  estado: EstadoDeLaHoja | null
}

export function crearCefalica(): CefalicaEnLaEscena {
  return { guia: null, medida: null, corticalAbierta: false, fresadoMm: null, tunel: null, hoja: null, guiaRetirada: false, estado: null }
}

/**
 * La dirección por la que cruzan los pernos el clavo, con el giro del clavo (P-017 E11): la transversal del canal girada lo que se giró
 * el clavo alrededor de su eje. Sin giro, la del canal.
 */
export function transversalDelClavo(e: EnclavadoEnLaEscena): THREE.Vector3 | null {
  if (!e.entrada) return null
  return girarConElClavo(e, e.entrada.canal.transversal)
}

/** Un vector que va con el clavo, girado como él: `versionGrados` alrededor del eje del canal, en el sentido de `sentidoDeLaVersion`. */
export function girarConElClavo(e: EnclavadoEnLaEscena, v: THREE.Vector3): THREE.Vector3 {
  if (!e.entrada || !e.versionGrados) return v.clone()
  const radianes = (e.versionGrados * Math.PI) / 180
  return v.clone().applyAxisAngle(e.entrada.canal.direccion.clone().normalize(), e.sentidoDeLaVersion * radianes)
}

export function crearEnclavado(): EnclavadoEnLaEscena {
  return {
    entrada: null,
    guia: null,
    dedoPuesto: false,
    cabezasMm: [],
    canal: null,
    guiaCambiada: false,
    arcoMontado: false,
    impactadorMontado: false,
    clavo: null,
    bloqueos: [],
    orificios: new Map(),
    versionGrados: 0,
    sentidoDeLaVersion: 1,
    apertura: null,
    cefalomedularPrevisto: false,
    nombreDelClavoPrevisto: null,
    cefalica: crearCefalica(),
  }
}

// ------------------------------------------------------------------------------------------------ el trayecto (P-017 E12)

/**
 * La línea media por donde van la guía, la fresa y el clavo: la del clavo puesto o, sin él, la del de la bandeja. Hasta E12 era la
 * recta del canal, y el clavo, un cilindro: ningún clavo es recto, y la guía y la fresa van por donde irá él. Sin clavo conocido, recta.
 */
function trazoDelCanal(e: EnclavadoEnLaEscena): TrazoDelClavo | null {
  if (e.clavo) return e.clavo.trazo
  const nombre = e.nombreDelClavoPrevisto
  const medidas = nombre ? medidasDelClavoEnElNombre(nombre) : null
  if (!nombre || !medidas) return null
  if (e.trazoPrevisto?.nombre !== nombre) e.trazoPrevisto = { nombre, trazo: trazarElClavo(formaDelClavo(nombre, medidas.largoMm), medidas.largoMm) }
  return e.trazoPrevisto.trazo
}

/**
 * El punto del trayecto a `sMm` de la entrada, siguiendo la curva, y hacia dónde va (unitario, hacia distal). La cuerda del clavo va por
 * la línea del canal —el extremo en la entrada, la punta en el fondo—, y lo que se aparta lo hace hacia delante o hacia fuera, girado
 * con el clavo. Un canal sin esos ejes, de antes de E12, va recto. `null` sin entrada.
 */
export function enElTrayecto(e: EnclavadoEnLaEscena, sMm: number, milimetrosPorUnidad: number): { punto: THREE.Vector3; tangente: THREE.Vector3 } | null {
  if (!e.entrada) return null
  const { origen, direccion, delante, fuera } = e.entrada.canal
  const trazo = trazoDelCanal(e)
  const p = trazo ? enElTrazo(trazo, sMm) : { a: sMm, d: 0, f: 0, ta: 1, td: 0, tf: 0 }
  const u = 1 / milimetrosPorUnidad
  const punto = origen.clone().addScaledVector(direccion, p.a * u)
  const tangente = direccion.clone().multiplyScalar(p.ta)
  if (delante && (p.d !== 0 || p.td !== 0)) {
    const v = girarConElClavo(e, delante)
    punto.addScaledVector(v, p.d * u)
    tangente.addScaledVector(v, p.td)
  }
  if (fuera && (p.f !== 0 || p.tf !== 0)) {
    const v = girarConElClavo(e, fuera)
    punto.addScaledVector(v, p.f * u)
    tangente.addScaledVector(v, p.tf)
  }
  return { punto, tangente: tangente.normalize() }
}

/**
 * Lo contrario, por la línea del canal: a qué distancia de la entrada, siguiendo el trayecto, está lo que cae a `aMm` por la recta del
 * canal. Al apuntar se mide por la recta —es la que cruza el rayo del cursor— y los orificios están a lo largo del clavo.
 */
export function alLargoDelTrayecto(e: EnclavadoEnLaEscena, aMm: number): number {
  const trazo = trazoDelCanal(e)
  return trazo ? sobreLaCuerda(trazo, aMm) : aMm
}

/**
 * Un tubo por puntos, con su radio en cada uno: el clavo, la guía, el canal fresado. Los anillos se orientan con un vector fijo, que
 * no gira con la curva —un clavo se dobla menos de 15°, y así no se retuerce—; `tapas`, un disco en cada extremo, porque la
 * fluoroscopia suma superficies y un clavo abierto se vería hueco en la punta.
 */
function tuboPorElTrayecto(puntos: THREE.Vector3[], tangentes: THREE.Vector3[], radios: number[], lados: number, tapas: boolean): THREE.BufferGeometry {
  const posiciones: number[] = []
  const normales: number[] = []
  const indices: number[] = []
  const t0 = tangentes[0]
  const referencia = Math.abs(t0.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)
  const u = new THREE.Vector3()
  const w = new THREE.Vector3()
  const n = new THREE.Vector3()
  puntos.forEach((p, i) => {
    const t = tangentes[i]
    u.copy(referencia).addScaledVector(t, -referencia.dot(t)).normalize()
    w.crossVectors(t, u)
    for (let k = 0; k < lados; k++) {
      const a = (2 * Math.PI * k) / lados
      n.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a))
      posiciones.push(p.x + n.x * radios[i], p.y + n.y * radios[i], p.z + n.z * radios[i])
      normales.push(n.x, n.y, n.z)
    }
  })
  for (let i = 0; i < puntos.length - 1; i++) {
    for (let k = 0; k < lados; k++) {
      const a = i * lados + k
      const b = i * lados + ((k + 1) % lados)
      const c = (i + 1) * lados + k
      const d = (i + 1) * lados + ((k + 1) % lados)
      indices.push(a, c, b, b, c, d)
    }
  }
  if (tapas) {
    for (const [i, signo] of [
      [0, -1],
      [puntos.length - 1, 1],
    ] as const) {
      const centro = posiciones.length / 3
      const p = puntos[i]
      const t = tangentes[i]
      posiciones.push(p.x, p.y, p.z)
      normales.push(t.x * signo, t.y * signo, t.z * signo)
      const primero = posiciones.length / 3
      for (let k = 0; k < lados; k++) {
        const j = (i * lados + k) * 3
        posiciones.push(posiciones[j], posiciones[j + 1], posiciones[j + 2])
        normales.push(t.x * signo, t.y * signo, t.z * signo)
      }
      for (let k = 0; k < lados; k++) {
        const a = primero + k
        const b = primero + ((k + 1) % lados)
        if (signo > 0) indices.push(centro, a, b)
        else indices.push(centro, b, a)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(posiciones, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normales, 3))
  g.setIndex(indices)
  g.computeBoundingSphere()
  g.computeBoundingBox()
  return g
}

/** Las distancias de `desdeMm` a `hastaMm` cada `pasoMm` como mucho, con los dos extremos: por donde se muestrea un tubo. */
function muestras(desdeMm: number, hastaMm: number, pasoMm: number): number[] {
  const n = Math.max(1, Math.ceil((hastaMm - desdeMm) / pasoMm))
  return Array.from({ length: n + 1 }, (_, i) => desdeMm + ((hastaMm - desdeMm) * i) / n)
}

/** Cambia la geometría de una malla por otra ya puesta en la escena: sin escala, giro ni traslación propios, que los trae el tubo. */
function ponerGeometria(malla: THREE.Mesh, geometria: THREE.BufferGeometry) {
  malla.geometry.dispose()
  malla.geometry = geometria
  malla.position.set(0, 0, 0)
  malla.quaternion.identity()
  malla.scale.set(1, 1, 1)
}

const ejeY = new THREE.Vector3(0, 1, 0)
const haciaLaDireccion = new THREE.Quaternion()

/** Pone la marca de la entrada —un aro sobre la cortical— y la guarda con su medición y su juicio. Reemplaza la anterior. */
export function ponerLaEntrada(
  escena: THREE.Scene,
  e: EnclavadoEnLaEscena,
  punto: THREE.Vector3,
  normal: THREE.Vector3,
  canal: CanalMedido,
  milimetrosPorUnidad: number,
  trozos: { proximal: THREE.Object3D; distal: THREE.Object3D | null; ejeDelCanal?: { punto: THREE.Vector3; haciaDistal: THREE.Vector3 } | null },
  /** El juicio de la entrada, si lo da quien mide (P-017 E11): la del fémur se juzga en la punta del trocánter, no como la de la tibia. */
  juicioDado?: JuicioDeLaEntrada,
): JuicioDeLaEntrada {
  if (e.entrada) quitarObjeto(e.entrada.marca)
  const juicio = juicioDado ?? juzgarLaEntrada({ desdeElExtremoMm: canal.desdeElExtremoMm, desviacionMm: canal.desviacionMm, anteriorMm: canal.anteriorMm })
  const radio = 4 / milimetrosPorUnidad
  const marca = new THREE.Mesh(
    new THREE.RingGeometry(radio * 0.55, radio, 28),
    new THREE.MeshBasicMaterial({ color: juicio.buena ? 0x5be08a : 0xff7a59, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthTest: false }),
  )
  marca.renderOrder = 6
  marca.name = 'entrada-del-clavo'
  marca.userData.deInterfaz = true
  marca.position.copy(punto).addScaledVector(normal, 0.05 / milimetrosPorUnidad)
  marca.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.clone().normalize())
  escena.add(marca)
  e.entrada = { canal, juicio, marca, normal: normal.clone().normalize(), ...trozos }
  return juicio
}

/**
 * Vuelve a medir el canal con los trozos donde están ahora: si se redujo la fractura después de marcar la entrada, el foco está en otro sitio y el
 * canal tiene otro largo. La entrada no se mueve. Devuelve `true` si algo cambió.
 */
export function remedirElCanal(e: EnclavadoEnLaEscena, eje: EjeDelHueso, milimetrosPorUnidad: number): boolean {
  if (!e.entrada) return false
  const { proximal, distal, canal: antes } = e.entrada
  const nuevo = medirElCanal({
    entrada: antes.origen,
    cajaProximal: new THREE.Box3().setFromObject(proximal),
    cajaDistal: distal ? new THREE.Box3().setFromObject(distal) : null,
    eje,
    milimetrosPorUnidad,
    istmoMm: antes.istmoMm,
    ejeDelCanal: e.entrada.ejeDelCanal,
  })
  const cambio = Math.abs(nuevo.largoDelCanalMm - antes.largoDelCanalMm) > 0.05 || (nuevo.distanciaAlFocoMm ?? -1) !== (antes.distanciaAlFocoMm ?? -1)
  // La medida de la entrada se conserva tal como se juzgó al marcarla; solo cambia lo que depende de dónde están los trozos. Delante y
  // fuera son perpendiculares al canal (P-017 E12): con otra dirección, se vuelven a proyectar.
  e.entrada.canal = {
    ...antes,
    direccion: nuevo.direccion,
    transversal: nuevo.transversal,
    largoDelCanalMm: nuevo.largoDelCanalMm,
    distanciaAlFocoMm: nuevo.distanciaAlFocoMm,
    delante: nuevo.delante,
    fuera: antes.fuera ? (perpendicularA(antes.fuera, nuevo.direccion) ?? antes.fuera) : antes.fuera,
  }
  return cambio
}

/** Lo de fuera, otra vez perpendicular a una dirección nueva del canal. `null` si quedara paralelo a ella. */
function perpendicularA(fuera: THREE.Vector3, direccion: THREE.Vector3): THREE.Vector3 | null {
  const p = fuera.clone().addScaledVector(direccion, -fuera.dot(direccion))
  return p.lengthSq() > 1e-12 ? p.normalize() : null
}

/** La guía de punta de oliva: un alambre de acero con una esfera en la punta (la oliva), que asoma de la entrada. */
function crearLaGuia(escena: THREE.Scene): NonNullable<EnclavadoEnLaEscena['guia']> {
  const material = new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 0.85, roughness: 0.3 })
  const cuerpo = new THREE.Mesh(new THREE.BufferGeometry(), material)
  const punta = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), material)
  const grupo = new THREE.Group()
  grupo.name = 'guia-de-punta-de-oliva'
  grupo.add(cuerpo, punta)
  // Es de acero y se ve en la fluoroscopia: no es de interfaz. Pero no se pincha: no estorba al apuntar al hueso.
  grupo.traverse((o) => {
    o.raycast = () => {}
  })
  escena.add(grupo)
  return { avanceMm: 0, atascada: false, aviso: null, grupo, punta, cuerpo }
}

/** Cuánto de la guía se dibuja fuera de la entrada: lo que se agarra con la mano, no el metro entero. */
const ASOMA_DIBUJADO_MM = 220

/** Coloca la guía con su punta a `avanceMm` de la entrada, a lo largo del trayecto: con la curva del clavo que va a entrar (P-017 E12). */
export function colocarLaGuia(escena: THREE.Scene, e: EnclavadoEnLaEscena, avanceMm: number, milimetrosPorUnidad: number) {
  if (!e.entrada) return
  e.guia ??= crearLaGuia(escena)
  e.guia.avanceMm = avanceMm
  tenderLaGuia(e, milimetrosPorUnidad)
}

/**
 * Dibuja la guía por el trayecto de ahora, con el avance que tiene: la cola que se agarra, por fuera de la entrada, y lo de dentro
 * siguiendo la curva. Se vuelve a tender cuando entra o sale el clavo, porque la guía va por su cánula.
 */
function tenderLaGuia(e: EnclavadoEnLaEscena, milimetrosPorUnidad: number) {
  const g = e.guia
  if (!g || !e.entrada) return
  const u = 1 / milimetrosPorUnidad
  const avanceMm = g.avanceMm
  const radio = (DIAMETRO_DE_LA_GUIA_MM / 2) * u
  const cola = Math.min(ASOMA_DIBUJADO_MM, LARGO_DE_LA_GUIA_MM - avanceMm)
  const puntos: THREE.Vector3[] = []
  const tangentes: THREE.Vector3[] = []
  for (const s of muestras(-cola, Math.max(-cola + 0.01, avanceMm), 4)) {
    const p = enElTrayecto(e, s, milimetrosPorUnidad)!
    puntos.push(p.punto)
    tangentes.push(p.tangente)
  }
  ponerGeometria(g.cuerpo, tuboPorElTrayecto(puntos, tangentes, puntos.map(() => radio), 10, true))
  g.punta.position.copy(enElTrayecto(e, avanceMm, milimetrosPorUnidad)!.punto)
  g.punta.scale.setScalar(radio * 1.7)
  g.punta.visible = !e.guiaCambiada
  g.mmPorUnidad = milimetrosPorUnidad
}

/** La guía lisa que queda tras el tubo de intercambio: sin oliva y de otro tono. */
export function cambiarLaGuia(e: EnclavadoEnLaEscena) {
  e.guiaCambiada = true
  if (!e.guia) return
  e.guia.punta.visible = false
  ;(e.guia.cuerpo.material as THREE.MeshStandardMaterial).color.set(0xe9edf2)
}

/** Dibuja el canal ensanchado hasta `mayorMm` de diámetro y `largoMm` de largo, para enseñar lo que hizo la fresa: por el trayecto, como la guía. */
export function ponerElCanal(escena: THREE.Scene, e: EnclavadoEnLaEscena, mayorMm: number, largoMm: number, milimetrosPorUnidad: number) {
  if (!e.entrada || mayorMm <= 0) return
  const u = 1 / milimetrosPorUnidad
  if (!e.canal) {
    const malla = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthTest: false }),
    )
    malla.name = 'canal-fresado'
    // Un canal ensanchado no absorbe rayos: se ve en la escena, a través del hueso, y no en la fluoroscopia.
    malla.userData.deInterfaz = true
    malla.renderOrder = 5
    malla.raycast = () => {}
    escena.add(malla)
    e.canal = malla
  }
  const puntos: THREE.Vector3[] = []
  const tangentes: THREE.Vector3[] = []
  for (const s of muestras(0, Math.max(0.01, largoMm), 5)) {
    const p = enElTrayecto(e, s, milimetrosPorUnidad)!
    puntos.push(p.punto)
    tangentes.push(p.tangente)
  }
  ponerGeometria(e.canal, tuboPorElTrayecto(puntos, tangentes, puntos.map(() => (mayorMm / 2) * u), 24, false))
  e.canal.userData.dibujado = { mayorMm, largoMm }
}

/**
 * Pone el clavo en el canal con su punta a `avanceMm` de la entrada, o lo mueve si ya está. Es un tubo de titanio del calibre y el largo del clavo en la
 * mano, con su curva (P-017 E12); lo ve la fluoroscopia (no es de interfaz) y no se pincha.
 *
 * Avanza siguiendo su curva: cada punto del clavo, a `σ` de su extremo, está en el trayecto a `avance − largo + σ` de la entrada. Es el
 * clavo que la cortical va guiando —el titanio cede lo que hace falta—, y no uno rígido que entrara en línea recta: así lo que está
 * dentro va siempre por el canal, y al asentar el clavo tiene exactamente su forma. Lo que aún no ha entrado sigue recto por fuera.
 */
export function colocarElClavo(
  escena: THREE.Scene,
  e: EnclavadoEnLaEscena,
  medidas: { diametroMm: number; largoMm: number; nombre?: string },
  avanceMm: number,
  milimetrosPorUnidad: number,
) {
  if (!e.entrada) return
  if (!e.clavo) {
    const malla = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x9fb0c4, metalness: 0.9, roughness: 0.28 }))
    malla.name = 'clavo-endomedular'
    malla.raycast = () => {}
    escena.add(malla)
    const nombre = medidas.nombre ?? ''
    const forma = formaDelClavo(nombre, medidas.largoMm)
    e.clavo = {
      diametroMm: medidas.diametroMm,
      largoMm: medidas.largoMm,
      nombre,
      avanceMm,
      golpes: 0,
      avisoDelGolpe: null,
      malla,
      orificios: orificiosDelClavo(nombre),
      marcas: [],
      forma,
      trazo: trazarElClavo(forma, medidas.largoMm),
    }
    for (const o of e.clavo.orificios) {
      const marca = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 16), new THREE.MeshBasicMaterial({ color: 0x1b1f27 }))
      marca.name = 'orificio-del-clavo'
      marca.raycast = () => {}
      // La fluoroscopia dibuja el orificio hueco, restando metal (P-017 E10); con su perno dentro ya no es hueco, y el perno tiene que
      // verse cruzando el clavo. Se pregunta en cada toma, porque los pernos se ponen y se quitan por varios caminos.
      marca.userData.conPerno = () => e.bloqueos.some((b) => b.orificio === o.id)
      escena.add(marca)
      e.clavo.marcas.push(marca)
    }
  }
  const c = e.clavo
  c.avanceMm = avanceMm
  const u = 1 / milimetrosPorUnidad
  const puntos: THREE.Vector3[] = []
  const tangentes: THREE.Vector3[] = []
  const radios: number[] = []
  for (const sigma of muestras(0, c.largoMm, 3)) {
    const p = enElTrayecto(e, avanceMm - c.largoMm + sigma, milimetrosPorUnidad)!
    puntos.push(p.punto)
    tangentes.push(p.tangente)
    radios.push((diametroDelClavoEn(c.forma, c.diametroMm, sigma) / 2) * u)
  }
  ponerGeometria(c.malla, tuboPorElTrayecto(puntos, tangentes, radios, 20, true))
  // Cada orificio, una marca oscura que cruza el clavo de lado a lado, con el giro del clavo y perpendicular a él donde está.
  const transversal = transversalDelClavo(e) ?? e.entrada.canal.transversal
  c.orificios.forEach((o, i) => {
    const marca = c.marcas[i]
    if (!marca) return
    const donde = enElTrayecto(e, posicionDelOrificioMm(c, o), milimetrosPorUnidad)!
    const cruza = transversal.clone().addScaledVector(donde.tangente, -transversal.dot(donde.tangente)).normalize()
    haciaLaDireccion.setFromUnitVectors(ejeY, cruza)
    marca.quaternion.copy(haciaLaDireccion)
    marca.scale.set(2.5 * u, (c.diametroMm + 0.6) * u, 2.5 * u)
    marca.position.copy(donde.punto)
  })
  // La guía va por la cánula del clavo: con él dentro, por su curva.
  tenderLaGuia(e, milimetrosPorUnidad)
}

/**
 * El extremo proximal del clavo, por donde asoma del hueso, y hacia fuera por su eje (P-017 E9): ahí se enrosca el arco, y sobre el
 * arco, el impactador. `null` sin clavo. Con el clavo curvo (P-017 E12), el eje es el del tramo proximal: el arco se enrosca en él, y
 * el del PFNA está hecho para ese clavo, con su desvío de 6° (`scripts/instrumental/pfna.py`).
 */
export function extremoDelClavo(e: EnclavadoEnLaEscena, milimetrosPorUnidad: number): { punto: THREE.Vector3; fuera: THREE.Vector3 } | null {
  if (!e.clavo || !e.entrada) return null
  const extremo = enElTrayecto(e, e.clavo.avanceMm - e.clavo.largoMm, milimetrosPorUnidad)!
  return { punto: extremo.punto, fuera: extremo.tangente.negate() }
}

export function quitarElClavo(e: EnclavadoEnLaEscena) {
  if (e.clavo) {
    quitarObjeto(e.clavo.malla)
    for (const m of e.clavo.marcas) quitarObjeto(m)
  }
  e.clavo = null
  // La guía que quede vuelve al trayecto del clavo previsto, que puede no ser el que salió.
  if (e.guia?.mmPorUnidad) tenderLaGuia(e, e.guia.mmPorUnidad)
  // Los tornillos de bloqueo los quita quien los puso en la escena (`soltarLosBloqueos`): aquí solo se olvida la cuenta.
  e.bloqueos = []
  e.orificios.clear()
  // Lo del cuello va por el agujero del clavo: sin clavo no queda (P-017 E11). El giro era el del clavo.
  quitarLaCefalica(e)
  e.versionGrados = 0
}

/** Quita de la escena la guía de 3,2, el túnel y la hoja, y olvida lo hecho en el cuello (P-017 E11). */
export function quitarLaCefalica(e: EnclavadoEnLaEscena) {
  const c = e.cefalica
  if (c.guia) quitarObjeto(c.guia.malla)
  if (c.tunel) quitarObjeto(c.tunel)
  if (c.hoja) quitarObjeto(c.hoja.malla)
  e.cefalica = crearCefalica()
}

function quitarObjeto(o: THREE.Object3D) {
  o.removeFromParent()
  o.traverse((x) => {
    const m = x as THREE.Mesh
    if (m.geometry) m.geometry.dispose()
    const mat = m.material as THREE.Material | THREE.Material[] | undefined
    if (Array.isArray(mat)) mat.forEach((y) => y.dispose())
    else mat?.dispose()
  })
}

/** Cuánto pasa la punta del dedo reductor del foco, en mm: lo justo para apoyar en el canal del fragmento distal y empujarlo. */
export const DEDO_PASADO_EL_FOCO_MM = 15
/** Hasta dónde entra el dedo si el hueso no está partido o no se sabe dónde está el foco, en mm desde la entrada. */
const DEDO_SIN_FOCO_MM = 80

/**
 * Pone el modelo del dedo reductor en el canal (P-017 E13): la punta, pasado el foco por el trayecto, y la varilla hacia la entrada,
 * por donde asoma la empuñadura. El modelo tiene la punta en su origen y sube por su +Y (`doblado_y_clavo.py`). La varilla es
 * recta y el trayecto puede ser curvo (el del clavo previsto, E12): va de la punta a la entrada en línea, que es como entra un
 * instrumento rígido. Sin entrada marcada no hay canal donde ponerlo, y no se pone.
 */
export function colocarElDedo(e: EnclavadoEnLaEscena, objeto: THREE.Object3D, mmPorUnidad: number): boolean {
  quitarElDedo(e)
  if (!e.entrada) return false
  const foco = e.entrada.canal.distanciaAlFocoMm
  const hondo = foco === null ? DEDO_SIN_FOCO_MM : foco + DEDO_PASADO_EL_FOCO_MM
  const punta = enElTrayecto(e, hondo, mmPorUnidad)?.punto ?? e.entrada.canal.origen.clone().addScaledVector(e.entrada.canal.direccion, hondo / mmPorUnidad)
  const haciaFuera = e.entrada.canal.origen.clone().sub(punta).normalize()
  objeto.position.copy(punta)
  objeto.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), haciaFuera)
  objeto.updateMatrixWorld(true)
  e.dedo = objeto
  return true
}

/** Saca el dedo del canal, si estaba. */
export function quitarElDedo(e: EnclavadoEnLaEscena) {
  if (e.dedo) quitarObjeto(e.dedo)
  e.dedo = null
}

/** Lo que se ve en la escena se quita del todo: entrada, guía y canal. El estado vuelve al de partida. */
export function quitarTodoElEnclavado(e: EnclavadoEnLaEscena) {
  if (e.entrada) quitarObjeto(e.entrada.marca)
  if (e.guia) quitarObjeto(e.guia.grupo)
  if (e.canal) quitarObjeto(e.canal)
  // Sin guía antes de quitar el clavo: si no, se volvería a tender una guía que ya no está.
  e.guia = null
  e.canal = null
  quitarElClavo(e)
  if (e.apertura) quitarObjeto(e.apertura)
  e.apertura = null
  e.entrada = null
  quitarElDedo(e)
  e.dedoPuesto = false
  e.cabezasMm = []
  e.guiaCambiada = false
  e.arcoMontado = false
  e.impactadorMontado = false
}

/** Retira la guía (y el canal, que dependía de ella): la entrada se queda. */
export function retirarLaGuia(e: EnclavadoEnLaEscena) {
  if (e.guia) quitarObjeto(e.guia.grupo)
  if (e.canal) quitarObjeto(e.canal)
  e.guia = null
  e.canal = null
  // Sin guía ni fresado no hay canal preparado: el clavo que hubiera puesto tampoco tiene dónde estar.
  quitarElClavo(e)
  e.cabezasMm = []
  e.guiaCambiada = false
}

/** ¿Pasa la guía por el foco con la reducción de ahora? Si el hueso no está partido, siempre. */
export function juicioDelPasoDeLaGuia(e: EnclavadoEnLaEscena, reduccion: ReduccionDelFoco | null) {
  if (!e.entrada || e.entrada.canal.distanciaAlFocoMm === null || !reduccion) return { pasa: true, aviso: null }
  return juzgarElPasoDeLaGuia(reduccion, e.dedoPuesto, e.entrada.canal.istmoMm)
}

/** Hasta dónde puede avanzar la guía con la reducción de ahora, en mm. */
export function avanceMaximo(e: EnclavadoEnLaEscena, reduccion: ReduccionDelFoco | null): number {
  if (!e.entrada) return 0
  const { largoDelCanalMm, distanciaAlFocoMm } = e.entrada.canal
  return avanceMaximoDeLaGuia({ largoDelCanalMm, distanciaAlFocoMm, pasa: juicioDelPasoDeLaGuia(e, reduccion).pasa })
}

function estadoDelClavo(e: EnclavadoEnLaEscena, c: NonNullable<EnclavadoEnLaEscena['clavo']>, largoDelCanalMm: number): NonNullable<EstadoDelEnclavado['clavo']> {
  const cefalomedular = esClavoCefalomedular(c.nombre)
  const mayor = luzDelCanalMm(e, cefalomedular)
  return {
    diametroMm: c.diametroMm,
    largoMm: c.largoMm,
    avanceMm: c.avanceMm,
    calibre: juzgarElCalibreDelClavo(c.diametroMm, mayor),
    // El cefalomedular corto no llega al extremo del canal, y es lo que se busca (P-017 E11): su largo no se juzga contra el canal.
    largo: cefalomedular ? { bien: true, sobraMm: largoDelCanalMm - c.largoMm, aviso: null } : juzgarElLargoDelClavo(c.largoMm, largoDelCanalMm),
    asiento: juzgarElAsiento({ avanceMm: c.avanceMm, largoMm: c.largoMm, largoDelCanalMm }),
    golpes: c.golpes,
    avisoDelGolpe: c.avisoDelGolpe,
    orificios: c.orificios.map((o) => ({
      id: o.id,
      zona: o.zona,
      dinamico: o.dinamico,
      punteria: e.bloqueos.find((b) => b.orificio === o.id)?.punteria ?? null,
      tunel: tunelDelOrificio(e.orificios.get(o.id)),
    })),
    bloqueo: juzgarElBloqueo({
      proximales: e.bloqueos.filter((b) => b.zona === 'proximal' && b.bloquea).length,
      distales: e.bloqueos.filter((b) => b.zona === 'distal' && b.bloquea).length,
    }),
  }
}

/**
 * Lo ancho del canal por donde pasa el clavo: lo fresado. El cefalomedular entra sin fresar (P-017 E11): por el istmo del hueso, si es
 * más ancho que lo fresado, y solo con el fémur abierto arriba.
 */
export function luzDelCanalMm(e: EnclavadoEnLaEscena, cefalomedular: boolean): number {
  const fresado = Math.max(0, ...e.cabezasMm)
  if (!cefalomedular || !e.entrada || !e.apertura) return fresado
  return Math.max(fresado, e.entrada.canal.istmoMm)
}

/** Lo hecho en un orificio antes del perno, en una palabra para la consola (P-017 E10). */
function tunelDelOrificio(o: EstadoDelOrificio | undefined): NonNullable<EstadoDelEnclavado['clavo']>['orificios'][number]['tunel'] {
  if (!o?.perforado) return null
  if (o.punteria === 'falla') return 'choco'
  if (!o.perforado.bicortical) return 'cercana'
  return o.medido ? 'medido' : 'brocado'
}

/** El estado del enclavado para la consola: lo medido, juzgado con las reglas. */
export function estadoDelEnclavado(e: EnclavadoEnLaEscena, reduccion: ReduccionDelFoco | null, clavoMm: number | null): EstadoDelEnclavado {
  const entrada = e.entrada
    ? { ...e.entrada.juicio, desdeElExtremoMm: e.entrada.canal.desdeElExtremoMm, desviacionMm: e.entrada.canal.desviacionMm }
    : null
  let guia: EstadoDelEnclavado['guia'] = null
  if (e.entrada && e.guia) {
    const { largoDelCanalMm, distanciaAlFocoMm } = e.entrada.canal
    const pasada = guiaPasada({ avanceMm: e.guia.avanceMm, distanciaAlFocoMm, largoDelCanalMm })
    guia = { avanceMm: e.guia.avanceMm, largoDelCanalMm, atascada: e.guia.atascada, aviso: e.guia.aviso, ...pasada }
  }
  return {
    entrada,
    guia,
    dedoPuesto: e.dedoPuesto,
    fresado: { ...juzgarElFresado(e.cabezasMm, clavoMm, e.entrada?.canal.istmoMm), cabezasMm: [...e.cabezasMm] },
    guiaCambiada: e.guiaCambiada,
    arcoMontado: e.arcoMontado,
    impactadorMontado: e.impactadorMontado,
    clavo: e.clavo && e.entrada ? estadoDelClavo(e, e.clavo, e.entrada.canal.largoDelCanalMm) : null,
    cefalomedular: e.clavo ? esClavoCefalomedular(e.clavo.nombre) : e.cefalomedularPrevisto,
    aperturaHecha: !!e.apertura,
    hoja: e.clavo ? e.cefalica.estado : null,
  }
}
