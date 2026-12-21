import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { PortadaPublica } from '@/components/portada/PortadaPublica'
import { leerElEquipoPublico, leerLaPaginaPublica } from '@/components/portada/datos'
import { metadatosDeLaPagina } from '@/lib/buscadores'
import { INICIO_EN_MANTENIMIENTO } from '@/lib/inicioEnMantenimiento'
import { modulosEnMantencion } from '@/lib/modulosEnMantencion'

export const dynamic = 'force-dynamic'

/**
 * El título y la descripción de la portada, pero siempre cerrada a los
 * buscadores (`false`), también en `traumahub.cl`: la dirección abierta sigue
 * siendo `/` (D-474), y dos direcciones con la misma portada competirían en los
 * resultados. La cabecera `X-Robots-Tag` de `next.config.mjs` ya la cierra por
 * su lado, porque solo exceptúa la raíz y `/planes`.
 */
export const metadata: Metadata = metadatosDeLaPagina('/', false)

/**
 * La portada pública mientras el inicio está en mantenimiento (D-490): la misma
 * de siempre, con los mismos textos y fotos de «Medios de la página», en otra
 * dirección.
 *
 * Se ve igual con sesión que sin ella, como `/planes`. Cuando el mantenimiento
 * termina, esta dirección manda a `/` en vez de desaparecer.
 */
export default async function Portada() {
  if (!INICIO_EN_MANTENIMIENTO) redirect('/')
  const [pagina, equipo, enMantencion] = await Promise.all([
    leerLaPaginaPublica(),
    leerElEquipoPublico(),
    modulosEnMantencion(),
  ])
  return <PortadaPublica pagina={pagina} equipo={equipo} enMantencion={enMantencion} />
}
