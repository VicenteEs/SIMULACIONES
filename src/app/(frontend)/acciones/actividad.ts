'use server'

import { getPayload, type Where } from 'payload'
import config from '@payload-config'
import { obtenerSesion } from '@/lib/sesion'
import { esFantasma, usuarioDeSesion } from '@/access/payload'
import { puedeVerModulo } from '@/access/reglas'
import { modulosEnMantencion } from '@/lib/modulosEnMantencion'
import {
  ErrorDeValidacion,
  exigirIdentificador,
  exigirNumeroDeFila,
  exigirSlugDeModulo,
  textoOpcional,
} from '@/lib/validacion'
import {
  MAXIMO_DE_COMPLICACIONES,
  esDesenlaceConDano,
  type ComplicacionDelCaso,
  type ResultadoDeCirugia,
} from '@/lib/progresoDelSimulador'
import { MAXIMO_DE_INSUMOS, type InsumoDelRecorrido } from '@/lib/insumos'
import { limpiarLosDatos, type DatosDeLaLamina } from '@/lib/laminaPostoperatoria'
import { avanceValido, type AvanceDelCaso } from '@/lib/avanceDelCaso'
import { sinTiempos, tiemposValidos } from '@/lib/relojesDelCaso'
import { comprobacionDeLaNota, notaDelRecorrido, recorridoValido, type RecorridoDelCaso } from '@/lib/notaDelRecorrido'
import { casoParaLaConsola } from '@/lib/casoQuirurgico'

/**
 * Registro de lo que cada residente ha visitado, marcado como leído y jugado.
 *
 * Las tres acciones públicas —visitar, marcar y guardar el resultado del
 * simulador— hacen lo mismo salvo por los campos que escriben, así que
 * comparten implementación: las dos primeras eran dos copias que ya habían
 * empezado a divergir.
 *
 * Lo que **no** comparten es qué hacer cuando falla, y por eso `anotar` ya no
 * captura nada: lo decide quien llama. La visita es una comodidad y su fallo se
 * sigue tragando, porque no debe estropear la lectura de una ficha. La casilla
 * de «leída», en cambio, tiene un control en pantalla que afirma lo contrario
 * de lo ocurrido: si el fallo no sube, `RastreadorActividad` deja la casilla
 * marcada sobre una escritura que nunca se hizo, el residente cierra la tarde
 * creyendo que quedó guardada y al recargar no hay nada. Con el disco lleno
 * —el escenario de `src/lib/espacioEnDisco.ts`— eso era una tarde entera de
 * lectura perdida sin un solo aviso. El resultado de la cirugía va con la
 * casilla y no con la visita: el residente acaba de recorrer un caso entero y
 * el marcador de la consola le está diciendo que lleva 18 puntos.
 */

/**
 * Cuántas filas de la misma ficha se corrigen de una vez.
 *
 * Debería haber siempre una sola, que es el invariante que promete
 * `src/collections/Actividad.ts`. Cuando la tabla no lo sostenía, dos pestañas
 * abiertas a la vez podían crear dos, y tocando solo `docs[0]` la fila gemela se
 * quedaba con `completado: false` para siempre: la portada seguía ofreciendo en
 * «Continúa leyendo» una ficha que el residente marcaba como leída una vez y
 * otra sin entender por qué.
 *
 * La causa ya está cerrada: `src/collections/Actividad.ts` declara el índice
 * único sobre (usuario, coleccion, documentoId) y la migración
 * `20260913_033442_actividad_una_fila_por_ficha` lo crea, después de borrar los
 * duplicados que hubiera. Este bucle se queda porque las filas gemelas de antes
 * del índice pudieron sobrevivir en una base que aún no haya pasado esa
 * migración —en desarrollo manda el `push` de Drizzle y nadie aplica nada—, y
 * porque escribir todas las que haya no cuesta nada.
 */
const FILAS_A_CORREGIR = 10

/**
 * Deja constancia de la visita o de la marca de lectura.
 *
 * Devuelve si quedó escrito. `false` significa «no había sesión activa», no
 * «falló»: los fallos de verdad se lanzan para que quien llama elija.
 */
async function anotar(
  coleccion: unknown,
  documentoId: unknown,
  extra: Record<string, unknown> = {},
): Promise<boolean> {
  const { activo, usuarioEfectivo } = await obtenerSesion()
  if (!activo || !usuarioEfectivo) return false
  // El soporte de TraumaHub dentro de una institución (D-404) no deja
  // actividad: saldría en sus estadísticas como una lectura más, y el fantasma
  // entra sin aparecer en ellas. Se le contesta como si hubiera quedado
  // escrita, y no «su sesión ya no está activa», que sería falso: la ficha y la
  // consola siguen como las ve la institución, sin nada suyo que guardar.
  if (esFantasma(usuarioEfectivo)) return true

  const usuarioId = (usuarioEfectivo as { id?: unknown }).id
  if (!usuarioId) return false

  const modulo = exigirSlugDeModulo(coleccion)
  // `exigirSlugDeModulo` dice que el módulo existe, no que esta cuenta lo vea,
  // y `Actividad.ts` daba por hecho lo segundo al escribir que «`anotar` ya
  // valida el módulo». No lo hacía: todo lo de abajo escribe con la API local,
  // cuyo `overrideAccess` vale `true`, así que la regla de creación de la
  // colección no se consultaba. Un lector con el simulador vetado llamaba a
  // `marcarComoLeida('cirugias', …)` o a `registrarResultadoDeCirugia` desde la
  // consola del navegador y el panel le contaba casos que no puede abrir. Se le
  // pregunta a `puedeVerModulo`, la misma que usa la colección, antes de tocar
  // la base. Con el usuario efectivo, como las páginas: es el que decide qué
  // módulos se le enseñaron.
  // Y un módulo en mantención tampoco, para el residente (D-156).
  if (!puedeVerModulo(usuarioDeSesion(usuarioEfectivo), modulo, await modulosEnMantencion())) {
    throw new Error('Su cuenta no tiene acceso a ese módulo.')
  }
  // Un número de fila y no cualquier identificador: lo que se escribe aquí
  // acaba en un `id in (…)` contra la tabla del módulo cuando el panel busca
  // los títulos, y un «abc» tumbaba esa consulta para el módulo entero (D-496).
  const documento = exigirNumeroDeFila(documentoId, 'La ficha')
  const payload = await getPayload({ config })

  const dondeEstaLaFicha: Where = {
    and: [
      { usuario: { equals: usuarioId } },
      { coleccion: { equals: modulo } },
      { documentoId: { equals: documento } },
    ],
  }

  const filasDeLaFicha = async () =>
    (
      await payload.find({
        collection: 'actividad',
        where: dondeEstaLaFicha,
        user: usuarioEfectivo as never,
        limit: FILAS_A_CORREGIR,
        depth: 0,
      })
    ).docs

  const actualizar = async (filas: { id: number | string }[]) => {
    for (const fila of filas) {
      await payload.update({
        collection: 'actividad',
        id: fila.id,
        data: extra as never,
        user: usuarioEfectivo as never,
      })
    }
  }

  // `ultimaVisita` la fija el hook de la colección en cada escritura; aquí
  // solo se decide si hay que crear el registro o actualizarlo.
  const existentes = await filasDeLaFicha()
  if (existentes.length > 0) {
    await actualizar(existentes)
    return true
  }

  try {
    await payload.create({
      collection: 'actividad',
      data: { coleccion: modulo, documentoId: documento, ...extra } as never,
      user: usuarioEfectivo as never,
    })
  } catch (choque) {
    // Otra petición del mismo usuario creó la fila entre la consulta y este
    // `create`. Abrir una ficha y marcarla enseguida son dos llamadas que
    // viajan en paralelo, y entre dos pestañas ni siquiera las ordena la cola
    // de acciones del navegador. Se recupera escribiendo sobre lo que ya
    // existe en vez de devolver un error que el residente no puede resolver.
    //
    // Desde `20260913_033442_actividad_una_fila_por_ficha` la tabla tiene su
    // índice único, así que el choque (23505) llega hasta aquí de verdad: esto
    // dejó de ser código de reserva y es la diferencia entre una casilla que se
    // guarda y un error en pantalla.
    const otras = await filasDeLaFicha()
    if (otras.length === 0) throw choque
    await actualizar(otras)
  }
  return true
}

/**
 * Deja constancia de que se abrió la ficha.
 *
 * No propaga nada, ni siquiera un fallo de sesión: `RastreadorActividad` la
 * llama al montar, sin `await`, y una promesa rechazada que nadie recoge
 * termina en el registro de errores del navegador sin que el residente pueda
 * hacer nada al respecto. La visita se pierde, que es lo que menos cuesta.
 */
export async function registrarVisita(coleccion: unknown, documentoId: unknown): Promise<void> {
  try {
    await anotar(coleccion, documentoId)
  } catch (error) {
    console.error('[actividad] no se pudo registrar la visita:', error)
  }
}

/**
 * Los módulos cuyas fichas tienen partes y se abren en la que se diga: las
 * pestañas de la patología y los pasos de la técnica AO. La maniobra y el
 * estudio de imagen se leen de una vez. El simulador tiene pasos pero no está:
 * la consola empieza cada caso en el primero (lo que guarda en el navegador es
 * lo colocado, D-216), y una tarjeta que dijera «paso 3 de 7» con un botón de
 * retomar llevaría al paso 1.
 */
const MODULOS_CON_SECCIONES = new Set(['patologias', 'casos-ao'])

/**
 * Deja constancia de en qué pestaña o en qué paso va el residente, para que
 * «Continúa leyendo» lo devuelva ahí con su nombre (P-007 E4, D-237).
 *
 * Con el mismo trato que la visita, y por lo mismo: la llaman las pestañas y
 * los pasos al cambiar, sin `await`, y su fallo no puede estropear la lectura.
 * Un número fuera de rango o de un módulo sin partes se ignora sin escribir:
 * viene de una petición que no salió de nuestras pantallas.
 */
export async function anotarSeccion(coleccion: unknown, documentoId: unknown, seccion: unknown): Promise<void> {
  if (typeof coleccion !== 'string' || !MODULOS_CON_SECCIONES.has(coleccion)) return
  if (typeof seccion !== 'number' || !Number.isInteger(seccion) || seccion < 1 || seccion > 200) return
  try {
    await anotar(coleccion, documentoId, { seccion })
  } catch (error) {
    console.error('[actividad] no se pudo anotar la sección:', error)
  }
}

/**
 * Marca o desmarca la ficha como leída.
 *
 * Dice si no quedó escrita y por qué, y eso es deliberado: es lo que hace que
 * `RastreadorActividad` devuelva la casilla a su sitio y lo cuente. Callar aquí
 * es mentirle al residente sobre su propio progreso.
 *
 * Lo devuelve y no lo lanza (D-507): Next tapa en producción el mensaje de lo
 * que una acción lanza, y «su sesión se cerró» llegaba igual que «falló la
 * base». `sinSesion` aparte del texto, para que la casilla ofrezca entrar.
 *
 * Tiene dos clientes, y los dos dependen de esa respuesta: la casilla, y
 * `ConsolaQuirurgica` al terminar un caso, que da la cirugía por leída con esta
 * misma acción y no con una escritura propia —un segundo camino hacia
 * `completado` acabaría validando otra cosa que este—. Si aquí se tragara el
 * fallo, el panel de «Caso terminado» diría que el caso cuenta como leído
 * mientras la portada lo sigue ofreciendo «por leer».
 */
export async function marcarComoLeida(
  coleccion: unknown,
  documentoId: unknown,
  completado: unknown,
): Promise<{ exito: true } | { exito: false; mensaje: string; sinSesion?: boolean }> {
  let escrito = false
  try {
    escrito = await anotar(coleccion, documentoId, { completado: completado === true })
  } catch (error) {
    console.error('[actividad] no se pudo marcar como leída:', error)
    return { exito: false, mensaje: 'No se pudo guardar la marca de lectura. Vuelva a intentarlo.' }
  }
  if (!escrito) {
    return {
      exito: false,
      mensaje: 'Su sesión ya no está activa y la marca no se guardó.',
      sinSesion: true,
    }
  }
  return { exito: true }
}

// ---------------------------------------------------------------------------
// El resultado del simulador
//
// Todo lo que llega aquí lo compuso el navegador, así que se comprueba entero
// antes de tocar la base. No es desconfianza del residente: una acción de
// servidor de Next se invoca por HTTP y acepta los argumentos que le manden,
// tenga o no un formulario delante —lo explica la cabecera de
// `src/lib/validacion.ts`—. Y aquí, además, lo que se guarda va a parar a una
// columna de texto libre: sin este filtro, el desenlace de una complicación
// podría ser cualquier cadena, y lo que el panel enseñaría al profesor bajo
// «dónde se atasca su gente» sería lo que alguien quisiera escribir.
// ---------------------------------------------------------------------------

/**
 * Techo de puntos de un caso.
 *
 * No sale de ninguna regla clínica: es la raya a partir de la cual un número
 * deja de ser un puntaje y es un número raro. `puntajeMaximo` suma los pasos
 * del guion, y un caso con cien pasos de mil puntos ya estaría muy por encima
 * de cualquier cosa que el traumatólogo llegue a escribir.
 */
const TECHO_DE_PUNTOS = 100_000
const LARGO_MAXIMO_DEL_TITULO = 200
const LARGO_MAXIMO_DEL_DETALLE = 1000

/**
 * Un número de puntos: finito, no negativo y por debajo del techo.
 *
 * **Sin exigir entero**, y conviene saber por qué antes de volver a ponerlo.
 * `puntos` de cada paso es un `number` pelado en `src/collections/Cirugias.ts`
 * —sin `min`— y `src/admin/esquema.ts` lo declara sin `paso`, así que el
 * formulario del panel lo pinta con `step="any"`: el traumatólogo puede
 * escribir 7,5 y `puntajeMaximo` sale decimal sin que nada se lo impida. Con la
 * exigencia de entero puesta, ese caso lanzaba en **cada hito**: no se guardaba
 * nunca nada, el residente leía «Su progreso no se pudo guardar» paso tras paso
 * y el panel enseñaba el caso como jamás recorrido.
 *
 * Y los dos lados discrepaban: `cuenta()` en `src/lib/progresoDelSimulador.ts`
 * —el que lee esta misma columna— acepta cualquier número finito y no negativo,
 * de modo que la lectura admitía justo lo que la escritura rechazaba. Ahora las
 * dos piden lo mismo.
 *
 * Lo que sí protege de verdad es el techo, y ese se queda.
 */
function exigirPuntos(valor: unknown, que: string): number {
  if (
    typeof valor !== 'number' ||
    !Number.isFinite(valor) ||
    valor < 0 ||
    valor > TECHO_DE_PUNTOS
  ) {
    throw new ErrorDeValidacion(`${que} tiene que ser un número entre 0 y ${TECHO_DE_PUNTOS}.`)
  }
  return valor
}

/**
 * Una complicación de las que manda la consola.
 *
 * El desenlace se exige, aunque la columna lo acepte vacío. Allí se deja
 * opcional porque una fila puede llegar a medias de cualquier sitio; aquí quien
 * escribe es `ConsolaQuirurgica`, que lo tiene siempre —sale de `evaluarGesto`—
 * y una complicación sin desenlace no se puede contar en el panel: se quedaría
 * en la tabla sin poder agruparse con las suyas.
 *
 * Se nombra la posición en el mensaje porque el fallo, si llega, lo va a leer
 * quien escriba el próximo cliente de esta acción, no el residente: a él la
 * consola le dice que su progreso no se pudo guardar y sigue con el caso.
 */
function complicacionValida(bruta: unknown, posicion: number): ComplicacionDelCaso {
  if (!bruta || typeof bruta !== 'object') {
    throw new ErrorDeValidacion(`La complicación ${posicion} no llegó como corresponde.`)
  }
  const c = bruta as Record<string, unknown>

  const paso = exigirIdentificador(c.paso, `El paso de la complicación ${posicion}`)

  // En una constante y no leyendo `c.resultado` dos veces: así lo que entra en
  // la fila es exactamente lo que la guarda comprobó.
  const desenlace = c.resultado
  if (!esDesenlaceConDano(desenlace)) {
    throw new ErrorDeValidacion(
      `«${String(desenlace)}» no es un desenlace del simulador: los escribe la consola desde RESULTADOS (src/lib/simulador.ts).`,
    )
  }

  const numero = c.numero
  if (
    numero !== undefined &&
    numero !== null &&
    (typeof numero !== 'number' || !Number.isInteger(numero) || numero < 1)
  ) {
    throw new ErrorDeValidacion(
      `El número del paso de la complicación ${posicion} no es válido.`,
    )
  }

  return {
    paso,
    numero: typeof numero === 'number' ? numero : null,
    titulo: textoOpcional(c.titulo, `El título del paso ${posicion}`, LARGO_MAXIMO_DEL_TITULO) ?? null,
    resultado: desenlace,
    detalle:
      textoOpcional(c.detalle, `El detalle de la complicación ${posicion}`, LARGO_MAXIMO_DEL_DETALLE) ??
      null,
  }
}

/**
 * El recorrido entero, ya comprobado.
 *
 * La lista se rechaza si viene pasada de largo en vez de recortarla: la consola
 * ya la recorta a `MAXIMO_DE_COMPLICACIONES` antes de mandarla, así que una
 * más larga no es un recorrido real y guardar las cien primeras de algo que no
 * lo es sería inventarse un historial. Ese mismo tope es el `maxRows` de la
 * columna, de modo que nunca se le entrega a Payload una lista que él vaya a
 * rechazar entera —y con ella el puntaje—.
 */
function insumoValido(bruto: unknown, posicion: number): InsumoDelRecorrido {
  if (!bruto || typeof bruto !== 'object') {
    throw new ErrorDeValidacion(`El insumo ${posicion} no llegó como corresponde.`)
  }
  const i = bruto as Record<string, unknown>
  const nombre = typeof i.nombre === 'string' ? i.nombre.trim().slice(0, 200) : ''
  if (!nombre) throw new ErrorDeValidacion(`El insumo ${posicion} no trae nombre.`)
  const cantidad = i.cantidad
  if (typeof cantidad !== 'number' || !Number.isInteger(cantidad) || cantidad < 1 || cantidad > 10_000) {
    throw new ErrorDeValidacion(`La cantidad del insumo ${posicion} no es un número entero.`)
  }
  const categoria = typeof i.categoria === 'string' && i.categoria.trim() ? i.categoria.trim().slice(0, 60) : null
  return { nombre, categoria, cantidad }
}

/**
 * Los datos de la radiografía postoperatoria (P-004 E11). Sin la clave (`undefined`) no se toca lo guardado; `null` lo borra;
 * un objeto se limpia con los mismos topes que la lámina (`limpiarLosDatos`). Cada campo tiene que ser texto: lo demás se
 * rechaza en vez de convertirse en «[object Object]».
 */
function radiografiaValida(valor: unknown): DatosDeLaLamina | null | undefined {
  if (valor === undefined) return undefined
  if (valor === null) return null
  if (typeof valor !== 'object' || Array.isArray(valor)) {
    throw new ErrorDeValidacion('Los datos de la radiografía no llegaron como corresponde.')
  }
  const v = valor as Record<string, unknown>
  for (const campo of ['caso', 'diagnostico', 'intervencion', 'cirujano', 'fecha', 'equipo']) {
    if (v[campo] !== undefined && v[campo] !== null && typeof v[campo] !== 'string') {
      throw new ErrorDeValidacion(`El dato «${campo}» de la radiografía tiene que ser texto.`)
    }
  }
  return limpiarLosDatos(v as Partial<DatosDeLaLamina>)
}

function resultadoValido(valor: unknown): ResultadoDeCirugia {
  if (!valor || typeof valor !== 'object') {
    throw new ErrorDeValidacion('El resultado del caso no llegó como corresponde.')
  }
  const r = valor as Record<string, unknown>

  const puntajeMaximo = exigirPuntos(r.puntajeMaximo, 'El puntaje máximo del caso')

  // El numerador nunca por encima del denominador. No es un cerrojo contra
  // nadie —el puntaje lo calcula el navegador y `src/collections/Actividad.ts`
  // explica por qué se acepta así—, es que «22 de 20» no es un marcador: se
  // enseña en la portada del residente y en el panel, y ahí tiene que poder
  // leerse. Se recorta en lugar de rechazar para no perder también las
  // complicaciones del recorrido por una cuenta que no cuadra.
  const puntaje = Math.min(exigirPuntos(r.puntaje, 'El puntaje del caso'), puntajeMaximo)

  const brutas = r.complicaciones
  if (brutas !== undefined && brutas !== null && !Array.isArray(brutas)) {
    throw new ErrorDeValidacion('Las complicaciones tienen que llegar en una lista.')
  }
  const lista = Array.isArray(brutas) ? brutas : []
  if (lista.length > MAXIMO_DE_COMPLICACIONES) {
    throw new ErrorDeValidacion(
      `Un recorrido no puede traer más de ${MAXIMO_DE_COMPLICACIONES} complicaciones.`,
    )
  }

  // Los insumos (P-004 E3): una lista que se puede no mandar —un navegador de antes de este cambio—, pero que si llega
  // tiene que ser como se espera, y que no pasa del tope: se rechaza en vez de recortarla, por lo mismo que las
  // complicaciones.
  const crudos = r.insumos
  if (crudos !== undefined && crudos !== null && !Array.isArray(crudos)) {
    throw new ErrorDeValidacion('Los insumos tienen que llegar en una lista.')
  }
  const insumosCrudos = Array.isArray(crudos) ? crudos : []
  if (insumosCrudos.length > MAXIMO_DE_INSUMOS) {
    throw new ErrorDeValidacion(`Un recorrido no puede traer más de ${MAXIMO_DE_INSUMOS} insumos.`)
  }

  // La reducción automática (P-004 E7): un booleano que un navegador de antes de este cambio no manda (falso) y que, si
  // llega, tiene que ser un booleano.
  if (r.reduccionAutomatica !== undefined && r.reduccionAutomatica !== null && typeof r.reduccionAutomatica !== 'boolean') {
    throw new ErrorDeValidacion('La marca de reducción automática tiene que ser verdadera o falsa.')
  }
  // El modo (P-009): uno de los dos, o nada —un navegador de antes de este cambio no lo manda—.
  if (r.modo !== undefined && r.modo !== 'practica' && r.modo !== 'evaluacion') {
    throw new ErrorDeValidacion('El modo del recorrido tiene que ser práctica o evaluación.')
  }

  // Con qué rehacer la nota (D-310). Roto no tira el resultado entero, a diferencia de lo de arriba: se perderían las
  // complicaciones de un recorrido de verdad por un tropiezo de forma. Se guarda «sin comprobar», que es lo que el
  // docente ve, y el motivo queda en el registro del servidor.
  let recorrido: RecorridoDelCaso | null = null
  if (r.recorrido !== undefined && r.recorrido !== null) {
    try {
      recorrido = recorridoValido(r.recorrido)
    } catch (error) {
      console.error('[actividad] el recorrido de la nota no llegó como corresponde:', error)
    }
  }

  return {
    puntaje,
    puntajeMaximo,
    complicaciones: lista.map((bruta, i) => complicacionValida(bruta, i + 1)),
    insumos: insumosCrudos.map((bruto, i) => insumoValido(bruto, i + 1)),
    reduccionAutomatica: r.reduccionAutomatica === true,
    radiografia: radiografiaValida(r.radiografia),
    ...(r.modo === 'practica' || r.modo === 'evaluacion' ? { modo: r.modo } : {}),
    ...(recorrido ? { recorrido } : {}),
    // Los relojes (P-012 E5), campo a campo: uno mal contado se queda fuera y no tira el resto, por lo mismo que el
    // recorrido de la nota. Sin la clave no se tocan (un navegador de antes).
    ...(r.tiempos !== undefined ? { tiempos: tiemposValidos(r.tiempos) } : {}),
  }
}

/**
 * La nota rehecha con los pasos del caso (D-310), o `null` si no se pudo: sin sesión, sin caso o con un fallo al leerlo.
 *
 * El caso se lee como lo lee la página que monta la consola —con el usuario efectivo y su acceso— y pasa por
 * `casoParaLaConsola`, que es de donde la consola saca sus pasos: con dos lecturas distintas, la del servidor mediría
 * con otro objetivo o con otros topes, y la nota no coincidiría por un motivo que no es del residente. Profundidad 0
 * porque de los pasos solo hace falta el identificador del instrumento, que `idDeRelacion` saca igual del número.
 *
 * Un fallo aquí no impide guardar el recorrido: queda «sin comprobar», con el puntaje que llegó.
 */
async function notaDelServidor(
  documentoId: unknown,
  recorrido: RecorridoDelCaso,
): Promise<{ puntaje: number; puntajeMaximo: number } | null> {
  try {
    const { activo, usuarioEfectivo } = await obtenerSesion()
    if (!activo || !usuarioEfectivo) return null
    const payload = await getPayload({ config })
    const cirugia = await payload.findByID({
      collection: 'cirugias',
      id: exigirNumeroDeFila(documentoId, 'La ficha'),
      overrideAccess: false,
      user: usuarioEfectivo as never,
      depth: 0,
    })
    return notaDelRecorrido(casoParaLaConsola(cirugia as unknown as Record<string, unknown>).pasos, recorrido)
  } catch (error) {
    console.error('[actividad] no se pudo rehacer la nota del recorrido:', error)
    return null
  }
}

/**
 * Guarda lo que el residente lleva hecho en un caso del simulador.
 *
 * El módulo es fijo —`cirugias`— y no un argumento: esta acción escribe el
 * puntaje y la lista de complicaciones, que solo significan algo en una
 * cirugía. Dejarlo abierto permitiría colgarle una partida a una ficha de la
 * biblioteca, y el panel contaría casos del simulador que nadie jugó.
 *
 * Sustituye: la fila es una por usuario y ficha —el índice único de
 * `actividad`— y describe **el último recorrido**, no un historial. La lista
 * que llega reemplaza entera a la anterior, que es lo que permite que un
 * recorrido nuevo borre las complicaciones del viejo en lugar de acumularlas.
 *
 * Lanza cuando no se pudo escribir, igual que `marcarComoLeida` y por lo
 * mismo: la consola tiene un marcador en pantalla diciendo que el residente
 * lleva 18 puntos. Si el fallo no sube, ese marcador es lo único que existe y
 * al recargar no hay nada.
 */
export async function registrarResultadoDeCirugia(
  documentoId: unknown,
  resultado: unknown,
): Promise<void> {
  // Fuera del `try`: un resultado mal formado no es un fallo de escritura y no
  // se puede reintentar, así que su mensaje tiene que llegar tal cual al
  // registro del servidor en vez de esconderse detrás de «vuelva a intentarlo».
  const datos = resultadoValido(resultado)
  // La nota la pone el servidor (D-310): la suya si pudo rehacerla, y la del navegador al lado si no coinciden.
  const delServidor = datos.recorrido ? await notaDelServidor(documentoId, datos.recorrido) : null
  const nota = comprobacionDeLaNota(delServidor, { puntaje: datos.puntaje, puntajeMaximo: datos.puntajeMaximo })
  // Al registro del servidor también: un descuadre sin trampa detrás es un error del motor o del recorrido, y esta línea
  // es la que permite encontrarlo.
  if (nota.comprobacion === 'no-coincide') {
    console.warn(
      `[actividad] la nota del caso ${String(documentoId)} no coincide: servidor ${nota.puntaje}/${nota.puntajeMaximo}, navegador ${datos.puntaje}/${datos.puntajeMaximo}.`,
    )
  }
  // El modo de la fila, el del recorrido cuando lo trae (E4 de P-012): se fija al empezar el caso y viaja con lo que
  // rehace la nota. El que llega suelto con el resultado es el de la pantalla al mandar, y queda solo para los recorridos
  // de antes. Si no coinciden, manda el del recorrido y se apunta, por lo mismo que la nota.
  const modo = datos.recorrido?.modo ?? datos.modo
  if (datos.recorrido?.modo && datos.modo && datos.modo !== datos.recorrido.modo) {
    console.warn(
      `[actividad] el modo del caso ${String(documentoId)} no es el de su recorrido: llegó ${datos.modo} y el recorrido es de ${datos.recorrido.modo}.`,
    )
  }

  let escrito = false
  try {
    escrito = await anotar('cirugias', documentoId, {
      puntaje: nota.puntaje,
      puntajeMaximo: nota.puntajeMaximo,
      comprobacionDeLaNota: nota.comprobacion,
      notaDelNavegador: nota.delNavegador,
      complicaciones: datos.complicaciones,
      insumos: datos.insumos,
      reduccionAutomatica: datos.reduccionAutomatica,
      // Solo si vino la clave: un guardado de antes de la radiografía no debe borrar la que ya hay.
      ...(datos.radiografia !== undefined ? { radiografia: datos.radiografia } : {}),
      ...(modo ? { modoDelRecorrido: modo } : {}),
      // Vacíos se guardan como `null` y no como `{}`: la fila de un recorrido sin nada contado no gana un objeto que leer.
      ...(datos.tiempos !== undefined ? { tiempos: sinTiempos(datos.tiempos) ? null : datos.tiempos } : {}),
    })
  } catch (error) {
    console.error('[actividad] no se pudo guardar el resultado del caso:', error)
    throw new Error('No se pudo guardar su progreso en este caso. Vuelva a intentarlo.')
  }
  if (!escrito) {
    throw new Error('Su sesión ya no está activa. Vuelva a entrar para guardar su progreso.')
  }
}

/**
 * Guarda dónde se quedó el residente en un caso (P-009, mejora de uso 12): el paso, el modo, la cuenta del puntaje y lo
 * hecho sobre el paciente al empezar ese paso (`avanceDelCaso.ts`). `null` lo borra: lo manda la consola al terminar
 * el caso, que ya no tiene dónde seguir.
 *
 * Aparte de `registrarResultadoDeCirugia` y no dentro: aquel describe el recorrido para el docente y se escribe en cada
 * hito; esto es para el residente, pesa más (lo cortado son polilíneas) y solo se escribe al cambiar de paso. Metido en
 * el resultado, cada complicación volvería a mandar la escena entera.
 *
 * Lanza si no quedó escrito, como las demás: la consola dice entonces que el avance no se guardó en la cuenta, y el
 * caso sigue igual en la pestaña.
 */
export async function guardarAvanceDelCaso(documentoId: unknown, avance: unknown): Promise<void> {
  let datos: AvanceDelCaso | null
  try {
    datos = avanceValido(avance)
  } catch (error) {
    throw new ErrorDeValidacion(error instanceof Error ? error.message : 'El avance no llegó como corresponde.')
  }
  let escrito = false
  try {
    escrito = await anotar('cirugias', documentoId, { avance: datos })
  } catch (error) {
    console.error('[actividad] no se pudo guardar el avance del caso:', error)
    throw new Error('No se pudo guardar en su cuenta dónde se quedó. El caso sigue en esta pestaña.')
  }
  if (!escrito) {
    throw new Error('Su sesión ya no está activa. Vuelva a entrar para guardar dónde se quedó.')
  }
}
