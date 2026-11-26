import * as THREE from 'three'

import { juicioDelGancho, type BajoQue, type JuicioDelGancho, type MedidaDelGancho } from '@/lib/placaEnGancho'
import { nombreDelNodo, type PlacaColocada } from './implantesEnLaEscena'

/**
 * El gancho de la placa de clavícula en la escena (P-017 E17): dónde queda su punta y a cuánto del acromion. La regla
 * —si reduce, si queda alta o baja, qué gancho probar— está en `src/lib/placaEnGancho.ts`; aquí se mide lo que pide.
 *
 * **Cómo se mide.** El modelo declara unos puntos de la cara de arriba de la punta del gancho (su meta `gancho.apoyo`).
 * Por cada uno se traza la recta de la normal de la placa y se buscan los huesos que la cruzan: el primero que queda
 * encima de la punta —o que la contiene, si el gancho se mete en él— es lo que el gancho tiene encima. Si es la
 * escápula, es el acromion, y la distancia de la punta a su cara de abajo es la holgura; lo que hay de su cara de
 * abajo a la de arriba, su grosor. Bajo el acromion, el gancho apoya donde menos holgura queda, así que de los puntos
 * se toma el de menor holgura.
 *
 * La recta se mira desde arriba y desde abajo y se juntan los cruces, como en `medirAlLoLargoDeUnaLinea`: three solo ve
 * las caras que su material dibuja, y con un material de una cara la cara de abajo del acromion no la ve quien baja.
 */

/** El acromion es de la escápula; lo otro que puede quedar sobre la punta, si la placa va muy medial, es la clavícula. */
const DE_LA_ESCAPULA = /esc[aá]pula|scapula|acromi/i
const DE_LA_CLAVICULA = /clav[ií]cula|clavicle/i

/** Hasta dónde se busca hueso a cada lado de la punta, en mm: un acromion de verdad no llega a 15 de grueso. */
const ALCANCE_MM = 40

export interface PuntoDelGancho {
  /** En el mundo, sobre la cara de arriba de la punta. */
  punto: THREE.Vector3
  bajo: BajoQue
  /** Lo que hay de la punta a la cara de abajo del hueso de encima, en mm: negativa si se mete en él. */
  holguraMm?: number
  /** Lo que mide de grueso el hueso de encima, a lo largo de la recta, en mm. */
  grosorMm?: number
  nodo?: string
}

export interface GanchoMedido {
  medida: MedidaDelGancho
  juicio: JuicioDelGancho
  puntos: PuntoDelGancho[]
  /** La normal de la placa en el mundo: la recta por la que se miró cada punto. */
  arriba: THREE.Vector3
}

interface Tramo {
  nodo: string
  /** De dónde a dónde lo cruza la recta, en mm a lo largo de la normal desde el punto: hacia arriba, positivo. */
  desde: number
  hasta: number
}

/**
 * Los tramos de hueso que cruza la recta que pasa por `punto` con la dirección `arriba`, hasta `ALCANCE_MM` a cada lado.
 * Cada hueso cerrado se cruza de a dos —entra y sale—, así que sus cruces, ordenados, se toman de a pares.
 */
export function tramosSobreLaRecta(
  punto: THREE.Vector3,
  arriba: THREE.Vector3,
  unidadesPorMm: number,
  huesos: THREE.Object3D[],
): Tramo[] {
  const alcance = ALCANCE_MM * unidadesPorMm
  const n = arriba.clone().normalize()
  const visibles = huesos.filter((h) => h.visible)
  const desdeArriba = new THREE.Raycaster(punto.clone().addScaledVector(n, alcance), n.clone().negate(), 0, 2 * alcance).intersectObjects(
    visibles,
    false,
  )
  const desdeAbajo = new THREE.Raycaster(punto.clone().addScaledVector(n, -alcance), n, 0, 2 * alcance).intersectObjects(visibles, false)
  const porHueso = new Map<THREE.Object3D, number[]>()
  const anotar = (objeto: THREE.Object3D, s: number) => {
    const lista = porHueso.get(objeto) ?? []
    lista.push(s)
    porHueso.set(objeto, lista)
  }
  for (const g of desdeArriba) anotar(g.object, (alcance - g.distance) / unidadesPorMm)
  for (const g of desdeAbajo) anotar(g.object, (g.distance - alcance) / unidadesPorMm)
  const tramos: Tramo[] = []
  for (const [objeto, lista] of porHueso) {
    // Con un material de dos caras, cada pasada ve las dos: la misma cara cae dos veces en el mismo sitio.
    const cruces = lista.sort((a, b) => a - b).filter((s, i, todos) => i === 0 || s - todos[i - 1] > 0.01)
    const nodo = nombreDelNodo(objeto)
    for (let i = 0; i + 1 < cruces.length; i += 2) tramos.push({ nodo, desde: cruces[i], hasta: cruces[i + 1] })
  }
  return tramos
}

/** Lo que tiene encima un punto de la punta: el primer tramo que termina por encima de él. */
function loDeEncima(tramos: Tramo[]): Omit<PuntoDelGancho, 'punto'> {
  const encima = tramos.filter((t) => t.hasta > 0).sort((a, b) => a.desde - b.desde)[0]
  if (!encima) return { bajo: 'nada' }
  const bajo: BajoQue = DE_LA_ESCAPULA.test(encima.nodo) ? 'acromion' : DE_LA_CLAVICULA.test(encima.nodo) ? 'clavicula' : 'nada'
  return { bajo, nodo: encima.nodo, holguraMm: encima.desde, grosorMm: encima.hasta - encima.desde }
}

/**
 * Mide el gancho de la placa puesta y lo juzga. `null` si la placa no tiene gancho, o si su modelo no lo declara: una
 * placa en gancho cargada antes de E17 no sabe dónde está su punta, y es mejor callar que juzgar a ciegas.
 */
export function medirElGancho(placa: PlacaColocada, huesos: THREE.Object3D[]): GanchoMedido | null {
  const g = placa.ganchoDelModelo
  if (!g || g.apoyo.length === 0) return null
  const unidadesPorMm = 1 / placa.milimetrosPorUnidad
  placa.grupo.updateMatrixWorld(true)
  const arriba = new THREE.Vector3(0, 1, 0).transformDirection(placa.grupo.matrixWorld).normalize()
  const puntos: PuntoDelGancho[] = g.apoyo.map(([x, y, z]) => {
    // El modelo está en metros y con la Y hacia arriba: la Z de Blender es su Y, y la Y de Blender, su −Z.
    const punto = placa.grupo.localToWorld(new THREE.Vector3(x / 1000, z / 1000, -y / 1000))
    return { punto, ...loDeEncima(tramosSobreLaRecta(punto, arriba, unidadesPorMm, huesos)) }
  })
  const bajoElAcromion = puntos.filter((p) => p.bajo === 'acromion').sort((a, b) => a.holguraMm! - b.holguraMm!)
  const apoya = bajoElAcromion[0]
  const sobreLaClavicula = placa.asiento ? placa.asiento.trozos.some((t) => DE_LA_CLAVICULA.test(t.nodo)) : true
  const medida: MedidaDelGancho = apoya
    ? {
        profundidadMm: g.profundidad,
        bajo: 'acromion',
        holguraMm: apoya.holguraMm,
        grosorDelAcromionMm: apoya.grosorMm,
        sobreLaClavicula,
      }
    : { profundidadMm: g.profundidad, bajo: puntos.some((p) => p.bajo === 'clavicula') ? 'clavicula' : 'nada', sobreLaClavicula }
  return { medida, juicio: juicioDelGancho(medida), puntos, arriba }
}
