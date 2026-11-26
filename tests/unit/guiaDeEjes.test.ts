import { describe, expect, it } from 'vitest'
import { juicioDeLaGuiaDeEjes, reduccionFueraDeLosTopes, topesDeReduccion, type MedidaDeLaReduccion } from '@/lib/simulador'

// P-018 U5: la guía de ejes de la escopia decía «dentro del tope de 5°» en un paso que juzgaba con 2° por plano.

const LECTURA = { lateral: 0, anteroposterior: 0, axial: 0, valgo: 0, recurvatum: 0, rotacion: 0 }

const conGiro = (angulacion: number, lectura: Partial<typeof LECTURA> | null): MedidaDeLaReduccion => ({
  desplazamiento: 0,
  diastasis: 0,
  angulacion,
  lectura: lectura ? { ...LECTURA, ...lectura } : null,
})

describe('la guía de ejes juzga con los topes del paso', () => {
  const anatomica = topesDeReduccion({ tecnicaDeReduccion: 'anatomica', toleranciaAngulacion: 5 })
  const deSiempre = topesDeReduccion({ toleranciaAngulacion: 5 })

  it('con técnica anatómica, 3° de varo se pasan aunque el giro total esté bajo 5°', () => {
    const medida = conGiro(3.4, { valgo: -3, recurvatum: 1.5 })
    expect(juicioDeLaGuiaDeEjes(medida, anatomica)).toBe(': se pasa, 3° en el plano coronal (hasta 2°).')
    // Y es lo mismo que suspende «Aplicar paso».
    expect(reduccionFueraDeLosTopes(medida, anatomica)).toEqual(['3° en el plano coronal (hasta 2°)'])
  })

  it('dentro de cada plano, lo dice con los tres topes', () => {
    expect(juicioDeLaGuiaDeEjes(conGiro(1.8, { valgo: 1.2, recurvatum: 1, rotacion: 0.5 }), anatomica)).toBe(
      ': dentro de los topes de cada plano (2° coronal, 2° sagital, 2° de rotación).',
    )
  })

  it('sin lectura clínica, contra el más estricto de los planos, como el motor', () => {
    expect(juicioDeLaGuiaDeEjes(conGiro(1.5, null), anatomica)).toBe(': dentro de 2°, el tope más estricto de los planos.')
    expect(juicioDeLaGuiaDeEjes(conGiro(2.5, null), anatomica)).toBe(': se pasa, 2,5° de angulación (hasta 2°).')
  })

  it('sin topes por plano, el del giro entero, como antes', () => {
    expect(juicioDeLaGuiaDeEjes(conGiro(4, { valgo: 4 }), deSiempre)).toBe(': dentro del tope de 5°.')
    expect(juicioDeLaGuiaDeEjes(conGiro(6.2, { valgo: 6.2 }), deSiempre)).toBe(': se pasa, 6,2° de angulación (hasta 5°).')
  })

  it('no mira el desplazamiento ni lo de a lo largo: eso no lo enseñan los ejes', () => {
    const medida = { ...conGiro(1, { valgo: 1, axial: 9, lateral: 7 }), desplazamiento: 7, diastasis: 9 }
    expect(juicioDeLaGuiaDeEjes(medida, anatomica)).toMatch(/^: dentro/)
  })
})
