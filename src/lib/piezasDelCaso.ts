/**
 * Las reglas de la lista de piezas de un caso.
 *
 * Están aquí y no dentro del taller porque son decisiones que pueden estar mal
 * sin que se note. Un caso con dos fragmentos móviles no da ningún error: se
 * abre, se juega, y el residente reduce uno mientras el otro se queda donde
 * estaba. Un desplazamiento convertido con la escala equivocada sale mil veces
 * grande y la consola lo mide contra sí mismo sin quejarse. Ninguna de las dos
 * cosas se ve mirando la pantalla, y las dos se ven mirando una prueba.
 */

import { PAPEL_POR_NOMBRE, rolDeSistema } from '@/atlas/clasificacion'
import { transformacionValida, type TransformacionRigida } from './transformacionRigida'

export type RolDePieza = 'piel' | 'musculo' | 'hueso' | 'fragmento' | 'implante' | 'fascia' | 'vaso' | 'nervio'

export interface PiezaEnEdicion {
  nodo?: unknown
  rol?: unknown
  etiqueta?: unknown
  [clave: string]: unknown
}

const nodoDe = (p: PiezaEnEdicion): string => (typeof p.nodo === 'string' ? p.nodo : '')

/** Los nombres de objeto ya declarados, sin los vacíos. */
export const nodosDeclarados = (piezas: PiezaEnEdicion[]): string[] =>
  piezas.map(nodoDe).filter(Boolean)

/** ¿Hay ya una pieza marcada como el fragmento que el residente reduce? */
export const hayFragmento = (piezas: PiezaEnEdicion[]): boolean =>
  piezas.some((p) => p.rol === 'fragmento')

/**
 * Los ocho papeles que acepta el `select` de `rol` en `src/collections/Cirugias.ts`.
 *
 * `fascia` va detrás de los cinco primeros (P-006): la capa entre la piel y el músculo. Va al final y no entre
 * medias porque así lo ordena Postgres al añadir un valor a un enumerado, y la prueba compara la lista tal cual.
 * `vaso` y `nervio` (P-012 E6) van detrás de ella por lo mismo.
 *
 * Una copia, sí, y por eso vigilada: `tests/unit/exportarAlSimulador.test.ts`
 * la compara con las opciones de la colección. Sin esa prueba, un papel nuevo
 * añadido allí haría que el taller descartara en silencio las propuestas que
 * lo usen.
 */
export const ROLES_DE_PIEZA: readonly RolDePieza[] = [
  'piel',
  'musculo',
  'hueso',
  'fragmento',
  'implante',
  'fascia',
  'vaso',
  'nervio',
]

/**
 * ¿Es un vaso o un nervio? (P-012 E6).
 *
 * Son las «estructuras nobles» del quirófano: lo que se busca, se identifica y se aparta. No forman un plano
 * propio —van entre los músculos, y la consola los enciende, los apaga, los separa y los cose con el plano
 * muscular— pero tampoco son músculo: un músculo se corta para llegar al hueso, y una arteria cortada es una
 * complicación. Hasta E6 eran «músculo», y cortar la arteria tibial anterior pesaba lo mismo que cortar el
 * tibial anterior: nada.
 *
 * Vive aquí, con los papeles, para que las tres traducciones de papel a capa —`capaDelRol` de la consola,
 * `planoDelRol` de los planos blandos y `capaBlandaDelRol` de la disección— lo pregunten al mismo sitio. Con
 * una copia en cada una, el próximo papel acabaría en el plano muscular para una y fuera de todo para otra, y
 * el vaso se apagaría con el músculo pero no se dejaría separar con él.
 */
export const esEstructuraNoble = (rol: unknown): rol is 'vaso' | 'nervio' => rol === 'vaso' || rol === 'nervio'

const esRolDePieza = (valor: unknown): valor is RolDePieza =>
  typeof valor === 'string' && (ROLES_DE_PIEZA as readonly string[]).includes(valor)

/**
 * El papel que escribe el archivo, puesto al día (P-012 E6), o `null` si no escribe ninguno que se entienda.
 *
 * El exportador del atlas escribe el papel que daba `ROL_DE_SISTEMA` el día de la exportación y, al lado, el sistema,
 * para poder rehacerlo si la tabla cambia (`exportarAtlas.ts`). Cambió en E6: hasta entonces las arterias, las venas y
 * los nervios salían como «músculo», y así los traen todos los modelos exportados antes. Con el sistema al lado, ese
 * «músculo» se lee como lo que es. Sin esto, ningún modelo de antes tendría un solo vaso, y la lesión solo podría pasar
 * en los que se exporten de nuevo.
 *
 * Solo ese cambio, y no rehacer el papel entero desde el sistema: el fragmento no sale de él (lo marca quien parte el
 * hueso en el taller), y la fascia superficial va con la piel aunque su sistema no sea el de la piel.
 */
function rolDelArchivo(datos: { rol?: unknown; sistema?: unknown; nombreOriginal?: unknown }): RolDePieza | null {
  if (!esRolDePieza(datos.rol)) return null
  // La cintilla iliotibial salió «músculo» de todas las exportaciones hasta D-468. Su nombre original viaja al lado
  // (`nombreOriginal`), y por él se pone al día, como los vasos por el sistema: sin esto, la cadera de cada caso ya
  // armado seguiría pidiendo cortarla dos veces, y solo la tendrían bien los modelos exportados de nuevo.
  if (datos.rol === 'musculo' && typeof datos.nombreOriginal === 'string' && Object.hasOwn(PAPEL_POR_NOMBRE, datos.nombreOriginal)) {
    return PAPEL_POR_NOMBRE[datos.nombreOriginal]
  }
  if (datos.rol === 'musculo' && typeof datos.sistema === 'string') {
    const deHoy = rolDeSistema(datos.sistema)
    if (esEstructuraNoble(deHoy)) return deHoy
  }
  return datos.rol
}

/**
 * Lo que un objeto del modelo dice de sí mismo: qué papel le toca y cómo se
 * llama en pantalla.
 */
export interface PropuestaDelModelo {
  nodo: string
  rol: RolDePieza
  etiqueta: string
  /**
   * A dónde vuelve el trozo reducido, si el archivo lo trae (D-304): lo escribe la exportación del taller en el
   * fragmento. Va en la propuesta para que llegue al caso como llega el rol, sin pulsar «Reducir automáticamente».
   */
  posicionReducida?: TransformacionRigida
}

/**
 * Lee la propuesta que el exportador del atlas deja pegada a un objeto.
 *
 * Llega por `userData`, que es donde `GLTFLoader` copia los `extras` de glTF
 * (ver `src/lib/glb.ts`). Se exigen las dos cosas —un rol de `ROLES_DE_PIEZA` y una
 * etiqueta con texto— y si falta cualquiera no hay propuesta. No es rigor por
 * rigor: un modelo que sale de Blender puede traer propiedades personalizadas
 * con esos mismos nombres y cualquier contenido, y un `rol: "Hueso"` con
 * mayúscula convertido en fila dejaría una pieza con un papel que ningún filtro
 * de la consola reconoce. Sin propuesta, el objeto se trata exactamente igual
 * que antes de que existiera esto.
 */
export function propuestaDelNodo(nodo: string, datos: unknown): PropuestaDelModelo | null {
  if (!nodo || !datos || typeof datos !== 'object') return null
  const escrito = datos as { rol?: unknown; sistema?: unknown; nombreOriginal?: unknown; etiqueta?: unknown; posicionReducida?: unknown }
  const { etiqueta, posicionReducida } = escrito
  const rol = rolDelArchivo(escrito)
  if (!rol) return null
  if (typeof etiqueta !== 'string' || !etiqueta.trim()) return null
  // Con la misma desconfianza que lo que llega de la base: un objeto de Blender puede traer una propiedad con ese nombre
  // y cualquier cosa dentro, y siete números que no son un giro mandarían el trozo a cualquier parte.
  const reducida = transformacionValida(posicionReducida)
  return { nodo, rol, etiqueta: etiqueta.trim(), ...(reducida ? { posicionReducida: reducida } : {}) }
}

/**
 * El papel que sugiere el nombre de un objeto, para los modelos que no lo traen escrito (D-176).
 *
 * Los modelos que salen del atlas dicen su papel en `userData.rol`; uno hecho a mano en Blender no dice nada, y entonces
 * lo único que hay es el nombre. Se reconoce lo evidente —«Piel», «skin», «Musculos», «Tibia», «Femur»…— y nada más:
 * un nombre que no se entiende se queda sin papel, como hasta ahora, en vez de adivinarlo. Sin acentos y sin mayúsculas,
 * porque los nombres que deja Blender vienen de cualquier manera.
 */
export function rolPorElNombre(nodo: string): RolDePieza | null {
  const n = nodo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  if (/\b(piel|skin|integument)|^piel|piel_|_piel/.test(n)) return 'piel'
  if (/(placa|plate|tornillo|screw|clavo|nail|implante|implant)/.test(n)) return 'implante'
  // La fascia profunda es su propia capa (P-006); la superficial va con la piel (se incide con ella). El
  // tensor de la fascia lata es un músculo que lleva la palabra en el nombre: no es fascia.
  if (/(fascia|aponeuros)/.test(n) && !/tensor/.test(n)) return /superficial/.test(n) ? 'piel' : 'fascia'
  // Los vasos y los nervios antes que el músculo y que el hueso (P-012 E6): «Musculocutaneous nerve» es un nervio
  // aunque nombre al músculo, y «Left anterior tibial artery» una arteria aunque nombre a la tibia. Primero el
  // vaso, porque la arteria que acompaña a un nervio lleva el del nervio en el nombre y sigue siendo arteria. «arter» y no
  // «arteri», como en `aspectoDe`: en inglés es «artery», y con «arteri» la tibial anterior caía en la regla del hueso.
  if (/(arter|vena|vein|vaso|vascular)/.test(n)) return 'vaso'
  if (/(nervi|nerve)/.test(n)) return 'nervio'
  if (/(muscul|muscle|tendon|conectivo|connective|ligament)/.test(n)) return 'musculo'
  if (
    /(hueso|bone|esquelet|skelet|tibia|femur|peron|fibul|humer|radio|radius|cubito|ulna|clavicul|escapul|scapul|pelvis|vertebr|astragal|talus|calcane|metatars|metacarp|falange|phalan|rotula|patella|carpo|tarso|craneo|costill)/.test(
      n,
    )
  ) {
    return 'hueso'
  }
  return null
}

/**
 * Las piezas con que se juega un caso: las que declara, más el papel que el modelo da a lo que el caso no declaró (D-176).
 *
 * Todas las herramientas del simulador deciden por el papel de cada objeto: el bisturí corta lo que es piel, la broca
 * perfora lo que es hueso, los separadores se apoyan en la piel o el músculo, la fluoroscopia pinta cada cosa con su
 * densidad. Ese papel solo salía de la lista de piezas del caso, de modo que en una cirugía recién creada —sin haber
 * pulsado «Rellenar desde el modelo»— no había piel para nadie: el bisturí dibujaba la línea roja y no cortaba, y la
 * consola decía «encienda la capa Piel» con la piel a la vista. El modelo ya traía escrito qué es cada cosa.
 *
 * Reglas, y por qué:
 *  - **Lo declarado manda.** Si el traumatólogo dijo que un objeto es hueso, es hueso, diga lo que diga el archivo.
 *  - Lo que el caso no declara toma el papel que escribe el exportador del atlas (`userData.rol`), y si no lo trae, el
 *    que sugiere su nombre (`rolPorElNombre`). Lo que no se entiende se queda fuera, como antes.
 *  - **Un solo fragmento.** Si el caso ya marcó cuál es el fragmento que se mide, otro que el archivo llame «fragmento»
 *    entra como hueso: dos fragmentos móviles se juegan sin ningún error y el residente reduce el que no se mide.
 *  - **La posición reducida del archivo llena el hueco, no pisa** (D-304). Una fila declarada sin la suya toma la que
 *    trae su objeto: no tenerla no es haber decidido que el trozo va donde está, sino que el caso no lo sabía, y la
 *    exportación del taller ahora lo escribe. Una fila que ya trae la suya —la de «Reducir automáticamente»— se queda
 *    con ella.
 */
export function piezasConLasDelModelo<
  T extends { nodo: string; rol: RolDePieza; etiqueta?: string | null; posicionReducida?: TransformacionRigida | null },
>(
  declaradas: readonly T[],
  nodosDelModelo: readonly { nodo: string; datos: unknown }[],
): (T | { nodo: string; rol: RolDePieza; etiqueta: string; posicionReducida?: TransformacionRigida })[] {
  if (nodosDelModelo.length === 0) return [...declaradas]
  const reducidaDelArchivo = new Map<string, TransformacionRigida>()
  for (const { nodo, datos } of nodosDelModelo) {
    const escrita = datos && typeof datos === 'object' ? (datos as { posicionReducida?: unknown }).posicionReducida : null
    const reducida = transformacionValida(escrita)
    if (nodo && reducida && !reducidaDelArchivo.has(nodo)) reducidaDelArchivo.set(nodo, reducida)
  }
  let completadas = 0
  const conLaDelArchivo = declaradas.map((p) => {
    const delArchivo = p.posicionReducida ? undefined : reducidaDelArchivo.get(p.nodo)
    if (!delArchivo) return p
    completadas += 1
    return { ...p, posicionReducida: delArchivo }
  })
  const declarados = new Set(declaradas.map((p) => p.nodo))
  let hayFragmentoDeclarado = declaradas.some((p) => p.rol === 'fragmento')
  const anadidas: { nodo: string; rol: RolDePieza; etiqueta: string; posicionReducida?: TransformacionRigida }[] = []
  for (const { nodo, datos } of nodosDelModelo) {
    if (!nodo || declarados.has(nodo)) continue
    const escrito = datos && typeof datos === 'object' ? (datos as { rol?: unknown; sistema?: unknown; nombreOriginal?: unknown; etiqueta?: unknown }) : {}
    let rol: RolDePieza | null = rolDelArchivo(escrito) ?? rolPorElNombre(nodo)
    if (!rol) continue
    if (rol === 'fragmento') {
      if (hayFragmentoDeclarado) rol = 'hueso'
      else hayFragmentoDeclarado = true
    }
    const etiqueta = typeof escrito.etiqueta === 'string' && escrito.etiqueta.trim() ? escrito.etiqueta.trim() : nodo
    declarados.add(nodo)
    const reducida = reducidaDelArchivo.get(nodo)
    anadidas.push({ nodo, rol, etiqueta, ...(reducida ? { posicionReducida: reducida } : {}) })
  }
  if (anadidas.length === 0 && completadas === 0) return [...declaradas]
  return [...conLaDelArchivo, ...anadidas]
}

/** Las propuestas de un modelo entero, en el orden en que trae los objetos. */
export function propuestasDelModelo(
  nodos: { nodo: string; datos: unknown }[],
): PropuestaDelModelo[] {
  const vistos = new Set<string>()
  const salida: PropuestaDelModelo[] = []
  for (const { nodo, datos } of nodos) {
    const propuesta = propuestaDelNodo(nodo, datos)
    if (!propuesta || vistos.has(nodo)) continue
    vistos.add(nodo)
    salida.push(propuesta)
  }
  return salida
}

/**
 * Añade una pieza señalada en el modelo.
 *
 * Si ya estaba, devuelve la lista igual: pinchar dos veces el mismo hueso es lo
 * más fácil del mundo y duplicar la fila dejaría dos entradas para un objeto,
 * con papeles distintos y sin manera de saber cuál manda.
 *
 * Sin propuesta, la primera que entra se propone como fragmento, porque es el
 * papel que el caso necesita sí o sí y el único que no se puede deducir del
 * nombre.
 *
 * Con propuesta —el objeto viene del atlas y trae su rol dentro— manda la
 * propuesta. Si no, el primer clic sobre «Esqueleto», que en un modelo del
 * atlas es el esqueleto entero fundido en una malla, lo convertiría en el
 * fragmento que el residente arrastra. La regla de un solo fragmento se
 * respeta igual: una propuesta de fragmento con otro ya marcado entra como
 * hueso.
 */
export function agregarPieza(
  piezas: PiezaEnEdicion[],
  nodo: string,
  propuesta?: PropuestaDelModelo | null,
): PiezaEnEdicion[] {
  if (!nodo || nodosDeclarados(piezas).includes(nodo)) return piezas
  if (propuesta) {
    const rol = propuesta.rol === 'fragmento' && hayFragmento(piezas) ? 'hueso' : propuesta.rol
    return [...piezas, { nodo, rol, etiqueta: propuesta.etiqueta }]
  }
  return [...piezas, { nodo, rol: hayFragmento(piezas) ? 'hueso' : 'fragmento', etiqueta: '' }]
}

/**
 * Rellena la lista con lo que el modelo dice de cada objeto.
 *
 * Es el final del puente entre el atlas y la consola: el archivo exportado ya
 * sabe qué es cada objeto, y hacérselo escribir al médico fila a fila —nombre
 * exacto, papel, etiqueta— era pedirle que copiara a mano lo que el archivo
 * trae dentro. La consola apaga todo lo que el caso no declara, así que un
 * objeto que se quede fuera es una capa que no aparece.
 *
 * Tres reglas, y las tres protegen algo que el médico ya decidió:
 *
 *  - Una fila que ya existe **no se toca**: ni su nodo ni su papel. El papel
 *    siempre tiene valor, así que no hay forma de distinguir el que se eligió
 *    del que quedó por omisión, y en la duda gana el médico. Solo se le pone la
 *    etiqueta si la tenía vacía, que es como quedan las filas añadidas con un
 *    clic: una etiqueta en blanco no es algo escrito que se pueda pisar.
 *    La excepción es un vaso o un nervio declarado «músculo» (P-012 E6): hasta
 *    E6 no había otro papel que ponerle, así que ese «músculo» no lo eligió
 *    nadie, y sin cambiarlo los casos de antes no tendrían ningún vaso que
 *    cuidar. Se cuenta aparte (`conSuPapel`) para que el aviso lo diga.
 *  - Un solo fragmento, como en `cambiarRolDePieza`: si ya lo hay, o si el
 *    modelo propone más de uno, los demás entran como hueso.
 *  - Los objetos sin propuesta no entran. Un modelo que no viene del atlas no
 *    trae ninguna, y la lista sale idéntica.
 *
 * Devuelve la misma lista, y no una copia, cuando no cambia nada: así quien
 * llama puede decir «no había nada que rellenar» comparando referencias, igual
 * que con `agregarPieza`.
 */
export function rellenarDesdeElModelo(
  piezas: PiezaEnEdicion[],
  propuestas: PropuestaDelModelo[],
): { piezas: PiezaEnEdicion[]; nuevas: number; etiquetadas: number; conPosicionReducida: number; conSuPapel: number } {
  const porNodo = new Map(propuestas.map((p) => [p.nodo, p]))
  let etiquetadas = 0
  let conSuPapel = 0
  // La posición reducida que trae el archivo (D-304) se pone como la etiqueta: solo donde falta. Una fila con la suya
  // la sacó «Reducir automáticamente» o la escribió el editor, y eso es una decisión.
  let conPosicionReducida = 0
  const tocadas = piezas.map((fila) => {
    const propuesta = porNodo.get(nodoDe(fila))
    if (!propuesta) return fila
    const vacia = typeof fila.etiqueta !== 'string' || !fila.etiqueta.trim()
    const sinReducida = !!propuesta.posicionReducida && !transformacionValida(fila.posicionReducida)
    const aSuPapel = fila.rol === 'musculo' && esEstructuraNoble(propuesta.rol)
    if (!vacia && !sinReducida && !aSuPapel) return fila
    if (vacia) etiquetadas += 1
    if (sinReducida) conPosicionReducida += 1
    if (aSuPapel) conSuPapel += 1
    return {
      ...fila,
      ...(vacia ? { etiqueta: propuesta.etiqueta } : {}),
      ...(sinReducida ? { posicionReducida: propuesta.posicionReducida } : {}),
      ...(aSuPapel ? { rol: propuesta.rol } : {}),
    }
  })

  const ya = new Set(nodosDeclarados(piezas))
  let conFragmento = hayFragmento(piezas)
  const nuevas: PiezaEnEdicion[] = []
  for (const propuesta of propuestas) {
    if (ya.has(propuesta.nodo)) continue
    ya.add(propuesta.nodo)
    let rol = propuesta.rol
    if (rol === 'fragmento') {
      if (conFragmento) rol = 'hueso'
      conFragmento = true
    }
    if (propuesta.posicionReducida) conPosicionReducida += 1
    nuevas.push({
      nodo: propuesta.nodo,
      rol,
      etiqueta: propuesta.etiqueta,
      ...(propuesta.posicionReducida ? { posicionReducida: propuesta.posicionReducida } : {}),
    })
  }

  if (nuevas.length === 0 && etiquetadas === 0 && conPosicionReducida === 0 && conSuPapel === 0) {
    return { piezas, nuevas: 0, etiquetadas: 0, conPosicionReducida: 0, conSuPapel: 0 }
  }
  return { piezas: [...tocadas, ...nuevas], nuevas: nuevas.length, etiquetadas, conPosicionReducida, conSuPapel }
}

/**
 * Cambia el papel de una pieza, manteniendo que haya **un solo** fragmento.
 *
 * Marcar un segundo fragmento desmarca el primero en vez de dejar dos. El visor
 * se queda con el primero que encuentra al recorrer el modelo, que no es el que
 * el autor marcó el último, así que dos fragmentos no son «uno de más»: son un
 * caso que se comporta al revés de como se escribió.
 */
export function cambiarRolDePieza(
  piezas: PiezaEnEdicion[],
  nodo: string,
  rol: RolDePieza,
): PiezaEnEdicion[] {
  return piezas.map((p) => {
    if (nodoDe(p) === nodo) return { ...p, rol }
    if (rol === 'fragmento' && p.rol === 'fragmento') return { ...p, rol: 'hueso' }
    return p
  })
}

/**
 * Lo que ve un paso, pasado de los objetos del modelo viejo a los del nuevo.
 *
 * Por su **papel**, no por su nombre: el modelo viejo tenía `piel`, `musculo`,
 * `tibia_proximal` y `tibia_distal`, y el exportado del atlas tiene `Piel`,
 * `Musculos`, `Tejido_conectivo`, `Arterias`… y los dos trozos de la tibia. No
 * hay nombre que case, y tampoco hace falta: el paso que enseñaba la piel tiene
 * que seguir enseñando la piel, el que enseñaba el hueso fijo, todo lo que en el
 * modelo nuevo es hueso fijo —el trozo proximal y el resto del esqueleto—, y el
 * que enseñaba el fragmento, el fragmento.
 *
 * Tres reglas:
 *
 *  - Un nodo que **ya existe en el modelo nuevo** se queda tal cual. Es lo que
 *    hace que ejecutar el guion dos veces no cambie nada la segunda, y lo que
 *    respeta un paso que el traumatólogo ya afinó a mano contra el modelo nuevo:
 *    si dejó solo el trozo proximal, no se le vuelve a añadir el esqueleto.
 *  - Un nodo viejo se sustituye por todos los del modelo nuevo con su mismo
 *    papel, en el orden de las piezas, sin repetir.
 *  - Un nodo viejo cuyo papel no se conoce, o cuyo papel ya no tiene nadie en el
 *    modelo nuevo, se pierde y se devuelve en `perdidos` para decirlo. No se
 *    calla: un paso que se queda sin lo que enseñaba hereda lo del anterior
 *    (`declaracionDelPaso`), y enseña otra cosa sin ningún error.
 *  - **La fascia que el modelo viejo no tenía** entra en todo paso que enseñaba
 *    el músculo. Está entre la piel y el músculo, y quien ve el músculo ve lo que
 *    lo cubre. Sin esta regla, un caso de antes de las fascias (P-006) pasado a
 *    un modelo que las trae no las enseñaba en ningún paso: la capa salía
 *    apagada, el bisturí profundo se la saltaba y cortaba directo el músculo, y
 *    la fascia «no se movía» porque nunca llegaba a cortarse (2026-11-03). Si el
 *    modelo viejo ya tenía fascia, cada paso dice si la enseña, como cualquier
 *    otro papel.
 *
 * `rolesViejos` son los papeles de las piezas del caso ANTES de rellenarlas: es
 * lo único que dice qué era `tibia_proximal`, porque en las piezas nuevas ya no
 * está.
 */
export function traducirMuestra(
  muestra: string[],
  rolesViejos: ReadonlyMap<string, string>,
  piezasNuevas: PiezaEnEdicion[],
  nodosDelModelo: readonly string[],
): { muestra: string[]; perdidos: string[] } {
  const enElModelo = new Set(nodosDelModelo)
  const salida: string[] = []
  const perdidos: string[] = []
  const poner = (nodo: string) => {
    if (!salida.includes(nodo)) salida.push(nodo)
  }

  for (const nodo of muestra) {
    if (enElModelo.has(nodo)) {
      poner(nodo)
      continue
    }
    const rol = rolesViejos.get(nodo)
    const conEseRol = rol
      ? piezasNuevas
          .filter((p) => p.rol === rol && typeof p.nodo === 'string' && enElModelo.has(p.nodo))
          .map((p) => p.nodo as string)
      : []
    if (conEseRol.length === 0) {
      perdidos.push(rol ? `${nodo} (${rol})` : nodo)
      continue
    }
    conEseRol.forEach(poner)
  }

  const yaHabiaFascia = [...rolesViejos.values()].includes('fascia')
  const ensenabaElMusculo = muestra.some((nodo) => !enElModelo.has(nodo) && rolesViejos.get(nodo) === 'musculo')
  if (!yaHabiaFascia && ensenabaElMusculo) {
    for (const p of piezasNuevas) {
      if (p.rol === 'fascia' && typeof p.nodo === 'string' && enElModelo.has(p.nodo)) poner(p.nodo)
    }
  }
  return { muestra: salida, perdidos }
}

/**
 * Lo que sale de rehacer las piezas de un caso contra el modelo que ahora tiene.
 */
export interface ReparacionDeLasPiezas {
  /** La lista nueva, la que propone el propio modelo. */
  piezas: PiezaEnEdicion[]
  /** Lo que ve cada paso, traducido por papel. `null` donde el paso no declaraba nada. */
  muestraPorPaso: (string[] | null)[]
  /** Los objetos del caso que el modelo no tenía y se quitan. */
  quitadas: string[]
  /** Lo que un paso enseñaba y el modelo nuevo no tiene en ningún papel. */
  perdidos: string[]
}

/**
 * Rehace las piezas de un caso cuyo modelo cambió (D-169).
 *
 * El caso guarda **nombres** de objeto, y los nombres son del archivo: al elegir
 * otro modelo —otra exportación del atlas, el hueso partido de otra manera— todo
 * lo que el caso declaraba deja de existir, y lo único que se veía era un aviso
 * al abrir la consola («Ninguna de las piezas que declara este caso está en el
 * modelo cargado») cuya salida eran tres clics del editor. Quien cambia de
 * modelo no se equivoca: hace lo que se espera, y la plataforma se queda con la
 * mitad del trabajo.
 *
 * Cuándo actúa:
 *
 *  - **Con `cambioDeModelo`** —el autor acaba de elegir otro archivo—, siempre que
 *    haya piezas que el archivo no tiene. Las que sí coinciden se conservan tal
 *    cual, con su papel (es una decisión suya: «Piel» se llama «Piel» en los dos
 *    modelos, y el hueso fijo que marcó sigue marcado); las que no, se quitan, y
 *    el modelo aporta las que falten. La captura que dio origen a esto era
 *    justamente ese caso: se cambió el modelo y cuatro de las cinco piezas se
 *    quedaron esperando objetos que ya no existían.
 *  - **Sin él** —se abrió un caso ya guardado—, solo si **ninguna** pieza está.
 *    Con algunas sí y otras no, alguien escribió mal un nombre o quitó un hueso a
 *    propósito: ahí quien decide es el autor, con el panel de piezas delante.
 *    Con ninguna no hay nada que conservar y se puede rehacer sin pisar nada.
 *
 * La lista nueva es la que el propio modelo propone (`rellenarDesdeElModelo`:
 * el exportador del atlas deja pegado a cada objeto su papel y su etiqueta), y lo
 * que cada paso mostraba pasa al modelo nuevo **por su papel** (`traducirMuestra`):
 * el paso que enseñaba la piel sigue enseñando la piel, aunque ahora se llame de
 * otra manera. Devuelve `null` si no hay nada que hacer: el modelo no propone
 * nada (no viene del atlas), no hay piezas declaradas o alguna sí está.
 */
export function repararPiezasConElModelo(
  piezas: PiezaEnEdicion[],
  muestraDeLosPasos: (string[] | null)[],
  propuestas: PropuestaDelModelo[],
  enElArchivo: string[],
  cambioDeModelo = false,
): ReparacionDeLasPiezas | null {
  if (enElArchivo.length === 0 || propuestas.length === 0) return null
  const declaradas = nodosDeclarados(piezas)
  if (declaradas.length === 0) return null
  const huerfanas = declaradas.filter((n) => !enElArchivo.includes(n))
  if (huerfanas.length === 0) return null
  if (!cambioDeModelo && huerfanas.length < declaradas.length) return null

  const rolesViejos = new Map<string, string>()
  for (const p of piezas) {
    if (nodoDe(p) && typeof p.rol === 'string') rolesViejos.set(nodoDe(p), p.rol)
  }
  // Solo lo que de verdad está en el archivo: una propuesta de un objeto que el
  // archivo no trae no sirve para nada.
  const posibles = propuestas.filter((p) => enElArchivo.includes(p.nodo))
  const conservadas = piezas.filter((p) => enElArchivo.includes(nodoDe(p)))
  const { piezas: nuevas } = rellenarDesdeElModelo(conservadas, posibles)
  if (nuevas.length === 0) return null

  const perdidos: string[] = []
  const muestraPorPaso = muestraDeLosPasos.map((muestra) => {
    if (!muestra || muestra.length === 0) return muestra
    const traducida = traducirMuestra(muestra, rolesViejos, nuevas, enElArchivo)
    for (const p of traducida.perdidos) if (!perdidos.includes(p)) perdidos.push(p)
    return traducida.muestra
  })
  return { piezas: nuevas, muestraPorPaso, quitadas: huerfanas, perdidos }
}

/** Quita una pieza de la lista. */
export const quitarPieza = (piezas: PiezaEnEdicion[], nodo: string): PiezaEnEdicion[] =>
  piezas.filter((p) => nodoDe(p) !== nodo)

/**
 * Piezas que la lista nombra y el archivo no trae.
 *
 * Es el error silencioso que el taller existe para matar: una letra distinta
 * entre Blender y el formulario deja una capa que nunca aparece, sin aviso.
 * Con la lista del archivo delante se puede señalar cuáles sobran.
 */
export function piezasHuerfanas(piezas: PiezaEnEdicion[], enElArchivo: string[]): string[] {
  // Con el archivo aún sin cargar no se acusa a nadie: la lista vacía no
  // significa que el modelo no tenga objetos, significa que todavía no se sabe.
  if (enElArchivo.length === 0) return []
  return nodosDeclarados(piezas).filter((n) => !enElArchivo.includes(n))
}

/** Objetos del archivo que el caso todavía no usa. */
export function piezasSinUsar(piezas: PiezaEnEdicion[], enElArchivo: string[]): string[] {
  const ya = nodosDeclarados(piezas)
  return enElArchivo.filter((n) => !ya.includes(n))
}

const redondear1 = (n: number) => Math.round(n * 10) / 10

/**
 * El estado del fragmento en el visor, pasado a lo que guarda el caso.
 *
 * El visor trabaja en las unidades del archivo —glTF viene en metros— y el caso
 * se escribe en milímetros. La conversión usa el mismo número que el autor
 * declaró en el caso, así que con ese número mal puesto los seis valores salen
 * mil veces grandes o mil veces pequeños. Se redondea a un decimal porque
 * nadie reduce una fractura con precisión de micra y porque seis números
 * larguísimos en el formulario no se pueden repasar de un vistazo.
 */
export function desplazamientoEnMilimetros(
  estado: { posicion: { x: number; y: number; z: number }; giros: { x: number; y: number; z: number } },
  milimetrosPorUnidad: number,
): { x: number; y: number; z: number; giroX: number; giroY: number; giroZ: number } {
  const escala = milimetrosPorUnidad || 1000
  return {
    x: redondear1(estado.posicion.x * escala),
    y: redondear1(estado.posicion.y * escala),
    z: redondear1(estado.posicion.z * escala),
    giroX: redondear1(estado.giros.x),
    giroY: redondear1(estado.giros.y),
    giroZ: redondear1(estado.giros.z),
  }
}
