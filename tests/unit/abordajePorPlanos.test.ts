import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  LIMITE_DEL_LABIO_MM,
  LIMITE_PARA_COLOCAR_MM,
  avisoDelClicSinEfecto,
  bajarAlMusculo,
  correrElApoyo,
  decidirElClicDelSeparador,
  invertirLaDireccion,
  ordenDeLosPlanos,
  type CandidatoDeHerida,
} from '@/lib/abordajePorPlanos'
import { retraerVertices } from '@/lib/retraccion'
import { aplicarUnaRetraccion, estadoDeLasRetracciones, retraccionActivaDe, type RetraccionDeMusculo } from '@/components/simulador/LienzoQuirurgico'
import { labioDeLoApartado } from '@/components/simulador/exposicionEnLaEscena'

/**
 * El abordaje por planos de corrido (P-004 E5, pedidos 8 y 10 de Cristóbal).
 *
 * Lo que se promete: el plano lo decide el clic, un músculo se separa con un clic sin abrir la ficha, el siguiente clic
 * deja el anterior retraído, y un músculo se puede apartar hacia el otro lado o correr a lo largo.
 */

const sinHerida = (plano: 'piel' | 'musculo'): CandidatoDeHerida => ({ plano, cercaMm: null })
const aMm = (plano: 'piel' | 'musculo', cercaMm: number): CandidatoDeHerida => ({ plano, cercaMm })

describe('decidirElClicDelSeparador · plano automático', () => {
  it('sobre el labio de una herida de la piel, apoya el separador en la piel', () => {
    const d = decidirElClicDelSeparador({ rolDelGolpe: 'piel', candidatos: [sinHerida('musculo'), aMm('piel', 2)], puedeSepararMusculos: true })
    expect(d).toEqual({ accion: 'colocar', plano: 'piel' })
  })

  it('el Farabeuf queda puesto en una herida del músculo sin haber elegido «Músculo» (el fallo de Cristóbal)', () => {
    // Antes: plano «piel» por omisión, sin herida en la piel, y el clic no hacía nada.
    const d = decidirElClicDelSeparador({ rolDelGolpe: 'musculo', candidatos: [aMm('musculo', 3), sinHerida('piel')], puedeSepararMusculos: true })
    expect(d).toEqual({ accion: 'colocar', plano: 'musculo' })
  })

  it('con heridas en los dos planos gana el que se ve bajo el cursor', () => {
    const candidatos = [aMm('musculo', 4), aMm('piel', 4)]
    expect(decidirElClicDelSeparador({ rolDelGolpe: 'piel', candidatos, puedeSepararMusculos: true })).toEqual({ accion: 'colocar', plano: 'piel' })
    expect(decidirElClicDelSeparador({ rolDelGolpe: 'musculo', candidatos, puedeSepararMusculos: true })).toEqual({ accion: 'colocar', plano: 'musculo' })
  })

  it('sobre un músculo, lejos de todo labio, lo separa de una vez', () => {
    const d = decidirElClicDelSeparador({ rolDelGolpe: 'musculo', candidatos: [aMm('piel', LIMITE_DEL_LABIO_MM + 1), sinHerida('musculo')], puedeSepararMusculos: true })
    expect(d).toEqual({ accion: 'separar-musculo' })
  })

  it('sin ninguna herida, un músculo a la vista también se separa', () => {
    const d = decidirElClicDelSeparador({ rolDelGolpe: 'musculo', candidatos: [sinHerida('musculo'), sinHerida('piel')], puedeSepararMusculos: true })
    expect(d).toEqual({ accion: 'separar-musculo' })
  })

  it('el que no puede separar músculos (el Hohmann apoya en el hueso) cae a la herida más cercana', () => {
    const d = decidirElClicDelSeparador({ rolDelGolpe: 'musculo', candidatos: [aMm('piel', 15)], puedeSepararMusculos: false })
    expect(d).toEqual({ accion: 'colocar', plano: 'piel' })
  })

  it('sobre la piel y lejos de toda herida no hace nada, y dice por qué', () => {
    const lejos = decidirElClicDelSeparador({ rolDelGolpe: 'piel', candidatos: [aMm('piel', LIMITE_PARA_COLOCAR_MM + 10)], puedeSepararMusculos: true })
    expect(lejos).toEqual({ accion: 'nada', motivo: 'lejos' })
    const sin = decidirElClicDelSeparador({ rolDelGolpe: 'piel', candidatos: [sinHerida('piel'), sinHerida('musculo')], puedeSepararMusculos: true })
    expect(sin).toEqual({ accion: 'nada', motivo: 'sin-herida' })
  })

  it('el límite del labio es inclusivo', () => {
    const d = decidirElClicDelSeparador({ rolDelGolpe: 'musculo', candidatos: [aMm('musculo', LIMITE_DEL_LABIO_MM)], puedeSepararMusculos: true })
    expect(d).toEqual({ accion: 'colocar', plano: 'musculo' })
  })

  it('sin nada bajo el cursor, la herida más profunda a distancia', () => {
    const d = decidirElClicDelSeparador({ rolDelGolpe: null, candidatos: [aMm('piel', 20), aMm('musculo', 25)], puedeSepararMusculos: true })
    expect(d).toEqual({ accion: 'colocar', plano: 'musculo' })
  })
})

describe('decidirElClicDelSeparador · plano forzado', () => {
  it('«Piel» busca solo en la piel, aunque el clic caiga sobre un músculo', () => {
    const d = decidirElClicDelSeparador({ rolDelGolpe: 'musculo', candidatos: [aMm('musculo', 2), sinHerida('piel')], planoForzado: 'piel', puedeSepararMusculos: true })
    expect(d).toEqual({ accion: 'nada', motivo: 'sin-herida' })
  })

  it('«Músculo» coloca en el músculo si la herida está cerca, y nunca retrae', () => {
    const cerca = decidirElClicDelSeparador({ rolDelGolpe: 'musculo', candidatos: [aMm('musculo', 20)], planoForzado: 'musculo', puedeSepararMusculos: true })
    expect(cerca).toEqual({ accion: 'colocar', plano: 'musculo' })
    const lejos = decidirElClicDelSeparador({ rolDelGolpe: 'musculo', candidatos: [aMm('musculo', 80)], planoForzado: 'musculo', puedeSepararMusculos: true })
    expect(lejos).toEqual({ accion: 'nada', motivo: 'lejos' })
  })

  it('`auto` explícito es lo mismo que no decir nada', () => {
    const entrada = { rolDelGolpe: 'musculo', candidatos: [sinHerida('musculo'), sinHerida('piel')], puedeSepararMusculos: true }
    expect(decidirElClicDelSeparador({ ...entrada, planoForzado: 'auto' })).toEqual(decidirElClicDelSeparador(entrada))
  })
})

describe('el orden de los planos y los avisos', () => {
  it('sobre la piel se prueba la piel primero; en cualquier otro caso, lo más profundo', () => {
    expect(ordenDeLosPlanos('piel')).toEqual(['piel', 'musculo'])
    expect(ordenDeLosPlanos('musculo')).toEqual(['musculo', 'piel'])
    expect(ordenDeLosPlanos(null)).toEqual(['musculo', 'piel'])
  })

  it('los avisos dicen qué falta', () => {
    expect(avisoDelClicSinEfecto('sin-herida', false, true)).toContain('haga clic en un músculo')
    expect(avisoDelClicSinEfecto('sin-herida', true, true)).toContain('Automático')
    expect(avisoDelClicSinEfecto('lejos', true, true)).toContain('borde de la herida')
  })
})

describe('apartar hacia el otro lado y correr a lo largo', () => {
  it('invertir la dirección la cambia de signo y volver a invertir la devuelve', () => {
    const d: [number, number, number] = [0.3, -0.5, 0.8]
    const al = invertirLaDireccion(d)
    expect(al).toEqual([-0.3, 0.5, -0.8])
    expect(invertirLaDireccion(al)).toEqual(d)
  })

  it('correr el apoyo suma el eje por la distancia', () => {
    expect(correrElApoyo([1, 2, 3], [0, 0, 1], 0.5)).toEqual([1, 2, 3.5])
    expect(correrElApoyo([1, 2, 3], [0, 0, 1], -2)).toEqual([1, 2, 1])
  })

  it('con la dirección invertida los vértices cercanos van al lado contrario y cerrar los devuelve', () => {
    const original = Float32Array.from([0, 0, 0, 0.01, 0, 0, 0.5, 0, 0])
    const destino = new Float32Array(original.length)
    retraerVertices(original, destino, [0, 0, 0], [0, 1, 0], 0.02, 0.04)
    const arriba = destino[1]
    expect(arriba).toBeGreaterThan(0)
    retraerVertices(original, destino, [0, 0, 0], invertirLaDireccion([0, 1, 0]), 0.02, 0.04)
    expect(destino[1]).toBeCloseTo(-arriba, 9)
    // El vértice lejano no se entera en ningún sentido.
    expect(destino[7]).toBe(0)
  })
})

describe('la lista de las retracciones', () => {
  const unaRetraccion = (id: number, nodo: string): RetraccionDeMusculo => {
    const malla = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.04, 10, 2, 2), new THREE.MeshStandardMaterial())
    malla.name = nodo
    const p = malla.geometry.getAttribute('position') as THREE.BufferAttribute
    return {
      id,
      nodo,
      nombre: 'Farabeuf',
      malla,
      original: Float32Array.from(p.array as ArrayLike<number>),
      apoyo: new THREE.Vector3(-0.2, 0, 0),
      direccion: new THREE.Vector3(0, 1, 0),
      aperturaMm: 10,
      maximoMm: 40,
    }
  }

  it('sin elegir ninguna, la activa es la última; elegida una, es esa', () => {
    const lista = [unaRetraccion(1, 'Tibial_anterior'), unaRetraccion(2, 'Extensor_largo')]
    expect(retraccionActivaDe({ retracciones: lista })?.id).toBe(2)
    expect(retraccionActivaDe({ retracciones: lista, retraccionActiva: 1 })?.id).toBe(1)
    // Una elegida que ya no está puesta no deja a la rueda sin músculo.
    expect(retraccionActivaDe({ retracciones: lista, retraccionActiva: 9 })?.id).toBe(2)
  })

  it('el estado marca una sola fila como activa', () => {
    const lista = [unaRetraccion(1, 'Tibial_anterior'), unaRetraccion(2, 'Extensor_largo')]
    const estado = estadoDeLasRetracciones({ retracciones: lista, retraccionActiva: 1 })
    expect(estado.lista.map((f) => f.activa)).toEqual([true, false])
    expect(estado.lista.map((f) => f.id)).toEqual([1, 2])
  })

  it('dos músculos retraídos a la vez no se pisan: cada uno tiene su malla y sus originales', () => {
    const a = unaRetraccion(1, 'Tibial_anterior')
    const b = unaRetraccion(2, 'Extensor_largo')
    expect(aplicarUnaRetraccion(a, 0.001)).toBe(true)
    expect(aplicarUnaRetraccion(b, 0.001)).toBe(true)
    const ya = Array.from((a.malla.geometry.getAttribute('position') as THREE.BufferAttribute).array)
    b.aperturaMm = 0
    aplicarUnaRetraccion(b, 0.001)
    expect(Array.from((a.malla.geometry.getAttribute('position') as THREE.BufferAttribute).array)).toEqual(ya)
  })
})

describe('el cableado', () => {
  const fuente = (...partes: string[]) => readFileSync(join(process.cwd(), ...partes), 'utf8').replace(/\r\n/g, '\n')
  const lienzo = fuente('src', 'components', 'simulador', 'LienzoQuirurgico.tsx')
  const consola = fuente('src', 'components', 'simulador', 'ConsolaQuirurgica.tsx')

  it('el lienzo decide con la función de lib y ya no exige un músculo elegido en la ficha', () => {
    expect(lienzo).toContain('decidirElClicDelSeparador({')
    expect(lienzo).not.toContain('es el músculo que eligió para separar')
    expect(lienzo).toContain("planoDelSeparador = 'auto'")
  })

  it('el panel arranca en «Automático» y lista las estructuras separadas con «Cortar» y «Otro lado»', () => {
    expect(consola).toContain("useState<'auto' | CapaDeLaHerida>('auto')")
    expect(consola).toContain('Estructuras separadas')
    expect(consola).toContain('cortarElMusculoSeparado(r.nodo)')
    expect(consola).toContain('invertirRetraccion(r.id)')
  })

  it('«ya hay uno aquí» solo en la misma herida: la mitad del brazo de una L no es la mitad de la vertical (D-421)', () => {
    const colocar = lienzo.slice(lienzo.indexOf('const colocarSeparador = '), lienzo.indexOf('const dejarElSeparador = '))
    const cercanos = colocar.slice(colocar.indexOf('const cercanos = '), colocar.indexOf('const igual = '))
    expect(cercanos).toContain('q.datos.incision === undefined || q.datos.incision === c.herida.incision')
    expect(cercanos).toContain('Math.abs(q.datos.posicion - posicion) < 0.08')
  })

  it('Mayúsculas + rueda corre la zona retraída solo cuando hay un músculo retraído', () => {
    expect(consola).toMatch(/const correLaRetraccion = ruedaDelInstrumento === 'separa' && retracciones\.length > 0/)
    expect(consola).toContain('m.correrRetraccion(sentido * 2)')
  })
})

describe('el labio crece con la vista', () => {
  it('con la pierna entera a la vista un clic a 14 mm del labio sigue siendo del labio, no del músculo', () => {
    const entrada = { rolDelGolpe: 'musculo', candidatos: [aMm('musculo', 14)], puedeSepararMusculos: true }
    expect(decidirElClicDelSeparador(entrada)).toEqual({ accion: 'separar-musculo' })
    expect(decidirElClicDelSeparador({ ...entrada, limiteDelLabioMm: 24 })).toEqual({ accion: 'colocar', plano: 'musculo' })
  })

  it('nunca baja del límite de siempre, ni siquiera con el zoom encima', () => {
    const entrada = { rolDelGolpe: 'musculo', candidatos: [aMm('musculo', LIMITE_DEL_LABIO_MM - 1)], puedeSepararMusculos: true, limiteDelLabioMm: 0.5 }
    expect(decidirElClicDelSeparador(entrada)).toEqual({ accion: 'colocar', plano: 'musculo' })
  })
})

describe('cortar un músculo retraído', () => {
  const lienzo = readFileSync(join(process.cwd(), 'src', 'components', 'simulador', 'LienzoQuirurgico.tsx'), 'utf8').replace(/\r\n/g, '\n')

  it('la retracción de la malla que se corta se retira de la lista: sus originales eran los de la geometría vieja', () => {
    expect(lienzo).toMatch(/const cortadosRetraidos = \(t\.retracciones \?\? \[\]\)\.filter\(\(r\) => hechas\.some\(\(h\) => h\.malla === r\.malla\)\)/)
  })

  it('volver a pinchar un músculo cuya malla cambió parte de las posiciones de ahora y no de las viejas', () => {
    expect(lienzo).toContain('previa && previa.original.length === atributo.array.length ? previa.original')
  })
})

/**
 * «Al músculo» sin herida en el músculo (D-466). Cristóbal, en el clavo tibial: abrió el peritenon y los Farabeuf «no se
 * profundizaron más allá de la fascia». El tendón rotuliano no se corta para pasar: se aparta entero.
 */
describe('bajar al músculo sin herida en él', () => {
  const bajo = {
    heridaBajoLaHoja: false,
    hayHeridasEnElMusculo: false,
    deMano: true,
    debajo: 'musculo' as const,
    loApartaOtro: false,
    nombre: 'Recto femoral izquierdo',
  }

  it('con el peritenon abierto, la hoja de mano baja y aparta entero el tendón de debajo', () => {
    expect(bajarAlMusculo(bajo)).toEqual({ accion: 'apartar-entero' })
    // También con heridas del músculo en otra parte del campo: la que manda es la de debajo de la hoja.
    expect(bajarAlMusculo({ ...bajo, hayHeridasEnElMusculo: true })).toEqual({ accion: 'apartar-entero' })
  })

  it('con una herida del músculo bajo la hoja se apoya en su labio, como antes', () => {
    expect(bajarAlMusculo({ ...bajo, heridaBajoLaHoja: true, hayHeridasEnElMusculo: true })).toEqual({ accion: 'a-su-herida' })
  })

  it('un autoestático no aparta un tendón entero: abre los dos labios y necesita una herida', () => {
    const d = bajarAlMusculo({ ...bajo, deMano: false })
    expect(d.accion).toBe('quedarse')
    // El aviso de siempre, palabra por palabra.
    expect(d.accion === 'quedarse' && d.aviso).toBe('Todavía no hay herida en el músculo: ábrala con el bisturí profundo o con la disección roma.')
    const conOtras = bajarAlMusculo({ ...bajo, deMano: false, hayHeridasEnElMusculo: true })
    expect(conOtras.accion === 'quedarse' && conOtras.aviso).toBe('Ahí no hay herida en el músculo: el separador se queda donde está.')
  })

  it('sin nada blando debajo se queda, y lo dice: sobre el hueso o con la fascia todavía cerrada', () => {
    const hueso = bajarAlMusculo({ ...bajo, debajo: 'hueso' })
    expect(hueso.accion).toBe('quedarse')
    expect(hueso.accion === 'quedarse' && hueso.aviso).toMatch(/hueso/)
    const fascia = bajarAlMusculo({ ...bajo, debajo: 'fascia-cerrada' })
    expect(fascia.accion === 'quedarse' && fascia.aviso).toMatch(/fascia sigue cerrada/)
    const nada = bajarAlMusculo({ ...bajo, debajo: 'nada' })
    expect(nada.accion === 'quedarse' && nada.aviso).toBe('Todavía no hay herida en el músculo: ábrala con el bisturí profundo o con la disección roma.')
  })

  it('lo que ya aparta la hoja de enfrente no lo aparta también esta: un tendón entero no se corre hacia los dos lados', () => {
    const d = bajarAlMusculo({ ...bajo, loApartaOtro: true })
    expect(d.accion).toBe('quedarse')
    expect(d.accion === 'quedarse' && d.aviso).toMatch(/^El otro separador ya aparta «Recto femoral izquierdo» hacia su lado/)
    expect(d.accion === 'quedarse' && d.aviso).toMatch(/corte a lo largo con el bisturí profundo/)
    // Sin género: en la cadera lo de debajo es la cintilla iliotibial, y «ya lo aparta… divídalo» salía en masculino.
    const cintilla = bajarAlMusculo({ ...bajo, loApartaOtro: true, nombre: 'Cintilla iliotibial derecha' })
    expect(cintilla.accion === 'quedarse' && cintilla.aviso).not.toMatch(/ya lo aparta|abrirlo|divídalo|entero/)
  })

  it('una banda más ancha de lo que la hoja corre no se aparta de una pieza: se pide cortarla a lo largo', () => {
    // La cadera del PFNA (2026-11-28): bajo la fascia lata está la cintilla iliotibial, y apartada con la hoja abierta del
    // todo seguía tapando la línea de la herida.
    const cintilla = { ...bajo, nombre: 'Cintilla iliotibial derecha', demasiadoAncho: true }
    const d = bajarAlMusculo(cintilla)
    expect(d.accion).toBe('quedarse')
    expect(d.accion === 'quedarse' && d.aviso).toBe(
      'Ni con la hoja abierta del todo se despeja la herida: «Cintilla iliotibial derecha» sigue debajo, de lado a lado. Para pasar, corte a lo largo con el bisturí profundo.',
    )
    // La herida sigue mandando, y lo de antes de probar también: el ancho solo se mira para lo que se iba a apartar.
    expect(bajarAlMusculo({ ...cintilla, heridaBajoLaHoja: true })).toEqual({ accion: 'a-su-herida' })
    const hueso = bajarAlMusculo({ ...cintilla, debajo: 'hueso' })
    expect(hueso.accion === 'quedarse' && hueso.aviso).toMatch(/^Bajo la hoja está el hueso/)
    // Sin el ancho medido, la misma entrada aparta.
    expect(bajarAlMusculo({ ...cintilla, demasiadoAncho: false })).toEqual({ accion: 'apartar-entero' })
  })

  it('el borde que la hoja engancha está donde la retracción deja su apoyo, también con el nodo escalado y girado', () => {
    // El tendón dentro de un nodo con escala 2 y un giro: si `labioDeLoApartado` y `aplicarUnaRetraccion` contaran el corrimiento
    // distinto, la hoja quedaría lejos del tendón que dice sostener.
    const padre = new THREE.Group()
    padre.scale.setScalar(2)
    padre.rotation.set(0.3, -0.5, 0.2)
    padre.position.set(0.1, 0.4, -0.2)
    const malla = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.04, 20, 2, 2), new THREE.MeshStandardMaterial())
    padre.add(malla)
    padre.updateMatrixWorld(true)
    const posiciones = malla.geometry.getAttribute('position') as THREE.BufferAttribute
    // Un vértice de la cara de arriba, en el medio: ahí se apoya la hoja.
    const apoyo = new THREE.Vector3(0, 0.02, 0)
    let indice = -1
    for (let i = 0; i < posiciones.count; i++) {
      if (new THREE.Vector3().fromBufferAttribute(posiciones, i).distanceTo(apoyo) < 1e-9) indice = i
    }
    expect(indice).toBeGreaterThanOrEqual(0)
    const r: RetraccionDeMusculo = {
      id: 1,
      nodo: 'Recto_femoral_izquierdo_1',
      nombre: 'Farabeuf',
      malla,
      original: Float32Array.from(posiciones.array as ArrayLike<number>),
      apoyo,
      direccion: new THREE.Vector3(1, 0, 1).normalize(),
      aperturaMm: 18,
      maximoMm: 40,
    }
    expect(aplicarUnaRetraccion(r, 0.001)).toBe(true)
    const dondeQuedo = malla.localToWorld(new THREE.Vector3().fromBufferAttribute(posiciones, indice))
    const labio = labioDeLoApartado(r, 0.001)
    // Las posiciones de la malla son de 32 bits: a la milésima de milímetro (1 mm = 0,001 aquí) es el mismo punto.
    expect(labio.ahora.distanceTo(dondeQuedo)).toBeLessThan(1e-6)
    expect(labio.reposo.distanceTo(malla.localToWorld(apoyo.clone()))).toBeLessThan(1e-6)
    // Y se corrió de verdad lo que dice la apertura: 18 mm, que con la escala 2 del nodo son 36 en el mundo.
    expect(labio.ahora.distanceTo(labio.reposo)).toBeCloseTo(0.036, 6)
  })
})
