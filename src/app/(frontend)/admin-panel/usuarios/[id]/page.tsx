import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  BookOpen,
  CheckCircle2,
  CircleSlash,
  Download,
  Hourglass,
  LogIn,
  MousePointerClick,
  ScrollText,
  ShieldAlert,
  Timer,
  TriangleAlert,
} from 'lucide-react'
import { CabeceraDePagina } from '@/components/admin/CabeceraDePagina'
import { BarrasVerticales, MapaDeCalor, NoSePudoLeer, type Punto } from '@/components/admin/Graficos'
import { PlegarTodo } from '@/components/admin/PlegarTodo'
import { Cifra } from '@/components/admin/tablero/Cifra'
import { TarjetaDeGrafico } from '@/components/admin/tablero/TarjetaDeGrafico'
import { SeccionPlegable } from '@/components/ui/SeccionPlegable'
import { Vacio } from '@/components/ui/Vacio'
import { exigirPanel } from '@/app/(frontend)/admin-panel/acceso'
import {
  DIAS_DE_LA_CUENTA,
  DIAS_DIBUJADOS,
  actoDeLaCuenta,
  contarActosDeLaCuenta,
  diaPorDia,
  duracionDeLaEntrada,
  leerLaCuenta,
  tiempoDeLaCuenta,
  type SucesoDeLaCuenta,
} from '@/lib/actividadDeLaCuenta'
import { ETIQUETAS_DEL_FIN, nombreDelPais } from '@/lib/entradas'
import { etiquetaDeProfesion } from '@/lib/firmas'
import { cifra, variacion } from '@/lib/graficos'
import { etiquetaDeRolEnRegistro } from '@/lib/permisos'
import { accionDelRegistroEnPalabras, duracionCorta, rutaDeLaCuentaEnElRegistro } from '@/lib/registro'
import { haceDias } from '@/lib/registroPanel'
import { ruta } from '@/lib/rutas'
import { leerFecha, ultimosDias } from '@/lib/series'
import { etiquetaDeEtapa } from '@/lib/solicitudDeCuenta'
import { DIAS_DE_LA_SEMANA, diaDeLaSemana, franjaConMasUso, franjaEnPalabras } from '@/lib/tableroDeActividad'
import { claseDeInsignia } from '@/lib/tonosDeEstado'
import { clientePayload } from '../../datos'
import { InsigniaDeModulo } from '../../InsigniaDeModulo'
import { FIN_EN_LA_TABLA, INSIGNIA_DEL_ROL, fechaHora, modulosEnPalabras, sitioEnPalabras } from '../../registro/rotulos'
import { claveDeFicha, leerTitulosDeFichas, rotuloDeFicha } from '../../titulosDeFichas'
import '../../seguimiento.css'
import '../../uso/uso.css'
import './cuenta.css'
import { tituloDePestana } from '@/lib/tituloDePestana'

export const dynamic = 'force-dynamic'

export const metadata = tituloDePestana('Cuenta', 'panel')

/**
 * La página de una cuenta: quién es, qué permisos tiene y qué hizo en el último
 * mes, en una sola pantalla (D-493, la F2 de la revisión del panel).
 *
 * Lo pidió el dueño al revisar el panel: «qué hace cada usuario para poder
 * auditar». Lo de una persona estaba repartido entre su fila de Usuarios, el
 * modal de sus entradas, su fila y su filtro en Auditoría de cuentas, y su fila
 * en Uso; para la cuenta 4, el 21 de diciembre, hubo que abrirlos todos y cruzar
 * las horas a mano. El modal se retiró: sus entradas están aquí, junto a lo
 * demás.
 *
 * No anota nada nuevo ni pide cambiar el aviso de privacidad, que era la
 * condición del dueño (D-492): lee las mismas tablas que esas pantallas, con
 * sus mismas reglas de recuento (`actividadDeLaCuenta.ts`), para que la misma
 * cuenta dé el mismo número aquí y en su fila.
 *
 * Solo el administrador, como Auditoría de cuentas: dice qué hace una persona.
 * El de una institución ve solo las cuentas de su lugar; la de otro da 404
 * (`leerLaCuenta`).
 */

const HORAS = Array.from({ length: 24 }, (_, hora) => `${hora} h`)

/** Las insignias del estado, las mismas palabras e iconos que la tabla de Usuarios. */
function EstadoDeLaCuenta({ activo, pendiente }: { activo: boolean; pendiente: boolean }) {
  if (pendiente)
    return (
      <span className={claseDeInsignia('atencion')}>
        <Hourglass aria-hidden size={12} />
        Solicitud
      </span>
    )
  if (activo)
    return (
      <span className={claseDeInsignia('ok')}>
        <CheckCircle2 aria-hidden size={12} />
        Con acceso
      </span>
    )
  return (
    <span className={claseDeInsignia('neutra')}>
      <CircleSlash aria-hidden size={12} />
      Sin activar
    </span>
  )
}

/** La hora de cada suceso, en 24 horas: con «p. m.» la columna se partía en dos líneas y no se leía de un vistazo. */
const soloHora = (valor: string) =>
  new Date(valor).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })

/** «lunes 22 de diciembre»: el titular de cada día de la línea. */
const diaEnPalabras = (clave: string) =>
  leerFecha(clave)?.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }) ?? clave

/** Una entrada de «Día por día»: desde dónde, con qué equipo y cómo terminó. */
function SucesoDeEntrada({ suceso }: { suceso: Extract<SucesoDeLaCuenta, { tipo: 'entrada' }> }) {
  const e = suceso.entrada
  const duro = duracionDeLaEntrada(e)
  return (
    <>
      <span className="cuenta-suceso-que">
        <LogIn aria-hidden size={14} />
        Entró
      </span>
      <span className="cuenta-suceso-detalle">
        {[e.equipo, e.pais ? nombreDelPais(e.pais) : null, e.ip].filter(Boolean).join(' · ') || 'sin datos del equipo'}
        {' · '}
        <span title={ETIQUETAS_DEL_FIN[e.fin]}>{FIN_EN_LA_TABLA[e.fin]}</span>
        {duro === null ? null : ` tras ${duracionCorta(duro)}`}
        {/* Lo mismo que cuentan las alertas (`motivosDeAlerta`): esta entrada echó a otro equipo. */}
        {e.cerroOtroEquipo ? (
          <span className="insignia insignia-atencion">
            <TriangleAlert aria-hidden size={12} />
            Cerró la sesión de otro equipo
          </span>
        ) : null}
      </span>
    </>
  )
}

/** Un acto del registro de «Día por día»: qué hizo y dónde. */
function SucesoDeActo({ suceso }: { suceso: Extract<SucesoDeLaCuenta, { tipo: 'acto' }> }) {
  const a = suceso.acto
  const alerta = a.accion === 'entrada-sospechosa'
  const sitio = a.coleccion ? sitioEnPalabras(a.coleccion) : null
  return (
    <>
      <span className={`cuenta-suceso-que${alerta ? ' cuenta-suceso-alerta' : ''}`}>
        {alerta ? <ShieldAlert aria-hidden size={14} /> : null}
        {accionDelRegistroEnPalabras(a.accion)}
      </span>
      <span className="cuenta-suceso-detalle">
        {[sitio, a.titulo, a.detalle].filter(Boolean).join(' · ') || null}
        {/* Lo que hizo el soporte dentro de una institución (D-404). */}
        {a.soporteEn ? <span className="admin-card-note"> · como soporte en {a.soporteEn}</span> : null}
      </span>
    </>
  )
}

export default async function PaginaDeLaCuenta({ params }: { params: Promise<{ id: string }> }) {
  await exigirPanel('admin')
  const { id } = await params
  const payload = await clientePayload()
  const ahora = new Date()
  const cuenta = await leerLaCuenta(payload, id, ahora)
  if (!cuenta) notFound()
  const { datos } = cuenta

  const tiempo = cuenta.tiempos ? tiempoDeLaCuenta(cuenta.tiempos, ahora) : null
  const actos = cuenta.registro ? contarActosDeLaCuenta(cuenta.registro, ahora) : null
  const franja = tiempo ? franjaConMasUso(tiempo.mapa) : null

  const diasDibujados = ultimosDias(DIAS_DIBUJADOS, ahora)
  const barrasDeMinutos: Punto[] | null = tiempo
    ? diasDibujados.map((d, i) => {
        const dia = diaDeLaSemana(d.clave)
        return {
          etiqueta: String(leerFecha(d.clave)?.getDate() ?? ''),
          detalle: `${dia === null ? '' : `${DIAS_DE_LA_SEMANA[dia]} `}${d.detalle}`,
          valor: tiempo.minutosPorDia[i],
        }
      })
    : null
  // Dónde cae el primer sábado de las barras, de 1 a 7, para que `seguimiento.css` aclare los fines de semana.
  const primerSabado = diasDibujados.findIndex((d) => diaDeLaSemana(d.clave) === 5) + 1

  // «Día por día», de los treinta días: el registro se leyó de sesenta para la flecha de las aperturas, y aquí sobra.
  const desde30 = new Date(`${haceDias(DIAS_DE_LA_CUENTA - 1, ahora)}T00:00:00`).getTime()
  const linea = cuenta.registro
    ? diaPorDia(
        cuenta.entradas?.entradas ?? null,
        cuenta.registro.map(actoDeLaCuenta),
        { desde: desde30 },
      )
    : null

  // Los títulos de las fichas que abrió: `actividad` guarda solo colección y número (`titulosDeFichas.ts`).
  const abiertas = cuenta.abiertas
  const estados = abiertas
    ? await leerTitulosDeFichas(
        payload,
        abiertas.fichas.map((f) => ({ coleccion: f.coleccion, documentoId: f.documentoId })),
      )
    : null

  const esDelEquipo = datos.rol === 'admin' || datos.rol === 'editor'
  const alDia = datos.avisoAlDia

  return (
    <div>
      <CabeceraDePagina
        titulo={datos.nombre}
        subtitulo={
          <span className="cuenta-subtitulo">
            {datos.correo}
            <span className={INSIGNIA_DEL_ROL[datos.rol] ?? 'insignia insignia-neutra'}>
              {etiquetaDeRolEnRegistro(datos.rol)}
            </span>
            <EstadoDeLaCuenta activo={datos.activo} pendiente={datos.pendiente} />
          </span>
        }
        migas={[{ etiqueta: 'Usuarios y permisos', href: '/admin-panel/usuarios' }, { etiqueta: datos.nombre }]}
        acciones={
          <>
            {/* Lo que no cabe en treinta días está allí: el registro guarda doce meses y las entradas, tres. */}
            <Link className="admin-btn admin-btn-secondary" href={rutaDeLaCuentaEnElRegistro(datos.id)}>
              <ScrollText aria-hidden size={16} />
              Todo su registro
            </Link>
            {/* Para responder a quien pide sus datos (D-293). Un enlace escrito a mano: con `ruta()`. */}
            <a
              className="admin-btn admin-btn-secondary"
              href={ruta(`/api/cuentas/${encodeURIComponent(datos.id)}/datos`)}
              download
            >
              <Download aria-hidden size={16} />
              Descargar sus datos
            </a>
          </>
        }
      />

      <div className="tablero-cifras">
        <Cifra
          titulo="Tiempo activo · 30 días"
          icono={Timer}
          tono="info"
          ilegible={tiempo === null}
          valor={tiempo === null ? '—' : duracionCorta(tiempo.segundos30d)}
          serie={tiempo?.minutosPorDia}
          descripcionDeLaSerie="Minutos activos cada día de las últimas dos semanas."
          nota={
            tiempo === null
              ? 'no se pudo leer el tiempo activo'
              : `con la plataforma a la vista, en ${tiempo.diasActivos30d} día${tiempo.diasActivos30d === 1 ? '' : 's'}`
          }
        />
        {/* Las sesiones del registro y no las entradas, aunque cada inicio de sesión deja las dos: es el número de la
            fila de esta cuenta en Auditoría de cuentas, y cuenta también la entrada como soporte, que no deja entrada. */}
        <Cifra
          titulo="Sesiones · 30 días"
          icono={LogIn}
          tono="info"
          ilegible={actos === null}
          valor={actos === null ? '—' : cifra(actos.sesiones30d)}
          nota={actos === null ? 'no se pudo leer el registro' : 'veces que entró; con su equipo y su IP, en «Día por día»'}
        />
        <Cifra
          titulo="Aperturas · 30 días"
          icono={BookOpen}
          tono="info"
          ilegible={actos === null}
          valor={actos === null ? '—' : cifra(actos.aperturas)}
          cambio={(() => {
            const v = actos ? variacion(actos.aperturas, actos.aperturasAntes) : null
            return v === null ? null : { valor: v, respecto: 'que los 30 días anteriores' }
          })()}
          serie={actos?.aperturasPorDia}
          descripcionDeLaSerie="Veces que abrió una ficha cada día de las últimas dos semanas."
          nota={actos === null ? 'no se pudo leer el registro' : 'veces que abrió una ficha'}
        />
        <Cifra
          titulo="Acciones · 30 días"
          icono={MousePointerClick}
          tono="info"
          ilegible={actos === null}
          valor={actos === null ? '—' : cifra(actos.acciones30d)}
          nota={actos === null ? 'no se pudo leer el registro' : 'todo lo que dejó en el registro, salvo entrar y salir'}
        />
      </div>

      {/* Lo que no se ve en las cifras y es lo primero que se pregunta al auditar: si alguna entrada disparó la alerta
          de cuenta compartida. De los doce meses del registro, no de treinta días: una alerta de hace dos meses sigue
          siendo la razón de mirar la cuenta. */}
      {cuenta.alertas && cuenta.alertas.total > 0 ? (
        <div className="admin-aviso admin-aviso-atencion" role="status">
          <strong>
            {cuenta.alertas.total === 1
              ? 'Una entrada de esta cuenta disparó la alerta de cuenta compartida.'
              : `${cuenta.alertas.total} entradas de esta cuenta dispararon la alerta de cuenta compartida.`}
          </strong>
          Cada una está en «Día por día» si es de los últimos 30 días, y en Auditoría de cuentas hasta doce meses
          {cuenta.alertas.ultima ? `; la más reciente es del ${fechaHora(cuenta.alertas.ultima)}` : ''}.
        </div>
      ) : null}
      {cuenta.alertas === null ? (
        <div className="admin-aviso admin-aviso-atencion" role="status">
          <strong>No se pudieron leer las alertas de entrada de esta cuenta.</strong> Que no haya aviso no quiere decir
          que no las haya. El detalle queda en el registro del servidor.
        </div>
      ) : null}

      <div className="tablero-fila">
        <TarjetaDeGrafico titulo="La cuenta" bajada="Lo que se ve y se cambia en Usuarios y permisos">
          <dl className="cuenta-datos">
            <dt>Rol</dt>
            <dd>{etiquetaDeRolEnRegistro(datos.rol)}</dd>
            <dt>Módulos que ve</dt>
            <dd>{modulosEnPalabras(datos.modulosVisibles)}</dd>
            {datos.rol === 'editor' ? (
              <>
                <dt>Módulos que edita</dt>
                <dd>{modulosEnPalabras(datos.modulosEditables)}</dd>
              </>
            ) : null}
            <dt>Profesión y etapa</dt>
            <dd>
              {[etiquetaDeProfesion(datos.profesion), etiquetaDeEtapa(datos.etapa)].filter(Boolean).join(' · ') || '—'}
            </dd>
            <dt>Procedencia</dt>
            <dd>{datos.procedencia || '—'}</dd>
            <dt>Alta</dt>
            <dd>
              {fechaHora(datos.creada)}
              {datos.origen === 'solicitud' ? ' · la pidió desde el formulario' : ' · creada desde el panel'}
            </dd>
            <dt>Último acceso</dt>
            <dd>{fechaHora(datos.ultimoAcceso)}</dd>
            {/* Se enseña, no se toca: la condición de D-492 y D-493 es no mover el aviso. Dice qué versión aceptó
                para que se sepa si la cuenta lo verá otra vez al entrar. */}
            <dt>Aviso de privacidad</dt>
            <dd>
              {datos.avisoAceptadoEn ? (
                <>
                  aceptado el {fechaHora(datos.avisoAceptadoEn)}
                  {' · '}
                  {alDia ? (
                    'versión vigente'
                  ) : (
                    <span className={claseDeInsignia('atencion')}>versión {datos.versionDelAviso ?? 'sin anotar'}: lo acepta otra vez al entrar</span>
                  )}
                </>
              ) : (
                'todavía no lo acepta: lo hará al entrar'
              )}
            </dd>
            {datos.notas ? (
              <>
                <dt>Notas</dt>
                <dd className="cuenta-notas">{datos.notas}</dd>
              </>
            ) : null}
          </dl>
          {esDelEquipo ? (
            <p className="admin-card-note">
              Lo que revisó está en{' '}
              <Link href={`/admin-panel/revision-del-contenido?revisor=${encodeURIComponent(datos.id)}`}>
                Revisión del contenido
              </Link>
              .
            </p>
          ) : null}
        </TarjetaDeGrafico>

        <TarjetaDeGrafico
          titulo="Cuándo usa la plataforma"
          className="actividad-calor"
          bajada="Minutos con la plataforma a la vista, según día y hora · últimas 4 semanas"
          ilegible={tiempo === null}
        >
          {tiempo === null ? (
            <NoSePudoLeer que="el tiempo activo" />
          ) : (
            <>
              <MapaDeCalor
                titulo="Minutos activos de esta cuenta por día de la semana y hora, en las últimas cuatro semanas"
                filas={[...DIAS_DE_LA_SEMANA]}
                columnas={HORAS}
                valores={tiempo.mapa.map((horas) => horas.map((segundos) => Math.round(segundos / 60)))}
                unidad="min"
                cadaCuantasColumnas={3}
              />
              {franja ? <p className="actividad-nota">Usa la plataforma sobre todo {franjaEnPalabras(franja)}.</p> : null}
            </>
          )}
        </TarjetaDeGrafico>
      </div>

      <div className="tablero-fila-entera">
        <TarjetaDeGrafico
          titulo="Minutos activos por día"
          bajada="Últimas 2 semanas · más claros, el sábado y el domingo"
          ilegible={barrasDeMinutos === null}
        >
          {barrasDeMinutos === null ? (
            <NoSePudoLeer que="el tiempo activo" />
          ) : (
            <div className={`barras-de-dos-semanas sabado-${primerSabado}`}>
              <BarrasVerticales
                titulo="Minutos activos de esta cuenta por día, en las últimas dos semanas"
                datos={barrasDeMinutos}
                altura={220}
              />
            </div>
          )}
        </TarjetaDeGrafico>
      </div>

      <PlegarTodo />

      <SeccionPlegable
        clave="cuenta.dias"
        titulo="Día por día"
        resumen={linea === null ? 'no se pudo leer' : `${cifra(linea.total)} suceso${linea.total === 1 ? '' : 's'} en 30 días`}
      >
        {cuenta.entradas === null && linea !== null ? (
          <div className="admin-aviso admin-aviso-atencion" role="status">
            <strong>No se pudieron leer las entradas.</strong> La línea enseña los inicios de sesión del registro, sin
            equipo ni IP.
          </div>
        ) : null}
        {linea === null ? (
          <NoSePudoLeer que="el registro de esta cuenta" />
        ) : linea.total === 0 ? (
          <Vacio icono={ScrollText} titulo="Nada en los últimos 30 días.">
            Ni entradas ni actos en el registro. Lo anterior, hasta doce meses, está en Auditoría de cuentas.
          </Vacio>
        ) : (
          <>
            <ol className="cuenta-dias">
              {linea.dias.map((d) => (
                <li key={d.dia} className="cuenta-dia">
                  <h3 className="cuenta-dia-titulo">{diaEnPalabras(d.dia)}</h3>
                  <ol className="cuenta-sucesos">
                    {d.sucesos.map((s) => (
                      <li
                        key={s.tipo === 'entrada' ? `e-${s.entrada.id}` : `a-${s.acto.id}`}
                        className={`cuenta-suceso cuenta-suceso-${s.tipo}`}
                      >
                        <time className="cuenta-suceso-hora" dateTime={s.fecha}>
                          {soloHora(s.fecha)}
                        </time>
                        {s.tipo === 'entrada' ? <SucesoDeEntrada suceso={s} /> : <SucesoDeActo suceso={s} />}
                      </li>
                    ))}
                  </ol>
                </li>
              ))}
            </ol>
            <p className="admin-card-note">
              {linea.total > linea.mostrados
                ? `Los ${cifra(linea.mostrados)} más recientes de ${cifra(linea.total)}. `
                : ''}
              {/* La línea lleva como mucho las `ENTRADAS_EN_LA_AUDITORIA` entradas más recientes: más que eso en un mes
                  es raro, pero si pasa se dice, para que un tramo sin entradas no parezca uno sin entrar. */}
              {cuenta.entradas && cuenta.entradas.total > cuenta.entradas.entradas.length
                ? `Lleva las ${cifra(cuenta.entradas.entradas.length)} entradas más recientes de ${cifra(cuenta.entradas.total)}. `
                : ''}
              Las entradas se guardan tres meses y el registro, doce: lo anterior a estos 30 días está en{' '}
              <Link href={rutaDeLaCuentaEnElRegistro(datos.id)}>Auditoría de cuentas</Link>, con las fechas.
            </p>
          </>
        )}
      </SeccionPlegable>

      <SeccionPlegable
        clave="cuenta.fichas"
        titulo="Lo que abrió"
        resumen={
          abiertas === null
            ? 'no se pudo leer'
            : `${cifra(abiertas.total)} ficha${abiertas.total === 1 ? '' : 's'}${
                abiertas.total > abiertas.fichas.length ? `, las ${abiertas.fichas.length} más recientes` : ''
              }`
        }
      >
        {abiertas === null ? (
          <NoSePudoLeer que="las fichas que abrió" />
        ) : abiertas.fichas.length === 0 ? (
          <Vacio icono={BookOpen} titulo="Todavía no ha abierto ninguna ficha." />
        ) : (
          <div className="admin-table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Ficha</th>
                  <th>Módulo</th>
                  <th>Última visita</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {abiertas.fichas.map((f) => {
                  const estado = estados?.get(claveDeFicha(f.coleccion, f.documentoId)) ?? { tipo: 'ilegible' as const }
                  const rotulo = rotuloDeFicha(estado, f.documentoId, 'Ficha eliminada')
                  return (
                    <tr key={f.id}>
                      <td>
                        {estado.tipo === 'eliminada' ? (
                          <span className="admin-table-user-email">{rotulo}</span>
                        ) : (
                          <Link href={`/admin-panel/contenido/${f.coleccion}/${f.documentoId}`}>{rotulo}</Link>
                        )}
                      </td>
                      <td>
                        <InsigniaDeModulo coleccion={f.coleccion} />
                      </td>
                      <td className="u-nowrap">{fechaHora(f.ultimaVisita)}</td>
                      <td>
                        <span className={`insignia ${f.completado ? 'insignia-ok' : 'insignia-neutra'}`}>
                          {f.completado ? 'Leída' : 'En curso'}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </SeccionPlegable>
    </div>
  )
}
