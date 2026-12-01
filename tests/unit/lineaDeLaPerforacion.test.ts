import { describe, expect, it } from 'vitest'
import { lineaDeLaPerforacion, type AgujeroHecho } from '@/lib/lineaDeLaPerforacion'

// O-095 (P-018 U4): en evaluación, el registro de la perforación describe y no juzga.

const oblicuo: AgujeroHecho = { diametroMm: 2.5, profundidadMm: 24.3, anguloConElEje: 62, bicortical: true, sePasoMm: 4.6 }
const recto: AgujeroHecho = { diametroMm: 3.2, profundidadMm: 30, anguloConElEje: 88, bicortical: true, sePasoMm: 1.2 }

describe('la línea de un agujero', () => {
  it('en práctica dice el juicio y sale en ámbar', () => {
    const linea = lineaDeLaPerforacion(oblicuo, true)
    expect(linea.clase).toBe('atencion')
    expect(linea.texto).toContain('No quedó perpendicular')
    expect(linea.texto).toContain('Se pasó 4,6 mm de la cortical opuesta: riesgo para las partes blandas.')
  })

  it('en práctica, un agujero recto y que no se pasa sale en verde', () => {
    expect(lineaDeLaPerforacion(recto, true)).toEqual({
      texto: 'Perforación de Ø 3,2 mm y 30,0 mm, bicortical, 88° con el eje del hueso.',
      clase: 'bien',
    })
  })

  it('por una trayectoria libre —el tornillo de tracción— no se juzga la perpendicular al eje, y sale en verde (P-019 E3)', () => {
    // La perforación del peroné del video: perpendicular al trazo, que corre a 43° del eje, y por eso a 46° de él.
    const traccion: AgujeroHecho = { diametroMm: 3.5, profundidadMm: 16.2, anguloConElEje: 46, bicortical: true, sePasoMm: 1.0, libre: true }
    const linea = lineaDeLaPerforacion(traccion, true)
    expect(linea.texto).toBe('Perforación de Ø 3,5 mm y 16,2 mm, bicortical, 46° con el eje del hueso.')
    expect(linea.clase).toBe('bien')
  })

  it('el mismo ángulo por el agujero de una placa sí se juzga', () => {
    const deLaPlaca: AgujeroHecho = { diametroMm: 2.5, profundidadMm: 16.2, anguloConElEje: 46, bicortical: true, sePasoMm: 1.0 }
    const linea = lineaDeLaPerforacion(deLaPlaca, true)
    expect(linea.texto).toContain('No quedó perpendicular al eje del hueso.')
    expect(linea.clase).toBe('atencion')
  })

  it('una trayectoria libre que se pasa de largo se sigue avisando: lo que no juzga es solo el ángulo', () => {
    const larga: AgujeroHecho = { diametroMm: 3.5, profundidadMm: 22, anguloConElEje: 46, bicortical: true, sePasoMm: 4.6, libre: true }
    const linea = lineaDeLaPerforacion(larga, true)
    expect(linea.texto).toContain('Se pasó 4,6 mm de la cortical opuesta')
    expect(linea.texto).not.toContain('perpendicular')
    expect(linea.clase).toBe('atencion')
  })

  it('en evaluación, la misma descripción sin juicio y con el tono neutro', () => {
    const linea = lineaDeLaPerforacion(oblicuo, false)
    expect(linea.clase).toBe('neutro')
    expect(linea.texto).toBe('Perforación de Ø 2,5 mm y 24,3 mm, bicortical, 62° con el eje del hueso. Asoma 4,6 mm por la cortical opuesta.')
    expect(linea.texto).not.toMatch(/perpendicular|riesgo/)
  })

  it('en evaluación, ni un agujero bueno sale en verde: el color ya sería un veredicto', () => {
    expect(lineaDeLaPerforacion(recto, false).clase).toBe('neutro')
  })

  it('cómo se perforó se dice en los dos modos', () => {
    const conCamisa: AgujeroHecho = { ...recto, aMano: true, partesBlandas: { cruzaLaPiel: true, proteccion: 'camisa' } }
    for (const juzga of [true, false]) {
      const { texto } = lineaDeLaPerforacion(conCamisa, juzga)
      expect(texto).toContain('Por la camisa')
      expect(texto).toContain('A mano, sin el motor')
    }
  })
})
