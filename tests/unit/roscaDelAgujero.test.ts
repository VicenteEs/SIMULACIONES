import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { INSTRUMENTAL_BASE } from '@/lib/instrumental'
import { FRACCION_DEL_CENTRO, semilargoDelOvalDeLaPlaca } from '@/lib/compresion'
import { resumenDeLaFijacion, type EstadoDeLaFijacion, type TornilloPuesto } from '@/lib/fijacion'
import { avisoAlApretarSinTrabar, esPlacaBloqueada, ladoDelMedio, parteDelCombinado, roscaDelAgujero, seTraba } from '@/lib/roscaDelAgujero'
import { tornillosPorFragmentoPorOmision } from '@/lib/simulador'
import { TORNILLOS_DE_CADA_IMPLANTE } from '../tornillosDeCadaImplante'

/**
 * El bloqueado solo se traba en una rosca (P-017 E5, D-441). Hasta entonces nada lo miraba: un bloqueado puesto en una DCP
 * quedaba «bloqueado», y contaba como tal para lo que pide cada fragmento.
 */

const nombreDe = (slug: string) => {
  const i = INSTRUMENTAL_BASE.find((x) => x.slug === slug)
  if (!i) throw new Error(`${slug} no está en el catálogo`)
  return i.nombre
}
const bloqueado = { bloqueado: true }

describe('qué placas tienen rosca', () => {
  it('las LCP sí; la LC-DCP, que lleva «lcp» en el nombre, no', () => {
    expect(esPlacaBloqueada('Placa LCP recta 3,5 mm')).toBe(true)
    expect(esPlacaBloqueada('Placa LCP recta 4,5/5,0 mm ancha')).toBe(true)
    expect(esPlacaBloqueada('Placa LCP anatómica de tibia proximal lateral')).toBe(true)
    expect(esPlacaBloqueada('Placa LCP volar de radio distal 2,4 mm (derecha)')).toBe(true)
    expect(esPlacaBloqueada('placa-lcp-recta-3-5')).toBe(true)
    expect(esPlacaBloqueada('Placa LC-DCP 3,5 mm')).toBe(false)
    expect(esPlacaBloqueada('Placa DCP 4,5 mm estrecha')).toBe(false)
    expect(esPlacaBloqueada('Placa de tercio de caña 3,5 mm')).toBe(false)
    expect(esPlacaBloqueada('Placa de reconstrucción 3,5 mm')).toBe(false)
    expect(esPlacaBloqueada('Placa en gancho para clavícula')).toBe(false)
  })

  it('cada placa del catálogo que ofrece un bloqueado en su bandeja tiene rosca, y la que no lo ofrece, no', () => {
    // La tabla de los tornillos de cada implante (D-439, D-440) dice cuáles traen bloqueado: si una placa nueva lo trae y la
    // regla no le ve rosca, ninguno de sus bloqueados se trabaría.
    const placas = Object.entries(TORNILLOS_DE_CADA_IMPLANTE).filter(([slug]) => slug.startsWith('placa-'))
    expect(placas.length).toBeGreaterThan(8)
    for (const [slug, tornillos] of placas) {
      expect(esPlacaBloqueada(nombreDe(slug)), slug).toBe(tornillos.some((t) => t.bloqueado))
    }
  })
})

describe('la rosca de cada agujero', () => {
  it('sin forma declarada, la del nombre: combinados en la LCP, lisos en la DCP y en la LC-DCP', () => {
    expect(roscaDelAgujero({ nombre: 'Placa LCP recta 4,5/5,0 mm ancha' }, 3)).toBe('combinado')
    expect(roscaDelAgujero({ nombre: 'Placa DCP 4,5 mm estrecha' }, 3)).toBe('liso')
    expect(roscaDelAgujero({ nombre: 'Placa LC-DCP 3,5 mm' }, 0)).toBe('liso')
    expect(roscaDelAgujero({ nombre: 'Placa de tercio de caña 3,5 mm' }, 0)).toBe('liso')
  })

  it('el redondo es de bloqueo en una LCP y liso en las demás: la forma sola no lo dice', () => {
    // La volar de 2,4 declara tres combinados en el vástago y siete redondos de bloqueo en la cabeza (D-426).
    const volar = { nombre: 'Placa LCP volar de radio distal 2,4 mm (derecha)', formasDelModelo: [...Array(3).fill('combi'), ...Array(7).fill('redondo')] }
    expect(roscaDelAgujero(volar, 0)).toBe('combinado')
    expect(roscaDelAgujero(volar, 5)).toBe('roscado')
    // La T: óvalos en el cuerpo y redondos lisos en la cabeza (`implantes.py`).
    const t = { nombre: 'Placa en T 3,5 mm', formasDelModelo: [...Array(4).fill('oval'), ...Array(3).fill('redondo')] }
    expect(roscaDelAgujero(t, 1)).toBe('liso')
    expect(roscaDelAgujero(t, 5)).toBe('liso')
    expect(roscaDelAgujero({ nombre: 'Placa en gancho para clavícula', formasDelModelo: ['redondo', 'redondo', 'redondo'] }, 1)).toBe('liso')
  })
})

describe('la parte del combinado donde entró la broca', () => {
  const semilargo = semilargoDelOvalDeLaPlaca('Placa LCP recta 4,5/5,0 mm ancha')

  it('el medio de la placa, visto desde un agujero: su sentido, o nada si está en el medio', () => {
    expect(ladoDelMedio(-40, 0)).toBe(1)
    expect(ladoDelMedio(40, 0)).toBe(-1)
    expect(ladoDelMedio(0.3, 0)).toBeNull()
  })

  it('al centro, o hacia el medio de la placa, la roscada; hacia el extremo, pasado el centro, la oval', () => {
    expect(parteDelCombinado(0, 1, semilargo)).toBe('roscada')
    expect(parteDelCombinado(2, 1, semilargo)).toBe('roscada')
    expect(parteDelCombinado(-2, 1, semilargo)).toBe('oval')
    expect(parteDelCombinado(2, -1, semilargo)).toBe('oval')
    // Lo que `zonaDelOval` cuenta como el centro sigue siendo la roscada: la guía roscada se enrosca ahí.
    expect(parteDelCombinado(-FRACCION_DEL_CENTRO * semilargo, 1, semilargo)).toBe('roscada')
  })

  it('si el agujero está en el medio y no se sabe hacia dónde mira, la roscada', () => {
    expect(parteDelCombinado(-3, null, semilargo)).toBe('roscada')
  })
})

describe('si se traba', () => {
  it('el cortical, el esponjosa y el perno del clavo no se juzgan aquí', () => {
    expect(seTraba({ bloqueado: false }, { rosca: 'liso' })).toBeNull()
    expect(seTraba({ bloqueado: true, deClavo: true }, { rosca: 'liso' })).toBeNull()
  })

  it('en el agujero de bloqueo y en la parte roscada del combinado, sí', () => {
    expect(seTraba(bloqueado, { rosca: 'roscado' })).toEqual({ trabado: true, texto: 'Trabado en la rosca del agujero: ángulo fijo.' })
    expect(seTraba(bloqueado, { rosca: 'combinado', parte: 'roscada' })?.trabado).toBe(true)
    // Sin saber la parte, la roscada.
    expect(seTraba(bloqueado, { rosca: 'combinado' })?.trabado).toBe(true)
  })

  it('en la parte oval del combinado, no, y dice dónde va', () => {
    const r = seTraba(bloqueado, { rosca: 'combinado', parte: 'oval' })
    expect(r?.trabado).toBe(false)
    expect(r?.texto).toContain('no se traba')
    expect(r?.texto).toContain('parte roscada, la que mira al medio de la placa')
  })

  it('en una placa sin rosca, no: «esta placa no tiene rosca»', () => {
    const r = seTraba(bloqueado, { rosca: 'liso' })
    expect(r?.trabado).toBe(false)
    expect(r?.texto).toContain('esta placa no tiene rosca')
  })
})

describe('el bloqueado sin trabar no cuenta como bloqueado', () => {
  const tornillo = (agujero: number, extra: Partial<TornilloPuesto> = {}): TornilloPuesto => ({
    agujero,
    largoMm: 40,
    diametroMm: 5,
    bicortical: true,
    puntaFueraMm: 1,
    espesorMm: 30,
    bloqueado: true,
    aviso: null,
    ...extra,
  })
  // Un fémur con tres bloqueados en cada fragmento: con todos trabados bastan tres (D-309); con uno suelto, la AO pide cuatro.
  const estado = (tornillos: TornilloPuesto[]): EstadoDeLaFijacion => ({
    placa: {
      nombre: 'Placa DCP 4,5 mm estrecha',
      agujeros: 6,
      apoyada: true,
      separadaDelHuesoMm: 0.2,
      asiento: {
        contactoPct: 90,
        sinHuesoPct: 0,
        holguraMediaMm: 0.2,
        trozos: [
          { nodo: 'femur_proximal', agujeros: 3, holguraMinimaMm: 0.1 },
          { nodo: 'femur_distal', agujeros: 3, holguraMinimaMm: 0.1 },
        ],
        agujerosSinHueso: 0,
        trozoDeCadaAgujero: ['femur_proximal', 'femur_proximal', 'femur_proximal', 'femur_distal', 'femur_distal', 'femur_distal'],
      },
    },
    tornillos,
  })

  it('trabados, o puestos antes de D-441 y sin el dato, cuentan; sin trabar, no', () => {
    const r = resumenDeLaFijacion(
      estado([tornillo(0, { trabado: true }), tornillo(1, { trabado: true }), tornillo(2), tornillo(3, { trabado: false }), tornillo(4), tornillo(5)]),
      { hayFractura: true },
    )
    expect(r.porFragmento?.map((t) => [t.nodo, t.tornillos, t.bloqueados])).toEqual([
      ['femur_proximal', 3, 3],
      ['femur_distal', 3, 2],
    ])
    expect(r.porFragmento!.map(tornillosPorFragmentoPorOmision)).toEqual([3, 4])
  })
})

describe('el cableado en el lienzo, la sonda y la consola', () => {
  const lienzo = readFileSync(join(process.cwd(), 'src/components/simulador/LienzoQuirurgico.tsx'), 'utf8')
  const sonda = readFileSync(join(process.cwd(), 'src/components/simulador/sondaDelLienzo.ts'), 'utf8')
  const consola = readFileSync(join(process.cwd(), 'src/components/simulador/ConsolaQuirurgica.tsx'), 'utf8')

  it('el tornillo de placa sabe al pinchar si se traba, y al asentar lo anota y lo dice', () => {
    expect(lienzo).toContain('const traba = trabaDelBloqueado(placa, agujero, puesto)')
    const asentar = lienzo.slice(lienzo.indexOf('const asentarElTornillo = '), lienzo.indexOf('taller.current.moverElTornillo = '))
    expect(asentar).toContain('if (a.traba) puesto.trabado = a.traba.trabado')
    expect(asentar).toContain("(a.traba ? ` ${a.traba.texto}` : '')")
    // El paso en ámbar: la línea de `atencion` lo mira, junto con lo que se sumó después (el segundo de carga, D-442).
    expect(asentar).toMatch(/atencion: [^\n]*a\.traba\?\.trabado === false/)
  })

  it('el que no se traba entra por donde se perforó, no por el centro del agujero', () => {
    expect(lienzo).toContain("const corrido = oval || (traba?.trabado === false && formaDelAgujero(placa, agujero) !== 'redondo')")
  })

  it('un clic con el destornillador sobre uno sin trabar no lo da por apretado', () => {
    const apretar = lienzo.slice(lienzo.indexOf('const apretarConClic = '), lienzo.indexOf('// --- injertos óseos'))
    expect(apretar.indexOf('if (datos.trabado === false)')).toBeGreaterThan(-1)
    expect(apretar.indexOf('if (datos.trabado === false)')).toBeLessThan(apretar.indexOf('juzgarElApriete('))
    expect(avisoAlApretarSinTrabar(3)).toBe(
      'El bloqueado del agujero 3 no tiene rosca en que trabarse: más vueltas no lo traban, solo lo hunden contra el hueso. Sáquelo y ponga un cortical, o perfore en la rosca.',
    )
  })

  it('la sonda y la lista de tornillos de la consola lo dicen', () => {
    expect(sonda).toContain('trabado: t.datos.trabado ?? null,')
    // Sin rosca, o con ella pero cruzada por un túnel torcido (P-017 E7).
    expect(consola).toContain("' — sin trabar: entró donde no hay rosca'")
    expect(consola).toContain('sin trabar: cruzó la rosca, perforado a')
  })
})
