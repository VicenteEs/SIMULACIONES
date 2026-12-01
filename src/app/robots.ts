import type { MetadataRoute } from 'next'
import { robotsDelServidor } from '@/lib/buscadores'
import { elServidorEstaAbierto } from '@/lib/buscadoresServidor'

/**
 * El `robots.txt` (D-474). Antes era `public/robots.txt` con `Disallow: /`,
 * un archivo fijo: no podía distinguir `traumahub.cl` de ved. Por eso es una
 * ruta, que contesta según el nombre con el que llegó la petición.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  return robotsDelServidor(await elServidorEstaAbierto())
}
