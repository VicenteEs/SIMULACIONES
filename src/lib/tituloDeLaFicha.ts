import type { Metadata } from 'next'
import { getPayload } from 'payload'
import config from '@payload-config'
import { esColeccionEditable, esquemaDe } from '@/admin/esquema'
import { MODULOS, NOMBRE_DE_MODULO } from '@/app/(frontend)/admin-panel/modulos'
import { puedeVerModulo, type UsuarioSesion } from '@/access/reglas'
import { modulosEnMantencion } from '@/lib/modulosEnMantencion'
import { obtenerSesion } from '@/lib/sesion'
import { tituloDePestana } from '@/lib/tituloDePestana'

type SlugDeModulo = (typeof MODULOS)[number]['slug']

/**
 * El nombre de una ficha para la pestaña del navegador (D-502).
 *
 * El título sale en el HTML aunque la página diga «no tiene acceso», así que se decide con las mismas preguntas que la
 * página y en el mismo orden: la sesión, el módulo y la regla de lectura de la ficha. A quien no pasa cualquiera de las
 * tres le queda el nombre del módulo, que ya lo dice la dirección; con el de la ficha, un borrador se podría leer por el
 * título probando números.
 *
 * Es una consulta más por visita, de un solo campo. No reaprovecha la de la página porque aquella trae la ficha entera
 * con sus relaciones, y Next pide el título por separado.
 */
export async function tituloDeLaFicha(coleccion: SlugDeModulo, id: string, zona?: 'panel'): Promise<Metadata> {
  const generico = tituloDePestana(NOMBRE_DE_MODULO[coleccion] ?? 'Contenido', zona)
  try {
    const { activo, usuarioEfectivo } = await obtenerSesion()
    if (!activo) return generico
    if (!puedeVerModulo(usuarioEfectivo as UsuarioSesion | null, coleccion, await modulosEnMantencion())) return generico
    const campo = esquemaDe(coleccion).titulo
    const payload = await getPayload({ config })
    const ficha = (await payload.findByID({
      collection: coleccion,
      id,
      depth: 0,
      draft: zona === 'panel',
      overrideAccess: false,
      user: usuarioEfectivo as never,
      select: { [campo]: true } as never,
    })) as unknown as Record<string, unknown>
    const nombre = ficha[campo]
    return typeof nombre === 'string' && nombre.trim() ? tituloDePestana(nombre.trim(), zona) : generico
  } catch {
    // Una ficha retirada, un número que no existe o la base caída: la página dice lo que pasa, y el título no la tumba.
    return generico
  }
}

/**
 * El título del listado de una colección en el panel, y el del formulario de una nueva.
 *
 * Sin sesión del panel dice «Contenido», sea cual sea la dirección: la página comprueba el acceso antes que la validez
 * del nombre para no decirle a un curioso qué colecciones existen, y el título no puede decírselo por ella.
 */
export async function tituloDeLaColeccion(coleccion: string, id?: string): Promise<Metadata> {
  const { activo, rolReal } = await obtenerSesion()
  if (!activo || (rolReal !== 'admin' && rolReal !== 'editor') || !esColeccionEditable(coleccion)) {
    return tituloDePestana('Contenido', 'panel')
  }
  const esquema = esquemaDe(coleccion)
  if (id === undefined) return tituloDePestana(esquema.plural, 'panel')
  if (id === 'nuevo') return tituloDePestana(`Nuevo en ${esquema.plural}`, 'panel')
  const modulo = MODULOS.find((m) => m.slug === coleccion)
  // Los catálogos —un hueso, un archivo, una persona del equipo— se quedan con el nombre de su lista.
  return modulo ? tituloDeLaFicha(modulo.slug, id, 'panel') : tituloDePestana(esquema.plural, 'panel')
}
