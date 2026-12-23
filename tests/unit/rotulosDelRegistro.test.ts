import { describe, expect, it } from 'vitest'
import { COLECCIONES } from '@/collections'
import { sitioEnPalabras } from '@/app/(frontend)/admin-panel/registro/rotulos'

/**
 * Que ninguna colección salga en el panel con su nombre de la base (D-501).
 *
 * El Resumen y la auditoría de cuentas rotulan cada acto con `sitioEnPalabras`, que ante una colección desconocida
 * devuelve su nombre interno: «modelos-3d», «textos-pagina». No falla, solo se lee mal, así que lo vigila esto.
 */
describe('el sitio de un acto del registro', () => {
  it.each(COLECCIONES.map((c) => c.slug))('«%s» tiene nombre propio', (slug) => {
    expect(sitioEnPalabras(slug)).not.toBe(slug)
  })

  it('sin colección no inventa ninguna', () => {
    expect(sitioEnPalabras('')).toBe('—')
  })
})
