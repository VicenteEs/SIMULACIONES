import Link from 'next/link'
import { getPayload } from 'payload'
import config from '@payload-config'
import { obtenerSesion } from '@/lib/sesion'
import { puedeEditar } from '@/lib/guardias'
import { cerradoPorMantencion, puedeVerModulo, type UsuarioSesion } from '@/access/reglas'
import { modulosEnMantencion } from '@/lib/modulosEnMantencion'
import { SinAcceso, ModuloNoDisponible, SinAccesoAlModulo, Vacio } from '@/components/Estados'
import { CabeceraDeModulo, claseDeModulo } from '@/components/Cabeceras'
import { NavegadorPorClasificacion, type FichaParaElNavegador } from '@/components/NavegadorPorClasificacion'
import { TodasLasTecnicas } from '@/components/tecnica/TodasLasTecnicas'
import { AvisoDeListadoCortado } from '@/components/AvisoDeListadoCortado'
import { TOPE_DEL_LISTADO } from '@/lib/listadosDeModulo'
import { lecturasDelResidente } from '@/lib/lecturas'
import { Plus } from 'lucide-react'
import { tituloDePestana } from '@/lib/tituloDePestana'

export const dynamic = 'force-dynamic'

export const metadata = tituloDePestana('Técnica AO')

export default async function Listado() {
  const { activo, usuario, rolReal, usuarioEfectivo } = await obtenerSesion()
  if (!activo) return <SinAcceso titulo="Técnica AO" />

  // Antes de consultar, y con el usuario efectivo que va a la consulta: para
  // un módulo que la cuenta no tiene, el `find` de abajo no devuelve una lista
  // vacía sino que lanza `Forbidden`, y eso acababa en la pantalla de avería.
  // El porqué entero está en la cabecera de `SinAccesoAlModulo`.
  // Un módulo en mantención se le cierra al residente con su propia pantalla (D-156).
  const enMantencion = await modulosEnMantencion()
  if (!puedeVerModulo(usuarioEfectivo as UsuarioSesion | null, 'casos-ao', enMantencion)) {
    return cerradoPorMantencion(usuarioEfectivo as UsuarioSesion | null, 'casos-ao', enMantencion) ? (
      <ModuloNoDisponible titulo="Técnica AO" />
    ) : (
      <SinAccesoAlModulo titulo="Técnica AO" />
    )
  }

  // El enlace del estado vacío lleva al panel, que devuelve a la portada sin
  // mensaje a quien no es admin ni editor (`admin-panel/acceso.ts`). La
  // plataforma nace vacía por decisión (D-016), así que para el residente que
  // entra el primer día ese era el único botón de la pantalla, y pulsarlo lo
  // sacaba del módulo sin explicación: se lee como una avería, no como
  // contenido que todavía no está. Se usa `rolReal`, no el efectivo, igual que
  // la portada y que los otros tres listados: la vista previa baja la lectura,
  // no el acceso al panel. `puedeEditar` añade el permiso por módulo, para que
  // un editor restringido a otro módulo no reciba un enlace que el guardado le
  // va a rechazar.
  const puedeCrear =
    (rolReal === 'admin' || rolReal === 'editor') && puedeEditar(usuario ?? {}, 'casos-ao')

  const payload = await getPayload({ config })
  const resultado = await payload.find({
    collection: 'casos-ao',
    overrideAccess: false,
    user: usuarioEfectivo as never,
    limit: TOPE_DEL_LISTADO,
    // Solo lo que pinta la tarjeta, y sin poblar relaciones (D-128). Sin esto
    // viajaba cada documento entero, con sus relaciones a dos niveles, para
    // enseñar un código y un nombre.
    depth: 0,
    select: { titulo: true, codigo: true, tratamiento: true, _status: true },
    sort: 'titulo',
  })

  // Qué casos tiene ya leídos, en una sola consulta para todo el listado: la
  // misma pregunta que hace cada ficha al abrirse (`src/lib/lecturas.ts`), que
  // no lanza si la tabla falla —el listado sale igual, sin la marca—.
  const lecturas = await lecturasDelResidente(
    payload,
    usuarioEfectivo,
    'casos-ao',
    resultado.docs.map((d) => d.id),
  )

  // Una sola lista para el navegador y para «Todas las técnicas»: son los mismos datos, y pasada dos veces la misma
  // referencia viaja una.
  const fichas: FichaParaElNavegador[] = resultado.docs.map((d) => ({
    id: d.id,
    titulo: d.titulo as string,
    codigo: (d.codigo as string) ?? null,
    tratamiento: (d.tratamiento as string) ?? null,
    borrador: d._status === 'draft',
    leida: lecturas.leida(d.id),
  }))

  return (
    <main className={claseDeModulo('casos-ao')}>
      <CabeceraDeModulo
        slug="casos-ao"
        enMantencion={enMantencion.includes('casos-ao')}
        titulo="Técnica AO"
        entradilla="La secuencia quirúrgica con el principio AO que sustenta cada gesto."
        acciones={
          puedeCrear && resultado.totalDocs > 0 ? (
            <Link className="boton boton-secundario boton-sm" href="/admin-panel/contenido/casos-ao/nuevo">
              <Plus size={16} aria-hidden="true" />
              Nuevo caso
            </Link>
          ) : null
        }
      />

      {resultado.totalDocs === 0 ? (
        <Vacio
          texto={
            puedeCrear
              ? 'Todavía no hay contenido en este módulo.'
              : 'Todavía no hay casos publicados en este módulo. El equipo docente los está preparando.'
          }
          enlace={puedeCrear ? '/admin-panel/contenido/casos-ao/nuevo' : undefined}
          accion={puedeCrear ? 'Crear el primero' : undefined}
        />
      ) : (
        <>
        <AvisoDeListadoCortado total={resultado.totalDocs} mostradas={resultado.docs.length} />
        {/* Buscar por clasificación AO, como en AO Surgery Reference (D-169, E6). Reemplaza al listado
            como entrada del módulo; el listado sigue debajo, porque casi ninguna de las fichas
            importadas trae un código que se pueda leer y no por eso dejan de ser una técnica. */}
        <NavegadorPorClasificacion fichas={fichas} />
        <TodasLasTecnicas fichas={fichas} />
        </>
      )}
    </main>
  )
}
