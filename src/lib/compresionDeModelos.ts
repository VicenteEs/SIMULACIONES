import { Readable, pipeline } from 'node:stream'
import { constants, createBrotliCompress, createGzip } from 'node:zlib'

/**
 * Los modelos 3D viajan comprimidos (D-486).
 *
 * Next comprime el texto y deja los modelos como están: no los tiene en su lista, y Cloudflare tampoco. Una cirugía de
 * tibia son 5,8 MB de pierna y 3,7 de paño, que con la conexión de un hospital son varios segundos de pantalla vacía.
 * Con brotli quedan en 3,1 y 2,0, y el navegador los abre solo, en 20 ms: lo que recibe el simulador es byte por byte lo
 * mismo. Por eso se hizo así y no con una compresión propia del formato (meshopt, Draco), que pesa algo menos y a cambio
 * reordena los triángulos: los cortes, las tapas y las sesiones guardadas los nombran por su número.
 *
 * **Al vuelo y sin guardar copias.** En el nivel 5 la pierna cuesta 84 ms, fuera del hilo principal, y pesa lo mismo que en
 * el 9, que cuesta 500; los niveles altos son para quien guarda el resultado, y guardarlo pedía una carpeta, saber cuándo
 * sobra y ponerse de acuerdo entre los cuatro procesos. Se paga una vez por persona y por modelo: después lo tiene su
 * navegador.
 */

const TIPOS = new Set(['model/gltf-binary', 'application/octet-stream'])

/** Por debajo de esto la cabecera y el proceso cuestan más que lo que se ahorra. */
const BYTES_PARA_COMPRIMIR = 32 * 1024

const NIVEL_DE_BROTLI = 5

/** La mejor de las dos que entiende quien pide. Cloudflare pide por su cuenta y no siempre ofrece brotli: de ahí gzip. */
export function codificacionPara(acepta: string | null): 'br' | 'gzip' | null {
  const ofrecidas = new Map(
    (acepta ?? '').split(',').map((parte) => {
      const [nombre, ...resto] = parte.trim().toLowerCase().split(';')
      const peso = resto.map((r) => r.trim()).find((r) => r.startsWith('q='))
      return [nombre.trim(), peso ? Number(peso.slice(2)) : 1] as const
    }),
  )
  if ((ofrecidas.get('br') ?? 0) > 0) return 'br'
  if ((ofrecidas.get('gzip') ?? 0) > 0) return 'gzip'
  return null
}

/**
 * La misma respuesta con el cuerpo comprimido, si es un modelo entero y quien lo pide lo entiende.
 *
 * Va **después** de la sesión y de la etiqueta: lo que no es un 200 —la negativa, el 304, un trozo— sale como vino.
 */
export function comprimirElModelo(peticion: Request, respuesta: Response): Response {
  const tipo = respuesta.headers.get('Content-Type')?.split(';')[0].trim() ?? ''
  if (respuesta.status !== 200 || !respuesta.body || !TIPOS.has(tipo) || respuesta.headers.has('Content-Encoding')) return respuesta

  const cabeceras = new Headers(respuesta.headers)
  // Aunque esta vez no se comprima: la copia que alguien guarde por el camino no vale para quien pida otra cosa.
  cabeceras.append('Vary', 'Accept-Encoding')
  const bytes = Number(cabeceras.get('Content-Length') ?? 0)
  const codificacion = codificacionPara(peticion.headers.get('accept-encoding'))
  if (!codificacion || bytes < BYTES_PARA_COMPRIMIR) {
    return new Response(respuesta.body, { status: 200, headers: cabeceras })
  }

  cabeceras.set('Content-Encoding', codificacion)
  // El largo era el del archivo, y los trozos (`Accept-Ranges`) se cuentan sobre lo que viaja, que ya es otra cosa.
  cabeceras.delete('Content-Length')
  cabeceras.delete('Accept-Ranges')
  // La etiqueta es la del contenido, no la de estos bytes: se marca débil, que es como la compara quien pregunta después.
  const etiqueta = cabeceras.get('ETag')
  if (etiqueta && !etiqueta.startsWith('W/')) cabeceras.set('ETag', `W/${etiqueta}`)

  const compresor =
    codificacion === 'br'
      ? createBrotliCompress({
          params: {
            [constants.BROTLI_PARAM_QUALITY]: NIVEL_DE_BROTLI,
            [constants.BROTLI_PARAM_LGWIN]: 24,
            [constants.BROTLI_PARAM_SIZE_HINT]: bytes,
          },
        })
      : createGzip({ level: 6 })
  // `pipeline` y no `pipe`: quien cierra la pestaña a media descarga corta el compresor, y con él se suelta el archivo.
  pipeline(Readable.fromWeb(respuesta.body as Parameters<typeof Readable.fromWeb>[0]), compresor, () => undefined)
  return new Response(Readable.toWeb(compresor) as ReadableStream, { status: 200, headers: cabeceras })
}
