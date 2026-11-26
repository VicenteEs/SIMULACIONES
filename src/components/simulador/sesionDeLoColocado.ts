import * as THREE from 'three'
import { aplicarEntorno, prepararHerramienta, type HerramientaCargada } from '@/instrumental/herramienta3d'
import { cargarModeloDelInstrumento } from '@/instrumental/cargarModelo'
import type { EjeLargo } from '@/lib/reduccion'
import type { EstadoDelAgujero, TornilloPuesto } from '@/lib/fijacion'
import type { EstadoDelOrificio } from '@/lib/pernoDelClavo'
import type { ContornoDeLaPlaca } from '@/lib/contornoDeLaPlaca'
import type { RangosDelAjuste } from '@/lib/ejesAnatomicos'
import type { Huella } from '@/lib/periostio'
import type { AjustesDeInstrumento } from '@/instrumental/modelo'
import type { PerforacionDeLaTrayectoria, CompresionTotal } from '@/lib/compresion'
import type { ExtremoDeLaGuia } from '@/lib/guiaDeBrocaDcp'
import type { CruceDelDrenaje } from '@/lib/drenaje'
import { ajustarPlaca, clonarConRecursos, colocarPlaca, crearImplantes } from './implantesEnLaEscena'
import { cambiarLaGuia, colocarElClavo, colocarElDedo, colocarLaGuia, crearEnclavado, istmoDelHueso, medirElCanal, ponerElCanal, ponerLaEntrada } from './enclavadoEnLaEscena'
import { colocarInstrumento } from './exposicionEnLaEscena'
import { abrirElFemur, actualizarLaCefalica, crearLaGuiaCefalica, crearLaHoja, medirLaEntradaEnElFemur } from './caderaEnLaEscena'
import { colocarBloque, crearInjerto, MAXIMO_DE_TROZOS } from './injertoEnLaEscena'
import { reponerHuellas, crearPeriostio } from './periostioEnLaEscena'
import { caminoBajoLaPiel, colocarElDrenaje } from './drenajeEnLaEscena'
import { moldearLaPlantilla } from './plantillaEnLaEscena'
import type { Taller } from './LienzoQuirurgico'

/**
 * Todo lo que el residente pone en el paciente sobrevive a recargar la página (petición del dueño: «quiero que todo sobreviva a la recarga»).
 *
 * `serializarSesion` ya guardaba lo cortado, cosido y separado en `sessionStorage`. Faltaba **lo colocado sobre el hueso**: la placa y sus orificios perforados y medidos, los
 * tornillos (de placa, de trayectoria y de bloqueo del clavo, con cómo se apretaron), las agujas de Kirschner, el periostio despegado, el enclavado entero (entrada, guía, fresado,
 * clavo, arco, bloqueos), los injertos, los hoyos de las brocas, la trayectoria de dos clics y dónde quedó el fragmento reducido y los demás trozos movidos.
 *
 * Se guardan **transformaciones y medidas, no geometría**: la posición, el giro y la escala de cada pieza colocada, y los números con que se juzgó. Al volver se vuelve a cargar el
 * modelo de cada instrumento por su dirección y se le aplica lo guardado. Es una cuenta por cada cosa, y no una copia de la escena.
 *
 * Desde P-018 U6 vuelven también las cuatro cosas de P-017 que se perdían: la guía de broca (la doble de la DCP o la roscada de la LCP) puesta
 * en un agujero, la camisa puesta en el hueso, el drenaje en la herida y la plantilla de aluminio moldeada. Las cuatro eran «al recargar, hay
 * que volver a ponerla», y el drenaje no se podía: con la fascia cerrada encima ya no hay lecho donde ponerlo.
 */

type V3 = [number, number, number]
type Q4 = [number, number, number, number]
interface Transformacion {
  p: V3
  q: Q4
  s: V3
}
interface PoseDelNodo {
  p: V3
  r: V3
}

export interface LoColocadoGuardado {
  v: 1
  fragmento?: PoseDelNodo
  piezas?: { nombre: string; origen: PoseDelNodo; actual: PoseDelNodo }[]
  compresion?: CompresionTotal
  desviaciones?: [number, number][]
  siguienteTornilloLibre?: number
  limitadorNm?: number | null
  placa?: {
    url: string
    nombre: string
    agujerosMm: [number, number][]
    agujerosDelModelo: boolean
    orificios: number | null
    punto: V3
    normal: V3
    ejeDelHueso: V3
    contorno?: ContornoDeLaPlaca
    ajuste: { largoMm: number; ladoMm: number; giroGrados: number }
    fijada: boolean
    /** Si ya se corrió al perforar sin sujetarla (P-017 E13): sin esto, al recargar se volvería a correr con la broca siguiente. */
    seCorrioAlPerforar?: boolean
    rangos?: RangosDelAjuste
    sentidoDelLado?: 1 | -1 | 0
    agujeros: [number, EstadoDelAgujero][]
  }
  tornillos?: { id: number; url: string; datos: TornilloPuesto; t: Transformacion }[]
  agujeros?: { radio: number; largo: number; t: Transformacion }[]
  alambres?: { radio: number; largo: number; t: Transformacion; profundidadMm: number; salidaPorLaOpuestaMm: number }[]
  trayectoria?: {
    entrada: V3
    salida: V3
    haciaDentro: V3
    estado: EstadoDelAgujero
    largoMm: number
    anguloConElEje: number
    perforaciones: PerforacionDeLaTrayectoria[]
    /** Ya recibió su tornillo (D-437): sin esto, la secuencia restaurada volvía a pedir el tornillo que ya estaba puesto. */
    atornillada?: boolean
  }
  periostio?: Huella[]
  enclavado?: {
    entrada?: { punto: V3; normal: V3; proximal: string; distal: string | null }
    guia?: { avanceMm: number; atascada: boolean; aviso: string | null }
    cabezasMm: number[]
    dedoPuesto: boolean
    /** El modelo del dedo puesto (P-017 E13). Las sesiones de antes no lo traen: el dedo ayuda a la guía, pero no se ve. */
    dedoModelo?: { url: string; ajustes: AjustesDeInstrumento | null }
    guiaCambiada: boolean
    arcoMontado: boolean
    /** El impactador enroscado en el arco (P-017 E9). Las sesiones de antes no lo traen: sin él, no está. */
    impactadorMontado?: boolean
    /** Lo brocado y medido en cada orificio del clavo (P-017 E10), por su nombre. */
    orificios?: [string, EstadoDelOrificio][]
    clavo?: { diametroMm: number; largoMm: number; nombre: string; avanceMm: number; golpes: number; avisoDelGolpe: string | null }
    bloqueos: { orificio: string; zona: 'proximal' | 'distal'; tornilloId: number; punteria: 'acierta' | 'roza' | 'falla'; bloquea: boolean }[]
    /**
     * Lo del PFNA (P-017 E11): el giro del clavo, el fémur abierto con la de 17 y lo del cuello. Las sesiones de antes no lo traen,
     * y sin ello el clavo queda sin girar y sin nada en el cuello.
     */
    versionGrados?: number
    apertura?: boolean
    cefalica?: {
      guiaMm: number | null
      lecturaMm: number | null
      corticalAbierta: boolean
      fresadoMm: number | null
      hoja: { largoMm: number; bloqueada: boolean } | null
      guiaRetirada: boolean
    }
  }
  injerto?: {
    esponjosoCc: number
    trozos: number[]
    bloque?: { centro: V3; eje: V3; largoMm: number }
  }
  /** La guía puesta en un agujero de la placa (P-017 E6 y E7): sin el modelo, se repone igual y la broca la sigue. */
  guia?: { indice: number; extremo: ExtremoDeLaGuia | 'roscada'; calibreMm: number | null; url?: string; t?: Transformacion }
  camisa?: {
    entrada: V3
    dirEntra: V3
    salida: V3
    anguloConElEje: number
    agujero?: number
    orificio?: string
    tejidoMm: number | null
    url?: string
    t?: Transformacion
  }
  /** El drenaje (P-017 E16): sus tres puntos, la piel en la salida y lo que se juzgó. El camino entre ellos se rehace igual. */
  drenaje?: {
    punta: V3
    cruce: V3
    salida: V3
    normal: V3
    fuera: V3
    perforadoDentroMm: number
    recorteMm: number
    salidaALaLineaMm: number
    cruces: CruceDelDrenaje[]
  }
  /** La plantilla de aluminio (P-017 E14): dónde se apretó y con qué modelo. Se vuelve a moldear ahí. */
  plantilla?: { url: string; punto: V3; normal: V3 }
}

const redondear = (n: number) => Math.round(n * 1e6) / 1e6
const v3 = (v: THREE.Vector3): V3 => [redondear(v.x), redondear(v.y), redondear(v.z)]
const euler = (e: THREE.Euler): V3 => [redondear(e.x), redondear(e.y), redondear(e.z)]
const transformacion = (o: THREE.Object3D): Transformacion => ({
  p: v3(o.position),
  q: [redondear(o.quaternion.x), redondear(o.quaternion.y), redondear(o.quaternion.z), redondear(o.quaternion.w)],
  s: v3(o.scale),
})
const aplicarTransformacion = (o: THREE.Object3D, t: Transformacion) => {
  o.position.set(...t.p)
  o.quaternion.set(...t.q)
  o.scale.set(...t.s)
}
const vector = (a: V3) => new THREE.Vector3(a[0], a[1], a[2])

/** Los trozos de injerto y las huellas del periostio son miles de números que no cambian entre una lectura y la siguiente: se guardan en texto una vez por cantidad. */
let cacheDeTrozos: { cuenta: number; cc: number; datos: number[] } | null = null
let cacheDeHuellas: { cuenta: number; datos: Huella[] } | null = null

/**
 * Lo colocado sobre el paciente, en el formato de `sessionStorage`; `''` si no hay nada que recordar. Se llama cada pocos cientos de milisegundos, así que lo caro
 * (los trozos de injerto, las huellas) se reutiliza mientras no cambie su cantidad.
 */
export function serializarLoColocado(t: Taller): string {
  const imp = t.implantes
  const placa = imp?.placa
  const tornillos = [...(imp?.tornillos.entries() ?? [])].filter(([, x]) => x.url)
  const agujeros = t.agujeros ?? []
  const alambres = t.alambres ?? []
  const periostio = t.periostio && t.periostio.huellas.length > 0 ? t.periostio : null
  const e = t.enclavado
  const hayEnclavado = !!e && (!!e.entrada || e.arcoMontado || e.dedoPuesto)
  const inj = t.injerto && (t.injerto.esponjosoCc > 0 || t.injerto.bloque) ? t.injerto : null
  const piezasMovidas = [...(t.origenesDePiezas?.entries() ?? [])].filter(
    ([pieza, origen]) => pieza.position.distanceToSquared(origen.posicion) > 1e-12 || Math.abs(pieza.rotation.x - origen.rotacion.x) + Math.abs(pieza.rotation.y - origen.rotacion.y) + Math.abs(pieza.rotation.z - origen.rotacion.z) > 1e-9,
  )
  const fragmentoMovido =
    !!t.fragmento && !!t.origenDelFragmento &&
    (t.fragmento.position.distanceToSquared(t.origenDelFragmento.posicion) > 1e-12 ||
      Math.abs(t.fragmento.rotation.x - t.origenDelFragmento.rotacion.x) + Math.abs(t.fragmento.rotation.y - t.origenDelFragmento.rotacion.y) + Math.abs(t.fragmento.rotation.z - t.origenDelFragmento.rotacion.z) > 1e-9)

  const guia = t.guiaEnElAgujero
  const camisa = t.camisaPuesta
  const drenaje = t.drenaje
  const plantilla = t.plantilla?.apretada
  const hayAlgo =
    !!placa || tornillos.length > 0 || agujeros.length > 0 || alambres.length > 0 || !!periostio || hayEnclavado || !!inj || !!t.trayectoriaDelTornillo ||
    piezasMovidas.length > 0 || fragmentoMovido || !!t.limitadorNm || !!guia || !!camisa || !!drenaje || !!plantilla
  if (!hayAlgo) return ''

  const datos: LoColocadoGuardado = { v: 1 }
  if (t.fragmento) datos.fragmento = { p: v3(t.fragmento.position), r: euler(t.fragmento.rotation) }
  if (piezasMovidas.length > 0) {
    datos.piezas = piezasMovidas.map(([pieza, origen]) => ({
      nombre: pieza.name,
      origen: { p: v3(origen.posicion), r: euler(origen.rotacion) },
      actual: { p: v3(pieza.position), r: euler(pieza.rotation) },
    }))
  }
  if (t.compresion && t.compresion.mm > 0) datos.compresion = { mm: t.compresion.mm, tecnicas: [...t.compresion.tecnicas] }
  if (t.desviaciones && t.desviaciones.size > 0) datos.desviaciones = [...t.desviaciones.entries()]
  const siguiente = (t as { siguienteTornilloLibre?: number }).siguienteTornilloLibre
  if (siguiente !== undefined) datos.siguienteTornilloLibre = siguiente
  if (t.limitadorNm) datos.limitadorNm = t.limitadorNm

  if (placa && placa.url) {
    datos.placa = {
      url: placa.url,
      nombre: placa.nombre,
      agujerosMm: placa.agujerosMm,
      agujerosDelModelo: placa.agujerosDelModelo,
      orificios: placa.orificiosEscritos ?? null,
      punto: v3(placa.anclaje.punto),
      normal: v3(placa.anclaje.normal),
      ejeDelHueso: v3(placa.anclaje.ejeDelHueso),
      contorno: placa.contorno?.contorno,
      ajuste: { ...placa.ajuste },
      fijada: placa.fijada,
      ...(placa.seCorrioAlPerforar ? { seCorrioAlPerforar: true } : {}),
      rangos: placa.rangos,
      sentidoDelLado: placa.sentidoDelLado,
      agujeros: [...placa.agujeros.entries()],
    }
  }
  if (tornillos.length > 0) {
    datos.tornillos = tornillos.map(([id, x]) => ({ id, url: x.url as string, datos: { ...x.datos }, t: transformacion(x.grupo) }))
  }
  const cilindro = (m: THREE.Mesh) => {
    const g = m.geometry as THREE.CylinderGeometry
    return { radio: g.parameters.radiusTop, largo: g.parameters.height, t: transformacion(m) }
  }
  if (agujeros.length > 0) datos.agujeros = agujeros.map(cilindro)
  if (alambres.length > 0) datos.alambres = alambres.map((a) => ({ ...cilindro(a.malla), profundidadMm: a.profundidadMm, salidaPorLaOpuestaMm: a.salidaPorLaOpuestaMm }))
  const tray = t.trayectoriaDelTornillo
  if (tray) {
    datos.trayectoria = {
      entrada: v3(tray.entrada),
      salida: v3(tray.salida),
      haciaDentro: v3(tray.haciaDentro),
      estado: tray.estado,
      largoMm: tray.largoMm,
      anguloConElEje: tray.anguloConElEje,
      perforaciones: [...tray.perforaciones],
      ...(tray.atornillada ? { atornillada: true } : {}),
    }
  }
  if (periostio) {
    if (!cacheDeHuellas || cacheDeHuellas.cuenta !== periostio.huellas.length) {
      cacheDeHuellas = { cuenta: periostio.huellas.length, datos: periostio.huellas.map((h) => ({ ...h })) }
    }
    datos.periostio = cacheDeHuellas.datos
  }
  if (e && hayEnclavado) {
    datos.enclavado = {
      entrada: e.entrada
        ? { punto: v3(e.entrada.canal.origen), normal: v3(e.entrada.normal), proximal: e.entrada.proximal.name, distal: e.entrada.distal?.name ?? null }
        : undefined,
      guia: e.guia ? { avanceMm: e.guia.avanceMm, atascada: e.guia.atascada, aviso: e.guia.aviso } : undefined,
      cabezasMm: [...e.cabezasMm],
      dedoPuesto: e.dedoPuesto,
      ...(e.dedoPuesto && e.dedoModelo ? { dedoModelo: { url: e.dedoModelo.url, ajustes: e.dedoModelo.ajustes } } : {}),
      guiaCambiada: e.guiaCambiada,
      arcoMontado: e.arcoMontado,
      ...(e.impactadorMontado ? { impactadorMontado: true } : {}),
      ...(e.orificios.size ? { orificios: [...e.orificios] } : {}),
      clavo: e.clavo
        ? { diametroMm: e.clavo.diametroMm, largoMm: e.clavo.largoMm, nombre: e.clavo.nombre, avanceMm: e.clavo.avanceMm, golpes: e.clavo.golpes, avisoDelGolpe: e.clavo.avisoDelGolpe }
        : undefined,
      bloqueos: e.bloqueos.map((b) => ({ ...b })),
      ...(e.versionGrados ? { versionGrados: e.versionGrados } : {}),
      ...(e.apertura ? { apertura: true } : {}),
      ...(e.cefalica.guia || e.cefalica.hoja || e.cefalica.medida
        ? {
            cefalica: {
              guiaMm: e.cefalica.guia?.avanceMm ?? null,
              lecturaMm: e.cefalica.medida?.lecturaMm ?? null,
              corticalAbierta: e.cefalica.corticalAbierta,
              fresadoMm: e.cefalica.fresadoMm,
              hoja: e.cefalica.hoja ? { largoMm: e.cefalica.hoja.largoMm, bloqueada: e.cefalica.hoja.bloqueada } : null,
              guiaRetirada: e.cefalica.guiaRetirada,
            },
          }
        : {}),
    }
  }
  if (inj) {
    if (!cacheDeTrozos || cacheDeTrozos.cuenta !== inj.cuenta) {
      cacheDeTrozos = { cuenta: inj.cuenta, cc: inj.esponjosoCc, datos: Array.from(inj.trozos.instanceMatrix.array.slice(0, inj.cuenta * 16), redondear) }
    }
    const eje = new THREE.Vector3(0, 1, 0)
    datos.injerto = {
      esponjosoCc: inj.esponjosoCc,
      trozos: cacheDeTrozos.datos,
      bloque: inj.bloque ? { centro: v3(inj.bloque.malla.position), eje: v3(eje.applyQuaternion(inj.bloque.malla.quaternion)), largoMm: inj.bloque.largoMm } : undefined,
    }
  }
  if (guia) {
    datos.guia = {
      indice: guia.indice,
      extremo: guia.extremo,
      calibreMm: guia.calibreMm,
      ...(guia.url && guia.modelo ? { url: guia.url, t: transformacion(guia.modelo) } : {}),
    }
  }
  if (camisa) {
    datos.camisa = {
      entrada: v3(camisa.entrada),
      dirEntra: v3(camisa.dirEntra),
      salida: v3(camisa.salida),
      anguloConElEje: camisa.anguloConElEje,
      ...(camisa.agujero !== undefined ? { agujero: camisa.agujero } : {}),
      ...(camisa.orificio ? { orificio: camisa.orificio } : {}),
      tejidoMm: camisa.tejidoMm,
      ...(camisa.url && camisa.modelo ? { url: camisa.url, t: transformacion(camisa.modelo) } : {}),
    }
  }
  if (drenaje) {
    datos.drenaje = {
      punta: v3(drenaje.punta),
      cruce: v3(drenaje.cruce),
      salida: v3(drenaje.salida),
      normal: v3(drenaje.normal),
      fuera: v3(drenaje.fuera),
      perforadoDentroMm: drenaje.perforadoDentroMm,
      recorteMm: drenaje.recorteMm,
      salidaALaLineaMm: drenaje.salidaALaLineaMm,
      cruces: drenaje.cruces.map((c) => ({ ...c })),
    }
  }
  if (plantilla) datos.plantilla = { url: plantilla.url, punto: v3(plantilla.punto), normal: v3(plantilla.normal) }
  return JSON.stringify(datos)
}

function cargarPlantilla(url: string, escala: number, entorno: THREE.Texture | null): Promise<HerramientaCargada | null> {
  return new Promise((resolver) => {
    // La placa a medida (P-008 E3) se guarda con su dirección como cualquier otra, y al volver se genera igual.
    cargarModeloDelInstrumento(
      url,
      (modelo) => {
        const h = prepararHerramienta(modelo)
        h.raiz.scale.setScalar(escala)
        h.raiz.visible = false
        aplicarEntorno(h, entorno)
        resolver(h)
      },
      () => resolver(null),
    )
  })
}

export interface ContextoDeLaRestauracion {
  t: Taller
  /** Una unidad del mundo mide esto en mm. */
  milimetrosPorUnidad: number
  ejeLargo: EjeLargo
  /** Las mallas de hueso visibles, para asentar la placa. */
  huesos: () => THREE.Object3D[]
  /** Falso si el lienzo se desmontó mientras tanto: se deja de poner cosas en una escena que ya no existe. */
  vivo: () => boolean
}

/**
 * Vuelve a poner en la escena lo guardado. Lo que no necesita modelos de instrumento (el fragmento, los hoyos, el periostio, el enclavado, los injertos) se pone en el acto; la placa y los tornillos
 * esperan a que se abran sus modelos. Devuelve `true` si había algo que restaurar.
 */
export async function restaurarLoColocado(texto: string, c: ContextoDeLaRestauracion): Promise<boolean> {
  let g: LoColocadoGuardado
  try {
    g = JSON.parse(texto) as LoColocadoGuardado
  } catch {
    return false
  }
  if (!g || g.v !== 1) return false
  const { t } = c
  const escena = t.escena
  if (!escena || !t.raiz) return false
  const mm = c.milimetrosPorUnidad
  const buscar = (nombre: string) => escena.getObjectByName(nombre) ?? null

  // --- dónde quedó el fragmento y los demás trozos --------------------------------------------------------------
  if (g.fragmento && t.fragmento) {
    t.fragmento.position.set(...g.fragmento.p)
    t.fragmento.rotation.set(...g.fragmento.r)
  }
  for (const q of g.piezas ?? []) {
    const pieza = buscar(q.nombre)
    if (!pieza) continue
    ;(t.origenesDePiezas ??= new Map()).set(pieza, { posicion: vector(q.origen.p), rotacion: new THREE.Euler(...q.origen.r) })
    pieza.position.set(...q.actual.p)
    pieza.rotation.set(...q.actual.r)
  }
  if (g.compresion) t.compresion = { mm: g.compresion.mm, tecnicas: [...g.compresion.tecnicas] } as CompresionTotal
  if (g.desviaciones) t.desviaciones = new Map(g.desviaciones)
  if (g.siguienteTornilloLibre !== undefined) (t as { siguienteTornilloLibre?: number }).siguienteTornilloLibre = g.siguienteTornilloLibre
  if (g.limitadorNm) t.limitadorNm = g.limitadorNm
  escena.updateMatrixWorld(true)

  // --- los hoyos de las brocas y las agujas de Kirschner ----------------------------------------------------------
  for (const a of g.agujeros ?? []) {
    const malla = new THREE.Mesh(new THREE.CylinderGeometry(a.radio, a.radio, a.largo, 16, 1, false), new THREE.MeshBasicMaterial({ color: 0x120909 }))
    aplicarTransformacion(malla, a.t)
    malla.raycast = () => {}
    malla.userData.agujero = true
    escena.add(malla)
    ;(t.agujeros ??= []).push(malla)
  }
  for (const a of g.alambres ?? []) {
    const malla = new THREE.Mesh(
      new THREE.CylinderGeometry(a.radio, a.radio, a.largo, 10, 1, false),
      new THREE.MeshStandardMaterial({ color: 0xcfd3d8, metalness: 0.85, roughness: 0.3 }),
    )
    aplicarTransformacion(malla, a.t)
    malla.raycast = () => {}
    malla.name = 'alambre-de-kirschner'
    escena.add(malla)
    ;(t.alambres ??= []).push({ malla, profundidadMm: a.profundidadMm, salidaPorLaOpuestaMm: a.salidaPorLaOpuestaMm })
  }

  // --- la trayectoria de dos clics ---------------------------------------------------------------------------------
  if (g.trayectoria) {
    const q = g.trayectoria
    const linea = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([vector(q.entrada), vector(q.salida)]),
      new THREE.LineBasicMaterial({ color: 0xffd34d, depthTest: false, transparent: true }),
    )
    linea.renderOrder = 998
    linea.raycast = () => {}
    linea.userData.deInterfaz = true
    escena.add(linea)
    t.trayectoriaDelTornillo = {
      entrada: vector(q.entrada),
      salida: vector(q.salida),
      haciaDentro: vector(q.haciaDentro),
      linea,
      estado: q.estado,
      largoMm: q.largoMm,
      anguloConElEje: q.anguloConElEje,
      perforaciones: [...q.perforaciones],
      ...(q.atornillada ? { atornillada: true } : {}),
    }
  }

  // --- el periostio despegado ----------------------------------------------------------------------------------------
  if (g.periostio && g.periostio.length > 0) {
    t.periostio ??= crearPeriostio(escena)
    reponerHuellas(t.periostio, g.periostio, mm)
  }

  // --- los injertos ----------------------------------------------------------------------------------------------------
  if (g.injerto) {
    const inj = (t.injerto ??= crearInjerto(escena))
    const cuenta = Math.min(MAXIMO_DE_TROZOS, Math.floor(g.injerto.trozos.length / 16))
    inj.trozos.instanceMatrix.array.set(g.injerto.trozos.slice(0, cuenta * 16))
    inj.cuenta = cuenta
    inj.trozos.count = cuenta
    inj.trozos.instanceMatrix.needsUpdate = true
    inj.esponjosoCc = g.injerto.esponjosoCc
    if (g.injerto.bloque) colocarBloque(escena, inj, vector(g.injerto.bloque.centro), vector(g.injerto.bloque.eje), g.injerto.bloque.largoMm, mm)
  }

  // --- el enclavado -----------------------------------------------------------------------------------------------------
  if (g.enclavado) {
    const q = g.enclavado
    const e = (t.enclavado ??= crearEnclavado())
    if (q.entrada) {
      const proximal = buscar(q.entrada.proximal)
      const distal = q.entrada.distal ? buscar(q.entrada.distal) : null
      if (proximal) {
        const punto = vector(q.entrada.punto)
        // En el fémur (P-017 E11) se vuelve a medir como se midió: por el eje de la diáfisis y juzgada en la punta del trocánter.
        const enElFemur = medirLaEntradaEnElFemur({ punto, pieza: proximal, huesos: c.huesos(), eje: c.ejeLargo, milimetrosPorUnidad: mm, istmoMm: istmoDelHueso(proximal) })
        if (enElFemur) {
          ponerLaEntrada(escena, e, punto, vector(q.entrada.normal), enElFemur.canal, mm, { proximal, distal, ejeDelCanal: enElFemur.ejeDelCanal }, enElFemur.juicio)
        } else {
          const canal = medirElCanal({
            entrada: punto,
            cajaProximal: new THREE.Box3().setFromObject(proximal),
            cajaDistal: distal ? new THREE.Box3().setFromObject(distal) : null,
            eje: c.ejeLargo,
            milimetrosPorUnidad: mm,
            istmoMm: istmoDelHueso(proximal),
          })
          ponerLaEntrada(escena, e, punto, vector(q.entrada.normal), canal, mm, { proximal, distal })
        }
        if (q.apertura) abrirElFemur(escena, e, mm)
        e.versionGrados = q.versionGrados ?? 0
        if (q.guia) {
          colocarLaGuia(escena, e, q.guia.avanceMm, mm)
          if (e.guia) {
            e.guia.atascada = q.guia.atascada
            e.guia.aviso = q.guia.aviso
          }
        }
        e.cabezasMm = [...q.cabezasMm]
        if (e.cabezasMm.length > 0 && e.guia) ponerElCanal(escena, e, Math.max(...e.cabezasMm), e.guia.avanceMm, mm)
        if (q.guiaCambiada) cambiarLaGuia(e)
        if (q.clavo) {
          colocarElClavo(escena, e, { diametroMm: q.clavo.diametroMm, largoMm: q.clavo.largoMm, nombre: q.clavo.nombre }, q.clavo.avanceMm, mm)
          if (e.clavo) {
            e.clavo.golpes = q.clavo.golpes
            e.clavo.avisoDelGolpe = q.clavo.avisoDelGolpe
          }
        }
      }
    }
    e.dedoPuesto = q.dedoPuesto
    // El dedo vuelve al canal con su modelo (P-017 E13), por la entrada que se acaba de reponer: sin ella no hay canal donde ponerlo.
    if (q.dedoPuesto && q.dedoModelo && e.entrada) {
      e.dedoModelo = { url: q.dedoModelo.url, ajustes: q.dedoModelo.ajustes }
      colocarElDedo(e, colocarInstrumento(escena, q.dedoModelo.url, q.dedoModelo.ajustes, t.entorno ?? null, 1000 / mm).grupo, mm)
    }
    e.arcoMontado = q.arcoMontado
    // Sin arco no hay dónde enroscarlo: una sesión que lo diga igual no lo pone.
    e.impactadorMontado = !!q.impactadorMontado && q.arcoMontado
    e.bloqueos = q.bloqueos.map((b) => ({ ...b }))
    // Lo brocado y medido en los orificios (P-017 E10), solo con el clavo puesto: sin él no hay orificios.
    e.orificios = new Map(e.clavo ? (q.orificios ?? []).map(([id, o]) => [id, { ...o }] as const) : [])
    // Lo del cuello (P-017 E11), con el clavo puesto: se rehace por la línea del brazo, que sale del clavo y de la cadera medida.
    if (q.cefalica && e.clavo) {
      const k = e.cefalica
      k.guia = q.cefalica.guiaMm !== null ? { avanceMm: q.cefalica.guiaMm, malla: crearLaGuiaCefalica() } : null
      k.medida = q.cefalica.lecturaMm !== null ? { lecturaMm: q.cefalica.lecturaMm } : null
      k.corticalAbierta = q.cefalica.corticalAbierta
      k.fresadoMm = q.cefalica.fresadoMm
      k.hoja = q.cefalica.hoja ? { ...q.cefalica.hoja, malla: crearLaHoja() } : null
      k.guiaRetirada = q.cefalica.guiaRetirada
    }
    if (e.clavo) actualizarLaCefalica(escena, e, c.huesos(), c.ejeLargo, mm)
  }

  // --- el drenaje ---------------------------------------------------------------------------------------------------------
  // Solo con herida: va en su lecho, y sin ella quedaría flotando. La herida volvió antes, con `serializarSesion`.
  const hayHerida = [...(t.heridas?.values() ?? [])].some((lista) => lista.length > 0)
  if (g.drenaje && hayHerida && !t.drenaje) {
    const q = g.drenaje
    const unidadesPorMm = 1 / mm
    const normal = vector(q.normal)
    const camino = caminoBajoLaPiel(vector(q.punta), vector(q.cruce), vector(q.salida), normal, unidadesPorMm)
    t.drenaje = colocarElDrenaje(
      escena,
      camino,
      { perforadoDentroMm: q.perforadoDentroMm, recorteMm: q.recorteMm, salidaALaLineaMm: q.salidaALaLineaMm, cruces: q.cruces.map((x) => ({ ...x })) },
      normal,
      vector(q.fuera),
      unidadesPorMm,
    )
  }

  // --- la placa y los tornillos, la guía, la camisa y la plantilla: esperan a sus modelos ----------------------------------
  // La guía y la camisa sin modelo guardado vuelven igual, sin dibujo: lo que guía a la broca son sus números, no el modelo.
  if (g.guia && !g.guia.url) t.guiaEnElAgujero = { indice: g.guia.indice, extremo: g.guia.extremo, calibreMm: g.guia.calibreMm, modelo: null }
  if (g.camisa && !g.camisa.url) t.camisaPuesta = camisaGuardada(g.camisa, null)
  const urls = [
    ...new Set(
      [g.placa?.url, ...(g.tornillos ?? []).map((x) => x.url), g.guia?.url, g.camisa?.url, g.plantilla?.url].filter((x): x is string => !!x),
    ),
  ]
  if (urls.length > 0) {
    const plantillas = new Map<string, HerramientaCargada | null>()
    await Promise.all(
      urls.map(async (url) => {
        plantillas.set(url, await cargarPlantilla(url, 1000 / mm, t.entorno ?? null))
      }),
    )
    if (!c.vivo()) return true
    const imp = (t.implantes ??= crearImplantes())
    if (g.placa) {
      const plantilla = plantillas.get(g.placa.url)
      if (plantilla) {
        const placa = colocarPlaca({
          escena,
          plantilla: plantilla.raiz,
          nombre: g.placa.nombre,
          agujerosMm: g.placa.agujerosDelModelo ? g.placa.agujerosMm : [],
          orificios: g.placa.orificios,
          punto: vector(g.placa.punto),
          normal: vector(g.placa.normal),
          ejeDelHueso: vector(g.placa.ejeDelHueso),
          milimetrosPorUnidad: mm,
          huesos: c.huesos(),
          implantes: imp,
          contorno: g.placa.contorno,
          url: g.placa.url,
          // El grosor y lo de cada agujero (D-426) vienen del modelo y no se guardan con la sesión: `colocarPlaca` los usa
          // solo si los agujeros guardados son del modelo y hay uno por agujero.
          meta: plantilla.meta,
        })
        if (placa) {
          const a = g.placa.ajuste
          if (a.largoMm !== 0 || a.ladoMm !== 0 || a.giroGrados !== 0) ajustarPlaca(placa, c.huesos(), a)
          placa.fijada = g.placa.fijada
          if (g.placa.seCorrioAlPerforar) placa.seCorrioAlPerforar = true
          placa.rangos = g.placa.rangos
          placa.sentidoDelLado = g.placa.sentidoDelLado
          placa.agujeros = new Map(g.placa.agujeros)
        }
      }
    }
    for (const q of g.tornillos ?? []) {
      const plantilla = plantillas.get(q.url)
      if (!plantilla) continue
      const grupo = clonarConRecursos(plantilla.raiz, true)
      aplicarTransformacion(grupo, q.t)
      escena.add(grupo)
      grupo.updateMatrixWorld(true)
      imp.tornillos.set(q.id, { grupo, datos: { ...q.datos }, url: q.url })
    }
    // La guía y la camisa, con su modelo donde quedó y sin que el rayo las toque: el clic que sigue es el de la broca (P-018 U6).
    const ponerElModelo = (url: string | undefined, transformado: Transformacion | undefined, nombre: string, esconder?: RegExp) => {
      const plantilla = url ? plantillas.get(url) : null
      if (!plantilla || !transformado) return null
      const modelo = clonarConRecursos(plantilla.raiz, true)
      aplicarTransformacion(modelo, transformado)
      modelo.traverse((o) => {
        o.raycast = () => {}
        if (esconder?.test(o.name)) o.visible = false
      })
      modelo.name = nombre
      escena.add(modelo)
      modelo.updateMatrixWorld(true)
      return modelo
    }
    if (g.guia?.url) {
      const nombre = g.guia.extremo === 'roscada' ? 'guia-roscada-puesta' : 'guia-de-broca-puesta'
      t.guiaEnElAgujero = {
        indice: g.guia.indice,
        extremo: g.guia.extremo,
        calibreMm: g.guia.calibreMm,
        modelo: ponerElModelo(g.guia.url, g.guia.t, nombre),
        url: g.guia.url,
      }
    }
    // El trocar ya había salido cuando se guardó: se esconde, como al ponerla.
    if (g.camisa?.url) t.camisaPuesta = camisaGuardada(g.camisa, ponerElModelo(g.camisa.url, g.camisa.t, 'camisa-puesta', /^trocar|collarin_trocar/))
    // La plantilla se vuelve a moldear donde se apretó, sobre el hueso ya en su sitio: lo que copia sale del hueso, no se guarda.
    const deLaPlantilla = g.plantilla ? plantillas.get(g.plantilla.url) : null
    if (g.plantilla && deLaPlantilla && !t.plantilla) {
      const eje = c.ejeLargo === 'x' ? new THREE.Vector3(1, 0, 0) : c.ejeLargo === 'z' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)
      const punto = vector(g.plantilla.punto)
      const normal = vector(g.plantilla.normal)
      const moldeada = moldearLaPlantilla({
        escena,
        modelo: deLaPlantilla.raiz,
        nombre: deLaPlantilla.meta?.nombre ?? 'Plantilla',
        agujerosMm: deLaPlantilla.meta?.agujeros ?? [],
        meta: deLaPlantilla.meta,
        punto,
        normal,
        ejeDelHueso: eje,
        milimetrosPorUnidad: mm,
        huesos: c.huesos(),
      })
      if (moldeada) t.plantilla = { ...moldeada, apretada: { url: g.plantilla.url, punto, normal } }
    }
  }
  t.pedirDibujo?.()
  return true
}

/** La camisa como la deja `ponerLaCamisa`, con el modelo que se le pase. */
function camisaGuardada(q: NonNullable<LoColocadoGuardado['camisa']>, modelo: THREE.Object3D | null): NonNullable<Taller['camisaPuesta']> {
  return {
    ...(q.url ? { url: q.url } : {}),
    entrada: vector(q.entrada),
    dirEntra: vector(q.dirEntra),
    salida: vector(q.salida),
    anguloConElEje: q.anguloConElEje,
    ...(q.agujero !== undefined ? { agujero: q.agujero } : {}),
    ...(q.orificio ? { orificio: q.orificio } : {}),
    tejidoMm: q.tejidoMm,
    modelo,
  }
}

