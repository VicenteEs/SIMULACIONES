import Link from 'next/link'
import type { Payload, Where } from 'payload'
import { CalendarDays } from 'lucide-react'
import { BarrasHorizontales, Lineas, NoSePudoLeer, type Punto, type SerieDeLineas } from '@/components/admin/Graficos'
import { TarjetaDeGrafico } from '@/components/admin/tablero/TarjetaDeGrafico'
import { SeccionPlegable } from '@/components/ui/SeccionPlegable'
import { leerTodas } from '@/lib/leerTodas'
import { cifra } from '@/lib/graficos'
import { ultimosMeses } from '@/lib/series'
import { QUIEN_EN_PALABRAS, filasDeQuien, lecturasPorMes, type QuienLee } from '@/lib/seguimiento'
import { clientePayload } from '../datos'
import { MODULOS } from '../modulos'
import { leerTitulosDeFichas } from '../titulosDeFichas'
import { fichasConMasLecturas, modulosConTitulosIlegibles, rotularFichasLeidas } from './fichasMasLeidas'
import { PERIODOS, lecturasPorModulo, lectoresEnElPeriodo, rutaDeUso, type Periodo } from './periodo'

/**
 * «Qué se lee», la sección de la pestaña Uso que mira meses: las lecturas por
 * mes y por módulo y las fichas más leídas, en 3, 6 o 12 meses.
 *
 * Era la pestaña Estadísticas (P-007 E5, D-238), que respondía a tres
 * preguntas: cuánto contenido hay, quién lo lee y qué se lee más. Desde D-492
 * vive dentro de Uso, junto a lo que era Actividad, y se quedó con las dos que
 * son de uso. La de contenido —las fichas creadas por mes y la dona por módulo—
 * ya la contestaba la pestaña Contenido, y «Cuentas por rol» estaba también en
 * el Resumen y en Usuarios: tres gráficos del mismo dato son tres sitios donde
 * puede dejar de coincidir.
 *
 * Es un componente de servidor con sus propias consultas, y la página lo pinta
 * dentro de un `Suspense`: lee hasta doce meses del registro de acciones, y el
 * tablero de arriba, que es lo que se viene a mirar, no tiene por qué esperarlo.
 *
 * Ninguna consulta que falle se convierte en un cero. Es la regla que gobierna
 * todo lo de abajo y el motivo de que haya tantos `=== null` en el marcado: en
 * una pantalla cuyo único trabajo es contar, un cero inventado no es un dato
 * degradado, es una respuesta falsa a la pregunta que se vino a hacer. Es el
 * mismo criterio que `datos.ts` adoptó con `ilegible`, y aquí muerde más
 * fuerte, porque allí un conteo mal leído afea una tarjeta y aquí deja seis
 * meses de líneas planas que se leen como «nadie leyó nada».
 */

/**
 * Lo que hay en una colección, o `null` si la consulta no se pudo hacer.
 *
 * `null` y no `[]`, que es como estaba: una lista vacía por excepción viaja
 * hasta el marcado indistinguible de una colección de verdad vacía, y desde ahí
 * ya no hay forma de recuperar la diferencia. Con la tabla de `actividad` caída
 * —el caso que AGENTS.md advierte: un cambio de esquema desplegado sin su
 * migración— la pantalla decía «0 lecturas registradas» y dibujaba los meses a
 * cero, que es una afirmación sobre los residentes y no sobre la base. Y lo
 * hacía sin dejar nada en el registro del servidor, así que ni siquiera después
 * se podía saber que había pasado.
 */
async function leerColeccion(
  payload: Payload,
  slug: string,
  opciones: { columnas: string[]; where?: Where },
): Promise<Record<string, unknown>[] | null> {
  try {
    // Todas las filas y solo las columnas que se cuentan (D-175). Antes se pedían las 1.000 o 2.000 más recientes con
    // todos sus campos, y pasado el tope los totales de esta pantalla eran los de las filas más recientes presentados
    // como el total.
    const { docs } = await leerTodas(payload, {
      coleccion: slug,
      where: opciones.where,
      select: Object.fromEntries(opciones.columnas.map((c) => [c, true])),
    })
    return docs
  } catch (error) {
    console.error(`[panel] no se pudo leer «${slug}» para la lectura de Uso:`, error)
    return null
  }
}

/**
 * «3 lecturas», «1 lectura» o «— lecturas» cuando el número sería de relleno.
 *
 * El guion es el mismo que usa el resumen del panel para lo ilegible, y va con
 * el plural a propósito: «— lectura» se lee como un uno mal pintado.
 */
const conteo = (valor: number, ilegible: boolean, singular: string, plural: string): string =>
  ilegible ? `— ${plural}` : `${cifra(valor)} ${valor === 1 ? singular : plural}`

export async function SeccionDeLectura({ quien, periodo }: { quien: QuienLee; periodo: Periodo }) {
  const payload = await clientePayload()
  const meses = ultimosMeses(periodo)
  const claves = meses.map((m) => m.clave)
  const enPalabras = `los últimos ${periodo} meses`
  const inicioDelPeriodo = new Date(`${claves[0]}-01T00:00:00`).toISOString()

  const [actividadTodas, usuarios, aperturas] = await Promise.all([
    leerColeccion(payload, 'actividad', {
      columnas: ['usuario', 'coleccion', 'documentoId', 'ultimaVisita', 'completado'],
    }),
    leerColeccion(payload, 'usuarios', { columnas: ['rol'] }),
    // Cada apertura de una ficha, con su fecha: de ahí sale «Lecturas por mes». La tabla `actividad` solo guarda la última
    // visita de cada persona a cada ficha, y con ella una ficha abierta en dos meses contaba solo en el último. Solo las
    // del periodo: es lo que cambia al elegir otro.
    leerColeccion(payload, 'registro-de-acciones', {
      columnas: ['fecha', 'usuario', 'coleccion', 'documentoId'],
      where: { and: [{ accion: { equals: 'lectura' } }, { fecha: { greater_than_equal: inicioDelPeriodo } }] },
    }),
  ])

  // El rol de cada cuenta decide a quién se cuenta en la lectura (`?quien=`): el equipo que prueba la plataforma y los
  // residentes que la usan no son lo mismo, y juntos, con cinco cuentas de equipo y ningún residente, todo el seguimiento
  // era del equipo sin decirlo. Si no se pudieron leer las cuentas, no se puede separar a nadie: la lectura se da por
  // ilegible si se pidió una parte, y se dibuja junta, sin separar, si se pidió todo.
  const rolDe = new Map<string, string>(
    (usuarios ?? []).map((u) => [String(u.id), typeof u.rol === 'string' ? u.rol : '']),
  )
  const sinRoles = usuarios === null && quien !== 'todos'
  // La lectura entera se da por ilegible si falta cualquiera de sus dos fuentes: sin las aperturas, cada ficha
  // volvería a caer solo en el mes de su última visita, que es justo el defecto que D-175 corrigió.
  const lecturaIlegible = actividadTodas === null || aperturas === null || sinRoles
  const filasDe = (q: QuienLee) => filasDeQuien(actividadTodas ?? [], q, rolDe)
  const eventosDe = (q: QuienLee) => filasDeQuien(aperturas ?? [], q, rolDe)

  // Las fichas más leídas se cuentan aquí arriba, y no con el resto de la
  // lectura, porque piden una segunda vuelta a la base —sus títulos— y lo que
  // no se pueda leer en esa vuelta tiene que entrar en el aviso de abajo. Solo
  // se buscan los títulos de las ocho que se enseñan.
  const masLeidas = lecturaIlegible ? [] : fichasConMasLecturas(lectoresEnElPeriodo(claves, eventosDe(quien), filasDe(quien)), 8)
  const estadosDeLasMasLeidas = await leerTitulosDeFichas(payload, masLeidas)

  // Se nombra lo que faltó, y no un «algo falló» genérico: saber que lo caído
  // es la tabla de actividad y no la de cuentas es la diferencia entre mirar la
  // migración correcta y mirarlas todas.
  const noSePudoLeer = [
    ...(actividadTodas === null ? ['el registro de lecturas'] : []),
    ...(aperturas === null ? ['las aperturas de fichas'] : []),
    ...(usuarios === null ? ['las cuentas'] : []),
    ...modulosConTitulosIlegibles(masLeidas, estadosDeLasMasLeidas).map((nombre) => `los títulos de ${nombre}`),
  ]

  // Cada punto son las fichas distintas que cada persona abrió ese mes, sacadas de las aperturas con su fecha (D-175).
  // Residentes y equipo van en dos líneas, como en Penpot; el filtro de arriba de la pestaña deja una sola. Sin las
  // cuentas no hay cómo separarlas, y va una línea con todas.
  const serieDe = (q: QuienLee) => lecturasPorMes(claves, eventosDe(q), filasDe(q))
  const residentes = serieDe('residentes')
  const equipo = serieDe('equipo')
  const series: SerieDeLineas[] =
    usuarios === null
      ? [{ etiqueta: 'Todas las cuentas', color: 'var(--marca)', valores: serieDe('todos') }]
      : [
          ...(quien !== 'equipo' ? [{ etiqueta: 'Residentes', color: 'var(--marca)', valores: residentes }] : []),
          ...(quien !== 'residentes' ? [{ etiqueta: 'Equipo', color: 'var(--cian)', valores: equipo }] : []),
        ]
  const suma = (valores: number[]) => valores.reduce((t, v) => t + v, 0)
  const totalLecturas = suma(series.flatMap((s) => s.valores))
  const porModuloLeido = lecturasPorModulo(
    claves,
    eventosDe(quien),
    filasDe(quien),
    MODULOS.map((m) => m.slug),
  )
  const lecturaPorModulo: Punto[] = MODULOS.map((m, i) => ({ etiqueta: m.nombre, valor: porModuloLeido[i] })).sort(
    (a, b) => b.valor - a.valor,
  )
  // Con el título de cada ficha y no con su número de fila, que es como estaba:
  // «Biblioteca de patologías · #12» obligaba a abrir la tabla en otra ventana
  // para saber qué se estaba leyendo, que es la única pregunta de esta tarjeta.
  const fichasMasLeidas: Punto[] = rotularFichasLeidas(masLeidas, estadosDeLasMasLeidas)

  return (
    <SeccionPlegable
      clave="uso.lectura"
      titulo="Qué se lee"
      resumen={`${conteo(totalLecturas, lecturaIlegible, 'lectura', 'lecturas')} en ${periodo} meses`}
    >
      <SelectorDePeriodo actual={periodo} quien={quien} />

      {noSePudoLeer.length > 0 ? (
        <div className="admin-aviso admin-aviso-atencion" role="status">
          <strong>La base no respondió a parte de estos recuentos.</strong>
          No se pudo leer: {noSePudoLeer.join(', ')}. Donde aparece «—» o falta un gráfico no hay un cero: es
          un recuento que no se pudo hacer, y lo que sí se dibuja está calculado solo sobre lo que sí se leyó.
          Lo corriente es que falte una tabla —un cambio de esquema desplegado sin su migración—; el detalle
          queda en el registro del servidor.
        </div>
      ) : null}

      <div className="tablero-fila">
        <TarjetaDeGrafico
          titulo="Lecturas por mes"
          bajada={
            lecturaIlegible || usuarios === null
              ? `Fichas distintas que abrió cada persona, en ${enPalabras}`
              : quien === 'todos'
                ? `Fichas distintas que abrió cada persona: ${cifra(suma(residentes))} de residentes y ${cifra(suma(equipo))} del equipo`
                : `Fichas distintas que abrió cada persona · ${QUIEN_EN_PALABRAS[quien]}`
          }
          ilegible={lecturaIlegible}
        >
          {lecturaIlegible ? (
            // Una línea plana aquí se lee como «nadie entró», que es una
            // conclusión sobre los residentes y no sobre la base.
            <NoSePudoLeer que={sinRoles ? 'las cuentas, y sin ellas no se puede separar a nadie' : 'el registro de lecturas'} />
          ) : (
            <>
              <Lineas
                titulo={`Fichas abiertas por mes en ${enPalabras}`}
                etiquetas={meses.map((m) => m.etiqueta)}
                detalles={meses.map((m) => m.detalle)}
                series={series}
                unidad="lecturas"
              />
              <p className="admin-card-note">
                Una lectura es una ficha distinta que una persona abrió ese mes: no cuenta las visitas repetidas, que
                son las aperturas del tablero de arriba. Una ficha abierta en dos meses cuenta en los dos.
              </p>
            </>
          )}
        </TarjetaDeGrafico>

        <TarjetaDeGrafico
          titulo="Lecturas por módulo"
          bajada={lecturaIlegible ? `En ${enPalabras}` : `En ${enPalabras} · ${conteo(totalLecturas, false, 'lectura', 'lecturas')}`}
          ilegible={lecturaIlegible}
        >
          {lecturaIlegible ? (
            <NoSePudoLeer que="el registro de lecturas" />
          ) : (
            <BarrasHorizontales titulo={`Lecturas de cada módulo en ${enPalabras}`} datos={lecturaPorModulo} />
          )}
        </TarjetaDeGrafico>
      </div>

      {/* La única «Fichas más leídas» del panel. Actividad tenía también una tabla con ese nombre, contada sobre
          `actividad` entera y sin periodo, y las dos podían ordenar distinto las mismas fichas (D-492). */}
      {!lecturaIlegible && fichasMasLeidas.length > 0 ? (
        <TarjetaDeGrafico
          titulo="Fichas más leídas"
          bajada={`Personas distintas que abrieron cada ficha en ${enPalabras}${
            quien === 'todos' ? '' : ` (${QUIEN_EN_PALABRAS[quien]})`
          }`}
        >
          <BarrasHorizontales titulo={`Fichas más leídas en ${enPalabras}`} datos={fichasMasLeidas} />
        </TarjetaDeGrafico>
      ) : null}
    </SeccionPlegable>
  )
}

/**
 * «Últimos 3, 6 o 12 meses», arriba de la sección como en Penpot.
 *
 * Enlaces y no un desplegable de cliente, por lo mismo que `FiltroDeQuien`: la
 * elección va en la dirección, la página sigue siendo de servidor y cada enlace
 * conserva el «quién» elegido, como `FiltroDeQuien` conserva el periodo.
 */
function SelectorDePeriodo({ actual, quien }: { actual: Periodo; quien: QuienLee }) {
  return (
    <div className="estadisticas-periodo uso-periodo" role="group" aria-label="Periodo de «Qué se lee»">
      <span className="estadisticas-periodo-rotulo">
        <CalendarDays aria-hidden size={16} />
        Últimos
      </span>
      {PERIODOS.map((p) => (
        <Link
          key={p}
          href={rutaDeUso(p, quien)}
          className={`estadisticas-periodo-opcion${p === actual ? ' activa' : ''}`}
          aria-current={p === actual ? 'true' : undefined}
          scroll={false}
        >
          {p} meses
        </Link>
      ))}
    </div>
  )
}
