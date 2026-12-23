import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CAMPO_DE_LA_VISTA, FICHAS_POR_TANDA, TOPE_DEL_LISTADO, vistaGuardada } from '@/lib/listadosDeModulo'

/**
 * Los listados de los módulos: que no se corten callados y que al volver de una
 * ficha estén como se dejaron (D-498).
 */

const con = (vista: unknown) => ({ __NA: true, [CAMPO_DE_LA_VISTA]: vista })

describe('la vista guardada en el historial', () => {
  it('vuelve con sus filtros y sus tarjetas', () => {
    expect(vistaGuardada(con({ filtros: { segmento: 'Rodilla', busca: 'menisco' }, mostradas: 96 }))).toEqual({
      filtros: { segmento: 'Rodilla', busca: 'menisco' },
      mostradas: 96,
    })
  })

  it('sin nada guardado, o con algo que no es una vista, no hay vista', () => {
    for (const estado of [null, undefined, 'texto', {}, con(null), con('x'), con({}), con({ filtros: [] })]) {
      expect(vistaGuardada(estado)).toBeNull()
    }
  })

  // El objeto sobrevive a un despliegue: la pestaña abierta trae lo que guardó la versión anterior.
  it('no se fía de los valores: ni filtros que no son texto ni un número de tarjetas imposible', () => {
    expect(vistaGuardada(con({ filtros: { segmento: 'Codo', tipo: 7, x: null }, mostradas: 'muchas' }))).toEqual({
      filtros: { segmento: 'Codo' },
      mostradas: FICHAS_POR_TANDA,
    })
    expect(vistaGuardada(con({ filtros: {}, mostradas: 1e9 }))?.mostradas).toBe(TOPE_DEL_LISTADO)
    expect(vistaGuardada(con({ filtros: {}, mostradas: -3 }))?.mostradas).toBe(FICHAS_POR_TANDA)
    expect(vistaGuardada(con({ filtros: {}, mostradas: Number.NaN }))?.mostradas).toBe(FICHAS_POR_TANDA)
  })
})

describe('ningún listado se corta callado', () => {
  // Se lee el código porque la falla no da error: con 1.773 fichas y un tope de 500, la página se veía bien y mentía.
  it.each(['biblioteca', 'tecnica-ao', 'imagenes', 'simulador', 'examen-fisico'])('%s avisa si no trae todas', (modulo) => {
    const codigo = readFileSync(join(__dirname, '../../src/app/(frontend)', modulo, 'page.tsx'), 'utf8')
    expect(codigo).toContain('<AvisoDeListadoCortado')
    expect(codigo).toMatch(/limit: TOPE_DE(L_LISTADO|_MANIOBRAS)/)
  })
})
