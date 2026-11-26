import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { INSTRUMENTAL_BASE } from '@/lib/instrumental'
import { comportamientoDelInstrumento } from '@/lib/comportamientoDelInstrumento'

/**
 * El impactador del clavo y el martillo (P-017 E9). Hasta entonces el impactador golpeaba solo, como otro martillo, y no estaba en
 * el catálogo; el martillo directo sobre el clavo lo avanzaba con un aviso, y el arco era una bandera que no se veía. La regla está
 * en `enclavado.test.ts`; aquí, el catálogo, el modelo y el cableado.
 */

const raiz = process.cwd()
const leer = (ruta: string) => readFileSync(join(raiz, ruta), 'utf8').replace(/\r\n/g, '\n')
const delCatalogo = (slug: string) => {
  const i = INSTRUMENTAL_BASE.find((x) => x.slug === slug)
  if (!i) throw new Error(`${slug} no está en el catálogo`)
  return i
}
// Los nombres de los nodos del glb, leídos del trozo JSON.
const nodosDelGlb = (ruta: string): string[] => {
  const b = readFileSync(join(raiz, ruta))
  const largo = b.readUInt32LE(12)
  const json = JSON.parse(b.subarray(20, 20 + largo).toString('utf8')) as { nodes?: { name?: string }[] }
  return (json.nodes ?? []).map((n) => n.name ?? '')
}

const lienzo = leer('src/components/simulador/LienzoQuirurgico.tsx')
const consola = leer('src/components/simulador/ConsolaQuirurgica.tsx')
const sonda = leer('src/components/simulador/sondaDelLienzo.ts')

describe('el impactador, en el catálogo y con su modelo', () => {
  it('está en el catálogo base, en el enclavado, y dice que va en el arco y que lo golpea el martillo', () => {
    const i = delCatalogo('impactador-clavo')
    expect(i.categoria).toBe('enclavado')
    expect(i.descripcion).toMatch(/arriba del arco/)
    expect(i.descripcion).toMatch(/el martillo golpea su cabeza/)
    expect(comportamientoDelInstrumento(i).enclava).toBe('impactador')
    // Uno creado a mano en la mesa, por el nombre.
    expect(comportamientoDelInstrumento({ nombre: 'Impactador para clavo tibial' }).enclava).toBe('impactador')
  })

  it('el martillo y el arco dicen lo que hacen ahora', () => {
    expect(delCatalogo('martillo').descripcion).toMatch(/cabeza del impactador del clavo, nunca el clavo ni el arco/)
    expect(delCatalogo('arco-insercion').descripcion).toMatch(/recibe el impactador/)
  })

  it('el modelo tiene la rosca que entra en el arco, el collar, la barra y la cabeza que se golpea', () => {
    expect(leer('scripts/instrumental/impactador_clavo.py')).toContain("'impactador-clavo'")
    expect(leer('scripts/instrumental/doblado_y_clavo.py')).toContain('def impactador(slug, nombre, medidas):')
    expect(existsSync(join(raiz, 'ejemplos/instrumental/impactador-clavo.glb'))).toBe(true)
    expect(nodosDelGlb('ejemplos/instrumental/impactador-clavo.glb')).toEqual(
      expect.arrayContaining(['rosca', 'collar', 'barra', 'anillo_color', 'cabeza_de_impacto']),
    )
  })

  it('las medidas del lienzo son las de los modelos', () => {
    // Si se rehace un modelo con otro largo, el martillo golpearía el aire o se metería en la cabeza.
    const guion = leer('scripts/instrumental/doblado_y_clavo.py')
    const impactador = guion.slice(guion.indexOf('def impactador('), guion.indexOf('# Martillo'))
    expect(impactador).toContain('L = 190.0')
    expect(lienzo).toContain('const LARGO_DEL_IMPACTADOR_MM = 190')
    expect(lienzo).toContain('const IMPACTADOR_EN_EL_ARCO_MM = 96')
    expect(lienzo).toContain('const CARA_DEL_MARTILLO_MM = 52')
  })
})

describe('el lienzo', () => {
  it('el martillo pide el arco y el impactador, y lo que niega se anota y se dice', () => {
    // P-017 E11: con el brazo del PFNA el golpe va a su escudo, sin impactador.
    expect(lienzo).toContain('const golpe = golpearConElMartillo({ arcoMontado: e.arcoMontado, impactadorMontado: e.impactadorMontado, conEscudo: cefalo })')
    expect(lienzo).toContain("if (golpe.aviso) ultimas.current.alGesto?.(golpe.aviso, 'atencion')")
    // El impactador ya no es otro martillo.
    expect(lienzo).not.toContain("que.funcion === 'martillo' || que.funcion === 'impactador'")
    expect(lienzo).toContain("if (que.funcion === 'impactador') {")
    expect(lienzo).toContain('const puesto = ponerElImpactador({ arcoMontado: e.arcoMontado, impactadorMontado: e.impactadorMontado })')
  })

  it('el arco que se retira se lleva el impactador', () => {
    expect(lienzo).toContain('if (!e.arcoMontado) e.impactadorMontado = false')
    expect(lienzo).toContain('Arco de inserción retirado del clavo, con el impactador enroscado en él.')
  })

  it('el arco y el impactador se dibujan en el extremo del clavo, y el martillo sobre la cabeza del impactador', () => {
    expect(lienzo).toContain('const extremo = e ? extremoDelClavo(e, ultimas.current.milimetrosPorUnidad || 1000) : null')
    expect(lienzo).toContain('impactador.raiz.position.copy(extremo.punto).addScaledVector(extremo.fuera, IMPACTADOR_EN_EL_ARCO_MM * unidadesPorMm)')
    expect(lienzo).toContain('(LARGO_DEL_IMPACTADOR_MM + CARA_DEL_MARTILLO_MM + (tocando ? 0 : 25)) * unidadesPorMm')
    // Siguiendo al cursor, cualquier clic en el lienzo era un golpe al clavo.
    expect(lienzo).toContain('if (reposarElMartillo()) return')
    // Cada cambio del enclavado, el retiro del clavo y la restauración lo vuelven a poner.
    expect(lienzo.match(/reposarElArco(\?\.)?\(\)/g)?.length).toBeGreaterThanOrEqual(4)
    expect(lienzo).toContain("useEffect(() => cargarLoQueVaEnElClavo(taller, ultimas, modeloDelArco, 'arcoEnElClavo'), [modeloDelArco, url])")
    expect(lienzo).toContain("useEffect(() => cargarLoQueVaEnElClavo(taller, ultimas, modeloDelImpactador, 'impactadorEnElArco'), [modeloDelImpactador, url])")
  })

  it('el motor y el martillo comparten la regla de lo que sale de lado', () => {
    const desde = lienzo.indexOf('const deLadoEnLaPantalla = (')
    const regla = lienzo.slice(desde, desde + 1500)
    expect(regla).toContain('const hacia = new THREE.Vector3().crossVectors(vista, eje)')
    expect(lienzo).toContain('deLadoEnLaPantalla(contraLaCabeza, fuera, new THREE.Vector3(0, 1, 0))')
  })
})

describe('la consola y la sonda', () => {
  it('la consola pasa los modelos montados y explica cada paso', () => {
    expect(consola).toContain('modeloDelArco={enclavado?.arcoMontado ? urlDelArcoDeLaMesa : null}')
    expect(consola).toContain('modeloDelImpactador={enclavado?.impactadorMontado ? urlDelImpactadorDeLaMesa : null}')
    expect(consola).toMatch(/impactador: 'Impactador: un clic lo enrosca arriba del arco/)
    // Con un cefalomedular previsto (P-017 E11) el texto es el del escudo del brazo; con los demás, el de siempre.
    expect(consola).toMatch(/: 'Martillo: con el impactador puesto queda sobre su cabeza/)
    expect(consola).not.toContain('cada clic es un golpe sobre el clavo')
  })

  it('la sonda mide la cadena', () => {
    expect(sonda).toContain('cadenaDelClavo(): {')
    expect(sonda).toContain('caraALaCabezaMm')
    expect(lienzo).toContain('impactador: taller.current.impactadorEnElArco?.raiz,')
  })
})
