import { describe, expect, it } from 'vitest'
import {
  HOJA_VACIA,
  LARGOS_DE_LA_HOJA_MM,
  TAD_MAXIMA_MM,
  distanciaALaArticulacion,
  distanciaPuntaApice,
  esClavoCefalomedular,
  juzgarElLargoDeLaHoja,
  juzgarLaAlturaDelClavo,
  juzgarLaEntradaTrocanterea,
  juzgarLaGuiaCefalica,
  juzgarLaPosicionCefalica,
  largoAconsejadoDeLaHoja,
  listaDeLaHoja,
  llevaHoja,
  rayosDeLaCadera,
  siguientePasoDeLaHoja,
  zonasDeLaPunta,
  type EstadoDeLaHoja,
  type Vec3,
} from '@/lib/hojaCefalica'

/**
 * La hoja del PFNA en la cabeza femoral (P-017 E11). Una cadera de mentira, con los números a mano: el centro de la cabeza en el origen,
 * radio 24 mm, el cuello por +X (hacia la cabeza), la AP mirando por +Z (el frente) y arriba +Y. El ápice está en (24, 0, 0).
 */
const centro: Vec3 = [0, 0, 0]
const radioMm = 24
const cuello: Vec3 = [1, 0, 0]
const frente: Vec3 = [0, 0, 1]
const arriba: Vec3 = [0, 1, 0]

describe('las dos tomas de la cadera', () => {
  it('la AP va por el frente y la axial cruza el cuello en el plano frontal', () => {
    const r = rayosDeLaCadera({ cuello, frente })
    expect(r.ap).toEqual([0, 0, 1])
    // cuello × frente = (1,0,0) × (0,0,1) = (0,−1,0): de lado a lado, perpendicular al cuello y al frente.
    expect(r.axial[0]).toBeCloseTo(0)
    expect(Math.abs(r.axial[1])).toBeCloseTo(1)
    expect(r.axial[2]).toBeCloseTo(0)
  })
})

describe('la distancia punta-ápice', () => {
  it('es cero con la punta en el ápice', () => {
    const d = distanciaPuntaApice({ punta: [24, 0, 0], centro, radioMm, cuello, frente })
    expect(d.tadMm).toBeCloseTo(0)
  })

  it('con la punta centrada 10 mm antes del ápice suma 10 en cada toma', () => {
    const d = distanciaPuntaApice({ punta: [14, 0, 0], centro, radioMm, cuello, frente })
    expect(d.apMm).toBeCloseTo(10)
    expect(d.axialMm).toBeCloseTo(10)
    expect(d.tadMm).toBeCloseTo(20)
  })

  it('lo que se aparta hacia delante solo se ve en la axial, y lo que sube solo en la AP', () => {
    const delante = distanciaPuntaApice({ punta: [14, 0, 6], centro, radioMm, cuello, frente })
    expect(delante.apMm).toBeCloseTo(10)
    expect(delante.axialMm).toBeCloseTo(Math.hypot(10, 6))
    const arribaD = distanciaPuntaApice({ punta: [14, 6, 0], centro, radioMm, cuello, frente })
    expect(arribaD.apMm).toBeCloseTo(Math.hypot(10, 6))
    expect(arribaD.axialMm).toBeCloseTo(10)
  })

  it('con un cuello en anteversión, el ápice de cada toma es el de la imagen, no el de la esfera', () => {
    // En la AP el cuello se ve acortado y el ápice de la imagen está en el contorno de la cabeza: la punta puesta en el ápice de la
    // esfera cae por dentro de ese contorno, como en la radiografía con que se mide la TAD. En la axial, que mira el cuello de
    // través, coinciden.
    const conVersion: Vec3 = [Math.cos(0.2), 0, Math.sin(0.2)]
    const apice: Vec3 = [24 * Math.cos(0.2), 0, 24 * Math.sin(0.2)]
    const d = distanciaPuntaApice({ punta: apice, centro, radioMm, cuello: conVersion, frente })
    expect(d.apMm).toBeCloseTo(24 * (1 - Math.cos(0.2)), 5)
    expect(d.axialMm).toBeCloseTo(0, 5)
  })
})

describe('los tercios de la cabeza', () => {
  it('centro, superior, inferior, anterior y posterior', () => {
    const z = (p: Vec3) => zonasDeLaPunta({ punta: p, centro, radioMm, cuello, frente, arriba })
    expect(z([10, 0, 0])).toMatchObject({ ap: 'centro', axial: 'centro' })
    expect(z([10, 9, 0]).ap).toBe('superior')
    expect(z([10, -9, 0]).ap).toBe('inferior')
    expect(z([10, 0, 9]).axial).toBe('anterior')
    expect(z([10, 0, -9]).axial).toBe('posterior')
    // Un tercio del diámetro es un tercio del radio a cada lado del eje: 8 mm todavía es centro.
    expect(z([10, 7.9, 0]).ap).toBe('centro')
  })
})

describe('la articulación', () => {
  it('lo que falta para salir de la cabeza, y negativo si ya salió', () => {
    expect(distanciaALaArticulacion({ punta: [14, 0, 0], direccion: cuello, centro, radioMm })).toBeCloseTo(10)
    expect(distanciaALaArticulacion({ punta: [27, 0, 0], direccion: cuello, centro, radioMm })).toBeCloseTo(-3)
    // Desde el cuello, antes de la cabeza, hasta la salida por el otro lado.
    expect(distanciaALaArticulacion({ punta: [-40, 0, 0], direccion: cuello, centro, radioMm })).toBeCloseTo(64)
    expect(distanciaALaArticulacion({ punta: [0, 40, 0], direccion: cuello, centro, radioMm })).toBeNull()
  })

  it('la guía: en la articulación, a menos de 5 mm, subcondral o lejos', () => {
    expect(juzgarLaGuiaCefalica(-2)).toMatchObject({ penetra: true })
    expect(juzgarLaGuiaCefalica(3)).toMatchObject({ penetra: false, demasiadoCerca: true })
    expect(juzgarLaGuiaCefalica(7)).toEqual({ penetra: false, demasiadoCerca: false, subcondral: true, aviso: null })
    expect(juzgarLaGuiaCefalica(18)).toMatchObject({ subcondral: false, aviso: null })
  })
})

describe('el juicio de la punta', () => {
  const j = (o: Partial<Parameters<typeof juzgarLaPosicionCefalica>[0]>) =>
    juzgarLaPosicionCefalica({ tadMm: 18, zonaAp: 'centro', zonaAxial: 'centro', aLaArticulacionMm: 8, que: 'hoja', ...o })
  it('centro-centro e inferior-centro con la TAD bajo 25 son lo ideal', () => {
    expect(j({})).toEqual({ buena: true, ideal: true, aviso: null })
    expect(j({ zonaAp: 'inferior' }).ideal).toBe(true)
  })
  it('el tercio superior, el anterior, la TAD alta y la articulación no sirven', () => {
    expect(j({ zonaAp: 'superior' }).buena).toBe(false)
    expect(j({ zonaAxial: 'anterior' }).buena).toBe(false)
    expect(j({ tadMm: TAD_MAXIMA_MM + 0.5 }).aviso).toMatch(/Baumgaertner/)
    expect(j({ aLaArticulacionMm: -1 }).buena).toBe(false)
    expect(j({ aLaArticulacionMm: null }).aviso).toMatch(/se sale del cuello/)
  })
  it('el posterior se acepta con aviso', () => {
    expect(j({ zonaAxial: 'posterior' })).toMatchObject({ buena: true, ideal: false })
  })
})

describe('el largo de la hoja', () => {
  it('la serie es de 80 a 120 de 5 en 5', () => {
    expect(LARGOS_DE_LA_HOJA_MM).toEqual([80, 85, 90, 95, 100, 105, 110, 115, 120])
  })
  it('con la guía lejos de la articulación, la hoja que queda de 5 a 10 mm bajo ella', () => {
    // La guía a 12 mm: con una hoja del largo leído, la punta queda a 12; se busca entre 5 y 10 —hojas de 100 a 105— y se
    // aconseja la más larga, que deja la TAD más baja.
    expect(largoAconsejadoDeLaHoja({ lecturaMm: 98, guiaALaArticulacionMm: 12 })).toBe(105)
    expect(largoAconsejadoDeLaHoja({ lecturaMm: 90, guiaALaArticulacionMm: 20 })).toBe(105)
  })
  it('con la guía subcondral, se restan de 5 a 10 mm a la lectura', () => {
    expect(largoAconsejadoDeLaHoja({ lecturaMm: 100, guiaALaArticulacionMm: 5 })).toBe(100)
    expect(largoAconsejadoDeLaHoja({ lecturaMm: 103, guiaALaArticulacionMm: 6 })).toBe(100)
  })
  it('juzga el largo elegido por dónde queda su punta', () => {
    expect(juzgarElLargoDeLaHoja({ largoMm: 100, lecturaMm: 100, guiaALaArticulacionMm: 7 })).toMatchObject({ bien: true, aviso: null, puntaALaArticulacionMm: 7 })
    expect(juzgarElLargoDeLaHoja({ largoMm: 110, lecturaMm: 100, guiaALaArticulacionMm: 7 })).toMatchObject({ bien: false })
    expect(juzgarElLargoDeLaHoja({ largoMm: 105, lecturaMm: 100, guiaALaArticulacionMm: 7 }).aviso).toMatch(/a 2 mm/)
    expect(juzgarElLargoDeLaHoja({ largoMm: 85, lecturaMm: 100, guiaALaArticulacionMm: 7 })).toMatchObject({ bien: true })
    expect(juzgarElLargoDeLaHoja({ largoMm: 85, lecturaMm: 100, guiaALaArticulacionMm: 7 }).aviso).toMatch(/TAD sube/)
    expect(juzgarElLargoDeLaHoja({ largoMm: 102, lecturaMm: 100, guiaALaArticulacionMm: 7 }).aviso).toMatch(/serie/)
  })
})

describe('la altura del clavo y la entrada', () => {
  it('la línea de la hoja en la mitad inferior del cuello', () => {
    expect(juzgarLaAlturaDelClavo({ arribaMm: -3, radioMm })).toEqual({ bien: true, aviso: null })
    expect(juzgarLaAlturaDelClavo({ arribaMm: 10, radioMm }).aviso).toMatch(/Húndalo/)
    expect(juzgarLaAlturaDelClavo({ arribaMm: 4, radioMm })).toMatchObject({ bien: true })
    expect(juzgarLaAlturaDelClavo({ arribaMm: -14, radioMm }).bien).toBe(false)
  })
  it('la entrada en la punta del trocánter o un poco por fuera', () => {
    expect(juzgarLaEntradaTrocanterea({ alaPuntaMm: 3, lateralMm: 2, fueraDelCanalMm: 2 })).toEqual({ buena: true, aviso: null })
    expect(juzgarLaEntradaTrocanterea({ alaPuntaMm: 10, lateralMm: 8, fueraDelCanalMm: 2 })).toMatchObject({ buena: true })
    expect(juzgarLaEntradaTrocanterea({ alaPuntaMm: 10, lateralMm: -10, fueraDelCanalMm: 2 }).aviso).toMatch(/piriforme/)
    expect(juzgarLaEntradaTrocanterea({ alaPuntaMm: 20, lateralMm: 0, fueraDelCanalMm: 2 }).buena).toBe(false)
    expect(juzgarLaEntradaTrocanterea({ alaPuntaMm: 3, lateralMm: 0, fueraDelCanalMm: 12 }).buena).toBe(false)
  })
  it('qué clavo es cefalomedular y cuál lleva hoja', () => {
    expect(esClavoCefalomedular('Clavo cefalomedular PFNA 10 × 240 mm')).toBe(true)
    expect(esClavoCefalomedular('Clavo cefalomedular PFN 10 × 240 mm')).toBe(true)
    expect(esClavoCefalomedular('Clavo femoral 11 × 380 mm')).toBe(false)
    expect(llevaHoja('Clavo cefalomedular PFNA 10 × 240 mm')).toBe(true)
    expect(llevaHoja('Clavo cefalomedular PFN 10 × 240 mm')).toBe(false)
  })
})

describe('la secuencia', () => {
  const guia: NonNullable<EstadoDeLaHoja['guia']> = {
    avanceMm: 95,
    aLaArticulacionMm: 7,
    distancia: { apMm: 9, axialMm: 9, tadMm: 18 },
    zonaAp: 'centro',
    zonaAxial: 'centro',
    juicio: { buena: true, ideal: true, aviso: null },
    articulacion: { penetra: false, demasiadoCerca: false, subcondral: true, aviso: null },
  }
  const clavo = { asentado: true, brazo: true, llevaHoja: true }
  it('va del brazo a la guía, la medida, la cortical, el fresado, la hoja, el bloqueo y la guía fuera', () => {
    expect(siguientePasoDeLaHoja(HOJA_VACIA, { ...clavo, asentado: false })?.paso).toBe('brazo')
    expect(siguientePasoDeLaHoja(HOJA_VACIA, { ...clavo, brazo: false })?.falta).toMatch(/brazo/)
    expect(siguientePasoDeLaHoja(HOJA_VACIA, clavo)?.paso).toBe('guia')
    const conGuia = { ...HOJA_VACIA, guia }
    expect(siguientePasoDeLaHoja(conGuia, clavo)?.paso).toBe('medir')
    const medida = { ...conGuia, medida: { lecturaMm: 95, aconsejadoMm: 95 } }
    expect(siguientePasoDeLaHoja(medida, clavo)?.paso).toBe('abrir')
    expect(siguientePasoDeLaHoja({ ...medida, corticalAbierta: true }, clavo)?.paso).toBe('fresar')
    expect(siguientePasoDeLaHoja({ ...medida, corticalAbierta: true, fresadoMm: 95 }, clavo)?.paso).toBe('hoja')
    const hoja: NonNullable<EstadoDeLaHoja['hoja']> = {
      largoMm: 95,
      bloqueada: false,
      aLaArticulacionMm: 7,
      distancia: guia.distancia,
      zonaAp: 'centro',
      zonaAxial: 'centro',
      juicio: guia.juicio,
      largo: null,
    }
    expect(siguientePasoDeLaHoja({ ...medida, corticalAbierta: true, fresadoMm: 95, hoja }, clavo)?.paso).toBe('bloquear')
    expect(siguientePasoDeLaHoja({ ...medida, corticalAbierta: true, fresadoMm: 95, hoja: { ...hoja, bloqueada: true } }, clavo)?.paso).toBe('retirarLaGuia')
    expect(siguientePasoDeLaHoja({ ...medida, corticalAbierta: true, fresadoMm: 95, hoja: { ...hoja, bloqueada: true }, guiaRetirada: true }, clavo)).toBeNull()
  })
  it('una guía a menos de 5 mm de la articulación no deja medir', () => {
    const cerca = { ...HOJA_VACIA, guia: { ...guia, articulacion: { penetra: false, demasiadoCerca: true, subcondral: true, aviso: 'x' } } }
    expect(siguientePasoDeLaHoja(cerca, clavo)?.paso).toBe('guia')
  })
  it('el PFN, que no lleva hoja, no tiene esta secuencia', () => {
    expect(siguientePasoDeLaHoja(HOJA_VACIA, { ...clavo, llevaHoja: false })).toBeNull()
  })
  it('la lista dice la TAD de la guía', () => {
    const lista = listaDeLaHoja({ ...HOJA_VACIA, guia })
    expect(lista.find((p) => p.paso === 'Guía de 3,2')?.texto).toMatch(/TAD 18 mm \(AP 9 \+ axial 9\)/)
  })
  it('retirar la guía con la hoja bloqueada es su último paso bien hecho, y retirarla antes no', () => {
    const hoja: NonNullable<EstadoDeLaHoja['hoja']> = {
      largoMm: 95,
      bloqueada: true,
      aLaArticulacionMm: 6,
      distancia: guia.distancia,
      zonaAp: 'centro',
      zonaAxial: 'centro',
      juicio: guia.juicio,
      largo: null,
    }
    const alFinal = listaDeLaHoja({ ...HOJA_VACIA, hoja, guiaRetirada: true }).find((p) => p.paso === 'Guía de 3,2')!
    expect(alFinal.hecho).toBe(true)
    expect(alFinal.texto).toBe('retirada con la hoja ya bloqueada')
    const antes = listaDeLaHoja({ ...HOJA_VACIA, guiaRetirada: true }).find((p) => p.paso === 'Guía de 3,2')!
    expect(antes.hecho).toBe(false)
    expect(antes.texto).toBe('retirada')
  })
})
