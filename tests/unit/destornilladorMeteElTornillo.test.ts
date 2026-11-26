import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { INSTRUMENTAL_BASE } from '@/lib/instrumental'
import { avisoDeQueNoCalza, destornilladorDelNombre, juzgarElApriete } from '@/lib/bloqueoDelClavo'
import { companerosQueFaltan } from '@/lib/casoQuirurgico'
import {
  avisoSinDestornillador,
  conQueSeMete,
  destornilladorQuePide,
  slugDelDestornilladorQuePide,
  slugDelLimitadorQuePide,
  textoDeConQueSeMete,
} from '@/lib/destornilladorDelTornillo'
import { COMPANEROS_DE_LA_PLACA, COMPANEROS_DEL_CLAVO, COMPANEROS_DEL_TORNILLO, quePuedeColocar } from '@/lib/fijacion'
import { TORNILLOS_DE_CADA_IMPLANTE } from '../tornillosDeCadaImplante'

/**
 * El destornillador mete el tornillo (P-017 E4, D-440). Hasta entonces el tornillo de la mano entraba solo, con el arrastre, y el
 * destornillador servía únicamente para apretar lo ya puesto, con un segundo clic: un cortical de 4,5 entraba en una mesa sin el
 * hexagonal de 3,5, el único que le calza.
 */

const pieza = (slug: string) => {
  const i = INSTRUMENTAL_BASE.find((x) => x.slug === slug)
  if (!i) throw new Error(`${slug} no está en el catálogo`)
  return { id: slug, nombre: i.nombre, slug, icono: i.icono }
}
const mesa = (...slugs: string[]) => slugs.map(pieza)
const cortical = (d: number) => ({ bloqueado: false, diametroMm: d, deClavo: false })
const bloqueado = (d: number) => ({ bloqueado: true, diametroMm: d, deClavo: false })
const perno = { bloqueado: true, diametroMm: 5, deClavo: true }

describe('qué calza en cada cabeza', () => {
  it('es la misma respuesta que da el apriete: una sola tabla para elegir y para juzgar', () => {
    const destornilladores = INSTRUMENTAL_BASE.filter((i) => /destornillador/.test(i.slug)).map((i) => destornilladorDelNombre(i.nombre))
    for (const t of [cortical(2.4), cortical(3.5), cortical(4.5), cortical(6.5), bloqueado(2.4), bloqueado(3.5), bloqueado(5), perno]) {
      for (const d of destornilladores) {
        const juicio = juzgarElApriete({ tornillo: t, destornillador: d, limitadorNm: null })
        const aviso = avisoDeQueNoCalza(t, d)
        // Sin limitador un bloqueado de placa queda apretado con aviso: lo que dice que no calza es solo el aviso de la cabeza.
        expect(aviso === null, `${JSON.stringify(t)} con ${JSON.stringify(d)}`).toBe(juicio.apretado)
        if (aviso) expect(juicio.aviso).toBe(aviso)
      }
    }
  })
})

describe('con qué se mete cada tornillo', () => {
  const todos = mesa(
    'destornillador-hexagonal',
    'destornillador-hexagonal-3-5',
    'destornillador-stardrive-t8',
    'destornillador-stardrive',
    'destornillador-stardrive-t25',
    'limitador-torque-0-8',
    'limitador-torque',
    'limitador-torque-4-0',
  )

  it('el cortical de 3,5 en el hexagonal de 2,5, y el mismo modelo en 4,5 en el de 3,5, sin limitador', () => {
    expect(conQueSeMete(cortical(3.5), todos)).toMatchObject({ destornillador: { id: 'destornillador-hexagonal' }, limitador: null, limitadorNm: null })
    expect(conQueSeMete(cortical(4.5), todos)?.destornillador.id).toBe('destornillador-hexagonal-3-5')
    expect(conQueSeMete(cortical(6.5), todos)?.destornillador.id).toBe('destornillador-hexagonal-3-5')
    expect(conQueSeMete(cortical(2.4), todos)?.destornillador.id).toBe('destornillador-stardrive-t8')
  })

  it('el bloqueado de placa con su Stardrive y el limitador de su torque', () => {
    expect(conQueSeMete(bloqueado(2.4), todos)).toMatchObject({
      destornillador: { id: 'destornillador-stardrive-t8' },
      limitador: { id: 'limitador-torque-0-8' },
      limitadorNm: 0.8,
    })
    expect(conQueSeMete(bloqueado(3.5), todos)).toMatchObject({ destornillador: { id: 'destornillador-stardrive' }, limitadorNm: 1.5 })
    expect(conQueSeMete(bloqueado(5), todos)).toMatchObject({ destornillador: { id: 'destornillador-stardrive-t25' }, limitadorNm: 4 })
  })

  it('el perno del clavo con el T25 y sin limitador, aunque la mesa lo traiga', () => {
    expect(conQueSeMete(perno, todos)).toMatchObject({ destornillador: { id: 'destornillador-stardrive-t25' }, limitador: null, limitadorNm: null })
  })

  it('un limitador equivocado no se pone de oficio: sin el justo, ninguno', () => {
    const sinEl = conQueSeMete(bloqueado(5), mesa('destornillador-stardrive-t25', 'limitador-torque'))
    expect(sinEl).toMatchObject({ limitador: null, limitadorNm: null })
    // Y el apriete lo dice, con el que pide.
    expect(juzgarElApriete({ tornillo: bloqueado(5), destornillador: destornilladorDelNombre(sinEl!.destornillador.nombre), limitadorNm: null }).aviso).toMatch(
      /sin limitador.*limitador de 4 N·m/,
    )
  })

  it('sin uno que calce no hay con qué: el cortical de 4,5 en una mesa con solo el de 2,5', () => {
    expect(conQueSeMete(cortical(4.5), mesa('destornillador-hexagonal', 'destornillador-stardrive'))).toBeNull()
    expect(conQueSeMete(cortical(3.5), mesa('limitador-torque'))).toBeNull()
    expect(avisoSinDestornillador(cortical(4.5))).toBe(
      'El tornillo de 4,5 mm se mete con el destornillador hexagonal de 3,5, y la mesa no lo tiene: sin un destornillador que le calce, el tornillo no entra.',
    )
    expect(avisoSinDestornillador(bloqueado(2.4))).toMatch(/se mete con el Stardrive T8/)
  })

  it('entre varios: el usado antes si calza, el de la talla justa antes que el «Atornillador de bloqueo», y el más fino si no se juzga', () => {
    const viejo = { id: 'viejo', nombre: 'Atornillador de bloqueo', slug: null, icono: null }
    expect(conQueSeMete(bloqueado(2.4), [viejo, pieza('destornillador-stardrive-t8')])?.destornillador.id).toBe('destornillador-stardrive-t8')
    expect(conQueSeMete(bloqueado(2.4), [viejo])?.destornillador.id).toBe('viejo')
    expect(conQueSeMete(bloqueado(2.4), [viejo, pieza('destornillador-stardrive-t8')], 'viejo')?.destornillador.id).toBe('viejo')
    // El preferido que no calza no cuenta.
    expect(conQueSeMete(cortical(4.5), todos, 'destornillador-hexagonal')?.destornillador.id).toBe('destornillador-hexagonal-3-5')
    // Los de 1,5 y 2,0 no se juzgan (D-439): cualquiera calza, y se lleva el de punta más fina.
    expect(conQueSeMete(cortical(2), mesa('destornillador-stardrive-t25', 'destornillador-hexagonal'))?.destornillador.id).toBe('destornillador-hexagonal')
    expect(conQueSeMete(cortical(1.5), mesa('destornillador-hexagonal', 'destornillador-stardrive-t8'))?.destornillador.id).toBe('destornillador-stardrive-t8')
    expect(destornilladorQuePide(cortical(2))).toBeNull()
  })

  it('lo que dice la consola junto al tornillo de la mano', () => {
    expect(textoDeConQueSeMete(cortical(3.5), conQueSeMete(cortical(3.5), todos)!)).toBe(
      'Va cargado en la punta del destornillador hexagonal 2,5 con mango en T.',
    )
    expect(textoDeConQueSeMete(bloqueado(2.4), conQueSeMete(bloqueado(2.4), todos)!)).toBe(
      'Va cargado en la punta del destornillador Stardrive T8; el último giro, con el limitador de torque 0,8 N·m.',
    )
    const sinLimitador = conQueSeMete(bloqueado(5), mesa('destornillador-stardrive-t25'))!
    expect(textoDeConQueSeMete(bloqueado(5), sinLimitador)).toBe(
      'Va cargado en la punta del destornillador Stardrive T25. La mesa no trae el limitador de 4 N·m: se apretará sin él.',
    )
  })
})

describe('los slugs que pide cada cabeza existen, y cada tornillo suelto trae el suyo', () => {
  it('cada slug que se pide está en el catálogo', () => {
    for (const t of [cortical(2.4), cortical(3.5), cortical(4.5), cortical(6.5), bloqueado(2.4), bloqueado(3.5), bloqueado(5), perno]) {
      const d = slugDelDestornilladorQuePide(t)
      expect(d && INSTRUMENTAL_BASE.some((i) => i.slug === d), `${JSON.stringify(t)} → ${d}`).toBe(true)
      // Y el que se pide es uno que calza.
      expect(avisoDeQueNoCalza(t, destornilladorDelNombre(pieza(d!).nombre))).toBeNull()
      const l = slugDelLimitadorQuePide(t)
      if (t.bloqueado && !t.deClavo) expect(INSTRUMENTAL_BASE.some((i) => i.slug === l), `${l}`).toBe(true)
      else expect(l).toBeNull()
    }
  })

  it('COMPANEROS_DEL_TORNILLO es lo que pide cada tornillo del catálogo en el diámetro de su modelo', () => {
    const tornillos = INSTRUMENTAL_BASE.filter((i) => quePuedeColocar({ slug: i.slug })?.tipo === 'tornillo')
    expect(tornillos.map((i) => i.slug).sort()).toEqual(Object.keys(COMPANEROS_DEL_TORNILLO).sort())
    for (const i of tornillos) {
      const c = quePuedeColocar({ slug: i.slug })
      if (c?.tipo !== 'tornillo') continue
      const t = { bloqueado: c.bloqueado, diametroMm: c.diametroMm, deClavo: !!c.soloConClavo }
      expect(COMPANEROS_DEL_TORNILLO[i.slug], i.slug).toEqual([slugDelDestornilladorQuePide(t), slugDelLimitadorQuePide(t)].filter(Boolean))
    }
  })

  it('un tornillo suelto en una bandeja acotada trae su destornillador; una placa o un clavo, lo de siempre', () => {
    const doc = (slug: string) => ({ nombre: 'Caso', instrumental: [{ id: 1, nombre: pieza(slug).nombre, slug }], pasos: [] })
    expect(companerosQueFaltan(doc('tornillo-cortical-3-5'))).toEqual(['destornillador-hexagonal'])
    expect(companerosQueFaltan(doc('tornillo-esponjosa-6-5'))).toEqual(['destornillador-hexagonal-3-5'])
    expect(companerosQueFaltan(doc('tornillo-bloqueado-lcp-3-5'))).toEqual(['destornillador-stardrive', 'limitador-torque'])
    // El que ya está no se repite.
    const conElSuyo = { nombre: 'Caso', instrumental: [{ id: 1, nombre: 'Tornillo cortical 3,5 mm', slug: 'tornillo-cortical-3-5' }, { id: 2, nombre: 'Destornillador hexagonal 2,5 con mango en T', slug: 'destornillador-hexagonal' }], pasos: [] }
    expect(companerosQueFaltan(conElSuyo)).toEqual([])
    expect(companerosQueFaltan(doc('clavo-tibial-9x330'))).toEqual([...COMPANEROS_DEL_CLAVO['clavo-tibial-9x330']])
  })

  it('cada tornillo de cada placa y cada clavo tiene en esa misma bandeja con qué meterlo y, si es bloqueado de placa, su limitador', () => {
    const implantes = { ...COMPANEROS_DE_LA_PLACA, ...COMPANEROS_DEL_CLAVO }
    expect(Object.keys(TORNILLOS_DE_CADA_IMPLANTE).sort()).toEqual(Object.keys(implantes).sort())
    for (const [implante, tornillos] of Object.entries(TORNILLOS_DE_CADA_IMPLANTE)) {
      const bandeja = implantes[implante].map(pieza)
      for (const t of tornillos) {
        const tornillo = { ...t, deClavo: !!t.deClavo }
        const con = conQueSeMete(tornillo, bandeja)
        expect(con, `${implante}: el de ${t.diametroMm}${t.bloqueado ? ' bloqueado' : ''}`).not.toBeNull()
        if (t.bloqueado && !t.deClavo) expect(con?.limitadorNm, `${implante}: limitador del bloqueado de ${t.diametroMm}`).not.toBeNull()
      }
    }
  })
})

describe('el cableado en el lienzo y en la consola', () => {
  const lienzo = readFileSync(join(process.cwd(), 'src/components/simulador/LienzoQuirurgico.tsx'), 'utf8')
  const consola = readFileSync(join(process.cwd(), 'src/components/simulador/ConsolaQuirurgica.tsx'), 'utf8')

  it('ningún tornillo entra sin destornillador que calce: el de placa, el de la trayectoria y el perno', () => {
    expect(lienzo.match(/if \(faltaElDestornillador\(\)\) return/g)).toHaveLength(3)
  })

  it('los tres quedan apretados al meterlos, sin un segundo clic', () => {
    // El de placa se salta el apriete si el bloqueado no se trabó (D-441): sin rosca, el limitador no tiene en qué saltar.
    expect(lienzo.match(/const apriete = (?:a\.traba\?\.trabado === false \? null : )?apretarAlMeter\(puesto\)/g)).toHaveLength(3)
    // El limitador montado a mano manda; si no, el de la mesa.
    expect(lienzo).toContain('limitadorNm: taller.current.limitadorNm ?? d.limitadorNm')
  })

  it('el destornillador sigue a la cabeza del que entra, girando con ella, y se va al asentar o sacar el tornillo', () => {
    const posar = lienzo.slice(lienzo.indexOf('const posarElTornilloQueEntra = '), lienzo.indexOf('const asentarElTornillo = '))
    expect(posar).toMatch(/posarElDestornillador\([^;]*a\.salida, vueltas\)/)
    const asentar = lienzo.slice(lienzo.indexOf('const asentarElTornillo = '), lienzo.indexOf('taller.current.moverElTornillo = '))
    expect(asentar).toContain('esconderElDestornillador()')
    const sacar = lienzo.slice(lienzo.indexOf('taller.current.sacarElTornillo = '), lienzo.indexOf('const cerrarConElClic = '))
    expect(sacar).toContain('esconderElDestornillador()')
  })

  it('la consola elige con qué entra y se lo pasa al lienzo, con el diámetro elegido', () => {
    expect(consola).toMatch(/const con = conQueSeMete\(tornillo, mesa\)/)
    expect(consola).toContain('diametroMm: diametroDeTornillo ?? colocaDelElegido.diametroMm')
    expect(consola).toContain('destornillador: destornilladorParaElLienzo,')
  })
})
