import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { INSTRUMENTAL_BASE } from '@/lib/instrumental'
import { comportamientoDelInstrumento } from '@/lib/comportamientoDelInstrumento'
import { COMPRESION_MAXIMA_POR_TORNILLO_MM, resultadoDelOval, semilargoDelOvalDeLaPlaca } from '@/lib/compresion'
import { COMPANEROS_DE_LA_PLACA } from '@/lib/fijacion'
import { huesoDelNodo } from '@/lib/profundidadDeLaBroca'
import {
  avisoAlPonerLaGuia,
  avisoDeLaBrocaEnLaGuia,
  avisoSinGuia,
  calibreDeLaGuia,
  desviacionDeLaGuia,
  EXCENTRICIDAD_DE_CARGA_MM,
  juzgarLaCarga,
  llevaGuiaDoble,
  textoDeLaGuiaPuesta,
} from '@/lib/guiaDeBrocaDcp'

/**
 * La guía de broca doble de la DCP (P-017 E6, D-442). Hasta entonces era decorativa: el punto de la broca en un óvalo se elegía a
 * mano, y la guía de la bandeja no hacía nada.
 */

const raiz = process.cwd()
const leer = (ruta: string) => readFileSync(join(raiz, ruta), 'utf8')
const delCatalogo = (slug: string) => {
  const i = INSTRUMENTAL_BASE.find((x) => x.slug === slug)
  if (!i) throw new Error(`${slug} no está en el catálogo`)
  return i
}
const GUIAS = [
  { slug: 'guia-broca-doble-dcp', calibre: 2.5, placa: 'placa-lc-dcp-3-5', nombreDeLaPlaca: 'Placa LC-DCP 3,5 mm' },
  { slug: 'guia-broca-doble-dcp-3-2', calibre: 3.2, placa: 'placa-dcp-4-5', nombreDeLaPlaca: 'Placa DCP 4,5 mm estrecha' },
] as const

describe('las dos guías, en el catálogo, en su bandeja y con su modelo', () => {
  it('cada una es una guía de su broca, leída del nombre y de la tabla de instrumentos', () => {
    for (const g of GUIAS) {
      const i = delCatalogo(g.slug)
      expect(calibreDeLaGuia(i.nombre), g.slug).toBe(g.calibre)
      expect(comportamientoDelInstrumento({ slug: i.slug, nombre: i.nombre, icono: i.icono }).guiaDeBroca, g.slug).toEqual({ calibreMm: g.calibre })
      // No perfora: lleva «broca» en el nombre, y hasta D-442 la regla del nombre la daba por broca si no estaba en la tabla.
      expect(comportamientoDelInstrumento({ slug: 'otra', nombre: i.nombre, icono: i.icono }).perfora).toBeNull()
      expect(comportamientoDelInstrumento({ slug: 'otra', nombre: i.nombre, icono: i.icono }).guiaDeBroca).toEqual({ calibreMm: g.calibre })
    }
  })

  it('la guía roscada de la LCP no es la doble: es otra guía (E7)', () => {
    const i = delCatalogo('guia-broca-roscada-lcp')
    expect(comportamientoDelInstrumento({ slug: i.slug, nombre: i.nombre, icono: i.icono }).guiaDeBroca).toBeNull()
    expect(comportamientoDelInstrumento({ slug: 'otra', nombre: 'Guía de broca roscada LCP 2,8', icono: 'guia' }).guiaDeBroca).toBeNull()
  })

  it('cada placa de compresión dinámica trae en su bandeja la guía de su broca', () => {
    for (const g of GUIAS) expect(COMPANEROS_DE_LA_PLACA[g.placa], g.placa).toContain(g.slug)
    // La DCP 4,5 traía la de 2,5, que no deja pasar su broca de 3,2.
    expect(COMPANEROS_DE_LA_PLACA['placa-dcp-4-5']).not.toContain('guia-broca-doble-dcp')
  })

  it('el modelo corre el orificio de carga lo mismo que la regla: 1 mm, y no el 17 % del grosor de antes', () => {
    const fijacion = leer('scripts/instrumental/fijacion.py')
    expect(fijacion).toMatch(/def guia_doble\(slug, nombre, od, ido, largo, medidas, excentricidad=1\.0\):/)
    expect(fijacion).toContain('cilindro(h, (excentricidad, 0, largo - 0.5), (excentricidad, 0, largo + 0.02), ido / 2, ido / 2, 24)')
    expect(EXCENTRICIDAD_DE_CARGA_MM).toBe(1)
    for (const [guion, slug] of [
      ['guia_broca_doble.py', 'guia-broca-doble-dcp'],
      ['guia_broca_doble_3_2.py', 'guia-broca-doble-dcp-3-2'],
    ] as const) {
      const texto = leer(`scripts/instrumental/${guion}`)
      expect(texto).toContain(`'${slug}'`)
      expect(texto).toContain(delCatalogo(slug).nombre)
      expect(existsSync(join(raiz, 'ejemplos/instrumental', `${slug}.glb`)), slug).toBe(true)
    }
  })
})

describe('poner la guía', () => {
  const base = { fijada: true, forma: 'oval' as const, perforado: false, extremo: 'neutro' as const, ladoDeLaFractura: 1 as const, agujero: 3 }

  it('en un óvalo de la placa fijada, sin perforar, se puede', () => {
    expect(avisoAlPonerLaGuia(base)).toBeNull()
    expect(avisoAlPonerLaGuia({ ...base, extremo: 'carga' })).toBeNull()
    // Sin saber de qué lado está la fractura, la neutra se puede: no tiene flecha.
    expect(avisoAlPonerLaGuia({ ...base, ladoDeLaFractura: null })).toBeNull()
  })

  it('con la placa sin fijar, en un combinado o un redondo, ya perforado, o la de carga sin fractura, no, y dice por qué', () => {
    expect(avisoAlPonerLaGuia({ ...base, fijada: false })).toContain('Fije primero la placa')
    expect(avisoAlPonerLaGuia({ ...base, forma: 'combi' })).toContain('no sirve en una LCP')
    expect(avisoAlPonerLaGuia({ ...base, forma: 'redondo' })).toContain('agujero redondo')
    expect(avisoAlPonerLaGuia({ ...base, perforado: true })).toBe('El agujero 3 ya está perforado: la guía va antes que la broca.')
    expect(avisoAlPonerLaGuia({ ...base, extremo: 'carga', ladoDeLaFractura: null })).toContain('Use el extremo neutro')
  })

  it('la neutra deja la broca al centro, y la de carga, 1 mm lejos de la fractura', () => {
    expect(desviacionDeLaGuia('neutro', 1)).toBe(0)
    expect(desviacionDeLaGuia('neutro', -1)).toBe(0)
    expect(desviacionDeLaGuia('carga', 1)).toBe(-1)
    expect(desviacionDeLaGuia('carga', -1)).toBe(1)
    expect(textoDeLaGuiaPuesta('neutro', 2)).toContain('Guía neutra (verde) en el agujero 2')
    expect(textoDeLaGuiaPuesta('carga', 5)).toContain('con la flecha hacia la fractura')
  })
})

describe('la broca que pasa por la guía', () => {
  it('la de su calibre pasa justa; la más gruesa no entra; la más fina baila', () => {
    expect(avisoDeLaBrocaEnLaGuia(3.2, 3.2)).toBeNull()
    expect(avisoDeLaBrocaEnLaGuia(2.5, 2.5)).toBeNull()
    const gruesa = avisoDeLaBrocaEnLaGuia(3.2, 2.5)
    expect(gruesa?.entra).toBe(false)
    expect(gruesa?.aviso).toBe('La broca de 3,2 no pasa por la guía de 2,5: por esta guía va la broca de 2,5.')
    const fina = avisoDeLaBrocaEnLaGuia(2.5, 3.2)
    expect(fina?.entra).toBe(true)
    expect(fina?.aviso).toContain('baila')
    expect(avisoDeLaBrocaEnLaGuia(3.2, null)).toBeNull()
  })

  it('la perforación sin guía se avisa solo en las placas que la traen', () => {
    expect(llevaGuiaDoble('Placa DCP 4,5 mm estrecha')).toBe(true)
    expect(llevaGuiaDoble('Placa LC-DCP 3,5 mm')).toBe(true)
    expect(llevaGuiaDoble('Placa de tercio de caña 3,5 mm')).toBe(false)
    expect(llevaGuiaDoble('Placa en T 3,5 mm')).toBe(false)
    expect(llevaGuiaDoble('Placa LCP recta 4,5/5,0 mm ancha')).toBe(false)
    expect(avisoSinGuia(4)).toContain('Agujero 4 perforado sin guía')
  })
})

describe('lo que comprime el tornillo', () => {
  for (const g of GUIAS) {
    it(`en la ${g.nombreDeLaPlaca}, por la de carga, 1 mm; por la neutra, nada`, () => {
      const semilargo = semilargoDelOvalDeLaPlaca(g.nombreDeLaPlaca)
      for (const lado of [1, -1] as const) {
        const carga = resultadoDelOval(desviacionDeLaGuia('carga', lado), lado, semilargo)
        // El milímetro de la guía cae fuera del centro del óvalo: la cuenta de siempre ya lo ve excéntrico.
        expect(carga.tecnica).toBe('excentrico')
        const juzgado = juzgarLaCarga({ resultado: carga, guia: 'carga', yaComprimieronEnElFragmento: 0 })
        expect(juzgado.mm).toBe(1)
        expect(juzgado.texto).toContain('Tornillo de carga, por la guía dorada')
        expect(juzgado.texto).toContain('Comprime 1,0 mm.')
        const neutro = juzgarLaCarga({ resultado: resultadoDelOval(desviacionDeLaGuia('neutro', lado), lado, semilargo), guia: 'neutro', yaComprimieronEnElFragmento: 0 })
        expect(neutro).toEqual({ mm: 0, tecnica: null, texto: 'Tornillo neutro, por la guía verde: sujeta la placa sin comprimir.' })
      }
    })
  }

  it('por la de carga comprime aunque el óvalo sea tan largo que la cuenta lo hubiera dado por céntrico', () => {
    const largo = resultadoDelOval(-1, 1, 6)
    expect(largo.mm).toBe(0)
    expect(juzgarLaCarga({ resultado: largo, guia: 'carga', yaComprimieronEnElFragmento: 0 })).toMatchObject({ mm: COMPRESION_MAXIMA_POR_TORNILLO_MM, tecnica: 'excentrico' })
  })

  it('un segundo de carga en el mismo fragmento no comprime, por la guía o excéntrico sin ella', () => {
    const semilargo = semilargoDelOvalDeLaPlaca('Placa DCP 4,5 mm estrecha')
    const segundo = juzgarLaCarga({ resultado: resultadoDelOval(-1, 1, semilargo), guia: 'carga', yaComprimieronEnElFragmento: 1 })
    expect(segundo.mm).toBe(0)
    expect(segundo.texto).toContain('Segundo tornillo de carga en el mismo fragmento')
    // En ámbar: se buscaba comprimir y no comprimió. Salía en verde, como un tornillo más.
    expect(segundo.atencion).toBe(true)
    expect(juzgarLaCarga({ resultado: resultadoDelOval(-3, 1, semilargo), guia: 'libre', yaComprimieronEnElFragmento: 1 }).mm).toBe(0)
    // Un neutro después de uno de carga no tenía nada que comprimir: sigue diciendo que es neutro.
    expect(juzgarLaCarga({ resultado: resultadoDelOval(0, 1, semilargo), guia: 'neutro', yaComprimieronEnElFragmento: 1 }).texto).toContain('Tornillo neutro')
  })

  it('sin guía, lo de siempre', () => {
    const r = resultadoDelOval(-3, 1, 4.4)
    expect(juzgarLaCarga({ resultado: r, guia: 'libre', yaComprimieronEnElFragmento: 0 })).toEqual(r)
    expect(juzgarLaCarga({ resultado: r, guia: null, yaComprimieronEnElFragmento: 0 })).toEqual(r)
  })
})

describe('el cableado en el lienzo, la consola y la sonda', () => {
  const lienzo = leer('src/components/simulador/LienzoQuirurgico.tsx')
  const consola = leer('src/components/simulador/ConsolaQuirurgica.tsx')
  const sonda = leer('src/components/simulador/sondaDelLienzo.ts')
  const tramo = (desde: string, hasta: string) => lienzo.slice(lienzo.indexOf(desde), lienzo.indexOf(hasta, lienzo.indexOf(desde)))

  it('un clic con la guía en un óvalo la pone, corre el punto de la broca y lo dice', () => {
    const poner = tramo('if (inst.guiaDeBroca) {', 'if (inst.mide) {')
    expect(poner).toContain('avisoAlPonerLaGuia({')
    expect(poner).toContain('desviacionDeLaGuia(extremo, lado ?? 1)')
    // Con el archivo de la guía, para volver a ponerla al recargar la pestaña (P-018 U6).
    expect(poner).toContain('t.guiaEnElAgujero = { indice: agujero, extremo, calibreMm, modelo, url: inst.url }')
    // Con la broca que pasa por ella, para que la secuencia encadenada dé esa (P-017 E7).
    expect(poner).toContain("decirYAvisar({ tipo: 'guia', texto: textoDeLaGuiaPuesta(extremo, agujero + 1), atencion: false, agujero, ...(calibreMm ? { brocaMm: calibreMm } : {}) })")
  })

  it('la broca respeta la guía al entrar, y al salir anota cómo se perforó y se la lleva', () => {
    expect(tramo('const empezarPerforacion = ', 'perforando = {')).toContain('avisoDeLaBrocaEnLaGuia(config.diametroMm, guia.calibreMm)')
    const terminar = tramo('const terminarPerforacion = ', 'const retirarSiLlegoAlFondo = ')
    expect(terminar).toContain("...(conGuia ? { guia: conGuia } : {}),")
    expect(terminar).toContain("const sinGuia = conGuia === 'libre' ? avisoSinGuia(p.agujero + 1) : null")
    expect(terminar).toContain('quitarLaGuia(taller.current)')
  })

  it('el tornillo que asienta en el óvalo juzga la carga con la guía y los de carga del mismo fragmento', () => {
    const asentar = tramo('const asentarElTornillo = ', 'taller.current.moverElTornillo = ')
    expect(asentar).toContain('guia: placa.agujeros.get(a.agujero)?.guia ?? null,')
    expect(asentar).toContain('yaComprimieronEnElFragmento: yaComprimieron,')
    expect(asentar).toContain('if (resultado.mm > 0 && resultado.tecnica) puesto.carga = true')
  })

  it('el segundo de carga queda en ámbar en el registro', () => {
    const asentar = tramo('const asentarElTornillo = ', 'taller.current.moverElTornillo = ')
    expect(asentar).toContain('cargaQueNoComprime = !!resultado.atencion')
    expect(asentar).toContain('|| cargaQueNoComprime,')
  })

  it('la fractura se mide entre trozos del mismo hueso, no contra el peroné', () => {
    // En la pierna de prueba, el peroné entero entraba en «el resto»: la fractura caía en medio del fragmento distal y la guía de
    // carga del agujero 2 corría la broca hacia el foco.
    const fractura = tramo('const posicionDeLaFractura = ', 'const ladoDeLaFracturaEnElAgujero = ')
    expect(fractura).toContain('const hueso = huesoDelNodo(f.name)')
    expect(fractura).toContain('if (porTrozos && huesoDelNodo(h.name) !== hueso) continue')
    expect(huesoDelNodo('Tibia_derecha_1_fragmento_distal')).toBe(huesoDelNodo('Tibia_derecha_2_fragmento_proximal'))
    expect(huesoDelNodo('Perone_derecho')).not.toBe(huesoDelNodo('Tibia_derecha_1_fragmento_distal'))
    // Un fragmento sin nombre de trozo no sabe cuáles son de su hueso: se queda con todos, como antes.
    expect(huesoDelNodo('fragmento')).toBe('fragmento')
  })

  it('elegir el punto a mano, o quitar la placa, quita la guía', () => {
    expect(tramo('fijarDesviacionDelAgujero: (indice, mm) => {', 'marcarElPuntoDeBrocado: (indice) =>')).toContain('if (t.guiaEnElAgujero?.indice === indice) quitarLaGuia(t)')
    expect(tramo('quitarImplantes: (conPlaca, dejandoLosAjenos = false) => {', 'quitarTornillos(imp)')).toContain('quitarLaGuia(taller.current)')
  })

  it('la consola elige el extremo, pasa al modo de fijar y se lo da al lienzo; la sonda la ve', () => {
    expect(consola).toContain("const [extremoDeLaGuia, setExtremoDeLaGuia] = useState<ExtremoDeLaGuia>('neutro')")
    expect(consola).toContain('guiaDeBroca: queHace.guiaDeBroca ? { extremo: extremoDeLaGuia, calibreMm: queHace.guiaDeBroca.calibreMm } : null,')
    // Y la roscada de la LCP, que llegó después (P-017 E7).
    expect(consola).toContain("que?.injerta || que?.guiaDeBroca || que?.guiaRoscada) setModo('fijar')")
    expect(consola).toContain('queHace.injerta || queHace.guiaDeBroca || queHace.guiaRoscada ? [MODO_FIJAR] : []')
    expect(sonda).toContain('guiaDeBroca(): {')
    expect(sonda).toContain('carga: !!t.datos.carga,')
  })
})
