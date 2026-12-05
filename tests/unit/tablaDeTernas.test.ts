import { describe, expect, it } from 'vitest'
import { TablaDeTernas } from '@/lib/tablaDeTernas'

describe('la tabla de ternas (D-483)', () => {
  it('numera en el orden en que aparecen, igual que el Map de textos al que reemplaza', () => {
    // Un generador fijo: con Math.random, un fallo de una vez en mil no se podría repetir.
    let s = 7
    const azar = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) % 41) - 20
    const tabla = new TablaDeTernas(20_000)
    const mapa = new Map<string, number>()
    for (let i = 0; i < 20_000; i++) {
      const [x, y, z] = [azar(), azar(), azar()]
      const clave = `${x},${y},${z}`
      if (!mapa.has(clave)) {
        expect(tabla.buscar(x, y, z)).toBe(-1)
        mapa.set(clave, mapa.size)
      }
      expect(tabla.numerar(x, y, z)).toBe(mapa.get(clave))
    }
    expect(tabla.cuantas).toBe(mapa.size)
  })

  it('distingue las grandes que solo difieren más allá de 32 bits: el revoltijo las junta, la comparación no', () => {
    const tabla = new TablaDeTernas(4)
    const a = tabla.numerar(2 ** 32 + 5, 0, 0)
    expect(tabla.numerar(5, 0, 0)).not.toBe(a)
    expect(tabla.numerar(2 ** 32 + 5, 0, 0)).toBe(a)
  })

  it('aguanta llena hasta lo que se le dijo', () => {
    const tabla = new TablaDeTernas(1000)
    for (let i = 0; i < 1000; i++) expect(tabla.numerar(i, -i, i * 3)).toBe(i)
    expect(tabla.buscar(999, -999, 2997)).toBe(999)
  })
})
