import Link from 'next/link'
import { getPayload } from 'payload'
import config from '@payload-config'
import { obtenerSesion } from '@/lib/sesion'
import { puedeEditar } from '@/lib/guardias'
import { cerradoPorMantencion, puedeVerModulo, type UsuarioSesion } from '@/access/reglas'
import { modulosEnMantencion } from '@/lib/modulosEnMantencion'
import { SinAcceso, ModuloNoDisponible, SinAccesoAlModulo, Vacio } from '@/components/Estados'
import { BibliotecaFiltrable } from '@/components/BibliotecaFiltrable'
import { CabeceraDeModulo, claseDeModulo } from '@/components/Cabeceras'
import { AvisoDeListadoCortado } from '@/components/AvisoDeListadoCortado'
import { TOPE_DEL_LISTADO } from '@/lib/listadosDeModulo'
import { lecturasDelResidente } from '@/lib/lecturas'
import { Plus } from 'lucide-react'
import { tituloDePestana } from '@/lib/tituloDePestana'

export const dynamic = 'force-dynamic'

export const metadata = tituloDePestana('Biblioteca de patologías')

/**
 * Biblioteca de patologías.
 *
 * El servidor consulta con el rol efectivo y sin saltarse el control de acceso,
 * de modo que un lector solo recibe lo publicado: el filtrado por permisos
 * ocurre en la base. Lo que hace el componente cliente es solo buscar y filtrar
 * sobre esa lista ya autorizada.
 */
export default async function Biblioteca() {
  const { activo, usuario, rolReal, usuarioEfectivo } = await obtenerSesion()
  if (!activo) return <SinAcceso titulo="Biblioteca de patologías" />

  // Antes de consultar, y con el usuario efectivo que va a la consulta: para
  // un módulo que la cuenta no tiene, el `find` de las fichas no devuelve una
  // lista vacía sino que lanza `Forbidden`, y eso acababa en la pantalla de
  // avería. El porqué entero está en la cabecera de `SinAccesoAlModulo`.
  //
  // Se pregunta por `patologias` y no por `segmentos`: los segmentos son
  // material de apoyo de los cinco módulos y no admiten restricción, así que
  // se leerían igual, y lo que decide si esta página es de la cuenta son las
  // fichas. La guardia va antes de las dos consultas para no pedir segmentos
  // que no se van a pintar.
  // Un módulo en mantención se le cierra al residente con su propia pantalla (D-156).
  const enMantencion = await modulosEnMantencion()
  if (!puedeVerModulo(usuarioEfectivo as UsuarioSesion | null, 'patologias', enMantencion)) {
    return cerradoPorMantencion(usuarioEfectivo as UsuarioSesion | null, 'patologias', enMantencion) ? (
      <ModuloNoDisponible titulo="Biblioteca de patologías" />
    ) : (
      <SinAccesoAlModulo titulo="Biblioteca de patologías" />
    )
  }

  const payload = await getPayload({ config })
  const user = usuarioEfectivo as never

  // El botón del estado vacío lleva al panel, y el panel echa a la portada sin
  // una palabra a quien no es admin ni editor (`admin-panel/acceso.ts`). Como
  // la plataforma nace vacía a propósito (D-016), esa pantalla es la primera
  // que ve un residente el primer día, y su único botón lo expulsaba del
  // módulo: sin error y sin mensaje, no tenía forma de distinguir un permiso
  // que le falta de una plataforma rota. Es el mismo fallo que `acceso.ts`
  // describe como su razón de existir, resuelto para el editor y no para el
  // lector.
  //
  // Se mira `rolReal` y no el rol efectivo, igual que hace la portada con el
  // botón «Escribir contenido»: la vista previa baja los privilegios de
  // lectura, pero quien la tiene puesta sigue pudiendo entrar al panel, y
  // ofrecerle un enlace que sí funciona no engaña a nadie.
  //
  // `puedeEditar` añade encima el permiso por módulo: un editor restringido a
  // «maniobras» tampoco debe ver aquí un enlace que la acción de guardado le
  // va a rechazar.
  const esEditor = rolReal === 'admin' || rolReal === 'editor'
  const puedeCrearFichas = esEditor && puedeEditar(usuario ?? {}, 'patologias')
  const puedeCrearSegmentos = esEditor && puedeEditar(usuario ?? {}, 'segmentos')

  const [fichas, segmentos, tipos] = await Promise.all([
    payload.find({
      collection: 'patologias',
      overrideAccess: false,
      user,
      // Todas, y no las primeras quinientas por orden alfabético (D-498): el buscador trabaja sobre lo que llega.
      limit: TOPE_DEL_LISTADO,
      // Solo lo que usa el listado, y el segmento como identificador suelto
      // (D-128). Cada patología trae seis pilas de bloques de texto rico —las
      // seis pestañas— y con `depth: 1` y sin `select` viajaban todas
      // enteras para pintar un nombre, un subtítulo y un código. `idDe`, abajo,
      // ya sabe leer la relación sin poblar.
      depth: 0,
      select: {
        nombre: true,
        subtitulo: true,
        codigo: true,
        tipo: true,
        segmento: true,
        _status: true,
      },
      sort: 'nombre',
    }),
    payload.find({ collection: 'segmentos', overrideAccess: false, user, limit: 100, sort: 'orden' }),
    // Los tipos son un catálogo desde D-177 (antes eran dos opciones escritas en el código): el filtro enseña los que
    // hay, incluidos los que el equipo agregue.
    payload.find({ collection: 'tipos-de-ficha', overrideAccess: false, user, limit: 100, sort: 'orden' }),
  ])

  const idDe = (relacion: unknown): number | string | null => {
    if (relacion && typeof relacion === 'object') return (relacion as { id: number | string }).id
    return (relacion as number | string | null) ?? null
  }

  // Qué fichas tiene ya leídas, en una sola consulta para todo el listado: la
  // misma pregunta que hace cada ficha al abrirse (`src/lib/lecturas.ts`), que
  // no lanza si la tabla falla —el listado sale igual, sin la marca—.
  const lecturas = await lecturasDelResidente(
    payload,
    usuarioEfectivo,
    'patologias',
    fichas.docs.map((f) => f.id),
  )

  const lista = fichas.docs.map((f) => ({
    id: f.id,
    nombre: f.nombre as string,
    subtitulo: (f.subtitulo as string) ?? null,
    codigo: (f.codigo as string) ?? null,
    // El identificador del tipo, como texto: es lo que compara el filtro con el valor de su desplegable.
    tipo: idDe(f.tipo) === null ? null : String(idDe(f.tipo)),
    segmentoId: idDe(f.segmento),
    borrador: f._status === 'draft',
    leida: lecturas.leida(f.id),
  }))

  const listaSegmentos = segmentos.docs.map((s) => ({ id: s.id, nombre: s.nombre as string }))
  const listaTipos = tipos.docs.map((t) => ({ id: t.id, nombre: t.nombre as string }))

  return (
    <main className={claseDeModulo('patologias')}>
      <CabeceraDeModulo
        slug="patologias"
        enMantencion={enMantencion.includes('patologias')}
        titulo="Biblioteca de patologías"
        entradilla="Fichas estructuradas por segmento. Cada una termina en recomendaciones de manejo y una pestaña dedicada a rehabilitación."
        acciones={
          // Solo con fichas ya escritas: con el módulo vacío el botón de crear
          // es el del propio estado vacío, y dos a la vista sobran.
          puedeCrearFichas && fichas.totalDocs > 0 ? (
            <Link className="boton boton-secundario boton-sm" href="/admin-panel/contenido/patologias/nuevo">
              <Plus size={16} aria-hidden="true" />
              Nueva ficha
            </Link>
          ) : null
        }
      />

      {segmentos.totalDocs === 0 ? (
        <Vacio
          texto={
            puedeCrearSegmentos
              ? 'Aún no hay segmentos anatómicos. Son la estructura sobre la que se ordenan las fichas y se crean primero.'
              : // Al lector no se le cuenta la diferencia entre «faltan
                // segmentos» y «faltan fichas»: es un detalle interno del panel,
                // y lo que necesita es un texto que cierre en vez de un botón
                // que abre en falso.
                'El equipo docente todavía no ha publicado fichas en este módulo. Las está preparando.'
          }
          enlace={puedeCrearSegmentos ? '/admin-panel/contenido/segmentos/nuevo' : undefined}
          accion={puedeCrearSegmentos ? 'Crear el primer segmento' : undefined}
        />
      ) : fichas.totalDocs === 0 ? (
        <Vacio
          texto={
            puedeCrearFichas
              ? 'Todavía no hay fichas escritas.'
              : 'El equipo docente todavía no ha publicado fichas en este módulo. Las está preparando.'
          }
          enlace={puedeCrearFichas ? '/admin-panel/contenido/patologias/nuevo' : undefined}
          accion={puedeCrearFichas ? 'Crear la primera ficha' : undefined}
        />
      ) : (
        <>
          <AvisoDeListadoCortado total={fichas.totalDocs} mostradas={fichas.docs.length} />
          <BibliotecaFiltrable fichas={lista} segmentos={listaSegmentos} tipos={listaTipos} />
        </>
      )}
    </main>
  )
}
