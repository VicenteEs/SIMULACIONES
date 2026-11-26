import * as THREE from 'three'
import { ABULTAMIENTO_MAXIMO_MM } from '@/lib/abultamientoDeLaPiel'
import { largoAlCortarMm, LARGO_DEL_CABO_SIN_CORTAR_MM } from '@/lib/cabosDeLaSutura'
import type { PlanoBlando } from '@/lib/planosBlandos'
import { type HiloDeSutura, type PuntoDeSutura, type TipoDePunto } from '@/lib/sutura'

/**
 * El hilo de una sutura dentro de la escena (D-169).
 *
 * Cada línea de puntadas es un tubo delgado que sigue la piel de un punto al
 * siguiente, y cada puntada lleva un nudo pequeño. Se reconstruye entero con cada
 * clic —son unas decenas de puntos—, que es más simple que ir alargando un tubo y
 * deja deshacer la última puntada sin casos especiales.
 *
 * El hilo **no cuelga de la malla del paciente**: vive en su propio grupo de la
 * escena. Así el rayo del lienzo, que recorre el modelo, no choca con él (el
 * hilo no es una superficie donde se pueda volver a picar), y cortar o abrir la
 * herida —que cambia la geometría de la piel— no lo arrastra ni lo rompe.
 */

/** Cuántas puntadas admite una sola sutura: más no cabe en la pantalla ni en la paciencia. */
export const MAXIMO_DE_PUNTADAS = 120

export interface SuturaEnEscena {
  grupo: THREE.Group
  puntos: PuntoDeSutura[]
  hilo: HiloDeSutura
  /** Los tubos y los nudos que hay ahora, para soltarlos antes de rehacer. */
  hechos: THREE.Object3D[]
  /** La próxima puntada empieza una línea nueva. */
  siguienteEsNueva?: boolean
  /** Cuánto se ha tirado del hilo, de 0 (flojo) a 1 (apretado del todo). Cose primero y tira después (D-171). */
  tension: number
  /**
   * Con el cierre por planos (P-006, E11), cuánto se ha tirado del hilo **de cada plano**: cada uno se aprieta por su cuenta,
   * y `tension` es la del plano en que se está cosiendo (`planoActivo`). Sin planos, no se usa.
   */
  tensiones: Partial<Record<PlanoBlando, number>>
  /** El plano de la última puntada: el que se aprieta con el deslizador. */
  planoActivo?: PlanoBlando
  /**
   * Dónde quedó cada nudo al dibujarlo (P-017 E15), por la puntada que lo tiene (`NudoDeLaSutura.clave`): el nudo y el final
   * de su primer cabo. Con eso el lienzo sabe qué nudo se pincha con la tijera y dónde cuelga la pinza del reparo.
   */
  nudos?: Map<number, { donde: THREE.Vector3; fin: THREE.Vector3 }>
}

export function crearSutura(escena: THREE.Scene, hilo: HiloDeSutura): SuturaEnEscena {
  const grupo = new THREE.Group()
  grupo.name = 'sutura'
  // El hilo no absorbe rayos X: la radiografía y la fluoroscopia lo esconden (`radiografiaEnLaEscena.ts`).
  grupo.userData.deInterfaz = true
  escena.add(grupo)
  return { grupo, puntos: [], hilo, hechos: [], tension: 0, tensiones: {}, nudos: new Map() }
}

/** Las mallas visibles de un modelo, que es contra lo que se apoya el hilo. */
export function mallasVisibles(raiz: THREE.Object3D): THREE.Mesh[] {
  const mallas: THREE.Mesh[] = []
  raiz.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh && m.visible && m.name !== 'borde-de-la-herida') mallas.push(m)
  })
  return mallas
}

const rayoAuxiliar = new THREE.Raycaster()

/**
 * Hasta dónde por encima de la puntada se busca la piel cuando está abultada (P-013, pedidos 1 y 8): lo más que sube
 * (`ABULTAMIENTO_MAXIMO_MM`) y los 3 mm de siempre. Cerrada sobre una placa, la piel queda unos milímetros por encima de
 * donde se picó, y el rayo de siempre, que sale a 3 mm, nacía dentro de ella: el hilo quedaba enterrado bajo el bulto.
 */
const ALTO_DE_LA_PIEL_ABULTADA_MM = ABULTAMIENTO_MAXIMO_MM + 3

/**
 * El primer punto de la superficie bajo `desde` siguiendo `haciaAbajo`: primero desde arriba, si la piel está abultada ahí
 * (`abultada`, la caja de lo que subió), y si no hay nada más alto que los 3 mm de siempre, el rayo de siempre.
 */
function superficieDebajo(
  desde: THREE.Vector3,
  n: THREE.Vector3,
  superficies: THREE.Object3D[],
  unidadesPorMm: number,
  abultada: THREE.Box3 | null,
): THREE.Intersection | undefined {
  if (abultada?.containsPoint(desde)) {
    rayoAuxiliar.set(desde.clone().addScaledVector(n, ALTO_DE_LA_PIEL_ABULTADA_MM * unidadesPorMm), n.clone().negate())
    rayoAuxiliar.far = (ALTO_DE_LA_PIEL_ABULTADA_MM - 3) * unidadesPorMm
    const alto = rayoAuxiliar.intersectObjects(superficies, false)[0]
    if (alto) return alto
  }
  rayoAuxiliar.set(desde.clone().addScaledVector(n, 3 * unidadesPorMm), n.clone().negate())
  rayoAuxiliar.far = 6 * unidadesPorMm
  return rayoAuxiliar.intersectObjects(superficies, false)[0]
}

/**
 * Los puntos de un tramo de hilo entre dos puntadas, pegados a la superficie.
 *
 * Se baja un rayo desde cada muestra, contra la normal, y el hilo se apoya donde
 * toca. Donde no toca nada —el tramo que cruza la herida abierta, que es justo lo
 * que une los bordes— el hilo sigue recto entre sus dos extremos: un hilo tendido
 * sobre el hueco, que es como queda una sutura antes de apretar.
 */
export function tramoApoyado(
  desde: PuntoDeSutura,
  hasta: PuntoDeSutura,
  superficies: THREE.Object3D[],
  unidadesPorMm: number,
  levantar: number,
  abultada: THREE.Box3 | null = null,
): THREE.Vector3[] {
  const a = new THREE.Vector3(...desde.punto)
  const b = new THREE.Vector3(...hasta.punto)
  const na = new THREE.Vector3(...desde.normal)
  const nb = new THREE.Vector3(...hasta.normal)
  const largoMm = a.distanceTo(b) / unidadesPorMm
  // Una muestra cada milímetro y medio, entre 2 y 40.
  const muestras = Math.max(2, Math.min(40, Math.ceil(largoMm / 1.5)))
  const salida: THREE.Vector3[] = []
  for (let i = 1; i < muestras; i += 1) {
    const t = i / muestras
    const base = a.clone().lerp(b, t)
    const n = na.clone().lerp(nb, t).normalize()
    if (!(n.lengthSq() > 0)) {
      salida.push(base)
      continue
    }
    const golpe = superficieDebajo(base, n, superficies, unidadesPorMm, abultada)
    if (golpe) {
      const normalDelGolpe = golpe.face
        ? golpe.face.normal.clone().transformDirection(golpe.object.matrixWorld)
        : n.clone()
      if (normalDelGolpe.dot(n) < 0) normalDelGolpe.negate()
      salida.push(golpe.point.clone().addScaledVector(normalDelGolpe, levantar))
    } else {
      // Sin superficie debajo: el hilo sigue tendido entre los dos puntos.
      salida.push(base.addScaledVector(n, levantar))
    }
  }
  return salida
}

/** Cómo se ve un hilo: su radio, cuánto se separa de la piel, y sus materiales. */
interface AspectoDelHilo {
  radio: number
  levantar: number
  material: THREE.MeshStandardMaterial
  nudo: THREE.SphereGeometry
  materialDelNudo: THREE.MeshStandardMaterial
  corchete: boolean
  /** El punto del cierre de un clic (D-434); sin él, una línea cosida a mano, que se dibuja como siempre. */
  punto: TipoDePunto | null
  /** Donde la hebra entra en la piel: una cuenta apenas más gruesa que el hilo, del color del hilo. */
  entrada: THREE.SphereGeometry
}

/**
 * Lo que distingue a un hilo de otro al dibujarlo: dos con la misma clave se ven iguales. El punto entra solo si lo hay, para
 * que lo cosido a mano y lo guardado antes de D-434 conserven la clave que tenían.
 */
export function claveDelHilo(hilo: HiloDeSutura): string {
  return `${hilo.nombre}|${hilo.tipo ?? 'hilo'}|${hilo.color}|${hilo.grosorMm}${hilo.punto ? `|${hilo.punto}` : ''}`
}

/** Lo que la hebra de un punto simple se hunde en la piel a cada lado, en mm: es la mordida que se ve entrar. */
const MORDIDA_VISIBLE_MM = 1.2

/** Cuánto se hunden en la piel las patas de un corchete, en mm. */
const PATA_DEL_CORCHETE_MM = 1.6

/**
 * Rehace los tubos y los nudos de la sutura con los puntos que tiene.
 *
 * `levantar` separa el hilo de la piel lo justo para que no se hunda en ella: el
 * radio del hilo y un poco más.
 *
 * Cada línea va con **su** hilo (P-013, pedido 16): el de su primera puntada, o el de la sutura en lo guardado antes. Antes
 * todas iban con el de la sutura, que era el último elegido, y la fascia cosida con Vicryl se volvía negra al cerrar la piel
 * con nailon. Una línea de corchetes no es un hilo tendido: cada par de puntos es una grapa de acero que une los dos labios.
 *
 * `abultada` es la caja de la piel que subió sobre una placa o un trozo (P-013): dentro de ella, las puntadas y el hilo se
 * apoyan en la piel de ahora y no donde se picó, que quedó debajo.
 *
 * `pieles` son las mallas de la piel (D-434). Una línea de un plano hondo —la fascia— no se apoya en ellas: se apoya en lo
 * suyo y la piel cerrada la tapa. Antes se apoyaba en todo lo visible, y al cerrar la piel encima el rayo que baja desde
 * 3 mm (33 sobre una placa) tocaba primero la cara de fuera de la piel: el Vicryl de la fascia subía y se veía violeta por
 * encima de la piel cerrada. «Se trasluce la sutura profunda», dijo el traumatólogo; no era transparencia, era el hilo
 * puesto encima. Con la herida abierta no cambia nada: el rayo pasa por el hueco y llega a la fascia, como antes.
 */
export function reconstruirHilo(
  sutura: SuturaEnEscena,
  superficies: THREE.Object3D[],
  unidadesPorMm: number,
  abultada: THREE.Box3 | null = null,
  pieles: ReadonlySet<THREE.Object3D> = new Set(),
) {
  for (const objeto of sutura.hechos) {
    sutura.grupo.remove(objeto)
    const malla = objeto as THREE.Mesh
    // Los nudos comparten geometría y material entre sí: se sueltan con `recursos`.
    if (malla.userData.propia) malla.geometry.dispose()
  }
  sutura.hechos = []
  // Lo de la pasada anterior: material y nudo se rehacen cada vez y no se acumulan.
  for (const r of (sutura.grupo.userData.recursos ?? []) as { dispose: () => void }[]) r.dispose()

  const recursos: { dispose: () => void }[] = []
  const aspectos = new Map<string, AspectoDelHilo>()
  const aspectoDe = (hilo: HiloDeSutura): AspectoDelHilo => {
    const clave = claveDelHilo(hilo)
    const hecho = aspectos.get(clave)
    if (hecho) return hecho
    const corchete = hilo.tipo === 'corchete'
    const radio = Math.max(0.2, hilo.grosorMm / 2) * unidadesPorMm
    const material = new THREE.MeshStandardMaterial(
      corchete ? { color: hilo.color, roughness: 0.3, metalness: 0.85 } : { color: hilo.color, roughness: 0.55, metalness: 0.05 },
    )
    const nudo = new THREE.SphereGeometry(radio * 2, 10, 8)
    const entrada = new THREE.SphereGeometry(radio * 1.25, 8, 6)
    const materialDelNudo = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hilo.color).multiplyScalar(0.7),
      roughness: 0.6,
    })
    recursos.push(material, nudo, entrada, materialDelNudo)
    const aspecto = { radio, levantar: radio * 1.4, material, nudo, materialDelNudo, corchete, punto: corchete ? null : (hilo.punto ?? null), entrada }
    aspectos.set(clave, aspecto)
    return aspecto
  }
  // Contra qué se apoya cada línea: la de un plano hondo, contra todo menos la piel y sin la caja del bulto, que es de la
  // piel; la de la piel, contra todo, como siempre.
  const sinPiel = pieles.size > 0 ? superficies.filter((m) => !pieles.has(m)) : superficies
  const apoyoDe = (p: PuntoDeSutura | undefined) =>
    (p?.plano ?? 'piel') !== 'piel' ? { superficies: sinPiel, abultada: null } : { superficies, abultada }
  // Dónde va cada puntada: donde se picó o, con la piel abultada encima, sobre ella.
  const sobreLaPiel = (p: PuntoDeSutura, levantar: number): THREE.Vector3 => {
    const punto = new THREE.Vector3(...p.punto)
    const n = new THREE.Vector3(...p.normal)
    const apoyo = apoyoDe(p)
    if (apoyo.abultada?.containsPoint(punto) && n.lengthSq() > 0) {
      const golpe = superficieDebajo(punto, n.normalize(), apoyo.superficies, unidadesPorMm, apoyo.abultada)
      if (golpe && golpe.point.clone().sub(punto).dot(n) > 0) return golpe.point.clone().addScaledVector(n, levantar)
    }
    return punto.addScaledVector(n, levantar)
  }
  const poner = (m: THREE.Mesh, propia: boolean) => {
    m.userData.propia = propia
    m.raycast = () => {}
    sutura.grupo.add(m)
    sutura.hechos.push(m)
  }

  /** Una grapa entre dos puntos, uno en cada labio: la corona sobre la piel y una pata hundida en cada lado. */
  const ponerCorchete = (a: PuntoDeSutura, b: PuntoDeSutura, aspecto: AspectoDelHilo) => {
    const na = new THREE.Vector3(...a.normal).normalize()
    const nb = new THREE.Vector3(...b.normal).normalize()
    const arribaA = sobreLaPiel(a, aspecto.levantar)
    const arribaB = sobreLaPiel(b, aspecto.levantar)
    const pata = PATA_DEL_CORCHETE_MM * unidadesPorMm
    const camino = new THREE.CurvePath<THREE.Vector3>()
    camino.add(new THREE.LineCurve3(arribaA.clone().addScaledVector(na, -pata), arribaA))
    camino.add(new THREE.LineCurve3(arribaA, arribaB))
    camino.add(new THREE.LineCurve3(arribaB, arribaB.clone().addScaledVector(nb, -pata)))
    poner(new THREE.Mesh(new THREE.TubeGeometry(camino, 24, aspecto.radio, 6, false), aspecto.material), true)
  }

  /**
   * Un nudo con sus dos cabos (D-434), en `donde`: los cabos salen hacia `haciaFuera` abiertos en V y caen sobre la piel. Antes
   * cada puntada llevaba una bola el doble de gruesa que el hilo, y la sutura de un clic —la de nailon negro sobre la cinta roja
   * de la incisión— se veía como un zigzag de cuentas: «medio julero», dijo el traumatólogo.
   *
   * Desde P-017 E15 el largo de los cabos es el de su estado (`clave` es la puntada que tiene el nudo): largos, de 25 mm y
   * combados, hasta que una tijera los corta al largo de su hilo. Lo guardado antes de E15 no trae estado y sale cortado, como
   * se dibujaba entonces (con 4 mm fijos; ahora, lo de su hilo).
   */
  const ponerNudo = (
    donde: THREE.Vector3,
    normal: THREE.Vector3,
    haciaFuera: THREE.Vector3,
    aspecto: AspectoDelHilo,
    clave: number,
    hilo: HiloDeSutura,
    conNudo = true,
  ) => {
    if (conNudo) {
      const nudo = new THREE.Mesh(aspecto.nudo, aspecto.materialDelNudo)
      nudo.position.copy(donde)
      nudo.scale.setScalar(0.8)
      poner(nudo, false)
    }
    const fuera = haciaFuera.clone().addScaledVector(normal, -haciaFuera.dot(normal))
    if (fuera.lengthSq() < 1e-12) return
    fuera.normalize()
    const deLado = new THREE.Vector3().crossVectors(normal, fuera).normalize()
    const estado = sutura.puntos[clave]?.cabos ?? 'cortado'
    const largo = (estado === 'cortado' ? largoAlCortarMm(hilo) : LARGO_DEL_CABO_SIN_CORTAR_MM) * unidadesPorMm
    // Los largos se abren menos y se comban: son hebra floja que cae sobre la piel, no dos pelos tiesos.
    const abre = estado === 'cortado' ? 0.45 : 0.22
    let primero: THREE.Vector3 | null = null
    for (const signo of [1, -1]) {
      const fin = donde
        .clone()
        .addScaledVector(fuera, largo * 0.85)
        .addScaledVector(deLado, signo * largo * abre)
        .addScaledVector(normal, -aspecto.levantar * 0.5)
      const curva =
        estado === 'cortado'
          ? new THREE.LineCurve3(donde.clone(), fin)
          : new THREE.QuadraticBezierCurve3(donde.clone(), donde.clone().lerp(fin, 0.5).addScaledVector(normal, 2.5 * unidadesPorMm), fin)
      const cabo = new THREE.Mesh(new THREE.TubeGeometry(curva, estado === 'cortado' ? 4 : 14, aspecto.radio * 0.85, 5, false), aspecto.material)
      // Con nombre: es un tubo como el del hilo, y quien cuenta las líneas (la sonda, las pruebas) lo deja aparte.
      cabo.name = 'cabo'
      poner(cabo, true)
      primero ??= fin
    }
    if (primero) nudos.set(clave, { donde: donde.clone(), fin: primero })
  }

  /**
   * Un punto simple (D-434) entre dos puntos, uno en cada labio: la hebra entra en la piel de un lado, cruza la herida en un
   * arco bajo y entra del otro, y el nudo queda a un lado de la incisión —no encima, que es donde se infecta— con sus cabos.
   */
  const ponerPuntoSimple = (a: PuntoDeSutura, b: PuntoDeSutura, aspecto: AspectoDelHilo, clave: number, hilo: HiloDeSutura) => {
    const na = new THREE.Vector3(...a.normal).normalize()
    const nb = new THREE.Vector3(...b.normal).normalize()
    const n = na.clone().add(nb)
    if (n.lengthSq() < 1e-12) n.copy(na)
    n.normalize()
    const arribaA = sobreLaPiel(a, aspecto.levantar)
    const arribaB = sobreLaPiel(b, aspecto.levantar)
    const ancho = arribaA.distanceTo(arribaB)
    const medio = arribaA.clone().lerp(arribaB, 0.5).addScaledVector(n, Math.max(0.4 * unidadesPorMm, 0.12 * ancho))
    const mordida = MORDIDA_VISIBLE_MM * unidadesPorMm
    const camino = new THREE.CurvePath<THREE.Vector3>()
    camino.add(new THREE.LineCurve3(arribaA.clone().addScaledVector(na, -mordida), arribaA))
    camino.add(new THREE.QuadraticBezierCurve3(arribaA, medio, arribaB))
    camino.add(new THREE.LineCurve3(arribaB, arribaB.clone().addScaledVector(nb, -mordida)))
    poner(new THREE.Mesh(new THREE.TubeGeometry(camino, 20, aspecto.radio, 6, false), aspecto.material), true)
    // El nudo, del lado de `a`, a un quinto del ancho: fuera de la línea de la incisión.
    const donde = arribaA.clone().lerp(arribaB, 0.2).addScaledVector(n, aspecto.radio)
    ponerNudo(donde, n, arribaA.clone().sub(arribaB), aspecto, clave, hilo)
  }

  // Los nudos de esta pasada: se rehacen con el hilo (`SuturaEnEscena.nudos`).
  const nudos = new Map<number, { donde: THREE.Vector3; fin: THREE.Vector3 }>()
  sutura.nudos = nudos
  // Una línea es una racha de puntos sin `nuevaLinea` entre ellos. `inicio` es el índice en la sutura de su primera puntada: es
  // lo que da la clave de cada nudo (`nudosDeLaSutura`, que cuenta los mismos).
  let linea: PuntoDeSutura[] = []
  let inicio = 0
  const cerrarLinea = () => {
    const hiloDeLaLinea = linea[0]?.hilo ?? sutura.hilo
    const aspecto = linea.length > 0 ? aspectoDe(hiloDeLaLinea) : null
    const ultimo = inicio + linea.length - 1
    if (aspecto?.corchete) {
      for (let i = 0; i + 1 < linea.length; i += 2) ponerCorchete(linea[i], linea[i + 1], aspecto)
    } else if (aspecto?.punto === 'simple') {
      for (let i = 0; i + 1 < linea.length; i += 2) ponerPuntoSimple(linea[i], linea[i + 1], aspecto, inicio + i, hiloDeLaLinea)
    } else if (aspecto?.punto === 'intradermico') {
      // Por dentro de la dermis: por fuera solo asoman los dos extremos de la hebra, sin nudo a la vista (D-434). El cierre
      // lo cuentan las puntadas, como el de un corrido; lo que no se dibuja es el hilo que va por dentro.
      if (linea.length >= 2) {
        for (const [extremo, vecino, clave] of [
          [linea[0], linea[1], inicio],
          [linea[linea.length - 1], linea[linea.length - 2], ultimo],
        ] as const) {
          const donde = sobreLaPiel(extremo, aspecto.levantar)
          const bola = new THREE.Mesh(aspecto.entrada, aspecto.material)
          bola.position.copy(donde)
          poner(bola, false)
          ponerNudo(donde, new THREE.Vector3(...extremo.normal).normalize(), donde.clone().sub(sobreLaPiel(vecino, aspecto.levantar)), aspecto, clave, hiloDeLaLinea, false)
        }
      }
    } else if (aspecto && linea.length >= 2) {
      const curva: THREE.Vector3[] = []
      const apoyo = apoyoDe(linea[0])
      linea.forEach((p, i) => {
        curva.push(sobreLaPiel(p, aspecto.levantar))
        if (i + 1 < linea.length) {
          curva.push(...tramoApoyado(p, linea[i + 1], apoyo.superficies, unidadesPorMm, aspecto.levantar, apoyo.abultada))
        }
      })
      const geometria = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(curva, false, 'centripetal'),
        Math.max(8, curva.length * 2),
        aspecto.radio,
        6,
        false,
      )
      poner(new THREE.Mesh(geometria, aspecto.material), true)
    }
    if (aspecto && !aspecto.corchete && aspecto.punto === 'corrido' && linea.length >= 2) {
      // El corrido del cierre de un clic (D-434): la hebra entra en la piel en cada pasada —una cuenta apenas más gruesa que
      // ella— y se anuda solo en los dos extremos, con sus cabos hacia fuera de la herida.
      for (const p of linea) {
        const bola = new THREE.Mesh(aspecto.entrada, aspecto.material)
        bola.position.copy(sobreLaPiel(p, aspecto.levantar))
        poner(bola, false)
      }
      for (const [extremo, vecino, clave] of [
        [linea[0], linea[1], inicio],
        [linea[linea.length - 1], linea[linea.length - 2], ultimo],
      ] as const) {
        const donde = sobreLaPiel(extremo, aspecto.levantar)
        ponerNudo(donde, new THREE.Vector3(...extremo.normal).normalize(), donde.clone().sub(sobreLaPiel(vecino, aspecto.levantar)), aspecto, clave, hiloDeLaLinea)
      }
    } else if (aspecto && !aspecto.corchete && aspecto.punto === null) {
      // Lo cosido a mano: una bola por puntada, que es donde quien cose picó y lo que mira para la siguiente.
      for (const p of linea) {
        const bola = new THREE.Mesh(aspecto.nudo, aspecto.materialDelNudo)
        bola.position.copy(sobreLaPiel(p, aspecto.levantar))
        poner(bola, false)
      }
      // Y desde P-017 E15, anudada en sus dos puntas como una corrida, con sus cabos: hasta entonces la línea cosida a mano no
      // tenía nudos, y no había nada que cortar.
      if (linea.length >= 2) {
        for (const [extremo, vecino, clave] of [
          [linea[0], linea[1], inicio],
          [linea[linea.length - 1], linea[linea.length - 2], ultimo],
        ] as const) {
          const donde = sobreLaPiel(extremo, aspecto.levantar)
          ponerNudo(donde, new THREE.Vector3(...extremo.normal).normalize(), donde.clone().sub(sobreLaPiel(vecino, aspecto.levantar)), aspecto, clave, hiloDeLaLinea, false)
        }
      }
    }
    linea = []
  }
  sutura.puntos.forEach((p, i) => {
    // Un hilo distinto del de la línea en curso abre otra: una sutura continua no cambia de hilo a mitad. Se comparan por
    // lo que son y no por identidad: lo que vuelve de la sesión guardada trae un objeto por puntada.
    const deLaLinea = claveDelHilo(linea[0]?.hilo ?? sutura.hilo)
    if (p.nuevaLinea || (linea.length > 0 && claveDelHilo(p.hilo ?? sutura.hilo) !== deLaLinea)) {
      cerrarLinea()
      inicio = i
    }
    linea.push(p)
  })
  cerrarLinea()
  // Los materiales y la geometría del nudo se sueltan con el grupo al quitar la sutura.
  sutura.grupo.userData.recursos = recursos
}

/** Suelta todo lo que la sutura tiene en la tarjeta gráfica y la quita de la escena. */
export function soltarSutura(sutura: SuturaEnEscena) {
  for (const objeto of sutura.hechos) {
    const malla = objeto as THREE.Mesh
    if (malla.userData.propia) malla.geometry.dispose()
  }
  const recursos = (sutura.grupo.userData.recursos ?? []) as { dispose: () => void }[]
  for (const r of recursos) r.dispose()
  sutura.grupo.removeFromParent()
  sutura.hechos = []
  sutura.puntos = []
}
