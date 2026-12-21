import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { matchHas } from 'next/dist/shared/lib/router/utils/prepare-destination'
import type { RouteHas } from 'next/dist/lib/load-custom-routes'
// `path-to-regexp` va compilado dentro de Next y no trae tipos; es el mismo que usa para casar `source`.
// @ts-expect-error sin declaración de tipos
import { pathToRegexp } from 'next/dist/compiled/path-to-regexp'
import {
  ANFITRION_ABIERTO,
  estaAbiertoABuscadores,
  mapaDelSitio,
  metadatosDeLaPagina,
  ORIGEN_ABIERTO,
  PAGINAS_ABIERTAS,
  robotsDelServidor,
  RUTAS_FUERA_DEL_RASTREO,
  TEXTOS_DE_LAS_PAGINAS,
} from '@/lib/buscadores'

/**
 * Qué ve un buscador (D-474, P-019 E5).
 *
 * Lo que se cuida es más lo que sigue cerrado que lo que se abre: la apertura
 * son dos páginas en un solo nombre, y un error en estas reglas dejaría a la
 * vista lo privado. Por eso casi cada prueba mira los dos lados.
 */

describe('qué nombre de servidor se abre', () => {
  it('solo traumahub.cl, con o sin puerto y sin importar mayúsculas', () => {
    expect(estaAbiertoABuscadores('traumahub.cl', undefined)).toBe(true)
    expect(estaAbiertoABuscadores('TraumaHub.CL', undefined)).toBe(true)
    expect(estaAbiertoABuscadores('traumahub.cl:443', undefined)).toBe(true)
  })

  it.each([
    ['www', 'www.traumahub.cl'],
    ['una institución', 'uchile.traumahub.cl'],
    ['un subdominio de dos niveles', 'a.b.traumahub.cl'],
    ['un nombre que lo contiene', 'traumahub.cl.otro.sitio'],
    ['un nombre que lo termina igual', 'eltraumahub.cl'],
    ['ved', 'ved.tail1234.ts.net'],
    ['localhost', 'localhost:3000'],
    ['la IP', '195.26.240.163'],
    ['una subcadena con barra', 'traumahub.cl/planes'],
  ])('%s sigue cerrado', (_quien, anfitrion) => {
    expect(estaAbiertoABuscadores(anfitrion, undefined)).toBe(false)
  })

  it('sin anfitrión, cerrado', () => {
    expect(estaAbiertoABuscadores(null, undefined)).toBe(false)
    expect(estaAbiertoABuscadores(undefined, undefined)).toBe(false)
    expect(estaAbiertoABuscadores('', undefined)).toBe(false)
  })

  it('un servidor declarado de pruebas no se abre ni llevando el nombre de producción', () => {
    expect(estaAbiertoABuscadores('traumahub.cl', 'https://traumahub.cl')).toBe(false)
    // Un valor raro también lo marca (D-385): la variable puesta es la intención.
    expect(estaAbiertoABuscadores('traumahub.cl', 'si')).toBe(false)
    // Apagada, como si no estuviera.
    expect(estaAbiertoABuscadores('traumahub.cl', 'no')).toBe(true)
    expect(estaAbiertoABuscadores('traumahub.cl', '')).toBe(true)
  })
})

describe('robots.txt', () => {
  it('cerrado prohíbe todo y no enlaza ningún mapa', () => {
    const robots = robotsDelServidor(false)
    expect(robots.rules).toEqual({ userAgent: '*', disallow: '/' })
    expect(robots.sitemap).toBeUndefined()
  })

  it('abierto permite las dos páginas, deja fuera lo que no se rastrea y enlaza el mapa', () => {
    const robots = robotsDelServidor(true)
    const regla = Array.isArray(robots.rules) ? robots.rules[0] : robots.rules
    expect(regla.userAgent).toBe('*')
    expect(regla.allow).toEqual(['/', '/planes'])
    expect(regla.disallow).toEqual(['/api', '/admin', '/admin-panel'])
    expect(String(robots.sitemap)).toMatch(new RegExp(`^${ORIGEN_ABIERTO}/.*sitemap\\.xml$`))
  })

  it('no nombra ninguna otra ruta, ni siquiera para permitirla', () => {
    const regla = robotsDelServidor(true).rules
    const lista = Array.isArray(regla) ? regla[0] : regla
    const permitidas = [lista.allow ?? []].flat()
    expect(permitidas).toEqual([...PAGINAS_ABIERTAS])
    for (const privada of ['/entrar', '/registro', '/simulador', '/biblioteca', '/examen-fisico', '/tecnica-ao']) {
      expect(permitidas).not.toContain(privada)
    }
  })

  it('lo que se queda fuera del rastreo incluye la API y las dos administraciones', () => {
    expect([...RUTAS_FUERA_DEL_RASTREO]).toEqual(['/api', '/admin', '/admin-panel'])
  })
})

describe('el mapa del sitio', () => {
  it('abierto lista las dos páginas y ninguna más', () => {
    const urls = mapaDelSitio(true).map((entrada) => entrada.url)
    expect(urls).toHaveLength(2)
    expect(urls[0]).toMatch(new RegExp(`^${ORIGEN_ABIERTO}/$`))
    expect(urls[1]).toMatch(new RegExp(`^${ORIGEN_ABIERTO}/(.*/)?planes$`))
  })

  it('no inventa una fecha de modificación', () => {
    for (const entrada of mapaDelSitio(true)) expect(entrada).not.toHaveProperty('lastModified')
  })

  it('cerrado, vacío', () => {
    expect(mapaDelSitio(false)).toEqual([])
  })
})

describe('los metadatos de las dos páginas', () => {
  it.each(PAGINAS_ABIERTAS)('%s: título y descripción propios en cualquier servidor', (pagina) => {
    for (const abierto of [true, false]) {
      const meta = metadatosDeLaPagina(pagina, abierto)
      expect(meta.title).toBe(TEXTOS_DE_LAS_PAGINAS[pagina].titulo)
      expect(meta.description).toBe(TEXTOS_DE_LAS_PAGINAS[pagina].descripcion)
    }
  })

  it('las dos páginas no comparten ni el título ni la descripción', () => {
    expect(TEXTOS_DE_LAS_PAGINAS['/'].titulo).not.toBe(TEXTOS_DE_LAS_PAGINAS['/planes'].titulo)
    expect(TEXTOS_DE_LAS_PAGINAS['/'].descripcion).not.toBe(TEXTOS_DE_LAS_PAGINAS['/planes'].descripcion)
  })

  it('caben en lo que un buscador enseña: título hasta 60 y descripción hasta 160', () => {
    for (const { titulo, descripcion } of Object.values(TEXTOS_DE_LAS_PAGINAS)) {
      expect(titulo.length).toBeLessThanOrEqual(60)
      expect(descripcion.length).toBeLessThanOrEqual(160)
    }
  })

  it.each(PAGINAS_ABIERTAS)('%s: abierto se indexa, con su canónica y la base del origen', (pagina) => {
    const meta = metadatosDeLaPagina(pagina, true)
    expect(meta.robots).toEqual({ index: true, follow: true })
    expect(String(meta.metadataBase)).toBe(`${ORIGEN_ABIERTO}/`)
    expect(String((meta.alternates as { canonical: string }).canonical)).toMatch(pagina === '/' ? /^\/$/ : /planes$/)
  })

  it.each(PAGINAS_ABIERTAS)('%s: cerrado no dice nada de robots y hereda el noindex de la plantilla', (pagina) => {
    const meta = metadatosDeLaPagina(pagina, false)
    expect(meta.robots).toBeUndefined()
    // Sin canónica ni base fuera de traumahub.cl: apuntar ved hacia producción
    // diría que ved es una copia suya.
    expect(meta.alternates).toBeUndefined()
    expect(meta.metadataBase).toBeUndefined()
  })

  it('la plantilla sigue cerrada por omisión', () => {
    const plantilla = readFileSync('src/app/(frontend)/layout.tsx', 'utf8')
    expect(plantilla).toMatch(/robots:\s*\{\s*index:\s*false,\s*follow:\s*false\s*\}/)
  })

  it('el público de planes y portada no contiene el nombre de ninguna ficha ni pantalla privada', () => {
    const texto = JSON.stringify(TEXTOS_DE_LAS_PAGINAS).toLowerCase()
    for (const palabra of ['entrar', 'registro', 'contraseña', 'admin']) expect(texto).not.toContain(palabra)
  })
})

describe('el robots.txt de antes ya no está', () => {
  it('public/robots.txt no existe: Next no deja convivir un archivo con la ruta', () => {
    expect(existsSync('public/robots.txt')).toBe(false)
  })
})

/**
 * La cabecera `X-Robots-Tag` tal cual la evalúa Next: el camino con el mismo
 * `path-to-regexp` y el nombre con su propio `matchHas`, que es el que lee
 * `Host`, le quita el puerto y exige coincidencia entera. Así la prueba falla si
 * la configuración deja de significar lo que dice.
 */
describe('la cabecera X-Robots-Tag de next.config.mjs', async () => {
  type Condicion = RouteHas
  type Entrada = {
    source: string
    has?: Condicion[]
    missing?: Condicion[]
    headers: { key: string; value: string }[]
  }
  const modulo = (await import('../../next.config.mjs')) as { default: unknown }
  const valor = modulo.default
  const config = (typeof valor === 'function' ? await valor('phase-production-server', {}) : valor) as {
    headers: () => Promise<Entrada[]>
  }
  const entradas = await config.headers()

  /** Los valores de `X-Robots-Tag` que le llegarían a una petición, en el orden en que Next los escribe. */
  const robotsDe = (camino: string, anfitrion: string) =>
    entradas
      .filter((entrada) => pathToRegexp(entrada.source).test(camino))
      .filter((entrada) => {
        const peticion = { headers: { host: anfitrion }, cookies: {} } as never
        return matchHas(peticion, {}, entrada.has, entrada.missing) !== false
      })
      .flatMap((entrada) => entrada.headers)
      .filter((cabecera) => cabecera.key.toLowerCase() === 'x-robots-tag')
      .map((cabecera) => cabecera.value)

  it.each(['/', '/planes'])('%s sale abierta en traumahub.cl, sin la cabecera', (camino) => {
    expect(robotsDe(camino, 'traumahub.cl')).toEqual([])
    expect(robotsDe(camino, 'TraumaHub.cl:443')).toEqual([])
  })

  it.each([
    '/entrar',
    '/registro',
    '/clave',
    '/simulador/2837',
    '/biblioteca',
    '/examen-fisico',
    '/tecnica-ao',
    '/admin-panel',
    '/admin-panel/usuarios',
    '/admin',
    '/api/pagina/portada.webp',
    '/api/foto-del-equipo/3300',
    '/planes/otra-cosa',
    '/planesx',
    '/planes/2',
    // Lo apartado mientras el inicio está en mantenimiento (D-490, D-491).
    '/portada',
    '/portada/planes',
    '/robots.txt',
    '/sitemap.xml',
  ])('%s sigue con noindex en traumahub.cl, exactamente una vez', (camino) => {
    expect(robotsDe(camino, 'traumahub.cl')).toEqual(['noindex, nofollow'])
  })

  it.each([
    ['ved', 'ved.tail1234.ts.net'],
    ['una institución', 'uchile.traumahub.cl'],
    ['www', 'www.traumahub.cl'],
    ['la IP', '195.26.240.163'],
    ['localhost', 'localhost:3000'],
    ['un nombre que lo contiene', 'traumahub.cl.otro.sitio'],
  ])('%s: todo con noindex, también la portada y planes, exactamente una vez', (_quien, anfitrion) => {
    for (const camino of ['/', '/planes', '/entrar', '/simulador/2837', '/api/pagina/x.webp']) {
      expect(robotsDe(camino, anfitrion), `${anfitrion}${camino}`).toEqual(['noindex, nofollow'])
    }
  })

  it('la entrada general ya no lleva X-Robots-Tag, y la prueba de nombres usa el mismo que ANFITRION_ABIERTO', () => {
    const general = entradas.find((entrada) => entrada.source === '/:path*' && !entrada.has && !entrada.missing)
    expect(general).toBeDefined()
    expect(general?.headers.some((cabecera) => cabecera.key.toLowerCase() === 'x-robots-tag')).toBe(false)
    const dichoPorLaConfiguracion = entradas
      .flatMap((entrada) => [...(entrada.has ?? []), ...(entrada.missing ?? [])])
      .filter((condicion) => condicion.type === 'host')
      .map((condicion) => condicion.value)
    expect(new Set(dichoPorLaConfiguracion)).toEqual(new Set([ANFITRION_ABIERTO.replace(/\./g, '\\.')]))
  })
})
