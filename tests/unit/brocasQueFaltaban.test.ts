import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { INSTRUMENTAL_BASE } from '@/lib/instrumental'
import { comportamientoDelInstrumento } from '@/lib/comportamientoDelInstrumento'
import {
  BROCA_DEL_TORNILLO,
  COMPANEROS_DE_LA_PLACA,
  COMPANEROS_DEL_CLAVO,
  brocaDelTornillo,
  claseDelTornillo,
  largoQueSeOfrece,
  quePuedeColocar,
  serieDelTornillo,
} from '@/lib/fijacion'
import {
  diametroQueEntra,
  diametrosDelTipo,
  diametrosDelTornillo,
  esAgujeroDeDeslizamiento,
  instrumentoDeLaEtapa,
  loQueSigueTrasPerforar,
  nombreDeLaRosca,
  preferenciasDeLaPlacaFijada,
  roscaDelTornillo,
  roscaPorOmision,
  roscasDelTornillo,
  siguienteDeLaSecuencia,
  textoDeLaSecuencia,
  tipoDelTornillo,
  tornilloDelDeslizamiento,
  type QueHaceElCandidato,
} from '@/lib/tornillos'
import { companerosQueFaltan } from '@/lib/casoQuirurgico'
import { resultadoDeLaRoscaParcial, resultadoDelDeslizamiento } from '@/lib/compresion'

/**
 * Las brocas que faltaban y la rosca del esponjosa de 6,5 (P-017 E2, D-438).
 */

const BROCAS = INSTRUMENTAL_BASE.filter((i) => {
  const c = comportamientoDelInstrumento(i)
  return !!c.perfora && !c.perfora.talla && !c.perfora.alambre
})
const calibresDeLaBandeja = BROCAS.map((i) => comportamientoDelInstrumento(i).perfora?.diametroMm ?? -1)
const hayBroca = (mm: number) => calibresDeLaBandeja.some((d) => Math.abs(d - mm) < 0.05)

/** La bandeja entera del catálogo base, con ids, como la recibe la consola. */
const BANDEJA = INSTRUMENTAL_BASE.map((i, n) => ({ ...i, id: String(n + 1) }))
const queHace = (i: (typeof BANDEJA)[number]): QueHaceElCandidato => {
  const c = comportamientoDelInstrumento(i)
  const tornillo = c.coloca?.tipo === 'tornillo' ? c.coloca : null
  return {
    perfora: !!c.perfora && !c.perfora.talla && !c.perfora.alambre,
    mide: !!c.mide,
    tornillo: !!tornillo,
    diametroMm: c.perfora?.diametroMm ?? tornillo?.diametroMm,
    diametrosMm: tornillo ? diametrosDelTornillo(tipoDelTornillo(i), tornillo) : undefined,
    clase: tornillo ? claseDelTornillo(tornillo, tipoDelTornillo(i)) : undefined,
  }
}

describe('las brocas de 4,3, 4,2 y 1,1', () => {
  it('están en el catálogo, perforan con su calibre y no tallan', () => {
    for (const [slug, mm] of [
      ['broca-4-3', 4.3],
      ['broca-4-2', 4.2],
      ['broca-1-1', 1.1],
    ] as const) {
      const fila = INSTRUMENTAL_BASE.find((i) => i.slug === slug)
      expect(fila, slug).toBeDefined()
      const c = comportamientoDelInstrumento(fila!)
      expect(c.perfora?.diametroMm).toBe(mm)
      expect(c.perfora?.talla).toBeUndefined()
      // Por el nombre también: un catálogo que la trajo sin `slug` la reconoce igual.
      expect(comportamientoDelInstrumento({ nombre: fila!.nombre }).perfora?.diametroMm).toBe(mm)
    }
  })

  it('cada broca de la tabla de D-300 está en la bandeja', () => {
    const faltan = Object.values(BROCA_DEL_TORNILLO)
      .flatMap((porDiametro) => Object.values(porDiametro))
      .filter((mm) => !hayBroca(mm))
    expect(faltan).toEqual([])
  })

  it('cada tornillo del catálogo, en cada diámetro que ofrece, tiene su broca de la tabla en la bandeja', () => {
    const sinBroca: string[] = []
    for (const i of INSTRUMENTAL_BASE) {
      const coloca = quePuedeColocar(i)
      if (coloca?.tipo !== 'tornillo') continue
      const tipo = tipoDelTornillo(i)
      // El canulado se perfora sobre la aguja guía con su broca canulada, que la tabla no tiene (D-300).
      if (tipo === 'canulado') continue
      for (const d of diametrosDelTornillo(tipo, coloca)) {
        const broca = brocaDelTornillo(d, claseDelTornillo(coloca, tipo))
        if (broca.estimada || !hayBroca(broca.mm)) sinBroca.push(`${i.slug} de ${d}: ${broca.mm}${broca.estimada ? ' (estimada)' : ''}`)
      }
    }
    expect(sinBroca).toEqual([])
  })

  it('los modelos de Blender existen y la 4,2 y la 4,3 van calibradas', () => {
    const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), 'utf8')
    expect(leer('scripts/instrumental/broca_4_3.py')).toMatch(/fj\.broca\(SLUG, 'Broca AO 4,3 mm', 4\.3, 180\.0[^)]*calibrada=True\)/)
    expect(leer('scripts/instrumental/broca_4_2.py')).toMatch(/fj\.broca\(SLUG, 'Broca AO 4,2 mm calibrada', 4\.2,[^)]*calibrada=True\)/)
    expect(leer('scripts/instrumental/broca_1_1.py')).toMatch(/fj\.broca\(SLUG, 'Broca AO 1,1 mm', 1\.1, 60\.0/)
    // La escala de la calibrada: una marca cada 2 mm, sin cambiar las de las demás.
    expect(leer('scripts/instrumental/fijacion.py')).toMatch(/if calibrada:[\s\S]{0,200}range\(int\(lf\) \+ 4, int\(largo - 26\), 2\)/)
  })
})

describe('los compañeros', () => {
  it('la LCP de 4,5/5,0 trae la de 4,3 y las placas de 4,5 traen el cortical, que se elige de 4,5', () => {
    expect(COMPANEROS_DE_LA_PLACA['placa-lcp-recta-4-5']).toContain('broca-4-3')
    expect(COMPANEROS_DE_LA_PLACA['placa-dcp-4-5']).toContain('tornillo-cortical-3-5')
    expect(diametrosDelTipo('cortical', 3.5)).toContain(4.5)
  })

  it('los clavos tibial y femoral traen su perno y la de 4,2, no la de 4,3 de la placa', () => {
    // Y el Stardrive T25 de la cabeza del perno, desde D-439.
    for (const clavo of ['clavo-tibial-9x330', 'clavo-femoral-11x380']) {
      expect(COMPANEROS_DEL_CLAVO[clavo]).toEqual(['tornillo-bloqueo-clavo-5-0', 'broca-4-2', 'destornillador-stardrive-t25'])
      expect(INSTRUMENTAL_BASE.some((i) => i.slug === clavo)).toBe(true)
    }
    const doc = { nombre: 'Caso', instrumental: [{ id: 1, nombre: 'Clavo tibial', slug: 'clavo-tibial-9x330' }], pasos: [] }
    expect(companerosQueFaltan(doc)).toEqual(['tornillo-bloqueo-clavo-5-0', 'broca-4-2', 'destornillador-stardrive-t25'])
  })

  it('el perno del clavo ofrece los diámetros de los pernos, 4,0 y 5,0, y no los del bloqueado de placa', () => {
    const perno = quePuedeColocar({ slug: 'tornillo-bloqueo-clavo-5-0' })
    expect(perno?.tipo).toBe('tornillo')
    if (perno?.tipo !== 'tornillo') return
    expect(diametrosDelTornillo('bloqueado', perno)).toEqual([4, 5])
    expect(diametrosDelTornillo('bloqueado', { diametroMm: 3.5 })).toEqual([2.4, 3.5, 5])
  })

  it('el cortical de 1,5 se puede elegir, y lleva la de 1,1', () => {
    expect(diametrosDelTipo('cortical')).toContain(1.5)
    expect(brocaDelTornillo(1.5, { tipo: 'cortical' })).toEqual({ mm: 1.1, estimada: false })
  })
})

describe('la secuencia da el tornillo que entra, con su diámetro', () => {
  const tornilloDe = (slug: string) => BANDEJA.find((i) => i.slug === slug)!

  it('en lo hecho con la de 3,2 de una DCP 4,5, el cortical de 4,5 y no el esponjosa de 6,5', () => {
    const preferencias = { ...preferenciasDeLaPlacaFijada(4.5, null), brocaDelOrificioMm: 3.2 }
    const elegido = instrumentoDeLaEtapa('atornillar', BANDEJA, queHace, preferencias)
    expect(elegido?.slug).toBe('tornillo-cortical-3-5')
    expect(diametroQueEntra(queHace(elegido!), 3.2, 4.5)).toBe(4.5)
  })

  it('en lo hecho con la de 4,3 de una LCP de 4,5/5,0, el bloqueado de 5,0', () => {
    const preferencias = { ...preferenciasDeLaPlacaFijada(4.5, null), brocaDelOrificioMm: 4.3 }
    const elegido = instrumentoDeLaEtapa('atornillar', BANDEJA, queHace, preferencias)
    expect(elegido?.slug).toBe('tornillo-bloqueado-lcp-3-5')
    expect(diametroQueEntra(queHace(elegido!), 4.3, 4.5)).toBe(5)
  })

  it('en lo hecho con la de 4,2, el perno del clavo; y la de 4,2 no es del bloqueado de placa', () => {
    const elegido = instrumentoDeLaEtapa('atornillar', BANDEJA, queHace, { brocaDelOrificioMm: 4.2 })
    expect(elegido?.slug).toBe('tornillo-bloqueo-clavo-5-0')
    expect(diametroQueEntra(queHace(tornilloDe('tornillo-bloqueado-lcp-3-5')), 4.2)).not.toBe(5)
  })

  it('en lo hecho con la de 2,5, el cortical de 3,5 tal como es su modelo, como antes', () => {
    const elegido = instrumentoDeLaEtapa('atornillar', BANDEJA, queHace, { brocaDelOrificioMm: 2.5 })
    expect(elegido?.slug).toBe('tornillo-cortical-3-5')
    expect(diametroQueEntra(queHace(elegido!), 2.5)).toBe(3.5)
  })

  it('la broca del bloqueado de 5,0 es la de 4,3, y la del cortical de 1,5 la de 1,1', () => {
    expect(instrumentoDeLaEtapa('brocar', BANDEJA, queHace, { diametroDelTornilloMm: 5, claseDelTornillo: { bloqueado: true } })?.slug).toBe('broca-4-3')
    expect(instrumentoDeLaEtapa('brocar', BANDEJA, queHace, { diametroDelTornilloMm: 1.5, claseDelTornillo: { tipo: 'cortical' } })?.slug).toBe('broca-1-1')
  })
})

describe('después del agujero de deslizamiento, la broca de núcleo', () => {
  const deslizamiento = { diametroMm: 3.5, profundidadMm: 8.4, bicortical: false }

  it('la de 3,5 y la de 4,5 unicorticales son de deslizamiento; las de núcleo y las que atraviesan, no', () => {
    expect(tornilloDelDeslizamiento(3.5)).toBe(3.5)
    expect(tornilloDelDeslizamiento(4.5)).toBe(4.5)
    // La de 1,5 y la de 2,0 son de núcleo (del cortical de 2,0 y del de 2,7) aunque haya corticales de ese diámetro.
    expect(tornilloDelDeslizamiento(1.5)).toBeNull()
    expect(tornilloDelDeslizamiento(2)).toBeNull()
    expect(tornilloDelDeslizamiento(2.5)).toBeNull()
    expect(esAgujeroDeDeslizamiento(deslizamiento)).toBe(true)
    expect(esAgujeroDeDeslizamiento({ ...deslizamiento, bicortical: true })).toBe(false)
    // La de 3,2 del esponjosa de 6,5 en la metáfisis se queda en la cercana a propósito: no es un deslizamiento.
    expect(esAgujeroDeDeslizamiento({ diametroMm: 3.2, profundidadMm: 30, bicortical: false })).toBe(false)
  })

  it('lo siguiente es brocar, con la de 2,5, y la frase lo dice', () => {
    const estado = { perforado: deslizamiento, medido: null }
    expect(siguienteDeLaSecuencia(estado, false)).toBe('brocar')
    expect(textoDeLaSecuencia('brocar', false, deslizamiento)).toBe(
      'Agujero de deslizamiento de 3,5 hecho. Siguiente: la broca de 2,5 por el mismo agujero, hasta la cortical lejana.',
    )
    expect(instrumentoDeLaEtapa('brocar', BANDEJA, queHace, { diametroDelTornilloMm: 3.5, claseDelTornillo: { tipo: 'cortical' } })?.slug).toBe(
      'broca-2-5',
    )
    // Con la de núcleo ya pasada hasta la lejana, se mide, como siempre.
    expect(siguienteDeLaSecuencia({ perforado: { diametroMm: 2.5, profundidadMm: 21.4, bicortical: true }, medido: null }, false)).toBe('medir')
    expect(textoDeLaSecuencia('brocar', true)).toBe('Orificio terminado. Siguiente: broque el siguiente.')
  })

  it('el registro del lienzo dice lo mismo que la secuencia, y no lo pinta de error', () => {
    // En el navegador decía «Ahora se mide con el medidor» con la broca de 2,5 ya en la mano, y en ámbar.
    expect(loQueSigueTrasPerforar(deslizamiento)).toEqual({
      texto: 'Es el agujero de deslizamiento: ahora la broca de 2,5 por el mismo agujero, hasta la cortical lejana.',
      atencion: false,
    })
    expect(loQueSigueTrasPerforar({ diametroMm: 4.5, profundidadMm: 9, bicortical: false }).texto).toContain('la broca de 3,2')
    // Las de núcleo siguen como antes: bicortical se mide; unicortical, se mide pero avisa.
    expect(loQueSigueTrasPerforar({ diametroMm: 2.5, profundidadMm: 21.4, bicortical: true })).toEqual({
      texto: 'Ahora se mide con el medidor.',
      atencion: false,
    })
    expect(loQueSigueTrasPerforar({ diametroMm: 2.5, profundidadMm: 9, bicortical: false }).atencion).toBe(true)
    const lienzo = readFileSync(join(process.cwd(), 'src/components/simulador/LienzoQuirurgico.tsx'), 'utf8')
    expect(lienzo.match(/const sigue = loQueSigueTrasPerforar\(perforado\)/g)).toHaveLength(2)
    expect(lienzo).not.toContain('Ahora se mide con el medidor.`')
  })
})

describe('la rosca del esponjosa de 6,5', () => {
  it('es de 16, de 32 o completa; por omisión la de 16, que es la del modelo', () => {
    expect(roscasDelTornillo('esponjosa', 6.5)).toEqual([16, 32, null])
    expect(roscaPorOmision('esponjosa', 6.5)).toBe(16)
    expect(roscasDelTornillo('rosca-parcial', 6.5)).toEqual([16, 32])
    expect(roscasDelTornillo('rosca-parcial', 4)).toEqual([16])
    // El de 4,0 sigue de rosca completa hasta tener su tabla, y los demás tipos no eligen rosca.
    expect(roscasDelTornillo('esponjosa', 4)).toEqual([])
    expect(roscaPorOmision('esponjosa', 4)).toBeNull()
    expect(roscasDelTornillo('cortical', 3.5)).toEqual([])
    expect(nombreDeLaRosca(32)).toBe('32 mm')
    expect(nombreDeLaRosca(null)).toBe('completa')
  })

  it('una rosca que el tornillo no ofrece vuelve a la de por omisión; la completa se puede elegir', () => {
    expect(roscaDelTornillo('esponjosa', 6.5, 32)).toBe(32)
    expect(roscaDelTornillo('esponjosa', 6.5, null)).toBeNull()
    expect(roscaDelTornillo('esponjosa', 6.5, 20)).toBe(16)
    expect(roscaDelTornillo('esponjosa', 6.5, undefined)).toBe(16)
    // Al pasar a 4,0, la de 32 del 6,5 no se arrastra.
    expect(roscaDelTornillo('esponjosa', 4, 32)).toBeNull()
  })

  it('como tracción ya no pide la broca de 6,5: con la rosca pasada la fractura, comprime', () => {
    // Lo que pasaba: juzgado como de rosca completa, pedía deslizar el cercano con 6,5 mm.
    const antes = resultadoDelDeslizamiento({ cercanoMm: 3.2, lejanoMm: 3.2, diametroExteriorMm: 6.5, clase: { tipo: 'esponjosa' } })
    expect(antes.texto).toMatch(/Ø 6,5 mm o más/)
    const ahora = resultadoDeLaRoscaParcial({ roscaMm: roscaPorOmision('esponjosa', 6.5)!, largoMm: 50, distanciaALaFracturaMm: 20 })
    expect(ahora.tecnica).toBe('rosca-parcial')
  })

  it('el lienzo juzga por la rosca y no por el tipo, y la consola la ofrece', () => {
    const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), 'utf8')
    const lienzo = leer('src/components/simulador/LienzoQuirurgico.tsx')
    expect(lienzo).toMatch(/const roscaParcial = inst\.tornillo\?\.roscaMm[\s\S]{0,80}typeof roscaParcial === 'number'/)
    expect(lienzo).not.toMatch(/inst\.tornillo\?\.tipo === 'rosca-parcial'/)
    const consola = leer('src/components/simulador/ConsolaQuirurgica.tsx')
    expect(consola).toContain('aria-label="Rosca del tornillo"')
    expect(consola).toMatch(/roscaMm: roscaDelElegido \?\? undefined/)
    // El tornillo que la secuencia pone en la mano llega con el diámetro que entra.
    expect(consola).toMatch(/elegirInstrumento\(siguiente\.id\)[\s\S]{0,600}setDiametroDeTornillo\(d\)/)
  })
})

describe('el largo que pidió el medidor sigue al diámetro del tornillo', () => {
  // En el navegador: tibia de 64 mm por la trayectoria, el medidor pide 66 y el cortical que la secuencia pone con 4,5 salía con 60.
  it('el de 4,5 y el esponjosa reciben lo del medidor en su serie, no lo que recortó el de 3,5', () => {
    const delModelo = largoQueSeOfrece(66, 24, serieDelTornillo(3.5, { tipo: 'cortical' }))
    expect(delModelo).toBe(60)
    expect(largoQueSeOfrece(66, delModelo, serieDelTornillo(4.5, { tipo: 'cortical' }))).toBe(66)
    expect(largoQueSeOfrece(66, delModelo, serieDelTornillo(6.5, { tipo: 'esponjosa' }))).toBe(70)
    // Sin medida, el que había, llevado a la serie: la esponjosa va de 5 en 5.
    expect(largoQueSeOfrece(null, 62, serieDelTornillo(6.5, { tipo: 'esponjosa' }))).toBe(65)
    expect(largoQueSeOfrece(null, 24, serieDelTornillo(3.5, { tipo: 'cortical' }))).toBe(24)
  })

  it('la consola parte de lo del medidor al coger el tornillo, al ponerle el diámetro la secuencia y al elegirlo a mano', () => {
    const consola = readFileSync(join(process.cwd(), 'src/components/simulador/ConsolaQuirurgica.tsx'), 'utf8')
    expect(consola.match(/largoQueSeOfrece\(largoDelMedidor\.current, antes, serie\)/g)).toHaveLength(3)
    expect(consola).toContain('onChange={(e) => elegirElDiametro(Number(e.target.value))}')
    expect(consola).toMatch(/largoDelMedidor\.current = suceso\.largoSugeridoMm/)
    // Un orificio nuevo, o ya atornillado, y repetir el paso olvidan la medida.
    expect(consola).toMatch(/suceso\.tipo === 'agujero' \|\| suceso\.tipo === 'tornillo'\) largoDelMedidor\.current = null/)
    expect(consola).toMatch(/setPerforadoDeLaSecuencia\(null\)\s+largoDelMedidor\.current = null/)
  })
})
