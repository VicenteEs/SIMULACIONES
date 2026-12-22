import type { Payload } from 'payload'
import { VERSION_DEL_AVISO_DE_PRIVACIDAD } from '@/lib/avisoDePrivacidad'
import { ultimasEntradas, type EntradaDeLaAuditoria } from '@/lib/entradasServidor'
import { leerTodas } from '@/lib/leerTodas'
import { claseDelActo, haceDias } from '@/lib/registroPanel'
import { claveDeDia, leerFecha, ultimosDias } from '@/lib/series'
import { mapaDeUso, minutosPorDia, resumirLecturas } from '@/lib/tableroDeActividad'

/**
 * Todo lo que el panel sabe de una cuenta, junto: la página de cada cuenta
 * (D-493, la F2 de `docs/propuestas/REVISION-DEL-PANEL-DE-ADMINISTRACION.md`).
 *
 * No guarda nada nuevo ni lee nada que el panel no leyera ya: son las entradas
 * de Auditoría de cuentas, los actos del registro, el tiempo activo de Uso y la
 * actividad de lectura, que el aviso de privacidad ya declara (D-374, D-388).
 * Hasta aquí estaban repartidos en cuatro pantallas y un modal, y para saber qué
 * hizo una persona había que abrirlos todos y cruzar las horas a mano, que es lo
 * que se hizo con la cuenta 4 el 21 de diciembre.
 *
 * Las cuentas se cuentan con las mismas reglas que Auditoría de cuentas
 * (`claseDelActo`, `haceDias`) y Uso (`resumirLecturas`, `minutosPorDia`,
 * `mapaDeUso`), y no con unas propias: la misma cuenta tiene que dar el mismo
 * número de sesiones aquí y en la fila de su tabla.
 *
 * Lo de abajo es puro y se prueba sin base; `leerLaCuenta`, al final, es lo
 * único que consulta.
 */

/** Cuántos días mira la página: los de las cifras de Auditoría de cuentas. */
export const DIAS_DE_LA_CUENTA = 30
/** Cuántos días dibujan las líneas y las barras, como en Uso y en Auditoría de cuentas. */
export const DIAS_DIBUJADOS = 14
/** Cuántos días dibuja el mapa de «cuándo usa la plataforma», como «Cuándo se estudia» de Uso. */
export const DIAS_DEL_MAPA = 28
/** Cuántos sucesos pinta «Día por día»: más que esto se ve en Auditoría de cuentas, con las fechas. */
export const SUCESOS_EN_LA_PAGINA = 300
/** Cuántas fichas lista «Lo que abrió», las de visita más reciente. */
export const FICHAS_EN_LA_PAGINA = 100

type Fila = Record<string, unknown>

const texto = (v: unknown): string => (typeof v === 'string' ? v : '')
const lista = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
const instante = (v: unknown): number => leerFecha(v)?.getTime() ?? Number.NaN

// ------------------------------------------------------------- la cuenta

export interface DatosDeLaCuenta {
  id: string
  nombre: string
  correo: string
  rol: string
  activo: boolean
  pendiente: boolean
  origen: 'solicitud' | 'panel'
  procedencia: string
  /** El valor guardado (`r1`…); la página lo pone en palabras con `etiquetaDeEtapa`. */
  etapa: string
  profesion: string
  modulosVisibles: string[]
  modulosEditables: string[]
  creada: string | null
  ultimoAcceso: string | null
  avisoAceptadoEn: string | null
  versionDelAviso: string | null
  /** Si la versión aceptada es la de hoy. Una cuenta con una anterior lo acepta otra vez al entrar. */
  avisoAlDia: boolean
  notas: string
}

export function datosDeLaCuenta(u: Fila): DatosDeLaCuenta {
  const version = texto(u.versionDelAvisoDePrivacidad) || null
  return {
    id: String(u.id),
    nombre: texto(u.nombre) || texto(u.email),
    correo: texto(u.email),
    rol: texto(u.rol),
    activo: u.activo === true,
    // Con `true` y no con «verdadero o nulo», como todas las preguntas por `pendiente`: ver `usuarios/page.tsx`.
    pendiente: u.pendiente === true,
    origen: u.origen === 'solicitud' ? 'solicitud' : 'panel',
    procedencia: texto(u.procedencia),
    etapa: texto(u.etapaDeFormacion),
    profesion: texto(u.profesion),
    modulosVisibles: lista(u.modulosVisibles),
    modulosEditables: lista(u.modulosEditables),
    creada: texto(u.createdAt) || null,
    ultimoAcceso: texto(u.ultimoAcceso) || null,
    avisoAceptadoEn: texto(u.privacidadAceptadaEn) || null,
    versionDelAviso: version,
    avisoAlDia: version === VERSION_DEL_AVISO_DE_PRIVACIDAD,
    notas: texto(u.notas),
  }
}

// ------------------------------------------------------------- las cifras

export interface TiempoDeLaCuenta {
  segundos30d: number
  diasActivos30d: number
  /** Los minutos de cada uno de los últimos `DIAS_DIBUJADOS` días, del más antiguo a hoy. */
  minutosPorDia: number[]
  /** Los segundos por día de la semana y hora de las últimas cuatro semanas, como «Cuándo se estudia». */
  mapa: number[][]
}

/**
 * El tiempo activo de la cuenta, de sus filas de `tiempo-activo`.
 *
 * Los treinta días y los días activos, como `leerResumenDeCuentas`: desde
 * `haceDias(29)`, hoy incluido, y un día cuenta si tuvo algún segundo.
 */
export function tiempoDeLaCuenta(tiempos: readonly Fila[], ahora: Date = new Date()): TiempoDeLaCuenta {
  const hace30 = haceDias(DIAS_DE_LA_CUENTA - 1, ahora)
  const desdeElMapa = ultimosDias(DIAS_DEL_MAPA, ahora)[0].clave
  // `dia` es texto «AAAA-MM-DD», y comparado como texto ordena igual que la fecha: así lo filtra también el registro.
  const delMes = tiempos.filter((t) => texto(t.dia) >= hace30)
  const segundos = (t: Fila) => {
    const n = Number(t.segundos)
    return Number.isFinite(n) && n > 0 ? n : 0
  }
  return {
    segundos30d: delMes.reduce((suma, t) => suma + segundos(t), 0),
    diasActivos30d: delMes.filter((t) => segundos(t) > 0).length,
    minutosPorDia: minutosPorDia(tiempos, ultimosDias(DIAS_DIBUJADOS, ahora)),
    mapa: mapaDeUso(tiempos.filter((t) => texto(t.dia) >= desdeElMapa)),
  }
}

export interface ActosDeLaCuentaContados {
  sesiones30d: number
  acciones30d: number
  /** Las veces que abrió una ficha en los treinta días, y en los treinta de antes. */
  aperturas: number
  aperturasAntes: number
  aperturasPorDia: number[]
}

/**
 * Sesiones, acciones y aperturas, de los actos del registro de los últimos
 * sesenta días (los treinta de antes son para la flecha de las aperturas).
 *
 * Sesiones y acciones, de los treinta últimos y con `claseDelActo`, como la fila
 * de la cuenta en Auditoría de cuentas. Las aperturas, con `resumirLecturas`,
 * como Uso: una «lectura» que no dice que se marcó como leída.
 */
export function contarActosDeLaCuenta(registro: readonly Fila[], ahora: Date = new Date()): ActosDeLaCuentaContados {
  const inicio30 = new Date(`${haceDias(DIAS_DE_LA_CUENTA - 1, ahora)}T00:00:00`).getTime()
  let sesiones30d = 0
  let acciones30d = 0
  for (const acto of registro) {
    if (!(instante(acto.fecha) >= inicio30)) continue
    const clase = claseDelActo(acto.accion)
    if (clase === 'sesion') sesiones30d += 1
    else if (clase === 'accion') acciones30d += 1
  }
  const lecturas = resumirLecturas(
    registro.filter((a) => a.accion === 'lectura'),
    { dias: DIAS_DE_LA_CUENTA, dibujados: DIAS_DIBUJADOS, hoy: ahora },
  )
  return {
    sesiones30d,
    acciones30d,
    aperturas: lecturas.aperturas,
    aperturasAntes: lecturas.aperturasAntes,
    aperturasPorDia: lecturas.aperturasPorDia,
  }
}

// ------------------------------------------------------------- día por día

/** Un acto del registro, como lo pinta «Día por día». */
export interface ActoDeLaCuenta {
  id: string
  fecha: string
  accion: string
  coleccion: string
  documentoId: string
  titulo: string
  detalle: string
  /** La institución donde lo hizo el soporte de TraumaHub (D-404), o vacío. */
  soporteEn: string
}

export const actoDeLaCuenta = (d: Fila): ActoDeLaCuenta => ({
  id: String(d.id),
  fecha: leerFecha(d.fecha)?.toISOString() ?? '',
  accion: texto(d.accion),
  coleccion: texto(d.coleccion),
  documentoId: texto(d.documentoId),
  titulo: texto(d.titulo),
  detalle: texto(d.detalle),
  soporteEn: texto(d.soporteEn),
})

export type SucesoDeLaCuenta =
  | { tipo: 'entrada'; fecha: string; entrada: EntradaDeLaAuditoria }
  | { tipo: 'acto'; fecha: string; acto: ActoDeLaCuenta }

export interface DiaDeLaCuenta {
  /** «AAAA-MM-DD», el día local. */
  dia: string
  /** Del más reciente al más antiguo. */
  sucesos: SucesoDeLaCuenta[]
}

/**
 * Las entradas y los actos de los últimos treinta días en una sola línea, del
 * más reciente al más antiguo y repartidos por día: «entró a las 10:02 desde
 * esta IP, abrió estas fichas, se fue». Es lo que hubo que armar a mano para la
 * cuenta 4.
 *
 * El inicio y el cierre de sesión del registro no entran cuando hay entradas:
 * la entrada ya es ese inicio, con su equipo, su IP y cómo terminó, y con los
 * dos la línea diría cada cosa dos veces. Si las entradas no se pudieron leer
 * (`null`) sí entran, para que la línea no parezca la de alguien que nunca
 * entró. Entrar como soporte a una institución se queda siempre: no deja
 * entrada.
 *
 * Se corta en `tope` sucesos y se dice cuántos había: un residente que lee
 * mucho deja cientos de lecturas al mes, y la página no es una planilla.
 */
export function diaPorDia(
  entradas: readonly EntradaDeLaAuditoria[] | null,
  actos: readonly ActoDeLaCuenta[],
  { tope = SUCESOS_EN_LA_PAGINA, desde = Number.NEGATIVE_INFINITY }: { tope?: number; desde?: number } = {},
): { dias: DiaDeLaCuenta[]; total: number; mostrados: number } {
  const sucesos: SucesoDeLaCuenta[] = [
    ...(entradas ?? []).map((e): SucesoDeLaCuenta => ({ tipo: 'entrada', fecha: e.fecha, entrada: e })),
    ...actos
      .filter((a) => entradas === null || (a.accion !== 'sesion-iniciada' && a.accion !== 'sesion-cerrada'))
      .map((a): SucesoDeLaCuenta => ({ tipo: 'acto', fecha: a.fecha, acto: a })),
  ].filter((s) => instante(s.fecha) >= desde)
  // Del más reciente al más antiguo; en el mismo segundo, la entrada debajo: entrar va antes que lo que se hace
  // dentro, y en la base los dos suelen quedar con la misma hora (el inicio de sesión y su entrada, por ejemplo).
  sucesos.sort((a, b) => instante(b.fecha) - instante(a.fecha) || (a.tipo === 'entrada' ? 1 : 0) - (b.tipo === 'entrada' ? 1 : 0))

  const mostrados = sucesos.slice(0, Math.max(0, tope))
  const dias: DiaDeLaCuenta[] = []
  for (const suceso of mostrados) {
    const dia = claveDeDia(suceso.fecha) ?? ''
    const ultimo = dias.at(-1)
    if (ultimo && ultimo.dia === dia) ultimo.sucesos.push(suceso)
    else dias.push({ dia, sucesos: [suceso] })
  }
  return { dias, total: sucesos.length, mostrados: mostrados.length }
}

/**
 * Cuánto duró una entrada, en segundos, o `null` si no se sabe: solo se sabe si
 * se anotó el cierre (salió, u otro equipo entró). Una que caducó no deja hora.
 */
export function duracionDeLaEntrada(entrada: Pick<EntradaDeLaAuditoria, 'fecha' | 'cerradaEn'>): number | null {
  if (!entrada.cerradaEn) return null
  const segundos = (instante(entrada.cerradaEn) - instante(entrada.fecha)) / 1000
  return Number.isFinite(segundos) && segundos >= 0 ? Math.round(segundos) : null
}

// ------------------------------------------------------------- lo que abrió

/** Una fila de `actividad`: una ficha que la cuenta abrió, con su última visita. */
export interface FichaAbierta {
  id: string
  coleccion: string
  documentoId: string
  completado: boolean
  ultimaVisita: string | null
}

const fichaAbierta = (d: Fila): FichaAbierta => ({
  id: String(d.id),
  coleccion: texto(d.coleccion),
  documentoId: String(d.documentoId ?? ''),
  completado: d.completado === true,
  ultimaVisita: texto(d.ultimaVisita) || null,
})

// ------------------------------------------------------------- la lectura

export interface LaCuenta {
  datos: DatosDeLaCuenta
  /** Las de los últimos treinta días. Cada parte con su `null` si su tabla no respondió, como en el resto del panel. */
  entradas: { entradas: EntradaDeLaAuditoria[]; total: number } | null
  /** Los actos de los últimos sesenta días, del más reciente al más antiguo. */
  registro: Fila[] | null
  tiempos: Fila[] | null
  /** Las alertas de entrada de los doce meses que guarda el registro, y la más reciente. */
  alertas: { total: number; ultima: string | null } | null
  abiertas: { fichas: FichaAbierta[]; total: number } | null
}

/**
 * Lee una cuenta y todo lo suyo, o `null` si no existe **para quien mira**.
 *
 * Recibe el Payload del panel (`clientePayload`), que recorta cada lectura al
 * lugar de quien mira (`payloadDelLugar`, D-401): la cuenta de otra institución
 * —o una de TraumaHub, vista desde una institución— sale `null` en el
 * `findByID`, igual que una que no existe, y la página da su 404 sin decir que
 * la cuenta está en otra parte. Por eso se pregunta por la cuenta antes que por
 * nada: sus entradas y sus actos también saldrían recortados, pero vacíos, y
 * una página vacía diría «nunca entró» de alguien que no es de aquí.
 *
 * Sin comprobar quién pregunta: eso lo hace la página con `exigirPanel('admin')`.
 * Si la propia cuenta no se puede leer, el error sube: no hay página sin ella.
 * Lo demás falla por partes.
 */
export async function leerLaCuenta(payload: Payload, id: string, ahora: Date = new Date()): Promise<LaCuenta | null> {
  if (!/^\d+$/.test(id)) return null
  const cuenta = Number(id)
  const usuario = (await payload.findByID({
    collection: 'usuarios',
    id: cuenta,
    depth: 0,
    overrideAccess: true,
    disableErrors: true,
  })) as unknown as Fila | null
  if (!usuario) return null

  const desde60 = new Date(`${haceDias(2 * DIAS_DE_LA_CUENTA - 1, ahora)}T00:00:00`).toISOString()
  const fallo = (que: string) => (error: unknown) => {
    console.error(`[panel] no se pudieron leer ${que} de la cuenta ${id}:`, error)
    return null
  }

  const [entradas, registro, tiempos, alertas, abiertas] = await Promise.all([
    ultimasEntradas(payload, { usuario: id, desde: haceDias(DIAS_DE_LA_CUENTA - 1, ahora) }, ahora).catch(
      fallo('las entradas'),
    ),
    leerTodas(payload, {
      coleccion: 'registro-de-acciones',
      where: { and: [{ usuario: { equals: cuenta } }, { fecha: { greater_than_equal: desde60 } }] },
      select: {
        fecha: true,
        accion: true,
        coleccion: true,
        documentoId: true,
        titulo: true,
        detalle: true,
        soporteEn: true,
        usuario: true,
      },
      sort: '-fecha',
    }).then((r) => r.docs, fallo('los actos')),
    leerTodas(payload, {
      coleccion: 'tiempo-activo',
      where: { and: [{ usuario: { equals: cuenta } }, { dia: { greater_than_equal: haceDias(DIAS_DE_LA_CUENTA - 1, ahora) } }] },
      select: { dia: true, segundos: true, porHora: true },
    }).then((r) => r.docs, fallo('el tiempo activo')),
    payload
      .find({
        collection: 'registro-de-acciones',
        where: { and: [{ usuario: { equals: cuenta } }, { accion: { equals: 'entrada-sospechosa' } }] },
        sort: '-fecha',
        limit: 1,
        depth: 0,
        overrideAccess: true,
        select: { fecha: true },
      })
      .then(
        (r) => ({ total: r.totalDocs, ultima: texto((r.docs[0] as Fila | undefined)?.fecha) || null }),
        fallo('las alertas'),
      ),
    payload
      .find({
        collection: 'actividad',
        where: { usuario: { equals: cuenta } },
        sort: '-ultimaVisita',
        limit: FICHAS_EN_LA_PAGINA,
        depth: 0,
        overrideAccess: true,
        select: { coleccion: true, documentoId: true, completado: true, ultimaVisita: true },
      })
      .then(
        (r) => ({ fichas: (r.docs as unknown as Fila[]).map(fichaAbierta), total: r.totalDocs }),
        fallo('las fichas abiertas'),
      ),
  ])

  return { datos: datosDeLaCuenta(usuario), entradas, registro, tiempos, alertas, abiertas }
}
