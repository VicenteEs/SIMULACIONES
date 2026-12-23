import { describe, it, expect, vi } from 'vitest'
import type { Payload } from 'payload'
import { claveDeFicha, leerTitulosDeFichas } from '@/app/(frontend)/admin-panel/titulosDeFichas'

/**
 * Una fila mala no deja sin títulos al resto del módulo (D-496).
 *
 * `documentoId` es texto libre en `actividad` y `comentarios`, y una cuenta de
 * lector puede escribir una fila por la API con «abc». Los títulos se buscan
 * con un solo `id in (…)` por módulo, y PostgreSQL rechaza la consulta entera
 * si un valor no es un entero (`22P02`): todas las fichas del módulo salían
 * «no se pudo leer el título», también las que existen.
 *
 * La base de mentira hace lo mismo que PostgreSQL: lanza si le llega un `id`
 * que no es un número de fila.
 */

const FICHAS: Record<string, string> = { '90': 'Fractura de radio distal', '91': 'Luxación de hombro' }

function baseQueRechazaLoQueNoEsNumero() {
  const find = vi.fn(async ({ where }: { where: { id: { in: string[] } } }) => {
    const ids = where.id.in
    if (ids.some((id) => !/^\d+$/.test(id))) {
      throw Object.assign(new Error('invalid input syntax for type integer'), { code: '22P02' })
    }
    return { docs: ids.filter((id) => id in FICHAS).map((id) => ({ id: Number(id), nombre: FICHAS[id] })) }
  })
  return { payload: { find } as unknown as Payload, find }
}

describe('los títulos de las fichas', () => {
  it('con un identificador que no es número, las demás siguen con su título', async () => {
    const { payload, find } = baseQueRechazaLoQueNoEsNumero()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const estados = await leerTitulosDeFichas(payload, [
      { coleccion: 'patologias', documentoId: '90' },
      { coleccion: 'patologias', documentoId: 'ficha-abc' },
      { coleccion: 'patologias', documentoId: '91' },
      { coleccion: 'patologias', documentoId: '99999999999' },
    ])

    expect(estados.get(claveDeFicha('patologias', '90'))).toEqual({ tipo: 'titulo', titulo: 'Fractura de radio distal' })
    expect(estados.get(claveDeFicha('patologias', '91'))).toEqual({ tipo: 'titulo', titulo: 'Luxación de hombro' })
    // No existe ni puede existir una ficha con ese número: es lo cierto.
    expect(estados.get(claveDeFicha('patologias', 'ficha-abc'))).toEqual({ tipo: 'eliminada' })
    expect(estados.get(claveDeFicha('patologias', '99999999999'))).toEqual({ tipo: 'eliminada' })
    expect(find).toHaveBeenCalledTimes(1)
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
  })

  it('si no queda ningún número que preguntar, no pregunta', async () => {
    const { payload, find } = baseQueRechazaLoQueNoEsNumero()
    const estados = await leerTitulosDeFichas(payload, [{ coleccion: 'patologias', documentoId: 'x' }])
    expect(estados.get(claveDeFicha('patologias', 'x'))).toEqual({ tipo: 'eliminada' })
    expect(find).not.toHaveBeenCalled()
  })

  it('si la base falla de verdad, las fichas salen ilegibles y no eliminadas', async () => {
    const find = vi.fn(async () => {
      throw new Error('la base no contesta')
    })
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const estados = await leerTitulosDeFichas({ find } as unknown as Payload, [
      { coleccion: 'patologias', documentoId: '90' },
    ])
    expect(estados.get(claveDeFicha('patologias', '90'))).toEqual({ tipo: 'ilegible' })
    error.mockRestore()
  })
})
