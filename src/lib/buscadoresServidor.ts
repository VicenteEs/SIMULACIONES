import { headers } from 'next/headers'
import { estaAbiertoABuscadores } from '@/lib/buscadores'

/**
 * ¿Se abre a los buscadores la petición que se está atendiendo? (D-474)
 *
 * Mira la cabecera `Host`, la misma que lee `proxy.ts` para saber de qué
 * institución es la petición, y no `x-forwarded-host`: el túnel de Cloudflare
 * entrega el nombre público tal cual en `Host`, y la otra cabecera la puede
 * mandar cualquiera. Quien falsee `Host` solo consigue que su propia respuesta
 * salga abierta, que es lo que ya puede ver.
 *
 * Separado de `buscadores.ts` porque `headers()` ata la función a una petición
 * de Next, y lo que decide —el nombre— se prueba solo.
 *
 * Es una API de petición: lo que la llame deja de poder generarse al compilar.
 * Las dos páginas ya son `force-dynamic`, y `robots.ts` y `sitemap.ts` pasan a
 * serlo por llamarla (Next los guarda en caché si no usan ninguna).
 */
export async function elServidorEstaAbierto(): Promise<boolean> {
  return estaAbiertoABuscadores((await headers()).get('host'))
}
