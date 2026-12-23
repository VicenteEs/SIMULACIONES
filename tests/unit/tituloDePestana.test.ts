import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { tituloDePestana } from '@/lib/tituloDePestana'

/**
 * Que cada pantalla tenga su nombre en la pestaña del navegador (D-502).
 *
 * Una página sin título no falla: hereda el de la plantilla, y todas las de dentro se llamaban igual. Por eso se mira en
 * el código que cada una ponga el suyo.
 */
const RAIZ = join(process.cwd(), 'src', 'app', '(frontend)')

const paginas = readdirSync(RAIZ, { recursive: true, encoding: 'utf8' })
  .filter((ruta) => /(^|[\\/])page\.tsx$/.test(ruta))
  .map((ruta) => join(RAIZ, ruta))

/** `/admin` solo redirige al panel (D-038): no llega a pintarse nunca. */
const SIN_PANTALLA = new Set(['admin/[[...resto]]/page.tsx'])

describe('el título de la pestaña', () => {
  it('encuentra las páginas', () => {
    expect(paginas.length).toBeGreaterThan(40)
  })

  it.each(paginas.map((p) => relative(RAIZ, p).replaceAll('\\', '/')).filter((p) => !SIN_PANTALLA.has(p)))(
    '%s pone el suyo',
    (pagina) => {
      const codigo = readFileSync(join(RAIZ, pagina), 'utf8')
      expect(codigo).toMatch(/export (const metadata\b|async function generateMetadata\b)/)
    },
  )

  it('lo propio va primero, y el panel se dice', () => {
    expect(tituloDePestana('Técnica AO')).toEqual({ title: 'Técnica AO · TraumaHub' })
    expect(tituloDePestana('Uso', 'panel')).toEqual({ title: 'Uso · Panel · TraumaHub' })
  })
})
