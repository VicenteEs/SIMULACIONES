import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { loQueFaltaPara } from '@/lib/fijacion'
import { lecturaDeLaBroca } from '@/lib/profundidadDeLaBroca'

/**
 * La secuencia encadenada de la fijación (D-430). Lo pidió el traumatólogo: «Cuando broco, no me ofrece inmediatamente el
 * medidor. Necesito que esa secuencia quede bien rápida: Brocar, medir, poner tornillo, pasar a otro hoyo».
 *
 * Lo que la hace rápida vive en el lienzo y en la consola, que no se montan sin navegador: aquí se mide la regla de cuándo
 * sale sola la broca y se vigila que los dos lados sigan conectados. El recorrido entero se probó en el navegador, con el
 * caso de la tibia y una DCP 3,5: broca al agujero, soltar en la cortical opuesta, «Medir el agujero 1», «Tornillo de 26 mm
 * en el agujero 1», y la broca de vuelta en la mano.
 */

/** Lo que decide `retirarSiLlegoAlFondo`: la broca sale sola si no está «entrando». */
const saleSola = (profundidadMm: number, salidaMm: number) => lecturaDeLaBroca(profundidadMm, salidaMm).posicion !== 'entrando'

describe('cuándo sale sola la broca', () => {
  it('a medio camino se queda: soltar para mirar la radiografía no tiene que perder el hoyo', () => {
    expect(saleSola(10, 20)).toBe(false)
    expect(saleSola(19, 20)).toBe(false)
  })

  it('en la cortical opuesta, o pasada, sale y pasa el medidor', () => {
    expect(saleSola(19.6, 20)).toBe(true)
    expect(saleSola(20, 20)).toBe(true)
    expect(saleSola(25, 20)).toBe(true)
  })
})

describe('lo que toca en cada agujero', () => {
  // Es la regla con que el clic fuera de un agujero va al de la secuencia: si en él no toca lo que hace el instrumento de la
  // mano, el clic dice «apunte a un agujero», como siempre, en vez de medir lo que no se perforó.
  it('perforado se mide; medido, se atornilla; sin perforar, ninguna de las dos', () => {
    const perforado = { diametroMm: 2.5, profundidadMm: 20, bicortical: true }
    expect(loQueFaltaPara('medir', { perforado, medido: null })).toBeNull()
    expect(loQueFaltaPara('atornillar', { perforado, medido: null })).toBe('medir')
    expect(loQueFaltaPara('atornillar', { perforado, medido: { espesorMm: 23, sugeridoMm: 26 } })).toBeNull()
    expect(loQueFaltaPara('medir', undefined)).toBe('perforar')
  })
})

describe('el lienzo y la consola, conectados', () => {
  const lienzo = readFileSync('src/components/simulador/LienzoQuirurgico.tsx', 'utf8')
  const consola = readFileSync('src/components/simulador/ConsolaQuirurgica.tsx', 'utf8')

  it('la broca sale sola al soltar por los dos botones: el izquierdo que la empuja y el derecho que la mete a muescas', () => {
    expect(lienzo).toContain('if (!retirarSiLlegoAlFondo()) avisarDeLaBroca(true)')
    expect(lienzo).toContain('if (a.delInstrumento && a.movido) retirarSiLlegoAlFondo()')
  })

  it('solo en práctica y con «Poner el siguiente en la mano»: la evaluación sigue pidiendo cada gesto', () => {
    expect(consola).toContain('encadenarLaFijacion={enPractica && siguienteAutomatico}')
  })

  it('el agujero en curso pasa de la broca al medidor y al tornillo, y se suelta al asentarlo', () => {
    expect(lienzo).toContain('taller.current.agujeroDeLaSecuencia = p.agujero')
    expect(lienzo).toMatch(/agujeroDeLaSecuencia = null/)
    expect(consola).toContain('mando.current?.fijarEnElAgujero(agujeroEnCurso)')
  })
})
