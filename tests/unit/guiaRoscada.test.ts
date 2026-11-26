import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { INSTRUMENTAL_BASE } from '@/lib/instrumental'
import { comportamientoDelInstrumento } from '@/lib/comportamientoDelInstrumento'
import { COMPANEROS_DE_LA_PLACA } from '@/lib/fijacion'
import { avisoAlApretarSinTrabar, DESVIACION_QUE_TRABA_GRADOS, seTraba } from '@/lib/roscaDelAgujero'
import {
  anguloSinGuia,
  avisoAlPonerLaGuiaRoscada,
  bloqueadoDeLaPlaca,
  calibreDeLaGuiaRoscada,
  guiaRoscadaDeLaPlaca,
  INCLINACION_MAXIMA_SIN_GUIA_GRADOS,
  textoDeLaGuiaRoscadaPuesta,
  textoDeLaPerforacionEnRosca,
} from '@/lib/guiaRoscada'

/**
 * La guía de broca roscada de la LCP (P-017 E7). Hasta entonces perforaba como una broca de 2,8 —su nombre dice «broca»—, y la broca
 * entraba siempre por el eje de la rosca, con guía o sin ella: un bloqueado puesto a pulso se trababa igual.
 */

const raiz = process.cwd()
const leer = (ruta: string) => readFileSync(join(raiz, ruta), 'utf8').replace(/\r\n/g, '\n')
const delCatalogo = (slug: string) => {
  const i = INSTRUMENTAL_BASE.find((x) => x.slug === slug)
  if (!i) throw new Error(`${slug} no está en el catálogo`)
  return i
}
const GUIAS = [
  { slug: 'guia-broca-roscada-lcp', guion: 'guia_broca_roscada.py', calibre: 2.8, placa: 'placa-lcp-recta-3-5', nombreDeLaPlaca: 'Placa LCP recta 3,5 mm' },
  { slug: 'guia-broca-roscada-lcp-4-3', guion: 'guia_broca_roscada_4_3.py', calibre: 4.3, placa: 'placa-lcp-recta-4-5', nombreDeLaPlaca: 'Placa LCP recta 4,5/5,0 mm ancha' },
] as const

describe('las dos guías roscadas, en el catálogo, en su bandeja y con su modelo', () => {
  it('cada una es una guía de su broca, por la tabla y por el nombre, y ninguna perfora', () => {
    for (const g of GUIAS) {
      const i = delCatalogo(g.slug)
      expect(calibreDeLaGuiaRoscada(i.nombre), g.slug).toBe(g.calibre)
      const porLaTabla = comportamientoDelInstrumento({ slug: i.slug, nombre: i.nombre, icono: i.icono })
      expect(porLaTabla.guiaRoscada, g.slug).toEqual({ calibreMm: g.calibre })
      expect(porLaTabla.perfora, g.slug).toBeNull()
      // Por el nombre, sin la tabla: hasta E7 la regla de «broca» la tomaba por una broca de su calibre.
      const porElNombre = comportamientoDelInstrumento({ slug: 'otra', nombre: i.nombre, icono: i.icono })
      expect(porElNombre.perfora, g.slug).toBeNull()
      expect(porElNombre.guiaRoscada, g.slug).toEqual({ calibreMm: g.calibre })
      // Ni es la guía doble de la DCP.
      expect(porElNombre.guiaDeBroca, g.slug).toBeNull()
    }
    // Y la doble no es roscada.
    expect(comportamientoDelInstrumento({ slug: 'otra', nombre: 'Guía de broca roscada LCP 2,8' }).guiaRoscada).toEqual({ calibreMm: 2.8 })
    expect(comportamientoDelInstrumento({ slug: 'otra', nombre: 'Guía de broca doble DCP 3,2 / 4,5' }).guiaRoscada).toBeNull()
  })

  it('la fila de antes de D-300, que se sigue llamando «LCP 2,5», es la de 2,8: manda el slug y no el nombre', () => {
    // `completarElCatalogo` crea lo que falta y no renombra lo que hay: en las bases de antes de D-300 la fila sigue con su nombre
    // viejo. Si el calibre saliera del nombre, la guía de la LCP de 3,5 se negaría a entrar en su propia placa.
    const vieja = comportamientoDelInstrumento({ slug: 'guia-broca-roscada-lcp', nombre: 'Guía de broca roscada LCP 2,5', icono: 'guia' })
    expect(vieja.guiaRoscada).toEqual({ calibreMm: 2.8 })
    expect(
      avisoAlPonerLaGuiaRoscada({
        fijada: true,
        nombreDeLaPlaca: 'Placa LCP recta 3,5 mm',
        rosca: 'roscado',
        perforado: false,
        calibreMm: vieja.guiaRoscada!.calibreMm,
        agujero: 1,
      }),
    ).toBeNull()
  })

  it('cada LCP trae en su bandeja la guía de la broca de su bloqueado', () => {
    for (const g of GUIAS) expect(COMPANEROS_DE_LA_PLACA[g.placa], g.placa).toContain(g.slug)
    expect(COMPANEROS_DE_LA_PLACA['placa-lcp-anatomica-tibia-proximal']).toContain('guia-broca-roscada-lcp')
    // La de 4,3 no va con las de 3,5.
    expect(COMPANEROS_DE_LA_PLACA['placa-lcp-recta-3-5']).not.toContain('guia-broca-roscada-lcp-4-3')
  })

  it('el modelo: la punta roscada y cónica es corta, del orden del grosor de la placa, y no los 15 mm de antes', () => {
    const fijacion = leer('scripts/instrumental/fijacion.py')
    expect(fijacion).toContain('def rosca_conica(bm, z0, z1, r_mayor0, r_mayor1, alto, paso, seg=36):')
    expect(fijacion).toContain('def guia_roscada(slug, nombre, rosca_d, alto_rosca, cuerpo_d, mango_d, ido, largo, paso, medidas):')
    // Las mallas que mira la sonda.
    for (const malla of ["malla('rosca'", "malla('guia'", "malla('orificio'", "malla('salida'"]) expect(fijacion).toContain(malla)
    for (const g of GUIAS) {
      const texto = leer(`scripts/instrumental/${g.guion}`)
      expect(texto).toContain(`'${g.slug}'`)
      expect(texto).toContain(delCatalogo(g.slug).nombre)
      const alto = Number(/alto_rosca=([\d.]+)/.exec(texto)?.[1])
      expect(alto, g.slug).toBeGreaterThan(2)
      expect(alto, g.slug).toBeLessThan(6)
      expect(existsSync(join(raiz, 'ejemplos/instrumental', `${g.slug}.glb`)), g.slug).toBe(true)
    }
  })
})

describe('qué guía entra en qué placa', () => {
  it('la de la broca del bloqueado de cada sistema (D-300)', () => {
    expect(bloqueadoDeLaPlaca('Placa LCP recta 3,5 mm')).toBe(3.5)
    expect(guiaRoscadaDeLaPlaca('Placa LCP recta 3,5 mm')).toBe(2.8)
    expect(guiaRoscadaDeLaPlaca('Placa LCP anatómica de tibia proximal lateral')).toBe(2.8)
    expect(bloqueadoDeLaPlaca('Placa LCP recta 4,5/5,0 mm ancha')).toBe(5)
    expect(guiaRoscadaDeLaPlaca('Placa LCP recta 4,5/5,0 mm ancha')).toBe(4.3)
    expect(guiaRoscadaDeLaPlaca('Placa LCP volar de radio distal 2,4 mm (derecha)')).toBe(1.8)
    expect(guiaRoscadaDeLaPlaca('Placa LCP recta 2,4 mm')).toBe(1.8)
  })

  it('las placas sin rosca no llevan guía roscada, aunque la LC-DCP diga «lcp» dentro de su nombre', () => {
    expect(guiaRoscadaDeLaPlaca('Placa DCP 4,5 mm estrecha')).toBeNull()
    expect(guiaRoscadaDeLaPlaca('Placa LC-DCP 3,5 mm')).toBeNull()
    expect(guiaRoscadaDeLaPlaca('Placa de tercio de caña 3,5 mm')).toBeNull()
  })
})

describe('enroscar la guía', () => {
  const base = { fijada: true, nombreDeLaPlaca: 'Placa LCP recta 3,5 mm', rosca: 'combinado' as const, perforado: false, calibreMm: 2.8, agujero: 3 }

  it('en un combinado o en un agujero de bloqueo de su placa, sin perforar, entra', () => {
    expect(avisoAlPonerLaGuiaRoscada(base)).toBeNull()
    expect(avisoAlPonerLaGuiaRoscada({ ...base, rosca: 'roscado' })).toBeNull()
    expect(avisoAlPonerLaGuiaRoscada({ ...base, nombreDeLaPlaca: 'Placa LCP recta 4,5/5,0 mm ancha', calibreMm: 4.3 })).toBeNull()
  })

  it('con la placa sin fijar, en un agujero sin rosca o en una placa sin rosca, no', () => {
    expect(avisoAlPonerLaGuiaRoscada({ ...base, fijada: false })).toMatch(/Fije primero la placa/)
    expect(avisoAlPonerLaGuiaRoscada({ ...base, rosca: 'liso' })).toMatch(/El agujero 3 no tiene rosca/)
    expect(avisoAlPonerLaGuiaRoscada({ ...base, rosca: 'liso', nombreDeLaPlaca: 'Placa DCP 4,5 mm estrecha' })).toMatch(/Esta placa no tiene rosca.*guía doble/)
  })

  it('la de otro calibre no se enrosca: su rosca es de otro bloqueado', () => {
    expect(avisoAlPonerLaGuiaRoscada({ ...base, nombreDeLaPlaca: 'Placa LCP recta 4,5/5,0 mm ancha' })).toBe(
      'La guía de 2,8 no se enrosca en esta placa: su rosca es la del bloqueado de 5,0, que lleva la guía de 4,3.',
    )
    expect(avisoAlPonerLaGuiaRoscada({ ...base, calibreMm: 4.3 })).toMatch(/La guía de 4,3 no se enrosca.*la guía de 2,8/)
    expect(avisoAlPonerLaGuiaRoscada({ ...base, nombreDeLaPlaca: 'Placa LCP volar de radio distal 2,4 mm (derecha)' })).toMatch(/la guía de 1,8/)
  })

  it('en un agujero ya perforado, no: la guía va antes que la broca', () => {
    expect(avisoAlPonerLaGuiaRoscada({ ...base, perforado: true })).toBe('El agujero 3 ya está perforado: la guía roscada va antes que la broca.')
  })

  it('lo que se dice al enroscarla', () => {
    expect(textoDeLaGuiaRoscadaPuesta(2, 'roscada')).toMatch(/^Guía roscada enroscada en la parte roscada del combinado 2, .*Ahora la broca\.$/)
    expect(textoDeLaGuiaRoscadaPuesta(5, null)).toMatch(/^Guía roscada enroscada en el agujero 5, /)
  })
})

describe('el ángulo de la broca a pulso', () => {
  const coseno = (grados: number) => Math.cos((grados * Math.PI) / 180)

  it('es el de la mirada con el eje del agujero: de frente, 0', () => {
    expect(anguloSinGuia(1)).toBe(0)
    expect(anguloSinGuia(coseno(3))).toBeCloseTo(3, 6)
    expect(anguloSinGuia(coseno(12))).toBeCloseTo(12, 6)
  })

  it('con un tope: la broca no se tumba sobre la placa por mirar rasante, ni de espaldas', () => {
    expect(INCLINACION_MAXIMA_SIN_GUIA_GRADOS).toBe(15)
    expect(anguloSinGuia(coseno(40))).toBe(15)
    expect(anguloSinGuia(0)).toBe(15)
    expect(anguloSinGuia(-0.5)).toBe(15)
    // El tope queda por encima del umbral de la traba: de lado, sin guía, nunca se traba.
    expect(INCLINACION_MAXIMA_SIN_GUIA_GRADOS).toBeGreaterThan(DESVIACION_QUE_TRABA_GRADOS)
  })
})

describe('el bloqueado en un agujero perforado torcido', () => {
  const bloqueado = { bloqueado: true }

  it('el umbral es el de Kääb 2004: 5°', () => {
    expect(DESVIACION_QUE_TRABA_GRADOS).toBe(5)
  })

  it('hasta 5° del eje se traba; pasados, cruza la rosca y no', () => {
    expect(seTraba(bloqueado, { rosca: 'roscado', anguloGrados: 0 })?.trabado).toBe(true)
    expect(seTraba(bloqueado, { rosca: 'roscado', anguloGrados: 5 })?.trabado).toBe(true)
    const cruzado = seTraba(bloqueado, { rosca: 'roscado', anguloGrados: 12.4 })!
    expect(cruzado.trabado).toBe(false)
    expect(cruzado.cruzadoGrados).toBe(12.4)
    expect(cruzado.texto).toMatch(/^El bloqueado no se traba: el agujero se perforó a 12,4° del eje de la rosca, y pasados 5° la cabeza cruza la rosca/)
    // En la parte roscada del combinado, igual.
    expect(seTraba(bloqueado, { rosca: 'combinado', parte: 'roscada', anguloGrados: 15 })?.cruzadoGrados).toBe(15)
  })

  it('sin dato de ángulo —los agujeros de antes de E7— se traba, como se suponía', () => {
    expect(seTraba(bloqueado, { rosca: 'roscado' })?.trabado).toBe(true)
    expect(seTraba(bloqueado, { rosca: 'combinado' })?.trabado).toBe(true)
  })

  it('sin rosca no se habla de ángulo: no hay rosca que cruzar', () => {
    const liso = seTraba(bloqueado, { rosca: 'liso', anguloGrados: 12 })!
    expect(liso.trabado).toBe(false)
    expect(liso.cruzadoGrados).toBeUndefined()
    expect(liso.texto).toMatch(/esta placa no tiene rosca/)
    const oval = seTraba(bloqueado, { rosca: 'combinado', parte: 'oval', anguloGrados: 12 })!
    expect(oval.cruzadoGrados).toBeUndefined()
    expect(oval.texto).toMatch(/parte oval del combinado/)
  })

  it('el cortical no se juzga: no se traba en ninguna', () => {
    expect(seTraba({ bloqueado: false }, { rosca: 'roscado', anguloGrados: 15 })).toBeNull()
  })

  it('apretar el que cruzó la rosca dice por qué, distinto del que no tenía rosca', () => {
    expect(avisoAlApretarSinTrabar(4, 12)).toMatch(/^El bloqueado del agujero 4 cruzó la rosca: el túnel va a 12° de su eje/)
    expect(avisoAlApretarSinTrabar(4)).toMatch(/no tiene rosca en que trabarse/)
  })
})

describe('lo que se dice al terminar de perforar en la rosca', () => {
  it('por la guía, que siguió el eje', () => {
    expect(textoDeLaPerforacionEnRosca({ anguloGrados: 0, conGuia: true, deBloqueado: true })).toEqual({
      texto: 'Por la guía roscada: la broca siguió el eje de la rosca.',
      atencion: false,
    })
  })

  it('a pulso con la broca del bloqueado: el ángulo, en ámbar si pasa de 5°', () => {
    const torcido = textoDeLaPerforacionEnRosca({ anguloGrados: 15, conGuia: false, deBloqueado: true })!
    expect(torcido.atencion).toBe(true)
    expect(torcido.texto).toMatch(/a 15° del eje de la rosca: más de 5°\. Un bloqueado en este agujero no se trabará/)
    const derecho = textoDeLaPerforacionEnRosca({ anguloGrados: 2.5, conGuia: false, deBloqueado: true })!
    expect(derecho.atencion).toBe(false)
    expect(derecho.texto).toMatch(/a 2,5° del eje de la rosca: dentro de los 5° que admite/)
  })

  it('a pulso con otra broca, nada: es la de un cortical, que no se traba', () => {
    expect(textoDeLaPerforacionEnRosca({ anguloGrados: 15, conGuia: false, deBloqueado: false })).toBeNull()
  })
})

describe('el cableado en el lienzo, la consola y la sonda', () => {
  const lienzo = leer('src/components/simulador/LienzoQuirurgico.tsx')
  const consola = leer('src/components/simulador/ConsolaQuirurgica.tsx')
  const sonda = leer('src/components/simulador/sondaDelLienzo.ts')

  it('la broca en la rosca: por la guía, por el eje; sin ella, por la mirada, con el tope', () => {
    const inclinacion = lienzo.slice(lienzo.indexOf('const inclinacionEnLaRosca = ('), lienzo.indexOf('const trayectoriaDeBroca = ('))
    expect(inclinacion).toContain("if (guia?.indice === agujero && guia.extremo === 'roscada') return { salida: normal, anguloGrados: 0, conGuia: true }")
    expect(inclinacion).toContain('const mirada = rayo.ray.direction.clone().normalize()')
    expect(inclinacion).toContain('const angulo = anguloSinGuia(mirada.dot(haciaDentro))')
    // Ni en un agujero sin rosca, ni en la parte oval del combinado, ni con lo que talla o la aguja.
    expect(inclinacion).toContain("if (rosca === 'liso' || (rosca === 'combinado' && parteDelCombinadoEnLaPlaca(placa, agujero) === 'oval')) return null")
    expect(inclinacion).toContain('if (!config || config.talla || config.alambre) return null')
    const trayectoria = lienzo.slice(lienzo.indexOf('const trayectoriaDeBroca = ('), lienzo.indexOf('const empezarPerforacion = '))
    expect(trayectoria).toContain('if (enLaRosca) salida.copy(enLaRosca.salida)')
  })

  it('al terminar de perforar, el agujero guarda el ángulo, la guía y el túnel, y se dice', () => {
    const terminar = lienzo.slice(lienzo.indexOf('const terminarPerforacion = () => {'), lienzo.indexOf('const retirarSiLlegoAlFondo = ('))
    expect(terminar).toContain('...(enLaRosca !== undefined ? { anguloGrados: enLaRosca } : {}),')
    expect(terminar).toContain('...(p.conGuiaRoscada ? { conGuiaRoscada: true } : {}),')
    expect(terminar).toContain('tunel = [r4(p.salida.dot(largo)), r4(p.salida.dot(ancho)), r4(p.salida.dot(n))]')
    expect(terminar).toContain('atencion: sigue.atencion || !!sinGuia || !!deLaRosca?.atencion,')
    // La guía roscada no pasa por guía doble al anotar el óvalo.
    expect(terminar).toContain("guiaPuesta?.indice === p.agujero && guiaPuesta.extremo !== 'roscada'")
  })

  it('el bloqueado se juzga con el ángulo, y el que no se traba entra por el túnel torcido', () => {
    expect(lienzo).toContain('{ rosca, parte, anguloGrados: placa.agujeros.get(agujero)?.anguloGrados }')
    expect(lienzo).toContain('if (tunel && (!puesto.bloqueado || traba?.trabado === false)) {')
    expect(lienzo).toContain('salida: salidaDelTornillo,')
    expect(lienzo).toContain('if (a.traba?.cruzadoGrados) puesto.cruzadoGrados = a.traba.cruzadoGrados')
    expect(lienzo).toContain('avisoAlApretarSinTrabar(datos.agujero + 1, datos.cruzadoGrados)')
  })

  it('un clic con la guía roscada la enrosca, con la punta en la cara de abajo de la placa', () => {
    const desde = lienzo.indexOf('if (inst.guiaRoscada) {')
    const poner = lienzo.slice(desde, lienzo.indexOf('if (inst.mide) {', desde))
    expect(poner).toContain('const aviso = avisoAlPonerLaGuiaRoscada({')
    expect(poner).toContain("modelo.position.copy(posicionDelAgujero(placa, agujero, 'abajo'))")
    expect(poner).toContain("modelo.name = 'guia-roscada-puesta'")
    // Con el archivo de la guía, para volver a ponerla al recargar la pestaña (P-018 U6).
    expect(poner).toContain("t.guiaEnElAgujero = { indice: agujero, extremo: 'roscada', calibreMm, modelo, url: inst.url }")
    expect(poner).toContain('...(calibreMm ? { brocaMm: calibreMm } : {}),')
  })

  it('la consola: modo de fijar, su ayuda, la secuencia da la broca de la guía y la lista dice la rosca cruzada', () => {
    expect(consola).toContain('guiaRoscada: queHace.guiaRoscada,')
    expect(consola).toContain('{bloqueDeLaGuiaRoscada}')
    expect(consola).toContain("suceso.tipo === 'guia' && suceso.brocaMm && etapa === 'brocar'")
    expect(consola).toContain('const siguiente = porLaGuia ?? deLaEtapa')
  })

  it('la sonda dice el ángulo de cada tornillo con la placa y lo anotado en cada agujero', () => {
    expect(sonda).toContain('anguloConLaPlaca: v.implantes?.placa')
    expect(sonda).toContain('cruzadoGrados: t.datos.cruzadoGrados ?? null,')
    expect(sonda).toContain('estadoDelAgujero(indice: number): Record<string, unknown> | null {')
    expect(sonda).toContain("g.extremo === 'roscada' ? 'salida'")
  })
})
