/**
 * El drenaje aspirativo de Redon (P-017 E16): dónde se pone, por dónde sale y cómo se cierra encima sin pescarlo.
 *
 * Hasta E16 no había drenaje. En la osteosíntesis de la pierna se deja uno bajo la fascia, sobre la placa, para que el
 * hematoma no se junte en el lecho.
 *
 * **Cómo es** (las fichas de B. Braun, de pfm medical y de MSF, en las fuentes de D-452): un tubo de PVC de 50 cm y 4 mm
 * (CH 12), perforado en cruz en 13,5 a 15 cm de un extremo, con el otro montado en un trocar de acero.
 *
 * **Cómo se pone:**
 * - el tramo perforado va en el lecho de la herida, bajo la fascia, y se pone **antes de cerrarla**;
 * - el trocar atraviesa la piel de dentro hacia fuera por una **contraabertura** aparte, a un centímetro o más de la línea de
 *   sutura: el tubo que sale por la herida la abre y la infecta (las guías de drenajes quirúrgicos de las fuentes);
 * - **todos los agujeros quedan bajo la piel**: uno que queda fuera chupa aire y el frasco pierde el vacío. Si el lecho es
 *   más corto que el tramo perforado, se recorta la punta;
 * - se corta el trocar, se conecta el tubo al frasco de vacío y se fija a la piel con un punto.
 *
 * **Cómo se cierra encima.** Las puntadas de la fascia y de la piel no deben tomar el tubo donde cruza el labio camino de la
 * contraabertura. Una puntada que lo pesca lo deja anclado: al retirarlo no sale, o se corta y queda un trozo dentro (los
 * casos publicados de drenajes cosidos al cerrar, también en las fuentes).
 *
 * Está aparte y sin `three`. La escena (`drenajeEnLaEscena.ts`) mide las distancias y aquí se decide.
 */

/** El calibre del tubo, en charrières: un tercio de milímetro cada uno, así que 4 mm de diámetro. */
export const CALIBRE_DEL_DRENAJE_CH = 12
/** El radio del tubo, en mm. */
export const RADIO_DEL_DRENAJE_MM = CALIBRE_DEL_DRENAJE_CH / 3 / 2
/** Lo que mide el tramo perforado, en mm (B. Braun: 13,5 cm). */
export const PERFORADO_MM = 135
/** A cuánto, como poco, de la línea de sutura sale la contraabertura, en mm. */
export const SALIDA_MINIMA_MM = 10
/**
 * Lo menos que puede quedar del tramo perforado tras recortarlo, en mm: dos pares de agujeros. Con menos, el lecho es tan corto
 * —la punta casi en el labio— que el tubo no drena nada, y lo que se ve es que la punta se picó fuera del fondo.
 */
export const PERFORADO_MINIMO_MM = 20
/** Lo que se deja de tubo sin agujeros bajo la piel, junto a la contraabertura, para que el último agujero no asome, en mm. */
export const MARGEN_BAJO_LA_PIEL_MM = 5
/**
 * Hasta dónde, a lo largo de la herida, una puntada de ese labio toma el tubo que lo cruza, en mm: la mitad de la mordida de
 * la aguja (unos 3 mm) y el radio del tubo, con un milímetro de holgura.
 */
export const PESCA_MM = 5

/** Los planos que el tubo cruza camino de la contraabertura. */
export type PlanoDelDrenaje = 'fascia' | 'piel'

/** Lo que se mide al intentar poner el drenaje. */
export interface IntentoDeDrenaje {
  /** El plano que ya está cerrado o se empezó a cerrar, si alguno: el drenaje va antes. */
  planoYaCerrado: PlanoDelDrenaje | null
  /** A cuántos mm de la línea de la incisión queda la salida, medido sobre la piel. */
  salidaALaLineaMm: number
  /** Si la salida cae dentro de la herida abierta: entre sus labios. */
  salidaEnLaHerida: boolean
  /** Lo que mide el tubo bajo la piel, de su punta a la contraabertura, en mm. */
  dentroMm: number
}

export interface JuicioDelDrenaje {
  acepta: boolean
  juicio: 'bien' | 'atencion'
  texto: string
  /** Lo que se le recorta a la punta para que el tramo perforado quepa entero bajo la piel, en mm. */
  recorteMm: number
  /** Lo que queda del tramo perforado, bajo la piel, en mm. */
  perforadoDentroMm: number
}

/** Lo que dice la regla de un drenaje que se quiere poner así. */
export function juicioDelDrenaje(d: IntentoDeDrenaje): JuicioDelDrenaje {
  const nada = { recorteMm: 0, perforadoDentroMm: 0 }
  if (d.planoYaCerrado) {
    const cual = d.planoYaCerrado === 'fascia' ? 'La fascia ya está cerrada' : 'La piel ya está cerrada'
    return {
      ...nada,
      acepta: false,
      juicio: 'atencion',
      texto: `${cual}: el drenaje va en el lecho, debajo, y se pone antes de cerrar. Quite los puntos para ponerlo.`,
    }
  }
  if (d.salidaEnLaHerida || d.salidaALaLineaMm < SALIDA_MINIMA_MM) {
    const donde = d.salidaEnLaHerida ? 'por la herida' : `a ${Math.round(d.salidaALaLineaMm)} mm de la incisión`
    return {
      ...nada,
      acepta: false,
      juicio: 'atencion',
      texto: `No sale ${donde}: el tubo junto a la línea de sutura la abre y la infecta. El trocar sale por una contraabertura aparte, a ${SALIDA_MINIMA_MM} mm o más de la incisión.`,
    }
  }
  const cabe = Math.max(0, d.dentroMm - MARGEN_BAJO_LA_PIEL_MM)
  const recorteMm = Math.max(0, Math.ceil(PERFORADO_MM - cabe))
  const perforadoDentroMm = PERFORADO_MM - recorteMm
  if (perforadoDentroMm < PERFORADO_MINIMO_MM) {
    return {
      ...nada,
      acepta: false,
      juicio: 'atencion',
      texto: `Bajo la piel caben ${Math.round(cabe)} mm de tubo: no queda tramo perforado que drene. La punta va al fondo del lecho, lejos del labio por donde sale.`,
    }
  }
  const salida = `El trocar sale por la contraabertura, a ${Math.round(d.salidaALaLineaMm)} mm de la incisión, y se corta: el tubo va al frasco de vacío y se fija a la piel con un punto.`
  const agujeros =
    recorteMm > 0
      ? `El lecho es más corto que el tramo perforado: se recortan ${recorteMm} mm de la punta, para que todos los agujeros queden bajo la piel.`
      : `Los ${String(PERFORADO_MM / 10).replace('.', ',')} cm perforados quedan enteros bajo la piel.`
  return {
    acepta: true,
    juicio: 'bien',
    texto: `Drenaje en el lecho. ${agujeros} ${salida} Al cerrar encima, que ninguna puntada lo tome.`,
    recorteMm,
    perforadoDentroMm,
  }
}

/** Dónde cruza el tubo el labio de una herida, camino de la contraabertura. */
export interface CruceDelDrenaje {
  plano: PlanoDelDrenaje
  incision: number
  /** De 0 a 1 a lo largo de esa herida. */
  t: number
  lado: 1 | -1
  /** Lo que mide esa herida, para pasar `t` a milímetros. */
  largoMm: number
}

/** Una puntada de la sutura, con el labio en que está y dónde. */
export interface PuntadaEnElLabio {
  incision: number
  t: number
  lado: 1 | -1
}

/**
 * Las puntadas que pescan el drenaje: las del labio que el tubo cruza, a menos de `PESCA_MM` de donde lo cruza. Las del
 * labio de enfrente no lo tocan.
 */
export function puntadasQuePescan(puntadas: readonly (PuntadaEnElLabio | null)[], cruces: readonly CruceDelDrenaje[]): number[] {
  const salida: number[] = []
  puntadas.forEach((p, i) => {
    if (!p) return
    if (cruces.some((c) => c.incision === p.incision && c.lado === p.lado && Math.abs(p.t - c.t) * c.largoMm <= PESCA_MM)) salida.push(i)
  })
  return salida
}

/**
 * Corre las puntadas del cierre de un clic que pescarían el drenaje justo fuera de su alcance, a lo largo de la herida: el
 * cierre asistido cose como lo haría quien opera, dejando libre el tubo. Se corren todas las que caen cerca del cruce, de
 * los dos lados —un corchete o un punto simple son dos puntas a la misma altura, y no se separan—. Devuelve el plan corrido
 * y cuántas puntadas se movieron.
 */
export function apartarDelDrenaje<T extends { t: number; lado: 1 | -1 }>(
  plan: readonly T[],
  cruce: Pick<CruceDelDrenaje, 't' | 'largoMm'> | null,
): { plan: T[]; corridas: number } {
  if (!cruce || !(cruce.largoMm > 0)) return { plan: [...plan], corridas: 0 }
  const alcance = (PESCA_MM + 1) / cruce.largoMm
  let corridas = 0
  const corrido = plan.map((p) => {
    const d = p.t - cruce.t
    if (Math.abs(d) * cruce.largoMm > PESCA_MM) return p
    corridas += 1
    const t = Math.min(1, Math.max(0, cruce.t + (d >= 0 ? alcance : -alcance)))
    return { ...p, t }
  })
  return { plan: corrido, corridas }
}

/** Lo que se dice cuando una puntada pesca el drenaje. */
export function avisoDelDrenajePescado(): string {
  return 'Esa puntada tomó el drenaje donde cruza el labio: queda anclado, y al retirarlo no sale o se corta dentro. Deshágala y cosa a un lado del tubo.'
}

/** Lo que se dice al picar con el drenaje fuera del lecho de la herida. */
export function avisoDeLaPuntaDelDrenaje(): string {
  return 'La punta del drenaje va en el lecho de la herida, bajo la fascia: pique en el fondo de la herida abierta, y después en la piel, a un lado, donde saldrá el trocar.'
}
