import { brotliDecompressSync, gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { codificacionPara, comprimirElModelo } from '@/lib/compresionDeModelos'

const modelo = new Uint8Array(200_000).map((_, i) => (i * 7) % 251)
const pedir = (acepta?: string) => new Request('http://local/x.glb', { headers: acepta ? { 'accept-encoding': acepta } : {} })
const servir = (cambios: Record<string, string> = {}, status = 200, cuerpo: Uint8Array | null = modelo) =>
  new Response(cuerpo as BodyInit | null, {
    status,
    headers: {
      'Content-Type': 'model/gltf-binary',
      'Content-Length': String(cuerpo?.length ?? 0),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, max-age=3600, must-revalidate',
      Vary: 'Cookie',
      ETag: '"huella"',
      ...cambios,
    },
  })
const bytes = async (r: Response) => new Uint8Array(await r.arrayBuffer())

describe('los modelos viajan comprimidos', () => {
  it('con brotli llega lo mismo, byte por byte, y pesa menos', async () => {
    const r = comprimirElModelo(pedir('gzip, deflate, br, zstd'), servir())
    expect(r.headers.get('Content-Encoding')).toBe('br')
    expect(r.headers.get('Content-Length')).toBeNull()
    expect(r.headers.get('Accept-Ranges')).toBeNull()
    const cable = await bytes(r)
    expect(cable.length).toBeLessThan(modelo.length / 2)
    expect(new Uint8Array(brotliDecompressSync(cable))).toEqual(modelo)
  })

  it('a quien solo entiende gzip, gzip; y a quien no entiende nada, el archivo tal cual', async () => {
    const conGzip = comprimirElModelo(pedir('gzip'), servir())
    expect(conGzip.headers.get('Content-Encoding')).toBe('gzip')
    expect(new Uint8Array(gunzipSync(await bytes(conGzip)))).toEqual(modelo)

    const sinNada = comprimirElModelo(pedir(), servir())
    expect(sinNada.headers.get('Content-Encoding')).toBeNull()
    expect(sinNada.headers.get('Content-Length')).toBe(String(modelo.length))
    expect(await bytes(sinNada)).toEqual(modelo)
  })

  it('no pierde la caché privada ni la dependencia de la sesión, y la etiqueta pasa a débil', () => {
    const r = comprimirElModelo(pedir('br'), servir())
    expect(r.headers.get('Cache-Control')).toBe('private, max-age=3600, must-revalidate')
    expect(r.headers.get('Vary')).toBe('Cookie, Accept-Encoding')
    expect(r.headers.get('ETag')).toBe('W/"huella"')
  })

  it('no toca lo que no es un modelo entero: la negativa, el 304, un trozo, una imagen', () => {
    for (const r of [servir({}, 403), servir({}, 304, null), servir({}, 206), servir({ 'Content-Type': 'image/webp' })]) {
      expect(comprimirElModelo(pedir('br'), r)).toBe(r)
    }
  })

  it('lo muy pequeño sale sin comprimir', () => {
    const r = comprimirElModelo(pedir('br'), servir({}, 200, modelo.slice(0, 1000)))
    expect(r.headers.get('Content-Encoding')).toBeNull()
  })

  it('respeta un peso de cero en lo que ofrece el navegador', () => {
    expect(codificacionPara('br;q=0, gzip;q=0.8')).toBe('gzip')
    expect(codificacionPara('identity')).toBeNull()
    expect(codificacionPara(null)).toBeNull()
  })
})
