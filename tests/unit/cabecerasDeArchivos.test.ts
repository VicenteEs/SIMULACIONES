import { describe, expect, it } from 'vitest'
import { Medios } from '@/collections/Medios'
import { Modelos3D } from '@/collections/Modelos3D'
import { cacheDeArchivoPrivado } from '@/collections/hooks/cacheDeArchivos'

/**
 * Un archivo subido no ejecuta nada.
 *
 * `medios` admite SVG, y un SVG abierto solo en una pestaña es un documento del
 * origen de la plataforma: sin estas cabeceras, el `<script>` que un editor
 * metiera dentro corría con la sesión de quien lo abriera. El porqué entero, en
 * `src/collections/hooks/cacheDeArchivos.ts`.
 */
describe('las cabeceras de un archivo subido', () => {
  const cabeceras = cacheDeArchivoPrivado({ headers: new Headers() })

  it('lo abren sin guiones y en un origen aparte', () => {
    const csp = cabeceras.get('Content-Security-Policy') ?? ''
    expect(csp).toContain("script-src 'none'")
    expect(csp).toMatch(/(^|;\s*)sandbox(;|$)/)
    // No sustituye a la de `next.config.mjs`, como se creyó hasta O-094: la que
    // llega al navegador es la de la configuración, que se prueba abajo. Esta
    // se queda igual de cerrada, por si Next un día deja pasar la de la ruta.
    expect(csp).toContain("frame-ancestors 'none'")
  })

  it('no dejan que el navegador adivine el tipo', () => {
    expect(cabeceras.get('X-Content-Type-Options')).toBe('nosniff')
  })

  it('siguen siendo privadas: la copia de una persona no se le entrega a otra', () => {
    expect(cabeceras.get('Cache-Control')).toContain('private')
    expect(cabeceras.get('Vary')).toBe('Cookie')
  })

  it('las llevan todas las colecciones que guardan archivos', () => {
    for (const coleccion of [Medios, Modelos3D]) {
      const subida = coleccion.upload as { modifyResponseHeaders?: unknown }
      expect(subida.modifyResponseHeaders, coleccion.slug).toBe(cacheDeArchivoPrivado)
    }
  })
})

/**
 * La CSP que de verdad llega al navegador (O-094, P-018 C1).
 *
 * Next escribe primero las cabeceras de `next.config.mjs` y de las de la ruta
 * copia solo las que todavía no están, así que la CSP de `cacheDeArchivos.ts`
 * se descartaba: en ved, `api/foto-del-equipo` salía con la CSP general, sin
 * `sandbox`. Se prueba la configuración tal cual la carga Next: para cada
 * camino, de las entradas que casan, la última que fija la CSP es la que gana
 * (`resolve-routes.js`, `resHeaders[key] = value`).
 */
describe('la CSP de los archivos en next.config.mjs', async () => {
  const modulo = (await import('../../next.config.mjs')) as { default: unknown }
  const valor = modulo.default
  const config = (typeof valor === 'function' ? await valor('phase-production-server', {}) : valor) as {
    headers: () => Promise<{ source: string; headers: { key: string; value: string }[] }[]>
  }
  const entradas = await config.headers()

  /** Solo las formas que usa la configuración: `/:x*` al final, `:x*` dentro de un nombre, y lo demás literal. */
  const casa = (source: string, camino: string) => {
    const patron = source
      .split(/(\/:[a-z]+\*$|:[a-z]+\*)/i)
      .map((trozo, i) => (i % 2 === 0 ? trozo.replace(/[.+?^${}()|[\]\\]/g, '\\$&') : trozo.startsWith('/') ? '(?:/.*)?' : '.*'))
      .join('')
    return new RegExp(`^${patron}$`).test(camino)
  }
  const cspDe = (camino: string) =>
    entradas
      .filter((e) => casa(e.source, camino))
      .flatMap((e) => e.headers)
      .filter((h) => h.key.toLowerCase() === 'content-security-policy')
      .at(-1)?.value ?? ''

  it.each([
    '/api/medios/file/dibujo.svg',
    '/api/medios-pagina/file/portada-1a2b.webp',
    '/api/modelos-3d/file/placa-gancho-clavicular.glb',
    '/api/pagina/portada-1a2b.webp',
    '/api/foto-del-equipo/3300',
    '/pabellon/sala.glb',
  ])('%s sale sin guiones y en un origen aparte', (camino) => {
    const csp = cspDe(camino)
    expect(csp).toMatch(/(^|;\s*)sandbox(;|$)/)
    expect(csp).toContain("script-src 'none'")
    expect(csp).toContain("frame-ancestors 'none'")
  })

  it.each(['/entrar', '/admin-panel/usuarios', '/api/pdf/patologias/7'])('%s sigue con la general, sin sandbox', (camino) => {
    // Una página con `sandbox` no correría su propio JavaScript, y un PDF con
    // `sandbox` no abre en el visor del navegador.
    const csp = cspDe(camino)
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).not.toContain('sandbox')
  })
})
