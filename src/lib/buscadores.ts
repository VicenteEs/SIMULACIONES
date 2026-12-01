import type { Metadata, MetadataRoute } from 'next'
import { servidorDePruebas } from '@/lib/servidorDePruebas'
import { sinPuerto } from '@/lib/anfitrion'
import { ruta } from '@/lib/rutas'

/**
 * Qué ve un buscador de esta plataforma (D-474, P-019 E5).
 *
 * Desde D-020 todo el sitio le pedía a Google que no lo indexara, por tres
 * lados a la vez: la cabecera `X-Robots-Tag`, la etiqueta de `layout.tsx` y el
 * `robots.txt`. Sigue siendo así para todo menos para dos páginas, la portada y
 * `/planes`, y solo cuando el servidor se llama exactamente `traumahub.cl`.
 *
 * El criterio es el nombre del servidor y no una variable ni «que no sea una
 * institución», por una razón: ved y los subdominios de las instituciones
 * comparten este código. Si la apertura dependiera de algo que no fuera el
 * nombre con el que llegó la petición, un `.env` copiado a ved, o una
 * institución nueva, abriría a los buscadores un servidor de pruebas. Con el
 * nombre, lo único que abre es que el tráfico entre por `traumahub.cl`, que es
 * lo que se quiere decir.
 *
 * Puro y sin Next: lo llaman `robots.ts`, `sitemap.ts`, los metadatos de las
 * dos páginas y la configuración, y sus pruebas.
 */

/** El único nombre de servidor que se abre. `www.traumahub.cl` queda cerrado: no es la dirección canónica. */
export const ANFITRION_ABIERTO = 'traumahub.cl'

/** La dirección canónica de las páginas abiertas, con la que se arman las URL absolutas. */
export const ORIGEN_ABIERTO = `https://${ANFITRION_ABIERTO}`

/**
 * Las dos páginas que se abren. No hay ninguna otra: el mapa y la cabecera
 * `X-Robots-Tag` salen de esta lista, y agregar una ficha o una pantalla aquí
 * es la decisión de abrirla.
 */
export const PAGINAS_ABIERTAS = ['/', '/planes'] as const
export type PaginaAbierta = (typeof PAGINAS_ABIERTAS)[number]

/**
 * Lo que se queda fuera del rastreo aunque el servidor esté abierto. `/api` lleva
 * las fotos subidas y los datos; `/admin` solo redirige (D-038) y `/admin-panel`
 * es la administración. Lo demás que es privado (`/entrar`, `/simulador/…`) no
 * se prohíbe aquí a propósito: si un rastreador llega, tiene que poder leer el
 * `noindex` de su cabecera, y un `Disallow` se lo taparía.
 */
export const RUTAS_FUERA_DEL_RASTREO = ['/api', '/admin', '/admin-panel'] as const

/**
 * Cómo se llama cada página abierta ante un buscador. Son código y no «Medios de
 * la página» porque son lo que sale en la lista de resultados y en la pestaña, no
 * lo que se lee en la portada; las cifras de caracteres están contadas en
 * `marketing/seo/2026-11-29-visibilidad-en-buscadores.md` §4.
 */
export const TEXTOS_DE_LAS_PAGINAS: Record<PaginaAbierta, { titulo: string; descripcion: string }> = {
  '/': {
    titulo: 'TraumaHub · Simulador quirúrgico y atlas 3D de traumatología',
    descripcion:
      'Plataforma docente en español para residentes de traumatología: atlas 3D por capas, examen físico, técnica quirúrgica y simulador con fluoroscopia.',
  },
  '/planes': {
    titulo: 'Planes para programas de residencia · TraumaHub',
    descripcion:
      'Planes de TraumaHub para programas de residencia y servicios de traumatología. Cotiza según cuántos residentes son y qué módulos necesitan.',
  },
}

/**
 * ¿Se le abre a los buscadores lo que llegue con este nombre de servidor?
 *
 * Solo si el nombre, sin puerto y en minúsculas, es exactamente
 * `traumahub.cl` y el servidor no se declara de pruebas. Lo segundo no es una
 * redundancia: la variable `SERVIDOR_DE_PRUEBAS` es la forma de decir «esto no
 * es producción» (D-385), y si alguien apunta un nombre de producción a una
 * copia de pruebas, esa copia no debe quedar abierta por llevar el nombre.
 */
export function estaAbiertoABuscadores(
  anfitrion: string | null | undefined,
  variableDePruebas: string | undefined = process.env.SERVIDOR_DE_PRUEBAS,
): boolean {
  if (!anfitrion) return false
  if (servidorDePruebas(variableDePruebas) !== null) return false
  return sinPuerto(anfitrion) === ANFITRION_ABIERTO
}

/**
 * Lo que `robots.txt` contesta. Abierto: la portada y `/planes`, con el mapa del
 * sitio y sin lo que no se rastrea. Cerrado: todo prohibido, como hasta ahora.
 */
export function robotsDelServidor(abierto: boolean): MetadataRoute.Robots {
  if (!abierto) return { rules: { userAgent: '*', disallow: '/' } }
  return {
    // Una sola regla para todos los rastreadores, los de búsqueda y los que
    // recogen texto para entrenar modelos (D-474). En estas dos páginas no hay
    // nada clínico, solo la presentación del producto.
    rules: { userAgent: '*', allow: [...PAGINAS_ABIERTAS], disallow: [...RUTAS_FUERA_DEL_RASTREO] },
    sitemap: `${ORIGEN_ABIERTO}${ruta('/sitemap.xml')}`,
  }
}

/**
 * El mapa del sitio: las dos páginas y nada más. Sin `lastModified`, porque la
 * portada se compone de lo que se guarda en «Medios de la página» y de código, y
 * una fecha inventada le diría al rastreador que nada cambió o que todo cambió.
 * Cerrado, vacío.
 */
export function mapaDelSitio(abierto: boolean): MetadataRoute.Sitemap {
  if (!abierto) return []
  return PAGINAS_ABIERTAS.map((pagina) => ({ url: `${ORIGEN_ABIERTO}${ruta(pagina)}` }))
}

/**
 * Los metadatos de una de las dos páginas. Cerrado, no dice nada de `robots` y
 * hereda el `noindex` del `layout.tsx`: la apertura es lo que hay que pedir, no
 * lo que se hereda. Tampoco pone canónica ni `metadataBase` fuera de
 * `traumahub.cl`: una canónica de ved hacia producción le diría a quien la lea
 * que ved es una copia de ella, y no es verdad (es otro servidor).
 */
export function metadatosDeLaPagina(pagina: PaginaAbierta, abierto: boolean): Metadata {
  const { titulo, descripcion } = TEXTOS_DE_LAS_PAGINAS[pagina]
  if (!abierto) return { title: titulo, description: descripcion }
  return {
    title: titulo,
    description: descripcion,
    metadataBase: new URL(ORIGEN_ABIERTO),
    alternates: { canonical: ruta(pagina) },
    robots: { index: true, follow: true },
  }
}
