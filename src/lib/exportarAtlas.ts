import type { CatalogoDelAtlas, PiezaDelAtlas } from '@/atlas/formato'
import { ASPECTO_POR_OMISION, aspectoDelSistema } from '@/atlas/aspectoDelSistema'
import { rolDeLaPieza, rolDeSistema } from '@/atlas/clasificacion'
import { esSistemaDeFascia } from '@/atlas/fascias'
import { nombreEnEspanol, sinTildes, tieneTraduccion } from '@/atlas/nombres'
import {
  COLOR_DE_LA_CORNEA,
  COLOR_DE_LOS_OJOS,
  aspectoPropioDe,
  pigmentoDeLaPiel,
  pigmentoDeLosLabios,
  pigmentoDelOjo,
} from '@/atlas/pigmentacion'
import { nombreDeNodo, type MaterialDelObjeto, type ObjetoParaGlb } from '@/lib/glb'
import { partirMalla } from '@/lib/osteotomia'
import { propuestaDelNodo, type RolDePieza } from '@/lib/piezasDelCaso'
import {
  describirCorte,
  ejeDelHueso,
  planoDelCorte,
  type CorteDeHueso,
  type EjeDelHueso,
  type TrozoDelHueso,
  type Vector3,
} from '@/lib/planoDeCorte'
import { enUnMarcoCorrido, IDENTIDAD, type TransformacionRigida } from '@/lib/transformacionRigida'

/**
 * De una preparación del atlas a un modelo que la consola pueda abrir.
 *
 * El atlas y el simulador son dos motores distintos. El atlas dibuja el cuerpo
 * fusionando todas las piezas de un sistema en una sola malla y decidiendo qué
 * se ve con una textura; la consola carga un archivo con objetos con nombre,
 * mueve uno de ellos y mide milímetros. Enseñarle el atlas a la consola sería
 * reescribir el simulador entero.
 *
 * Así que el puente va al revés: la preparación se **exporta** a un archivo del
 * mismo formato que sale de Blender, y la consola no se entera de que existe un
 * atlas. Para ella es un modelo más.
 *
 * Aquí vive la parte que se puede probar sin archivos ni base de datos: partir
 * el hueso, agrupar, reindexar, recortar la piel, nombrar y centrar. Leer los
 * paquetes y escribir el documento vive en `exportarPreparacion.ts`, que entra
 * por `prepararExportacion` y por nada más.
 */

/** Cuántos bytes ocupa el modelo antes de que nadie lo quiera abrir. */
export const TECHO_BYTES = 20 * 1024 * 1024

/**
 * Una pieza ya leída del paquete, con su geometría suelta.
 *
 * Los índices llegan **locales a la pieza**, empezando en cero: así viajan en
 * el paquete del atlas, y así hay que reindexarlos al fusionar.
 */
export interface PiezaLeida {
  id: string
  /** El nombre original del atlas, en inglés. Se traduce al nombrar, no aquí. */
  nombre: string
  sistema: string
  /** Identificador en la Foundational Model of Anatomy, si se conoce. */
  fma?: string
  posiciones: Float32Array
  normales: Int16Array
  indices: Uint32Array
  /**
   * Lo más estrecho del canal medular, en mm, si el hueso es de los que lo tienen (D-336, del catálogo). Va al archivo
   * en los `extras` del nodo, y de ahí al fresado del simulador; los dos trozos de un hueso partido lo heredan.
   */
  istmoMm?: number
  /** Si el hueso es de los que tienen canal (D-336), aunque el trozo no lo traiga: el de la meseta tibial no lo trae. */
  conCanal?: boolean
  /**
   * Solo en los dos trozos de un hueso partido (ver `partirLaPieza`): de qué
   * lado del corte es y si es el fragmento que se mueve. Los dos trozos
   * conservan el `id` de la pieza entera, y es a propósito: así los dos siguen
   * siendo la protagonista que se marcó y `agruparParaGlb` los deja sueltos sin
   * saber nada de cortes.
   */
  trozo?: { lado: TrozoDelHueso; fragmento: boolean }
  /**
   * Solo en un trozo que salió de reproducir la preparación guardada (ver
   * `reproducirPreparacion`): `_1`, `_2`, `_2_1`… Se pega al nombre **ya
   * traducido**, igual que el taller lo escribe en el árbol: «Tibia derecha_2».
   * Pegado al original en inglés no habría traducción que encontrar.
   */
  sufijo?: string
}

export interface OpcionesDeExportacion {
  /**
   * Piezas que salen como objeto propio en vez de fundirse con su sistema.
   *
   * Son las protagonistas del caso: la tibia que se va a romper, el fragmento
   * que hay que reducir. El resto se funde por sistema a propósito: exportar
   * ciento treinta y nueve objetos sueltos obligaría al médico a escribir
   * ciento treinta y nueve filas de piezas en el caso para poder ver la pierna,
   * porque la consola apaga todo lo que el caso no declara.
   */
  protagonistas?: string[]
  /**
   * Cada pieza sale como **un objeto propio**, con su `atlasId` en los `extras` (P-003 E9).
   *
   * Fundir por sistema tenía un motivo —ciento treinta objetos sueltos obligaban a escribir ciento treinta filas en
   * «Piezas»— y D-176 lo quitó: la consola ya juega con el papel que trae cada objeto. Separadas, cada una se puede
   * pinchar («Info») y cortar o retraer una por una. Los triángulos son los mismos; lo que crece es el número de objetos.
   */
  separarEstructuras?: boolean
  /**
   * Con `separarEstructuras`, a partir de cuántas piezas se funden **solo los vasos** (arterias, venas y linfáticos,
   * por sistema): una preparación de cuerpo entero son más de dos mil objetos, demasiados para dibujar uno a uno, y los
   * vasos son lo más numeroso y lo que menos se pincha. Músculos, huesos y nervios siguen sueltos.
   */
  maximoDePiezasSueltas?: number
  /** Color por sistema, del catálogo. */
  colores?: Record<string, string>
  /**
   * Nombre en español de cada sistema, del catálogo («Esqueleto», «Tejido
   * conectivo»). Sin él, el objeto fundido se queda con el identificador en
   * inglés, que es justo lo que ningún filtro de la consola entendía.
   */
  nombresDeSistema?: Record<string, string>
  /**
   * El hueso que sale partido en dos, si se pidió (ver `partirLaPieza`).
   *
   * Uno solo, y no una lista: un caso tiene un único fragmento que se mueve
   * (`src/lib/piezasDelCaso.ts`), y dos huesos partidos dejarían un trozo suelto
   * que nadie puede reducir, con el aspecto exacto de uno que sí.
   */
  corte?: CorteDeHueso | null
  /**
   * El hueso partido **tal como estaba guardado en la preparación** (una
   * fractura del asistente, dos trozos), ya hecho: las piezas con sus dos
   * trozos y los datos del corte. Es la vía nueva, la que no pregunta nada
   * antes de exportar; `corte` sigue valiendo para los guiones que parten el
   * hueso por la exportación y los pasan a mano.
   */
  partido?: HuesoPartidoDeAntes | null
}

/**
 * Lo que `reproducirPreparacion` entrega cuando la preparación trae un hueso
 * con exactamente un corte: lo mismo que `partirLaPieza`, más cuál de los dos
 * trozos es el que se mueve (el distal, que es el que se tracciona en
 * quirófano).
 */
export interface HuesoPartidoDeAntes {
  piezas: PiezaLeida[]
  corte: Pick<CorteExportado, 'etiqueta' | 'descripcion' | 'avisos'> & {
    punto: Vector3
    /** Dónde vuelve el fragmento y con qué ejes se lee (D-304). Sin ella, el archivo sale como antes. */
    referencia?: ReferenciaDeLaReduccion | null
  }
  fragmento: TrozoDelHueso
}

/**
 * Lo que el fragmento lleva para que la consola sepa a dónde vuelve y lo lea como en clínica (P-012 E1, D-304).
 *
 * Hasta aquí el archivo no decía dónde va el trozo reducido. La consola leía la pose del archivo como la reducida, y un
 * fragmento que el taller dejó angulado 11° se veía angulado y se medía en 0 mm y 0°: un paso de reducción se aprobaba
 * sin mover nada. El taller sí lo sabe —es él quien movió el trozo, con la receta AO o a mano—, así que lo escribe.
 *
 * Todo en las coordenadas del **cuerpo** del atlas, como las piezas que salen de `reproducirPreparacion`;
 * `prepararExportacion` lo pasa a las del archivo cuando ya sabe cuánto centró.
 */
export interface ReferenciaDeLaReduccion {
  /**
   * Lo que lleva el fragmento de donde queda en el archivo a donde va reducido, con el formato de `posicionReducida`
   * del caso: primero el giro y después la traslación. Reducido es **como lo lleva el otro trozo**: si el taller movió
   * también el proximal, el distal vuelve junto a él y no al sitio del atlas, que es lo que se ve en la consola.
   */
  posicionReducida: TransformacionRigida
  /** Los ejes del hueso reducido —de proximal a distal, delante y fuera—, girados como el otro trozo. */
  ejes: { largo: Vector3; delante: Vector3; fuera: Vector3 }
  lado: 'derecho' | 'izquierdo'
  /** La normal del trazo como queda el fragmento en el archivo, hacia distal. `null` en un corte de varios planos. */
  normalDelTrazo: Vector3 | null
}

/** El lado de un hueso por la mitad del atlas en que cae: la derecha está en x negativa (ver `ejeDelHueso`). */
export const ladoDelHueso = (eje: Pick<EjeDelHueso, 'centro'>): 'derecho' | 'izquierdo' =>
  eje.centro[0] < 0 ? 'derecho' : 'izquierdo'

/** Lo que se exportó del corte, con los nombres de nodo que salieron. */
export interface CorteExportado {
  /** El hueso entero, en español: «Tibia derecha». */
  etiqueta: string
  /** El corte dicho con palabras (`describirCorte`). */
  descripcion: string
  /** Nodo del trozo proximal y del distal. */
  proximal: string
  distal: string
  /** El nodo que se mueve en la reducción: uno de los dos de arriba. */
  fragmento: string
  /**
   * Dónde quedó el origen del nodo del fragmento, en metros y en las
   * coordenadas del archivo (ya centrado): el punto del eje del hueso por el
   * que pasa el corte. Es el `translation` de ese nodo y aquello sobre lo que
   * gira en la consola (ver `pivoteEnElFoco`).
   */
  pivote: [number, number, number]
  /** Lo que no salió limpio: contornos que no cerraron y no se taparon. */
  avisos: string[]
}

/**
 * Lo que la acción devuelve de cada objeto del archivo.
 *
 * El taller del atlas lo lee con esta forma exacta para enseñar qué va a
 * encontrar el médico en el caso; cambiarla rompe a ese lector sin que el
 * compilador lo vea, porque el campo le llega como opcional.
 */
export interface PiezaExportada {
  nodo: string
  etiqueta: string
  rol: RolDePieza
}

/** «#aabbcc» a los cuatro decimales que quiere glTF. */
export function colorDeGltf(hex: string | undefined): [number, number, number, number] {
  const limpio = (hex ?? '').replace('#', '')
  if (limpio.length !== 6) return [0.8, 0.8, 0.8, 1]
  const n = Number.parseInt(limpio, 16)
  if (!Number.isFinite(n)) return [0.8, 0.8, 0.8, 1]
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1]
}

/** Por encima de estas piezas, con `separarEstructuras`, los vasos se funden por sistema (ver `OpcionesDeExportacion`). */
export const MAXIMO_DE_PIEZAS_SUELTAS = 400
const SISTEMAS_DE_VASOS: ReadonlySet<string> = new Set(['arterial', 'venous', 'lymphatic'])

/**
 * El color y el material con que sale un sistema, de `aspectoDelSistema`.
 *
 * Un sistema con el aspecto de siempre sale **sin** `material` y con opacidad 1, de modo que el archivo no
 * cambia ni un byte: solo las fascias, que declaran otra cosa, llevan rugosidad propia, translucidez y las
 * extensiones de brillo.
 */
export function aspectoParaGlb(
  hex: string | undefined,
  sistema: string,
): { color: [number, number, number, number]; material?: MaterialDelObjeto } {
  const color = colorDeGltf(hex)
  const a = aspectoDelSistema(sistema)
  const igual =
    a.rugosidad === ASPECTO_POR_OMISION.rugosidad &&
    a.metalico === ASPECTO_POR_OMISION.metalico &&
    a.brilloSedoso === 0 &&
    a.barniz === 0
  if (a.opacidadDelModelo < 1) color[3] = a.opacidadDelModelo
  if (igual) return { color }
  return { color, material: { rugosidad: a.rugosidad, metalico: a.metalico, brilloSedoso: a.brilloSedoso, barniz: a.barniz } }
}

/**
 * Agrupa las piezas leídas en los objetos que tendrá el archivo.
 *
 * Cada protagonista es su propio objeto. Las demás se funden por sistema, con
 * los índices corridos para que sigan apuntando a su vértice: al pegar la
 * segunda pieza detrás de la primera, sus índices tienen que sumar cuantos
 * vértices llevaba la anterior. Equivocarse aquí no da error, da una malla con
 * triángulos cosidos al azar.
 *
 * Es el primer paso de `prepararExportacion`, no el archivo terminado. El
 * `nombre` que sale de aquí es el de ORIGEN —el original del atlas para una
 * protagonista, el identificador para un sistema— y la geometría sigue en las
 * coordenadas del cuerpo entero. Escribir un archivo directamente con esto
 * devolvería los nombres en inglés, la pierna a medio metro del centro y la
 * piel del cuerpo entero, que son los defectos que `prepararExportacion` existe
 * para quitar.
 *
 * Lo que sí sale ya de aquí son los `extras` de cada objeto, porque solo aquí se
 * sabe si un objeto es una protagonista o un sistema fundido:
 *
 *  - `rol`: el papel en la consola, de `rolDeSistema`. Vale igual para las
 *    protagonistas, que casi siempre son hueso porque casi siempre son del
 *    esqueleto; una protagonista muscular se queda en músculo, porque eso es.
 *    La excepción es el trozo de un hueso partido que se marcó como el que se
 *    mueve, que sale como `fragmento`. Una pieza suelta puede corregir el de su
 *    sistema por su nombre (`rolDeLaPieza`, D-468): la cintilla iliotibial sale
 *    `fascia`. Fundida con su sistema no puede, porque viaja en su malla.
 *  - `etiqueta`: el nombre en español CON tildes, el que se enseña.
 *  - `sistema`: el identificador del sistema, que es la clave de
 *    `ROL_DE_SISTEMA` y permite rehacer el rol si la tabla cambia.
 *  - `atlasId`, con `separarEstructuras` en todas y si no solo en las protagonistas: el `id` de la pieza en el
 *    atlas, para que «Info» encuentre su ficha (P-003 E9).
 *  - `nombreOriginal` y `fma`, solo en las protagonistas: la licencia del atlas
 *    obliga a poder rastrear lo traducido, y un sistema fundido no tiene un
 *    único original que citar.
 *  - `trozo`, solo en los dos trozos de un hueso partido: `proximal` o
 *    `distal`. Es lo que `prepararExportacion` busca para saber qué nodo salió
 *    de cada lado, sin tener que adivinarlo por el nombre.
 *  - `piezasDelAtlas`, solo en lo fundido: los `id` de las piezas que lleva
 *    dentro (P-018 U5). Sin ellos el taller no podía volver a abrir un modelo
 *    exportado: buscaba `part_id`, que este archivo no escribe, y de un sistema
 *    fundido no quedaba ningún id que buscar. `piezasDelGlb` lee los tres.
 */
export function agruparParaGlb(
  piezas: PiezaLeida[],
  opciones: OpcionesDeExportacion = {},
): ObjetoParaGlb[] {
  const protagonistas = new Set(opciones.protagonistas ?? [])
  const colores = opciones.colores ?? {}
  const nombresDeSistema = opciones.nombresDeSistema ?? {}
  // Con las estructuras separadas, todo es «protagonista» salvo los vasos de un cuerpo demasiado grande.
  const separar = opciones.separarEstructuras === true
  const fundeVasos = separar && piezas.length > (opciones.maximoDePiezasSueltas ?? MAXIMO_DE_PIEZAS_SUELTAS)

  const sueltas: PiezaLeida[] = []
  const porSistema = new Map<string, PiezaLeida[]>()
  // Las piezas de aspecto propio (el ojo: esclera, iris, córnea) se funden aparte del resto de su sistema.
  const porAspecto = new Map<string, PiezaLeida[]>()

  for (const pieza of piezas) {
    if (protagonistas.has(pieza.id) || (separar && !(fundeVasos && SISTEMAS_DE_VASOS.has(pieza.sistema)))) {
      sueltas.push(pieza)
      continue
    }
    const propio = aspectoPropioDe(pieza.nombre)
    if (propio) {
      const delGrupo = porAspecto.get(propio.grupo)
      if (delGrupo) delGrupo.push(pieza)
      else porAspecto.set(propio.grupo, [pieza])
      continue
    }
    const grupo = porSistema.get(pieza.sistema)
    if (grupo) grupo.push(pieza)
    else porSistema.set(pieza.sistema, [pieza])
  }

  const salida: ObjetoParaGlb[] = []

  // Las protagonistas primero: son las que el médico va a tocar en el caso, y
  // conviene que salgan arriba en la lista.
  for (const pieza of sueltas) {
    // Un trozo de hueso partido lleva el nombre del hueso y de qué lado es, y el
    // fragmento que se mueve lleva ese rol en vez del de su sistema: es lo que el
    // taller de piezas del caso lee para marcarlo solo (`propuestaDelNodo`).
    const etiqueta = pieza.trozo
      ? `${nombreEnEspanol(pieza.nombre)}${pieza.sufijo ?? ''}, fragmento ${pieza.trozo.lado}`
      : `${nombreEnEspanol(pieza.nombre)}${pieza.sufijo ?? ''}`
    salida.push({
      nombre: pieza.nombre,
      posiciones: pieza.posiciones,
      normales: pieza.normales,
      indices: pieza.indices,
      ...aspectoParaGlb(colores[pieza.sistema], pieza.sistema),
      ...aspectoDelOjoSuelto(pieza),
      ...conColores(coloresDeLaPieza(pieza)),
      extras: {
        rol: pieza.trozo?.fragmento ? 'fragmento' : rolDeLaPieza(pieza),
        etiqueta,
        sistema: pieza.sistema,
        nombreOriginal: pieza.nombre,
        // El id de la pieza entera en el atlas: lo que «Info» usa para pedir su ficha al listado global (P-003 E9).
        // Los dos trozos de un hueso partido lo comparten, a propósito: los dos abren la ficha del hueso.
        ...(separar || protagonistas.has(pieza.id) ? { atlasId: pieza.id } : {}),
        ...(pieza.fma ? { fma: pieza.fma } : {}),
        ...(pieza.trozo ? { trozo: pieza.trozo.lado } : {}),
        // Lo del canal medular (D-336): el istmo, para el fresado, y que el hueso lo tiene, para pintar la tapa de un
        // corte en la metáfisis con su cortical fina aunque el trozo no traiga canal (D-337).
        ...(pieza.istmoMm ? { istmoMm: pieza.istmoMm } : {}),
        ...(pieza.conCanal ? { canalMedular: true } : {}),
        ...conAspecto(aspectoPropioDe(pieza.nombre)?.grupo),
      },
    })
  }

  for (const [sistema, grupo] of porSistema) {
    salida.push({
      nombre: sistema,
      ...fusionar(grupo),
      ...aspectoParaGlb(colores[sistema], sistema),
      extras: {
        rol: rolDeSistema(sistema),
        etiqueta: nombresDeSistema[sistema] || sistema,
        sistema,
        piezasDelAtlas: grupo.map((p) => p.id),
      },
    })
  }

  for (const [grupo, delGrupo] of porAspecto) {
    const sistema = delGrupo[0].sistema
    salida.push({
      nombre: grupo,
      ...fusionar(delGrupo),
      ...aspectoDelOjo(grupo),
      extras: {
        rol: rolDeSistema(sistema),
        etiqueta: aspectoPropioDe(delGrupo[0].nombre)?.etiqueta ?? grupo,
        sistema,
        aspecto: grupo,
        piezasDelAtlas: delGrupo.map((p) => p.id),
      },
    })
  }

  return salida
}

const conColores = (colores: Uint8Array | undefined) => (colores ? { colores } : {})
const conAspecto = (aspecto: string | undefined): Record<string, string> => (aspecto ? { aspecto } : {})

/**
 * El color por vértice de una pieza del atlas, o `undefined` si no lleva (D-227).
 *
 * Se mira el sistema además del nombre: una pieza de prueba que se llame «Skin» sin ser la piel del atlas no tiene
 * las coordenadas del cuerpo, y pintarla con ellas daría manchas donde no hay un codo.
 */
function coloresDeLaPieza(pieza: PiezaLeida): Uint8Array | undefined {
  if (pieza.sistema === 'integumentary') {
    if (pieza.nombre === 'Skin') return pigmentoDeLaPiel(pieza.posiciones, pieza.normales, pieza.indices)
    if (pieza.nombre === 'Lip') return pigmentoDeLosLabios(pieza.posiciones)
    return undefined
  }
  if (pieza.sistema === 'sensory') return pigmentoDelOjo(pieza.nombre, pieza.posiciones) ?? undefined
  return undefined
}

/** El color y el brillo de un grupo de piezas del ojo: blanco y con barniz (la esclera y el iris están mojados), o transparente. */
function aspectoDelOjo(grupo: string): Pick<ObjetoParaGlb, 'color' | 'material'> {
  if (grupo === 'cornea') {
    return { color: [...COLOR_DE_LA_CORNEA], material: { rugosidad: 0.03, metalico: 0, barniz: 1 } }
  }
  return { color: [...COLOR_DE_LOS_OJOS], material: { rugosidad: 0.22, metalico: 0, barniz: 1 } }
}

/** Lo mismo para una pieza del ojo que sale suelta (una protagonista, o con las estructuras separadas); `{}` para cualquier otra. */
function aspectoDelOjoSuelto(pieza: PiezaLeida): Partial<Pick<ObjetoParaGlb, 'color' | 'material'>> {
  const propio = aspectoPropioDe(pieza.nombre)
  return propio ? aspectoDelOjo(propio.grupo) : {}
}

/** Pega varias piezas en una sola malla, corriendo los índices. */
function fusionar(grupo: PiezaLeida[]): {
  posiciones: Float32Array
  normales: Int16Array
  indices: Uint32Array
  colores?: Uint8Array
} {
  const vertices = grupo.reduce((t, p) => t + p.posiciones.length / 3, 0)
  const cuantos = grupo.reduce((t, p) => t + p.indices.length, 0)

  const posiciones = new Float32Array(vertices * 3)
  const normales = new Int16Array(vertices * 3)
  const indices = new Uint32Array(cuantos)
  // Solo si alguna pieza del grupo lleva color; las que no, van en blanco (multiplicar por uno no cambia nada).
  const deCadaPieza = grupo.map(coloresDeLaPieza)
  const colores = deCadaPieza.some(Boolean) ? new Uint8Array(vertices * 4).fill(255) : undefined

  let vBase = 0
  let iBase = 0
  grupo.forEach((pieza, k0) => {
    posiciones.set(pieza.posiciones, vBase * 3)
    normales.set(pieza.normales, vBase * 3)
    const suyos = deCadaPieza[k0]
    if (colores && suyos) colores.set(suyos, vBase * 4)
    for (let k = 0; k < pieza.indices.length; k += 1) indices[iBase + k] = pieza.indices[k] + vBase
    vBase += pieza.posiciones.length / 3
    iBase += pieza.indices.length
  })

  return { posiciones, normales, indices, ...(colores ? { colores } : {}) }
}

/**
 * El nombre de NODO de cada objeto: en español, sin tildes, saneado y único.
 *
 * Sale de la etiqueta y no del nombre original. Sin tildes porque el médico lo
 * compara a mano con lo que escribe en el caso, y «Peroné» tecleado puede llegar
 * con la tilde como carácter aparte y no casar con el del archivo aunque en
 * pantalla sean idénticos (ver `sinTildes`). Saneado con la regla de three, por
 * lo que explica `nombreDeNodo`.
 *
 * Y sin comas, que three sí deja pasar. La única etiqueta que las lleva es la de
 * un trozo de hueso partido («Tibia derecha, fragmento distal»), y un nodo
 * «Tibia_derecha,_fragmento_distal» es justo el que el médico escribe mal a mano.
 * Quitarlas no renombra nada que ya existiera: ningún nombre del atlas ni de su
 * traducción lleva una coma.
 *
 * ## Por qué hace falta desambiguar
 *
 * Dos objetos pueden acabar con el mismo nombre, y no es un caso de laboratorio.
 * El propio atlas trae 231 nombres repetidos en piezas distintas —el nervio
 * óptico izquierdo son dos piezas, el esfínter anal externo tres—, así que dos
 * protagonistas pueden llamarse igual ya en el original. La piel del atlas es la
 * pieza «Skin», que se traduce «Piel», y el sistema tegumentario también se
 * llama «Piel». Y chocan dos originales distintos con la misma traducción, o dos
 * nombres que solo se distinguían por un punto o una barra que el saneado borra.
 *
 * Con dos nodos iguales, `getObjectByName` de three devuelve siempre el
 * primero: la segunda pieza no se puede encender, apagar ni marcar como
 * fragmento, y nada lo dice.
 *
 * ## Cómo, y por qué así
 *
 * El primero que llega se queda el nombre limpio y los siguientes llevan `_2`,
 * `_3`… El orden es el de los objetos —protagonistas primero, en el orden de la
 * preparación, y luego los sistemas—, así que exportar dos veces la misma
 * preparación con las mismas protagonistas da los mismos nombres: el caso que
 * ya se escribió contra el primer archivo sigue valiendo con el segundo.
 *
 * Se empieza en `_2` y no en `_1` a propósito: `_1` es el sufijo que el
 * cargador de three pone a los nombres de malla repetidos al abrir el archivo
 * (`createUniqueName`), y un nodo que se llamara ya así podría acabar renombrado
 * a `_1_1` según el orden de carga. El sufijo generado se vuelve a comprobar
 * contra todos los ya usados, por si el atlas trae de verdad una pieza cuyo
 * nombre termina en `_2`.
 */
export function nombrarNodos(objetos: ObjetoParaGlb[]): ObjetoParaGlb[] {
  const usados = new Set<string>()
  return objetos.map((objeto) => {
    const etiqueta = typeof objeto.extras?.etiqueta === 'string' ? objeto.extras.etiqueta : ''
    // Un nombre que el saneado deja vacío —solo signos— no puede ser un nodo:
    // three lo cargaría sin nombre y la consola no podría buscarlo.
    const base = nombreDeNodo(sinTildes(etiqueta || objeto.nombre).replace(/,/g, '')) || 'objeto'
    let nombre = base
    for (let n = 2; usados.has(nombre); n += 1) nombre = `${base}_${n}`
    usados.add(nombre)
    return { ...objeto, nombre }
  })
}

/** Una caja alineada con los ejes, en metros. */
interface Caja {
  min: [number, number, number]
  max: [number, number, number]
}

/**
 * La caja de unos objetos, o `null` si entre todos no tienen un solo vértice:
 * sin vértices, el mínimo se queda en infinito y el centro sería NaN.
 */
function cajaDe(objetos: ObjetoParaGlb[]): Caja | null {
  const min: [number, number, number] = [Infinity, Infinity, Infinity]
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity]
  for (const { posiciones } of objetos) {
    for (let i = 0; i < posiciones.length; i += 3) {
      for (let eje = 0; eje < 3; eje += 1) {
        const v = posiciones[i + eje]
        if (v < min[eje]) min[eje] = v
        if (v > max[eje]) max[eje] = v
      }
    }
  }
  if (!Number.isFinite(min[0])) return null
  return { min, max }
}

/** El centro de la caja de unos objetos, o `null` si no tienen vértices. */
function centroDeLaCaja(objetos: ObjetoParaGlb[]): [number, number, number] | null {
  const caja = cajaDe(objetos)
  if (!caja) return null
  const { min, max } = caja
  return [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]
}

/** Si un objeto es de la capa de piel, según el rol que le escribió `agruparParaGlb`. */
const esPiel = (objeto: ObjetoParaGlb) => objeto.extras?.rol === 'piel'

/**
 * Si un objeto **envuelve** lo exportado en vez de ser parte de ello: la piel y las fascias (P-006).
 *
 * Es lo que no cuenta para la caja de lo exportado ni para su centro. La piel del atlas es de cuerpo
 * entero y la fascia, un manguito de una región más grande que la preparación: si contaran, una pierna
 * exportada con su fascia se centraría en el medio de la fascia y no en el de la pierna. Se mira el
 * sistema además del rol porque la fascia superficial entra como `piel` (se incide con ella) y la
 * profunda como `fascia`, y las dos son una envoltura.
 */
const esEnvoltura = (objeto: ObjetoParaGlb) =>
  esPiel(objeto) ||
  objeto.extras?.rol === 'fascia' ||
  (typeof objeto.extras?.sistema === 'string' && esSistemaDeFascia(objeto.extras.sistema))

/**
 * Cuánto se amplía la caja de lo preparado para decidir qué piel se queda: 5 cm.
 *
 * El número sale de medir con el atlas instalado, no de un libro, porque la
 * caja no es la superficie del músculo: es un prisma alineado con los ejes, y
 * la piel de una pierna, que es un óvalo, sobresale de él por la pantorrilla
 * más de lo que mide el tejido subcutáneo (medio centímetro a dos en la pierna).
 *
 *  - Pierna derecha con sus músculos por debajo de la rodilla: la piel queda,
 *    como mucho, a 4,4 cm de esa caja. Con 5 cm sale entera, toda la franja de
 *    la tibia a la rodilla, y ni un vértice de la otra pierna.
 *  - Pierna solo con los huesos (tibia, peroné y rótula): la parte de atrás de
 *    la pantorrilla llega a 6 cm de la caja ósea. Con 5 cm sale el 94 % de la
 *    piel de esa franja; lo que falta es la cara posterior del gemelo, que no es
 *    por donde se aborda una tibia.
 *  - A 6 cm empiezan a colarse trozos de la cara interna de la OTRA pierna, y a
 *    8 cm son ya cuatrocientos vértices. Por eso no se sube más.
 *
 * Donde no alcanza ningún margen es en el muslo: los dos se tocan por dentro, y
 * un fémur o un miembro inferior entero se lleva una franja de la cara interna
 * del otro muslo y del periné. Una caja no distingue dos pieles que están a un
 * centímetro; hacerlo pediría mirar hacia dónde apunta cada triángulo, y eso ya
 * no es recortar sino segmentar.
 */
export const MARGEN_DE_LA_PIEL = 0.05

/**
 * Deja de una malla los triángulos cuyos TRES vértices caen dentro de la zona,
 * y compacta los vértices que quedan.
 *
 * Tres y no uno: con que bastara uno, cada triángulo del borde arrastraría dos
 * vértices de fuera, y el borde saldría dentado hasta un centímetro más allá de
 * la zona. Con tres, lo que sale está entero dentro, que es lo que el margen
 * promete y lo que `MARGEN_DE_LA_PIEL` midió.
 *
 * Compactar no es opcional. Quitar triángulos sin quitar sus vértices deja un
 * archivo con los veintitrés mil de la piel entera y la caja del accessor de
 * cuerpo entero, que es lo que se quería quitar. Y quitar vértices sin
 * reindexar es peor: los índices siguen apuntando a la posición de antes, que
 * ahora es otro vértice o ninguno, y el archivo abre igual, con triángulos
 * cosidos al azar. Es la misma cuenta que hace `fusionar`, al revés.
 *
 * Los vértices se renumeran en su orden original, no en el de aparición en los
 * triángulos: exportar dos veces la misma preparación da el mismo archivo.
 *
 * Un índice que apunta más allá de los vértices descarta su triángulo en vez
 * de leerse: `posiciones[i]` fuera de rango es `undefined`, y `undefined` no es
 * menor que el mínimo ni mayor que el máximo, así que sin esta guarda contaría
 * como DENTRO de la zona. Un NaN en una posición sale fuera por lo mismo al
 * revés: ninguna comparación con NaN es cierta.
 *
 * Si no se quita ningún triángulo, devuelve el MISMO objeto: sin copiar, el
 * archivo sale byte a byte como antes de que existiera el recorte.
 *
 * Lo que queda es una malla abierta: la piel de una pierna recortada no se
 * cierra por arriba ni por abajo, se ve el borde del corte y, al mirar dentro,
 * el músculo. Para preparar un segmento es lo esperable —así se ve una pieza de
 * disección— y no se intenta tapar.
 */
function recortarMalla(objeto: ObjetoParaGlb, zona: Caja): ObjetoParaGlb {
  const { posiciones, normales, indices } = objeto
  const vertices = Math.floor(posiciones.length / 3)

  const dentro = new Uint8Array(vertices)
  for (let v = 0; v < vertices; v += 1) {
    const x = posiciones[v * 3]
    const y = posiciones[v * 3 + 1]
    const z = posiciones[v * 3 + 2]
    dentro[v] =
      x >= zona.min[0] &&
      x <= zona.max[0] &&
      y >= zona.min[1] &&
      y <= zona.max[1] &&
      z >= zona.min[2] &&
      z <= zona.max[2]
        ? 1
        : 0
  }

  // Un resto de uno o dos índices al final no es un triángulo: se ignora igual
  // que lo ignora la tarjeta al dibujar.
  const completos = indices.length - (indices.length % 3)
  const seQueda = (t: number) => {
    const a = indices[t]
    const b = indices[t + 1]
    const c = indices[t + 2]
    return a < vertices && b < vertices && c < vertices && dentro[a] && dentro[b] && dentro[c]
  }

  const usado = new Uint8Array(vertices)
  let triangulos = 0
  for (let t = 0; t < completos; t += 3) {
    if (!seQueda(t)) continue
    usado[indices[t]] = 1
    usado[indices[t + 1]] = 1
    usado[indices[t + 2]] = 1
    triangulos += 1
  }
  if (triangulos * 3 === indices.length) return objeto

  const nuevo = new Uint32Array(vertices)
  let quedan = 0
  for (let v = 0; v < vertices; v += 1) {
    if (usado[v]) {
      nuevo[v] = quedan
      quedan += 1
    }
  }

  const pos = new Float32Array(quedan * 3)
  // Del mismo tipo que llegaron: las del atlas son enteros de 16 bits, y
  // `escribirGlb` los declara normalizados mirando justo el tipo.
  const nor = normales instanceof Int16Array ? new Int16Array(quedan * 3) : new Float32Array(quedan * 3)
  // El color por vértice se queda con su vértice: sin esto la piel recortada de una pierna perdería los codos y las
  // rodillas, o peor, se los pondría en otro sitio.
  const colores = objeto.colores && objeto.colores.length === vertices * 4 ? objeto.colores : null
  const col = colores ? new Uint8Array(quedan * 4) : null
  for (let v = 0; v < vertices; v += 1) {
    if (!usado[v]) continue
    const destino = nuevo[v] * 3
    for (let eje = 0; eje < 3; eje += 1) {
      pos[destino + eje] = posiciones[v * 3 + eje]
      nor[destino + eje] = normales[v * 3 + eje]
    }
    if (col && colores) col.set(colores.subarray(v * 4, v * 4 + 4), nuevo[v] * 4)
  }

  const idx = new Uint32Array(triangulos * 3)
  let k = 0
  for (let t = 0; t < completos; t += 3) {
    if (!seQueda(t)) continue
    idx[k] = nuevo[indices[t]]
    idx[k + 1] = nuevo[indices[t + 1]]
    idx[k + 2] = nuevo[indices[t + 2]]
    k += 3
  }

  return { ...objeto, posiciones: pos, normales: nor, indices: idx, ...(col ? { colores: col } : {}) }
}

/**
 * Recorta la piel a la zona de lo que se exporta.
 *
 * La piel del atlas es UNA pieza de cuerpo entero («Skin», de los pies a la
 * coronilla, veintitrés mil vértices), y el resto del sistema tegumentario
 * —cejas, pelo, labios, vello púbico— tampoco está en ninguna pierna. Antes se
 * exportaba entera: quien preparaba solo la pierna y dejaba la piel encendida
 * recibía en la consola una carcasa hueca con forma de persona alrededor de una
 * tibia, y la capa que el residente tiene que incidir no era la de la pierna.
 * Es lo que el traumatólogo tenía en la cabeza al decir «solo la pierna»: la
 * piel de la pierna, no la del cuerpo del que salió.
 *
 * La zona es la caja de los objetos que NO son piel —la misma que
 * `centrarEnSuCaja` usa para el centro, así que la piel que queda es la que
 * rodea a lo que se centró— ampliada `MARGEN_DE_LA_PIEL` por cada lado.
 *
 * Solo se recorta lo que tiene rol `piel`, leído del `extras` como en el
 * centro: lo que no cuenta para la caja es lo que se recorta a ella. Un objeto
 * sin extras, escrito a mano, no dice su rol y no se toca.
 *
 * Sin nada que no sea piel no hay zona y no se recorta nada: quien exporta solo
 * la piel quiere la piel, y recortarla a su propia caja no quitaría nada.
 *
 * Un objeto de piel que se queda sin un triángulo no se escribe: sería una capa
 * que el médico enciende y que no enseña nada, lo mismo que `agruparParaGlb`
 * evita con un sistema sin piezas. Pero no desaparece callado —exportar de
 * menos sin decirlo es el defecto de siempre—: su etiqueta sale en `fuera`, que
 * la acción escribe en las notas.
 *
 * Va antes de nombrar, no después: si un objeto se cae, el siguiente que se
 * llamaba igual se queda el nombre limpio en vez de un `_2` que apunta a un
 * hueco. Y antes de centrar porque la zona se mide en las coordenadas del
 * cuerpo, las mismas que `MARGEN_DE_LA_PIEL` midió; trasladar después no la
 * mueve respecto de nada.
 */
export function recortarLaPiel(objetos: ObjetoParaGlb[]): {
  objetos: ObjetoParaGlb[]
  recortada: boolean
  fuera: string[]
} {
  const zona = cajaDe(objetos.filter((o) => !esEnvoltura(o)))
  if (!zona) return { objetos, recortada: false, fuera: [] }

  const ampliada: Caja = {
    min: [
      zona.min[0] - MARGEN_DE_LA_PIEL,
      zona.min[1] - MARGEN_DE_LA_PIEL,
      zona.min[2] - MARGEN_DE_LA_PIEL,
    ],
    max: [
      zona.max[0] + MARGEN_DE_LA_PIEL,
      zona.max[1] + MARGEN_DE_LA_PIEL,
      zona.max[2] + MARGEN_DE_LA_PIEL,
    ],
  }

  let recortada = false
  const fuera = new Set<string>()
  const salida: ObjetoParaGlb[] = []
  for (const objeto of objetos) {
    if (!esPiel(objeto)) {
      salida.push(objeto)
      continue
    }
    const recortado = recortarMalla(objeto, ampliada)
    if (recortado !== objeto) recortada = true
    if (recortado !== objeto && recortado.indices.length === 0) {
      const etiqueta = objeto.extras?.etiqueta
      fuera.add(typeof etiqueta === 'string' && etiqueta ? etiqueta : objeto.nombre)
      continue
    }
    salida.push(recortado)
  }

  // Sin recorte se devuelve la misma lista, no una copia igual: quien compare
  // sabe así que no pasó nada.
  return { objetos: recortada ? salida : objetos, recortada, fuera: [...fuera] }
}

/**
 * Traslada toda la geometría para que el centro de su caja quede en el origen.
 *
 * Las piezas del atlas vienen en las coordenadas del cuerpo entero, con el
 * origen entre los pies. Una pierna derecha exportada sola queda a un lado y a
 * medio metro de altura, y cualquier visor que gire sobre el origen —Blender,
 * el visor de las fichas, el de la biblioteca— la hace orbitar alrededor de un
 * punto vacío donde estaría el resto del cuerpo que ya no está. Es lo que el
 * traumatólogo describió como «no me toma el centro de la pierna».
 *
 * La caja es la de LO QUE SE EXPORTA, todos los objetos juntos, y no la de cada
 * uno: el mismo desplazamiento para todos los vértices, de modo que la tibia
 * sigue exactamente donde estaba respecto del peroné. Centrar cada objeto por
 * su lado dejaría los huesos apilados en el origen, uno dentro de otro.
 *
 * ## Por qué la piel no cuenta para la caja
 *
 * La piel del atlas es UNA pieza de cuerpo entero («Skin», de los pies a la
 * coronilla: 1,72 m de alto), y el resto del sistema tegumentario —cejas, pelo
 * de la cabeza, labios, vello púbico— tampoco está en la pierna. Con la caja de
 * todo, una pierna exportada CON su capa de piel, que es justo lo que un caso de
 * la consola necesita para poder incidir, volvía a quedar centrada en el
 * cuerpo: a 60 cm por encima de la tibia, el mismo defecto que esta función
 * existe para quitar.
 *
 * Hoy la piel llega aquí ya recortada por `recortarLaPiel` a la zona de lo
 * demás, pero sigue sin contar, y no por inercia: esa zona lleva
 * `MARGEN_DE_LA_PIEL` de más por cada lado, y contarla movería el centro hacia
 * donde el margen alcanzó más piel —la pantorrilla, el hueco poplíteo— en vez
 * de dejarlo en lo que se preparó. Y quien llame a esta función sin recortar
 * antes sigue obteniendo el centro bueno.
 *
 * Así que la caja se mide con los objetos cuyo rol no es `piel`, y se traslada
 * TODO con ese centro, piel incluida: la piel sigue exactamente en su sitio
 * respecto del hueso, solo que el origen cae en lo que se preparó y no en el
 * cuerpo del que salió. Si todo lo que se exporta es piel, no hay otra cosa que
 * medir y la caja es la de todo.
 *
 * El rol se lee del `extras` que escribe `agruparParaGlb`, y no del sistema:
 * es el mismo dato que la consola usará para apagar la capa, así que lo que no
 * cuenta para el centro es exactamente lo que la consola trata como piel. Un
 * objeto sin extras —uno escrito a mano— cuenta siempre.
 *
 * Lo que se pierde: una uña del pie marcada como protagonista es tegumentaria y
 * tampoco cuenta. Está pegada al hueso que sí cuenta, así que el centro apenas
 * se mueve; lo que no se puede permitir es que lo decida la piel entera.
 *
 * El mínimo y el máximo de cada accessor no se tocan aquí: `escribirGlb` los
 * calcula de las posiciones que recibe, que ya son las trasladadas.
 *
 * Devuelve el centro restado, en metros, para poder dejarlo anotado: es lo que
 * hay que sumar para devolver el modelo a su sitio en el cuerpo. Y `sinLaPiel`,
 * que dice si había piel con vértices y se dejó fuera de la caja. Ya no lleva
 * aviso propio en las notas —el que importa es el del recorte, que dice también
 * que el centro se tomó sin ella—, pero la acción lo sigue devolviendo tal cual.
 */
export function centrarEnSuCaja(objetos: ObjetoParaGlb[]): {
  objetos: ObjetoParaGlb[]
  centro: [number, number, number]
  sinLaPiel: boolean
} {
  const sinPiel = objetos.filter((o) => !esEnvoltura(o))
  const pielConVertices = objetos.some((o) => esEnvoltura(o) && o.posiciones.length > 0)
  // Se mide sin la piel solo si queda algo con vértices que medir; si no, con
  // todo, como antes.
  const deLoPreparado = sinPiel.length > 0 ? centroDeLaCaja(sinPiel) : null
  const centro = deLoPreparado ?? centroDeLaCaja(objetos)
  // Sin un solo vértice no hay caja: se devuelve todo igual en vez de llenar
  // el archivo de posiciones NaN que ningún lector abre.
  if (!centro) return { objetos, centro: [0, 0, 0], sinLaPiel: false }

  return {
    centro,
    sinLaPiel: deLoPreparado !== null && pielConVertices,
    // Copias y no escritura en el sitio: las posiciones de una protagonista son
    // las mismas que llegaron en `PiezaLeida`, y trasladarlas encima cambiaría
    // los datos de quien llamó sin que lo supiera.
    objetos: objetos.map((objeto) => {
      const origen = objeto.posiciones
      const posiciones = new Float32Array(origen.length)
      for (let i = 0; i < origen.length; i += 3) {
        posiciones[i] = origen[i] - centro[0]
        posiciones[i + 1] = origen[i + 1] - centro[1]
        posiciones[i + 2] = origen[i + 2] - centro[2]
      }
      return { ...objeto, posiciones }
    }),
  }
}

/**
 * Lo que la acción entrega de cada objeto, leído de los extras que acaban de
 * escribirse.
 *
 * Se lee con `propuestaDelNodo`, el mismo lector que usa el taller de piezas al
 * abrir el archivo, y no copiando los campos a mano. Así lo que el taller del
 * atlas anuncia y lo que el formulario del caso rellena salen por el mismo
 * camino: si algún día el escritor deja un extra que el lector no acepta, esta
 * lista sale vacía y la prueba lo ve, en vez de anunciar piezas que después no
 * se rellenan.
 */
export function piezasDelArchivo(objetos: ObjetoParaGlb[]): PiezaExportada[] {
  return objetos.flatMap((objeto) => {
    const propuesta = propuestaDelNodo(nombreDeNodo(objeto.nombre), objeto.extras)
    // Las tres claves y no la propuesta entera: el taller del atlas lee esta forma exacta, y la propuesta del fragmento
    // lleva desde D-304 también su posición reducida, que es del caso y no de lo que se anuncia.
    return propuesta ? [{ nodo: propuesta.nodo, etiqueta: propuesta.etiqueta, rol: propuesta.rol }] : []
  })
}

/**
 * Los objetos del archivo que salen con su nombre original, en inglés.
 *
 * El traumatólogo pidió que todas las piezas hicieran match en español, y la
 * cadena de nombres lo hace... con lo que la tabla sabe. Mientras
 * `nombres-es.json` no tenga una estructura, `nombreEnEspanol` devuelve el
 * original a propósito —mejor «Right fibularis brevis» que una traducción
 * inventada—, y ese original acaba de nodo («Right_fibularis_brevis») y de
 * etiqueta. Nada fallaba ni avisaba: el médico se encontraba nodos en inglés en
 * el caso y no tenía cómo saber si era un error o lo esperado. Esta lista es lo
 * que la acción escribe en las notas y devuelve, para que se diga.
 *
 * Se lee de los `extras` ya escritos y no de las piezas de entrada, por la misma
 * razón que `piezasDelArchivo`: lo que se avisa es lo que salió, no lo que se
 * pretendía.
 *
 *  - Una protagonista lleva `nombreOriginal`; está sin traducir si la tabla no
 *    lo tiene (`tieneTraduccion`), y se nombra por ese original, que es lo que
 *    hay que añadir a la tabla.
 *  - Un sistema fundido está sin traducir si su etiqueta se quedó en el
 *    identificador del sistema, que es lo que `agruparParaGlb` pone cuando el
 *    catálogo no trae su nombre en español. Hoy los quince lo traen; un sistema
 *    nuevo en un atlas regenerado no avisaría de ningún otro modo.
 *
 * Sin repetidos: el atlas trae nombres repetidos en piezas distintas, y dos
 * nervios ópticos izquierdos protagonistas son una sola traducción que falta.
 */
export function nombresSinTraducir(objetos: ObjetoParaGlb[]): string[] {
  const faltan = new Set<string>()
  for (const { extras } of objetos) {
    if (!extras) continue
    if (typeof extras.nombreOriginal === 'string') {
      if (!tieneTraduccion(extras.nombreOriginal)) faltan.add(extras.nombreOriginal)
    } else if (typeof extras.sistema === 'string' && extras.etiqueta === extras.sistema) {
      faltan.add(extras.sistema)
    }
  }
  return [...faltan]
}

/**
 * Parte en dos, con un corte limpio y tapado, el hueso que pide `opciones.corte`.
 *
 * Es el primer paso de `prepararExportacion` y va antes que todo lo demás por
 * dos razones. El eje se mide sobre la geometría en las coordenadas del
 * cuerpo, que son las de la vista previa del taller, y `ejeDelHueso` decide con
 * ellas qué es proximal —el extremo de arriba— y qué es «fuera» —el signo de x
 * de la pieza—. Centrada, la tibia derecha queda con su centro en x = 0 y el
 * giro de 90° que en pantalla subía por la cara lateral saldría por la medial,
 * sin un error. Y los dos trozos tienen que existir
 * antes de recortar la piel, nombrar y centrar, para que esos pasos los traten
 * como a cualquier otra protagonista: la caja de lo exportado es la misma con la
 * tibia entera que partida, así que el centro y la piel que se queda no cambian
 * por cortar.
 *
 * La pieza entera se sustituye, en su sitio de la lista, por sus dos trozos: el
 * proximal primero. Cada uno lleva `trozo` (ver `PiezaLeida`), y el que se mueve
 * sale con rol `fragmento`.
 *
 * Se niega, con palabras, en vez de exportar algo distinto de lo pedido:
 *
 *  - si la pieza no está en la preparación: se exporta lo guardado, y la marca
 *    de corte pudo quedarse de una pieza que ya no está;
 *  - si no es una protagonista: fundida con su sistema, el «fragmento» sería el
 *    esqueleto entero;
 *  - si no es hueso: partir un músculo no es una fractura, y su trozo saldría
 *    con rol de músculo, que la consola no mueve;
 *  - si el plano no la corta (`partirMalla`).
 *
 * Los avisos de `partirMalla` —contornos que no cerraron— se devuelven con el
 * nombre del hueso delante, para las notas del modelo.
 *
 * Devuelve también `punto`, el del plano sobre el eje, en las coordenadas del
 * cuerpo: es el foco de la fractura, y `prepararExportacion` pone ahí el origen
 * del fragmento cuando ya sabe cuánto se centró.
 */
export function partirLaPieza(
  piezas: PiezaLeida[],
  opciones: OpcionesDeExportacion = {},
): {
  piezas: PiezaLeida[]
  corte: HuesoPartidoDeAntes['corte'] | null
} {
  const corte = opciones.corte
  if (!corte) return { piezas, corte: null }

  const posicion = piezas.findIndex((p) => p.id === corte.pieza)
  if (posicion < 0) {
    throw new Error(
      'La pieza que se iba a partir no está en la preparación guardada. ' +
        'Guárdela con esa pieza encendida, o quite el corte.',
    )
  }
  const pieza = piezas[posicion]
  const etiqueta = nombreEnEspanol(pieza.nombre)
  if (!(opciones.protagonistas ?? []).includes(pieza.id)) {
    throw new Error(
      `Para partir «${etiqueta}» hay que marcarla como pieza suelta: ` +
        'fundida con su sistema no puede ser un fragmento.',
    )
  }
  const rol = rolDeLaPieza(pieza)
  if (rol !== 'hueso') {
    throw new Error(`Solo se puede partir un hueso, y «${etiqueta}» entra en el caso como ${rol}.`)
  }

  const eje = ejeDelHueso(pieza.posiciones, pieza.indices)
  if (!eje) throw new Error(`«${etiqueta}» no tiene geometría que partir.`)

  const plano = planoDelCorte(eje, corte)
  let partida: ReturnType<typeof partirMalla>
  try {
    partida = partirMalla(pieza, plano)
  } catch (error) {
    const motivo = error instanceof Error ? error.message : 'no se pudo partir.'
    throw new Error(`No se pudo partir «${etiqueta}»: ${motivo}`)
  }

  // La normal del plano apunta al lado distal (`planoDelCorte`).
  const trozo = (lado: TrozoDelHueso): PiezaLeida => {
    const malla = lado === 'distal' ? partida.haciaLaNormal : partida.contraLaNormal
    return {
      ...pieza,
      posiciones: malla.posiciones,
      // Salen en Int16 porque entraron en Int16: `partirMalla` devuelve las
      // normales en el tipo en que las recibe.
      normales: malla.normales as Int16Array,
      indices: malla.indices,
      trozo: { lado, fragmento: corte.fragmento === lado },
    }
  }

  return {
    piezas: [
      ...piezas.slice(0, posicion),
      trozo('proximal'),
      trozo('distal'),
      ...piezas.slice(posicion + 1),
    ],
    corte: {
      etiqueta,
      descripcion: describirCorte(corte),
      avisos: partida.avisos.map((aviso) => `Al partir «${etiqueta}»: ${aviso}`),
      punto: plano.punto,
      // Partido aquí, ningún trozo se movió: el archivo ya los trae reducidos, y eso también es saber dónde van (D-304).
      referencia: {
        posicionReducida: { ...IDENTIDAD },
        ejes: { largo: eje.direccion, delante: eje.delante, fuera: eje.fuera },
        lado: ladoDelHueso(eje),
        normalDelTrazo: plano.normal,
      },
    },
  }
}

/**
 * Pone el origen del nodo del fragmento en el foco de la fractura.
 *
 * La consola mueve el fragmento con `position` y lo gira con `rotation`, y three
 * gira un objeto alrededor del origen de su nodo. `escribirGlb` escribía todos
 * los nodos sin traslación, así que ese origen era el centro del archivo, que
 * con un corte fuera de la mitad del hueso cae lejos del foco: con la tibia y
 * el peroné derechos del atlas y el corte al 30 %, a 8,6 cm. Corregir 15° de
 * angulación desplazaba entonces el trozo más de 2 cm en arco, y el residente
 * veía el fragmento irse de lado al enderezarlo. Un fragmento hecho en Blender
 * trae el origen donde lo dejó su
 * autor, así que el modelo armado en la plataforma se manejaba peor que uno
 * traído de fuera, que es lo contrario de lo que se buscaba.
 *
 * Solo el fragmento, y a propósito: es lo único que la consola hace girar, y
 * el resto sigue con el origen en el centro, que es lo que `centrarEnSuCaja`
 * promete y lo que cualquier otro lector del archivo espera.
 *
 * Las posiciones del fragmento se restan del pivote en una copia nueva, de modo
 * que cada vértice sigue en el mismo sitio del mundo: el archivo se ve igual,
 * cierra igual y ocupa lo mismo. Va DESPUÉS de centrar porque centrar resta a
 * las posiciones y no sabe de traslaciones; hecho antes, el fragmento quedaría
 * descentrado dos veces.
 *
 * `pivote` va en las coordenadas del archivo: el punto del cuerpo menos el
 * centro que se restó.
 */
export function pivoteEnElFoco(
  objetos: ObjetoParaGlb[],
  lado: TrozoDelHueso,
  pivote: Vector3,
): ObjetoParaGlb[] {
  return objetos.map((objeto) => {
    if (objeto.extras?.trozo !== lado || objeto.extras?.rol !== 'fragmento') return objeto
    const origen = objeto.posiciones
    const posiciones = new Float32Array(origen.length)
    for (let i = 0; i < origen.length; i += 3) {
      posiciones[i] = origen[i] - pivote[0]
      posiciones[i + 1] = origen[i + 1] - pivote[1]
      posiciones[i + 2] = origen[i + 2] - pivote[2]
    }
    return { ...objeto, posiciones, traslacion: [pivote[0], pivote[1], pivote[2]] }
  })
}

/**
 * Escribe en el fragmento a dónde vuelve y con qué ejes se lee (P-012 E1, D-304), ya en las coordenadas del archivo.
 *
 * Va después de `pivoteEnElFoco` por dos cosas que solo se saben entonces: cuánto se centró —la posición reducida va
 * en el marco del archivo, y centrar es restarle `centro` a todo— y que el origen del nodo ya es el foco, que es lo que
 * afirma `focoEnElOrigen`. El giro no cambia al centrar; la traslación sí (`enUnMarcoCorrido`). Los ejes y la normal
 * son direcciones, y centrar no las mueve.
 *
 * Las claves, y quién las lee:
 *  - `posicionReducida`: `propuestaDelNodo`, que la pasa a la fila del caso, y el lienzo de la consola cuando la fila no
 *    trae la suya. Es la misma forma que guarda «Reducir automáticamente».
 *  - `focoEnElOrigen`: el lienzo, que entonces no corre el origen al centro del trozo (`pivoteEnSuCentro`) y gira y
 *    mide en la fractura.
 *  - `ejeLargo`, `ejeDelante`, `ejeFuera` y `lado`: la lectura clínica (`lecturaDelDesvio`), que sin ellos no sabe qué
 *    es varo y qué es valgo en esta pierna.
 *  - `normalDelTrazo`: hacia distal, como sale el trozo en el archivo. Hoy no la usa nadie para medir; va porque el
 *    plano de la fractura es lo que se tarda en reconstruir y lo que necesitará la diástasis de un trazo oblicuo.
 */
export function conLaReferencia(
  objetos: ObjetoParaGlb[],
  lado: TrozoDelHueso,
  referencia: ReferenciaDeLaReduccion,
  centro: Vector3,
): ObjetoParaGlb[] {
  const enElArchivo = enUnMarcoCorrido(referencia.posicionReducida, centro)
  const lista = (v: Vector3) => [v[0], v[1], v[2]]
  return objetos.map((objeto) => {
    if (objeto.extras?.trozo !== lado || objeto.extras?.rol !== 'fragmento') return objeto
    return {
      ...objeto,
      extras: {
        ...objeto.extras,
        posicionReducida: { ...enElArchivo },
        focoEnElOrigen: true,
        ejeLargo: lista(referencia.ejes.largo),
        ejeDelante: lista(referencia.ejes.delante),
        ejeFuera: lista(referencia.ejes.fuera),
        lado: referencia.lado,
        ...(referencia.normalDelTrazo ? { normalDelTrazo: lista(referencia.normalDelTrazo) } : {}),
      },
    }
  })
}

/**
 * El camino entero, de las piezas leídas al contenido del archivo.
 *
 * Es lo único que la acción llama, y el orden importa:
 *
 *  0. Partir el hueso, si se pidió (ver `partirLaPieza` por qué primero).
 *  1. Agrupar, que es lo que escribe el rol de cada objeto.
 *  2. Recortar la piel, que necesita ese rol para saber qué es piel, y las
 *     coordenadas del cuerpo en las que se midió el margen.
 *  3. Nombrar, cuando ya se sabe qué objetos quedan y cuáles chocan: un objeto
 *     de piel que el recorte deja vacío no reserva un nombre.
 *  4. Centrar, porque trasladar no cambia ni nombres ni extras.
 *  5. Con un hueso partido, poner el origen del fragmento en el foco
 *     (`pivoteEnElFoco`), que necesita saber cuánto se centró.
 *  6. Y escribir en el fragmento a dónde vuelve y con qué ejes se lee
 *     (`conLaReferencia`, D-304), que necesita las dos cosas anteriores.
 *
 * Devuelve también lo que hay que avisar: `sinTraducir`, `pielRecortada` y
 * `pielFuera`. Salen de aquí y no se calculan en la acción porque la acción no
 * se puede probar sin servidor, y un aviso que nadie prueba es el primero que
 * deja de darse. `sinLaPiel` se sigue devolviendo con su significado de antes
 * (ver `centrarEnSuCaja`).
 */
export function prepararExportacion(
  leidas: PiezaLeida[],
  opciones: OpcionesDeExportacion = {},
): {
  objetos: ObjetoParaGlb[]
  piezas: PiezaExportada[]
  centro: [number, number, number]
  sinLaPiel: boolean
  pielRecortada: boolean
  pielFuera: string[]
  sinTraducir: string[]
  corte: CorteExportado | null
} {
  // `piezas` son ya las de después del corte: la tibia partida son dos.
  const previo = opciones.partido ?? null
  const { piezas, corte: partido } = previo ? { piezas: previo.piezas, corte: previo.corte } : partirLaPieza(leidas, opciones)
  const fragmentoQueSeMueve: TrozoDelHueso | null = previo ? previo.fragmento : (opciones.corte?.fragmento ?? null)
  const recorte = recortarLaPiel(agruparParaGlb(piezas, opciones))
  const centrado = centrarEnSuCaja(nombrarNodos(recorte.objetos))
  const { centro, sinLaPiel } = centrado
  const pivote: Vector3 | null = partido
    ? [partido.punto[0] - centro[0], partido.punto[1] - centro[1], partido.punto[2] - centro[2]]
    : null
  const conPivote =
    partido && pivote && fragmentoQueSeMueve
      ? pivoteEnElFoco(centrado.objetos, fragmentoQueSeMueve, pivote)
      : centrado.objetos
  const objetos =
    partido?.referencia && pivote && fragmentoQueSeMueve
      ? conLaReferencia(conPivote, fragmentoQueSeMueve, partido.referencia, centro)
      : conPivote
  const archivo = piezasDelArchivo(objetos)

  // La regla de un solo fragmento, comprobada sobre lo que va a salir y no sobre
  // lo que se pidió: hoy solo cabe un corte, y esta es la línea que se pone roja
  // el día que alguien convierta `corte` en una lista.
  if (archivo.filter((p) => p.rol === 'fragmento').length > 1) {
    throw new Error('El archivo saldría con más de un fragmento, y un caso solo puede mover uno.')
  }

  let corte: CorteExportado | null = null
  if (partido && pivote) {
    const nodoDelTrozo = (lado: TrozoDelHueso) =>
      nombreDeNodo(objetos.find((o) => o.extras?.trozo === lado)?.nombre ?? '')
    const proximal = nodoDelTrozo('proximal')
    const distal = nodoDelTrozo('distal')
    corte = {
      etiqueta: partido.etiqueta,
      descripcion: partido.descripcion,
      avisos: partido.avisos,
      proximal,
      distal,
      fragmento: fragmentoQueSeMueve === 'proximal' ? proximal : distal,
      pivote,
    }
  }

  return {
    objetos,
    piezas: archivo,
    centro,
    sinLaPiel,
    pielRecortada: recorte.recortada,
    pielFuera: recorte.fuera,
    sinTraducir: nombresSinTraducir(objetos),
    corte,
  }
}

/**
 * Las frases de aviso que la acción añade a las notas del modelo.
 *
 * Aparte, y no escritas dentro de la acción, para que la prueba pueda leer el
 * texto exacto que le llega al médico. Vacía cuando no hay nada que decir: un
 * aviso que sale siempre deja de leerse.
 *
 * El de la piel dice tres cosas porque las tres se ven al abrir el archivo y
 * ninguna se adivina: que la piel no es la del cuerpo entero sino la de la
 * zona, que por eso está abierta por donde se cortó —en Blender parece un
 * defecto de la malla—, y que el centro se tomó sin ella. Antes decía que salía
 * entera; esa frase ya no es verdad y no se conserva.
 *
 * El margen se escribe desde `MARGEN_DE_LA_PIEL` y no a mano, para que la nota
 * no siga diciendo cinco centímetros el día que se cambie.
 *
 * Los del corte van primero: un hueso que salió partido y hueco por dentro es lo
 * primero que se va a notar en la consola. La descripción del corte no es un
 * aviso —es lo que se pidió— y la escribe en las notas `exportarPreparacion`.
 */
export function avisosDeLaExportacion(aviso: {
  pielRecortada: boolean
  pielFuera: string[]
  sinTraducir: string[]
  corte?: Pick<CorteExportado, 'avisos'> | null
}): string[] {
  const avisos: string[] = [...(aviso.corte?.avisos ?? [])]
  if (aviso.sinTraducir.length > 0) {
    avisos.push(
      `Sin traducción, se quedan con su nombre original: ${aviso.sinTraducir.join(', ')}.`,
    )
  }
  if (aviso.pielRecortada) {
    const centimetros = String(Math.round(MARGEN_DE_LA_PIEL * 1000) / 10).replace('.', ',')
    avisos.push(
      'La piel del atlas es de cuerpo entero: se recortó a la zona de lo que se exporta, ' +
        `con ${centimetros} cm de margen alrededor, y queda abierta por donde se cortó. ` +
        'El centro se tomó sin ella.',
    )
  }
  if (aviso.pielFuera.length > 0) {
    avisos.push(
      `No salen porque quedaban enteras fuera de esa zona: ${aviso.pielFuera.join(', ')}.`,
    )
  }
  return avisos
}

/**
 * Qué piezas del catálogo corresponden a una preparación, en su orden.
 *
 * Una preparación guarda identificadores, no geometría, y puede nombrar piezas
 * que ya no existan si el atlas se regeneró. Las que no se encuentran se
 * devuelven aparte en vez de desaparecer: exportar de menos sin decirlo es
 * entregar una pierna a la que le falta un hueso.
 */
export function piezasDeLaPreparacion(
  catalogo: CatalogoDelAtlas,
  ids: string[],
): { encontradas: PiezaDelAtlas[]; perdidas: string[] } {
  const porId = new Map(catalogo.piezas.map((p) => [p.id, p]))
  const encontradas: PiezaDelAtlas[] = []
  const perdidas: string[] = []
  for (const id of ids) {
    const pieza = porId.get(id)
    if (pieza) encontradas.push(pieza)
    else perdidas.push(id)
  }
  return { encontradas, perdidas }
}

/**
 * Los nombres de objeto que tendrá el archivo, para enseñárselos al médico.
 *
 * Son los de nodo —sin tildes y saneados—, no las etiquetas: es lo que la
 * consola verá y lo que va en la columna «Nombre del objeto» del caso. El taller
 * del atlas los pinta con esta forma, así que sigue devolviéndose aunque
 * `piezasDelArchivo` diga ya lo mismo y más.
 */
export function nombresDelArchivo(objetos: ObjetoParaGlb[]): string[] {
  return objetos.map((o) => nombreDeNodo(o.nombre))
}
