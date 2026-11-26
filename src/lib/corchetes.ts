/**
 * Los corchetes de la piel: la corchetera que los pone y el extractor que los saca (P-017 E16).
 *
 * Hasta E16 la piel se cerraba con corchetes solo desde el cierre de un clic, sin instrumento: la corchetera no estaba en el
 * catálogo, y un corchete puesto no se podía quitar sino deshaciendo la sutura entera.
 *
 * **Cómo se pone un corchete** (el manual MSD de reparar una laceración con grapas, el protocolo de la ambulancia de Queensland
 * y AMBOSS, en las fuentes de D-452):
 * - el ayudante evierte los bordes de la piel con dos pinzas de dientes, y quien opera pone la corchetera encima;
 * - la corchetera va perpendicular a la herida y centrada en ella: la flecha de su nariz, sobre la línea del corte;
 * - cada apretón del gatillo dobla un corchete y lo suelta a caballo de los dos labios;
 * - se avanza de una punta a la otra, cada 5 a 10 mm, mirando que los bordes queden afrontados.
 * Los errores más comunes, según el manual MSD, son no evertir los bordes y dejarlos montados uno sobre otro: sin evertir, el
 * corchete los mete hacia dentro y la cicatriz queda hundida.
 *
 * **Cómo se saca** (la ficha del extractor reutilizable de MSF y las instrucciones de los fabricantes): la zapata del extractor
 * entra bajo el centro del puente; al apretar los mangos, la hoja empuja ese centro por la ranura, el corchete se dobla en «M»
 * y las patas salen solas. Se aprieta sin tirar hacia arriba. Un corchete se saca para rehacer un tramo del cierre, o todos a
 * las dos semanas.
 *
 * **La carga.** La corchetera desechable trae 35 corchetes (la «35W» de las fichas: 35 anchos). Al acabarse se abre otra.
 *
 * Está aparte y sin `three`: lo que puede equivocarse sin que se note en la escena es qué se le dice a quien cierra.
 */

/** Los corchetes que trae la corchetera desechable de piel. */
export const CARGA_DE_LA_CORCHETERA = 35

/** Cada cuánto se pone un corchete, en mm: entre medio centímetro y uno (manual MSD). */
export const SEPARACION_DE_LOS_CORCHETES_MM = { min: 5, max: 10 } as const

/** Lo que se juzga de un corchete recién puesto. */
export interface CorcheteQueSePone {
  /** A cuántos mm, a lo largo de la herida, queda del corchete más cercano de esa herida. `null` si es el primero. */
  alMasCercanoMm: number | null
  /** Si el ayudante tiene con qué evertir los bordes: una pinza de dientes en la mesa. */
  evertidos: boolean
  /** Cuántos corchetes se han disparado con esta corchetera, contando este. */
  disparados: number
}

/**
 * Cuántos quedan en la corchetera después de disparar `disparados`. Al acabarse una se abre otra, así que la cuenta vuelve a
 * empezar: con el 35 quedan 0, y con el 36, 34 de la nueva.
 */
export function quedanEnLaCorchetera(disparados: number): number {
  if (!(disparados > 0)) return CARGA_DE_LA_CORCHETERA
  return CARGA_DE_LA_CORCHETERA - (((disparados - 1) % CARGA_DE_LA_CORCHETERA) + 1)
}

/** Lo que se dice de un corchete recién puesto, y si está bien. */
export function juicioDelCorchete(c: CorcheteQueSePone): { juicio: 'bien' | 'atencion'; texto: string } {
  const partes: string[] = []
  let atencion = false
  const { min, max } = SEPARACION_DE_LOS_CORCHETES_MM
  if (c.alMasCercanoMm === null) partes.push('Primer corchete, a caballo de la herida y con la flecha sobre la línea del corte.')
  else {
    const mm = Math.round(c.alMasCercanoMm)
    if (c.alMasCercanoMm < min) {
      atencion = true
      partes.push(`A ${mm} mm del más cercano: demasiado juntos, y el borde entre ellos se estrangula. Se ponen cada ${min} a ${max} mm.`)
    } else if (c.alMasCercanoMm > max) {
      atencion = true
      partes.push(`A ${mm} mm del más cercano: entre los dos la herida queda abierta. Se ponen cada ${min} a ${max} mm.`)
    } else partes.push(`Corchete a ${mm} mm del más cercano.`)
  }
  if (!c.evertidos) {
    atencion = true
    partes.push(
      'Sin una pinza de dientes en la mesa nadie evierte los bordes: el corchete los mete hacia dentro y la cicatriz queda hundida. El ayudante los levanta con dos Adson antes de cada disparo.',
    )
  }
  const quedan = quedanEnLaCorchetera(c.disparados)
  partes.push(
    quedan === 0
      ? `Se acabaron los ${CARGA_DE_LA_CORCHETERA} corchetes: la arsenalera abre otra corchetera.`
      : `Quedan ${quedan} de ${CARGA_DE_LA_CORCHETERA} en la corchetera.`,
  )
  return { juicio: atencion ? 'atencion' : 'bien', texto: partes.join(' ') }
}

/** Una puntada de la sutura, con lo que hace falta para saber si es un corchete y con qué otra forma par. */
export interface PuntadaConHilo {
  nuevaLinea: boolean
  hilo?: { tipo?: 'hilo' | 'corchete' } | null
}

/**
 * Dónde empieza cada corchete de la sutura: el índice de su primera punta. Un corchete son dos puntas seguidas, una en cada
 * labio (`planDelCierre`): la primera abre línea y la segunda no. Lo cosido a mano con la corchetera se guarda igual.
 * `hiloPorDefecto` es el de la sutura, para las puntadas que no traen el suyo (lo guardado antes de P-013).
 */
export function corchetesDeLaSutura(puntos: readonly PuntadaConHilo[], hiloPorDefecto?: { tipo?: 'hilo' | 'corchete' } | null): number[] {
  const esCorchete = (p: PuntadaConHilo) => (p.hilo ?? hiloPorDefecto)?.tipo === 'corchete'
  const salida: number[] = []
  for (let i = 0; i + 1 < puntos.length; i++) {
    if (esCorchete(puntos[i]) && esCorchete(puntos[i + 1]) && puntos[i].nuevaLinea && !puntos[i + 1].nuevaLinea) {
      salida.push(i)
      i++
    }
  }
  return salida
}

/** La sutura sin el corchete que empieza en `i`: sus dos puntas fuera, lo demás como estaba. */
export function sinElCorchete<T extends PuntadaConHilo>(puntos: readonly T[], i: number): T[] {
  return puntos.filter((_, k) => k !== i && k !== i + 1)
}

/**
 * Lo que se dice al sacar un corchete con el extractor. `quedan` son los que siguen en la sutura; `huecoMm`, lo que queda sin
 * corchete entre los dos de al lado, a lo largo de esa herida (`null` si el quitado estaba en una punta y no tiene vecino de un
 * lado).
 *
 * El hueco se dice porque la medida del cierre no lo ve: cuenta cuánto cierran los cruces en total, no dónde están (D-171).
 * Antes se decía «la herida se abre donde estaba este», y el cuadro del cierre seguía diciendo «cerrada»: con nueve corchetes en
 * 75 mm sobran cruces aunque falten dos seguidos.
 */
export function textoAlQuitarElCorchete(quedan: number, huecoMm: number | null = null): string {
  const como = 'Corchete retirado: la zapata bajo el centro del puente, se aprieta sin levantar y las patas salen solas.'
  if (quedan === 0) return `${como} Ya no queda ninguno: la herida está abierta para rehacer el cierre.`
  const cuantos = quedan === 1 ? 'Queda 1' : `Quedan ${quedan}`
  if (huecoMm === null) return `${como} ${cuantos} en la herida.`
  const mm = Math.round(huecoMm)
  const { min, max } = SEPARACION_DE_LOS_CORCHETES_MM
  if (huecoMm > max) {
    return `${como} ${cuantos}, y entre los de al lado quedan ${mm} mm sin corchete: ahí los bordes se separan. Ponga otro, a ${min} a ${max} mm de cada uno.`
  }
  return `${como} ${cuantos}; los de al lado quedan a ${mm} mm, y con eso basta.`
}

/** Lo que se dice al querer cerrar la piel con corchetes sin una corchetera en la mesa. */
export function avisoSinCorchetera(): string {
  return 'Sin una corchetera en la mesa no hay corchetes: pídasela a la arsenalera, o cierre la piel con hilo.'
}

/** Lo que se dice al picar con el extractor donde no hay un corchete. */
export function avisoDelExtractor(hayPuntosDeHilo: boolean): string {
  return hayPuntosDeHilo
    ? 'El extractor saca corchetes. Los puntos de hilo se cortan junto al nudo con la tijera y se tiran de él.'
    : 'Pique sobre un corchete: la zapata entra bajo el centro de su puente.'
}
