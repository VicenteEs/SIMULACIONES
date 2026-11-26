import { describe, expect, it } from 'vitest'
import {
  CORRIMIENTO_SIN_SUJETAR_MM,
  alSoltarLaPinza,
  alambreCruzaElFoco,
  buscarLaApertura,
  cerrarLaWeber,
  corrimientoDeLaPlacaAlPerforar,
  empujarConLaBola,
  porQueNoSeMueve,
  type V3,
} from '@/lib/pinzasDeReduccion'

/**
 * Lo que hace cada pinza de reducción (P-017 E13): la Weber aprieta a lo largo de la línea entre sus puntas y sostiene; la de bola
 * solo empuja; la Verbrugge evita que la placa se corra; y al soltar una pinza, la reducción se pierde si nada más la sostiene.
 */

const cerca = (a: V3, b: V3) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 9))

describe('la Weber aprieta a lo largo de su línea', () => {
  it('cierra una diástasis a lo largo de su línea y deja lo demás', () => {
    // El trozo está 4 mm lejos de la otra punta (que queda en −Y) y 2 mm de lado, en X; la pinza tira hacia −Y.
    const c = cerrarLaWeber([2, 4, 0], [0, -1, 0])
    cerca(c.residuoMm, [2, 0, 0])
    expect(c.cerradoMm).toBeCloseTo(4, 9)
    expect(c.texto).toContain('cerró 4,0 mm')
    expect(c.texto).toContain('Quedan 2,0 mm fuera de su línea')
  })

  it('perpendicular a un desplazamiento de través, lo corrige entero y no dice que quede nada', () => {
    const c = cerrarLaWeber([0, 0, -3], [0, 0, 5])
    cerca(c.residuoMm, [0, 0, 0])
    expect(c.texto).not.toContain('Quedan')
  })

  it('en una línea oblicua, cierra solo su componente', () => {
    const u: V3 = [Math.SQRT1_2, Math.SQRT1_2, 0]
    const c = cerrarLaWeber([-3, -3, 1], u)
    cerca(c.residuoMm, [0, 0, 1])
    expect(c.cerradoMm).toBeCloseTo(3 * Math.SQRT2, 9)
  })

  it('no separa: con el trozo metido hacia la otra punta, no lo mueve y lo dice', () => {
    const c = cerrarLaWeber([0, -2, 0], [0, -1, 0])
    cerca(c.residuoMm, [0, -2, 0])
    expect(c.cerradoMm).toBe(0)
    expect(c.texto).toContain('aprieta, no separa')
  })

  it('reducido ya, la cierra sin mover nada; con las puntas en el mismo sitio, no tiene línea', () => {
    expect(cerrarLaWeber([0, 0, 0], [1, 0, 0]).texto).toContain('no había separación')
    expect(cerrarLaWeber([1, 2, 3], [0, 0, 0]).cerradoMm).toBe(0)
  })
})

describe('la de bola solo empuja', () => {
  it('de lo pedido queda lo que empuja hacia dentro', () => {
    const e = empujarConLaBola([3, 1, 0], [1, 0, 0])
    cerca(e.movimientoMm, [3, 0, 0])
    expect(e.perdidoMm).toBeCloseTo(1, 9)
  })

  it('no tira: hacia fuera no se mueve nada', () => {
    const e = empujarConLaBola([-2, 0, 0], [1, 0, 0])
    cerca(e.movimientoMm, [0, 0, 0])
    expect(e.perdidoMm).toBeCloseTo(2, 9)
  })
})

describe('al soltar una pinza', () => {
  it('sin nada que la sostenga, la reducción se pierde', () => {
    const r = alSoltarLaPinza({ otrasPinzasCerradas: 0, alambresQueCruzan: 0, focoBloqueado: false })
    expect(r.sePierde).toBe(true)
    expect(r.texto).toContain('vuelve a donde estaba')
  })

  it('una aguja que cruza el foco, otra pinza o la fijación la sostienen', () => {
    expect(alSoltarLaPinza({ otrasPinzasCerradas: 0, alambresQueCruzan: 1, focoBloqueado: false })).toMatchObject({ sePierde: false })
    expect(alSoltarLaPinza({ otrasPinzasCerradas: 1, alambresQueCruzan: 0, focoBloqueado: false })).toMatchObject({ sePierde: false })
    const fijado = alSoltarLaPinza({ otrasPinzasCerradas: 0, alambresQueCruzan: 0, focoBloqueado: true })
    expect(fijado.sePierde).toBe(false)
    expect(fijado.texto).toContain('la fijación ya sostiene')
  })

  it('la aguja sostiene pero no comprime, y se dice', () => {
    expect(alSoltarLaPinza({ otrasPinzasCerradas: 0, alambresQueCruzan: 2, focoBloqueado: false }).texto).toContain('no comprime')
  })
})

describe('la placa al perforar el primer agujero', () => {
  it('sin sujetar y sin tornillos, se corre y se dice', () => {
    const r = corrimientoDeLaPlacaAlPerforar({ sujetaConVerbrugge: false, tornillosEnLaPlaca: 0, yaSeCorrio: false })
    expect(r.mm).toBe(CORRIMIENTO_SIN_SUJETAR_MM)
    expect(r.texto).toContain('se corrió 2,0 mm')
  })

  it('con la Verbrugge, con un tornillo puesto o después de haberse corrido, no', () => {
    expect(corrimientoDeLaPlacaAlPerforar({ sujetaConVerbrugge: true, tornillosEnLaPlaca: 0, yaSeCorrio: false })).toEqual({ mm: 0, texto: null })
    expect(corrimientoDeLaPlacaAlPerforar({ sujetaConVerbrugge: false, tornillosEnLaPlaca: 1, yaSeCorrio: false }).mm).toBe(0)
    expect(corrimientoDeLaPlacaAlPerforar({ sujetaConVerbrugge: false, tornillosEnLaPlaca: 0, yaSeCorrio: true }).mm).toBe(0)
  })
})

describe('la aguja de Kirschner y lo que no se deja mover', () => {
  it('cruza el foco si atraviesa dos trozos distintos', () => {
    expect(alambreCruzaElFoco(['proximal', 'proximal'])).toBe(false)
    expect(alambreCruzaElFoco(['proximal', 'distal'])).toBe(true)
    expect(alambreCruzaElFoco([])).toBe(false)
  })

  it('la Weber cerrada y la aguja dicen por qué el trozo no se mueve; sin ellas, se mueve', () => {
    expect(porQueNoSeMueve({ weberCerrada: true, alambresQueCruzan: 0 })).toContain('suéltela')
    expect(porQueNoSeMueve({ weberCerrada: false, alambresQueCruzan: 1 })).toContain('quítela')
    expect(porQueNoSeMueve({ weberCerrada: false, alambresQueCruzan: 0 })).toBeNull()
  })
})

describe('la apertura que abarca una separación', () => {
  // La Weber de Blender: las puntas a 2 · 64 · sen(θ/2) mm.
  const weber = (g: number) => 2 * 64 * Math.sin((g * Math.PI) / 360)

  it('encuentra los grados que dejan las puntas a la distancia pedida', () => {
    const r = buscarLaApertura(28, weber, 44)
    expect(r.alcanza).toBe(true)
    expect(weber(r.grados)).toBeCloseTo(28, 6)
  })

  it('cerrada si no hay nada que abarcar; abierta del todo y sin alcanzar si es demasiado', () => {
    expect(buscarLaApertura(0, weber, 44)).toEqual({ grados: 0, alcanza: true })
    expect(buscarLaApertura(80, weber, 44)).toEqual({ grados: 44, alcanza: false })
  })
})
