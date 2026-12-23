import Link from 'next/link'
import { ArrowLeft, ArrowRight, Download, LogIn, ScrollText, Timer, TriangleAlert, Users } from 'lucide-react'
import { CabeceraDePagina } from '@/components/admin/CabeceraDePagina'
import { BarrasVerticales, Dona, NoSePudoLeer, type Punto } from '@/components/admin/Graficos'
import { PlegarTodo } from '@/components/admin/PlegarTodo'
import { Cifra } from '@/components/admin/tablero/Cifra'
import { TarjetaDeGrafico } from '@/components/admin/tablero/TarjetaDeGrafico'
import { SeccionPlegable } from '@/components/ui/SeccionPlegable'
import { Vacio } from '@/components/ui/Vacio'
import { exigirPanel } from '@/app/(frontend)/admin-panel/acceso'
import { ETIQUETAS_DEL_FIN, nombreDelPais } from '@/lib/entradas'
import { entradasPorDia, ultimasEntradas } from '@/lib/entradasServidor'
import { cifra } from '@/lib/graficos'
import { iniciales } from '@/lib/iniciales'
import { leerTodas } from '@/lib/leerTodas'
import { etiquetaDeRolEnRegistro } from '@/lib/permisos'
import {
  ACCIONES_DEL_REGISTRO,
  CUENTA_ELIMINADA,
  accionDelRegistroEnPalabras,
  duracionCorta,
  quienEnElRegistro,
  rutaDeLaCuenta,
} from '@/lib/registro'
import {
  TIPOS_DE_ACCION,
  leerRegistro,
  leerResumenDeCuentas,
  resumirActos,
  tiempoPorCasilla,
  type FiltrosDelRegistro,
  type ResumenDelRegistro,
  type TipoDeAccion,
} from '@/lib/registroPanel'
import { ruta } from '@/lib/rutas'
import { leerFecha, ultimosDias } from '@/lib/series'
import { DIAS_DE_LA_SEMANA, diaDeLaSemana } from '@/lib/tableroDeActividad'
import { clientePayload } from '../datos'
import { MODULOS } from '../modulos'
import { FIN_EN_LA_TABLA, INSIGNIA_DEL_ROL, fechaHora, modulosEnPalabras, sitioEnPalabras } from './rotulos'
import '../seguimiento.css'
import './registro.css'
import { tituloDePestana } from '@/lib/tituloDePestana'

export const dynamic = 'force-dynamic'

export const metadata = tituloDePestana('Auditoría de cuentas', 'panel')

/**
 * Auditoría de cuentas: qué hace cada cuenta, cuándo entra y desde dónde
 * (D-145, D-492).
 *
 * Lo pidió el dueño: «el registro de todos los usuarios, qué hacen y cuándo,
 * con todos los permisos y roles, y calcular un tiempo de actividad». La
 * carpeta sigue llamándose `registro` para no romper los enlaces guardados;
 * el menú y el título dicen «Auditoría de cuentas» desde D-492, porque
 * «Auditoría» era la revisión del contenido y quien buscaba auditar a las
 * cuentas entraba allí.
 *
 * De lo que se mira primero a lo que se busca: los números del día, las
 * entradas por día y en qué se va el tiempo, las cuentas con sus permisos y su
 * tiempo, las entradas a la plataforma de todas las cuentas y el registro acto
 * por acto. Los filtros de cuenta y fechas valen para las dos últimas: con
 * `?usuario=` delante, que es adonde llevan los nombres de Uso y de Usuarios,
 * esta pantalla es la ficha de lo que hizo una cuenta. Todo sale de lo que ya
 * se guardaba y declara el aviso; D-492 no anota nada nuevo.
 *
 * Salieron en D-492 «Qué puede hacer cada rol», que repetía el lateral de
 * Usuarios —donde se dan los permisos—, y «Minutos activos por día», que es uso
 * y pasó a Uso. En su sitio, «Entradas por día».
 *
 * Solo el administrador: dice qué hace cada persona.
 */

/** Lo que dibujan las líneas de las cifras y las barras de entradas: dos semanas, como en Penpot. */
const DIAS_DIBUJADOS = 14

/** El color de cada tipo de «Qué se hace», de la paleta: el del módulo cuando lo hay. */
const COLOR_DEL_TIPO: Record<TipoDeAccion, string> = {
  leer: 'var(--marca)',
  simulador: 'var(--mod-4)',
  comentar: 'var(--cian)',
  editar: 'var(--verde)',
  sesion: 'var(--linea-fuerte)',
  administrar: 'var(--mod-3)',
}

const primero = (valor: string | string[] | undefined): string | undefined => {
  const v = Array.isArray(valor) ? valor[0] : valor
  return typeof v === 'string' && v.trim() !== '' ? v.trim().slice(0, 100) : undefined
}


export default async function PaginaDelRegistro({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  await exigirPanel('admin')
  const p = await searchParams
  const filtros: FiltrosDelRegistro = {
    usuario: primero(p.usuario),
    accion: primero(p.accion),
    coleccion: primero(p.coleccion),
    desde: primero(p.desde),
    hasta: primero(p.hasta),
  }
  const hayFiltro = Object.values(filtros).some(Boolean)
  const pagina = Math.max(1, Number(primero(p.pagina)) || 1)

  const dias = ultimosDias(DIAS_DIBUJADOS)
  let resumen: ResumenDelRegistro | null = null
  let registro: Awaited<ReturnType<typeof leerRegistro>> | null = null
  // Los actos de las dos semanas, aparte y con su propio `null`: sin ellos faltan la línea de «Acciones hoy» y «Qué se
  // hace», pero las cuentas y el registro se leyeron bien y no hay por qué tirar la pantalla entera.
  let actos: Record<string, unknown>[] | null = null
  // Las entradas, también aparte y con su `null`, por lo mismo: una tabla `entradas` que no responde deja sin su
  // sección y sin «Entradas por día», no sin el registro.
  let entradas: Awaited<ReturnType<typeof ultimasEntradas>> | null = null
  let entradasDeCadaDia: number[] | null = null
  try {
    const payload = await clientePayload()
    ;[resumen, registro, actos, entradas, entradasDeCadaDia] = await Promise.all([
      leerResumenDeCuentas(payload),
      leerRegistro(payload, filtros, pagina),
      leerTodas(payload, {
        coleccion: 'registro-de-acciones',
        where: { fecha: { greater_than_equal: (leerFecha(dias[0].clave) ?? new Date(0)).toISOString() } },
        select: { fecha: true, accion: true, coleccion: true, origen: true },
      }).then(
        (r) => r.docs,
        (error: unknown) => {
          console.error('[panel] no se pudieron leer los actos de las dos últimas semanas:', error)
          return null
        },
      ),
      ultimasEntradas(payload, filtros).catch((error: unknown) => {
        console.error('[panel] no se pudieron leer las entradas a la plataforma:', error)
        return null
      }),
      entradasPorDia(payload, dias).catch((error: unknown) => {
        console.error('[panel] no se pudieron contar las entradas de las dos últimas semanas:', error)
        return null
      }),
    ])
  } catch (error) {
    console.error('[panel] no se pudo leer el registro de acciones:', error)
  }

  if (!resumen || !registro) {
    return (
      <div>
        <CabeceraDePagina titulo="Auditoría de cuentas" />
        <div className="admin-aviso admin-aviso-error">
          <strong>La base no respondió al registro.</strong>
          Lo corriente es un despliegue sin su migración (las tablas «registro_de_acciones» y
          «tiempo_activo»); el detalle queda en el registro del servidor.
        </div>
      </div>
    )
  }

  const consulta = (extra: Record<string, string | number>) => {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...filtros, ...extra })) if (v !== undefined && v !== '') q.set(k, String(v))
    const s = q.toString()
    return `/admin-panel/registro${s ? `?${s}` : ''}`
  }

  // --- el tablero -----------------------------------------------------------
  const tiempo = tiempoPorCasilla(resumen.tiempoPorDia, dias, new Set(resumen.cuentas.map((c) => c.id)))
  const deLosActos = actos ? resumirActos(actos, dias) : null
  const barrasDeEntradas: Punto[] | null = entradasDeCadaDia
    ? dias.map((d, i) => {
        const dia = diaDeLaSemana(d.clave)
        return {
          etiqueta: String(leerFecha(d.clave)?.getDate() ?? ''),
          detalle: `${dia === null ? '' : `${DIAS_DE_LA_SEMANA[dia]} `}${d.detalle}`,
          valor: entradasDeCadaDia[i],
        }
      })
    : null
  // Dónde cae el primer sábado de las barras, de 1 a 7: con eso `seguimiento.css` aclara los fines de semana (ver
  // allí por qué así y no con una opción del gráfico).
  const primerSabado = dias.findIndex((d) => diaDeLaSemana(d.clave) === 5) + 1
  const nombreDe = new Map(resumen.cuentas.map((c) => [c.id, c]))
  const entradasConAlerta = entradas?.entradas.filter((e) => e.cerroOtroEquipo).length ?? 0

  return (
    <div>
      <CabeceraDePagina
        titulo="Auditoría de cuentas"
        subtitulo="Qué hace cada cuenta, cuándo entra, desde dónde y con qué permisos. El tiempo de actividad cuenta solo mientras la plataforma está a la vista y alguien la toca: sin tocar nada durante 90 s, deja de contar."
        acciones={
          <a className="admin-btn admin-btn-primary" href={ruta('/api/registro/planilla')} download>
            <Download aria-hidden size={16} />
            Descargar planilla (Excel)
          </a>
        }
      />

      {/* Sin flecha de cambio: «hoy» va por la mitad mientras se mira, y compararlo con el día entero de ayer diría
          siempre que baja. La línea enseña los días cerrados y el de hoy al final, que se lee como lo que es. */}
      <div className="tablero-cifras tablero-cifras-3">
        <Cifra
          titulo="Cuentas activas hoy"
          icono={Users}
          tono="info"
          valor={cifra(resumen.cuentasActivasHoy)}
          serie={tiempo.cuentas}
          descripcionDeLaSerie="Cuentas con tiempo activo cada día de las últimas dos semanas."
          nota="con la plataforma en uso"
        />
        <Cifra
          titulo="Tiempo activo hoy"
          icono={Timer}
          tono="info"
          valor={duracionCorta(resumen.segundosHoy)}
          serie={tiempo.minutos}
          descripcionDeLaSerie="Minutos activos sumados entre todas las cuentas, cada día de las últimas dos semanas."
          nota="sumado entre todas las cuentas"
        />
        <Cifra
          titulo="Acciones hoy"
          icono={ScrollText}
          tono="info"
          valor={cifra(resumen.accionesHoy)}
          serie={deLosActos?.porDia}
          descripcionDeLaSerie="Actos anotados en el registro cada día de las últimas dos semanas."
          nota="inicios de sesión, cambios, lecturas…"
        />
      </div>

      <div className="tablero-fila">
        {/* Las entradas y no los minutos, que se mudaron a Uso (D-492): aquí se viene a ver quién entra, y un día con
            muchas más entradas que minutos es una cuenta que se turna entre equipos o alguien probando contraseñas
            que sí acertó. */}
        <TarjetaDeGrafico
          titulo="Entradas por día"
          bajada="Inicios de sesión de todas las cuentas · últimas 2 semanas · más claros, el sábado y el domingo"
          ilegible={barrasDeEntradas === null}
        >
          {barrasDeEntradas === null ? (
            <NoSePudoLeer que="las entradas" />
          ) : (
            <div className={`barras-de-dos-semanas sabado-${primerSabado}`}>
              <BarrasVerticales
                titulo="Inicios de sesión por día, de todas las cuentas, en las últimas dos semanas"
                datos={barrasDeEntradas}
                // Más alto que el de serie: la dona de al lado, con su leyenda debajo, mide casi el doble, y la
                // fila quedaba con un hueco bajo las barras.
                altura={250}
              />
            </div>
          )}
        </TarjetaDeGrafico>

        <TarjetaDeGrafico
          titulo="Qué se hace"
          bajada="Lo que hicieron las cuentas en los últimos 7 días"
          ilegible={deLosActos === null}
        >
          {deLosActos === null ? (
            <NoSePudoLeer que="el registro de la semana" />
          ) : (
            <Dona
              titulo="Acciones de las cuentas en los últimos 7 días, por tipo"
              rotuloDelTotal="acciones"
              partes={TIPOS_DE_ACCION.map((t) => ({
                etiqueta: t.etiqueta,
                valor: deLosActos.porTipo[t.clave],
                color: COLOR_DEL_TIPO[t.clave],
              }))}
            />
          )}
        </TarjetaDeGrafico>
      </div>

      <PlegarTodo />

      <SeccionPlegable
        clave="registro.cuentas"
        titulo="Cuentas, permisos y tiempo de actividad"
        resumen={`${resumen.cuentas.length} cuentas`}
      >
      <div className="admin-table-container">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Cuenta</th>
              <th>Rol</th>
              <th>Ve</th>
              <th>Edita</th>
              <th>Último acceso</th>
              <th>Hoy</th>
              <th>7 días</th>
              <th>30 días</th>
              <th>Días activos</th>
              <th>Sesiones</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {resumen.cuentas.map((c) => (
              <tr key={c.id}>
                <td>
                  <div className="registro-cuenta">
                    <span className="registro-cuenta-circulo" aria-hidden>
                      {iniciales(c.nombre)}
                    </span>
                    <div>
                      {/* El nombre filtra la página por la cuenta: sus entradas y sus actos, juntos. */}
                      <strong>
                        <Link href={rutaDeLaCuenta(c.id)}>{c.nombre}</Link>
                      </strong>
                      <br />
                      <span className="admin-card-note">{c.correo}</span>
                      {!c.activo ? (
                        <>
                          <br />
                          <span className="admin-card-note">{c.pendiente ? 'solicitud pendiente' : 'desactivada'}</span>
                        </>
                      ) : null}
                    </div>
                  </div>
                </td>
                <td>
                  <span className={INSIGNIA_DEL_ROL[c.rol] ?? 'insignia insignia-neutra'}>
                    {etiquetaDeRolEnRegistro(c.rol)}
                  </span>
                </td>
                <td>{c.rol === 'admin' ? 'todos' : modulosEnPalabras(c.modulosVisibles)}</td>
                <td>
                  {c.rol === 'lector' ? '—' : c.rol === 'admin' ? 'todos' : modulosEnPalabras(c.modulosEditables)}
                </td>
                <td>{fechaHora(c.ultimoAcceso)}</td>
                <td>{duracionCorta(c.segundosHoy)}</td>
                <td>{duracionCorta(c.segundos7d)}</td>
                <td>{duracionCorta(c.segundos30d)}</td>
                <td>{c.diasActivos30d}</td>
                <td>{c.sesiones30d}</td>
                <td>{c.acciones30d}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="admin-card-note">
        Sesiones y acciones son de los últimos 30 días. «Ve» y «Edita» vacíos significan todos los módulos.
      </p>
      </SeccionPlegable>

      {/* Los filtros, fuera de las secciones y encima de las dos que filtran: antes vivían dentro del registro, y
          desde que las entradas también los siguen (D-492) dentro de una sola parecían ser solo de ella.
          La clave, por los nombres que ahora llevan aquí mismo con `?usuario=`: son `<Link>` y no recargan, React
          conserva el formulario montado y un `defaultValue` no se vuelve a aplicar, así que la tabla salía filtrada
          a una cuenta con el selector diciendo «Todas». Con la clave de los filtros, el formulario nace de nuevo. */}
      <form
        key={JSON.stringify(filtros)}
        className="admin-filters"
        method="get"
        aria-label="Filtrar las entradas y el registro"
      >
        <div className="admin-filter-group">
          <label className="admin-filter-label" htmlFor="registro-usuario">Cuenta</label>
          <select id="registro-usuario" name="usuario" className="admin-select" defaultValue={filtros.usuario ?? ''}>
            <option value="">Todas</option>
            {resumen.cuentas.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
        </div>
        <div className="admin-filter-group">
          <label className="admin-filter-label" htmlFor="registro-accion">Acción</label>
          <select id="registro-accion" name="accion" className="admin-select" defaultValue={filtros.accion ?? ''}>
            <option value="">Todas</option>
            {ACCIONES_DEL_REGISTRO.map((a) => (
              <option key={a.value} value={a.value}>{a.label}</option>
            ))}
          </select>
        </div>
        <div className="admin-filter-group">
          <label className="admin-filter-label" htmlFor="registro-coleccion">Módulo</label>
          <select id="registro-coleccion" name="coleccion" className="admin-select" defaultValue={filtros.coleccion ?? ''}>
            <option value="">Todos</option>
            {MODULOS.map((m) => (
              <option key={m.slug} value={m.slug}>{m.nombre}</option>
            ))}
            <option value="usuarios">Cuentas</option>
            <option value="medios">Medios</option>
            <option value="ingesta">Ingesta</option>
          </select>
        </div>
        <div className="admin-filter-group">
          <label className="admin-filter-label" htmlFor="registro-desde">Desde</label>
          <input id="registro-desde" name="desde" type="date" className="admin-select" defaultValue={filtros.desde ?? ''} />
        </div>
        <div className="admin-filter-group">
          <label className="admin-filter-label" htmlFor="registro-hasta">Hasta</label>
          <input id="registro-hasta" name="hasta" type="date" className="admin-select" defaultValue={filtros.hasta ?? ''} />
        </div>
        <button type="submit" className="admin-btn admin-btn-secondary admin-btn-sm">Aplicar</button>
        {hayFiltro ? (
          <Link href="/admin-panel/registro" className="admin-btn admin-btn-secondary admin-btn-sm">
            Quitar filtros
          </Link>
        ) : null}
      </form>
      <p className="admin-card-note">
        La cuenta y las fechas filtran las entradas y el registro; la acción y el módulo, solo el registro.
      </p>

      <SeccionPlegable
        clave="registro.entradas"
        titulo="Entradas a la plataforma"
        resumen={
          entradas === null
            ? undefined
            : `${entradas.total} entrada${entradas.total === 1 ? '' : 's'}${
                entradasConAlerta > 0 ? ` · ${entradasConAlerta} cerraron otro equipo` : ''
              }`
        }
      >
        {entradas === null ? (
          <div className="admin-aviso admin-aviso-atencion" role="status">
            <strong>No se pudieron leer las entradas.</strong> Esto no significa que nadie haya entrado: la consulta
            falló. Lo corriente es que falte la tabla «entradas» —un despliegue sin su migración—; el detalle queda en el
            registro del servidor.
          </div>
        ) : entradas.entradas.length === 0 ? (
          <Vacio icono={LogIn} titulo={hayFiltro ? 'Ninguna entrada coincide con el filtro.' : 'Todavía no hay entradas.'}>
            {hayFiltro
              ? 'Las entradas se guardan tres meses: una más antigua ya no está.'
              : 'Cada inicio de sesión queda aquí, con su equipo, su país y su dirección.'}
          </Vacio>
        ) : (
          <>
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Cuándo</th>
                    <th>Cuenta</th>
                    <th>Equipo</th>
                    <th>País</th>
                    <th>Dirección IP</th>
                    <th>Cómo terminó</th>
                  </tr>
                </thead>
                <tbody>
                  {entradas.entradas.map((e) => {
                    const cuenta = e.usuarioId ? nombreDe.get(e.usuarioId) : undefined
                    return (
                      <tr key={e.id}>
                        <td>{fechaHora(e.fecha)}</td>
                        <td>
                          {cuenta ? (
                            <Link href={rutaDeLaCuenta(cuenta.id)}>{cuenta.nombre}</Link>
                          ) : (
                            CUENTA_ELIMINADA
                          )}
                          {cuenta ? (
                            <>
                              <br />
                              <span className="admin-card-note">{cuenta.correo}</span>
                            </>
                          ) : null}
                        </td>
                        <td>
                          {e.equipo ?? '—'}
                          {/* Lo mismo que cuentan las alertas (`motivosDeAlerta`): esta entrada echó a otro equipo, no a
                              una sesión vieja del mismo. */}
                          {e.cerroOtroEquipo ? (
                            <>
                              <br />
                              <span className="insignia insignia-atencion">
                                <TriangleAlert aria-hidden size={12} />
                                Cerró la sesión de otro equipo
                              </span>
                            </>
                          ) : null}
                        </td>
                        <td>{e.pais ? nombreDelPais(e.pais) : '—'}</td>
                        <td>{e.ip ?? '—'}</td>
                        <td title={ETIQUETAS_DEL_FIN[e.fin]}>{FIN_EN_LA_TABLA[e.fin]}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="admin-card-note">
              {entradas.total > entradas.entradas.length
                ? `Las ${entradas.entradas.length} más recientes de ${entradas.total}; con la cuenta o las fechas se ven las demás. `
                : ''}
              Las entradas se guardan tres meses. Las alertas que dispararon quedan en el registro, doce.
            </p>
          </>
        )}
      </SeccionPlegable>

      <SeccionPlegable
        clave="registro.actos"
        titulo="Registro, acto por acto"
        resumen={`${registro.total} acto${registro.total === 1 ? '' : 's'}`}
      >
      {registro.filas.length === 0 ? (
        <Vacio
          icono={ScrollText}
          titulo={hayFiltro ? 'Nada coincide con el filtro.' : 'Todavía no hay nada registrado.'}
          accion={
            hayFiltro ? (
              <Link href="/admin-panel/registro" className="admin-btn admin-btn-secondary">
                Quitar filtros
              </Link>
            ) : undefined
          }
        >
          {hayFiltro
            ? 'Quite algún filtro para ver más.'
            : 'Desde el despliegue de esta versión, cada inicio de sesión y cada cambio queda aquí.'}
        </Vacio>
      ) : (
        // Se desplaza hacia un lado y no lleva nada que pulsar: sin foco propio, con el teclado no se llegaba a sus últimas columnas.
        <div className="admin-table-container" tabIndex={0} role="region" aria-label="Registro, acto por acto">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Cuándo</th>
                <th>Cuenta</th>
                <th>Rol (entonces)</th>
                <th>Acción</th>
                <th>Dónde</th>
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {registro.filas.map((f) => (
                <tr key={f.id}>
                  <td>{fechaHora(f.fecha)}</td>
                  <td>
                    {quienEnElRegistro({ usuarioNombre: f.nombre, origen: f.origen })}
                    {f.correo ? (
                      <>
                        <br />
                        <span className="admin-card-note">{f.correo}</span>
                      </>
                    ) : null}
                    {/* Lo que hizo el soporte dentro de una institución (D-404). */}
                    {f.soporteEn ? (
                      <>
                        <br />
                        <span className="admin-card-note">Como soporte en {f.soporteEn}</span>
                      </>
                    ) : null}
                  </td>
                  <td>{f.rol ? etiquetaDeRolEnRegistro(f.rol) : '—'}</td>
                  <td>{accionDelRegistroEnPalabras(f.accion)}</td>
                  <td>
                    {sitioEnPalabras(f.coleccion)}
                    {f.titulo ? (
                      <>
                        <br />
                        <span className="admin-card-note">{f.titulo}</span>
                      </>
                    ) : null}
                  </td>
                  <td>{f.detalle || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="admin-pie">
        <span className="admin-card-note">
          {registro.total} acto{registro.total === 1 ? '' : 's'} · página {Math.min(pagina, Math.max(1, registro.paginas))} de {Math.max(1, registro.paginas)}
        </span>
        {pagina > 1 ? (
          <Link className="admin-btn admin-btn-secondary admin-btn-sm" href={consulta({ pagina: pagina - 1 })}>
            <ArrowLeft aria-hidden size={14} />
            Más recientes
          </Link>
        ) : null}
        {pagina < registro.paginas ? (
          <Link className="admin-btn admin-btn-secondary admin-btn-sm" href={consulta({ pagina: pagina + 1 })}>
            Más antiguos
            <ArrowRight aria-hidden size={14} />
          </Link>
        ) : null}
      </div>
      </SeccionPlegable>
    </div>
  )
}
