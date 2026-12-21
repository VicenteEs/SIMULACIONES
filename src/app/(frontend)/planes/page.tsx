import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { EnMantenimiento } from '@/components/EnMantenimiento'
import { PaginaDePlanes } from '@/components/portada/PaginaDePlanes'
import { leerLaPaginaPublica } from '@/components/portada/datos'
import { metadatosDeLaPagina } from '@/lib/buscadores'
import { elServidorEstaAbierto } from '@/lib/buscadoresServidor'
import { INICIO_EN_MANTENIMIENTO } from '@/lib/inicioEnMantenimiento'
import { obtenerSesion } from '@/lib/sesion'

export const dynamic = 'force-dynamic'

/**
 * Título, descripción y, solo en `traumahub.cl`, la apertura a los buscadores
 * (D-474). Fuera de ese nombre hereda el `noindex` de la plantilla.
 */
export async function generateMetadata(): Promise<Metadata> {
  return metadatosDeLaPagina('/planes', await elServidorEstaAbierto())
}

/**
 * Los planes (P-007 E3), sin sesión como la portada: es lo que lee quien
 * todavía no tiene cuenta y está decidiendo si pedirla (D-236 amplía la lista
 * de D-020). No enseña nada de la plataforma por dentro, solo lo que se
 * escribe en «Medios de la página».
 *
 * Quien ya tiene sesión la ve igual que un visitante: no hay una versión para
 * residentes, y la página no lleva a ningún sitio que su cuenta no tenga ya.
 *
 * Con el inicio en mantenimiento sale el mismo aviso que en `/` y los planes
 * están en `/portada/planes` (D-491). El aviso se pinta aquí y no se redirige
 * a `/`: con el `loading.tsx` de la plataforma, un `redirect()` llega al
 * navegador como un salto dentro de una página ya empezada, y el buscador lo
 * lee como una mudanza definitiva, que quitaría a `/planes` de los resultados.
 * A quien ya entró sí se le manda a su inicio: para él no hay mantenimiento.
 */
export default async function Planes() {
  if (INICIO_EN_MANTENIMIENTO) {
    const { usuario } = await obtenerSesion()
    if (usuario) redirect('/')
    return <EnMantenimiento />
  }
  return <PaginaDePlanes pagina={await leerLaPaginaPublica()} />
}
