import type { MetadataRoute } from 'next'
import { mapaDelSitio } from '@/lib/buscadores'
import { elServidorEstaAbierto } from '@/lib/buscadoresServidor'

/**
 * El mapa del sitio (D-474): la portada y `/planes` en `traumahub.cl`, y una
 * lista vacía en cualquier otro nombre. Que no liste nada en ved no es un
 * detalle: un mapa con URL de un servidor de pruebas es una invitación a
 * indexarlas.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return mapaDelSitio(await elServidorEstaAbierto())
}
