import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { INSTRUMENTAL_BASE } from '@/lib/instrumental'
import { comportamientoDelInstrumento } from '@/lib/comportamientoDelInstrumento'
import { cabezaDelTornillo, destornilladorDelNombre, juzgarElApriete, torqueDelTornillo } from '@/lib/bloqueoDelClavo'
import { COMPANEROS_DE_LA_PLACA, COMPANEROS_DEL_CLAVO } from '@/lib/fijacion'
import { TORNILLOS_DE_CADA_IMPLANTE as TORNILLOS } from '../tornillosDeCadaImplante'

// P-017 E3 (D-439): un destornillador por cabeza y un limitador por torque. Hasta entonces el catálogo tenía el Stardrive T15 y el
// limitador de 1,5 N·m, y su ficha nombraba los demás: la volar de 2,4 y la LCP de 5,0 no se podían apretar bien con nada.

const NUEVOS: [string, string, 'destornillador' | 'limitador'][] = [
  ['destornillador-stardrive-t8', 'Destornillador Stardrive T8', 'destornillador'],
  ['destornillador-stardrive-t25', 'Destornillador Stardrive T25', 'destornillador'],
  ['destornillador-hexagonal-3-5', 'Destornillador hexagonal 3,5 con mango en T', 'destornillador'],
  ['limitador-torque-0-8', 'Limitador de torque 0,8 N·m', 'limitador'],
  ['limitador-torque-4-0', 'Limitador de torque 4,0 N·m', 'limitador'],
]

const delCatalogo = (slug: string) => INSTRUMENTAL_BASE.find((i) => i.slug === slug)

describe('los destornilladores y limitadores que faltaban', () => {
  it('están en el catálogo, con su nombre, y atornillan por slug y por nombre', () => {
    for (const [slug, nombre, tipo] of NUEVOS) {
      expect(delCatalogo(slug)?.nombre, slug).toBe(nombre)
      expect(comportamientoDelInstrumento({ slug, nombre }).atornilla?.tipo, slug).toBe(tipo)
      expect(comportamientoDelInstrumento({ nombre }).atornilla?.tipo, nombre).toBe(tipo)
    }
  })

  it('cada limitador lleva sus N·m, por slug y por nombre', () => {
    expect(comportamientoDelInstrumento({ slug: 'limitador-torque-0-8', nombre: 'Limitador de torque 0,8 N·m' }).atornilla).toEqual({ tipo: 'limitador', torqueNm: 0.8 })
    expect(comportamientoDelInstrumento({ slug: 'limitador-torque-4-0', nombre: 'Limitador de torque 4,0 N·m' }).atornilla).toEqual({ tipo: 'limitador', torqueNm: 4 })
    expect(comportamientoDelInstrumento({ nombre: 'Limitador de torque 0,8 N·m' }).atornilla).toEqual({ tipo: 'limitador', torqueNm: 0.8 })
  })

  it('la ficha del T15 y la del limitador de 1,5 ya no prometen los otros', () => {
    expect(delCatalogo('destornillador-stardrive')?.especificaciones).not.toMatch(/T8|T25/)
    expect(delCatalogo('limitador-torque')?.especificaciones).not.toMatch(/0,8|4,0/)
    expect(delCatalogo('destornillador-hexagonal')?.especificaciones).not.toMatch(/3,5 gran fragmento/)
  })

  it('cada uno tiene su guion de Blender, con su slug, su nombre y su punta', () => {
    const guion = (archivo: string) => readFileSync(join(process.cwd(), 'scripts/instrumental', archivo), 'utf8')
    const t8 = guion('destornillador_stardrive_t8.py')
    expect(t8).toContain("SLUG = 'destornillador-stardrive-t8'")
    expect(t8).toMatch(/'torx', 165\.0, 1\.6, .*d_torx=2\.3\)/)
    const t25 = guion('destornillador_stardrive_t25.py')
    expect(t25).toContain("SLUG = 'destornillador-stardrive-t25'")
    expect(t25).toMatch(/d_torx=4\.4\)/)
    const hex = guion('destornillador_hexagonal_3_5.py')
    expect(hex).toContain("SLUG = 'destornillador-hexagonal-3-5'")
    expect(hex).toMatch(/'hex', .*en_t=True, af=3\.5\)/)
    expect(guion('limitador_torque_0_8.py')).toMatch(/limitador_torque\(SLUG, 'Limitador de torque 0,8 N·m', 0\.8, 'azul_anodizado'/)
    expect(guion('limitador_torque_4_0.py')).toMatch(/limitador_torque\(SLUG, 'Limitador de torque 4,0 N·m', 4\.0, 'rojo_anodizado'/)
  })
})

describe('la cabeza de cada tornillo', () => {
  it('la bloqueada es Stardrive de su talla; la normal, según su diámetro', () => {
    expect(cabezaDelTornillo({ bloqueado: true, diametroMm: 2.4 })).toEqual({ tipo: 'stardrive', talla: 8 })
    expect(cabezaDelTornillo({ bloqueado: true, diametroMm: 3.5 })).toEqual({ tipo: 'stardrive', talla: 15 })
    expect(cabezaDelTornillo({ bloqueado: true, diametroMm: 5 })).toEqual({ tipo: 'stardrive', talla: 25 })
    // Los corticales de la bandeja de radio distal comparten el T8 con sus bloqueados.
    expect(cabezaDelTornillo({ bloqueado: false, diametroMm: 2.4 })).toEqual({ tipo: 'stardrive', talla: 8 })
    expect(cabezaDelTornillo({ bloqueado: false, diametroMm: 2.7 })).toEqual({ tipo: 'stardrive', talla: 8 })
    expect(cabezaDelTornillo({ bloqueado: false, diametroMm: 3.5 })).toEqual({ tipo: 'hexagonal', talla: 2.5 })
    expect(cabezaDelTornillo({ bloqueado: false, diametroMm: 4 })).toEqual({ tipo: 'hexagonal', talla: 2.5 })
    expect(cabezaDelTornillo({ bloqueado: false, diametroMm: 4.5 })).toEqual({ tipo: 'hexagonal', talla: 3.5 })
    expect(cabezaDelTornillo({ bloqueado: false, diametroMm: 6.5 })).toEqual({ tipo: 'hexagonal', talla: 3.5 })
    // Los minifragmentos no se juzgan: el catálogo no tiene su destornillador.
    expect(cabezaDelTornillo({ bloqueado: false, diametroMm: 2 })).toEqual({ tipo: null, talla: null })
  })
})

describe('apretar con el destornillador y el limitador de cada tornillo', () => {
  const T = (talla: number) => ({ tipo: 'stardrive' as const, talla })
  const hex = (talla: number) => ({ tipo: 'hexagonal' as const, talla })

  it('el bloqueado de 2,4 con el T8 y el de 0,8; con el T15, no calza', () => {
    const bloqueado24 = { bloqueado: true, diametroMm: 2.4, deClavo: false }
    expect(juzgarElApriete({ tornillo: bloqueado24, destornillador: T(8), limitadorNm: 0.8 })).toEqual({
      apretado: true,
      aviso: null,
      texto: 'con Stardrive T8 y limitador de 0,8 N·m',
    })
    const conT15 = juzgarElApriete({ tornillo: bloqueado24, destornillador: T(15), limitadorNm: 0.8 })
    expect(conT15.apretado).toBe(false)
    expect(conT15.aviso).toBe('El Stardrive T15 no calza en una cabeza T8 (tornillo de 2,4 mm): se barre la cabeza.')
    expect(juzgarElApriete({ tornillo: bloqueado24, destornillador: T(8), limitadorNm: 1.5 }).aviso).toMatch(/barrer la rosca/)
  })

  it('el bloqueado de 5,0 con el T25 y el de 4,0; el de 1,5 salta antes', () => {
    const bloqueado50 = { bloqueado: true, diametroMm: 5, deClavo: false }
    expect(juzgarElApriete({ tornillo: bloqueado50, destornillador: T(25), limitadorNm: 4 })).toEqual({
      apretado: true,
      aviso: null,
      texto: 'con Stardrive T25 y limitador de 4 N·m',
    })
    expect(juzgarElApriete({ tornillo: bloqueado50, destornillador: T(25), limitadorNm: 1.5 })).toMatchObject({ apretado: false })
  })

  it('el cortical de 2,4 se aprieta con el T8; el hexagonal no calza', () => {
    const cortical24 = { bloqueado: false, diametroMm: 2.4, deClavo: false }
    expect(juzgarElApriete({ tornillo: cortical24, destornillador: T(8), limitadorNm: null })).toEqual({ apretado: true, aviso: null, texto: 'con Stardrive T8' })
    expect(juzgarElApriete({ tornillo: cortical24, destornillador: hex(2.5), limitadorNm: null }).aviso).toBe(
      'La cabeza del tornillo de 2,4 mm es Stardrive T8: el hexagonal no calza.',
    )
  })

  it('el hexagonal de 2,5 gira en falso en el cortical de 4,5 y el de 3,5 no entra en el de 3,5', () => {
    const cortical45 = { bloqueado: false, diametroMm: 4.5, deClavo: false }
    const cortical35 = { bloqueado: false, diametroMm: 3.5, deClavo: false }
    expect(juzgarElApriete({ tornillo: cortical45, destornillador: hex(2.5), limitadorNm: null })).toEqual({
      apretado: false,
      texto: '',
      aviso: 'El hexagonal de 2,5 gira en falso en la cabeza del tornillo de 4,5 mm, que es de 3,5: la barre.',
    })
    expect(juzgarElApriete({ tornillo: cortical45, destornillador: hex(3.5), limitadorNm: null })).toEqual({ apretado: true, aviso: null, texto: 'con hexagonal 3,5' })
    expect(juzgarElApriete({ tornillo: { ...cortical45, diametroMm: 6.5 }, destornillador: hex(3.5), limitadorNm: null }).apretado).toBe(true)
    expect(juzgarElApriete({ tornillo: cortical35, destornillador: hex(3.5), limitadorNm: null }).aviso).toBe(
      'El hexagonal de 3,5 no entra en la cabeza del tornillo de 3,5 mm, que es de 2,5.',
    )
    expect(juzgarElApriete({ tornillo: cortical35, destornillador: T(15), limitadorNm: null }).aviso).toBe(
      'Esta cabeza lleva destornillador hexagonal de 2,5: el Stardrive no calza.',
    )
  })

  it('el perno del clavo, con el T25 y sin limitador', () => {
    expect(juzgarElApriete({ tornillo: { bloqueado: true, diametroMm: 5, deClavo: true }, destornillador: T(25), limitadorNm: null })).toEqual({
      apretado: true,
      aviso: null,
      texto: 'con Stardrive T25',
    })
  })
})

describe('cada placa y cada clavo traen el destornillador que calza y, para sus bloqueados, su limitador', () => {
  // Los tornillos que entran en cada implante, en `tests/tornillosDeCadaImplante.ts`: la prueba de D-440 usa la misma tabla.
  const companeros = { ...COMPANEROS_DE_LA_PLACA, ...COMPANEROS_DEL_CLAVO }

  it('la tabla de la prueba cubre todos los implantes con compañeros', () => {
    expect(Object.keys(TORNILLOS).sort()).toEqual(Object.keys(companeros).sort())
  })

  it.each(Object.entries(TORNILLOS))('%s', (implante, tornillos) => {
    const delImplante = companeros[implante].map((slug) => delCatalogo(slug)).filter((i) => !!i)
    const destornilladores = delImplante.filter((i) => comportamientoDelInstrumento(i).atornilla?.tipo === 'destornillador')
    const limitadores = delImplante.map((i) => comportamientoDelInstrumento(i).atornilla).filter((a) => a?.tipo === 'limitador')
    for (const t of tornillos) {
      const tornillo = { ...t, deClavo: !!t.deClavo }
      const justo = t.bloqueado && !t.deClavo ? torqueDelTornillo(t.diametroMm) : null
      const calza = destornilladores.some(
        (d) => juzgarElApriete({ tornillo, destornillador: destornilladorDelNombre(d.nombre), limitadorNm: justo }).apretado,
      )
      expect(calza, `${implante}: el tornillo de ${t.diametroMm}${t.bloqueado ? ' bloqueado' : ''} no tiene destornillador que calce`).toBe(true)
      if (justo !== null) {
        expect(
          limitadores.some((a) => a?.tipo === 'limitador' && a.torqueNm === justo),
          `${implante}: falta el limitador de ${justo} N·m`,
        ).toBe(true)
      }
    }
  })
})
