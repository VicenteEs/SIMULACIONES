/**
 * La hoja del PFNA en el cuello y la cabeza femoral (P-017 E11): la entrada en la punta del trocánter mayor, la apertura del fémur, la
 * aguja guía de 3,2 por el brazo de puntería a 130°, su medida, la cortical lateral abierta con la broca de 11, el túnel fresado al
 * largo medido, la hoja golpeada hasta el tope y bloqueada, y la distancia punta-ápice (TAD) que juzga dónde quedó.
 *
 * Como `enclavado.ts`, es puro y sin `three`: la escena mide sobre el hueso y aquí se decide qué significa. Los puntos van en mm, en un
 * marco cualquiera, siempre que todos estén en el mismo.
 *
 * Fuentes: la técnica quirúrgica del PFNA de Synthes (págs. 16 a 29) para la secuencia, el ángulo de 130°, la guía de 3,2, la serie de
 * hojas de 80 a 120 mm, la hoja entre 5 y 10 mm bajo la articulación y la guía a 5 mm o más; Baumgaertner y cols. (J Bone Joint Surg
 * Am, 1995) para la TAD y su umbral de 25 mm; la división de la cabeza en tercios en las dos proyecciones es la de Cleveland.
 */

export type Vec3 = readonly [number, number, number]

/** El ángulo cervicodiafisario del clavo y del brazo de puntería de la técnica: el PFNA viene en 125, 130 y 135. */
export const ANGULO_DEL_PFNA_GRADOS = 130
/**
 * Del extremo proximal del clavo al centro del agujero de la hoja, sobre su eje. La técnica no lo acota: es la propuesta con que se armó
 * el modelo (`scripts/instrumental/pfna.py`), y el brazo de puntería apunta ahí.
 */
export const HOJA_DESDE_EL_EXTREMO_DEL_CLAVO_MM = 60
export const DIAMETRO_DE_LA_GUIA_CEFALICA_MM = 3.2
export const DIAMETRO_DE_LA_HOJA_MM = 11
/** La serie de hojas: de 80 a 120 mm, de 5 en 5. */
export const LARGOS_DE_LA_HOJA_MM: readonly number[] = [80, 85, 90, 95, 100, 105, 110, 115, 120]
/** La punta de la guía, subcondral pero a 5 mm o más de la articulación. */
export const GUIA_A_LA_ARTICULACION_MINIMA_MM = 5
/** Hasta dónde la guía cuenta como subcondral: de ahí se restan de 5 a 10 mm al medir. */
export const GUIA_SUBCONDRAL_HASTA_MM = 10
/** La punta de la hoja, de 5 a 10 mm bajo la articulación. */
export const HOJA_A_LA_ARTICULACION_MINIMA_MM = 5
export const HOJA_A_LA_ARTICULACION_MAXIMA_MM = 10
/** La distancia punta-ápice que no se pasa (Baumgaertner, 1995). */
export const TAD_MAXIMA_MM = 25
/** La broca canulada de 17 que abre el fémur, y hasta dónde llega con su camisa de 20/17 contra el tope: la propuesta es la zona del clavo de 16,5. */
export const DIAMETRO_DE_LA_APERTURA_MM = 17
export const PROFUNDIDAD_DE_LA_APERTURA_MM = 80
/** Cuánto se puede girar el clavo con el mango para darle la anteversión, a cada lado, y de cuánto en cuánto. */
export const VERSION_MAXIMA_GRADOS = 30
export const PASO_DE_LA_VERSION_GRADOS = 5
/**
 * Lo que le falta al clavo para asentarse cuando ya no entra con la mano: la técnica lo mete a mano «tanto como se pueda» y solo
 * después pide golpes suaves. El tibial entra 40 mm a mano y el resto a golpes; el PFNA, al revés.
 */
export const FALTA_TRAS_LA_MANO_MM = 25
/** Un golpe suave sobre el escudo del mango: lo que avanza el clavo, en mm. Con 8, como el tibial, la altura de la hoja iba a saltos. */
export const GOLPE_SUAVE_MM = 4
/** La aguja de 3,2 con el motor por la camisa del brazo, en mm por segundo: despacio, porque se mira la fluoroscopia mientras entra. */
export const AVANCE_DE_LA_GUIA_CEFALICA_MM_POR_SEGUNDO = 12
/** Hasta dónde se deja entrar la aguja desde la cortical lateral: más allá de cualquier cabeza, para que se pueda equivocar y pasarse. */
export const GUIA_CEFALICA_MAXIMA_MM = 150

const f = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')

// ------------------------------------------------------------------------------------------------ vectores

const resta = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const suma = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const por = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
const punto = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cruz = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const largo = (a: Vec3) => Math.sqrt(punto(a, a))
const unitario = (a: Vec3): Vec3 => {
  const l = largo(a)
  return l > 1e-12 ? por(a, 1 / l) : [0, 0, 0]
}
/** Lo que queda de `v` en el plano perpendicular a `haz`: lo que se ve de él en una toma con el rayo a lo largo de `haz`. */
const enLaToma = (v: Vec3, haz: Vec3): Vec3 => resta(v, por(haz, punto(v, haz)))

// ------------------------------------------------------------------------------------------------ las dos tomas

/**
 * Los rayos de las dos tomas de la cadera. La AP va de delante atrás (`frente`). La axial cruza el cuello de lado a lado en el plano
 * frontal, perpendicular a él: en esa toma el cuello se ve entero, con su cortical anterior y la posterior, y la cabeza arriba. Es la
 * lateral de la cadera que se toma girando el arco hasta alinear el cuello, no la lateral del muslo.
 */
export function rayosDeLaCadera(p: { cuello: Vec3; frente: Vec3 }): { ap: Vec3; axial: Vec3 } {
  const n = unitario(p.cuello)
  const fr = unitario(p.frente)
  return { ap: fr, axial: unitario(cruz(n, fr)) }
}

export interface DistanciaPuntaApice {
  apMm: number
  axialMm: number
  /** La suma de las dos: la TAD. */
  tadMm: number
}

/**
 * La distancia punta-ápice (TAD, Baumgaertner 1995): en cada toma, de la punta del implante al ápice de la cabeza, que es donde la línea
 * del eje del cuello que pasa por el centro de la cabeza sale por su superficie. Se suman la de la AP y la de la axial. En las
 * radiografías hay que corregir la magnificación con el diámetro conocido del implante; aquí los puntos ya están en mm.
 */
export function distanciaPuntaApice(p: { punta: Vec3; centro: Vec3; radioMm: number; cuello: Vec3; frente: Vec3 }): DistanciaPuntaApice {
  const n = unitario(p.cuello)
  const rayos = rayosDeLaCadera(p)
  const enUnaToma = (haz: Vec3) => {
    const ejeVisto = unitario(enLaToma(n, haz))
    // La cabeza se ve como un círculo del mismo radio, y el ápice es donde el eje visto lo corta.
    const desdeElApice = resta(enLaToma(resta(p.punta, p.centro), haz), por(ejeVisto, p.radioMm))
    return largo(desdeElApice)
  }
  const apMm = enUnaToma(rayos.ap)
  const axialMm = enUnaToma(rayos.axial)
  return { apMm, axialMm, tadMm: apMm + axialMm }
}

export type ZonaAp = 'superior' | 'centro' | 'inferior'
export type ZonaAxial = 'anterior' | 'centro' | 'posterior'

/**
 * En qué tercio de la cabeza está la punta, en cada toma (Cleveland): en la AP, por encima o por debajo del eje del cuello, y en la axial,
 * por delante o por detrás. Un tercio es un tercio del diámetro: más allá de un tercio del radio a cada lado del eje. `arriba` es hacia
 * la cabeza del paciente, a lo largo del fémur. También da cuánto se aparta, con signo (+ arriba, + delante).
 */
export function zonasDeLaPunta(p: { punta: Vec3; centro: Vec3; radioMm: number; cuello: Vec3; frente: Vec3; arriba: Vec3 }): {
  ap: ZonaAp
  axial: ZonaAxial
  arribaMm: number
  delanteMm: number
} {
  const n = unitario(p.cuello)
  const fr = unitario(p.frente)
  const v = resta(p.punta, p.centro)
  // AP: en el plano frontal, la dirección que cruza el cuello hacia arriba.
  const nAp = unitario(enLaToma(n, fr))
  const arribaAp = enLaToma(p.arriba, fr)
  const sube = unitario(resta(arribaAp, por(nAp, punto(arribaAp, nAp))))
  // Axial: en el plano del cuello y del frente, la dirección que cruza el cuello hacia delante.
  const delante = unitario(resta(fr, por(n, punto(fr, n))))
  const arribaMm = punto(v, sube)
  const delanteMm = punto(v, delante)
  const tercio = p.radioMm / 3
  return {
    ap: arribaMm > tercio ? 'superior' : arribaMm < -tercio ? 'inferior' : 'centro',
    axial: delanteMm > tercio ? 'anterior' : delanteMm < -tercio ? 'posterior' : 'centro',
    arribaMm,
    delanteMm,
  }
}

/**
 * Cuánto le falta a un punto, avanzando por `direccion`, para salir de la cabeza por su superficie: lo que hay de la punta a la
 * articulación. Negativo si ya salió (la punta está en la articulación). `null` si la línea no pasa por la cabeza.
 */
export function distanciaALaArticulacion(p: { punta: Vec3; direccion: Vec3; centro: Vec3; radioMm: number }): number | null {
  const d = unitario(p.direccion)
  const w = resta(p.punta, p.centro)
  const b = punto(w, d)
  const c = punto(w, w) - p.radioMm * p.radioMm
  const disc = b * b - c
  if (disc < 0) return null
  const salida = -b + Math.sqrt(disc)
  // La salida por detrás de la punta: la punta ya pasó la superficie, tanto como lo que queda entre ella y la salida.
  return salida
}

// ------------------------------------------------------------------------------------------------ juicios

export interface JuicioCefalico {
  /** Se puede dejar ahí. */
  buena: boolean
  /** Centro-centro o inferior-centro, con la TAD bajo 25. */
  ideal: boolean
  aviso: string | null
}

/**
 * Juzga dónde quedó la punta de la guía o de la hoja: fuera de la cabeza, en el tercio superior o el anterior, o con la TAD sobre 25, no
 * sirve, porque es lo que se sale por arriba (cut-out). El tercio posterior se acepta con aviso.
 */
export function juzgarLaPosicionCefalica(p: {
  tadMm: number
  zonaAp: ZonaAp
  zonaAxial: ZonaAxial
  aLaArticulacionMm: number | null
  que: 'guía' | 'hoja'
}): JuicioCefalico {
  const la = p.que === 'guía' ? 'La guía' : 'La hoja'
  if (p.aLaArticulacionMm === null) {
    return { buena: false, ideal: false, aviso: `${la} no va hacia la cabeza femoral: se sale del cuello. Revise el giro y la altura del clavo.` }
  }
  if (p.aLaArticulacionMm < 0) {
    return { buena: false, ideal: false, aviso: `${la} atravesó la cabeza femoral y está ${f(-p.aLaArticulacionMm)} mm dentro de la articulación.` }
  }
  if (p.zonaAp === 'superior') {
    return {
      buena: false,
      ideal: false,
      aviso: `${la} va por el tercio superior de la cabeza en la AP: es la posición que más se sale por arriba (cut-out). Se busca el centro o la mitad inferior; hunda el clavo.`,
    }
  }
  if (p.zonaAxial === 'anterior') {
    return {
      buena: false,
      ideal: false,
      aviso: `${la} va por el tercio anterior de la cabeza en la axial: se sale con facilidad. Se busca el centro; gire el clavo hacia atrás.`,
    }
  }
  if (p.tadMm > TAD_MAXIMA_MM) {
    return {
      buena: false,
      ideal: false,
      aviso: `TAD de ${f(p.tadMm)} mm: pasa de ${TAD_MAXIMA_MM}. Con la punta lejos del ápice, el implante tiende a salirse por arriba de la cabeza (Baumgaertner, 1995).`,
    }
  }
  if (p.zonaAxial === 'posterior') {
    return { buena: true, ideal: false, aviso: `TAD de ${f(p.tadMm)} mm, pero ${la.toLowerCase()} va por el tercio posterior en la axial: se acepta, aunque se busca el centro.` }
  }
  return { buena: true, ideal: true, aviso: null }
}

/**
 * La punta de la guía y la articulación: dentro de la articulación no sirve; a menos de 5 mm, tampoco; hasta 10 mm es subcondral, que es lo
 * que se busca, y entonces al medir se restan de 5 a 10 mm para la hoja.
 */
export function juzgarLaGuiaCefalica(aLaArticulacionMm: number | null): { penetra: boolean; demasiadoCerca: boolean; subcondral: boolean; aviso: string | null } {
  if (aLaArticulacionMm === null) return { penetra: false, demasiadoCerca: false, subcondral: false, aviso: null }
  if (aLaArticulacionMm < 0) {
    return { penetra: true, demasiadoCerca: true, subcondral: false, aviso: `La punta de la guía salió de la cabeza: está ${f(-aLaArticulacionMm)} mm en la articulación. Retírela unos milímetros.` }
  }
  if (aLaArticulacionMm < GUIA_A_LA_ARTICULACION_MINIMA_MM) {
    return {
      penetra: false,
      demasiadoCerca: true,
      subcondral: true,
      aviso: `La punta de la guía está a ${f(aLaArticulacionMm)} mm de la articulación: se deja a ${GUIA_A_LA_ARTICULACION_MINIMA_MM} mm o más. Retírela un poco.`,
    }
  }
  return { penetra: false, demasiadoCerca: false, subcondral: aLaArticulacionMm <= GUIA_SUBCONDRAL_HASTA_MM, aviso: null }
}

/**
 * La hoja que conviene con la lectura del medidor: la de la serie cuya punta queda de 5 a 10 mm bajo la articulación y, si caben dos, la
 * más larga, que deja la TAD más baja. La lectura es lo que hay de la guía en el hueso, y la hoja de ese largo queda a ras de su punta;
 * si la guía está subcondral, la técnica resta de 5 a 10 mm. `null` si ninguna de la serie cabe.
 */
export function largoAconsejadoDeLaHoja(p: { lecturaMm: number; guiaALaArticulacionMm: number }): number | null {
  const hasta = p.lecturaMm + p.guiaALaArticulacionMm - HOJA_A_LA_ARTICULACION_MINIMA_MM
  const desde = p.lecturaMm + p.guiaALaArticulacionMm - HOJA_A_LA_ARTICULACION_MAXIMA_MM
  const caben = LARGOS_DE_LA_HOJA_MM.filter((l) => l >= desde - 1e-6 && l <= hasta + 1e-6)
  return caben.length ? caben[caben.length - 1] : null
}

/** El largo de la hoja elegido, contra lo medido: dónde quedará su punta respecto de la articulación. */
export function juzgarElLargoDeLaHoja(p: { largoMm: number; lecturaMm: number; guiaALaArticulacionMm: number }): {
  bien: boolean
  puntaALaArticulacionMm: number
  aviso: string | null
} {
  const puntaALaArticulacionMm = p.guiaALaArticulacionMm + p.lecturaMm - p.largoMm
  if (!LARGOS_DE_LA_HOJA_MM.includes(p.largoMm)) {
    return { bien: false, puntaALaArticulacionMm, aviso: `No hay hoja de ${f(p.largoMm)} mm: la serie va de 80 a 120, de 5 en 5.` }
  }
  if (puntaALaArticulacionMm < 0) {
    return { bien: false, puntaALaArticulacionMm, aviso: `Una hoja de ${f(p.largoMm)} mm pasaría la punta de la guía y entraría ${f(-puntaALaArticulacionMm)} mm en la articulación.` }
  }
  if (puntaALaArticulacionMm < HOJA_A_LA_ARTICULACION_MINIMA_MM) {
    return {
      bien: false,
      puntaALaArticulacionMm,
      aviso: `Con ${f(p.largoMm)} mm, la punta de la hoja quedaría a ${f(puntaALaArticulacionMm)} mm de la articulación: con menos de ${HOJA_A_LA_ARTICULACION_MINIMA_MM} se arriesga que la atraviese. Elija una más corta.`,
    }
  }
  if (puntaALaArticulacionMm > HOJA_A_LA_ARTICULACION_MAXIMA_MM) {
    return {
      bien: true,
      puntaALaArticulacionMm,
      aviso: `Con ${f(p.largoMm)} mm, la punta de la hoja quedaría a ${f(puntaALaArticulacionMm)} mm de la articulación: más de ${HOJA_A_LA_ARTICULACION_MAXIMA_MM}, lejos del hueso subcondral, y la TAD sube. Una más larga agarra mejor.`,
    }
  }
  return { bien: true, puntaALaArticulacionMm, aviso: null }
}

/**
 * La altura del clavo (pág. 18 de la técnica): la profundidad correcta es la que deja la hoja proyectada en la mitad inferior del cuello en
 * la AP. `arribaMm` es dónde cruza la línea de la hoja la cabeza, sobre el eje del cuello (+) o bajo él (−). Muy alta, hay que hundir el
 * clavo; muy baja, se hundió de más.
 */
export function juzgarLaAlturaDelClavo(p: { arribaMm: number; radioMm: number }): { bien: boolean; aviso: string | null } {
  const tercio = p.radioMm / 3
  if (p.arribaMm > tercio) {
    return { bien: false, aviso: `La hoja, proyectada, cruza la cabeza ${f(p.arribaMm)} mm por encima del eje del cuello: el clavo está alto. Húndalo a golpes suaves hasta que la línea quede en la mitad inferior.` }
  }
  if (p.arribaMm > 1) {
    return { bien: true, aviso: `La hoja, proyectada, va ${f(p.arribaMm)} mm por encima del eje del cuello: se acepta, pero la técnica la quiere en la mitad inferior.` }
  }
  if (p.arribaMm < -tercio * 1.6) {
    return { bien: false, aviso: `La hoja, proyectada, cruza la cabeza ${f(-p.arribaMm)} mm por debajo del eje: el clavo está hundido de más y la hoja saldría por la cortical inferior del cuello.` }
  }
  return { bien: true, aviso: null }
}

/**
 * La entrada de un clavo de fémur por el trocánter (pág. 16): en la AP, sobre la punta del trocánter mayor o un poco lateral a ella; en la
 * lateral, en la línea del canal medular. `alaPuntaMm` es lo que hay de la entrada a la punta en el plano frontal, `lateralMm` cuánto va
 * hacia fuera de ella (+) o hacia dentro (−), y `fueraDelCanalMm`, cuánto se aparta, por delante o por detrás, de la línea del canal.
 */
export function juzgarLaEntradaTrocanterea(p: { alaPuntaMm: number; lateralMm: number; fueraDelCanalMm: number }): { buena: boolean; aviso: string | null } {
  if (p.fueraDelCanalMm > 10) {
    return {
      buena: false,
      aviso: `La entrada se aparta ${f(p.fueraDelCanalMm)} mm de la línea del canal en la lateral: el clavo quedaría hacia delante o hacia atrás y la hoja no iría al centro del cuello.`,
    }
  }
  if (p.lateralMm < -8) {
    return {
      buena: false,
      aviso: `La entrada está ${f(-p.lateralMm)} mm por dentro de la punta del trocánter: hacia la fosa piriforme. El PFNA, con su desvío de 6°, entra por la punta o un poco por fuera.`,
    }
  }
  if (p.alaPuntaMm > 15) {
    return { buena: false, aviso: `La entrada está a ${f(p.alaPuntaMm)} mm de la punta del trocánter mayor: el PFNA entra por la punta o justo por fuera de ella.` }
  }
  if (p.alaPuntaMm > 8 || p.fueraDelCanalMm > 5) {
    return {
      buena: true,
      aviso: `Entrada aceptable, pero no ideal: a ${f(p.alaPuntaMm)} mm de la punta del trocánter y ${f(p.fueraDelCanalMm)} mm fuera de la línea del canal en la lateral. Revise la fluoroscopia.`,
    }
  }
  return { buena: true, aviso: null }
}

/** Un clavo cefalomedular por su nombre: el PFN y el PFNA, o el que dice «cefalomedular». */
export function esClavoCefalomedular(nombre: string | null | undefined): boolean {
  return /cefalomedular|\bpfn/i.test(nombre ?? '')
}

/** El PFNA lleva hoja; el PFN, tornillo cefálico y antirrotatorio. */
export function llevaHoja(nombreDelClavo: string | null | undefined): boolean {
  return /pfna/i.test(nombreDelClavo ?? '')
}

// ------------------------------------------------------------------------------------------------ la secuencia

export type PasoDeLaHoja = 'brazo' | 'guia' | 'medir' | 'abrir' | 'fresar' | 'hoja' | 'bloquear' | 'retirarLaGuia'

/** Lo hecho en el cuello, tal como lo mide la escena y lo juzga esta regla. */
export interface EstadoDeLaHoja {
  /** El giro del clavo con el mango, en grados: + hacia delante (más anteversión). */
  versionGrados: number
  /** Dónde cruza la línea del brazo la cabeza, antes de pasar la guía. `null` si no se pudo medir la cabeza. */
  linea: { arribaMm: number; delanteMm: number; zonaAp: ZonaAp; zonaAxial: ZonaAxial; altura: { bien: boolean; aviso: string | null } } | null
  guia: {
    avanceMm: number
    aLaArticulacionMm: number | null
    distancia: DistanciaPuntaApice
    zonaAp: ZonaAp
    zonaAxial: ZonaAxial
    juicio: JuicioCefalico
    articulacion: ReturnType<typeof juzgarLaGuiaCefalica>
  } | null
  medida: { lecturaMm: number; aconsejadoMm: number | null } | null
  corticalAbierta: boolean
  fresadoMm: number | null
  hoja: {
    largoMm: number
    bloqueada: boolean
    aLaArticulacionMm: number | null
    distancia: DistanciaPuntaApice
    zonaAp: ZonaAp
    zonaAxial: ZonaAxial
    juicio: JuicioCefalico
    largo: ReturnType<typeof juzgarElLargoDeLaHoja> | null
  } | null
  guiaRetirada: boolean
}

export const HOJA_VACIA: EstadoDeLaHoja = {
  versionGrados: 0,
  linea: null,
  guia: null,
  medida: null,
  corticalAbierta: false,
  fresadoMm: null,
  hoja: null,
  guiaRetirada: false,
}

/**
 * Lo que falta antes de cada paso, en el orden de la técnica: el brazo montado en el clavo asentado; la guía bien puesta; medida; la
 * cortical abierta con la broca; el túnel fresado al largo medido; la hoja; bloquearla; retirar la guía. Devuelve el paso que toca y lo
 * que le falta, o `null` si ya está todo.
 */
export function siguientePasoDeLaHoja(e: EstadoDeLaHoja, clavo: { asentado: boolean; brazo: boolean; llevaHoja: boolean }): { paso: PasoDeLaHoja; falta: string } | null {
  if (!clavo.llevaHoja) return null
  if (!clavo.asentado) return { paso: 'brazo', falta: 'el clavo asentado a su altura' }
  if (!clavo.brazo) return { paso: 'brazo', falta: 'el brazo de puntería montado en el clavo' }
  if (e.hoja?.bloqueada && e.guiaRetirada) return null
  if (e.hoja?.bloqueada) return { paso: 'retirarLaGuia', falta: 'retirar la aguja guía' }
  if (e.hoja) return { paso: 'bloquear', falta: 'bloquear la hoja girando el insertador a la derecha' }
  if (!e.guia || !e.guia.juicio.buena || e.guia.articulacion.demasiadoCerca) return { paso: 'guia', falta: 'la aguja guía de 3,2 bien puesta en la cabeza' }
  if (!e.medida) return { paso: 'medir', falta: 'medir la guía' }
  if (!e.corticalAbierta) return { paso: 'abrir', falta: 'abrir la cortical lateral con la broca de 11' }
  if (e.fresadoMm === null) return { paso: 'fresar', falta: 'fresar el túnel de la hoja al largo medido' }
  return { paso: 'hoja', falta: 'la hoja' }
}

/** Qué decir de cada paso del cuello, para la lista del recuadro. */
export function listaDeLaHoja(e: EstadoDeLaHoja): { paso: string; hecho: boolean; texto: string }[] {
  const tad = (d: DistanciaPuntaApice) => `TAD ${f(d.tadMm)} mm (AP ${f(d.apMm)} + axial ${f(d.axialMm)})`
  return [
    {
      paso: 'Línea del brazo',
      hecho: !!e.linea?.altura.bien && e.linea.zonaAxial === 'centro',
      texto: e.linea
        ? `cruza la cabeza en ${e.linea.zonaAp} en la AP y ${e.linea.zonaAxial} en la axial · giro ${e.versionGrados > 0 ? '+' : ''}${f(e.versionGrados)}°`
        : 'sin clavo con brazo',
    },
    {
      paso: 'Guía de 3,2',
      // Retirarla con la hoja ya bloqueada es su último paso bien hecho (pág. 27), no una guía que falta: sin esto la lista
      // terminaba la técnica con la guía marcada como pendiente.
      hecho: (!!e.guia?.juicio.buena && !e.guia.articulacion.demasiadoCerca) || (e.guiaRetirada && !!e.hoja?.bloqueada),
      texto: e.guia
        ? `${f(e.guia.avanceMm)} mm en el hueso · ${e.guia.aLaArticulacionMm === null ? 'fuera de la cabeza' : `a ${f(e.guia.aLaArticulacionMm)} mm de la articulación`} · ${tad(e.guia.distancia)} · ${e.guia.zonaAp}-${e.guia.zonaAxial}`
        : e.guiaRetirada
          ? e.hoja?.bloqueada
            ? 'retirada con la hoja ya bloqueada'
            : 'retirada'
          : 'sin pasar',
    },
    { paso: 'Medida', hecho: !!e.medida, texto: e.medida ? `${f(e.medida.lecturaMm)} mm de guía en el hueso${e.medida.aconsejadoMm ? ` · hoja de ${e.medida.aconsejadoMm}` : ''}` : 'sin medir' },
    { paso: 'Cortical lateral', hecho: e.corticalAbierta, texto: e.corticalAbierta ? 'abierta con la broca de 11' : 'cerrada' },
    { paso: 'Túnel de la hoja', hecho: e.fresadoMm !== null, texto: e.fresadoMm !== null ? `fresado a ${f(e.fresadoMm)} mm` : 'sin fresar' },
    {
      paso: 'Hoja',
      hecho: !!e.hoja?.bloqueada && e.hoja.juicio.buena,
      texto: e.hoja
        ? `${e.hoja.largoMm} mm · ${e.hoja.bloqueada ? 'bloqueada' : 'sin bloquear'} · ${tad(e.hoja.distancia)} · ${e.hoja.zonaAp}-${e.hoja.zonaAxial}${e.hoja.aLaArticulacionMm !== null ? ` · a ${f(e.hoja.aLaArticulacionMm)} mm de la articulación` : ''}`
        : 'sin poner',
    },
  ]
}

/** Para dibujar y medir: un punto que avanza `mm` por una dirección. */
export function avanzar(origen: Vec3, direccion: Vec3, mm: number): Vec3 {
  return suma(origen, por(unitario(direccion), mm))
}
