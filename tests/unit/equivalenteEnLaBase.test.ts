import { describe, expect, it } from 'vitest'
import { casoParaLaConsola, conTodaLaMesa } from '@/lib/casoQuirurgico'
import { conLosModelosDeLaBase, equivalentesQueFaltan, slugEquivalente } from '@/lib/equivalenteEnLaBase'
import { INSTRUMENTAL_BASE } from '@/lib/instrumental'

/**
 * D-428: el traumatólogo cogía «Pinza de reducción» de la mesa y leía «Modelo no disponible». Era una de las trece filas
 * que `scripts/caso-de-prueba.ts` creó antes del catálogo base, sin `slug` y sin modelo, y que siguen en ved y en Contabo.
 */

/** Los nombres de esas trece filas, tal como están en `scripts/caso-de-prueba.ts`. */
const VIEJOS: Readonly<Record<string, string | null>> = {
  'Bisturí N°10 (piel)': 'bisturi-piel-n22',
  'Bisturí profundo (fascia)': 'bisturi-profundo-n15',
  'Separador de Farabeuf': 'separador-farabeuf',
  'Separador de Hohmann': 'separador-hohmann',
  'Pinza de reducción': 'pinza-reduccion-puntas',
  'Punzón de entrada': 'punzon-iniciador',
  'Guía endomedular': 'guia-punta-oliva',
  'Fresa flexible': 'fresa-flexible',
  // Hasta P-017 E9 la base no traía impactador, y prestarle el martillo habría cambiado lo que hace. Ahora lo trae.
  'Impactador de clavo': 'impactador-clavo',
  'Atornillador de bloqueo': 'destornillador-stardrive-t25',
  'Pinza de disección': 'pinza-diseccion-con-dientes',
  'Porta-agujas': 'portaagujas-mayo-hegar',
  'Tijera de Mayo': 'tijera-mayo',
}

const SLUGS_DE_LA_BASE = new Set(INSTRUMENTAL_BASE.map((b) => b.slug))

describe('el equivalente de cada instrumento viejo', () => {
  for (const [nombre, esperado] of Object.entries(VIEJOS)) {
    it(`«${nombre}» → ${esperado ?? 'ninguno'}`, () => {
      expect(slugEquivalente({ nombre })).toBe(esperado)
      // Un equivalente que la base no tiene sería un modelo que no llega nunca.
      if (esperado) expect(SLUGS_DE_LA_BASE.has(esperado)).toBe(true)
    })
  }

  it('el periostótomo de Farabeuf no es el separador, y la pinza de reducción con bola no es la de puntas', () => {
    expect(slugEquivalente({ nombre: 'Periostótomo de Farabeuf' })).toBe('periostotomo-farabeuf')
    expect(slugEquivalente({ nombre: 'Pinza de reducción con bola' })).toBe('pinza-reduccion-bola')
    expect(slugEquivalente({ nombre: 'Pinza de disección sin dientes' })).toBe('pinza-diseccion-sin-dientes')
  })

  it('el que ya tiene `slug` es él mismo, sea de la base o propio, y un nombre que no dice nada no tiene equivalente', () => {
    expect(slugEquivalente({ slug: 'separador-hohmann', nombre: 'Separador de Hohmann' })).toBeNull()
    expect(slugEquivalente({ slug: 'mi-separador', nombre: 'Separador de Hohmann' })).toBeNull()
    expect(slugEquivalente({ nombre: 'Cosa rara' })).toBeNull()
    expect(slugEquivalente({ nombre: '' })).toBeNull()
  })
})

describe('el modelo prestado', () => {
  const modelo = { id: 9, url: '/media/pinza-puntas.glb' }
  const base = { id: 100, slug: 'pinza-reduccion-puntas', nombre: 'Pinza de reducción con puntas', modelo, ajustes: { escala: 2 } }
  const vieja = { id: 5, nombre: 'Pinza de reducción', modelo: null }

  it('se piden al catálogo solo los equivalentes que faltan', () => {
    const documento = { instrumental: [vieja], pasos: [{ instrumento: { id: 6, nombre: 'Separador de Hohmann' } }] }
    expect(equivalentesQueFaltan(documento).sort()).toEqual(['pinza-reduccion-puntas', 'separador-hohmann'])
    // La mesa completa ya trae la pinza de la base.
    expect(equivalentesQueFaltan(documento, [base])).toEqual(['separador-hohmann'])
    // Uno que ya trae modelo no pide nada.
    expect(equivalentesQueFaltan({ instrumental: [{ ...vieja, modelo: { url: '/media/propio.glb' } }] })).toEqual([])
  })

  it('la fila vieja toma el modelo y el `slug` de su equivalente sin perder su id ni su nombre, y no se muta nada', () => {
    const documento = { instrumental: [vieja], pasos: [{ titulo: 'Reducir', instrumento: vieja }] }
    const copia = structuredClone(documento)
    const vestido = conLosModelosDeLaBase(documento, [base]) as { instrumental: Record<string, unknown>[]; pasos: { instrumento: Record<string, unknown> }[] }
    expect(documento).toEqual(copia)
    for (const i of [vestido.instrumental[0], vestido.pasos[0].instrumento]) {
      expect(i).toMatchObject({ id: 5, nombre: 'Pinza de reducción', __slugEquivalente: 'pinza-reduccion-puntas', modelo, ajustes: { escala: 2 } })
      expect(i.slug).toBeUndefined()
    }
  })

  it('en la consola, la fila vieja hace lo de su equivalente y la mesa no la trae dos veces', () => {
    const documento = {
      nombre: 'Caso',
      pasos: [{ titulo: 'Reducir', objetivo: 'reduccion', instrumento: vieja }],
    }
    const mesa = [base, { id: 101, slug: 'separador-hohmann', nombre: 'Separador de Hohmann', modelo: { url: '/media/hohmann.glb' } }]
    const caso = casoParaLaConsola(conLosModelosDeLaBase(conTodaLaMesa(documento, mesa), mesa))
    const pinzas = caso.instrumental.filter((i) => i.slug === 'pinza-reduccion-puntas')
    // Manda lo que el paso pide: se queda la vieja, que es la que se califica por su id.
    expect(pinzas.map((i) => i.id)).toEqual(['5'])
    // Con el modelo de la base: lo que antes era «Modelo no disponible».
    expect(pinzas[0].modeloUrl).toContain('pinza-puntas.glb')
    expect(pinzas[0].slugPrestado).toBe(true)
    expect(caso.instrumental.some((i) => i.slug === 'separador-hohmann')).toBe(true)
  })
})
