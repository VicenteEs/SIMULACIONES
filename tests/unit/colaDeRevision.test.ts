import { describe, it, expect } from 'vitest'
import {
  paginaPedida,
  paginasDe,
  tramosDeLaVista,
  trozosDeLaPagina,
} from '@/app/(frontend)/admin-panel/revision/cola'

/**
 * El reparto de «Por revisar» en páginas (`revision/cola.ts`). Lo que se vigila
 * es que cada fila de la cola caiga en una página y en una sola, en el orden de
 * la bandeja: antes se leían las 1000 primeras y el resto no salía nunca.
 */

describe('los tramos de una vista', () => {
  it('pone lo devuelto delante y, dentro de cada grupo, lo de quien mira antes', () => {
    expect(tramosDeLaVista(['devuelta', 'pendiente', 'en-revision'], false)).toEqual([
      { estados: ['devuelta'], suyas: true },
      { estados: ['devuelta'], suyas: false },
      { estados: ['pendiente', 'en-revision'], suyas: true },
      { estados: ['pendiente', 'en-revision'], suyas: false },
    ])
  })

  it('con «solo las asignadas a mí» se queda con los tramos suyos', () => {
    expect(tramosDeLaVista(['devuelta', 'pendiente', 'en-revision'], true)).toEqual([
      { estados: ['devuelta'], suyas: true },
      { estados: ['pendiente', 'en-revision'], suyas: true },
    ])
  })

  it('una vista de un solo estado tiene dos tramos', () => {
    expect(tramosDeLaVista(['lista'], false)).toEqual([
      { estados: ['lista'], suyas: true },
      { estados: ['lista'], suyas: false },
    ])
  })
})

describe('los trozos de cada página', () => {
  // Cada fila de la vista, en orden, como «tramo:posición».
  const todas = (cuentas: number[]) => cuentas.flatMap((n, t) => Array.from({ length: n }, (_, i) => `${t}:${i}`))
  const deLaPagina = (cuentas: number[], pagina: number, porPagina: number) =>
    trozosDeLaPagina(cuentas, pagina, porPagina).flatMap(({ tramo, desde, cuantas }) =>
      Array.from({ length: cuantas }, (_, i) => `${tramo}:${desde + i}`),
    )

  it.each([
    [[3, 0, 1205, 7], 200],
    [[0, 0, 0, 5], 2],
    [[200, 200], 200],
    [[1, 1, 1, 1], 3],
  ])('con %j y %i por página, cada fila sale una vez y en orden', (cuentas, porPagina) => {
    const total = cuentas.reduce((a, b) => a + b, 0)
    const recorridas = Array.from({ length: paginasDe(total, porPagina) }, (_, i) =>
      deLaPagina(cuentas, i + 1, porPagina),
    )
    expect(recorridas.flat()).toEqual(todas(cuentas))
    for (const pagina of recorridas.slice(0, -1)) expect(pagina).toHaveLength(porPagina)
  })

  it('la página que cruza dos tramos lee el final de uno y el principio del otro', () => {
    expect(trozosDeLaPagina([3, 10], 2, 2)).toEqual([
      { tramo: 0, desde: 2, cuantas: 1 },
      { tramo: 1, desde: 0, cuantas: 1 },
    ])
  })

  it('una página después de la última no trae nada', () => {
    expect(trozosDeLaPagina([5], 4, 2)).toEqual([])
  })
})

describe('la página pedida', () => {
  it('empieza en 1 y se acota a las que hay', () => {
    expect(paginaPedida(undefined, 5)).toBe(1)
    expect(paginaPedida('3', 5)).toBe(3)
    expect(paginaPedida('99', 5)).toBe(5)
    expect(paginaPedida('0', 5)).toBe(1)
    expect(paginaPedida('-2', 5)).toBe(1)
    expect(paginaPedida('dos', 5)).toBe(1)
    // `?pagina=1&pagina=2` llega como lista: se ignora.
    expect(paginaPedida(['1', '2'], 5)).toBe(1)
  })

  it('una vista vacía tiene una página', () => {
    expect(paginasDe(0, 200)).toBe(1)
    expect(paginasDe(200, 200)).toBe(1)
    expect(paginasDe(201, 200)).toBe(2)
  })
})
