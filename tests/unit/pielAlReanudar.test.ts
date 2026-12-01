import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * La piel recargada se abulta sobre la placa (P-019 E1, D-479).
 *
 * `marcarLaCaraDeDentro` solo puede separar las dos caras de la piel mientras no tenga cortes: la pared de una herida las
 * une y quedarían en una sola pieza. Sin esa marca la piel no se abulta. Al volver a un caso —«Seguir donde lo dejó»,
 * «Deshacer», «Repetir este paso» o una recarga— los cortes de la sesión se devuelven en `restaurarSesion`, y la piel de un
 * caso que no declara sus piezas (las pone el modelo, D-176) solo sabía que era piel DESPUÉS, en el efecto de las piezas del
 * pintado siguiente: ya cortada, sin marca, plana sobre la placa.
 *
 * El orden vive en el cableado del lienzo, que no se puede montar en una prueba (no hay DOM ni WebGL): se comprueba en el
 * código, como las demás reglas de ese archivo.
 */
const lienzo = readFileSync(join(__dirname, '../../src/components/simulador/LienzoQuirurgico.tsx'), 'utf8').replace(/\r\n/g, '\n')

/** El trozo de la carga del modelo entre las piezas que suma el modelo y el momento en que se devuelve la sesión. */
function tramoDeLaCarga(): string {
  const desde = lienzo.indexOf('piezasConLasDelModelo(ultimas.current.piezas, datosDeLosNodos(raiz))')
  const hasta = lienzo.indexOf('restaurarSesion()', desde)
  expect(desde, 'la carga ya no suma las piezas del modelo antes de restaurar').toBeGreaterThan(-1)
  expect(hasta, 'la carga ya no restaura la sesión después de sumarlas').toBeGreaterThan(desde)
  return lienzo.slice(desde, hasta)
}

describe('la piel al reanudar un caso (P-019 E1)', () => {
  it('las piezas que suma el modelo se aplican y se visten antes de devolver los cortes de la sesión', () => {
    const tramo = tramoDeLaCarga()
    expect(tramo).toContain('aplicarPiezas(taller.current, conLasDelModelo)')
    expect(tramo).toContain('vestirElModelo(aspecto.current, raiz,')
  })

  it('se aplican las piezas antes de vestir: el vestido lee los roles que aplican ellas', () => {
    const tramo = tramoDeLaCarga()
    expect(tramo.indexOf('aplicarPiezas(')).toBeLessThan(tramo.indexOf('vestirElModelo('))
  })

  it('solo cuando el modelo sumó piezas: con todas declaradas, la carga ya las vistió antes', () => {
    const tramo = tramoDeLaCarga()
    const condicion = tramo.indexOf('conLasDelModelo.length !== ultimas.current.piezas.length')
    expect(condicion).toBeGreaterThan(-1)
    expect(tramo.indexOf('vestirElModelo(')).toBeGreaterThan(condicion)
  })
})
