import { Suspense } from 'react'
import Link from 'next/link'
import { BookOpen, BookOpenCheck, Check, ChevronDown, Scissors, Users } from 'lucide-react'
import { exigirPanel } from '@/app/(frontend)/admin-panel/acceso'
import { CabeceraDePagina } from '@/components/admin/CabeceraDePagina'
import { BarrasHorizontales, BarrasVerticales, MapaDeCalor, Minigrafico, NoSePudoLeer, type Punto } from '@/components/admin/Graficos'
import { PlegarTodo } from '@/components/admin/PlegarTodo'
import { Cifra } from '@/components/admin/tablero/Cifra'
import { TarjetaDeGrafico } from '@/components/admin/tablero/TarjetaDeGrafico'
import { SeccionPlegable } from '@/components/ui/SeccionPlegable'
import { Vacio } from '@/components/ui/Vacio'
import { NOMBRE_DEL_DESENLACE } from '@/lib/progresoDelSimulador'
import { FiltroDeQuien } from '@/components/admin/FiltroDeQuien'
import { cifra, variacion } from '@/lib/graficos'
import { iniciales } from '@/lib/iniciales'
import { leerTodas } from '@/lib/leerTodas'
import { etiquetaDeRolEnRegistro } from '@/lib/permisos'
import { rutaDeLaCuenta } from '@/lib/registro'
import { QUIEN_EN_PALABRAS, entraEnLoPedido, esDelEquipo, filasDeQuien, quienDeLaConsulta, type QuienLee } from '@/lib/seguimiento'
import { diasEntre, leerFecha, ultimosDias } from '@/lib/series'
import {
  DIAS_DE_LA_SEMANA,
  diaDeLaSemana,
  franjaConMasUso,
  franjaEnPalabras,
  mapaDeUso,
  minutosPorDia,
  parteEntreSemana,
  resumirLecturas,
} from '@/lib/tableroDeActividad'
import { clientePayload, resumenDeActividad } from '../datos'
import { NOMBRE_DE_MODULO } from '../modulos'
import { InsigniaDeModulo } from '../InsigniaDeModulo'
import {
  claveDeFicha,
  leerTitulosDeFichas,
  rotuloDeFicha,
  type EstadoDeFicha,
  type ReferenciaDeFicha,
} from '../titulosDeFichas'
import { PERIODO_POR_OMISION, periodoDeLaConsulta } from './periodo'
import { SeccionDeLectura } from './SeccionDeLectura'
import '../seguimiento.css'
import '../secciones.css'
import './uso.css'
import { tituloDePestana } from '@/lib/tituloDePestana'

export const dynamic = 'force-dynamic'

export const metadata = tituloDePestana('Uso', 'panel')

/** Lo que cubren las cifras de lectura, y lo mismo antes, para la flecha. */
const DIAS_DEL_PERIODO = 30
/** El mapa de calor: cuatro semanas enteras, para que cada día de la semana sume las mismas veces. */
const DIAS_DEL_MAPA = 28
/** Lo que dibujan los minigráficos, de las cifras y de cada persona. */
const DIAS_DIBUJADOS = 14
/** Más que esto sin abrir una ficha y la persona sale nombrada debajo de su tabla. */
const DIAS_SIN_LEER = 7

const HORAS = Array.from({ length: 24 }, (_, hora) => `${hora} h`)

const TITULO_DE_LOS_ACTIVOS: Record<QuienLee, string> = {
  todos: 'Personas activas',
  residentes: 'Residentes activos',
  equipo: 'Equipo activo',
}

const porcentaje = (parte: number, total: number) => (total === 0 ? 0 : Math.round((parte / total) * 100))

/**
 * «Equipo» junto al nombre de quien es administrador o editor, para que se vea a primera vista quién es residente y quién
 * prueba la plataforma (D-175). El residente no lleva marca: es el caso normal, y marcarlo llenaría la tabla.
 */
function InsigniaDeRol({ rol }: { rol: string }) {
  if (!esDelEquipo(rol)) return null
  return (
    <span className="insignia insignia-neutra seguimiento-rol" title={rol === 'admin' ? 'Administrador' : 'Editor'}>
      Equipo
    </span>
  )
}

/**
 * El sitio de «Qué se lee» mientras llega: el mismo titular que tendrá, con su
 * flecha, para que la página no salte al pintarse y quien mira sepa qué falta.
 * Un `<div>` y no un `<details>`: no hay nada que abrir todavía.
 */
function SeccionCargando({ titulo }: { titulo: string }) {
  return (
    <div className="plegable" aria-busy="true">
      <div className="plegable-cabecera">
        <ChevronDown aria-hidden size={18} className="plegable-flecha" />
        <span className="plegable-titulo">{titulo}</span>
        <span className="plegable-resumen">cargando…</span>
      </div>
    </div>
  )
}

const fechaHora = (valor?: string | null) =>
  valor
    ? new Date(valor).toLocaleString('es-CL', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—'

interface Registro {
  id: string
  usuarioId: string
  usuarioNombre: string
  usuarioCorreo: string
  /** El rol real de la cuenta, para saber si es equipo o residente. Vacío si la cuenta ya no existe. */
  rol: string
  coleccion: string
  documentoId: string
  completado: boolean
  ultimaVisita: string | null
}

interface PorPersona {
  usuarioId: string
  nombre: string
  correo: string
  rol: string
  visitadas: number
  completadas: number
  ultima: string | null
}

/**
 * Uso de la plataforma: quién la usa, cuándo, qué lee y dónde se atasca en el
 * simulador.
 *
 * Desde D-492 es una sola pestaña con lo que eran dos, Estadísticas y
 * Actividad. Las dos contaban lecturas, cada una a su manera, y las dos tenían
 * una «Fichas más leídas» que podía ordenar distinto las mismas fichas. Ahora
 * hay un solo sitio y dos palabras fijas: **aperturas** son las veces que se
 * abrió una ficha, y **lecturas**, las fichas distintas que cada persona abrió
 * en un mes (D-175). Del Registro llegó «Minutos activos por día», que es uso y
 * no auditoría; el registro de cada cuenta sigue en Auditoría de cuentas, y
 * cada nombre de esta pantalla lleva allí.
 *
 * Arriba, el tablero de los últimos 30 días (P-007 E5, D-238): cuatro cifras,
 * cuándo se estudia y cuánto. Debajo, plegables y con memoria como pidió el
 * dueño: qué se lee, en 3, 6 o 12 meses (`SeccionDeLectura`); el simulador,
 * con los pasos donde más se daña; una fila por persona, y las últimas visitas.
 * Todo respeta «Lecturas de»: con «solo residentes», el mapa de calor es el de
 * los residentes y no el de quien prueba la plataforma.
 *
 * El puntaje del simulador no es una nota —lo calcula el navegador y el
 * servidor no lo puede recalcular—, así que se enseña dicho en la propia
 * pantalla. Y los tiempos del mapa y de los minutos son sumados entre todas las
 * cuentas, no de nadie en particular: dicen a qué hora conviene mandar un
 * aviso, no a qué hora estudia cada residente.
 */
export default async function PaginaDeUso({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  await exigirPanel('admin')
  const consulta = await searchParams
  const quien = quienDeLaConsulta(consulta.quien)
  const periodo = periodoDeLaConsulta(consulta.periodo)

  const payload = await clientePayload()

  // Las dos consultas van juntas y ninguna espera a la otra: la de abajo trae
  // la tabla para las tablas de lectura y `resumenDeActividad` cuenta los
  // recorridos del simulador, que es lo que sabe qué fila es un caso jugado.
  //
  // El `catch` de la tabla devuelve `null` y no una lista vacía. Devolvía
  // `{ docs: [], totalDocs: 0 }`, y con la tabla sin poder leerse —lo corriente:
  // un cambio de esquema desplegado sin su migración— la pantalla decía
  // «Todavía nadie ha abierto una ficha»: la misma confusión entre «no hay» y
  // «no se pudo leer» que los títulos de abajo arrastraban con «Ficha
  // eliminada», y que las tarjetas del resumen dejaron de cometer con
  // `ilegible`.
  //
  // Todas las filas y no las mil más recientes (D-175): con el tope, «Por persona» era un recuento de las últimas mil
  // filas presentado como el total. La cuenta de cada fila se pide aparte y una sola vez —nombre, correo y
  // rol—, en vez de poblarla fila por fila, y de ella sale también la separación entre el equipo y los residentes.
  //
  // El tablero lee dos tablas más, cada una con su `null` si falla, por lo mismo que el listado: las lecturas del
  // registro de acciones —sesenta días, para comparar los últimos treinta con los anteriores— y el tiempo activo de las
  // cuatro últimas semanas, que es el del mapa de calor y, con sus `segundos`, el de los minutos por día.
  const desdeLecturas = (leerFecha(ultimosDias(2 * DIAS_DEL_PERIODO)[0].clave) ?? new Date(0)).toISOString()
  const desdeElMapa = ultimosDias(DIAS_DEL_MAPA)[0].clave
  const [listado, cuentas, resumen, eventos, tiempos] = await Promise.all([
    leerTodas(payload, { coleccion: 'actividad', sort: '-ultimaVisita' }).catch((error) => {
      console.error('[panel] no se pudo leer la tabla de actividad:', error)
      return null
    }),
    leerTodas(payload, {
      coleccion: 'usuarios',
      select: { nombre: true, email: true, rol: true, activo: true, pendiente: true },
    }).catch((error) => {
      console.error('[panel] no se pudieron leer las cuentas de la actividad:', error)
      return null
    }),
    resumenDeActividad(payload, quien),
    leerTodas(payload, {
      coleccion: 'registro-de-acciones',
      where: { and: [{ accion: { equals: 'lectura' } }, { fecha: { greater_than_equal: desdeLecturas } }] },
      select: { fecha: true, usuario: true, coleccion: true, documentoId: true, detalle: true },
    }).catch((error) => {
      console.error('[panel] no se pudieron leer las lecturas de la actividad:', error)
      return null
    }),
    // `dia` es texto «AAAA-MM-DD», y comparado como texto ordena igual que la fecha: es como lo filtra el registro.
    leerTodas(payload, {
      coleccion: 'tiempo-activo',
      where: { dia: { greater_than_equal: desdeElMapa } },
      select: { usuario: true, dia: true, segundos: true, porHora: true },
    }).catch((error) => {
      console.error('[panel] no se pudo leer el tiempo activo de Uso:', error)
      return null
    }),
  ])
  const infoDe = new Map(
    (cuentas?.docs ?? []).map((c) => [
      String(c.id),
      {
        nombre: typeof c.nombre === 'string' && c.nombre ? c.nombre : '',
        correo: typeof c.email === 'string' ? c.email : '—',
        rol: typeof c.rol === 'string' ? c.rol : '',
        // Una cuenta desactivada o por aprobar que no lee no es una noticia: no se nombra en el aviso de abajo.
        habilitada: c.activo === true && c.pendiente !== true,
      },
    ]),
  )
  const rolDe = new Map([...infoDe].map(([id, c]) => [id, c.rol]))
  // Sin cuentas no se puede separar a nadie: se enseña todo y se avisa, en vez de rotular «solo residentes» lo que no lo es.
  const sinRoles = cuentas === null && quien !== 'todos'
  const vista: QuienLee = sinRoles ? 'todos' : quien
  const deQuien = <T extends Record<string, unknown>>(filas: readonly T[]): T[] =>
    sinRoles ? [...filas] : filasDeQuien(filas, quien, rolDe)
  const todasLasFilas = (listado?.docs ?? []) as Record<string, unknown>[]
  const docs = deQuien(todasLasFilas)
  const totalDocs = docs.length

  // --- el tablero -----------------------------------------------------------
  const lecturas = eventos ? resumirLecturas(deQuien(eventos.docs), { dias: DIAS_DEL_PERIODO, dibujados: DIAS_DIBUJADOS }) : null
  const mapa = tiempos ? mapaDeUso(deQuien(tiempos.docs)) : null
  const franja = mapa ? franjaConMasUso(mapa) : null
  const entreSemana = mapa ? parteEntreSemana(mapa) : null
  // «Minutos activos por día», que vino del Registro (D-492): las dos últimas semanas, del lado que se mira. Cada barra
  // lleva el número del día debajo y el día entero en su globo, como allí.
  const diasDibujados = ultimosDias(DIAS_DIBUJADOS)
  const minutos = tiempos ? minutosPorDia(deQuien(tiempos.docs), diasDibujados) : null
  const barrasDeMinutos: Punto[] | null = minutos
    ? diasDibujados.map((d, i) => {
        const dia = diaDeLaSemana(d.clave)
        return {
          etiqueta: String(leerFecha(d.clave)?.getDate() ?? ''),
          detalle: `${dia === null ? '' : `${DIAS_DE_LA_SEMANA[dia]} `}${d.detalle}`,
          valor: minutos[i],
        }
      })
    : null
  // Dónde cae el primer sábado de las barras, de 1 a 7, para que `seguimiento.css` aclare los fines de semana.
  const primerSabado = diasDibujados.findIndex((d) => diaDeLaSemana(d.clave) === 5) + 1
  // «De 39 con cuenta»: las cuentas habilitadas del lado que se mira. Las personas activas se cuentan dentro de ellas, para
  // que el porcentaje no pase de cien con lecturas de una cuenta que después se desactivó.
  const conCuenta =
    cuentas === null
      ? null
      : new Set([...infoDe].filter(([, c]) => c.habilitada && entraEnLoPedido(vista, c.rol)).map(([id]) => id))
  const activas = lecturas
    ? conCuenta
      ? [...lecturas.personas].filter((id) => conCuenta.has(id)).length
      : lecturas.personas.size
    : null
  const delEquipo = todasLasFilas.filter((d) => esDelEquipo(rolDe.get(String(d.usuario)))).length
  const simulador = resumen.simulador
  const atascos = simulador.atascos.slice(0, 20)

  const registros: Registro[] = docs.map((d) => {
    const id = String(d.usuario ?? '')
    const cuenta = infoDe.get(id)
    return {
      id: String(d.id),
      usuarioId: id,
      usuarioNombre: cuenta ? cuenta.nombre || cuenta.correo : 'Cuenta eliminada',
      usuarioCorreo: cuenta?.correo ?? '—',
      rol: cuenta?.rol ?? '',
      coleccion: String(d.coleccion ?? ''),
      documentoId: String(d.documentoId ?? ''),
      completado: d.completado === true,
      ultimaVisita: (d.ultimaVisita as string) ?? null,
    }
  })

  // Una fila por persona.
  const porPersona = new Map<string, PorPersona>()
  for (const r of registros) {
    const actual = porPersona.get(r.usuarioId) ?? {
      usuarioId: r.usuarioId,
      nombre: r.usuarioNombre,
      correo: r.usuarioCorreo,
      rol: r.rol,
      visitadas: 0,
      completadas: 0,
      ultima: null,
    }
    actual.visitadas += 1
    if (r.completado) actual.completadas += 1
    if (r.ultimaVisita && (!actual.ultima || r.ultimaVisita > actual.ultima)) {
      actual.ultima = r.ultimaVisita
    }
    porPersona.set(r.usuarioId, actual)
  }
  // Por fichas abiertas, como en Penpot: arriba quien más usa la plataforma. Antes iba por la última visita, que cambia
  // de orden cada vez que alguien entra y no dice nada que no diga ya su columna.
  const personas = [...porPersona.values()].sort(
    (a, b) => b.visitadas - a.visitadas || (b.ultima ?? '').localeCompare(a.ultima ?? ''),
  )

  // Los residentes que llevan más de una semana sin abrir una ficha, de más a menos días. Solo cuentas que existen y
  // están habilitadas, y solo residentes: que un editor no lea no es una alarma.
  const sinVolver =
    vista === 'equipo'
      ? []
      : personas
          .filter((p) => infoDe.get(p.usuarioId)?.habilitada === true && !esDelEquipo(p.rol))
          .map((p) => ({ nombre: p.nombre, dias: diasEntre(p.ultima) }))
          .filter((p): p is { nombre: string; dias: number } => p.dias !== null && p.dias > DIAS_SIN_LEER)
          .sort((a, b) => b.dias - a.dias)

  const ultimas = registros.slice(0, 30)

  // Las tablas de fichas nombraban cada una con el identificador de fila de la
  // base —«#3», «#17», «#41»—, en la página cuyo único propósito es responder
  // qué se está leyendo.
  //
  // Los títulos los busca `leerTitulosDeFichas`, la misma que usan
  // «Fichas más leídas» de `SeccionDeLectura` y la bandeja de comentarios. Aquí se
  // hacía con un `findByID` por ficha y un `catch` vacío, y ese `catch` era el
  // defecto: `findByID` lanza igual con la ficha borrada que con la base sin
  // responder, así que una tabla caída pintaba las cincuenta filas como «Ficha
  // eliminada» y mandaba a buscar en los respaldos algo que estaba en su sitio.
  // La función compartida separa las dos cosas, y de paso son cinco consultas
  // como mucho —una por colección— y no cincuenta.
  //
  // Un `documentoId` vacío no se pregunta: en el `id: { in: … }` de su colección
  // basta con que la base lo rechace para que falle la consulta entera y todo
  // ese módulo salga ilegible por culpa de una fila.
  const porResolver = new Map<string, ReferenciaDeFicha>()
  const pedir = (coleccion: string, documentoId: string) => {
    if (coleccion === '' || documentoId === '') return
    porResolver.set(claveDeFicha(coleccion, documentoId), { coleccion, documentoId })
  }
  for (const f of ultimas) pedir(f.coleccion, f.documentoId)
  // Los casos donde alguien se atascó entran en el mismo barrido: casi siempre
  // ya están —un caso que se juega se visita—, y el mapa los deduplica solo. Sin
  // esto, la tabla de abajo nombraría la cirugía con el número de fila, que es
  // justo lo que esta pantalla dejó de hacer.
  for (const atasco of atascos) pedir('cirugias', atasco.documentoId)

  const estados = await leerTitulosDeFichas(payload, [...porResolver.values()])

  // Una ficha que no llegó a preguntarse no tiene estado. Llamarla «eliminada»
  // sería inventárselo; `ilegible` es lo único que no afirma nada sobre ella.
  // Es el mismo criterio que `estadoDeLaFicha` en `fichasMasLeidas.ts`.
  const estadoDe = (coleccion: string, documentoId: string): EstadoDeFicha =>
    estados.get(claveDeFicha(coleccion, documentoId)) ?? { tipo: 'ilegible' }

  const modulosIlegibles = Array.from(
    new Set(
      [...porResolver.values()]
        .filter((f) => estadoDe(f.coleccion, f.documentoId).tipo === 'ilegible')
        .map((f) => NOMBRE_DE_MODULO[f.coleccion] ?? f.coleccion),
    ),
  )

  // «Dónde se equivocan más»: los cinco pasos con más gestos que dañaron, nombrados con el caso y el paso como en la
  // tabla de abajo. La etiqueta es también la clave de cada barra, así que dos pasos que se llamaran igual —un guion
  // reordenado que dejó dos «paso 3» del mismo caso— se distinguen por su identificador en vez de pisarse.
  const vistas = new Set<string>()
  const pasosConMasDano: Punto[] = atascos.slice(0, 5).map((atasco) => {
    const caso = rotuloDeFicha(estadoDe('cirugias', atasco.documentoId), atasco.documentoId, 'Caso eliminado')
    const paso = [atasco.numero ? `paso ${atasco.numero}` : null, atasco.titulo].filter(Boolean).join(', ') || 'paso sin título'
    let etiqueta = `${caso} · ${paso}`
    if (vistas.has(etiqueta)) etiqueta = `${etiqueta} (${atasco.paso})`
    vistas.add(etiqueta)
    const personasConDano = `${atasco.residentes} persona${atasco.residentes === 1 ? '' : 's'}`
    return { etiqueta, valor: atasco.veces, detalle: `${etiqueta} · a ${personasConDano}` }
  })

  return (
    <div>
      <CabeceraDePagina
        titulo="Uso"
        // Sin listado no hay recuento que dar: «0 registros» sería la misma
        // respuesta falsa que el aviso de abajo existe para no dar.
        subtitulo={
          listado ? (
            <>
              {totalDocs} registro{totalDocs === 1 ? '' : 's'} de lectura · {personas.length}{' '}
              persona
              {personas.length === 1 ? ' ha' : 's han'} abierto alguna ficha
              {quien === 'todos' ? '' : ` (${QUIEN_EN_PALABRAS[quien]})`}
            </>
          ) : undefined
        }
      />

      {/* El filtro va aunque no se haya podido leer el listado: el tablero de abajo sale de otras tablas y también lo
          respeta. Lo que se calla es la nota, que cuenta filas del listado. Conserva el periodo de «Qué se lee», como
          los enlaces del periodo conservan el «quién». */}
      <FiltroDeQuien
        actual={quien}
        ruta="/admin-panel/uso"
        parametros={periodo === PERIODO_POR_OMISION ? {} : { periodo: String(periodo) }}
        nota={listado ? `${todasLasFilas.length - delEquipo} de residentes · ${delEquipo} del equipo` : undefined}
      />

      {sinRoles ? (
        <div className="admin-aviso admin-aviso-atencion" role="status">
          <strong>No se pudieron leer las cuentas.</strong> Sin ellas no se puede separar al equipo de los residentes, así
          que lo que se ve aquí es de todas las cuentas aunque se haya pedido otra cosa. El detalle queda en el registro
          del servidor.
        </div>
      ) : null}

      {modulosIlegibles.length > 0 ? (
        <div className="admin-aviso admin-aviso-atencion" role="status">
          <strong>No se pudieron leer los títulos de {modulosIlegibles.join(', ')}.</strong> Esas
          fichas aparecen como «Título no disponible», y eso no significa que se hayan eliminado:
          la consulta falló. El detalle queda en el registro del servidor.
        </div>
      ) : null}

      {listado === null ? (
        <div className="admin-aviso admin-aviso-atencion" role="status">
          <strong>No se pudo leer la tabla de actividad.</strong> Esto no significa que nadie haya
          abierto una ficha: la consulta falló. Lo corriente es que falte una tabla —un cambio de
          esquema desplegado sin su migración—; el detalle queda en el registro del servidor.
        </div>
      ) : null}

      <div className="tablero-cifras">
        <Cifra
          titulo={TITULO_DE_LOS_ACTIVOS[vista]}
          icono={Users}
          tono="ok"
          ilegible={lecturas === null}
          valor={activas === null ? '—' : cifra(activas)}
          serie={lecturas?.personasPorDia}
          descripcionDeLaSerie="Personas distintas que abrieron alguna ficha cada día de las últimas dos semanas."
          nota={
            activas === null
              ? 'no se pudo leer el registro de lecturas'
              : conCuenta && conCuenta.size > 0
                ? `de ${cifra(conCuenta.size)} con cuenta · ${porcentaje(activas, conCuenta.size)} % · abrieron alguna ficha en 30 días`
                : 'abrieron alguna ficha en los últimos 30 días'
          }
        />
        {/* «Aperturas» y no «Fichas abiertas», que es como se llamaba también la columna de «Por persona» con otra
            cuenta —fichas distintas desde siempre—: dos números con el mismo nombre en la misma pantalla (D-492). */}
        <Cifra
          titulo="Aperturas"
          icono={BookOpen}
          tono="info"
          ilegible={lecturas === null}
          valor={lecturas ? cifra(lecturas.aperturas) : '—'}
          cambio={(() => {
            const v = lecturas ? variacion(lecturas.aperturas, lecturas.aperturasAntes) : null
            return v === null ? null : { valor: v, respecto: 'que los 30 días anteriores' }
          })()}
          serie={lecturas?.aperturasPorDia}
          descripcionDeLaSerie="Veces que se abrió una ficha cada día de las últimas dos semanas."
          nota={lecturas ? 'veces que se abrió una ficha en 30 días' : 'no se pudo leer el registro de lecturas'}
        />
        <Cifra
          titulo="Marcadas como leídas"
          icono={BookOpenCheck}
          tono="info"
          ilegible={lecturas === null}
          valor={lecturas ? cifra(lecturas.marcadas) : '—'}
          serie={lecturas?.marcasPorDia}
          descripcionDeLaSerie="Fichas marcadas como leídas cada día de las últimas dos semanas."
          nota={
            lecturas === null
              ? 'no se pudo leer el registro de lecturas'
              : lecturas.abiertas > 0
                ? `${porcentaje(lecturas.marcadasDeLoAbierto, lecturas.abiertas)} % de lo abierto · en 30 días`
                : 'en los últimos 30 días'
          }
        />
        {/* De siempre y sin minigráfico: la fila de `actividad` guarda el último recorrido de cada caso, no cuándo se
            jugó cada uno, y una línea por fecha de visita contaría el mismo caso en el día en que se volvió a abrir. */}
        <Cifra
          titulo="Casos del simulador"
          icono={Scissors}
          tono="info"
          ilegible={simulador.ilegible}
          valor={simulador.ilegible ? '—' : cifra(simulador.casos)}
          nota={
            simulador.ilegible
              ? 'no se pudieron leer los recorridos'
              : simulador.casos === 0
                ? 'nadie ha recorrido un caso todavía'
                : `recorridos · ${porcentaje(simulador.casos - simulador.casosConComplicacion, simulador.casos)} % sin ninguna complicación`
          }
        />
      </div>

      <div className="tablero-fila">
        <TarjetaDeGrafico
          titulo="Cuándo se estudia"
          className="actividad-calor"
          bajada={`Minutos con la plataforma a la vista, según día y hora · últimas 4 semanas${
            vista === 'todos' ? '' : ` · ${QUIEN_EN_PALABRAS[vista]}`
          }`}
          ilegible={mapa === null}
        >
          {mapa === null ? (
            <NoSePudoLeer que="el tiempo activo" />
          ) : (
            <>
              <MapaDeCalor
                titulo="Minutos activos por día de la semana y hora, en las últimas cuatro semanas"
                filas={[...DIAS_DE_LA_SEMANA]}
                columnas={HORAS}
                valores={mapa.map((horas) => horas.map((segundos) => Math.round(segundos / 60)))}
                unidad="min"
                cadaCuantasColumnas={3}
              />
              {/* Lo que el dibujo dice, en una frase y con sus números: el pico y cuánto cae entre semana. Penpot
                  añadía un consejo —a qué hora mandar un aviso—, que es una conclusión de quien mira y no un dato. */}
              {franja ? (
                <p className="actividad-nota">
                  La franja con más uso es {franjaEnPalabras(franja)}
                  {entreSemana === null ? '.' : `, y el ${Math.round(entreSemana * 100)} % del tiempo cae de lunes a viernes.`}
                </p>
              ) : null}
            </>
          )}
        </TarjetaDeGrafico>

        {/* Vino del Registro (D-492): cuánto se usa es uso, y allí quedaba entre las cuentas y sus permisos. «Dónde se
            equivocan más», que ocupaba este sitio, pasó a la sección del simulador, junto a su tabla. */}
        <TarjetaDeGrafico
          titulo="Minutos activos por día"
          bajada={`Sumados entre las cuentas · últimas 2 semanas · más claros, el sábado y el domingo${
            vista === 'todos' ? '' : ` · ${QUIEN_EN_PALABRAS[vista]}`
          }`}
          ilegible={barrasDeMinutos === null}
        >
          {barrasDeMinutos === null ? (
            <NoSePudoLeer que="el tiempo activo" />
          ) : (
            <div className={`barras-de-dos-semanas sabado-${primerSabado}`}>
              <BarrasVerticales
                titulo="Minutos activos por día, sumados entre las cuentas, en las últimas dos semanas"
                datos={barrasDeMinutos}
                altura={250}
              />
            </div>
          )}
        </TarjetaDeGrafico>
      </div>

      {/* Las secciones, plegables y con memoria (pedido del dueño): quien solo mira el simulador no baja por encima de
          una fila por residente. «Qué se lee» va dentro de un `Suspense` porque lee hasta doce meses del registro: el
          tablero de arriba sale sin esperarla. */}
      <PlegarTodo />

      <Suspense fallback={<SeccionCargando titulo="Qué se lee" />}>
        <SeccionDeLectura quien={quien} periodo={periodo} />
      </Suspense>

      {listado === null ? null : registros.length === 0 ? (
        <Vacio icono={BookOpen} titulo="Todavía nadie ha abierto una ficha.">
          El registro empieza en cuanto una cuenta activa visita contenido publicado.
        </Vacio>
      ) : (
        <>
          <SeccionPlegable
            clave="actividad.personas"
            titulo="Por persona"
            resumen={`${personas.length} persona${personas.length === 1 ? '' : 's'}`}
          >
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Persona</th>
                    <th>Rol</th>
                    <th>Fichas distintas</th>
                    <th>Marcadas como leídas</th>
                    <th>Aperturas · {DIAS_DIBUJADOS} días</th>
                    <th>Última visita</th>
                  </tr>
                </thead>
                <tbody>
                  {personas.map((p) => {
                    const leidas = porcentaje(p.completadas, p.visitadas)
                    // Las aperturas de cada día, del registro de acciones. «Fichas distintas» son las de siempre, de
                    // `actividad`; la línea dice si ese número sigue creciendo o se paró.
                    const serie = lecturas?.aperturasDe.get(p.usuarioId)
                    const enLaQuincena = serie?.reduce((t, v) => t + v, 0) ?? 0
                    return (
                      <tr key={p.usuarioId}>
                        <td>
                          <div className="actividad-persona">
                            <span className="actividad-persona-circulo" aria-hidden>
                              {iniciales(p.nombre)}
                            </span>
                            <div>
                              {/* El nombre lleva a lo que hizo la cuenta, en Auditoría de cuentas (D-492): antes, lo
                                  de una persona estaba en cuatro pantallas y ningún nombre llevaba a ninguna. Una
                                  cuenta borrada no tiene registro al que ir. */}
                              <div className="admin-table-user-name">
                                {infoDe.has(p.usuarioId) ? (
                                  <Link href={rutaDeLaCuenta(p.usuarioId)}>{p.nombre}</Link>
                                ) : (
                                  p.nombre
                                )}
                              </div>
                              <div className="admin-table-user-email">{p.correo}</div>
                            </div>
                          </div>
                        </td>
                        <td>{etiquetaDeRolEnRegistro(p.rol)}</td>
                        <td className="u-num">{p.visitadas}</td>
                        <td className="seguimiento-celda-progreso u-num">
                          {p.completadas}
                          <span className="admin-numero-tenue"> · {leidas}%</span>
                          <div className="admin-progreso" aria-hidden="true">
                            <div
                              className="admin-progreso-relleno"
                              style={{ width: `${leidas}%` }}
                            />
                          </div>
                        </td>
                        <td className="actividad-celda-tendencia">
                          {lecturas === null ? (
                            '—'
                          ) : serie && enLaQuincena > 0 ? (
                            <Minigrafico
                              valores={serie}
                              ancho={88}
                              alto={26}
                              descripcion={`${enLaQuincena} apertura${enLaQuincena === 1 ? '' : 's'} en los últimos ${DIAS_DIBUJADOS} días`}
                            />
                          ) : (
                            <span className="admin-numero-tenue">sin aperturas</span>
                          )}
                        </td>
                        <td className="u-nowrap">{fechaHora(p.ultima)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {/* Lo que en Penpot cierra la tabla: quién dejó de leer. Con los días y sin conclusión: el panel ve que
                no abrió nada, no por qué. */}
            {sinVolver.length > 0 ? (
              <div className="admin-aviso admin-aviso-atencion actividad-aviso" role="status">
                <strong>
                  {sinVolver.length === 1
                    ? `${sinVolver[0].nombre} lleva ${sinVolver[0].dias} días sin abrir una ficha.`
                    : `${sinVolver.length} residentes llevan más de ${DIAS_SIN_LEER} días sin abrir una ficha:`}
                </strong>
                {sinVolver.length > 1
                  ? ` ${sinVolver
                      .slice(0, 4)
                      .map((p) => `${p.nombre} (${p.dias} días)`)
                      .join(', ')}${sinVolver.length > 4 ? ` y ${sinVolver.length - 4} más` : ''}.`
                  : ''}{' '}
                Lo que muestra el panel es lo que pasó, no por qué: conviene preguntar antes de suponer.
              </div>
            ) : null}
          </SeccionPlegable>

          {/* ------------------------------------------------- simulador --
              La mitad visible de lo que la consola guarda. Sin ella, el puntaje
              y las complicaciones vuelven a ser tres columnas que se escriben y
              no lee nadie, que es de donde vienen. */}
          <SeccionPlegable
            clave="actividad.simulador"
            titulo="Simulador quirúrgico"
            resumen={
              simulador.ilegible
                ? undefined
                : `${simulador.casos} caso${simulador.casos === 1 ? '' : 's'} recorrido${simulador.casos === 1 ? '' : 's'}`
            }
          >

            {simulador.ilegible ? (
              <div className="admin-aviso admin-aviso-error">
                <strong>No se pudieron leer los recorridos.</strong>
                Aquí no hay un recuento, hay una consulta que falló: el fallo queda
                en el registro del servidor.
              </div>
            ) : simulador.casos === 0 ? (
              <p className="seguimiento-nota">
                Todavía nadie ha recorrido un caso del simulador. El registro
                empieza en cuanto un residente supera el primer paso.
              </p>
            ) : (
              <>
                {/* Antes de la primera cifra, no debajo: quien mira una tabla de
                    números la interpreta mientras la lee, y el puntaje se parece
                    demasiado a una nota. La advertencia detrás llegaría tarde. */}
                <div className="admin-aviso admin-aviso-atencion">
                  <strong>El puntaje no es una calificación.</strong>
                  Lo calcula la consola en el navegador del residente y el servidor
                  no puede recalcularlo sin repetir la simulación, así que un
                  residente podría escribir el suyo. Sirve para ver quién ha
                  recorrido qué y qué gesto se le atraviesa a la gente, no para
                  evaluar a nadie.
                </div>

                <p className="seguimiento-nota">
                  {simulador.casos} caso{simulador.casos === 1 ? '' : 's'} recorrido
                  {simulador.casos === 1 ? '' : 's'} ·{' '}
                  {simulador.casosConComplicacion} con alguna complicación ·{' '}
                  {simulador.complicaciones} gesto
                  {simulador.complicaciones === 1 ? '' : 's'} que dañaron
                </p>

                {/* Estaba arriba, en el tablero; aquí queda junto a la tabla que lo detalla (D-492), y el tablero
                    deja su sitio al tiempo activo, que es de toda la plataforma y no solo del simulador. */}
                {pasosConMasDano.length > 0 ? (
                  <TarjetaDeGrafico
                    titulo="Dónde se equivocan más"
                    bajada="Gestos que dañaron, por paso del guion: los cinco pasos con más"
                    className="actividad-atascos"
                  >
                    <BarrasHorizontales
                      titulo="Pasos del simulador con más gestos que dañaron"
                      datos={pasosConMasDano}
                      formato={(v) => `${cifra(v)} ${v === 1 ? 'vez' : 'veces'}`}
                    />
                  </TarjetaDeGrafico>
                ) : null}

                {atascos.length === 0 ? (
                  <p className="seguimiento-nota">
                    Ningún paso ha dado complicaciones todavía.
                  </p>
                ) : (
                  <div className="admin-table-container">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Caso</th>
                          <th>Paso</th>
                          <th>Qué pasó</th>
                          <th>Veces</th>
                          <th>Residentes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {atascos.map((atasco) => {
                          const clave = claveDeFicha('cirugias', atasco.documentoId)
                          const estado = estadoDe('cirugias', atasco.documentoId)
                          const rotulo = rotuloDeFicha(estado, atasco.documentoId, 'Caso eliminado')
                          return (
                            <tr key={`${clave}#${atasco.paso}`}>
                              <th scope="row" className="admin-table-user-name">
                                {estado.tipo === 'eliminada' ? (
                                  rotulo
                                ) : (
                                  <Link
                                    href={`/admin-panel/contenido/cirugias/${atasco.documentoId}`}
                                  >
                                    {rotulo}
                                  </Link>
                                )}
                              </th>
                              <td>
                                {/* El número y el título son la copia de cómo vio
                                    el paso quien lo jugó: el identificador deja de
                                    encontrar nada en cuanto el guion se reordena,
                                    y entonces esto es lo único que lo nombra. */}
                                {atasco.numero ? `${atasco.numero}. ` : ''}
                                {atasco.titulo ?? 'Paso sin título guardado'}
                              </td>
                              <td>
                                <div className="admin-acciones">
                                  {atasco.desenlaces.length === 0 ? (
                                    <span className="admin-numero-tenue">Sin desenlace</span>
                                  ) : (
                                    atasco.desenlaces.map((desenlace) => (
                                      <span key={desenlace} className="insignia insignia-atencion">
                                        {NOMBRE_DEL_DESENLACE[desenlace]}
                                      </span>
                                    ))
                                  )}
                                </div>
                              </td>
                              <td className="u-num">{atasco.veces}</td>
                              <td className="u-num">{atasco.residentes}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </SeccionPlegable>

          <SeccionPlegable
            clave="actividad.ultimas"
            titulo="Últimas visitas"
            resumen={`${ultimas.length} visita${ultimas.length === 1 ? '' : 's'}`}
          >
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Persona</th>
                    <th>Ficha</th>
                    <th>Módulo</th>
                    <th>Cuándo</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {ultimas.map((r) => {
                    const estado = estadoDe(r.coleccion, r.documentoId)
                    const rotulo = rotuloDeFicha(estado, r.documentoId, 'Ficha eliminada')
                    return (
                      <tr key={r.id}>
                        <td>
                          <div className="admin-table-user-name">
                            {infoDe.has(r.usuarioId) ? (
                              <Link href={rutaDeLaCuenta(r.usuarioId)}>{r.usuarioNombre}</Link>
                            ) : (
                              r.usuarioNombre
                            )}
                            <InsigniaDeRol rol={r.rol} />
                          </div>
                          <div className="admin-table-user-email">{r.usuarioCorreo}</div>
                        </td>
                        <td>
                          {estado.tipo === 'eliminada' ? (
                            <span className="admin-table-user-email">{rotulo}</span>
                          ) : (
                            <Link href={`/admin-panel/contenido/${r.coleccion}/${r.documentoId}`}>
                              {rotulo}
                            </Link>
                          )}
                        </td>
                        <td>
                          <InsigniaDeModulo coleccion={r.coleccion} />
                        </td>
                        <td className="u-nowrap">{fechaHora(r.ultimaVisita)}</td>
                        <td>
                          <span className={`insignia ${r.completado ? 'insignia-ok' : 'insignia-neutra'}`}>
                            {r.completado ? <Check aria-hidden size={12} /> : null}
                            {r.completado ? 'Leída' : 'En curso'}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </SeccionPlegable>
        </>
      )}
    </div>
  )
}
