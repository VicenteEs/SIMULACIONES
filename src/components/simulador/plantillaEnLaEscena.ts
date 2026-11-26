import * as THREE from 'three'
import type { ContornoDeLaPlaca } from '@/lib/contornoDeLaPlaca'
import {
  compararConLaPlantilla,
  copiarElHueso,
  sumarContornos,
  textoDeLaDiferencia,
  textoDeLaPlantilla,
  type HuesoBajoLaPlantilla,
} from '@/lib/plantillaDeAluminio'
import type { MetaDeRaiz } from '@/instrumental/modelo'
import { deformarLasMallas, guardarOriginales } from './deformacionDeLaPlaca'
import { clonarConRecursos, colocarPlaca, crearImplantes, soltarGrupo, type PlacaColocada } from './implantesEnLaEscena'
import { lugarDelSitio, type MesaDeModelado } from './mesaDeModelado'

/**
 * La plantilla de aluminio en la escena (P-017 E14). La regla —cómo copia el hueso y cómo se compara con la placa— está en
 * `src/lib/plantillaDeAluminio.ts`; aquí, apoyarla, doblarla y ponerla junto a la placa de la mesa de modelado.
 *
 * Se apoya **como una placa** (`colocarPlaca`), con el mismo asiento de sólido sobre sólido (P-009): así cae donde caería la placa, con el
 * largo por el eje del hueso, y las holguras que deja su cara de abajo son lo que tiene que copiar. No se suma a los implantes del paciente
 * —va en unos propios, que nadie atornilla— y no sale en la fluoroscopia: la plantilla se moldea y se retira antes de poner la placa.
 *
 * Se guarda con la sesión desde P-018 U6, y no la mesa de modelado: de la plantilla se guarda dónde se apretó y con qué modelo, y al
 * recargar se vuelve a moldear ahí (`sesionDeLoColocado.ts`). Antes no se guardaba —«un paso de preparación que se rehace con un
 * clic»—, pero el clic ya no se puede rehacer cuando la placa está atornillada encima.
 */
export interface PlantillaEnElHueso {
  /** La plantilla apoyada en el hueso, ya doblada con lo que copió. */
  placa: PlacaColocada
  contorno: ContornoDeLaPlaca
  /** La `s` de cada puente (el medio entre dos orificios), en mm desde el centro: donde se dobla y donde se compara. */
  puentesMm: number[]
  /** El modelo recto, fuera de la escena: de él sale la copia que se pone junto a la placa de la mesa. */
  modelo: THREE.Object3D
  /** La copia que está junto a la placa de la mesa de modelado, si hay placa en la mesa. */
  junto: THREE.Object3D | null
  /** Lo que se midió bajo la plantilla recta, antes de doblarla: de ahí salió lo que copió, y la sonda lo enseña para comprobarlo. */
  huesoDeLaRecta: HuesoBajoLaPlantilla | null
  /** Dónde se apretó y con qué modelo (P-018 U6): con esto se vuelve a moldear al recargar la página. */
  apretada?: { url: string; punto: THREE.Vector3; normal: THREE.Vector3 }
}

/** Lo que la consola dice de la plantilla. */
export interface EstadoDeLaPlantilla {
  /** «8 dobleces · flexión total 14° · torsión total 9°». */
  texto: string
  contactoPct: number
  holguraMediaMm: number
}

/** Cuántas veces se vuelve a apoyar y a medir la plantilla ya doblada: la primera la copia desde la recta, la segunda corrige. */
const PASADAS = 2

/** Lo que mide el asiento bajo la plantilla, en mm y en el marco del contorno (`s` a lo largo, `u` a lo ancho). */
export function huesoBajo(placa: PlacaColocada): HuesoBajoLaPlantilla | null {
  const cara = placa.cara
  const holguras = placa.holgurasDelAsiento
  if (!cara || !holguras) return null
  const mm = placa.milimetrosPorUnidad
  // Las celdas van de −medio a +medio en el marco de la placa: X a lo ancho y Z a lo largo. El largo del modelo es −Z, y el contorno lo
  // cuenta con `s = −z` desde el centro de su caja, que es donde está el centro de la cara (`desdeElOrigen`).
  const uMm = Array.from({ length: cara.columnas }, (_, i) => (-cara.medioAncho + ((i + 0.5) * 2 * cara.medioAncho) / cara.columnas) * mm)
  const sMm = Array.from({ length: cara.filas }, (_, j) => -(-cara.medioLargo + ((j + 0.5) * 2 * cara.medioLargo) / cara.filas) * mm)
  return { holgurasMm: Array.from(holguras, (h) => h * mm), sMm, uMm }
}

/** Los puentes de la plantilla: el medio entre cada par de orificios, en la `s` del contorno. */
function puentesDe(placa: PlacaColocada): number[] {
  const escala = placa.grupo.scale.x || 1
  // Como en la mesa (`orificiosSMm`): los orificios vienen en el marco de Blender (ancho, largo), y el centro del contorno es el de la caja.
  const centroZ = (placa.desdeElOrigen.z / escala) * 1000
  const orificios = placa.agujerosMm.map(([, largo]) => largo + centroZ).sort((a, b) => a - b)
  return orificios.slice(1).map((s, k) => (s + orificios[k]) / 2)
}

/**
 * Aprieta la plantilla contra el hueso en `punto`: la apoya recta, mide lo que queda bajo cada celda, la dobla con eso y la vuelve a apoyar
 * (`PASADAS`). Devuelve `null` si ahí no se puede apoyar —sin hueso debajo, o un modelo sin orificios—.
 */
export function moldearLaPlantilla(p: {
  escena: THREE.Scene
  modelo: THREE.Object3D
  nombre: string
  agujerosMm: [number, number][]
  meta?: Pick<MetaDeRaiz, 'grosor' | 'alturas' | 'formas' | 'largoDelOval'> | null
  punto: THREE.Vector3
  normal: THREE.Vector3
  ejeDelHueso: THREE.Vector3
  milimetrosPorUnidad: number
  huesos: THREE.Object3D[]
}): PlantillaEnElHueso | null {
  const apoyar = (contorno?: ContornoDeLaPlaca) =>
    colocarPlaca({
      escena: p.escena,
      plantilla: p.modelo,
      nombre: p.nombre,
      agujerosMm: p.agujerosMm,
      punto: p.punto,
      normal: p.normal,
      ejeDelHueso: p.ejeDelHueso,
      milimetrosPorUnidad: p.milimetrosPorUnidad,
      huesos: p.huesos,
      // Implantes propios: la plantilla no es la placa del paciente, y `colocarPlaca` quita los que haya en los que recibe.
      implantes: crearImplantes(),
      contorno,
      meta: p.meta,
    })
  let placa = apoyar()
  if (!placa) return null
  const puentesMm = puentesDe(placa)
  const huesoDeLaRecta = huesoBajo(placa)
  let contorno: ContornoDeLaPlaca = { dobleces: [], maniobras: [] }
  for (let pasada = 0; pasada < PASADAS; pasada++) {
    const hueso = huesoBajo(placa)
    if (!hueso) break
    const resto = copiarElHueso(hueso, puentesMm).contorno
    if (resto.dobleces.length === 0) break
    contorno = sumarContornos(contorno, resto)
    const doblada = apoyar(contorno)
    if (!doblada) break
    soltarGrupo(placa.grupo)
    placa = doblada
  }
  if (!placa.holgurasDelAsiento) {
    // Sin asiento no hubo hueso bajo la huella: la plantilla estaría flotando donde se apuntó.
    soltarGrupo(placa.grupo)
    return null
  }
  placa.grupo.traverse((o) => {
    // No es del paciente: ni la fluoroscopia ni el encuadre la cuentan, y el clic la atraviesa hasta el hueso, donde se vuelve a moldear.
    o.userData.deInterfaz = true
    o.raycast = () => {}
  })
  return { placa, contorno, puentesMm, modelo: clonarConRecursos(p.modelo), junto: null, huesoDeLaRecta }
}

export function estadoDeLaPlantilla(p: PlantillaEnElHueso): EstadoDeLaPlantilla {
  return {
    texto: textoDeLaPlantilla(p.contorno),
    contactoPct: p.placa.asiento?.contactoPct ?? 0,
    holguraMediaMm: p.placa.asiento?.holguraMediaMm ?? 0,
  }
}

/** Quita la copia de junto a la placa de la mesa, si sigue ahí. La mesa la suelta con ella cuando se quita la placa de la mesa. */
function quitarDeLaMesa(p: PlantillaEnElHueso) {
  if (p.junto?.parent) soltarGrupo(p.junto)
  p.junto = null
}

/**
 * Pone una copia de la plantilla, doblada como está, al lado de la placa de la mesa: es lo que se hace en el pabellón, sostener la plantilla
 * junto a la placa para ver dónde no calzan. Va **dentro del grupo de la mesa**, en su mismo marco y con su largo en el mismo sentido, así que
 * se mueve, se gira y se voltea con la placa, y la `s` de una es la de la otra. Al lado y no encima, para que se vean las dos.
 */
export function ponerJuntoALaPlaca(p: PlantillaEnElHueso, mesa: MesaDeModelado) {
  quitarDeLaMesa(p)
  const copia = clonarConRecursos(p.modelo)
  copia.position.set(0, 0, 0)
  copia.quaternion.identity()
  copia.updateMatrixWorld(true)
  const escala = copia.scale.y || 1
  const caja = new THREE.Box3().setFromObject(copia)
  if (caja.isEmpty()) {
    soltarGrupo(copia)
    return
  }
  // En metros, el marco local del modelo: la mesa trabaja en ese marco (`mesa.centro`), y la copia, dentro de su grupo, también.
  const centro = caja.getCenter(new THREE.Vector3()).divideScalar(escala)
  const tamano = caja.getSize(new THREE.Vector3()).divideScalar(escala)
  deformarLasMallas(guardarOriginales(copia), centro, p.contorno, tamano.z * 500)
  // Dentro del grupo de la mesa, que ya trae la escala del modelo: la copia no puede traer la suya encima.
  copia.scale.set(1, 1, 1)
  const separacion = (mesa.anchoMm / 2 + (tamano.x * 1000) / 2 + 6) / 1000
  copia.position.set(mesa.centro.x + separacion - centro.x, mesa.yMinimo - caja.min.y / escala, mesa.centro.z - centro.z)
  copia.traverse((o) => {
    o.userData.deInterfaz = true
  })
  mesa.grupo.add(copia)
  p.junto = copia
}

export function quitarLaPlantilla(p: PlantillaEnElHueso) {
  quitarDeLaMesa(p)
  soltarGrupo(p.placa.grupo)
  soltarGrupo(p.modelo)
}

/**
 * Si `punto` cae sobre la plantilla apoyada, dónde se apoyó: la placa que se pique ahí va a ese mismo sitio, con el mismo eje, y su centro
 * cae donde estaba el de la plantilla. Es como se hace: la placa se pone donde se moldeó la plantilla, y así la comparación de la mesa —que
 * cuenta desde el centro de las dos— vale en el hueso. Fuera de su huella, `null`: la placa va donde se pique.
 */
export function dondeEstuvoLaPlantilla(
  p: PlantillaEnElHueso,
  punto: THREE.Vector3,
): { punto: THREE.Vector3; normal: THREE.Vector3; ejeDelHueso: THREE.Vector3 } | null {
  const placa = p.placa
  const mm = placa.milimetrosPorUnidad
  const unidades = 1 / mm
  const centro = placa.grupo.localToWorld(placa.desdeElOrigen.clone().divideScalar(placa.grupo.scale.x || 1))
  const eje = new THREE.Vector3(0, 0, 1).applyQuaternion(placa.grupo.quaternion)
  const ancho = new THREE.Vector3(1, 0, 0).applyQuaternion(placa.grupo.quaternion)
  const d = punto.clone().sub(centro)
  // Unos milímetros de margen: el hueso bajo la plantilla queda a la vista por sus orificios y sus cantos, y se apunta a ojo.
  if (Math.abs(d.dot(eje)) > (placa.largoMm / 2 + 3) * unidades) return null
  if (Math.abs(d.dot(ancho)) > (placa.anchoMm / 2 + 4) * unidades) return null
  return { punto: placa.anclaje.punto.clone(), normal: placa.anclaje.normal.clone(), ejeDelHueso: placa.anclaje.ejeDelHueso.clone() }
}

/** Lo que la consola dice de la placa de la mesa contra la plantilla: si calza y, si no, lo que falta en cada puente. */
export function comparacionConLaPlaca(p: PlantillaEnElHueso, mesa: MesaDeModelado): { calza: boolean; diferencias: string[] } {
  // Los puentes de la plantilla que caen sobre la placa: hasta 3 mm antes de su extremo, que un puente en la punta no es un puente.
  const diferencias = compararConLaPlantilla(mesa.contorno, p.contorno, p.puentesMm, mesa.mitadMm - 3)
  return {
    calza: diferencias.length === 0,
    diferencias: diferencias.map((d) => `${textoDeLaDiferencia(d)}: ${lugarDelSitio(mesa, d.sMm) ?? 'en la placa'}.`),
  }
}
