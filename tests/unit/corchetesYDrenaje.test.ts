import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import {
  CARGA_DE_LA_CORCHETERA,
  SEPARACION_DE_LOS_CORCHETES_MM,
  avisoDelExtractor,
  avisoSinCorchetera,
  corchetesDeLaSutura,
  juicioDelCorchete,
  quedanEnLaCorchetera,
  sinElCorchete,
  textoAlQuitarElCorchete,
} from '@/lib/corchetes'
import {
  MARGEN_BAJO_LA_PIEL_MM,
  PERFORADO_MINIMO_MM,
  PERFORADO_MM,
  PESCA_MM,
  RADIO_DEL_DRENAJE_MM,
  SALIDA_MINIMA_MM,
  apartarDelDrenaje,
  avisoDeLaPuntaDelDrenaje,
  avisoDelDrenajePescado,
  juicioDelDrenaje,
  puntadasQuePescan,
  type CruceDelDrenaje,
} from '@/lib/drenaje'
import { hiloDelCierre, planDelCierre } from '@/lib/cierreDeUnClic'
import { hiloDelInstrumento } from '@/lib/sutura'
import { comportamientoDelInstrumento, guiaDelInstrumento } from '@/lib/comportamientoDelInstrumento'
import { INSTRUMENTAL_BASE } from '@/lib/instrumental'
import { companerosDeLasPlacas } from '@/lib/fijacion'
import { agujerosBajoLaPiel, caminoBajoLaPiel, colocarElDrenaje, cruceBajoElLabio, quitarElDrenaje } from '@/components/simulador/drenajeEnLaEscena'

/**
 * La corchetera, el extractor y el drenaje de Redon (P-017 E16, D-452): lo que se le dice a quien cierra, lo que cuenta como un
 * corchete, qué puntada pesca el tubo y cómo se dibuja este en la escena.
 */

const CORCHETE = { tipo: 'corchete' as const }
const HILO = { tipo: 'hilo' as const }

describe('la corchetera cuenta y juzga cada corchete', () => {
  it('trae 35 y, al acabarse, se abre otra', () => {
    expect(CARGA_DE_LA_CORCHETERA).toBe(35)
    expect(quedanEnLaCorchetera(0)).toBe(35)
    expect(quedanEnLaCorchetera(1)).toBe(34)
    expect(quedanEnLaCorchetera(35)).toBe(0)
    expect(quedanEnLaCorchetera(36)).toBe(34)
    expect(quedanEnLaCorchetera(70)).toBe(0)
  })

  it('el primero, con la flecha sobre la línea; los siguientes, cada 5 a 10 mm', () => {
    const primero = juicioDelCorchete({ alMasCercanoMm: null, evertidos: true, disparados: 1 })
    expect(primero.juicio).toBe('bien')
    expect(primero.texto).toMatch(/Primer corchete/)
    expect(primero.texto).toMatch(/Quedan 34 de 35/)
    const { min, max } = SEPARACION_DE_LOS_CORCHETES_MM
    for (const mm of [min, 7, max]) expect(juicioDelCorchete({ alMasCercanoMm: mm, evertidos: true, disparados: 2 }).juicio, `${mm}`).toBe('bien')
    const juntos = juicioDelCorchete({ alMasCercanoMm: 3, evertidos: true, disparados: 2 })
    expect(juntos.juicio).toBe('atencion')
    expect(juntos.texto).toMatch(/demasiado juntos/)
    const lejos = juicioDelCorchete({ alMasCercanoMm: 14, evertidos: true, disparados: 2 })
    expect(lejos.juicio).toBe('atencion')
    expect(lejos.texto).toMatch(/queda abierta/)
  })

  it('sin pinza de dientes nadie evierte los bordes, y se dice', () => {
    const r = juicioDelCorchete({ alMasCercanoMm: 7, evertidos: false, disparados: 3 })
    expect(r.juicio).toBe('atencion')
    expect(r.texto).toMatch(/hundida/)
  })

  it('con el último de la carga, la arsenalera abre otra', () => {
    expect(juicioDelCorchete({ alMasCercanoMm: 7, evertidos: true, disparados: 35 }).texto).toMatch(/Se acabaron los 35/)
  })
})

describe('los corchetes de la sutura', () => {
  const comoPuntos = (plan: { nuevaLinea: boolean }[], hilo: { tipo: 'hilo' | 'corchete' }) => plan.map((p) => ({ nuevaLinea: p.nuevaLinea, hilo }))

  it('un corchete son dos puntas seguidas, la primera abre línea: los del cierre de un clic se cuentan igual', () => {
    const plan = planDelCierre(40, 'piel', 'corchete')
    const indices = corchetesDeLaSutura(comoPuntos(plan, CORCHETE))
    expect(indices.length).toBe(plan.length / 2)
    expect(indices).toEqual(indices.map((_, k) => 2 * k))
  })

  it('un corrido de hilo no tiene corchetes, aunque empiece línea; lo guardado sin hilo toma el de la sutura', () => {
    expect(corchetesDeLaSutura(comoPuntos(planDelCierre(40, 'piel', 'hilo'), HILO))).toEqual([])
    const sinHilo = planDelCierre(20, 'piel', 'corchete').map((p) => ({ nuevaLinea: p.nuevaLinea }))
    expect(corchetesDeLaSutura(sinHilo, CORCHETE).length).toBe(sinHilo.length / 2)
    expect(corchetesDeLaSutura(sinHilo, HILO)).toEqual([])
  })

  it('en una sutura mezclada, solo los de la corchetera', () => {
    const puntos = [
      ...comoPuntos(planDelCierre(30, 'fascia', 'hilo'), HILO),
      ...comoPuntos(planDelCierre(30, 'piel', 'corchete'), CORCHETE),
    ]
    const indices = corchetesDeLaSutura(puntos)
    expect(indices.length).toBeGreaterThan(0)
    for (const i of indices) expect(puntos[i].hilo).toBe(CORCHETE)
  })

  it('quitar uno saca sus dos puntas y deja lo demás como estaba', () => {
    const puntos = comoPuntos(planDelCierre(40, 'piel', 'corchete'), CORCHETE).map((p, k) => ({ ...p, k }))
    const antes = corchetesDeLaSutura(puntos).length
    const despues = sinElCorchete(puntos, 2)
    expect(despues.length).toBe(puntos.length - 2)
    expect(despues.map((p) => p.k)).toEqual(puntos.map((p) => p.k).filter((k) => k !== 2 && k !== 3))
    expect(corchetesDeLaSutura(despues).length).toBe(antes - 1)
  })

  it('lo que se dice al quitar uno, al picar sin corchete y sin corchetera', () => {
    expect(textoAlQuitarElCorchete(0)).toMatch(/Ya no queda ninguno/)
    expect(textoAlQuitarElCorchete(1)).toMatch(/Queda 1 en la herida/)
    // El que estaba en una punta no deja hueco entre dos.
    expect(textoAlQuitarElCorchete(4, null)).toMatch(/Quedan 4 en la herida/)
    // El hueco entre los de al lado: hasta 10 mm basta, y más es un tramo que se abre.
    expect(textoAlQuitarElCorchete(6, 9.6)).toMatch(/a 10 mm, y con eso basta/)
    expect(textoAlQuitarElCorchete(6, 14)).toMatch(/quedan 14 mm sin corchete: ahí los bordes se separan/)
    expect(textoAlQuitarElCorchete(0, 14)).toMatch(/Ya no queda ninguno/)
    expect(avisoDelExtractor(true)).toMatch(/tijera/)
    expect(avisoDelExtractor(false)).toMatch(/Pique sobre un corchete/)
    expect(avisoSinCorchetera()).toMatch(/corchetera/)
  })
})

describe('el catálogo del cierre (P-017 E16)', () => {
  const base = (slug: string) => {
    const i = INSTRUMENTAL_BASE.find((x) => x.slug === slug)
    if (!i) throw new Error(`no está ${slug}`)
    return i
  }

  it('los tres están en las suturas, con su guía', () => {
    for (const slug of ['corchetera-piel', 'extractor-corchetes', 'drenaje-redon']) {
      expect(base(slug).categoria, slug).toBe('suturas')
      expect(guiaDelInstrumento(base(slug)), slug).toBeTruthy()
    }
  })

  it('la corchetera cose con los mismos corchetes que el cierre de un clic', () => {
    const suyo = comportamientoDelInstrumento(base('corchetera-piel')).sutura
    const delCierre = hiloDelCierre('piel', 'corchetes', null)
    expect(suyo).not.toBeNull()
    expect(delCierre).not.toBeNull()
    for (const campo of ['nombre', 'grosorMm', 'color', 'planos', 'tipo'] as const) expect(suyo![campo], campo).toEqual(delCierre![campo])
  })

  it('la corchetera viaja con la pinza de dientes que evierte y el extractor, no con el portaagujas', () => {
    expect(companerosDeLasPlacas(['corchetera-piel'])).toEqual(['pinza-diseccion-con-dientes', 'extractor-corchetes'])
    for (const slug of companerosDeLasPlacas(['corchetera-piel'])) expect(INSTRUMENTAL_BASE.some((i) => i.slug === slug), slug).toBe(true)
  })

  it('el extractor saca corchetes y el drenaje drena: ninguno cose', () => {
    const extractor = comportamientoDelInstrumento(base('extractor-corchetes'))
    expect(extractor.quitaCorchetes).toBe(true)
    expect([extractor.sutura, extractor.corta, extractor.pellizca, extractor.drena]).toEqual([null, null, null, false])
    const drenaje = comportamientoDelInstrumento(base('drenaje-redon'))
    expect(drenaje.drena).toBe(true)
    expect([drenaje.sutura, drenaje.corta, drenaje.perfora, drenaje.quitaCorchetes]).toEqual([null, null, null, false])
  })

  it('creados a mano, se reconocen por el nombre, sin confundirse con lo que suena parecido', () => {
    expect(comportamientoDelInstrumento({ nombre: 'Extractor de corchetes' }).quitaCorchetes).toBe(true)
    expect(comportamientoDelInstrumento({ nombre: 'Quitagrapas desechable' }).quitaCorchetes).toBe(true)
    expect(comportamientoDelInstrumento({ nombre: 'Extractor de corchetes' }).sutura).toBeNull()
    // El extractor de tornillos y el de clavos no son de la piel.
    expect(comportamientoDelInstrumento({ nombre: 'Extractor de tornillos' }).quitaCorchetes).toBe(false)
    expect(comportamientoDelInstrumento({ nombre: 'Corchetera desechable 35W' }).sutura?.tipo).toBe('corchete')
    expect(hiloDelInstrumento({ nombre: 'Grapadora de piel' })?.tipo).toBe('corchete')
    expect(comportamientoDelInstrumento({ nombre: 'Drenaje de Redon 12 CH' }).drena).toBe(true)
    expect(comportamientoDelInstrumento({ nombre: 'Redon' }).drena).toBe(true)
    // «Redondo» no es Redon.
    expect(comportamientoDelInstrumento({ nombre: 'Mango redondo' }).drena).toBe(false)
  })
})

describe('el drenaje: dónde se pone y por dónde sale', () => {
  const bueno = { planoYaCerrado: null, salidaALaLineaMm: 25, salidaEnLaHerida: false, dentroMm: 200 }

  it('va antes de cerrar: con la fascia o la piel ya cosidas, no', () => {
    const fascia = juicioDelDrenaje({ ...bueno, planoYaCerrado: 'fascia' })
    expect(fascia.acepta).toBe(false)
    expect(fascia.texto).toMatch(/La fascia ya está cerrada/)
    expect(juicioDelDrenaje({ ...bueno, planoYaCerrado: 'piel' }).texto).toMatch(/La piel ya está cerrada/)
  })

  it('sale por una contraabertura a 1 cm o más de la incisión, no por la herida', () => {
    expect(juicioDelDrenaje({ ...bueno, salidaEnLaHerida: true }).texto).toMatch(/por la herida/)
    const cerca = juicioDelDrenaje({ ...bueno, salidaALaLineaMm: 6 })
    expect(cerca.acepta).toBe(false)
    expect(cerca.texto).toMatch(/a 6 mm de la incisión/)
    expect(juicioDelDrenaje({ ...bueno, salidaALaLineaMm: SALIDA_MINIMA_MM }).acepta).toBe(true)
  })

  it('todos los agujeros bajo la piel: con un lecho corto se recorta la punta', () => {
    const largo = juicioDelDrenaje(bueno)
    expect(largo.acepta).toBe(true)
    expect([largo.recorteMm, largo.perforadoDentroMm]).toEqual([0, PERFORADO_MM])
    expect(largo.texto).toMatch(/13,5 cm perforados quedan enteros/)
    const corto = juicioDelDrenaje({ ...bueno, dentroMm: 100 })
    expect(corto.acepta).toBe(true)
    expect(corto.recorteMm).toBe(PERFORADO_MM - (100 - MARGEN_BAJO_LA_PIEL_MM))
    expect(corto.perforadoDentroMm).toBe(100 - MARGEN_BAJO_LA_PIEL_MM)
    expect(corto.texto).toMatch(/se recortan 40 mm de la punta/)
  })

  it('con la punta casi en el labio no queda tramo que drene', () => {
    const r = juicioDelDrenaje({ ...bueno, dentroMm: MARGEN_BAJO_LA_PIEL_MM + PERFORADO_MINIMO_MM - 2 })
    expect(r.acepta).toBe(false)
    expect(r.texto).toMatch(/no queda tramo perforado/)
    expect(juicioDelDrenaje({ ...bueno, dentroMm: MARGEN_BAJO_LA_PIEL_MM + PERFORADO_MINIMO_MM }).acepta).toBe(true)
  })

  it('los avisos', () => {
    expect(avisoDelDrenajePescado()).toMatch(/tomó el drenaje/)
    expect(avisoDeLaPuntaDelDrenaje()).toMatch(/lecho/)
    expect(RADIO_DEL_DRENAJE_MM).toBe(2)
  })
})

describe('cerrar encima sin pescarlo', () => {
  const cruce: CruceDelDrenaje = { plano: 'piel', incision: 0, t: 0.5, lado: 1, largoMm: 100 }

  it('pesca la puntada del labio que cruza, cerca del cruce; la de enfrente, la lejana y la de otra herida, no', () => {
    const puntadas = [
      { incision: 0, t: 0.5, lado: 1 as const },
      { incision: 0, t: 0.5, lado: -1 as const },
      { incision: 0, t: 0.5 + 3 / 100, lado: 1 as const },
      { incision: 0, t: 0.5 + (PESCA_MM + 1) / 100, lado: 1 as const },
      { incision: 1, t: 0.5, lado: 1 as const },
      null,
    ]
    expect(puntadasQuePescan(puntadas, [cruce])).toEqual([0, 2])
    expect(puntadasQuePescan(puntadas, [])).toEqual([])
  })

  it('el cierre de un clic corre a un lado del tubo las que lo tomarían, y los corchetes no se parten', () => {
    for (const tipo of ['corchete', 'hilo'] as const) {
      const plan = planDelCierre(100, 'piel', tipo, tipo === 'hilo' ? 'simple' : undefined)
      const pescabanAntes = puntadasQuePescan(plan.map((p) => ({ incision: 0, ...p })), [cruce])
      expect(pescabanAntes.length, tipo).toBeGreaterThan(0)
      const { plan: corrido, corridas } = apartarDelDrenaje(plan, cruce)
      expect(corridas, tipo).toBeGreaterThan(0)
      expect(corrido.length).toBe(plan.length)
      expect(puntadasQuePescan(corrido.map((p) => ({ incision: 0, ...p })), [cruce]), tipo).toEqual([])
      // Cada par —una punta en cada labio, a la misma altura— sigue a la misma altura.
      for (let i = 0; i + 1 < corrido.length; i += 2) expect(corrido[i + 1].t, `${tipo} ${i}`).toBe(corrido[i].t)
    }
  })

  it('sin drenaje, el plan queda igual', () => {
    const plan = planDelCierre(60, 'piel', 'corchete')
    expect(apartarDelDrenaje(plan, null)).toEqual({ plan, corridas: 0 })
  })
})

describe('el drenaje en la escena', () => {
  const mm = 0.001
  const n = new THREE.Vector3(0, 1, 0)
  const punta = new THREE.Vector3(0, -12 * mm, 0)
  const borde = new THREE.Vector3(40 * mm, 0, 0)
  const salida = new THREE.Vector3(65 * mm, 0, 0)

  it('el cruce va 5 mm bajo el labio, y el camino pasa por él de la punta a la salida', () => {
    const cruce = cruceBajoElLabio(borde, n, mm)
    expect(cruce.distanceTo(borde) / mm).toBeCloseTo(5, 6)
    expect(cruce.y).toBeLessThan(0)
    const camino = caminoBajoLaPiel(punta, cruce, salida, n, mm)
    expect(camino.puntos.length).toBe(5)
    expect(camino.puntos[0].equals(punta)).toBe(true)
    expect(camino.puntos[2].equals(cruce)).toBe(true)
    expect(camino.puntos[4].equals(salida)).toBe(true)
    // Por dentro mide más que en línea recta, y lo bajo del túnel va bajo la piel.
    expect(camino.dentroMm).toBeGreaterThan(punta.distanceTo(salida) / mm)
    expect(camino.puntos[3].y).toBeLessThan(0)
  })

  it('el tubo, la franja y los agujeros, todos bajo la piel; nada se pica, y al quitarlo se va', () => {
    const escena = new THREE.Scene()
    const camino = caminoBajoLaPiel(punta, cruceBajoElLabio(borde, n, mm), salida, n, mm)
    const juicio = juicioDelDrenaje({ planoYaCerrado: null, salidaALaLineaMm: 25, salidaEnLaHerida: false, dentroMm: camino.dentroMm })
    expect(juicio.acepta).toBe(true)
    const d = colocarElDrenaje(
      escena,
      camino,
      { perforadoDentroMm: juicio.perforadoDentroMm, recorteMm: juicio.recorteMm, salidaALaLineaMm: 25, cruces: [] },
      n,
      salida.clone().sub(borde),
      mm,
    )
    expect(d.grupo.parent).toBe(escena)
    expect(d.grupo.getObjectByName('drenaje_tubo')).toBeTruthy()
    expect(d.grupo.getObjectByName('drenaje_franja')).toBeTruthy()
    const agujeros = d.grupo.children.filter((o) => o.name === 'drenaje_agujero')
    expect(agujeros.length).toBe(agujerosBajoLaPiel(juicio.perforadoDentroMm))
    expect(agujeros.length).toBeGreaterThan(0)
    // Ninguno pasa de la contraabertura, a lo largo del tubo.
    const muestras = d.curva.getSpacedPoints(800)
    const alLargo = (p: THREE.Vector3) => {
      let mejor = 0
      for (let i = 1; i < muestras.length; i++) if (muestras[i].distanceTo(p) < muestras[mejor].distanceTo(p)) mejor = i
      return mejor
    }
    const deLaSalida = alLargo(d.salida)
    for (const a of agujeros) expect(alLargo(a.position)).toBeLessThan(deLaSalida)
    // Ni el tubo ni los agujeros estorban al clic que cose encima.
    d.grupo.traverse((o) => expect(o.userData.deInterfaz, o.name).toBe(true))
    const rayo = new THREE.Raycaster(new THREE.Vector3(20 * mm, 50 * mm, 0), new THREE.Vector3(0, -1, 0))
    expect(rayo.intersectObject(escena, true)).toEqual([])
    quitarElDrenaje(d)
    expect(d.grupo.parent).toBeNull()
  })

  it('los agujeros van de a dos cada 9 mm del tramo perforado', () => {
    expect(agujerosBajoLaPiel(0)).toBe(0)
    expect(agujerosBajoLaPiel(40)).toBe(8)
    expect(agujerosBajoLaPiel(PERFORADO_MM)).toBe(2 * Math.ceil((PERFORADO_MM - 4) / 9))
    expect(agujerosBajoLaPiel(PERFORADO_MM + 50)).toBe(agujerosBajoLaPiel(PERFORADO_MM))
  })
})
