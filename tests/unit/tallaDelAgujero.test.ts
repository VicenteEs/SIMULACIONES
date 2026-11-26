import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { comportamientoDelInstrumento } from '@/lib/comportamientoDelInstrumento'
import { avisoDeCalibre, loQueFaltaPara, type EstadoDelAgujero } from '@/lib/fijacion'
import {
  PROFUNDIDAD_DEL_LECHO_MM,
  espesorDesdeElAsiento,
  estadoTrasTallar,
  juzgarAntesDeTallar,
  nombreDeLaTalla,
  notaDeLaRosca,
  notaDelTornilloLibre,
  pilotoDelMachuelo,
  textoDelAvellanado,
} from '@/lib/tallaDelAgujero'
import { instrumentoDeLaEtapa } from '@/lib/tornillos'

// El avellanador y el machuelo (P-017 E1, D-435). Hasta D-435 eran brocas de 6,0 y 3,5 mm: al retirarlos el agujero quedaba
// anotado con ese calibre y sin medida, y el cortical de 3,5 que venía después avisaba de un agujero ancho.

const perforado = (diametroMm: number, extra: Partial<EstadoDelAgujero> = {}): EstadoDelAgujero => ({
  perforado: { diametroMm, profundidadMm: 24, bicortical: true },
  medido: null,
  ...extra,
})

describe('antes de tallar', () => {
  it('el avellanador no entra por una placa: el orificio ya es el asiento', () => {
    const j = juzgarAntesDeTallar({ talla: 'avellanado', diametroMm: 6, estado: perforado(2.5), enPlaca: true })
    expect(j.puede).toBe(false)
    expect(j.aviso).toContain('A través de la placa no se avellana')
  })

  it('ninguno de los dos perfora: sin agujero no hay qué tallar', () => {
    for (const talla of ['avellanado', 'rosca'] as const) {
      const j = juzgarAntesDeTallar({ talla, diametroMm: talla === 'rosca' ? 3.5 : 6, estado: undefined, enPlaca: false })
      expect(j.puede).toBe(false)
      expect(j.aviso).toMatch(/primero se perfora/)
    }
  })

  it('el avellanador entra por la trayectoria perforada, una sola vez', () => {
    expect(juzgarAntesDeTallar({ talla: 'avellanado', diametroMm: 6, estado: perforado(2.5), enPlaca: false })).toEqual({ puede: true, aviso: null })
    const otra = juzgarAntesDeTallar({ talla: 'avellanado', diametroMm: 6, estado: perforado(2.5, { avellanado: true }), enPlaca: false })
    expect(otra.puede).toBe(false)
    expect(otra.aviso).toContain('ya tiene su asiento')
  })

  it('el machuelo de 3,5 solo rosca su piloto de 2,5', () => {
    expect(pilotoDelMachuelo(3.5)).toBe(2.5)
    expect(pilotoDelMachuelo(4.5)).toBe(3.2)
    expect(juzgarAntesDeTallar({ talla: 'rosca', diametroMm: 3.5, estado: perforado(2.5), enPlaca: true }).puede).toBe(true)
    expect(juzgarAntesDeTallar({ talla: 'rosca', diametroMm: 3.5, estado: perforado(2.5), enPlaca: false }).puede).toBe(true)

    const deslizamiento = juzgarAntesDeTallar({ talla: 'rosca', diametroMm: 3.5, estado: perforado(3.5), enPlaca: false })
    expect(deslizamiento.puede).toBe(false)
    expect(deslizamiento.aviso).toContain('deslizamiento')

    const delBloqueado = juzgarAntesDeTallar({ talla: 'rosca', diametroMm: 3.5, estado: perforado(2.8), enPlaca: true })
    expect(delBloqueado.puede).toBe(false)
    expect(delBloqueado.aviso).toContain('la rosca quedaría baja')

    const estrecho = juzgarAntesDeTallar({ talla: 'rosca', diametroMm: 3.5, estado: perforado(2), enPlaca: true })
    expect(estrecho.puede).toBe(false)
    expect(estrecho.aviso).toContain('no entra sin romperse')
  })
})

describe('lo que queda en el agujero', () => {
  it('avellanar no cambia el calibre, y deja la medida sin valor', () => {
    const antes = perforado(2.5, { medido: { espesorMm: 22, sugeridoMm: 24 } })
    const r = estadoTrasTallar({ talla: 'avellanado', diametroMm: 6, estado: antes, profundidadMm: PROFUNDIDAD_DEL_LECHO_MM, salidaPorLaOpuestaMm: 22 })
    expect(r.estado.perforado).toEqual(antes.perforado)
    expect(r.estado.avellanado).toBe(true)
    expect(r.estado.medido).toBeNull()
    expect(r.texto).toContain('Vuelva a medir')
    expect(r.atencion).toBe(true)
    // Y el agujero vuelve a pedir el medidor antes del tornillo.
    expect(loQueFaltaPara('atornillar', r.estado)).toBe('medir')
  })

  it('avellanado antes de medir, que es el orden de AO, no da que corregir', () => {
    const r = estadoTrasTallar({ talla: 'avellanado', diametroMm: 6, estado: perforado(2.5), profundidadMm: PROFUNDIDAD_DEL_LECHO_MM, salidaPorLaOpuestaMm: 22 })
    expect(r.atencion).toBe(false)
    expect(r.texto).toContain('Ahora se mide')
  })

  it('un roce no es un asiento, y medio asiento se dice', () => {
    const roce = estadoTrasTallar({ talla: 'avellanado', diametroMm: 6, estado: perforado(2.5), profundidadMm: 0.3, salidaPorLaOpuestaMm: 22 })
    expect(roce.estado.avellanado).toBeUndefined()
    expect(roce.texto).toContain('apenas rozó')
    const medio = estadoTrasTallar({ talla: 'avellanado', diametroMm: 6, estado: perforado(2.5), profundidadMm: 1, salidaPorLaOpuestaMm: 22 })
    expect(medio.estado.avellanado).toBe(true)
    expect(medio.texto).toContain('(a medias)')
    expect(medio.atencion).toBe(true)
  })

  it('el machuelo deja la rosca y conserva la medida y el calibre', () => {
    const antes = perforado(2.5, { medido: { espesorMm: 22, sugeridoMm: 24 } })
    const hasta = estadoTrasTallar({ talla: 'rosca', diametroMm: 3.5, estado: antes, profundidadMm: 22, salidaPorLaOpuestaMm: 22 })
    expect(hasta.estado).toEqual({ ...antes, roscado: 'bicortical' })
    expect(hasta.atencion).toBe(false)
    const corto = estadoTrasTallar({ talla: 'rosca', diametroMm: 3.5, estado: antes, profundidadMm: 8, salidaPorLaOpuestaMm: 22 })
    expect(corto.estado.roscado).toBe('cercana')
    expect(corto.atencion).toBe(true)
  })

  it('después de tallar, el cortical de 3,5 no avisa de calibre: el agujero sigue siendo de 2,5', () => {
    let estado = perforado(2.5)
    estado = estadoTrasTallar({ talla: 'avellanado', diametroMm: 6, estado, profundidadMm: 1.5, salidaPorLaOpuestaMm: 22 }).estado
    estado = estadoTrasTallar({ talla: 'rosca', diametroMm: 3.5, estado, profundidadMm: 22, salidaPorLaOpuestaMm: 22 }).estado
    expect(avisoDeCalibre(estado.perforado!.diametroMm, 3.5, { tipo: 'cortical' })).toBeNull()
  })

  it('se mide desde el fondo del asiento', () => {
    expect(espesorDesdeElAsiento(22, true)).toBe(22 - PROFUNDIDAD_DEL_LECHO_MM)
    expect(espesorDesdeElAsiento(22, false)).toBe(22)
    expect(espesorDesdeElAsiento(1, true)).toBe(0)
  })
})

describe('lo que se dice', () => {
  it('el nombre y la lectura del asiento', () => {
    expect(nombreDeLaTalla('avellanado', 6)).toBe('Avellanador Ø 6,0 mm')
    expect(nombreDeLaTalla('rosca', 3.5)).toBe('Machuelo Ø 3,5 mm')
    expect(textoDelAvellanado(0.6)).toBe('asiento de 0,6 de 1,5 mm')
    expect(textoDelAvellanado(1.5)).toContain('tallado: retírelo')
  })

  it('el tornillo sin placa sin avellanar sobresale; avellanado y roscado, se dice', () => {
    expect(notaDelTornilloLibre({ bloqueado: false, estado: perforado(2.5) })).toContain('sobresale')
    expect(notaDelTornilloLibre({ bloqueado: false, estado: perforado(2.5, { avellanado: true }) })).toBeNull()
    expect(notaDelTornilloLibre({ bloqueado: false, estado: perforado(2.5, { avellanado: true, roscado: 'bicortical' }) })).toBe(
      'Entró por la rosca tallada con el machuelo.',
    )
    expect(notaDelTornilloLibre({ bloqueado: true, estado: perforado(2.8) })).toBeNull()
    expect(notaDeLaRosca(perforado(2.5, { roscado: 'cercana' }))).toContain('solo a la cortical cercana')
    expect(notaDeLaRosca(undefined)).toBeNull()
  })
})

describe('en el catálogo', () => {
  it('tallan, no perforan: por su slug y por su nombre', () => {
    expect(comportamientoDelInstrumento({ slug: 'avellanador', nombre: 'Avellanador 6,0 mm' }).perfora?.talla).toBe('avellanado')
    expect(comportamientoDelInstrumento({ slug: 'machuelo-3-5', nombre: 'Machuelo 3,5 mm' }).perfora).toMatchObject({ talla: 'rosca', diametroMm: 3.5 })
    expect(comportamientoDelInstrumento({ nombre: 'Avellanador para tornillos de 3,5' }).perfora?.talla).toBe('avellanado')
    expect(comportamientoDelInstrumento({ nombre: 'Machuelo 4,5 mm' }).perfora).toMatchObject({ talla: 'rosca', diametroMm: 4.5 })
    expect(comportamientoDelInstrumento({ slug: 'broca-2-5', nombre: 'Broca AO 2,5 mm' }).perfora?.talla).toBeUndefined()
  })

  it('la secuencia no ofrece el avellanador como la broca del tiempo «brocar»', () => {
    // Como lo cablea la consola: una bandeja con el avellanador y el machuelo antes de la broca.
    const bandeja = [
      { id: 'a', slug: 'avellanador', nombre: 'Avellanador 6,0 mm' },
      { id: 'm', slug: 'machuelo-3-5', nombre: 'Machuelo 3,5 mm' },
      { id: 'k', slug: 'aguja-kirschner', nombre: 'Aguja de Kirschner 1,6 mm' },
      { id: 'b', slug: 'broca-2-5', nombre: 'Broca AO 2,5 mm' },
    ]
    const elegida = instrumentoDeLaEtapa('brocar', bandeja, (i) => {
      const c = comportamientoDelInstrumento(i)
      return { perfora: !!c.perfora && !c.perfora.talla && !c.perfora.alambre, mide: false, tornillo: false, diametroMm: c.perfora?.diametroMm }
    })
    expect(elegida?.id).toBe('b')
    const consola = readFileSync(join(__dirname, '..', '..', 'src', 'components', 'simulador', 'ConsolaQuirurgica.tsx'), 'utf8')
    expect(consola).toContain('perfora: !!c.perfora && !c.perfora.talla && !c.perfora.alambre,')
  })
})

describe('el cableado del lienzo', () => {
  const lienzo = readFileSync(join(__dirname, '..', '..', 'src', 'components', 'simulador', 'LienzoQuirurgico.tsx'), 'utf8')

  it('al retirarlos, el agujero se talla y no se vuelve a anotar como perforado', () => {
    const terminar = lienzo.slice(lienzo.indexOf('const terminarPerforacion = () => {'))
    // Antes que la aguja y que el túnel: lo que viene después reescribe el agujero con el calibre del instrumento.
    expect(terminar.indexOf('tallarElAgujero(p, config.talla')).toBeGreaterThan(0)
    expect(terminar.indexOf('tallarElAgujero(p, config.talla')).toBeLessThan(terminar.indexOf('if (config.alambre)'))
  })

  it('solo empiezan sobre un agujero de la placa o la trayectoria, y con el juicio de antes', () => {
    const empezar = lienzo.slice(lienzo.indexOf('const empezarPerforacion = (golpe'), lienzo.indexOf('const avisarDeLoQueAtraviesa'))
    expect(empezar).toContain('juzgarAntesDeTallar(')
    // Desde P-017 E10 la expresión se parte en líneas: también decide hasta dónde llega la broca que choca con el clavo.
    expect(empezar).toMatch(/maxima:\s*config\.talla === 'avellanado'\s*\?\s*hastaElHombro/)
  })

  it('medir no borra lo demás del agujero', () => {
    expect(lienzo).toContain('placa.agujeros.set(agujero, { ...placa.agujeros.get(agujero)!, medido:')
    expect(lienzo).toContain('libre.estado = { ...libre.estado, medido: { espesorMm: espesor, sugeridoMm: sugerido } }')
  })
})
