import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { comportamientoDelInstrumento } from '@/lib/comportamientoDelInstrumento'
import {
  ANGULACION_QUE_PASA_GRADOS,
  AYUDA_DEL_DEDO_MM,
  AVANCE_POR_GOLPE_JUSTO_MM,
  AVANCE_POR_GOLPE_SUELTO_MM,
  CABEZAS_DE_FRESA_MM,
  DESPLAZAMIENTO_QUE_PASA_CON_DEDO_MM,
  DESPLAZAMIENTO_QUE_PASA_MM,
  ENCLAVADO_VACIO,
  ENTRADA_ACEPTABLE_DESDE_EL_EXTREMO_MM,
  ISTMO_POR_OMISION_MM,
  MARGEN_DISTAL_DE_LA_GUIA_MM,
  avanceMaximoDeLaGuia,
  avancePorGolpeMm,
  golpearConElMartillo,
  guiaPasada,
  juzgarElAsiento,
  juzgarElCalibreDelClavo,
  juzgarElFresado,
  juzgarElLargoDelClavo,
  juzgarElPasoDeLaGuia,
  juzgarLaEntrada,
  listaDelEnclavado,
  loQueFaltaParaElClavo,
  clavoPrevisto,
  medidasDelClavoEnElNombre,
  ponerElImpactador,
  siguienteCabeza,
  type EstadoDelEnclavado,
} from '@/lib/enclavado'

/** El enclavado endomedular: entrada, guía, dedo reductor, fresado y cambio de guía (P-005 E4). */

describe('el punto de entrada', () => {
  it('cerca del extremo, en línea con el canal y por delante es buena y no avisa', () => {
    const j = juzgarLaEntrada({ desdeElExtremoMm: 15, desviacionMm: 2, anteriorMm: 8 })
    expect(j).toEqual({ buena: true, aviso: null })
  })

  it('una entrada posterior no es una entrada', () => {
    const j = juzgarLaEntrada({ desdeElExtremoMm: 15, desviacionMm: 2, anteriorMm: -3 })
    expect(j.buena).toBe(false)
    expect(j.aviso).toMatch(/cara posterior/)
  })

  it('demasiado distal topa con la cortical posterior', () => {
    const j = juzgarLaEntrada({ desdeElExtremoMm: ENTRADA_ACEPTABLE_DESDE_EL_EXTREMO_MM + 5, desviacionMm: 0, anteriorMm: 8 })
    expect(j.buena).toBe(false)
    expect(j.aviso).toMatch(/demasiado distal/)
  })

  it('muy desviada de la línea del canal manda el clavo a un lado', () => {
    const j = juzgarLaEntrada({ desdeElExtremoMm: 15, desviacionMm: 12, anteriorMm: 8 })
    expect(j.buena).toBe(false)
    expect(j.aviso).toMatch(/valgo o en varo/)
  })

  it('entre lo ideal y lo aceptable sirve, pero lo dice', () => {
    const j = juzgarLaEntrada({ desdeElExtremoMm: 33, desviacionMm: 3, anteriorMm: 8 })
    expect(j.buena).toBe(true)
    expect(j.aviso).toMatch(/aceptable, pero no ideal/)
  })
})

describe('el paso de la guía por el foco', () => {
  it('con los canales alineados pasa', () => {
    expect(juzgarElPasoDeLaGuia({ desplazamientoMm: 2, angulacionGrados: 4 }, false)).toEqual({ pasa: true, aviso: null })
  })

  it('con los canales desalineados se atasca, y el aviso ofrece el dedo reductor', () => {
    const j = juzgarElPasoDeLaGuia({ desplazamientoMm: DESPLAZAMIENTO_QUE_PASA_MM + 2, angulacionGrados: 0 }, false)
    expect(j.pasa).toBe(false)
    expect(j.aviso).toMatch(/se atasca en el foco.*dedo reductor/)
  })

  it('el dedo reductor deja pasar un desplazamiento que sin él se atasca', () => {
    const r = { desplazamientoMm: DESPLAZAMIENTO_QUE_PASA_MM + 2, angulacionGrados: 0 }
    expect(juzgarElPasoDeLaGuia(r, false).pasa).toBe(false)
    expect(juzgarElPasoDeLaGuia(r, true).pasa).toBe(true)
    expect(juzgarElPasoDeLaGuia({ ...r, desplazamientoMm: DESPLAZAMIENTO_QUE_PASA_CON_DEDO_MM + 1 }, true).pasa).toBe(false)
  })

  it('lo que pasa depende del istmo del hueso, y el dedo ayuda lo mismo en todos (D-336)', () => {
    // Un húmero del atlas mide 9 mm de istmo y un fémur 14,5: con la cifra de una tibia, uno se atascaba de menos y el
    // otro de más.
    const r = (desplazamientoMm: number) => ({ desplazamientoMm, angulacionGrados: 0 })
    expect(juzgarElPasoDeLaGuia(r(5), false, 9).pasa).toBe(false)
    expect(juzgarElPasoDeLaGuia(r(4), false, 9).pasa).toBe(true)
    expect(juzgarElPasoDeLaGuia(r(7), false, 14.5).pasa).toBe(true)
    expect(juzgarElPasoDeLaGuia(r(4.5 + AYUDA_DEL_DEDO_MM - 0.1), true, 9).pasa).toBe(true)
    expect(juzgarElPasoDeLaGuia(r(4.5 + AYUDA_DEL_DEDO_MM + 0.1), true, 9).pasa).toBe(false)
    // Sin istmo, el de partida: lo de antes, sin cambiar una cifra.
    expect(ISTMO_POR_OMISION_MM / 2).toBe(DESPLAZAMIENTO_QUE_PASA_MM)
    expect(ISTMO_POR_OMISION_MM / 2 + AYUDA_DEL_DEDO_MM).toBe(DESPLAZAMIENTO_QUE_PASA_CON_DEDO_MM)
    expect(juzgarElPasoDeLaGuia(r(DESPLAZAMIENTO_QUE_PASA_MM + 0.5), false)).toEqual(juzgarElPasoDeLaGuia(r(DESPLAZAMIENTO_QUE_PASA_MM + 0.5), false, ISTMO_POR_OMISION_MM))
    expect(juzgarElPasoDeLaGuia(r(DESPLAZAMIENTO_QUE_PASA_MM + 0.5), false, 9).aviso).toMatch(/pasa con menos de 4,5 mm/)
  })

  it('un foco muy angulado tampoco se pasa, aunque esté centrado', () => {
    const j = juzgarElPasoDeLaGuia({ desplazamientoMm: 0, angulacionGrados: ANGULACION_QUE_PASA_GRADOS + 3 }, false)
    expect(j.pasa).toBe(false)
    expect(j.aviso).toMatch(/angulado/)
  })

  it('si no pasa, la guía se detiene en el foco; si pasa, llega cerca del extremo distal', () => {
    expect(avanceMaximoDeLaGuia({ largoDelCanalMm: 340, distanciaAlFocoMm: 150, pasa: false })).toBe(150)
    expect(avanceMaximoDeLaGuia({ largoDelCanalMm: 340, distanciaAlFocoMm: 150, pasa: true })).toBe(340 - MARGEN_DISTAL_DE_LA_GUIA_MM)
    // Sin saber dónde está el foco no hay con qué detenerla.
    expect(avanceMaximoDeLaGuia({ largoDelCanalMm: 340, distanciaAlFocoMm: null, pasa: false })).toBe(340 - MARGEN_DISTAL_DE_LA_GUIA_MM)
  })

  it('cruzar el foco y llegar al fondo son cosas distintas', () => {
    expect(guiaPasada({ avanceMm: 100, distanciaAlFocoMm: 150, largoDelCanalMm: 340 })).toEqual({ cruzaElFoco: false, llegaAlFondo: false })
    expect(guiaPasada({ avanceMm: 200, distanciaAlFocoMm: 150, largoDelCanalMm: 340 })).toEqual({ cruzaElFoco: true, llegaAlFondo: false })
    expect(guiaPasada({ avanceMm: 330, distanciaAlFocoMm: 150, largoDelCanalMm: 340 })).toEqual({ cruzaElFoco: true, llegaAlFondo: true })
  })
})

describe('el fresado', () => {
  it('sube de 0,5 en 0,5 hasta 1 mm sobre el clavo y queda listo', () => {
    const j = juzgarElFresado([8.5, 9, 9.5, 10], 9)
    expect(j).toMatchObject({ listo: true, mayorMm: 10, aviso: null })
  })

  it('un salto de más de 1 mm calienta el hueso', () => {
    const j = juzgarElFresado([8.5, 10.5], 9)
    expect(j.listo).toBe(false)
    expect(j.aviso).toMatch(/salto de más de 1 mm calienta el hueso/)
  })

  it('empezar con una cabeza demasiado grande para el istmo avisa', () => {
    expect(juzgarElFresado([11], 9).aviso).toMatch(/demasiado grande para el istmo/)
  })

  it('con el istmo del hueso: en uno estrecho la más chica sigue siendo la buena, y en uno ancho se puede empezar mayor', () => {
    // El húmero del atlas (9 mm, D-336): 8,5 pasa de «istmo menos 1», pero no hay cabeza más chica con que empezar, y el
    // aviso pediría justo lo que se hizo.
    expect(juzgarElFresado([CABEZAS_DE_FRESA_MM[0]], null, 9).aviso).toBeNull()
    expect(juzgarElFresado([9], null, 9).aviso).toMatch(/demasiado grande para el istmo \(9 mm\)/)
    // El fémur (14,5 mm): empezar con 11 no es empezar grande.
    expect(juzgarElFresado([11], null, 14.5).aviso).toBeNull()
    expect(juzgarElFresado([11], null).aviso).toMatch(/demasiado grande/)
  })

  it('con menos de 1 mm sobre el clavo falta fresar, y con más de 2 se fresó de más', () => {
    expect(juzgarElFresado([8.5, 9], 9)).toMatchObject({ listo: false })
    expect(juzgarElFresado([8.5, 9], 9).aviso).toMatch(/Falta fresar.*10 mm/)
    const de_mas = juzgarElFresado([8.5, 9, 9.5, 10, 10.5, 11, 11.5], 9)
    expect(de_mas.listo).toBe(true)
    expect(de_mas.aviso).toMatch(/de más/)
  })

  it('sin clavo conocido no se puede dar por listo, pero el modo de subir sí se juzga', () => {
    expect(juzgarElFresado([8.5, 9], null)).toMatchObject({ listo: false, aviso: null })
    expect(juzgarElFresado([8.5, 11], null).aviso).toMatch(/salto/)
    expect(juzgarElFresado([], 9)).toEqual({ listo: false, mayorMm: 0, aviso: null })
  })

  it('la cabeza que sigue es la inmediata mayor; la primera si no pasó ninguna; ninguna si ya no hay', () => {
    expect(siguienteCabeza([])).toBe(CABEZAS_DE_FRESA_MM[0])
    expect(siguienteCabeza([8.5, 9])).toBe(9.5)
    expect(siguienteCabeza([CABEZAS_DE_FRESA_MM[CABEZAS_DE_FRESA_MM.length - 1]])).toBeNull()
  })
})

describe('las medidas del clavo en su nombre', () => {
  it('lee diámetro y largo', () => {
    expect(medidasDelClavoEnElNombre('Clavo tibial 9 × 330 mm')).toEqual({ diametroMm: 9, largoMm: 330 })
    expect(medidasDelClavoEnElNombre('Clavo femoral 11 x 380 mm')).toEqual({ diametroMm: 11, largoMm: 380 })
    expect(medidasDelClavoEnElNombre('Clavo cefalomedular PFN 10 × 240 mm')).toEqual({ diametroMm: 10, largoMm: 240 })
  })

  it('un nombre sin medidas, o con medidas absurdas, no da nada', () => {
    expect(medidasDelClavoEnElNombre('Clavo tibial')).toBeNull()
    expect(medidasDelClavoEnElNombre('Broca 2,5 × 30 mm')).toBeNull()
  })
})

describe('el clavo previsto', () => {
  const bandeja = ['Clavo cefalomedular PFN 10 × 240 mm', 'Clavo femoral 11 × 380 mm', 'Clavo tibial 9 × 330 mm', 'Broca AO 3,2 mm']

  it('es el del hueso del caso, no el primero de la bandeja', () => {
    expect(clavoPrevisto(bandeja, 'Tibia (diáfisis)')).toEqual({ diametroMm: 9, largoMm: 330 })
    expect(clavoPrevisto(bandeja, 'Fémur (diáfisis)')).toEqual({ diametroMm: 11, largoMm: 380 })
  })

  it('sin hueso conocido o sin clavo de ese hueso, el primero con medidas', () => {
    expect(clavoPrevisto(bandeja, null)).toEqual({ diametroMm: 10, largoMm: 240 })
    expect(clavoPrevisto(['Clavo femoral 11 × 380 mm'], 'Tibia')).toEqual({ diametroMm: 11, largoMm: 380 })
  })

  it('sin clavos con medidas, nada', () => {
    expect(clavoPrevisto(['Broca AO 3,2 mm', 'Clavo sin medidas'], 'Tibia')).toBeNull()
  })
})

describe('lo que falta para el clavo', () => {
  const completo: EstadoDelEnclavado = {
    entrada: { buena: true, aviso: null, desdeElExtremoMm: 12, desviacionMm: 1 },
    guia: { avanceMm: 330, largoDelCanalMm: 340, atascada: false, cruzaElFoco: true, llegaAlFondo: true, aviso: null },
    dedoPuesto: false,
    fresado: { listo: true, mayorMm: 10, aviso: null, cabezasMm: [8.5, 9, 9.5, 10] },
    guiaCambiada: true,
    arcoMontado: false,
    impactadorMontado: false,
    clavo: null,
  }

  it('al principio falta todo, en el orden en que se hace', () => {
    expect(loQueFaltaParaElClavo(ENCLAVADO_VACIO)).toEqual([
      'el punto de entrada',
      'la guía pasada hasta el extremo distal',
      'el fresado',
      'el cambio de la guía con el tubo de intercambio',
    ])
  })

  it('con todo hecho no falta nada', () => {
    expect(loQueFaltaParaElClavo(completo)).toEqual([])
  })

  it('una entrada mala o una guía que no llegó al fondo siguen faltando', () => {
    expect(loQueFaltaParaElClavo({ ...completo, entrada: { ...completo.entrada!, buena: false } })).toEqual(['el punto de entrada'])
    expect(loQueFaltaParaElClavo({ ...completo, guia: { ...completo.guia!, llegaAlFondo: false } })).toEqual(['la guía pasada hasta el extremo distal'])
  })

  it('la lista dice una línea por paso con su estado', () => {
    const l = listaDelEnclavado(completo)
    expect(l.map((x) => x.paso)).toEqual(['Entrada', 'Guía', 'Fresado', 'Cambio de guía', 'Clavo', 'Bloqueo'])
    expect(l.slice(0, 4).every((x) => x.hecho)).toBe(true)
    expect(l[4]).toMatchObject({ hecho: false, texto: 'sin poner' })
    expect(l[2].texto).toBe('hasta 10 mm (8,5 → 9 → 9,5 → 10)')
    const vacia = listaDelEnclavado(ENCLAVADO_VACIO)
    expect(vacia.map((x) => x.hecho)).toEqual([false, false, false, false, false, false])
    expect(vacia[0].texto).toBe('sin marcar')
  })

  it('una guía atascada se dice así', () => {
    const l = listaDelEnclavado({ ...completo, guia: { ...completo.guia!, atascada: true, cruzaElFoco: false, llegaAlFondo: false, avanceMm: 150 } })
    expect(l[1]).toMatchObject({ hecho: false, texto: 'atascada en el foco (150 mm)' })
  })
})

describe('las herramientas del enclavado hacen su paso', () => {
  it('cada una se reconoce por slug y por nombre', () => {
    const casos: [string, string, string][] = [
      ['punzon-iniciador', 'Punzón iniciador curvo (awl)', 'entrada'],
      ['guia-punta-oliva', 'Guía de punta de oliva', 'guia'],
      ['dedo-reductor', 'Dedo reductor endomedular', 'dedo'],
      ['fresa-flexible', 'Fresa flexible canulada', 'fresa'],
      ['tubo-intercambio', 'Tubo de intercambio', 'tubo'],
    ]
    for (const [slug, nombre, funcion] of casos) {
      expect(comportamientoDelInstrumento({ slug, nombre }).enclava, slug).toBe(funcion)
      expect(comportamientoDelInstrumento({ nombre }).enclava, nombre).toBe(funcion)
    }
  })

  it('la fresa canulada ya no es una broca: no perfora', () => {
    expect(comportamientoDelInstrumento({ slug: 'fresa-flexible', nombre: 'Fresa flexible canulada' }).perfora).toBeNull()
  })

  it('una broca o un punzón cualquiera no enclavan', () => {
    expect(comportamientoDelInstrumento({ slug: 'broca-3-2', nombre: 'Broca AO 3,2 mm' }).enclava).toBeNull()
  })

  const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), 'utf8')
  const lienzo = leer('src/components/simulador/LienzoQuirurgico.tsx')
  const escena = leer('src/components/simulador/enclavadoEnLaEscena.ts')
  const consola = leer('src/components/simulador/ConsolaQuirurgica.tsx')

  it('el lienzo dibuja la guía y el canal fresado, y la fluoroscopia ve la guía y no el canal', () => {
    expect(lienzo).toContain("modo !== 'enclavar'")
    expect(escena).toContain('guia-de-punta-de-oliva')
    expect(escena).toMatch(/canal-fresado[\s\S]{0,400}deInterfaz/)
    expect(escena).not.toMatch(/guia-de-punta-de-oliva[\s\S]{0,300}deInterfaz = true/)
  })

  it('la consola tiene el modo, el recuadro y la manera de quitarlo todo', () => {
    expect(consola).toContain('MODO_ENCLAVAR')
    expect(consola).toContain('bloqueDelEnclavado')
    expect(consola).toContain('quitarElEnclavado')
  })
})

// ------------------------------------------------------------------------------------------------ el clavo (P-005 E5)

describe('el calibre del clavo contra el canal fresado', () => {
  it('con 1 mm o más de holgura entra suelto', () => {
    expect(juzgarElCalibreDelClavo(9, 10)).toMatchObject({ entra: true, aviso: null })
  })

  it('con menos de 1 mm entra apretado y lo dice; con menos de medio, no entra', () => {
    const apretado = juzgarElCalibreDelClavo(9, 9.5)
    expect(apretado.entra).toBe(true)
    expect(apretado.aviso).toMatch(/Entra apretado/)
    const no = juzgarElCalibreDelClavo(9, 9)
    expect(no.entra).toBe(false)
    expect(no.aviso).toMatch(/se atasca.*10 mm como mínimo/)
  })

  it('sin fresar no entra', () => {
    expect(juzgarElCalibreDelClavo(9, 0)).toMatchObject({ entra: false })
  })

  it('cada golpe avanza lo que permite la holgura, y nada si no cabe', () => {
    expect(avancePorGolpeMm(1.5)).toBe(AVANCE_POR_GOLPE_SUELTO_MM)
    expect(avancePorGolpeMm(0.7)).toBe(AVANCE_POR_GOLPE_JUSTO_MM)
    expect(avancePorGolpeMm(0.2)).toBe(0)
  })
})

describe('el largo del clavo contra el canal', () => {
  it('lo que sobra entre 10 y 40 mm está bien', () => {
    expect(juzgarElLargoDelClavo(330, 364)).toMatchObject({ bien: true, sobraMm: 34, aviso: null })
  })

  it('uno largo llega a la articulación y uno corto deja el fragmento distal sin sujeción', () => {
    expect(juzgarElLargoDelClavo(360, 364).aviso).toMatch(/largo.*articulación/)
    expect(juzgarElLargoDelClavo(300, 364).aviso).toMatch(/corto.*sin sujeción/)
  })
})

describe('el asiento del clavo', () => {
  const canal = 364

  it('mientras la punta no haya entrado todo el largo, el clavo asoma por la entrada', () => {
    const a = juzgarElAsiento({ avanceMm: 300, largoMm: 330, largoDelCanalMm: canal })
    expect(a.asiento).toBe('saliente')
    expect(a.hundidoMm).toBe(-30)
    expect(a.aviso).toMatch(/asoma 30 mm.*tendón rotuliano/)
  })

  it('a ras o hasta 10 mm hundido está bien asentado', () => {
    expect(juzgarElAsiento({ avanceMm: 330, largoMm: 330, largoDelCanalMm: canal })).toMatchObject({ asiento: 'ideal', aviso: null })
    expect(juzgarElAsiento({ avanceMm: 338, largoMm: 330, largoDelCanalMm: canal }).asiento).toBe('ideal')
  })

  it('más de 10 mm hundido avisa de que cuesta retirarlo', () => {
    const a = juzgarElAsiento({ avanceMm: 345, largoMm: 330, largoDelCanalMm: canal })
    expect(a.asiento).toBe('hundido')
    expect(a.aviso).toMatch(/hundido/)
  })

  it('una punta a menos de 10 mm del fondo del canal pasó la articulación', () => {
    expect(juzgarElAsiento({ avanceMm: 360, largoMm: 330, largoDelCanalMm: canal }).asiento).toBe('pasado')
  })
})

/**
 * El martillo solo golpea la cabeza del impactador, enroscado arriba del arco (P-017 E9). Hasta E9 el impactador golpeaba solo y el
 * martillo directo sobre el clavo lo avanzaba con un aviso: el clavo entraba igual por los dos caminos.
 */
describe('golpear el clavo', () => {
  it('con el arco y el impactador montados, el martillo golpea sin avisos', () => {
    expect(golpearConElMartillo({ arcoMontado: true, impactadorMontado: true })).toEqual({ golpea: true, aviso: null })
  })

  it('sobre el arco solo no golpea: se descalibra para los tornillos de bloqueo', () => {
    const g = golpearConElMartillo({ arcoMontado: true, impactadorMontado: false })
    expect(g.golpea).toBe(false)
    expect(g.aviso).toMatch(/no golpea el arco/)
    expect(g.aviso).toMatch(/descalibra/)
    expect(g.aviso).toMatch(/impactador/)
  })

  it('sobre el clavo desnudo no golpea: se deforma la rosca donde va el arco', () => {
    const g = golpearConElMartillo({ arcoMontado: false, impactadorMontado: false })
    expect(g.golpea).toBe(false)
    expect(g.aviso).toMatch(/no golpea el clavo/)
    expect(g.aviso).toMatch(/rosca donde va el arco/)
  })

  it('un impactador sin arco, que no debería existir, no cuenta: golpea el clavo', () => {
    expect(golpearConElMartillo({ arcoMontado: false, impactadorMontado: true }).golpea).toBe(false)
  })
})

describe('el impactador', () => {
  it('se enrosca en el arco montado', () => {
    const p = ponerElImpactador({ arcoMontado: true, impactadorMontado: false })
    expect(p).toEqual({ montado: true, aviso: false, texto: expect.stringMatching(/arriba del arco/) })
  })

  it('sin arco no hay dónde ponerlo, y lo dice', () => {
    const p = ponerElImpactador({ arcoMontado: false, impactadorMontado: false })
    expect(p.montado).toBe(false)
    expect(p.aviso).toBe(true)
    expect(p.texto).toMatch(/monte primero el arco/)
  })

  it('un segundo clic lo desenrosca', () => {
    expect(ponerElImpactador({ arcoMontado: true, impactadorMontado: true })).toEqual({
      montado: false,
      aviso: false,
      texto: 'Impactador desenroscado del arco.',
    })
  })

  it('la lista del enclavado dice si están montados antes del clavo', () => {
    const paso = (e: EstadoDelEnclavado) => listaDelEnclavado(e).find((p) => p.paso === 'Clavo')?.texto
    expect(paso({ ...ENCLAVADO_VACIO, arcoMontado: true })).toBe('arco montado, sin clavo')
    expect(paso({ ...ENCLAVADO_VACIO, arcoMontado: true, impactadorMontado: true })).toBe('arco e impactador montados, sin clavo')
  })
})

describe('las herramientas del clavo', () => {
  it('el clavo, el arco, el martillo y el impactador se reconocen por slug y por nombre', () => {
    const casos: [string | undefined, string, string][] = [
      ['clavo-tibial-9x330', 'Clavo tibial 9 × 330 mm', 'clavo'],
      [undefined, 'Clavo femoral 11 × 380 mm', 'clavo'],
      ['arco-insercion', 'Arco de inserción del clavo (guía proximal)', 'arco'],
      ['martillo', 'Martillo con caras de nailon', 'martillo'],
      [undefined, 'Impactador de clavo', 'impactador'],
    ]
    for (const [slug, nombre, funcion] of casos) {
      expect(comportamientoDelInstrumento({ slug, nombre }).enclava, nombre).toBe(funcion)
    }
  })

  it('un tornillo de bloqueo de clavo no es un clavo', () => {
    expect(comportamientoDelInstrumento({ nombre: 'Tornillo de bloqueo de clavo 5,0 mm' }).enclava).toBeNull()
  })

  it('al retirar la guía se va también el clavo que dependía del canal, y el lienzo cablea todo (no es de interfaz)', () => {
    const escena = readFileSync(join(process.cwd(), 'src/components/simulador/enclavadoEnLaEscena.ts'), 'utf8')
    const lienzo = readFileSync(join(process.cwd(), 'src/components/simulador/LienzoQuirurgico.tsx'), 'utf8')
    expect(escena).toMatch(/Sin guía ni fresado no hay canal preparado[\s\S]{0,80}quitarElClavo/)
    expect(escena).not.toMatch(/clavo-endomedular[\s\S]{0,200}deInterfaz = true/)
    expect(lienzo).toContain("que.funcion === 'impactador'")
    expect(lienzo).toContain('retirarElClavo')
  })
})
