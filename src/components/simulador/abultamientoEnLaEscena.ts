import * as THREE from 'three'
import { flotantesDe } from '@/atlas/canalDeLaGeometria'
import { triangulosHaciaDentro } from '@/lib/aspectoAnatomico'
import {
  ABULTAMIENTO_MAXIMO_MM,
  ALCANCE_MM,
  HOLGURA_DE_LA_CARA_DE_DENTRO_MM,
  HOLGURA_DE_LA_CARA_DE_FUERA_MM,
  PASO_DE_LAS_MUESTRAS_MM,
  RADIO_DEL_ABULTAMIENTO_MM,
  abultamientoMm,
  muestrasDeLaSuperficie,
  alisarLaTienda,
  tenderLaPiel,
  verticesDeLaCaraDeDentro,
} from '@/lib/abultamientoDeLaPiel'
import { enderezarPosiciones } from '@/lib/corteDeMalla'
import { TablaDeTernas } from '@/lib/tablaDeTernas'
import { ATRIBUTO_DE_LA_PARED, cadenaDeLaMalla, refrescarBordes, type HeridaEnCapa } from './heridas'

/**
 * La piel que se hincha sobre lo que tiene debajo, dentro de la escena (P-013, pedidos 1 y 8): la cuenta está en
 * `abultamientoDeLaPiel.ts`; esto la aplica a las mallas.
 *
 * **Es la última capa de lo que mueve la piel.** La herida que se abre y se cierra (`heridas.ts`) reescribe las posiciones
 * de la piel desde las de su corte, y no sabe nada de esto: el abultamiento se suma encima, antes de cada dibujo, y se
 * guarda la piel sin él para poder devolverla. Si alguien reescribió las posiciones —un separador que abre, una puntada que
 * cierra—, se nota en la versión del atributo y la piel de ahora pasa a ser la base. Así ninguno de los que mueven la piel
 * tuvo que cambiar, y el abultamiento no se queda pegado a una geometría que ya no está.
 *
 * Lo único que no puede ver una piel abultada es el corte: `cortarCapa` lee la piel de ahora como la base de la herida, y
 * con el bulto dentro la herida se cerraría abultada para siempre. Por eso `cortarCapa` llama antes a `quitarElAbultamiento`.
 *
 * Empujan la piel la placa y los tornillos puestos, y los trozos de hueso que se mueven: el fragmento, los que el caso
 * trae con posición reducida y cualquiera que se haya movido de donde estaba. El hueso quieto no: el modelo ya lo trae
 * cubierto, y mirarlo en cada cuadro costaría lo que cuesta la tibia entera. Las agujas de Kirschner y el clavo tampoco:
 * las agujas salen de la piel a propósito, y el clavo entra por su incisión con el arco montado.
 *
 * Se abulta solo la piel vestida como piel. El caso pone la fascia superficial con el papel de «piel», porque se corta con
 * ella (`aspectoDe`), pero está debajo: con la holgura de la piel saldría por encima de ella justo sobre la placa.
 */

/** Qué vértices son de la cara de dentro de la piel: 1 si lo son. Lo copian los cortes, como el resto de los atributos. */
export const ATRIBUTO_DE_LA_CARA_DE_DENTRO = 'aCaraDeDentro'

/** Lo que se le hizo a una piel: con qué posiciones estaba antes y qué se le sumó. */
interface PielAbultada {
  atributo: THREE.BufferAttribute
  /** La versión del atributo justo después de abultarlo: si cambia, alguien lo reescribió. */
  version: number
  /** La versión que tenía la base: lo que cuenta para saber si hay algo nuevo que mirar. */
  versionDeLaBase: number
  base: Float32Array
  normales: Float32Array
  /** Los vértices que se subieron y cuánto, en coordenadas de la malla. */
  vertices: Uint32Array
  desplazamientos: Float32Array
  /** Dónde subió, en el mundo: el hilo de la sutura se apoya de nuevo en la piel dentro de esta caja. */
  caja: THREE.Box3
  /**
   * La caja y la esfera de la piel sin abultar, en sus coordenadas. Con el bulto se agrandan con los vértices que subieron:
   * recalcularlas recorría la piel entera, que es el cuerpo entero, en cada cuadro de un arrastre.
   */
  cajaDeLaBase: THREE.Box3
  esferaDeLaBase: THREE.Sphere
}

const ABULTADAS = new WeakMap<THREE.Mesh, PielAbultada>()

/**
 * Marca la cara de dentro de una piel todavía sin cortar: se llama al vestirla (`vestirElModelo`), antes de que la sesión
 * devuelva sus heridas. Se separan las caras por conectividad (`triangulosHaciaDentro`), y eso ya no se puede después del
 * primer corte: la pared de la herida une las dos caras y quedarían en una sola pieza.
 */
export function marcarLaCaraDeDentro(malla: THREE.Mesh) {
  const g = malla.geometry
  const posicion = g.getAttribute('position')
  if (!posicion || g.getAttribute(ATRIBUTO_DE_LA_CARA_DE_DENTRO) || cadenaDeLaMalla(malla).length > 0) return
  const indices = g.getIndex()?.array ?? null
  const marca = verticesDeLaCaraDeDentro(triangulosHaciaDentro(flotantesDe(posicion), indices), indices, posicion.count)
  g.setAttribute(ATRIBUTO_DE_LA_CARA_DE_DENTRO, new THREE.BufferAttribute(Float32Array.from(marca), 1))
}

/** Devuelve la piel a como estaba sin abultar, si estaba abultada y nadie la tocó después. */
export function quitarElAbultamiento(malla: THREE.Mesh) {
  const previa = ABULTADAS.get(malla)
  ABULTADAS.delete(malla)
  if (!previa) return
  const atributo = malla.geometry.getAttribute('position') as THREE.BufferAttribute | undefined
  if (atributo !== previa.atributo || atributo.version !== previa.version) return
  ;(atributo.array as Float32Array).set(previa.base)
  atributo.needsUpdate = true
  const normal = malla.geometry.getAttribute('normal') as THREE.BufferAttribute | undefined
  if (normal && normal.count * 3 === previa.normales.length) {
    devolverNormales(normal, previa.normales, conSuAnillo(previa.vertices, vecindadDe(malla.geometry, atributo.count)))
  }
  malla.geometry.boundingBox = previa.cajaDeLaBase.clone()
  malla.geometry.boundingSphere = previa.esferaDeLaBase.clone()
  subirLasHeridas(malla)
}

/** La versión con que quedó la cinta de cada herida después de subirla: si cambia, la herida la volvió a tender (D-477). */
const CINTAS_SUBIDAS = new WeakMap<THREE.Mesh, number>()

/**
 * El borde y la cinta de las heridas de esta piel, sobre la piel de ahora (D-477). La herida los tiende con la piel que
 * compone ella, sin el bulto: el borde copia sus labios y la cinta va un milímetro por encima del trazo. Sobre la placa la
 * piel sube hasta 5 mm y los dejaba debajo: de la incisión cosida se veían solo las puntas, donde ya no hay bulto, dos
 * rayas oscuras sueltas a los lados de los puntos, como si ahí la herida siguiera abierta. Era lo primero que llamaba la
 * atención en la sutura del peroné del video del 2026-12-01. El borde se copia otra vez, ahora de la piel ya abultada, y
 * la cinta sube lo que subió el labio de su lado.
 */
function subirLasHeridas(malla: THREE.Mesh) {
  const abultada = ABULTADAS.get(malla) ?? null
  for (const h of cadenaDeLaMalla(malla)) {
    refrescarBordes(h)
    subirLaCinta(h, abultada)
  }
}

/**
 * Le suma a la cinta, recién tendida por la herida, lo que subió la piel bajo cada vértice: lo del labio de su lado (el
 * «más» en los pares y el «menos» en los nones, como los tiende `actualizarCinta`), repartido entre los dos vértices del
 * labio entre los que cae. Con el vértice más cercano, sin repartir, la cinta subía a escalones de un labio de 2 mm. Lo
 * que no subió no suma nada: en las puntas de la incisión, fuera del bulto, la cinta se queda donde la tendió la herida.
 */
function subirLaCinta(h: HeridaEnCapa, abultada: PielAbultada | null) {
  const cinta = h.cinta.geometry.getAttribute('position') as THREE.BufferAttribute
  if (abultada && abultada.vertices.length > 0) {
    const { base, desplazamientos } = abultada
    const lugar = new Map<number, number>()
    abultada.vertices.forEach((v, k) => lugar.set(v, k))
    const labios = [h.corte.labios.mas, h.corte.labios.menos]
    const sube = new THREE.Vector3()
    const sumar = (v: number, peso: number) => {
      const k = lugar.get(v)
      if (k === undefined || peso === 0) return
      sube.x += desplazamientos[k * 3] * peso
      sube.y += desplazamientos[k * 3 + 1] * peso
      sube.z += desplazamientos[k * 3 + 2] * peso
    }
    for (let j = 0; j < cinta.count; j++) {
      const labio = labios[j % 2]
      if (labio.length === 0) continue
      const x = cinta.getX(j)
      const y = cinta.getY(j)
      const z = cinta.getZ(j)
      let menor = Infinity
      let desde = labio[0]
      let hasta = labio[0]
      let s = 0
      for (let i = 0; i < labio.length; i++) {
        const p = labio[i]
        const q = labio[Math.min(i + 1, labio.length - 1)]
        const ex = base[q * 3] - base[p * 3]
        const ey = base[q * 3 + 1] - base[p * 3 + 1]
        const ez = base[q * 3 + 2] - base[p * 3 + 2]
        const largo = ex * ex + ey * ey + ez * ez
        const t =
          largo > 0
            ? Math.min(1, Math.max(0, ((x - base[p * 3]) * ex + (y - base[p * 3 + 1]) * ey + (z - base[p * 3 + 2]) * ez) / largo))
            : 0
        const dx = base[p * 3] + ex * t - x
        const dy = base[p * 3 + 1] + ey * t - y
        const dz = base[p * 3 + 2] + ez * t - z
        const distancia = dx * dx + dy * dy + dz * dz
        if (distancia < menor) {
          menor = distancia
          desde = p
          hasta = q
          s = t
        }
      }
      sube.set(0, 0, 0)
      sumar(desde, 1 - s)
      sumar(hasta, s)
      cinta.setXYZ(j, x + sube.x, y + sube.y, z + sube.z)
    }
    cinta.needsUpdate = true
    h.cinta.geometry.computeBoundingSphere()
  }
  CINTAS_SUBIDAS.set(h.cinta, cinta.version)
}

/**
 * La piel sin el bulto, si ahora lo lleva: lo que `quitarElAbultamiento` le devolvería, sin devolvérselo. `null` si no está
 * abultada o si alguien reescribió sus posiciones después (entonces lo de ahora ya no tiene bulto que quitar).
 *
 * La pide el trazo antes de cortar (D-421): se pincha en la piel que se ve, abultada sobre el trozo desplazado, y se corta
 * la de debajo. Sobre la tibia del caso 3 el bulto sube hasta 30 mm, más que la hondura del corte de la piel: el trazo
 * quedaba en el aire, la incisión salía corta o no salía («El trazo no atraviesa ninguna malla»), y lo que cortaba era el
 * tejido de al lado, plegado nada más abrirse.
 */
export function pielSinAbultar(malla: THREE.Mesh): Float32Array | null {
  const previa = ABULTADAS.get(malla)
  if (!previa) return null
  const atributo = malla.geometry.getAttribute('position') as THREE.BufferAttribute | undefined
  if (atributo !== previa.atributo || atributo.version !== previa.version) return null
  return previa.base
}

/**
 * Las normales de esos vértices, de vuelta a las guardadas. Se escriben con `setXYZ` y no en el arreglo: las del atlas son
 * enteros de 16 bits normalizados (`glb.ts`), y un decimal puesto a mano en ellos se queda en cero. Leídas del arreglo,
 * además, valen hasta 32 767: la primera versión empujó así la piel casi un kilómetro.
 */
function devolverNormales(normal: THREE.BufferAttribute, guardadas: Float32Array, cuales: Iterable<number>) {
  for (const i of cuales) normal.setXYZ(i, guardadas[i * 3], guardadas[i * 3 + 1], guardadas[i * 3 + 2])
  normal.needsUpdate = true
}

/** Para cada vértice, los triángulos que lo tocan: para rehacer las normales solo donde la piel subió. */
interface Vecindad {
  inicio: Uint32Array
  triangulos: Uint32Array
  indices: ArrayLike<number> | null
}
const VECINDADES = new WeakMap<THREE.BufferGeometry, Vecindad>()

function vecindadDe(g: THREE.BufferGeometry, vertices: number): Vecindad {
  const guardada = VECINDADES.get(g)
  const indices = g.getIndex()?.array ?? null
  if (guardada && guardada.indices === indices && guardada.inicio.length === vertices + 1) return guardada
  const nt = indices ? Math.floor(indices.length / 3) : Math.floor(vertices / 3)
  const vertice = (t: number, k: number) => (indices ? indices[t * 3 + k] : t * 3 + k)
  const cuenta = new Uint32Array(vertices + 1)
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) cuenta[vertice(t, k) + 1]++
  for (let i = 0; i < vertices; i++) cuenta[i + 1] += cuenta[i]
  const triangulos = new Uint32Array(cuenta[vertices])
  const lleno = cuenta.slice(0, vertices)
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) triangulos[lleno[vertice(t, k)]++] = t
  const nueva = { inicio: cuenta, triangulos, indices }
  VECINDADES.set(g, nueva)
  return nueva
}

/**
 * Las normales de esos vértices, como las calcula `computeVertexNormals`: la suma de las caras que tocan, pesadas por su
 * área. Se escriben por `setXYZ`, por lo mismo que en `devolverNormales`.
 */
function rehacerNormales(posiciones: Float32Array, normal: THREE.BufferAttribute, v: Vecindad, cuales: Iterable<number>) {
  const vertice = (t: number, k: number) => (v.indices ? v.indices[t * 3 + k] : t * 3 + k)
  for (const i of cuales) {
    let nx = 0, ny = 0, nz = 0
    for (let j = v.inicio[i]; j < v.inicio[i + 1]; j++) {
      const t = v.triangulos[j]
      const a = vertice(t, 0) * 3, b = vertice(t, 1) * 3, c = vertice(t, 2) * 3
      const ux = posiciones[b] - posiciones[a], uy = posiciones[b + 1] - posiciones[a + 1], uz = posiciones[b + 2] - posiciones[a + 2]
      const wx = posiciones[c] - posiciones[a], wy = posiciones[c + 1] - posiciones[a + 1], wz = posiciones[c + 2] - posiciones[a + 2]
      nx += uy * wz - uz * wy
      ny += uz * wx - ux * wz
      nz += ux * wy - uy * wx
    }
    const largo = Math.hypot(nx, ny, nz) || 1
    normal.setXYZ(i, nx / largo, ny / largo, nz / largo)
  }
  normal.needsUpdate = true
}

/** Los vértices y los de su primer anillo: los que cambian de normal cuando ellos se mueven. */
function conSuAnillo(vertices: Iterable<number>, v: Vecindad): Set<number> {
  const vertice = (t: number, k: number) => (v.indices ? v.indices[t * 3 + k] : t * 3 + k)
  const salida = new Set<number>()
  for (const i of vertices) {
    for (let j = v.inicio[i]; j < v.inicio[i + 1]; j++) {
      const t = v.triangulos[j]
      salida.add(vertice(t, 0))
      salida.add(vertice(t, 1))
      salida.add(vertice(t, 2))
    }
  }
  return salida
}

/**
 * Para cada vértice de la piel, su lugar entre los que se miran, o -1: se guarda por geometría para no pedir en cada cuadro
 * un arreglo del tamaño del cuerpo entero, y se deja otra vez en -1 al terminar.
 */
const CANDIDATOS = new WeakMap<THREE.BufferGeometry, Int32Array>()
function candidatoDeCadaVertice(g: THREE.BufferGeometry, vertices: number): Int32Array {
  const guardado = CANDIDATOS.get(g)
  if (guardado && guardado.length === vertices) return guardado
  const nuevo = new Int32Array(vertices).fill(-1)
  CANDIDATOS.set(g, nuevo)
  return nuevo
}

/** Las muestras de la superficie de una malla, en sus coordenadas: se guardan por geometría mientras no cambie. */
const MUESTRAS = new WeakMap<THREE.BufferGeometry, { version: number; paso: number; puntos: Float32Array }>()

function muestrasDe(malla: THREE.Mesh, paso: number): Float32Array {
  const g = malla.geometry
  const posicion = g.getAttribute('position') as THREE.BufferAttribute | undefined
  if (!posicion) return new Float32Array(0)
  const guardadas = MUESTRAS.get(g)
  if (guardadas && guardadas.version === posicion.version && Math.abs(guardadas.paso - paso) < paso * 0.01) return guardadas.puntos
  const puntos = muestrasDeLaSuperficie(flotantesDe(posicion), g.getIndex()?.array ?? null, paso)
  MUESTRAS.set(g, { version: posicion.version, paso, puntos })
  return puntos
}

export interface AbultamientoDeLaPiel {
  /**
   * Pone la piel al día con lo que la empuja. Devuelve si cambió algo, para rehacer lo que se apoya en ella (el hilo).
   * Si nada se movió desde la última vez no hace nada: se llama antes de cada dibujo, también al girar la cámara.
   */
  alDia: (pieles: readonly THREE.Mesh[], empujan: readonly THREE.Mesh[], mmPorUnidad: number) => boolean
  /** Dónde está abultada la piel ahora, en el mundo, o `null` si en ninguna parte. */
  caja: THREE.Box3 | null
  /**
   * Lo que costó la última cuenta: se hace en cada cuadro mientras se arrastra un trozo, y la sonda lo enseña para ver
   * que cabe en un cuadro con la pierna de verdad.
   */
  ultimaCuenta: CuentaDeLaPiel | null
}

export interface CuentaDeLaPiel {
  ms: number
  /** Lo que de eso fue la cuenta misma (`abultamientoMm`); el resto es mirar la piel y escribirla. */
  msDeLaCuenta: number
  /** Puntos de lo que empuja, vértices que se miraron y vértices que subieron. */
  puntos: number
  candidatos: number
  subidos: number
  /** Los vértices de la pared de una herida que se miraron, y los que subieron con la piel de al lado (D-421). */
  pared: number
  deLaPared: number
}

/**
 * Apagado desde la sonda, en desarrollo: la misma escena con y sin abultamiento, para ver qué hace. En producción nadie lo
 * enciende, y `alDia` sigue igual.
 */
let apagado = false
export function apagarElAbultamiento(si: boolean) {
  apagado = si
}

/** La última cuenta de cualquier lienzo: hay uno solo a la vez, y así la sonda la lee sin que el lienzo se la pase. */
let ultimaDeTodas: CuentaDeLaPiel | null = null
export const ultimaCuentaDeLaPiel = (): CuentaDeLaPiel | null => (ultimaDeTodas ? { ...ultimaDeTodas } : null)

export function crearAbultamientoDeLaPiel(): AbultamientoDeLaPiel {
  let firmaAnterior = ''
  return {
    caja: null,
    ultimaCuenta: null,
    alDia(pieles, empujan, mmPorUnidad) {
      if (apagado) {
        let quitado = false
        for (const piel of pieles) {
          if (!ABULTADAS.has(piel)) continue
          quitarElAbultamiento(piel)
          quitado = true
        }
        this.caja = null
        firmaAnterior = ''
        return quitado
      }
      const firma = firmaDe(pieles, empujan, mmPorUnidad)
      if (firma === firmaAnterior) {
        // La herida vuelve a tender su cinta sin tocar la piel —al quemar el borde, al profundizar o al cerrar la fascia,
        // que le quita a la de la piel lo de «profundizada»—, y la cinta quedaba otra vez bajo el bulto hasta que algo
        // moviera la piel (D-477). Se sube sola, sin volver a abultar: el bulto es el mismo.
        for (const piel of pieles) {
          const abultada = ABULTADAS.get(piel)
          if (!abultada) continue
          for (const h of cadenaDeLaMalla(piel)) {
            const version = (h.cinta.geometry.getAttribute('position') as THREE.BufferAttribute).version
            if (CINTAS_SUBIDAS.get(h.cinta) !== version) subirLaCinta(h, abultada)
          }
        }
        return false
      }
      firmaAnterior = firma
      const inicio = performance.now()
      let cambio = false
      const puntos = puntosQueEmpujan(empujan, mmPorUnidad)
      const cuenta: CuentaDeLaPiel = { ms: 0, msDeLaCuenta: 0, puntos: puntos.length / 3, candidatos: 0, subidos: 0, pared: 0, deLaPared: 0 }
      for (const piel of pieles) if (abultarUnaPiel(piel, puntos, mmPorUnidad, cuenta)) cambio = true
      let caja: THREE.Box3 | null = null
      for (const piel of pieles) {
        const a = ABULTADAS.get(piel)
        if (a) caja = caja ? caja.union(a.caja) : a.caja.clone()
      }
      this.caja = caja
      cuenta.ms = performance.now() - inicio
      this.ultimaCuenta = cuenta
      ultimaDeTodas = cuenta
      // Lo que se abultó y la firma de después: escribir la piel cambió la versión del atributo, y esa versión es la nuestra.
      firmaAnterior = firmaDe(pieles, empujan, mmPorUnidad)
      return cambio
    },
  }
}

/** Lo que hace falta mirar para saber si hay que volver a abultar: dónde está cada cosa que empuja y quién tocó la piel. */
function firmaDe(pieles: readonly THREE.Mesh[], empujan: readonly THREE.Mesh[], mmPorUnidad: number): string {
  const partes: string[] = [String(mmPorUnidad)]
  for (const m of empujan) {
    const posicion = m.geometry.getAttribute('position') as THREE.BufferAttribute | undefined
    m.updateWorldMatrix(true, false)
    partes.push(`${m.id}:${posicion?.version ?? -1}:${m.matrixWorld.elements.map((e) => e.toFixed(5)).join(',')}`)
  }
  for (const p of pieles) {
    const atributo = p.geometry.getAttribute('position') as THREE.BufferAttribute | undefined
    const previa = ABULTADAS.get(p)
    const nuestra = previa && previa.atributo === atributo && previa.version === atributo?.version
    partes.push(`piel ${p.id}:${p.visible}:${p.geometry.uuid}:${nuestra ? previa.versionDeLaBase : (atributo?.version ?? -1)}`)
  }
  return partes.join('|')
}

/** Los puntos de lo que empuja, en el mundo y en milímetros. */
function puntosQueEmpujan(empujan: readonly THREE.Mesh[], mmPorUnidad: number): Float32Array {
  const lista: number[] = []
  const p = new THREE.Vector3()
  for (const m of empujan) {
    const escala = (m.matrixWorld.getMaxScaleOnAxis() || 1) * mmPorUnidad
    const muestras = muestrasDe(m, PASO_DE_LAS_MUESTRAS_MM / escala)
    for (let i = 0; i < muestras.length; i += 3) {
      p.set(muestras[i], muestras[i + 1], muestras[i + 2]).applyMatrix4(m.matrixWorld).multiplyScalar(mmPorUnidad)
      lista.push(p.x, p.y, p.z)
    }
  }
  return Float32Array.from(lista)
}

/**
 * La piel en reposo, cerrada y sin bulto (D-421): la de una piel cortada es la base de su último corte, con todas sus
 * heridas cerradas; la de una sin cortar, ella misma sin el bulto.
 */
function reposoDeLaPiel(malla: THREE.Mesh, base: Float32Array, vertices: number): Float32Array {
  const delCorte = cadenaDeLaMalla(malla).at(-1)?.corte.posiciones
  return delCorte && delCorte.length === vertices * 3 ? delCorte : base
}

/**
 * Cuántas veces se promedia la dirección en que sube cada vértice con la de sus vecinos. Cada pasada la reparte una
 * arista más allá: con aristas de 2 a 4 mm, cuatro pasadas son un centímetro, del orden del radio del bulto.
 */
const PASADAS_DE_LA_SABANA = 4
/** Lo que mide de lado cada celda con que se busca, en reposo, el vértice de la otra cara que queda más cerca. */
const CELDA_DE_LA_SABANA_MM = 3
/**
 * Hasta dónde, de lado, reparte la cara de fuera lo que sube entre los vértices de la de dentro que tiene debajo: la mitad
 * de una arista. Con el más cercano a secas, en la falda del bulto, donde la piel sube un milímetro por cada uno que se
 * aparta, tomar el vecino de al lado era subir 3 mm de más o de menos: lo bastante para asomar por la de fuera.
 */
const SIGMA_DE_LA_CARA_DE_DENTRO_MM = 1.5
/** A menos de esto, en reposo, dos vértices de la misma cara son el mismo punto partido por una herida. */
const GEMELOS_A_MENOS_DE_MM = 0.01
/**
 * Lo que la cara de dentro queda, como poco, por debajo de la de fuera cuando el bulto la aprieta: la dermis, que no se
 * aplasta. Es la diferencia de las dos holguras, la misma que deja el bulto sobre el hueso.
 */
const DERMIS_DE_LA_SABANA_MM = HOLGURA_DE_LA_CARA_DE_FUERA_MM - HOLGURA_DE_LA_CARA_DE_DENTRO_MM
/**
 * Lo que tiene que haberse apartado un vértice de su reposo para que lo que sube se lea en la sábana del sitio al que se
 * fue y no se tome lo suyo. Por debajo, la diferencia no se ve, y leer la sábana cuesta: solo se hace en la franja que
 * mueve una herida.
 */
const MOVIDO_PARA_LEER_LA_SABANA_MM = 0.05
/**
 * Hasta cuánto de lo que se apartó un vértice de su reposo se lee la sábana donde está; de ahí en adelante el bulto va
 * pegado a él. Lo que un labio se retrae solo al cortar es de 3 a 4 mm, y ahí leer donde está arregló la esquina de la L
 * (de 58 triángulos vueltos a 3). Un Farabeuf lo aparta 17 mm, y leída tan lejos, en la falda del bulto, la piel
 * retraída se arrugaba: 1019 aristas quebradas contra 485 llevándolo pegado.
 */
const LO_QUE_SE_LEE_DONDE_ESTA_MM = 5

/**
 * Cómo se abulta una piel como una sábana (D-421), una vez por geometría y reposo: hacia dónde sube cada vértice y cuál
 * de la cara de fuera tiene encima cada uno de la cara de dentro o de la pared.
 *
 * Antes cada vértice subía por su propia normal, tal como estaba la piel en ese momento. Sobre el trozo desplazado del
 * caso 3 la piel sube hasta 30 mm, y a esa distancia lo que se tuerce una normal se ve:
 * - Con la herida abierta, junto a los labios la piel está rizada por la retracción y sus normales miran de lado: el
 *   labio subía 23 mm de media hacia la herida o hacia fuera, y los triángulos de alrededor se daban la vuelta. Eran el
 *   «vidrio» del tobillo: 250 triángulos vueltos y 711 aristas quebradas en una incisión vertical recién hecha, y ninguno
 *   con el bulto apagado.
 * - Las dos caras de la piel subían cada una por su normal, que en una piel curva no son paralelas: la de dentro asomaba
 *   por la de fuera, en manchas grises, antes de cortar nada.
 * - La pared de la herida no subía: va de lado, y por su normal se metía en el hueco.
 *
 * Ahora la dirección sale de la cara de fuera **en reposo**, sin la pared, y promediada con la de sus vecinos
 * (`PASADAS_DE_LA_SABANA`) y con la de su gemelo del otro labio (`gemelos`). La cara de dentro cuelga de la de fuera
 * (`colgado`), con la dermis entre las dos como poco; la pared va con la piel que tiene al lado, y lo que sube cada
 * vértice se lee en el sitio al que lo llevó la herida (`encimaDe`). Abrir la herida, o apartarla con un Farabeuf, ya no
 * cambia hacia dónde se hincha la piel.
 */
interface SabanaDeLaPiel {
  reposo: Float32Array
  /** Hacia fuera en la cara de fuera (hacia dentro en la de dentro), unitaria y en coordenadas de la malla. */
  direccion: Float32Array
  /** 1 en los vértices de la cara de dentro y en los de la pared de una herida: se preguntan millones de veces. */
  deDentro: Uint8Array
  deLaPared: Uint8Array
  /** El vértice de la cara de fuera más cercano en reposo, sin contar la pared; −1 si no hay. */
  cercano: (i: number) => number
  /**
   * De qué vértices de la cara de fuera cuelga uno de la de dentro, y con qué peso: los que tiene encima, por la recta de
   * la sábana, y el grosor de la piel entre las dos caras ahí, en mm. `null` si no hay ninguno de fuera a su alcance.
   */
  colgado: (i: number) => Colgado | null
  /**
   * Los vértices de la misma cara que están, en reposo, donde él (él incluido), o ninguno: los de los dos labios de una
   * herida. La piel se tiende por sus aristas, y una herida las corta: sin unirlos, lo que sube un labio llegaba al otro
   * dando la vuelta por la punta, y en la esquina de una L junto al trozo desplazado los dos labios quedaban a alturas
   * distintas, con un escalón que los Farabeuf rompían en astillas. Se tienden juntos, como la piel sin cortar.
   */
  gemelos: (i: number) => readonly number[]
  /**
   * Lo que tiene encima, en reposo, el vértice `i` tal como está ahora en `punto` (las posiciones de la malla): los de la
   * cara de fuera alrededor de la recta de la sábana que pasa por él, con su peso. Con la herida abierta, un labio está
   * lejos de su reposo, y lo que sube es lo que pide la piel del sitio al que se fue.
   *
   * Lo que devuelve vale hasta la siguiente llamada: es siempre el mismo reparto, que se reescribe (`Reparto`).
   */
  encimaDe: (x: number, y: number, z: number, i: number) => Reparto | null
}

/**
 * Unos vértices y cuánto pesa cada uno. Los arreglos pueden ser más largos que lo que valen (`cuantos`): se pregunta una
 * vez por vértice movido y por cuadro de un separador, y pedir dos arreglos nuevos cada vez era la cuarta parte del gasto.
 */
interface Reparto {
  de: Int32Array
  pesos: Float32Array
  cuantos: number
  /** Lo que quedan por encima del punto a lo largo de la recta, pesado, en mm. */
  alto: number
}
type Colgado = Reparto & { grosor: number }
const SABANAS = new WeakMap<THREE.BufferGeometry, SabanaDeLaPiel>()

/** Una tabla de celdas a su lista de vértices, en arreglos planos: se consultan 125 celdas por pregunta, y con un `Map` eso era medio segundo por corte. */
function celdasDe(posiciones: Float32Array, lado: number, cuales: (i: number) => boolean) {
  const n = posiciones.length / 3
  const tabla = new TablaDeTernas(n)
  const deCadaUno = new Int32Array(n).fill(-1)
  const cuenta = new Int32Array(n + 1)
  for (let i = 0; i < n; i++) {
    if (!cuales(i)) continue
    const c = tabla.numerar(Math.floor(posiciones[i * 3] / lado), Math.floor(posiciones[i * 3 + 1] / lado), Math.floor(posiciones[i * 3 + 2] / lado))
    deCadaUno[i] = c
    cuenta[c + 1]++
  }
  const inicio = cuenta.slice(0, tabla.cuantas + 1)
  for (let c = 0; c < tabla.cuantas; c++) inicio[c + 1] += inicio[c]
  const vertices = new Int32Array(inicio[tabla.cuantas])
  const lleno = inicio.slice(0, tabla.cuantas)
  // De menor a mayor dentro de cada celda: al repartir pesos, sumar en otro orden cambia la última cifra.
  for (let i = 0; i < n; i++) if (deCadaUno[i] >= 0) vertices[lleno[deCadaUno[i]]++] = i
  return { tabla, inicio, vertices }
}

/** Los grupos de vértices que están en el mismo sitio y en la misma cara, sin la pared: ver `gemelos`. */
function gemelosDe(reposo: Float32Array, q: number, deDentro: Uint8Array, deLaPared: Uint8Array): Map<number, number[]> {
  const n = reposo.length / 3
  const sitios = new TablaDeTernas(n)
  /** El primer vértice que se vio en cada sitio. */
  const primero = new Int32Array(n)
  const grupoDe = new Map<number, number[]>()
  for (let i = 0; i < n; i++) {
    if (deLaPared[i]) continue
    const nuevo = sitios.cuantas
    // La cara va en la terna: la de fuera y la de dentro no son gemelas aunque la piel no tenga grosor ahí.
    const s = sitios.numerar(Math.round(reposo[i * 3] / q), Math.round(reposo[i * 3 + 1] / q), 2 * Math.round(reposo[i * 3 + 2] / q) + deDentro[i])
    if (s === nuevo) {
      primero[s] = i
      continue
    }
    const j = primero[s]
    let grupo = grupoDe.get(j)
    if (!grupo) grupoDe.set(j, (grupo = [j]))
    grupo.push(i)
    grupoDe.set(i, grupo)
  }
  return grupoDe
}

function sabanaDe(
  g: THREE.BufferGeometry,
  reposo: Float32Array,
  pared: THREE.BufferAttribute | undefined,
  dentro: THREE.BufferAttribute,
  mmPorLocal: number,
): SabanaDeLaPiel {
  const guardada = SABANAS.get(g)
  if (guardada && guardada.reposo === reposo) return guardada
  const n = Math.floor(reposo.length / 3)
  const indices = g.getIndex()?.array ?? null
  const nt = indices ? Math.floor(indices.length / 3) : Math.floor(n / 3)
  const deLaPared = new Uint8Array(n)
  const deDentro = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    if (pared !== undefined && pared.getX(i) > 0) deLaPared[i] = 1
    if (dentro.getX(i) > 0.5) deDentro[i] = 1
  }

  // La normal en reposo, pesada por el área, sin los triángulos de la pared.
  const direccion = new Float32Array(n * 3)
  for (let t = 0; t < nt; t++) {
    const a = indices ? indices[t * 3] : t * 3, b = indices ? indices[t * 3 + 1] : t * 3 + 1, c = indices ? indices[t * 3 + 2] : t * 3 + 2
    if (deLaPared[a] && deLaPared[b] && deLaPared[c]) continue
    const ux = reposo[b * 3] - reposo[a * 3], uy = reposo[b * 3 + 1] - reposo[a * 3 + 1], uz = reposo[b * 3 + 2] - reposo[a * 3 + 2]
    const wx = reposo[c * 3] - reposo[a * 3], wy = reposo[c * 3 + 1] - reposo[a * 3 + 1], wz = reposo[c * 3 + 2] - reposo[a * 3 + 2]
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx
    direccion[a * 3] += nx
    direccion[a * 3 + 1] += ny
    direccion[a * 3 + 2] += nz
    direccion[b * 3] += nx
    direccion[b * 3 + 1] += ny
    direccion[b * 3 + 2] += nz
    direccion[c * 3] += nx
    direccion[c * 3 + 1] += ny
    direccion[c * 3 + 2] += nz
  }
  const normalizar = (d: Float32Array) => {
    for (let i = 0; i < n * 3; i += 3) {
      const l = Math.sqrt(d[i] * d[i] + d[i + 1] * d[i + 1] + d[i + 2] * d[i + 2])
      if (l > 0) {
        d[i] /= l
        d[i + 1] /= l
        d[i + 2] /= l
      }
    }
  }
  normalizar(direccion)
  // Los gemelos: los vértices de la misma cara que una herida separó y en reposo están en el mismo sitio, los de un labio
  // y los del otro. Para la sábana son uno solo (ver `gemelos`).
  const grupoDe = gemelosDe(reposo, GEMELOS_A_MENOS_DE_MM / mmPorLocal, deDentro, deLaPared)
  const grupos = new Set(grupoDe.values())
  // Promediada con los vecinos de la misma cara, fuera de la pared, y con los gemelos.
  for (let pasada = 0; pasada < PASADAS_DE_LA_SABANA; pasada++) {
    const suma = direccion.slice()
    const sumar = (u: number, w: number) => {
      if (u === w || deDentro[u] !== deDentro[w]) return
      suma[u * 3] += direccion[w * 3]
      suma[u * 3 + 1] += direccion[w * 3 + 1]
      suma[u * 3 + 2] += direccion[w * 3 + 2]
    }
    for (let t = 0; t < nt; t++) {
      const a = indices ? indices[t * 3] : t * 3, b = indices ? indices[t * 3 + 1] : t * 3 + 1, c = indices ? indices[t * 3 + 2] : t * 3 + 2
      if (deLaPared[a] || deLaPared[b] || deLaPared[c]) continue
      sumar(a, b)
      sumar(a, c)
      sumar(b, a)
      sumar(b, c)
      sumar(c, a)
      sumar(c, b)
    }
    for (const grupo of grupos) {
      let x = 0, y = 0, z = 0
      for (const i of grupo) {
        x += suma[i * 3]
        y += suma[i * 3 + 1]
        z += suma[i * 3 + 2]
      }
      for (const i of grupo) {
        suma[i * 3] = x
        suma[i * 3 + 1] = y
        suma[i * 3 + 2] = z
      }
    }
    normalizar(suma)
    for (let i = 0; i < n; i++) {
      if (deLaPared[i]) continue
      direccion[i * 3] = suma[i * 3]
      direccion[i * 3 + 1] = suma[i * 3 + 1]
      direccion[i * 3 + 2] = suma[i * 3 + 2]
    }
  }

  // Los vértices de la cara de fuera, sin la pared, por celdas: para buscar los que tiene encima uno de dentro o un punto.
  const lado = CELDA_DE_LA_SABANA_MM / mmPorLocal
  const celdas = celdasDe(reposo, lado, (i) => !deLaPared[i] && !deDentro[i])
  /**
   * Los vértices de las 125 celdas alrededor de una, juntos y en orden. La falda de una herida pregunta miles de veces por
   * cuadro desde las mismas pocas celdas: se juntan la primera vez.
   */
  const vecindarios = new Map<number, Int32Array>()
  const vecindario = (px: number, py: number, pz: number): Int32Array => {
    const cx = Math.floor(px / lado), cy = Math.floor(py / lado), cz = Math.floor(pz / lado)
    const clave = cx + 4096 * (cy + 4096 * cz)
    const guardado = vecindarios.get(clave)
    if (guardado) return guardado
    const lista: number[] = []
    // Dos celdas a cada lado: hasta 6 mm, el grosor máximo de la piel (`GROSOR_MAXIMO_DE_LA_PIEL_MM`).
    for (let dx = -2; dx <= 2; dx++) {
      for (let dy = -2; dy <= 2; dy++) {
        for (let dz = -2; dz <= 2; dz++) {
          const c = celdas.tabla.buscar(cx + dx, cy + dy, cz + dz)
          if (c < 0) continue
          for (let e = celdas.inicio[c]; e < celdas.inicio[c + 1]; e++) lista.push(celdas.vertices[e])
        }
      }
    }
    const nuevo = Int32Array.from(lista)
    vecindarios.set(clave, nuevo)
    return nuevo
  }
  const memoria = new Int32Array(n).fill(-2)
  const cercano = (i: number): number => {
    if (memoria[i] !== -2) return memoria[i]
    const px = reposo[i * 3], py = reposo[i * 3 + 1], pz = reposo[i * 3 + 2]
    let mejor = -1
    let mejorD = Infinity
    const cerca = vecindario(px, py, pz)
    for (let e = 0; e < cerca.length; e++) {
      const j = cerca[e]
      if (j === i) continue
      const rx = reposo[j * 3] - px, ry = reposo[j * 3 + 1] - py, rz = reposo[j * 3 + 2] - pz
      const d = rx * rx + ry * ry + rz * rz
      if (d < mejorD) {
        mejorD = d
        mejor = j
      }
    }
    memoria[i] = mejor
    return mejor
  }
  const sigma = SIGMA_DE_LA_CARA_DE_DENTRO_MM / mmPorLocal
  const sigma2 = sigma * sigma
  const reparto: Reparto = { de: new Int32Array(64), pesos: new Float32Array(64), cuantos: 0, alto: 0 }
  let crudos = new Float64Array(64)
  /**
   * Los vértices de la cara de fuera en reposo alrededor de la recta que pasa por (px, py, pz) con dirección (ex, ey, ez),
   * con su peso por lo que se separan de ella de lado, y lo que quedan por encima del punto a lo largo de ella, pesado.
   * `null` si no hay ninguno a su alcance. Reescribe siempre el mismo `reparto`.
   */
  const alrededorDe = (px: number, py: number, pz: number, ex: number, ey: number, ez: number): Reparto | null => {
    const cerca = vecindario(px, py, pz)
    if (cerca.length > crudos.length) {
      crudos = new Float64Array(cerca.length * 2)
      reparto.de = new Int32Array(cerca.length * 2)
      reparto.pesos = new Float32Array(cerca.length * 2)
    }
    let cuantos = 0
    let total = 0
    let alto = 0
    for (let e = 0; e < cerca.length; e++) {
      const j = cerca[e]
      const rx = reposo[j * 3] - px, ry = reposo[j * 3 + 1] - py, rz = reposo[j * 3 + 2] - pz
      const sobre = rx * ex + ry * ey + rz * ez
      // De lado, lo que se separa de esa recta: es lo que cuenta para repartir, no la distancia en el aire, que a 3 mm
      // de grosor es casi la misma para el de encima y para sus vecinos.
      const lado2 = rx * rx + ry * ry + rz * rz - sobre * sobre
      if (lado2 > 9 * sigma2) continue
      const peso = Math.exp(-lado2 / sigma2)
      reparto.de[cuantos] = j
      crudos[cuantos++] = peso
      total += peso
      alto += peso * sobre
    }
    if (total <= 0) return null
    for (let e = 0; e < cuantos; e++) reparto.pesos[e] = crudos[e] / total
    reparto.cuantos = cuantos
    reparto.alto = (alto / total) * mmPorLocal
    return reparto
  }
  const colgados = new Map<number, Colgado | null>()
  const colgado = (i: number): Colgado | null => {
    const guardado = colgados.get(i)
    if (guardado !== undefined) return guardado
    const arriba = cercano(i)
    if (arriba < 0) {
      colgados.set(i, null)
      return null
    }
    // La recta que sube desde el vértice: la de la sábana en el de fuera que tiene más cerca.
    const ex = direccion[arriba * 3], ey = direccion[arriba * 3 + 1], ez = direccion[arriba * 3 + 2]
    const r = alrededorDe(reposo[i * 3], reposo[i * 3 + 1], reposo[i * 3 + 2], ex, ey, ez)
    const salida: Colgado = r
      ? { de: r.de.slice(0, r.cuantos), pesos: r.pesos.slice(0, r.cuantos), cuantos: r.cuantos, alto: r.alto, grosor: r.alto }
      : {
          de: Int32Array.of(arriba),
          pesos: Float32Array.of(1),
          cuantos: 1,
          alto: 0,
          grosor:
            ((reposo[arriba * 3] - reposo[i * 3]) * ex + (reposo[arriba * 3 + 1] - reposo[i * 3 + 1]) * ey + (reposo[arriba * 3 + 2] - reposo[i * 3 + 2]) * ez) *
            mmPorLocal,
        }
    colgados.set(i, salida)
    return salida
  }
  const encimaDe = (x: number, y: number, z: number, i: number) => {
    const arriba = deDentro[i] || deLaPared[i] ? cercano(i) : i
    if (arriba < 0) return null
    return alrededorDe(x, y, z, direccion[arriba * 3], direccion[arriba * 3 + 1], direccion[arriba * 3 + 2])
  }
  const sinGemelos: readonly number[] = []
  const gemelos = (i: number): readonly number[] => grupoDe.get(i) ?? sinGemelos
  const sabana = { reposo, direccion, deDentro, deLaPared, cercano, colgado, gemelos, encimaDe }
  SABANAS.set(g, sabana)
  return sabana
}

/**
 * El bulto de la piel en reposo: cuánto sube cada vértice que puede subir, ya tendida y alisada, antes de mirar dónde lo
 * llevó la herida. Solo depende de la piel en reposo y de lo que la empuja.
 *
 * Se guarda porque es casi todo el trabajo, y porque lo que más se repite —la herida que se abre sola al cortar, un
 * separador que se arrastra— no lo cambia: con la piel en reposo quieta y el hueso quieto, cada cuadro volvía a calcular
 * lo mismo. En la pierna del caso 4 eran 40 de los 55 ms de cada cuadro (D-483).
 */
interface TiendaDeLaPiel {
  reposo: Float32Array
  puntos: Float32Array
  matriz: THREE.Matrix4
  mmPorUnidad: number
  candidatos: Int32Array
  pared: Int32Array
  /** Por candidato: hacia dónde sube, en coordenadas de la malla, y cuánto, en mm. */
  direcciones: Float32Array
  sube: Float32Array
  /** Los candidatos de la cara de dentro, y de qué cuelga cada uno. */
  deLaCaraDeDentro: Int32Array
  colgadoDe: (Colgado | null)[]
  msDeLaCuenta: number
}
const TIENDAS = new WeakMap<THREE.BufferGeometry, TiendaDeLaPiel>()

const iguales = (a: Float32Array, b: Float32Array): boolean => {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}

function tiendaDe(
  malla: THREE.Mesh,
  sabana: SabanaDeLaPiel,
  reposo: Float32Array,
  puntos: Float32Array,
  mmPorUnidad: number,
  vertices: number,
  candidatoDe: Int32Array,
): TiendaDeLaPiel {
  const g = malla.geometry
  const guardada = TIENDAS.get(g)
  // Con la piel sin cortar ni abultar, su reposo es el propio arreglo que se va a abultar: mañana tendrá otras cifras en el
  // mismo sitio, y guardado por su referencia parecería que no cambió.
  const seEscribeEncima = reposo === g.getAttribute('position')?.array
  if (
    guardada &&
    !seEscribeEncima &&
    guardada.reposo === reposo &&
    guardada.mmPorUnidad === mmPorUnidad &&
    guardada.matriz.equals(malla.matrixWorld) &&
    iguales(guardada.puntos, puntos)
  ) {
    return guardada
  }
  // La caja de lo que empuja, en coordenadas de la malla: solo los vértices de dentro pueden subir. Se agranda lo que puede
  // estar un vértice de un punto que todavía lo empuja: el alcance hacia fuera y el radio de lado.
  const aLocal = malla.matrixWorld.clone().invert()
  const caja = new THREE.Box3()
  const q = new THREE.Vector3()
  for (let i = 0; i < puntos.length; i += 3) caja.expandByPoint(q.set(puntos[i], puntos[i + 1], puntos[i + 2]))
  caja.expandByScalar(Math.hypot(ALCANCE_MM, RADIO_DEL_ABULTAMIENTO_MM))
  caja.min.divideScalar(mmPorUnidad)
  caja.max.divideScalar(mmPorUnidad)
  caja.applyMatrix4(aLocal)

  const dentroDeLaCaja: number[] = []
  const deLaPared: number[] = []
  for (let i = 0; i < vertices; i++) {
    const x = reposo[i * 3], y = reposo[i * 3 + 1], z = reposo[i * 3 + 2]
    if (x < caja.min.x || x > caja.max.x || y < caja.min.y || y > caja.max.y || z < caja.min.z || z > caja.max.z) continue
    // La pared de una herida mira de lado, a la herida: subirla por su normal la metería en el hueco. Va con la piel que
    // tiene encima o debajo, la de su labio.
    if (sabana.deLaPared[i]) deLaPared.push(i)
    else dentroDeLaCaja.push(i)
  }
  const candidatos = Int32Array.from(dentroDeLaCaja)
  const n = candidatos.length
  const tienda: TiendaDeLaPiel = {
    reposo,
    puntos,
    matriz: malla.matrixWorld.clone(),
    mmPorUnidad,
    candidatos,
    pared: Int32Array.from(deLaPared),
    direcciones: new Float32Array(n * 3),
    sube: new Float32Array(n),
    deLaCaraDeDentro: new Int32Array(0),
    colgadoDe: [],
    msDeLaCuenta: 0,
  }
  if (!seEscribeEncima) TIENDAS.set(g, tienda)
  if (n === 0) return tienda

  const direcciones = tienda.direcciones
  const posiciones = new Float32Array(n * 3)
  const haciaFuera = new Float32Array(n * 3)
  const holguras = new Float32Array(n)
  const deLaCaraDeDentro: number[] = []
  const v = new THREE.Vector3()
  const d = new THREE.Vector3()
  for (let k = 0; k < n; k++) {
    const i = candidatos[k]
    v.set(reposo[i * 3], reposo[i * 3 + 1], reposo[i * 3 + 2]).applyMatrix4(malla.matrixWorld).multiplyScalar(mmPorUnidad)
    posiciones[k * 3] = v.x
    posiciones[k * 3 + 1] = v.y
    posiciones[k * 3 + 2] = v.z
    const deDentro = sabana.deDentro[i] === 1
    // La cara de dentro sube como la de fuera que tiene encima: por su propia normal, en una piel curva, las dos caras
    // no iban paralelas y la de dentro asomaba por la de fuera en manchas grises.
    const deFuera = deDentro ? sabana.cercano(i) : i
    if (deFuera >= 0) d.fromArray(sabana.direccion, deFuera * 3)
    else d.fromArray(sabana.direccion, i * 3).multiplyScalar(deDentro ? -1 : 1)
    direcciones[k * 3] = d.x
    direcciones[k * 3 + 1] = d.y
    direcciones[k * 3 + 2] = d.z
    d.transformDirection(malla.matrixWorld)
    haciaFuera[k * 3] = d.x
    haciaFuera[k * 3 + 1] = d.y
    haciaFuera[k * 3 + 2] = d.z
    holguras[k] = deDentro ? HOLGURA_DE_LA_CARA_DE_DENTRO_MM : HOLGURA_DE_LA_CARA_DE_FUERA_MM
    if (deDentro) deLaCaraDeDentro.push(k)
  }
  const antes = performance.now()
  const sube = abultamientoMm({ posiciones, haciaFuera, holguras }, puntos, { maximoMm: ABULTAMIENTO_MAXIMO_MM })
  const vecindad = vecindadDe(g, vertices)
  for (let k = 0; k < n; k++) candidatoDe[candidatos[k]] = k
  tienda.deLaCaraDeDentro = Int32Array.from(deLaCaraDeDentro)
  tienda.colgadoDe = deLaCaraDeDentro.map((k) => sabana.colgado(candidatos[k]))
  // Y se tiende alrededor, por las aristas de la piel: de un vértice a sus vecinos que también se miraron.
  const verticeDe = (t: number, e: number) => (vecindad.indices ? vecindad.indices[t * 3 + e] : t * 3 + e)
  const vecinosDe = (k: number, visitar: (j: number) => void) => {
    const i = candidatos[k]
    for (let j = vecindad.inicio[i]; j < vecindad.inicio[i + 1]; j++) {
      const t = vecindad.triangulos[j]
      for (let e = 0; e < 3; e++) {
        const otro = candidatoDe[verticeDe(t, e)]
        if (otro >= 0 && otro !== k) visitar(otro)
      }
    }
    // Y a través de las heridas, como si no estuvieran: de un labio a su gemelo del otro (D-421).
    for (const j of sabana.gemelos(i)) {
      const otro = candidatoDe[j]
      if (otro >= 0 && otro !== k) visitar(otro)
    }
  }
  // Tendida, alisada y vuelta a tender (D-421): ver `alisarLaTienda`.
  const pide = sube.slice()
  tenderLaPiel(sube, posiciones, vecinosDe)
  alisarLaTienda(sube, pide, vecinosDe)
  tenderLaPiel(sube, posiciones, vecinosDe)
  for (let k = 0; k < n; k++) candidatoDe[candidatos[k]] = -1
  tienda.sube = sube
  tienda.msDeLaCuenta = performance.now() - antes
  return tienda
}

/** Abulta una piel con esos puntos, o la devuelve a su base si ya no hace falta. Devuelve si cambió. */
function abultarUnaPiel(malla: THREE.Mesh, puntos: Float32Array, mmPorUnidad: number, cuenta?: CuentaDeLaPiel): boolean {
  const g = malla.geometry
  const atributo = g.getAttribute('position') as THREE.BufferAttribute | undefined
  const normal = g.getAttribute('normal') as THREE.BufferAttribute | undefined
  const dentro = g.getAttribute(ATRIBUTO_DE_LA_CARA_DE_DENTRO) as THREE.BufferAttribute | undefined
  // Solo la piel vestida como piel, la que marcó `marcarLaCaraDeDentro`. La fascia superficial va con la piel en el caso
  // (se corta con ella) pero está debajo: subirla con la holgura de la piel la sacaría por encima de ella. Y las
  // posiciones tienen que ser decimales, como las escriben las heridas.
  if (!atributo || !normal || !dentro || atributo.itemSize !== 3 || !(atributo.array instanceof Float32Array)) return false
  const previa = ABULTADAS.get(malla)
  const sigue = previa && previa.atributo === atributo && previa.version === atributo.version ? previa : null
  if (previa && !sigue) ABULTADAS.delete(malla)
  if (!malla.visible || puntos.length === 0) {
    if (!sigue) return false
    quitarElAbultamiento(malla)
    return true
  }
  const base = sigue ? sigue.base : (atributo.array as Float32Array)
  const normalesBase = sigue ? sigue.normales : flotantesDe(normal)
  malla.updateWorldMatrix(true, false)
  const escala = (malla.matrixWorld.getMaxScaleOnAxis() || 1) * mmPorUnidad

  const pared = g.getAttribute(ATRIBUTO_DE_LA_PARED) as THREE.BufferAttribute | undefined
  // La piel se abulta como una sábana, desde su reposo (D-421): la cuenta se hace con la piel cerrada y sin bulto, y lo que
  // sube cada vértice se suma a donde esté ahora, con la herida abierta o apartada. Ver `sabanaDe`.
  const reposo = reposoDeLaPiel(malla, base, atributo.count)
  const sabana = sabanaDe(g, reposo, pared, dentro, escala)
  const candidatoDe = candidatoDeCadaVertice(g, atributo.count)
  const { candidatos, pared: deLaPared, direcciones, sube, deLaCaraDeDentro, colgadoDe, msDeLaCuenta } = tiendaDe(
    malla,
    sabana,
    reposo,
    puntos,
    mmPorUnidad,
    atributo.count,
    candidatoDe,
  )

  let desplazamientos = new Float32Array(0)
  let vertices: number[] = []
  if (candidatos.length > 0) {
    const n = candidatos.length
    for (let k = 0; k < n; k++) candidatoDe[candidatos[k]] = k
    // Lo que sube cada vértice sale del sitio donde está ahora y no de donde estaba en reposo (D-421): con la herida
    // abierta, un labio está lejos de su reposo, y lo que sube es lo que pide la piel de ese sitio, leída en la sábana
    // ya tendida (`encimaDe`). Llevado pegado a cada vértice desde su reposo, la retracción de la esquina de una L junto
    // al trozo desplazado juntaba vértices que subían 25 mm con otros que subían 10: 58 triángulos vueltos en la L del
    // tobillo, 3 leyéndolo donde está. Solo los primeros milímetros (`LO_QUE_SE_LEE_DONDE_ESTA_MM`): lo que un Farabeuf
    // aparta más allá va pegado. Lo que no se movió de su reposo sube lo suyo.
    const ahora = base
    const movidoMinimo = MOVIDO_PARA_LEER_LA_SABANA_MM / escala
    const desplazamientos3 = new Float32Array(n * 3)
    /** Lo que sube un reparto, en mm: se escribe en estas tres y no en un arreglo nuevo por vértice. */
    let subeX = 0, subeY = 0, subeZ = 0
    const subeEn = (r: Reparto) => {
      subeX = 0
      subeY = 0
      subeZ = 0
      for (let e = 0; e < r.cuantos; e++) {
        const j = r.de[e]
        const kj = candidatoDe[j]
        if (kj < 0) continue
        const largo = r.pesos[e] * sube[kj]
        subeX += sabana.direccion[j * 3] * largo
        subeY += sabana.direccion[j * 3 + 1] * largo
        subeZ += sabana.direccion[j * 3 + 2] * largo
      }
    }
    const seMovio = (i: number) => {
      const dx = ahora[i * 3] - reposo[i * 3], dy = ahora[i * 3 + 1] - reposo[i * 3 + 1], dz = ahora[i * 3 + 2] - reposo[i * 3 + 2]
      return Math.sqrt(dx * dx + dy * dy + dz * dz) > movidoMinimo
    }
    const hastaDondeSeLee = LO_QUE_SE_LEE_DONDE_ESTA_MM / escala
    /** Dónde se lee la sábana para el vértice `i`: donde está, o a `LO_QUE_SE_LEE_DONDE_ESTA_MM` de su reposo hacia allí. */
    const leerEn = (i: number) => {
      const dx = ahora[i * 3] - reposo[i * 3], dy = ahora[i * 3 + 1] - reposo[i * 3 + 1], dz = ahora[i * 3 + 2] - reposo[i * 3 + 2]
      const largo = Math.sqrt(dx * dx + dy * dy + dz * dz)
      const k = largo > hastaDondeSeLee ? hastaDondeSeLee / largo : 1
      return sabana.encimaDe(reposo[i * 3] + dx * k, reposo[i * 3 + 1] + dy * k, reposo[i * 3 + 2] + dz * k, i)
    }
    // Primero la cara de fuera, que es la que manda; se guarda aparte para que la de dentro lea la de fuera sin mezclar.
    const finalDe = new Float32Array(n)
    for (let k = 0; k < n; k++) {
      const i = candidatos[k]
      if (sabana.deDentro[i]) continue
      const r = seMovio(i) ? leerEn(i) : null
      if (r) subeEn(r)
      else {
        subeX = direcciones[k * 3] * sube[k]
        subeY = direcciones[k * 3 + 1] * sube[k]
        subeZ = direcciones[k * 3 + 2] * sube[k]
      }
      desplazamientos3[k * 3] = subeX / escala
      desplazamientos3[k * 3 + 1] = subeY / escala
      desplazamientos3[k * 3 + 2] = subeZ / escala
      finalDe[k] = Math.sqrt(subeX * subeX + subeY * subeY + subeZ * subeZ)
    }
    // La cara de dentro, con techo: sube lo suyo —más que la de fuera sobre el hueso, porque está más cerca de él y la
    // grasa se aplasta (D-331)— o lo de la de fuera que tiene encima, lo que sea más, pero nunca tanto que quede a menos
    // de la dermis de ella. Cada cara se tiende por su lado, y en la falda del bulto la de dentro, que parte de una cima
    // más alta, se tendía más ancha; bajo una incisión recién hecha, que corta distinto los caminos de cada cara, quedaba
    // 4 mm por encima de la de fuera: una mancha gris de dos dedos, el «vidrio» que se veía a un lado del corte. Se probó
    // a pedirle a la de fuera lo que necesitaba la de dentro y tender las dos juntas: la de fuera se llenó de bultos de un
    // centímetro, uno por cada racimo de vértices que se subía de golpe.
    for (let m = 0; m < deLaCaraDeDentro.length; m++) {
      const k = deLaCaraDeDentro[m]
      const c = colgadoDe[m]
      const i = candidatos[k]
      // Cuánto sube al final, por milímetro de la dirección que le toca.
      let final = sube[k]
      let ex = direcciones[k * 3], ey = direcciones[k * 3 + 1], ez = direcciones[k * 3 + 2]
      if (c) {
        subeEn(seMovio(i) ? (leerEn(i) ?? c) : c)
        const encima = Math.sqrt(subeX * subeX + subeY * subeY + subeZ * subeZ)
        const techo = encima + c.grosor - DERMIS_DE_LA_SABANA_MM
        final = Math.max(0, Math.min(Math.max(sube[k], encima), techo))
        // Hacia donde sube la de fuera que tiene encima; si esa no sube, por la suya, que es la misma de la sábana.
        if (encima > 1e-6) {
          ex = subeX / encima
          ey = subeY / encima
          ez = subeZ / encima
        }
      }
      desplazamientos3[k * 3] = ex * (final / escala)
      desplazamientos3[k * 3 + 1] = ey * (final / escala)
      desplazamientos3[k * 3 + 2] = ez * (final / escala)
      finalDe[k] = final
    }
    for (let k = 0; k < n; k++) candidatoDe[candidatos[k]] = -1
    if (cuenta) {
      cuenta.candidatos += n
      cuenta.msDeLaCuenta += msDeLaCuenta
    }
    const lista: number[] = []
    for (let k = 0; k < n; k++) {
      // Menos de una décima de milímetro no se ve, y cada vértice de más es una normal que rehacer.
      if (finalDe[k] < 0.1) continue
      vertices.push(candidatos[k])
      lista.push(desplazamientos3[k * 3], desplazamientos3[k * 3 + 1], desplazamientos3[k * 3 + 2])
    }
    // La pared, con su labio: lo que sube el vértice de la piel que tiene al lado **ahora**, que es el de su labio de arriba
    // o el de abajo. Antes se quedaba quieta mientras la piel de al lado subía hasta 30 mm. Y no el más cercano en reposo:
    // ahí los dos labios están en el mismo sitio, y con la herida abierta la mitad de la pared tomaba lo que sube el labio
    // de enfrente, a 35 mm, y cruzaba la herida como un hilo.
    let deLaParedSubidos = 0
    if (deLaPared.length > 0) {
      const ladoAhora = CELDA_DE_LA_SABANA_MM / escala
      const claveAhora = (x: number, y: number, z: number) => x + 4096 * (y + 4096 * z)
      // Solo importan las celdas que toca la pared o sus vecinas: repartir toda la piel del bulto costaba más que buscar.
      const interesan = new Set<number>()
      for (const i of deLaPared) {
        const cx = Math.floor(ahora[i * 3] / ladoAhora), cy = Math.floor(ahora[i * 3 + 1] / ladoAhora), cz = Math.floor(ahora[i * 3 + 2] / ladoAhora)
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) interesan.add(claveAhora(cx + dx, cy + dy, cz + dz))
      }
      const celdasAhora = new Map<number, number[]>()
      for (let k = 0; k < n; k++) {
        const i = candidatos[k]
        const c = claveAhora(Math.floor(ahora[i * 3] / ladoAhora), Math.floor(ahora[i * 3 + 1] / ladoAhora), Math.floor(ahora[i * 3 + 2] / ladoAhora))
        if (!interesan.has(c)) continue
        const enLaCelda = celdasAhora.get(c)
        if (enLaCelda) enLaCelda.push(k)
        else celdasAhora.set(c, [k])
      }
      for (const i of deLaPared) {
        const cx = Math.floor(ahora[i * 3] / ladoAhora), cy = Math.floor(ahora[i * 3 + 1] / ladoAhora), cz = Math.floor(ahora[i * 3 + 2] / ladoAhora)
        let mejor = -1
        let mejorD = Infinity
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            for (let dz = -1; dz <= 1; dz++) {
              const enLaCelda = celdasAhora.get(claveAhora(cx + dx, cy + dy, cz + dz))
              if (!enLaCelda) continue
              for (const k of enLaCelda) {
                const j = candidatos[k]
                const rx = ahora[j * 3] - ahora[i * 3], ry = ahora[j * 3 + 1] - ahora[i * 3 + 1], rz = ahora[j * 3 + 2] - ahora[i * 3 + 2]
                const d = rx * rx + ry * ry + rz * rz
                if (d < mejorD) {
                  mejorD = d
                  mejor = k
                }
              }
            }
          }
        }
        if (mejor < 0 || finalDe[mejor] < 0.1) continue
        vertices.push(i)
        lista.push(desplazamientos3[mejor * 3], desplazamientos3[mejor * 3 + 1], desplazamientos3[mejor * 3 + 2])
        deLaParedSubidos++
      }
    }
    if (cuenta) {
      cuenta.pared += deLaPared.length
      cuenta.deLaPared += deLaParedSubidos
    }
    desplazamientos = Float32Array.from(lista)
  }

  // Lo que el bulto da vuelta junto a una herida abierta se endereza como lo que dan vuelta los arrastres (D-421): sube
  // cada vértice por la dirección de la sábana, la de reposo, y junto a un labio apartado eso cruzaba los triángulos.
  const cortes = cadenaDeLaMalla(malla).map((h) => h.corte)
  const corte = cortes.at(-1)
  if (corte && vertices.length > 0 && corte.posiciones.length === base.length) {
    const conBulto = base.slice()
    vertices.forEach((i, k) => {
      conBulto[i * 3] += desplazamientos[k * 3]
      conBulto[i * 3 + 1] += desplazamientos[k * 3 + 1]
      conBulto[i * 3 + 2] += desplazamientos[k * 3 + 2]
    })
    if (enderezarPosiciones(cortes, conBulto)) {
      vertices = []
      const lista: number[] = []
      for (let i = 0; i < base.length / 3; i++) {
        const dx = conBulto[i * 3] - base[i * 3]
        const dy = conBulto[i * 3 + 1] - base[i * 3 + 1]
        const dz = conBulto[i * 3 + 2] - base[i * 3 + 2]
        if (dx === 0 && dy === 0 && dz === 0) continue
        vertices.push(i)
        lista.push(dx, dy, dz)
      }
      desplazamientos = Float32Array.from(lista)
    }
  }
  if (cuenta) cuenta.subidos += vertices.length
  if (vertices.length === 0) {
    if (!sigue) return false
    quitarElAbultamiento(malla)
    return true
  }
  // La primera vez se guarda la piel tal como está: es la base, sin nada nuestro encima, con su caja y su esfera.
  if (!sigue) {
    g.computeBoundingBox()
    g.computeBoundingSphere()
  }
  const guardada = sigue ?? {
    atributo,
    version: atributo.version,
    versionDeLaBase: atributo.version,
    base: (atributo.array as Float32Array).slice(),
    normales: normalesBase,
    vertices: new Uint32Array(0),
    desplazamientos: new Float32Array(0),
    caja: new THREE.Box3(),
    cajaDeLaBase: g.boundingBox?.clone() ?? new THREE.Box3(),
    esferaDeLaBase: g.boundingSphere?.clone() ?? new THREE.Sphere(),
  }
  const arreglo = atributo.array as Float32Array
  const vecindad = vecindadDe(g, atributo.count)
  // Lo de antes vuelve a la base, posiciones y normales; después se sube lo de ahora y se rehacen sus normales.
  for (const i of guardada.vertices) arreglo.set(guardada.base.subarray(i * 3, i * 3 + 3), i * 3)
  devolverNormales(normal, guardada.normales, conSuAnillo(guardada.vertices, vecindad))
  vertices.forEach((i, k) => {
    arreglo[i * 3] = guardada.base[i * 3] + desplazamientos[k * 3]
    arreglo[i * 3 + 1] = guardada.base[i * 3 + 1] + desplazamientos[k * 3 + 1]
    arreglo[i * 3 + 2] = guardada.base[i * 3 + 2] + desplazamientos[k * 3 + 2]
  })
  rehacerNormales(arreglo, normal, vecindad, conSuAnillo(vertices, vecindad))
  atributo.needsUpdate = true
  const cajaLocal = guardada.cajaDeLaBase.clone()
  const esferaLocal = guardada.esferaDeLaBase.clone()
  const local = new THREE.Vector3()
  for (const i of vertices) {
    local.set(arreglo[i * 3], arreglo[i * 3 + 1], arreglo[i * 3 + 2])
    cajaLocal.expandByPoint(local)
    esferaLocal.expandByPoint(local)
  }
  g.boundingBox = cajaLocal
  g.boundingSphere = esferaLocal
  // La caja de lo que subió, con lo que sube y un poco más: el hilo que cruza el borde del bulto también se apoya en él.
  const dondeSubio = new THREE.Box3()
  const w = new THREE.Vector3()
  for (const i of vertices) dondeSubio.expandByPoint(w.set(arreglo[i * 3], arreglo[i * 3 + 1], arreglo[i * 3 + 2]).applyMatrix4(malla.matrixWorld))
  dondeSubio.expandByScalar(RADIO_DEL_ABULTAMIENTO_MM / 2 / mmPorUnidad)
  ABULTADAS.set(malla, {
    ...guardada,
    version: atributo.version,
    vertices: Uint32Array.from(vertices),
    desplazamientos,
    caja: dondeSubio,
  })
  subirLasHeridas(malla)
  return true
}

/** Cuánto se abultó la piel, en mm, como mucho: para la sonda del lienzo y para las pruebas en el navegador. */
export function abultamientoMaximoMm(malla: THREE.Mesh, mmPorUnidad: number): number {
  const a = ABULTADAS.get(malla)
  if (!a) return 0
  const escala = (malla.matrixWorld.getMaxScaleOnAxis() || 1) * mmPorUnidad
  let mayor = 0
  for (let k = 0; k < a.desplazamientos.length; k += 3) {
    mayor = Math.max(mayor, Math.hypot(a.desplazamientos[k], a.desplazamientos[k + 1], a.desplazamientos[k + 2]) * escala)
  }
  return mayor
}

/**
 * Dónde subió más la piel, en el mundo: el punto ya subido y hacia dónde subió. Para la sonda, que encuadra ahí la cámara
 * y compara la piel con y sin el abultamiento.
 */
export function dondeSubioMas(malla: THREE.Mesh): { punto: THREE.Vector3; haciaFuera: THREE.Vector3 } | null {
  const a = ABULTADAS.get(malla)
  if (!a || a.vertices.length === 0) return null
  let mayor = -1
  let k = -1
  for (let j = 0; j < a.vertices.length; j++) {
    const largo = Math.hypot(a.desplazamientos[j * 3], a.desplazamientos[j * 3 + 1], a.desplazamientos[j * 3 + 2])
    if (largo > mayor) {
      mayor = largo
      k = j
    }
  }
  const i = a.vertices[k]
  const arreglo = a.atributo.array as Float32Array
  const punto = new THREE.Vector3(arreglo[i * 3], arreglo[i * 3 + 1], arreglo[i * 3 + 2]).applyMatrix4(malla.matrixWorld)
  const haciaFuera = new THREE.Vector3(a.desplazamientos[k * 3], a.desplazamientos[k * 3 + 1], a.desplazamientos[k * 3 + 2])
    .transformDirection(malla.matrixWorld)
  return { punto, haciaFuera }
}
