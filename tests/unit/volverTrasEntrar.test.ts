import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { esDireccionDeDentro, olvidarDonde, recordarDonde, sacarDonde } from '@/lib/volverTrasEntrar'

/**
 * Volver a la ficha después de entrar (D-506). Lo que se vigila sobre todo es lo
 * que NO se acepta: una dirección a la que se manda a alguien recién
 * identificado es el sitio clásico para colar una de fuera.
 */

beforeEach(() => {
  const guardado = new Map<string, string>()
  vi.stubGlobal('window', {
    sessionStorage: {
      getItem: (c: string) => guardado.get(c) ?? null,
      setItem: (c: string, v: string) => void guardado.set(c, v),
      removeItem: (c: string) => void guardado.delete(c),
    },
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('a dónde se puede volver', () => {
  it.each([
    '/biblioteca/12',
    '/biblioteca/12?seccion=3',
    '/tecnica-ao/40?paso=2',
    '/examen-fisico#maniobra-7',
    '/simulador/11',
    '/imagenes',
  ])('a %s, sí', (direccion) => expect(esDireccionDeDentro(direccion)).toBe(true))

  it.each([
    'https://otro.sitio/biblioteca/1',
    '//otro.sitio/biblioteca',
    '/\\otro.sitio',
    '/biblioteca/../admin-panel',
    '/biblioteca//otro.sitio',
    'javascript:alert(1)',
    '/api/salir',
    '/entrar',
    '/bibliotecas-falsas',
    '',
    null,
    42,
  ])('a %s, no', (direccion) => expect(esDireccionDeDentro(direccion)).toBe(false))
})

describe('lo recordado', () => {
  it('se usa una sola vez', () => {
    recordarDonde('/biblioteca/12?seccion=3')
    expect(sacarDonde()).toBe('/biblioteca/12?seccion=3')
    expect(sacarDonde()).toBeNull()
  })

  it('caduca a la hora: en un equipo del servicio ya puede ser otra persona', () => {
    recordarDonde('/biblioteca/12', 0)
    expect(sacarDonde(60 * 60 * 1000 + 1)).toBeNull()
  })

  it('salir lo olvida', () => {
    recordarDonde('/biblioteca/12')
    olvidarDonde()
    expect(sacarDonde()).toBeNull()
  })

  it('no guarda una de fuera ni se cree lo que alguien dejó escrito', () => {
    recordarDonde('//otro.sitio')
    expect(sacarDonde()).toBeNull()
    window.sessionStorage.setItem('traumahub:volver', JSON.stringify({ direccion: '//otro.sitio', ahora: Date.now() }))
    expect(sacarDonde()).toBeNull()
    window.sessionStorage.setItem('traumahub:volver', 'esto no es JSON')
    expect(sacarDonde()).toBeNull()
  })

  it('sin almacenamiento no lanza', () => {
    vi.stubGlobal('window', {
      get sessionStorage() {
        throw new Error('bloqueado')
      },
    })
    expect(() => recordarDonde('/biblioteca/12')).not.toThrow()
    expect(sacarDonde()).toBeNull()
  })
})
