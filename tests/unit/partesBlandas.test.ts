import { describe, expect, it } from 'vitest'
import {
  LARGO_DEL_CABO_SIN_CORTAR_MM,
  alternarElReparo,
  avisoDeLosCabos,
  cabosPorCortar,
  cortarLosCabos,
  largoAlCortarMm,
  largoDelCaboMm,
  nudosDeLaSutura,
  type EstadoDelCabo,
} from '@/lib/cabosDeLaSutura'
import { comportamientoDelInstrumento, guiaDelInstrumento } from '@/lib/comportamientoDelInstrumento'
import { avisoDeLaPinzaEnLaPiel } from '@/lib/exposicion'
import { COMPANEROS_DE_LA_SUTURA, companerosDeLasPlacas } from '@/lib/fijacion'
import { companerosQueFaltan } from '@/lib/casoQuirurgico'
import { INSTRUMENTAL_BASE } from '@/lib/instrumental'
import { TOMA_DESDE_EL_ENGASTE, anguloDeLaToma, avisoSinPortaagujas } from '@/lib/portaagujas'
import {
  LARGO_CON_PERFORANTE_MM,
  actuarSobreElPunto,
  avisoAlCerrarSobreElSangrado,
  puntosDeLaIncision,
  resumenDelSangrado,
  textoAlSangrar,
  type PuntoQueSangra,
  type TipoDeSangrado,
} from '@/lib/sangrado'
import type { HiloDeSutura, PuntoDeSutura } from '@/lib/sutura'

/**
 * Las partes blandas de P-017 E15: el sangrado y lo que lo detiene, los cabos de la sutura y las tijeras, el portaagujas y la
 * pinza sin dientes. Lo que se cuida es que cada instrumento haga algo que ningún otro hace, y que lo que se le dice a quien
 * opera diga con qué se hace bien.
 */

const base = (slug: string) => {
  const i = INSTRUMENTAL_BASE.find((x) => x.slug === slug)
  if (!i) throw new Error(`no está en la base: ${slug}`)
  return i
}

const punto = (tipo: TipoDeSangrado, extra: Partial<PuntoQueSangra> = {}): PuntoQueSangra => ({
  id: 1,
  incision: 1,
  t: 0.5,
  lado: 1,
  tipo,
  estado: 'sangra',
  ...extra,
})

describe('los puntos que sangran en una incisión', () => {
  it('uno cada 14 mm, al menos dos, repartidos sin tocar las puntas y en los dos labios', () => {
    const p = puntosDeLaIncision(3, 56, false)
    expect(p).toHaveLength(4)
    for (const x of p) {
      expect(x.t).toBeGreaterThanOrEqual(0.08)
      expect(x.t).toBeLessThanOrEqual(0.92)
      expect(x.estado).toBe('sangra')
      expect(x.incision).toBe(3)
    }
    // En orden a lo largo, y en los dos labios.
    expect(p.map((x) => x.t)).toEqual([...p.map((x) => x.t)].sort((a, b) => a - b))
    expect(new Set(p.map((x) => x.lado)).size).toBe(2)
    expect(puntosDeLaIncision(3, 10, false)).toHaveLength(2)
    expect(puntosDeLaIncision(3, 0, false)).toEqual([])
  })

  it('la misma incisión sangra siempre en los mismos sitios: no hay azar', () => {
    expect(puntosDeLaIncision(7, 80, false)).toEqual(puntosDeLaIncision(7, 80, false))
    expect(puntosDeLaIncision(7, 80, false)).not.toEqual(puntosDeLaIncision(8, 80, false))
  })

  it('una incisión larga trae una perforante, hacia el medio; una corta, no', () => {
    const larga = puntosDeLaIncision(2, LARGO_CON_PERFORANTE_MM + 20, false)
    const perforantes = larga.filter((x) => x.tipo === 'perforante')
    expect(perforantes).toHaveLength(1)
    expect(perforantes[0].t).toBeGreaterThan(0.25)
    expect(perforantes[0].t).toBeLessThan(0.75)
    expect(puntosDeLaIncision(2, LARGO_CON_PERFORANTE_MM - 1, false).some((x) => x.tipo === 'perforante')).toBe(false)
  })

  it('con el electrobisturí sangra la mitad: la corriente de corte coagula algo al pasar', () => {
    expect(puntosDeLaIncision(4, 84, true)).toHaveLength(3)
    expect(puntosDeLaIncision(4, 84, false)).toHaveLength(6)
  })

  it('numera desde el que se le pide, para no repetir entre incisiones', () => {
    expect(puntosDeLaIncision(1, 30, false, 11).map((x) => x.id)).toEqual([11, 12])
  })

  it('en un muestreo de incisiones salen de las tres clases: del borde, de la grasa y perforantes', () => {
    const todos = Array.from({ length: 20 }, (_, k) => puntosDeLaIncision(k + 1, 70, false)).flat()
    const cuantos = (t: TipoDeSangrado) => todos.filter((x) => x.tipo === t).length
    expect(cuantos('dermico')).toBeGreaterThan(todos.length * 0.2)
    expect(cuantos('vaso')).toBeGreaterThan(todos.length * 0.3)
    expect(cuantos('perforante')).toBe(20)
  })

  it('dice cuántos sangran, de qué clase, y con qué se para cada uno', () => {
    const texto = textoAlSangrar([punto('dermico'), punto('vaso'), punto('vaso'), punto('perforante')])
    expect(texto).toMatch(/^La incisión sangra en 4 puntos: 1 del borde, 2 vasos de la grasa y una perforante\./)
    expect(texto).toMatch(/pinza sin dientes/)
    expect(texto).toMatch(/mosquito/)
    expect(texto).toMatch(/Kelly/)
    expect(textoAlSangrar([])).toBeNull()
  })
})

describe('qué detiene cada punto', () => {
  it('en corte el electrobisturí no detiene ninguno', () => {
    for (const tipo of ['dermico', 'vaso', 'perforante'] as const) {
      const r = actuarSobreElPunto(punto(tipo), { tipo: 'electrobisturi', modo: 'corte' })
      expect(r.punto.estado).toBe('sangra')
      expect(r.texto).toMatch(/coagulación \(azul\)/)
    }
  })

  it('el del borde: de frente coagula pero quema la dermis; tomado con la pinza sin dientes, coagula limpio', () => {
    const deFrente = actuarSobreElPunto(punto('dermico'), { tipo: 'electrobisturi', modo: 'coag' })
    expect(deFrente.punto).toMatchObject({ estado: 'coagulado', quemoElBorde: true })
    expect(deFrente.juicio).toBe('atencion')
    const tomado = actuarSobreElPunto(punto('dermico'), { tipo: 'pinza-de-diseccion', conDientes: false })
    expect(tomado.punto).toMatchObject({ estado: 'tomado', pinza: 'sin-dientes' })
    const sellado = actuarSobreElPunto(tomado.punto, { tipo: 'electrobisturi', modo: 'coag' })
    expect(sellado.punto.estado).toBe('coagulado')
    expect(sellado.punto.quemoElBorde).toBeUndefined()
    expect(sellado.juicio).toBe('bien')
    // Ni el mosquito ni el Kelly se ponen en el borde: aplastan la dermis.
    for (const pinza of ['mosquito', 'kelly'] as const) {
      const r = actuarSobreElPunto(punto('dermico'), { tipo: 'hemostatica', pinza })
      expect(r.punto.estado).toBe('sangra')
      expect(r.texto).toMatch(/aplasta la dermis/)
    }
  })

  it('el vaso de la grasa: de frente no se cierra; el mosquito lo pinza bien, el Kelly toma de más', () => {
    expect(actuarSobreElPunto(punto('vaso'), { tipo: 'electrobisturi', modo: 'coag' }).punto.estado).toBe('sangra')
    const mosquito = actuarSobreElPunto(punto('vaso'), { tipo: 'hemostatica', pinza: 'mosquito' })
    expect(mosquito.punto).toMatchObject({ estado: 'pinzado', pinza: 'mosquito' })
    expect(mosquito.juicio).toBe('bien')
    const kelly = actuarSobreElPunto(punto('vaso'), { tipo: 'hemostatica', pinza: 'kelly' })
    expect(kelly.punto.estado).toBe('pinzado')
    expect(kelly.juicio).toBe('atencion')
    expect(kelly.texto).toMatch(/el mosquito/)
    const sellado = actuarSobreElPunto(mosquito.punto, { tipo: 'electrobisturi', modo: 'coag' })
    expect(sellado.punto).toMatchObject({ estado: 'coagulado' })
    expect(sellado.punto.pinza).toBeUndefined()
    expect(sellado.texto).toMatch(/Se retira el mosquito/)
  })

  it('la perforante: solo la cierra el Kelly; el mosquito se suelta, la pinza de disección no la sostiene', () => {
    expect(actuarSobreElPunto(punto('perforante'), { tipo: 'electrobisturi', modo: 'coag' }).punto.estado).toBe('sangra')
    const mosquito = actuarSobreElPunto(punto('perforante'), { tipo: 'hemostatica', pinza: 'mosquito' })
    expect(mosquito.punto.estado).toBe('sangra')
    expect(mosquito.texto).toMatch(/se suelta/)
    expect(actuarSobreElPunto(punto('perforante'), { tipo: 'pinza-de-diseccion', conDientes: false }).punto.estado).toBe('sangra')
    const kelly = actuarSobreElPunto(punto('perforante'), { tipo: 'hemostatica', pinza: 'kelly' })
    expect(kelly.punto).toMatchObject({ estado: 'pinzado', pinza: 'kelly' })
    expect(kelly.juicio).toBe('bien')
    expect(actuarSobreElPunto(kelly.punto, { tipo: 'electrobisturi', modo: 'coag' }).punto.estado).toBe('coagulado')
  })

  it('la pinza con dientes desgarra el vaso y no lo sostiene', () => {
    for (const tipo of ['dermico', 'vaso'] as const) {
      const r = actuarSobreElPunto(punto(tipo), { tipo: 'pinza-de-diseccion', conDientes: true })
      expect(r.punto.estado).toBe('sangra')
      expect(r.texto).toMatch(/desgarran/)
    }
  })

  it('cada pinza hace algo que ninguna otra hace', () => {
    const detiene = (tipo: TipoDeSangrado, accion: Parameters<typeof actuarSobreElPunto>[1]) => {
      const primero = actuarSobreElPunto(punto(tipo), accion)
      const despues = primero.punto.estado === 'coagulado' ? primero : actuarSobreElPunto(primero.punto, { tipo: 'electrobisturi', modo: 'coag' })
      return despues.punto.estado === 'coagulado' && despues.juicio === 'bien' && primero.juicio === 'bien'
    }
    const sinDientes = { tipo: 'pinza-de-diseccion', conDientes: false } as const
    const mosquito = { tipo: 'hemostatica', pinza: 'mosquito' } as const
    const kelly = { tipo: 'hemostatica', pinza: 'kelly' } as const
    // El borde, sin quemarlo: solo la sin dientes.
    expect([sinDientes, mosquito, kelly].map((a) => detiene('dermico', a))).toEqual([true, false, false])
    // El vaso de la grasa sin tomar de más: el mosquito (la sin dientes también lo toma, pero el mosquito queda puesto).
    expect(detiene('vaso', mosquito)).toBe(true)
    expect(detiene('vaso', kelly)).toBe(false)
    // La perforante: solo el Kelly.
    expect([sinDientes, mosquito, kelly].map((a) => detiene('perforante', a))).toEqual([false, false, true])
  })

  it('un punto coagulado no cambia, y uno sostenido no se vuelve a pinzar', () => {
    const hecho = punto('vaso', { estado: 'coagulado' })
    expect(actuarSobreElPunto(hecho, { tipo: 'hemostatica', pinza: 'kelly' })).toMatchObject({ punto: hecho, juicio: 'info' })
    const pinzado = punto('vaso', { estado: 'pinzado', pinza: 'mosquito' })
    expect(actuarSobreElPunto(pinzado, { tipo: 'hemostatica', pinza: 'kelly' }).texto).toMatch(/Ya lo sostiene el mosquito/)
  })

  it('cerrar encima de lo que sangra, o de una pinza sin coagular, avisa del hematoma', () => {
    expect(avisoAlCerrarSobreElSangrado([punto('vaso', { estado: 'coagulado' })])).toBeNull()
    expect(avisoAlCerrarSobreElSangrado([punto('vaso')])).toMatch(/^Queda 1 punto que sangra .*hematoma/)
    expect(avisoAlCerrarSobreElSangrado([punto('vaso'), punto('vaso', { estado: 'pinzado', pinza: 'kelly' })])).toMatch(
      /^Quedan 1 punto que sangra y 1 pinza puesta sin coagular/,
    )
    expect(resumenDelSangrado([punto('dermico', { estado: 'coagulado', quemoElBorde: true }), punto('vaso')])).toEqual({
      sangran: 1,
      sostenidos: 0,
      coagulados: 1,
      bordesQuemados: 1,
    })
  })
})

const NAILON: HiloDeSutura = { nombre: 'Sutura Nylon 3-0', color: 0x14141a, grosorMm: 0.6, planos: ['piel'] }
const VICRYL: HiloDeSutura = { nombre: 'Sutura Vicryl 2-0', color: 0x6a4cb0, grosorMm: 0.75, planos: ['fascia'] }
const pdt = (nuevaLinea: boolean, hilo?: HiloDeSutura): PuntoDeSutura => ({ punto: [0, 0, 0], normal: [0, 0, 1], lado: 1, nuevaLinea, hilo })

describe('los nudos y sus cabos', () => {
  it('un nudo por punto simple; dos, uno en cada punta, en lo corrido y en lo cosido a mano; ninguno en los corchetes', () => {
    const simple = { ...NAILON, punto: 'simple' as const }
    expect(nudosDeLaSutura([pdt(true, simple), pdt(false, simple), pdt(false, simple), pdt(false, simple)], NAILON)).toEqual([
      { clave: 0, hilo: simple, donde: 'punto' },
      { clave: 2, hilo: simple, donde: 'punto' },
    ])
    const corrido = [pdt(true, VICRYL), pdt(false, VICRYL), pdt(false, VICRYL)]
    expect(nudosDeLaSutura(corrido, VICRYL).map((n) => [n.clave, n.donde])).toEqual([
      [0, 'inicio'],
      [2, 'final'],
    ])
    // Dos líneas: la fascia con Vicryl y la piel con nailon, cada una con sus nudos.
    const dos = [...corrido, pdt(true, NAILON), pdt(false, NAILON)]
    expect(nudosDeLaSutura(dos, VICRYL).map((n) => n.clave)).toEqual([0, 2, 3, 4])
    const corchete: HiloDeSutura = { nombre: 'Corchetes', color: 0xcccccc, grosorMm: 0.6, tipo: 'corchete' }
    expect(nudosDeLaSutura([pdt(true, corchete), pdt(false, corchete)], corchete)).toEqual([])
    // Una puntada sola todavía no se anuda.
    expect(nudosDeLaSutura([pdt(true, VICRYL)], VICRYL)).toEqual([])
  })

  it('cada hilo se corta a su largo: el nailon de la piel a 5 mm, el Vicryl a 3, el intradérmico a ras', () => {
    expect(largoAlCortarMm(NAILON)).toBe(5)
    expect(largoAlCortarMm(VICRYL)).toBe(3)
    expect(largoAlCortarMm({ nombre: 'Sutura Monocryl 5-0', punto: 'intradermico' })).toBe(1)
    expect(largoDelCaboMm('largo', NAILON)).toBe(LARGO_DEL_CABO_SIN_CORTAR_MM)
    expect(largoDelCaboMm('reparo', NAILON)).toBe(LARGO_DEL_CABO_SIN_CORTAR_MM)
    expect(largoDelCaboMm('cortado', NAILON)).toBe(5)
  })

  it('la tijera de hilos y la de Mayo cortan; la Metzenbaum se mella y no corta', () => {
    for (const tijera of ['hilos', 'mayo'] as const) {
      const r = cortarLosCabos('largo', NAILON, tijera)
      expect(r).toMatchObject({ estado: 'cortado', juicio: 'bien' })
      expect(r.texto).toMatch(/^Cabos cortados a 5 mm del nudo, para poder tomarlo al sacar los puntos\.$/)
    }
    const metz = cortarLosCabos('largo', NAILON, 'metzenbaum')
    expect(metz).toMatchObject({ estado: 'largo', juicio: 'atencion' })
    expect(metz.texto).toMatch(/mella/)
    expect(cortarLosCabos('cortado', NAILON, 'hilos')).toMatchObject({ estado: 'cortado', juicio: 'info' })
  })

  it('el reparo sostiene los cabos: no se cortan hasta quitarlo', () => {
    const puesto = alternarElReparo('largo', 'kelly')
    expect(puesto).toMatchObject({ estado: 'reparo', juicio: 'bien' })
    expect(cortarLosCabos('reparo', VICRYL, 'mayo')).toMatchObject({ estado: 'reparo', juicio: 'atencion' })
    expect(alternarElReparo('reparo', 'mosquito').estado).toBe('largo')
    expect(alternarElReparo('cortado', 'kelly').estado).toBe('cortado')
  })

  it('cuenta los nudos por cortar y lo dice', () => {
    const nudos = nudosDeLaSutura([pdt(true, VICRYL), pdt(false, VICRYL), pdt(false, VICRYL)], VICRYL)
    const estados = new Map<number, EstadoDelCabo>([[0, 'cortado']])
    expect(cabosPorCortar(nudos, estados)).toBe(1)
    expect(avisoDeLosCabos(1)).toMatch(/^Queda un nudo con los cabos largos/)
    expect(avisoDeLosCabos(2)).toMatch(/^Quedan 2 nudos/)
    expect(avisoDeLosCabos(0)).toBeNull()
  })
})

describe('el portaagujas', () => {
  it('toma la aguja a un tercio de su engaste: en la de 3/8, a 90° de la punta', () => {
    expect(TOMA_DESDE_EL_ENGASTE).toBeCloseTo(1 / 3, 9)
    expect(anguloDeLaToma(135)).toBeCloseTo(90, 9)
    expect(avisoSinPortaagujas()).toMatch(/Pedir instrumento/)
  })

  it('viaja con cada hilo del catálogo, con la tijera de hilos, como los tornillos con su placa', () => {
    const hilos = INSTRUMENTAL_BASE.filter((i) => comportamientoDelInstrumento(i).sutura).map((i) => i.slug)
    expect(Object.keys(COMPANEROS_DE_LA_SUTURA).sort()).toEqual([...hilos].sort())
    expect(companerosDeLasPlacas(['sutura-nylon-3-0'])).toEqual(['portaagujas-mayo-hegar', 'tijera-hilos'])
    // Un caso de bandeja acotada con el nailon y nada más trae el portaagujas y la tijera.
    expect(companerosQueFaltan({ instrumental: [{ slug: 'sutura-nylon-3-0' }] })).toEqual(['portaagujas-mayo-hegar', 'tijera-hilos'])
    // Con el portaagujas ya en la bandeja, solo la tijera.
    expect(companerosQueFaltan({ instrumental: [{ slug: 'sutura-nylon-3-0' }, { slug: 'portaagujas-mayo-hegar' }] })).toEqual(['tijera-hilos'])
  })
})

describe('qué hace cada instrumento de E15', () => {
  it('el Kelly y el mosquito son pinzas hemostáticas, y ningún otro de la base lo es', () => {
    expect(comportamientoDelInstrumento(base('pinza-kelly')).hemostatica).toBe('kelly')
    expect(comportamientoDelInstrumento(base('pinza-mosquito')).hemostatica).toBe('mosquito')
    const hemostaticas = INSTRUMENTAL_BASE.filter((i) => comportamientoDelInstrumento(i).hemostatica).map((i) => i.slug)
    expect(hemostaticas.sort()).toEqual(['pinza-kelly', 'pinza-mosquito'])
  })

  it('la tijera de hilos corta hilo y no tejido; la de Mayo, las dos cosas; la Metzenbaum se mella', () => {
    const hilos = comportamientoDelInstrumento(base('tijera-hilos'))
    expect(hilos).toMatchObject({ cortaHilo: 'corta', corta: null, sutura: null })
    expect(comportamientoDelInstrumento(base('tijera-mayo'))).toMatchObject({ cortaHilo: 'corta', corta: 'musculo' })
    expect(comportamientoDelInstrumento(base('tijera-metzenbaum')).cortaHilo).toBe('se-mella')
  })

  it('el portaagujas monta la aguja y no cose solo', () => {
    expect(comportamientoDelInstrumento(base('portaagujas-mayo-hegar'))).toMatchObject({ montaLaAguja: true, sutura: null })
  })

  it('creados a mano se reconocen por el nombre, y la tijera de hilos no se toma por un hilo', () => {
    expect(comportamientoDelInstrumento({ nombre: 'Tijera para hilos' })).toMatchObject({ cortaHilo: 'corta', sutura: null })
    expect(comportamientoDelInstrumento({ nombre: 'Pinza Halsted mosquito recta' }).hemostatica).toBe('mosquito')
    expect(comportamientoDelInstrumento({ nombre: 'Pinza Kelly recta' }).hemostatica).toBe('kelly')
    expect(comportamientoDelInstrumento({ nombre: 'Porta-agujas' }).montaLaAguja).toBe(true)
    expect(comportamientoDelInstrumento({ nombre: 'Tijera de Mayo' })).toMatchObject({ corta: 'musculo', cortaHilo: 'corta' })
  })

  it('cada uno dice cómo se usa', () => {
    expect(guiaDelInstrumento(base('pinza-mosquito'))).toMatch(/vasos de la grasa/)
    expect(guiaDelInstrumento(base('pinza-kelly'))).toMatch(/perforante/)
    expect(guiaDelInstrumento(base('tijera-hilos'))).toMatch(/cabos/)
    expect(guiaDelInstrumento(base('portaagujas-mayo-hegar'))).toMatch(/un tercio de su engaste/)
    expect(guiaDelInstrumento(base('pinza-diseccion-sin-dientes'))).toMatch(/aplasta el borde/)
  })

  it('la pinza sin dientes en la piel avisa; la de dientes, no', () => {
    expect(avisoDeLaPinzaEnLaPiel(false)).toMatch(/aplasta el borde/)
    expect(avisoDeLaPinzaEnLaPiel(true)).toBeNull()
  })
})
