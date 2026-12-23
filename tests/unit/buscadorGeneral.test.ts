import { describe, expect, it } from 'vitest'
import { buscarEnElIndice, palabrasDeLaBusqueda, prepararIndice, type EntradaDelIndice } from '@/lib/buscadorGeneral'

/** El buscador de toda la plataforma (D-503): qué encuentra y en qué orden. */
const entrada = (id: string, titulo: string, resto: Partial<EntradaDelIndice> = {}): EntradaDelIndice => ({
  modulo: 'patologias',
  id,
  titulo,
  detalle: '',
  codigo: '',
  borrador: false,
  ...resto,
})

const INDICE = prepararIndice([
  entrada('1', 'Fractura del radio distal', { codigo: '2R3', detalle: 'Muñeca y mano · Colles, Smith y Barton' }),
  entrada('2', 'Fractura de la diáfisis de la tibia', { codigo: '42-A2', detalle: 'Pierna' }),
  entrada('3', 'Lesión del ligamento cruzado anterior', { detalle: 'Rodilla' }),
  entrada('4', 'Prueba de Lachman', { modulo: 'maniobras', detalle: 'Rodilla · Integridad del LCA' }),
  entrada('5', 'Placa volar en fractura de radio', { modulo: 'casos-ao', codigo: '2R3C2' }),
  entrada('6', 'Clavo endomedular de tibia', { modulo: 'casos-ao', codigo: '42A2' }),
])

const ids = (texto: string) => buscarEnElIndice(INDICE, texto).map((e) => e.id)

describe('buscarEnElIndice', () => {
  it('sin nada escrito no devuelve nada', () => {
    expect(ids('')).toEqual([])
    expect(ids('   ')).toEqual([])
  })

  it('no distingue tildes ni mayúsculas', () => {
    expect(ids('DIAFISIS')).toEqual(['2'])
  })

  it('las palabras valen en cualquier orden y sin los artículos', () => {
    expect(ids('radio fractura')).toEqual(['1', '5'])
    expect(ids('fractura de radio')).toEqual(['1', '5'])
    expect(ids('ligamento de la rodilla')).toEqual(['3'])
  })

  it('el plural encuentra el singular', () => {
    expect(ids('fracturas de tibia')).toEqual(['2'])
    expect(ids('lesiones')).toEqual(['3'])
  })

  it('un código AO se encuentra con guiones, con espacios o sin nada', () => {
    for (const escrito of ['42-A2', '42a2', '42 A2', '42.A2']) expect(ids(escrito)).toEqual(['2', '6'])
    expect(ids('2r3')).toEqual(['1', '5'])
  })

  it('los que casan por el título van antes que los que casan por el segmento', () => {
    const indice = prepararIndice([
      entrada('a', 'Rotura meniscal', { detalle: 'Rodilla' }),
      entrada('b', 'Luxación de rodilla'),
      entrada('c', 'Rodilla del saltador'),
    ])
    expect(buscarEnElIndice(indice, 'rodilla').map((e) => e.id)).toEqual(['c', 'b', 'a'])
  })

  it('lo que no está, no sale', () => {
    expect(ids('escafoides')).toEqual([])
    expect(ids('radio rodilla')).toEqual([])
  })
})

describe('palabrasDeLaBusqueda', () => {
  it('si todo lo escrito son palabras vacías, se buscan tal cual', () => {
    expect(palabrasDeLaBusqueda('la')).toEqual(['la'])
  })

  it('las siglas cortas no pierden la ese', () => {
    expect(palabrasDeLaBusqueda('lcas')).toEqual(['lcas'])
  })
})
