/**
 * Qué le hace cada instrumento al paciente en el simulador (D-167).
 *
 * El catálogo dice qué es cada instrumento; esto dice qué *hace* cuando está en
 * la mano: si corta (y qué plano), si separa (y si se queda abierto solo) o si
 * perfora (y de qué calibre). Es una tabla y no un campo del catálogo por una
 * razón práctica: son las reglas del simulador, no datos que el traumatólogo
 * deba editar, y un instrumento nuevo que se cree desde el panel sin identificar
 * simplemente no hace nada, que es lo seguro.
 *
 * Se decide por `slug` (el identificador que también nombra el modelo 3D) y,
 * para lo que el panel haya creado a mano sin slug conocido, por el nombre.
 * Lo leen la consola, el lienzo y las pruebas.
 */

import { quePuedeColocar, sirveParaMedir, type QueColoca } from './fijacion'
import { hiloDelInstrumento, type HiloDeSutura } from './sutura'
import { esElectrobisturi } from './electrobisturi'
import { medidasDelClavoEnElNombre } from './enclavado'
import { torqueEnElNombre } from './bloqueoDelClavo'
import { injertoDelNombre, type TipoDeInjerto } from './injertoOseo'
import type { PlanoBlando } from './planosBlandos'
import { calibreDeLaGuia } from './guiaDeBrocaDcp'
import { calibreDeLaGuiaRoscada } from './guiaRoscada'
import type { TallaDelAgujero } from './tallaDelAgujero'

/**
 * Qué plano pide un instrumento al cortar. Los profundos piden `musculo` y es el lienzo quien decide si el primer
 * trazo abre antes la fascia que lo cubre (`planoQueCorta`, P-006 E10): ningún instrumento pide `fascia` por sí solo.
 */
export type PlanoDeCorte = PlanoBlando

/** Cuánto separan las puntas de la Metzenbaum con las ramas abiertas del todo: lo que cabe entre ellas, unos 14 mm. */
export const ABERTURA_ROMA_DE_LA_METZENBAUM_MM = 14

export interface ComportamientoDelInstrumento {
  /** Corta al trazar. `piel` abre la piel; `musculo` los planos profundos (bajo la piel), con la fascia primero si el caso la trae. */
  corta: PlanoDeCorte | null
  /** Separa los bordes de una herida. */
  separa: {
    /** Cuánto puede abrir como máximo, en mm. */
    maximoMm: number
    /** Se queda abierto solo (trinquete): ambos labios se separan por igual. */
    autoestatico: boolean
    /**
     * Se apoya en el borde del hueso y retrae lo blando de ese lado (el Hohmann).
     * Se coloca pinchando el **hueso**, no la herida.
     */
    apoyoEnHueso?: boolean
    /**
     * Lo ancha que es la hoja a lo largo de la herida, en milímetros: el tramo del labio que aparta entero (P-008 E2).
     * Sale del modelo de Blender de cada uno (`scripts/instrumental`).
     */
    anchoMm?: number
    /**
     * En un autoestático, del eje de las ramas al rastrillo, en milímetros: con él, los grados que se abren las ramas
     * son exactamente los milímetros que se aparta cada labio, y el rastrillo queda en el borde.
     */
    brazoMm?: number
  } | null
  /**
   * Pellizca la piel hacia arriba: las pinzas de disección. Con dientes sujetan
   * sin resbalar y dan tensión a los bordes; sin dientes son para tejido delicado
   * y no tensan la piel.
   */
  pellizca: { conDientes: boolean } | null
  /** Es el electrobisturí: tiene potencia en vatios y modos de corte y coagulación. */
  electro: boolean
  /** Perfora: gira, avanza y deja un túnel. */
  perfora: {
    diametroMm: number
    /** Cuánto avanza por segundo con el motor, en mm. Un machuelo a mano va mucho más despacio. */
    avanceMmPorSegundo: number
    /** Es una aguja de Kirschner (P-005 E3): al retirar la perforación **se queda el alambre puesto** en vez de un túnel vacío. */
    alambre?: boolean
    /**
     * No perfora: talla un agujero que ya existe (P-017 E1, D-435). El avellanador hace el asiento de la cabeza y el machuelo la
     * rosca. Entra y sale como una broca, pero solo por un agujero hecho, y al retirarlo **no cambia el calibre** que se anotó.
     * Hasta D-435 eran brocas de 6,0 y 3,5 mm: el agujero quedaba anotado con ese calibre, sin medida, y el tornillo que venía
     * después avisaba de un agujero ancho que nadie había hecho mal.
     */
    talla?: TallaDelAgujero
  } | null
  /** Cose: cada clic sobre el tejido suma un punto y el hilo queda dibujado entre ellos (D-169). */
  sutura: HiloDeSutura | null
  /** Se coloca sobre el hueso: una placa se apoya, un tornillo se pone en un agujero (D-169). */
  coloca: QueColoca | null
  /** Mide cuánto hueso hay bajo un agujero de la placa (el medidor de profundidad). */
  mide: boolean
  /**
   * Además de cortar, separa los planos **por tensión** sin cortarlos: la disección roma de la tijera de Metzenbaum.
   * Se mete la punta cerrada en el tejido, se abren las ramas, se avanza y se vuelve a abrir (petición de
   * Cristóbal). `maximoMm` es lo que separan las puntas con las ramas abiertas del todo.
   */
  roma: { maximoMm: number } | null
  /**
   * Toma un trozo de hueso y lo acompaña mientras se mueve: las pinzas de reducción (P-003 E5). Con la pinza en la mano
   * un clic en un trozo la deja agarrándolo; el trozo se mueve con las asas y la pinza va con él hasta soltarla.
   * `tipo` es la forma de las puntas: «puntas» (camarón o Weber), «garra» (Verbrugge) o «bola».
   */
  reduce: { tipo: 'puntas' | 'garra' | 'bola' } | null
  /**
   * Modela una placa fuera del hueso (P-005 E1): el alicate de tres puntos la **dobla** (flexión), las grifas la **tuercen** y la plantilla
   * maleable de aluminio copia el contorno del hueso para saber cómo hay que darle forma. Trabajan sobre la placa en la mesa de modelado.
   */
  modela: 'flexion' | 'torsion' | 'plantilla' | null
  /**
   * Despega el periostio de la cortical (P-005 E2): el Freer y los periostótomos. Con el instrumento en la mano, arrastrar sobre el hueso deja una franja de
   * hueso expuesto del ancho de la hoja. `anchosMm` son las hojas que ofrece (el Lambotte trae de 6 y de 14 mm).
   */
  eleva: { anchosMm: number[] } | null
  /**
   * Hace un paso del enclavado endomedular (P-005 E4): el punzón marca la **entrada**, la guía de punta de oliva pasa el canal, el dedo reductor ayuda a
   * pasarla por el foco, la fresa canulada ensancha el canal y el tubo de intercambio cambia la guía por una lisa. Y, ya con el canal listo (P-005 E5): el
   * **clavo** se mete, el **arco** se monta en él, el **impactador** se enrosca en el arco (P-017 E9) y el **martillo** golpea el impactador hasta asentarlo.
   * Las reglas están en `src/lib/enclavado.ts`.
   */
  enclava: 'entrada' | 'guia' | 'dedo' | 'fresa' | 'tubo' | 'clavo' | 'arco' | 'martillo' | 'impactador' | PasoDelPfna | null
  /**
   * Aprieta los tornillos ya puestos (P-005 E6): el **destornillador** (hexagonal o Stardrive) aprieta el tornillo al que se apunta, y el **limitador de torque**,
   * que se monta en él, fija cuántos N·m se admiten. Las reglas —qué destornillador calza en cada cabeza, qué limitador toca— están en `src/lib/bloqueoDelClavo.ts`.
   */
  atornilla: { tipo: 'destornillador' } | { tipo: 'limitador'; torqueNm: number | null } | null
  /**
   * Es un injerto óseo (P-005 E7): el **esponjoso** se deposita por puñados en el defecto y el **estructural** (tricortical) ocupa el hueco entre los fragmentos.
   * Las reglas están en `src/lib/injertoOseo.ts`.
   */
  injerta: TipoDeInjerto | null
  /**
   * Es la guía de broca doble de la DCP (P-017 E6, D-442): con ella en la mano, un clic en un óvalo de la placa fijada la pone ahí, por
   * el extremo neutro o por el de carga, y la broca que viene después entra donde la deja. `calibreMm` es la broca para la que está
   * hecha, leída de su nombre: la de 3,2 no pasa por la de 2,5. Las reglas están en `src/lib/guiaDeBrocaDcp.ts`.
   */
  guiaDeBroca: { calibreMm: number | null } | null
  /**
   * Es la guía de broca roscada de la LCP (P-017 E7): con ella en la mano, un clic en un agujero con rosca de la placa fijada la
   * enrosca ahí, y la broca que pase por ella sigue el eje de la rosca. `calibreMm` es la broca para la que está hecha: la de 2,8
   * entra en la rosca de la LCP de 3,5, y la de 4,3 en la de 4,5/5,0. Las reglas están en `src/lib/guiaRoscada.ts`.
   */
  guiaRoscada: { calibreMm: number | null } | null
  /**
   * Es la camisa de protección con trocar (P-017 E8): con ella en la mano, un clic en el hueso a través de la piel cerrada la deja
   * puesta ahí, y la broca que entre por ella no toca las partes blandas. Las reglas están en `src/lib/camisaYMotor.ts`.
   */
  camisa: boolean
  /**
   * Es el motor (P-017 E8). Solo no hace nada: se monta en la broca, y la consola lo ofrece con cualquiera. Sin él la broca va a
   * mano, y avanza mucho más despacio.
   */
  motor: boolean
  /**
   * Es una pinza hemostática (P-017 E15): cierra un vaso que sangra y queda puesta hasta que se coagula, y en los cabos de un
   * nudo es el reparo que los sostiene. El mosquito, de punta fina, para los vasos de la grasa; el Kelly, para la perforante.
   * Las reglas están en `src/lib/sangrado.ts` y `src/lib/cabosDeLaSutura.ts`.
   */
  hemostatica: 'mosquito' | 'kelly' | null
  /**
   * Qué hace con el hilo de una sutura (P-017 E15): la tijera de hilos y la de Mayo cortan los cabos; la de Metzenbaum se
   * mella, y lo dice. `null` en lo que no es tijera.
   */
  cortaHilo: 'corta' | 'se-mella' | null
  /** Es el portaagujas (P-017 E15): sin él no se cose, y con él la aguja va montada en sus mandíbulas (`src/lib/portaagujas.ts`). */
  montaLaAguja: boolean
  /**
   * Es el extractor de corchetes (P-017 E16): un clic sobre un corchete lo saca, y la herida se abre ahí. La corchetera no tiene
   * rasgo propio: es una sutura de corchetes (`sutura.tipo === 'corchete'`). Las reglas están en `src/lib/corchetes.ts`.
   */
  quitaCorchetes: boolean
  /**
   * Es el drenaje aspirativo (P-017 E16): un clic en el lecho de la herida pone la punta, y otro en la piel, a un lado, la
   * contraabertura por donde sale el trocar. Las reglas están en `src/lib/drenaje.ts`.
   */
  drena: boolean
}

/**
 * Los pasos del clavo cefalomedular con hoja (P-017 E11): la broca de 17 **abre** el fémur; la aguja de 3,2 es la **guía cefálica**
 * (y, sin clavo, la que marca la entrada); el **medidor** lee el largo de la hoja; la broca de 11 **abre la cortical** lateral; la
 * **fresa** abre el túnel; y la **hoja**, montada en su insertador, entra y se bloquea. Las reglas están en `src/lib/hojaCefalica.ts`.
 */
export type PasoDelPfna = 'apertura' | 'guiaCefalica' | 'medidorCefalico' | 'abrirCortical' | 'fresaCefalica' | 'hoja'

const NADA: ComportamientoDelInstrumento = {
  corta: null,
  separa: null,
  pellizca: null,
  electro: false,
  perfora: null,
  sutura: null,
  coloca: null,
  mide: false,
  roma: null,
  reduce: null,
  modela: null,
  eleva: null,
  enclava: null,
  atornilla: null,
  injerta: null,
  guiaDeBroca: null,
  guiaRoscada: null,
  camisa: false,
  motor: false,
  hemostatica: null,
  cortaHilo: null,
  montaLaAguja: false,
  quitaCorchetes: false,
  drena: false,
}

const POR_SLUG: Readonly<Record<string, ComportamientoDelInstrumento>> = {
  'bisturi-piel-n22': { ...NADA, corta: 'piel' },
  'bisturi-profundo-n15': { ...NADA, corta: 'musculo' },
  electrobisturi: { ...NADA, corta: 'musculo', electro: true },
  'tijera-mayo': { ...NADA, corta: 'musculo', cortaHilo: 'corta' },
  // La Metzenbaum se usa de dos maneras: cortando, como cualquier tijera, o en disección roma (se elige en el panel). El hilo no
  // lo corta: le mella el filo (P-017 E15).
  'tijera-metzenbaum': { ...NADA, corta: 'musculo', roma: { maximoMm: ABERTURA_ROMA_DE_LA_METZENBAUM_MM }, cortaHilo: 'se-mella' },
  // La tijera de hilos solo corta hilo: no corta tejido, y por eso no traza (P-017 E15).
  'tijera-hilos': { ...NADA, cortaHilo: 'corta' },

  // Las pinzas hemostáticas (P-017 E15): pinzan lo que sangra y sirven de reparo de los hilos.
  'pinza-kelly': { ...NADA, hemostatica: 'kelly' },
  'pinza-mosquito': { ...NADA, hemostatica: 'mosquito' },
  'portaagujas-mayo-hegar': { ...NADA, montaLaAguja: true },
  // El cierre (P-017 E16): el extractor saca los corchetes y el drenaje se deja en el lecho. La corchetera es una sutura de
  // corchetes, y sale de su hilo (`sutura.ts`).
  'extractor-corchetes': { ...NADA, quitaCorchetes: true },
  'drenaje-redon': { ...NADA, drena: true },

  // Los de mano los sostiene un ayudante o el propio cirujano: abren poco y solo
  // mientras alguien los sujeta. Los autoestáticos se quedan abiertos con su trinquete.
  // El ancho de cada hoja y el brazo de cada autoestático, de su modelo: el rastrillo del Senn-Miller mide 22 mm de
  // lado a lado, la pala chica del Farabeuf 10, la del Hohmann 18; los rastrillos del Weitlaner y del Beckman-Adson,
  // 4,2 mm por diente más 2, cuelgan del eje a 52 y 70 mm más 2,6 de la barra; las puntas del Gelpi, a 60 más 3.
  'separador-senn-miller': { ...NADA, separa: { maximoMm: 22, autoestatico: false, anchoMm: 20 } },
  'separador-farabeuf': { ...NADA, separa: { maximoMm: 30, autoestatico: false, anchoMm: 10 } },
  // El Hohmann no se pone en la herida: se apoya en el borde del hueso y hace palanca sobre lo blando.
  'separador-hohmann': { ...NADA, separa: { maximoMm: 40, autoestatico: false, apoyoEnHueso: true, anchoMm: 18 } },
  'separador-gelpi': { ...NADA, separa: { maximoMm: 55, autoestatico: true, anchoMm: 5, brazoMm: 63 } },
  'separador-weitlaner': { ...NADA, separa: { maximoMm: 65, autoestatico: true, anchoMm: 16, brazoMm: 54.6 } },
  'separador-beckman-adson': { ...NADA, separa: { maximoMm: 90, autoestatico: true, anchoMm: 19, brazoMm: 72.6 } },

  // Las pinzas de disección: pellizcan la piel hacia arriba. Con dientes tensan; sin dientes, no.
  'pinza-diseccion-con-dientes': { ...NADA, pellizca: { conDientes: true } },
  'pinza-diseccion-sin-dientes': { ...NADA, pellizca: { conDientes: false } },

  // Las pinzas de reducción toman el hueso, no la piel: con ellas se lleva un fragmento a su sitio (P-003 E5).
  'pinza-reduccion-puntas': { ...NADA, reduce: { tipo: 'puntas' } },
  'pinza-reduccion-verbrugge': { ...NADA, reduce: { tipo: 'garra' } },
  'pinza-reduccion-bola': { ...NADA, reduce: { tipo: 'bola' } },

  // Periostio (P-005 E2)
  'elevador-freer': { ...NADA, eleva: { anchosMm: [3, 5] } },
  'periostotomo-lambotte': { ...NADA, eleva: { anchosMm: [6, 14] } },
  'periostotomo-farabeuf': { ...NADA, eleva: { anchosMm: [11, 15] } },

  // Modelado de placas (P-005 E1)
  'alicate-doblado': { ...NADA, modela: 'flexion' },
  'grifas-torsion': { ...NADA, modela: 'torsion' },
  'plantilla-aluminio': { ...NADA, modela: 'plantilla' },

  'aguja-kirschner': { ...NADA, perfora: { diametroMm: 1.6, avanceMmPorSegundo: 9, alambre: true } },
  // La del cortical de 1,5 (D-438).
  'broca-1-1': { ...NADA, perfora: { diametroMm: 1.1, avanceMmPorSegundo: 9 } },
  'broca-1-5': { ...NADA, perfora: { diametroMm: 1.5, avanceMmPorSegundo: 9 } },
  // La de los tornillos de 2,4 (D-300), que llegó con la placa volar de radio distal.
  'broca-1-8': { ...NADA, perfora: { diametroMm: 1.8, avanceMmPorSegundo: 9 } },
  'broca-2-0': { ...NADA, perfora: { diametroMm: 2.0, avanceMmPorSegundo: 9 } },
  'broca-2-5': { ...NADA, perfora: { diametroMm: 2.5, avanceMmPorSegundo: 9 } },
  // La del bloqueado LCP de 3,5 (D-300).
  'broca-2-8': { ...NADA, perfora: { diametroMm: 2.8, avanceMmPorSegundo: 9 } },
  'broca-3-2': { ...NADA, perfora: { diametroMm: 3.2, avanceMmPorSegundo: 9 } },
  'broca-3-5': { ...NADA, perfora: { diametroMm: 3.5, avanceMmPorSegundo: 9 } },
  // La del perno de bloqueo de 5,0 de un clavo y la del bloqueado de placa de 5,0 (D-438): no son la misma (D-300).
  'broca-4-2': { ...NADA, perfora: { diametroMm: 4.2, avanceMmPorSegundo: 8 } },
  'broca-4-3': { ...NADA, perfora: { diametroMm: 4.3, avanceMmPorSegundo: 8 } },
  'broca-4-5': { ...NADA, perfora: { diametroMm: 4.5, avanceMmPorSegundo: 8 } },
  // Tallan, no perforan (D-435): el avellanador baja despacio hasta su hombro y el machuelo va a mano, con mango en T.
  avellanador: { ...NADA, perfora: { diametroMm: 6, avanceMmPorSegundo: 1.5, talla: 'avellanado' } },
  'machuelo-3-5': { ...NADA, perfora: { diametroMm: 3.5, avanceMmPorSegundo: 2, talla: 'rosca' } },
  // Enclavado endomedular (P-005 E4). La fresa canulada ya no es una broca de 9 mm: se pasa por la guía y se sube de cabeza en cabeza.
  'punzon-iniciador': { ...NADA, enclava: 'entrada' },
  'guia-punta-oliva': { ...NADA, enclava: 'guia' },
  'dedo-reductor': { ...NADA, enclava: 'dedo' },
  'fresa-flexible': { ...NADA, enclava: 'fresa' },
  'tubo-intercambio': { ...NADA, enclava: 'tubo' },
  'arco-insercion': { ...NADA, enclava: 'arco' },
  // El PFNA (P-017 E11). El brazo de puntería es su arco: se monta en el clavo y guía. La hoja y su insertador hacen lo mismo, porque
  // la hoja entra montada en él.
  'brazo-punteria-pfna': { ...NADA, enclava: 'arco' },
  'aguja-guia-3-2': { ...NADA, enclava: 'guiaCefalica' },
  'broca-apertura-17': { ...NADA, enclava: 'apertura' },
  'medidor-guia-3-2': { ...NADA, enclava: 'medidorCefalico' },
  'broca-canulada-11': { ...NADA, enclava: 'abrirCortical' },
  'fresa-canulada-11': { ...NADA, enclava: 'fresaCefalica' },
  'hoja-helicoidal-pfna': { ...NADA, enclava: 'hoja' },
  'insertador-hoja-pfna': { ...NADA, enclava: 'hoja' },
  'clavo-pfna-240': { ...NADA, enclava: 'clavo' },
  // Injertos óseos (P-005 E7)
  'injerto-oseo-esponjoso': { ...NADA, injerta: 'esponjoso' },
  'injerto-oseo-tricortical': { ...NADA, injerta: 'estructural' },
  // Apretar los tornillos (P-005 E6)
  'destornillador-hexagonal': { ...NADA, atornilla: { tipo: 'destornillador' } },
  'destornillador-stardrive': { ...NADA, atornilla: { tipo: 'destornillador' } },
  'limitador-torque': { ...NADA, atornilla: { tipo: 'limitador', torqueNm: 1.5 } },
  // Uno por cabeza y uno por torque (D-439): la talla del destornillador la lee `destornilladorDelNombre`, y los N·m van aquí.
  'destornillador-stardrive-t8': { ...NADA, atornilla: { tipo: 'destornillador' } },
  'destornillador-stardrive-t25': { ...NADA, atornilla: { tipo: 'destornillador' } },
  'destornillador-hexagonal-3-5': { ...NADA, atornilla: { tipo: 'destornillador' } },
  'limitador-torque-0-8': { ...NADA, atornilla: { tipo: 'limitador', torqueNm: 0.8 } },
  'limitador-torque-4-0': { ...NADA, atornilla: { tipo: 'limitador', torqueNm: 4 } },
  martillo: { ...NADA, enclava: 'martillo' },
  'impactador-clavo': { ...NADA, enclava: 'impactador' },
  // La guía doble de la DCP (D-442): la de 2,5 de la LC-DCP 3,5 y la de 3,2 de la DCP 4,5.
  'guia-broca-doble-dcp': { ...NADA, guiaDeBroca: { calibreMm: 2.5 } },
  'guia-broca-doble-dcp-3-2': { ...NADA, guiaDeBroca: { calibreMm: 3.2 } },
  // La roscada de la LCP (E7): hasta entonces caía en la regla de «broca» y perforaba como una broca de 2,8.
  'guia-broca-roscada-lcp': { ...NADA, guiaRoscada: { calibreMm: 2.8 } },
  'guia-broca-roscada-lcp-4-3': { ...NADA, guiaRoscada: { calibreMm: 4.3 } },
  // La camisa y el motor (E8): hasta entonces no hacían nada.
  'camisa-proteccion-trocar': { ...NADA, camisa: true },
  'motor-quirurgico': { ...NADA, motor: true },
}

/** «Broca AO 2,5 mm» → 2.5. Sin número reconocible, 3 mm: un calibre intermedio razonable. */
export function diametroEnElNombre(nombre: string): number {
  const m = /(\d+(?:[.,]\d+)?)\s*mm/i.exec(nombre)
  if (!m) return 3
  const valor = Number(m[1].replace(',', '.'))
  return Number.isFinite(valor) && valor > 0 && valor < 20 ? valor : 3
}

export function comportamientoDelInstrumento(i: {
  slug?: string | null
  nombre: string
  icono?: string | null
}): ComportamientoDelInstrumento {
  const base = sinSutura(i)
  // Un hilo no corta, no separa ni perfora: si el instrumento ya hace algo, no es una sutura.
  if (base.corta || base.separa || base.perfora || base.pellizca || base.reduce || base.enclava || base.atornilla || base.injerta || base.guiaDeBroca || base.guiaRoscada || base.camisa || base.motor || base.hemostatica || base.cortaHilo || base.montaLaAguja || base.quitaCorchetes || base.drena) return base
  const coloca = quePuedeColocar(i)
  const mide = sirveParaMedir(i)
  // Una placa o un tornillo no se confunden con un hilo, aunque su nombre diga «de sutura».
  return { ...base, coloca, mide, sutura: coloca || mide ? null : hiloDelInstrumento(i) }
}

function sinSutura(i: { slug?: string | null; nombre: string; icono?: string | null }): ComportamientoDelInstrumento {
  const conocido = i.slug ? POR_SLUG[i.slug] : undefined
  if (conocido) return conocido

  // Un instrumento creado a mano: se reconoce por lo que dice su nombre. Es la
  // red de seguridad, no la regla; lo que el catálogo base trae va en la tabla.
  const nombre = i.nombre.toLowerCase()
  if (esElectrobisturi(i)) return { ...NADA, corta: 'musculo', electro: true }
  if (/metzenbaum/.test(nombre)) {
    return { ...NADA, corta: 'musculo', roma: { maximoMm: ABERTURA_ROMA_DE_LA_METZENBAUM_MM }, cortaHilo: 'se-mella' }
  }
  // Antes que la sutura: «tijera de hilos» dice «hilo», y sin esto se cosía con ella (P-017 E15).
  if (/tijera.*hilo/.test(nombre)) return { ...NADA, cortaHilo: 'corta' }
  if (/tijera.*mayo/.test(nombre)) return { ...NADA, corta: 'musculo', cortaHilo: 'corta' }
  if (/porta ?-?agujas/.test(nombre)) return { ...NADA, montaLaAguja: true }
  // Antes que la corchetera, que también dice «corchete» (P-017 E16). Con el corchete o la grapa en el nombre: un «extractor» a
  // secas es también el de tornillos o el de clavos, que no tienen nada que ver con la piel.
  if (/(extractor|quita ?-?|saca ?-?).*(corchet|grapa)/.test(nombre)) return { ...NADA, quitaCorchetes: true }
  if (/\bdren|redon\b/.test(nombre)) return { ...NADA, drena: true }
  if (/mosquito|halsted/.test(nombre)) return { ...NADA, hemostatica: 'mosquito' }
  if (/\bkelly\b|\bcrile\b|hemost[aá]tica/.test(nombre)) return { ...NADA, hemostatica: 'kelly' }
  if (/bistur/.test(nombre) || i.icono === 'bisturi') {
    return { ...NADA, corta: /piel|\b(10|11|20|21|22)\b/.test(nombre) ? 'piel' : 'musculo' }
  }
  // Las de reducción antes que las de disección: «pinza de reducción con puntas» no es una pinza con dientes.
  if (/pinza.*reducci|reducci.*pinza|weber|camar[oó]n|verbrugge/.test(nombre)) {
    return { ...NADA, reduce: { tipo: /bola/.test(nombre) ? 'bola' : /verbrugge|garra/.test(nombre) ? 'garra' : 'puntas' } }
  }
  if (/pinza de disecci|pinza.*adson|pinza.*dientes/.test(nombre) && !/reducci/.test(nombre)) {
    return { ...NADA, pellizca: { conDientes: /con dientes|dientes|adson|ratón|raton/.test(nombre) && !/sin dientes/.test(nombre) } }
  }
  if (/separador|retractor/.test(nombre)) {
    return {
      ...NADA,
      separa: {
        maximoMm: 30,
        autoestatico: /autoest|gelpi|weitlaner|beckman/.test(nombre),
        apoyoEnHueso: /hohmann/.test(nombre),
      },
    }
  }
  if (/kirschner/.test(nombre)) {
    const d = /(\d+(?:[.,]\d+)?)\s*mm/i.exec(nombre)
    return { ...NADA, perfora: { diametroMm: d ? Number(d[1].replace(',', '.')) : 1.6, avanceMmPorSegundo: 9, alambre: true } }
  }
  if (/pun[zc][oó]n (iniciador|de entrada)|\bawl\b/.test(nombre)) return { ...NADA, enclava: 'entrada' }
  // Lo del PFNA (P-017 E11), antes que la fresa canulada y la broca de las reglas generales: la de 11 «con camisa de fijación» abre el
  // túnel de la hoja y no es la fresa del canal, y la de 17 abre el fémur y no perfora un tornillo.
  // El medidor antes que la aguja: «Medidor para aguja guía de 3,2 mm» también dice «aguja guía de 3,2».
  if (/medidor.*aguja gu[ií]a/.test(nombre)) return { ...NADA, enclava: 'medidorCefalico' }
  if (/aguja gu[ií]a de 3[,.]2/.test(nombre)) return { ...NADA, enclava: 'guiaCefalica' }
  if (/broca canulada de 17|abrir el f[eé]mur/.test(nombre)) return { ...NADA, enclava: 'apertura' }
  if (/broca canulada.*hoja|broca canulada de 11/.test(nombre)) return { ...NADA, enclava: 'abrirCortical' }
  if (/fresa canulada de 11|fresa.*camisa de fijaci/.test(nombre)) return { ...NADA, enclava: 'fresaCefalica' }
  if (/hoja helicoidal|insertador de la hoja/.test(nombre)) return { ...NADA, enclava: 'hoja' }
  if (/brazo de punter[ií]a/.test(nombre)) return { ...NADA, enclava: 'arco' }
  if (/gu[ií]a de punta de oliva|punta de oliva/.test(nombre)) return { ...NADA, enclava: 'guia' }
  if (/dedo reductor/.test(nombre)) return { ...NADA, enclava: 'dedo' }
  if (/fresa.*(flexible|canulada)|(flexible|canulada).*fresa/.test(nombre)) return { ...NADA, enclava: 'fresa' }
  if (/tubo de intercambio/.test(nombre)) return { ...NADA, enclava: 'tubo' }
  if (/arco de inserci[oó]n/.test(nombre)) return { ...NADA, enclava: 'arco' }
  {
    const injerto = injertoDelNombre(i)
    if (injerto) return { ...NADA, injerta: injerto }
  }
  // La guía de la DCP antes que todo lo que dice «broca»: «Guía de broca doble DCP 3,2 / 4,5» no perfora (D-442). La roscada de la
  // LCP no lo es: es otra guía (E7).
  if (/gu[ií]a/.test(nombre) && /dcp|doble|neutr|de carga/.test(nombre) && !/roscad|lcp\b/.test(nombre)) return { ...NADA, guiaDeBroca: { calibreMm: calibreDeLaGuia(i.nombre) } }
  // Y la roscada (E7), por la misma razón: «Guía de broca roscada LCP 2,8» no perfora, se enrosca.
  if (/gu[ií]a/.test(nombre) && /roscad/.test(nombre)) return { ...NADA, guiaRoscada: { calibreMm: calibreDeLaGuiaRoscada(i.nombre) } }
  // La camisa con trocar y el motor (E8), por el nombre para una fila que no esté en la tabla. La camisa antes que la guía: su
  // nombre dice «con guía y trocar».
  if (/camisa/.test(nombre) && /trocar|protecci/.test(nombre)) return { ...NADA, camisa: true }
  if (/^motor\b|motor quir[uú]rgico|taladro/.test(nombre)) return { ...NADA, motor: true }
  if (/limitador de torque|torqu[ií]metro/.test(nombre)) return { ...NADA, atornilla: { tipo: 'limitador', torqueNm: torqueEnElNombre(i.nombre) } }
  if (/destornillador|atornillador/.test(nombre)) return { ...NADA, atornilla: { tipo: 'destornillador' } }
  if (/impactador/.test(nombre)) return { ...NADA, enclava: 'impactador' }
  if (/martillo/.test(nombre)) return { ...NADA, enclava: 'martillo' }
  // Un clavo endomedular se reconoce por sus medidas («Clavo tibial 9 × 330 mm»): es el implante que se mete por el canal.
  if (/^clavo/.test(nombre) && medidasDelClavoEnElNombre(i.nombre)) return { ...NADA, enclava: 'clavo' }
  if (/freer/.test(nombre)) return { ...NADA, eleva: { anchosMm: [3, 5] } }
  if (/periost[oó]tomo|elevador de periostio|lambotte/.test(nombre)) return { ...NADA, eleva: { anchosMm: [6, 14] } }
  if (/alicate.*dobla|dobla.*alicate|doblador/.test(nombre)) return { ...NADA, modela: 'flexion' }
  if (/grifa|bending iron|torsi[oó]n/.test(nombre) && !/limitador/.test(nombre)) return { ...NADA, modela: 'torsion' }
  if (/plantilla.*(aluminio|maleable)|maleable/.test(nombre)) return { ...NADA, modela: 'plantilla' }
  // Antes que la broca: un «avellanador para broca de 3,5» no es una broca (D-435).
  if (/avellanador|countersink/.test(nombre)) return { ...NADA, perfora: { diametroMm: 6, avanceMmPorSegundo: 1.5, talla: 'avellanado' } }
  if (/machuelo/.test(nombre)) return { ...NADA, perfora: { diametroMm: diametroEnElNombre(i.nombre), avanceMmPorSegundo: 2, talla: 'rosca' } }
  if (/broca/.test(nombre)) {
    return { ...NADA, perfora: { diametroMm: diametroEnElNombre(i.nombre), avanceMmPorSegundo: 9 } }
  }
  return NADA
}

/**
 * Lo que se le dice al residente sobre el uso de cada instrumento, tal como lo
 * cuenta el traumatólogo (Cristóbal): el orden del abordaje y qué hace cada cosa
 * con el tejido. Es la guía que acompaña al instrumento en la mano; la
 * `descripcion` del catálogo dice qué es, esto dice **cómo se usa en el abordaje**.
 *
 * Va aquí y no en el catálogo porque lo editable del catálogo es lo que el panel
 * deja tocar, y esto es una regla del simulador: si un editor reescribe la
 * descripción de «Pinza de disección», la secuencia del abordaje no debe
 * desaparecer con ella.
 */
export function guiaDelInstrumento(i: { slug?: string | null; nombre: string; icono?: string | null }): string | null {
  const que = comportamientoDelInstrumento(i)
  if (que.electro) {
    return 'Una vez tomados los bordes de la piel con las pinzas, ya no se usa el bisturí de piel: se sigue con bisturí profundo o con electrobisturí. En sitios más vascularizados se usa en modo coagulación (azul, COAG); para cortar, modo corte (amarillo, CUT). La potencia se gradúa en vatios, de 0 a 100.'
  }
  if (que.corta === 'piel') {
    return 'Solo la primera incisión, la de la piel, se hace con bisturí de piel. Después se toman los bordes con pinzas y se sigue con bisturí profundo o electrobisturí.'
  }
  if (que.roma) {
    return 'La Metzenbaum se usa de dos maneras. Para cortar, como cualquier tijera: se traza la incisión. Para la disección roma —cuando se quiere ir con cuidado por haber estructuras delicadas— se elige «Disección roma»: se apoya la punta cerrada en el tejido con un clic, se abren las ramas arrastrando con el botón derecho hacia arriba y el plano se separa por tensión, no por corte; después se avanza (otro clic más allá) y se vuelve a abrir, y así se va avanzando.'
  }
  if (que.corta === 'musculo') {
    return 'Bajo la piel aparece la fascia, una lámina rosada que envuelve a los músculos como un estuche. En un caso que la trae, el primer trazo profundo corta la fascia y el segundo llega al músculo: sin abrirla no se entra. Se corta con bisturí profundo o electrobisturí, y después se va separando hasta llegar al hueso.'
  }
  if (que.reduce) {
    return 'La pinza de reducción toma el hueso: con ella en la mano, un clic en un trozo la deja agarrándolo. Después se mueve el trozo con el menú Trasladar · Angular · Rotar, o arrastrándolo, mirando la fluoroscopia, y la pinza va con él hasta que se la suelta: un clic en ella abre su menú. Hace falta que el abordaje llegue hasta el hueso.'
  }
  if (que.pellizca) {
    return que.pellizca.conDientes
      ? 'Las pinzas de Adson van de a dos, una frente a la otra: un clic las coloca a los dos lados de la incisión (una la toma quien opera y la otra el ayudante) y pellizcan la piel hacia arriba. Arrastrando con el botón derecho, hacia arriba las separa y hacia abajo las junta, tirando de los bordes; con Mayúsculas, el arrastre abre o cierra las mandíbulas. Así se da tensión para cortar la piel por completo.'
      : 'La pinza sin dientes toma tejidos delicados sin lesionarlos. Sobre la piel resbala, y para sostenerla hay que apretar tanto que aplasta el borde: la piel se toma con la de dientes. Donde sí va es en los puntos que sangran del borde de la piel: un clic sobre uno lo toma, y el electrobisturí en coagulación lo cierra tocando la pinza, sin quemar la dermis.'
  }
  if (que.hemostatica) {
    return que.hemostatica === 'mosquito'
      ? 'El mosquito pinza los vasos de la grasa que sangran: un clic sobre el punto lo cierra con su punta fina, sin tomar de más, y queda puesto. Después se toca la pinza con el electrobisturí en coagulación y el vaso queda sellado. Sobre el cabo de un nudo, la pinza es el reparo que lo sostiene; otro clic la quita.'
      : 'El Kelly pinza los vasos gruesos, como la perforante que sube de la fascia: un clic sobre el punto lo cierra y queda puesto, y después se toca la pinza con el electrobisturí en coagulación. Para un vaso fino de la grasa toma demasiado tejido: ahí va el mosquito. Sobre el cabo de un nudo, el Kelly es el reparo que lo sostiene; otro clic lo quita.'
  }
  if (que.cortaHilo === 'corta' && !que.corta) {
    return 'La tijera de hilos corta los cabos de la sutura: un clic sobre los cabos de un nudo los deja al largo que pide su hilo (el nailon de la piel, a 5 mm, para poder sacarlo; el Vicryl, a 3). No corta tejido.'
  }
  if (que.montaLaAguja) {
    return 'El portaagujas no se usa solo: sostiene la aguja de la sutura. Coja el hilo y la consola lo da montado en el portaagujas, tomado a un tercio de su engaste.'
  }
  if (que.sutura?.tipo === 'corchete') {
    return 'La corchetera cierra la piel con corchetes: un clic sobre la herida pone uno a caballo de los dos labios, perpendicular a ella y con la flecha de la nariz sobre la línea del corte. Antes de cada disparo el ayudante evierte los bordes con dos pinzas de dientes: sin evertir, el corchete los mete hacia dentro. Se avanza de una punta a la otra, cada 5 a 10 mm. Trae 35 corchetes.'
  }
  if (que.quitaCorchetes) {
    return 'El extractor saca los corchetes uno a uno: un clic sobre un corchete mete la zapata bajo el centro de su puente, y al apretar la hoja lo dobla en «M» y las patas salen solas. Se aprieta sin tirar hacia arriba. La herida se abre donde estaba, y se puede volver a cerrar.'
  }
  if (que.drena) {
    return 'El drenaje de Redon se deja en el lecho antes de cerrar la fascia. Primer clic: en el fondo de la herida abierta, donde irá la punta perforada. Segundo clic: en la piel, a un lado y a 1 cm o más de la incisión, donde el trocar sale por una contraabertura. Todos los agujeros quedan bajo la piel. Después se cierra encima sin tomar el tubo con ninguna puntada.'
  }
  if (que.perfora?.talla === 'avellanado') {
    return 'El avellanador es para el tornillo sin placa: marque la trayectoria, perfórela (en tracción, el deslizamiento de 3,5 en la cortical cercana y la de 2,5 en la lejana) y entonces apunte a ella con el avellanador. Baja por el agujero hasta su hombro y talla el asiento de la cabeza. Después se mide: la cabeza apoyará en el fondo del asiento.'
  }
  if (que.perfora?.talla === 'rosca') {
    return 'El machuelo rosca el agujero que dejó la broca de 2,5, a mano y hasta atravesar la cortical lejana: apunte al agujero perforado (de la placa o de la trayectoria) y métalo arrastrando con el botón derecho hacia arriba. No cambia el calibre del agujero. El cortical de 3,5 es autorroscante: en cortical densa, la rosca tallada lo deja entrar con menos torque.'
  }
  if (que.separa?.apoyoEnHueso) {
    return 'El Hohmann se apoya en el borde del hueso: haga clic sobre el hueso y retrae las partes blandas de ese lado. Se abre arrastrando con el botón derecho hacia arriba, o con la barra.'
  }
  if (que.separa?.autoestatico) {
    return 'Autoestático: se clava a los dos lados de la herida y se queda abierto solo, con su trinquete. Haga clic en el punto de la incisión donde quiere ponerlo y ábralo arrastrando con el botón derecho hacia arriba, o con la barra.'
  }
  if (que.separa) {
    return 'Una vez tomados los bordes y con el bisturí profundo, se meten los separadores y se llega a un plano más profundo. El Farabeuf y el Senn-Miller empujan la piel hacia un lado y hacia el otro, y se usan en pareja: uno por borde, con el mango hacia fuera de la herida. Elija el plano —piel o músculo— y haga clic en la incisión: con «En pareja» (lo normal) un clic pone las dos hojas; apagado, una por clic, junto al borde que quiere sostener. Ábralos arrastrando con el botón derecho hacia arriba (con Mayúsculas, solo la hoja elegida) o con la barra. Para cambiar uno de sitio, haga clic sobre él y otro clic donde quiere dejarlo (Esc lo devuelve). Para separar el músculo, baje al músculo un separador que ya esté puesto.'
  }
  return null
}
