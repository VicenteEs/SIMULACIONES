import { describe, expect, it } from 'vitest'
import type { Payload } from 'payload'
import { delMismoSegmento } from '@/lib/delMismoSegmento'

/**
 * «Continúe con»: de una ficha, a la técnica y al caso del mismo segmento.
 *
 * La base compara letras y no códigos, así que la consulta tiene que pedir todas
 * las maneras de escribir el segmento: con «23» a secas, una técnica de «2R3» no
 * aparecía nunca y la ficha se quedaba sin su enlace en silencio (D-500).
 */

const ADMIN = { id: '1', rol: 'admin', activo: true }

/** Una base de mentira que filtra como la de verdad: por «contiene», sin distinguir mayúsculas. */
function baseCon(tecnicas: { id: number; titulo: string; codigo: string }[]) {
  return {
    find: async ({ collection, where }: { collection: string; where?: { or: { codigo: { contains: string } }[] } }) => {
      if (collection !== 'casos-ao') return { docs: [] }
      const formas = where!.or.map((c) => c.codigo.contains.toLowerCase())
      return { docs: tecnicas.filter((t) => formas.some((f) => t.codigo.toLowerCase().includes(f))) }
    },
  } as unknown as Payload
}

const TECNICAS = [
  { id: 1, titulo: 'Placa volar', codigo: '2R3-C1' },
  { id: 2, titulo: 'Fijador de muñeca', codigo: '23-A2' },
  { id: 3, titulo: 'Cerclaje de olécranon', codigo: '2U1-B1' },
  { id: 4, titulo: 'Clavo de tibia', codigo: '42-A2' },
  { id: 5, titulo: 'Placa de peroné', codigo: '4F2-A2' },
]

async function titulos(codigo: string) {
  const { tecnicas } = await delMismoSegmento(baseCon(TECNICAS), ADMIN, [], codigo, { modulos: ['casos-ao'] })
  return tecnicas.map((t) => t.titulo)
}

describe('las técnicas del mismo segmento', () => {
  it('un radio distal encuentra las suyas, con el código nuevo y con el viejo', async () => {
    expect(await titulos('2R3')).toEqual(['Placa volar', 'Fijador de muñeca'])
    expect(await titulos('23')).toEqual(['Placa volar', 'Fijador de muñeca'])
  })

  it('primero la de código idéntico', async () => {
    expect(await titulos('23-A2')).toEqual(['Fijador de muñeca', 'Placa volar'])
  })

  it('el peroné no ofrece el clavo de tibia, ni al revés', async () => {
    expect(await titulos('4F2')).toEqual(['Placa de peroné'])
    expect(await titulos('42-A2')).toEqual(['Clavo de tibia'])
  })

  it('sin código no pregunta nada', async () => {
    expect(await titulos('sin clasificar')).toEqual([])
  })
})
