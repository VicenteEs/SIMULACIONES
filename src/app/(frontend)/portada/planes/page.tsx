import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { PaginaDePlanes } from '@/components/portada/PaginaDePlanes'
import { leerLaPaginaPublica } from '@/components/portada/datos'
import { metadatosDeLaPagina } from '@/lib/buscadores'
import { INICIO_EN_MANTENIMIENTO } from '@/lib/inicioEnMantenimiento'

export const dynamic = 'force-dynamic'

/** Cerrada a los buscadores también en `traumahub.cl`, por lo mismo que `/portada` (D-490). */
export const metadata: Metadata = metadatosDeLaPagina('/planes', false)

/**
 * Los planes mientras el inicio está en mantenimiento (D-491): los mismos de
 * siempre, colgados de `/portada` para que las dos páginas apartadas estén
 * juntas. Cuando el mantenimiento termina, esta dirección manda a `/planes`.
 */
export default async function PlanesApartados() {
  if (!INICIO_EN_MANTENIMIENTO) redirect('/planes')
  return <PaginaDePlanes pagina={await leerLaPaginaPublica()} />
}
