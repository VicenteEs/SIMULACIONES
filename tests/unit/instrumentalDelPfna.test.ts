import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { INSTRUMENTAL_BASE } from '@/lib/instrumental'
import { comportamientoDelInstrumento } from '@/lib/comportamientoDelInstrumento'
import { DISTAL_DEL_PFNA_DESDE_LA_PUNTA_MM, orificiosDelClavo } from '@/lib/bloqueoDelClavo'
import {
  ASIENTO_TOLERADO_DEL_CEFALOMEDULAR_MM,
  clavoPrevisto,
  golpearConElMartillo,
  listaDelEnclavado,
  loQueFaltaParaElClavo,
  nombreDelClavoPrevisto,
  ENCLAVADO_VACIO,
} from '@/lib/enclavado'
import { DENSIDAD_DEL_METAL, DENSIDAD_RADIOTRANSPARENTE, PROYECCIONES_DE_FLUOROSCOPIA, proyeccionesDisponibles } from '@/lib/radiografia'
import { HOJA_VACIA } from '@/lib/hojaCefalica'
import { ponerRadiografiaTemporal, prepararFluoroscopia, soltarFluoroscopia } from '@/components/simulador/radiografiaEnLaEscena'

/**
 * El instrumental del PFNA (P-017 E11): cada pieza del catálogo hace su paso, por su slug y, en una fila creada a mano, por su
 * nombre; el clavo trae su agujero distal; el fémur proximal prefiere el cefalomedular; y la axial sale solo con una cadera.
 */

const PASOS: Record<string, string> = {
  'aguja-guia-3-2': 'guiaCefalica',
  'broca-apertura-17': 'apertura',
  'brazo-punteria-pfna': 'arco',
  'medidor-guia-3-2': 'medidorCefalico',
  'broca-canulada-11': 'abrirCortical',
  'fresa-canulada-11': 'fresaCefalica',
  'insertador-hoja-pfna': 'hoja',
  'hoja-helicoidal-pfna': 'hoja',
  'clavo-pfna-240': 'clavo',
}

describe('el instrumental del PFNA', () => {
  it('está en el catálogo base, y cada pieza hace su paso por su slug y por su nombre', () => {
    for (const [slug, paso] of Object.entries(PASOS)) {
      const fila = INSTRUMENTAL_BASE.find((i) => i.slug === slug)
      expect(fila, slug).toBeTruthy()
      expect(comportamientoDelInstrumento({ slug, nombre: fila!.nombre }).enclava, slug).toBe(paso)
      // Una fila hecha a mano con el mismo nombre, sin slug, hace lo mismo.
      expect(comportamientoDelInstrumento({ nombre: fila!.nombre }).enclava, fila!.nombre).toBe(paso)
    }
  })

  it('la fresa de la hoja no es la del canal, ni la broca de 17 una broca de tornillo', () => {
    expect(comportamientoDelInstrumento({ nombre: 'Fresa flexible canulada' }).enclava).toBe('fresa')
    expect(comportamientoDelInstrumento({ nombre: 'Fresa canulada de 11,0 mm con camisa de fijación' }).enclava).toBe('fresaCefalica')
    expect(comportamientoDelInstrumento({ nombre: 'Broca canulada de 17,0 mm para abrir el fémur' }).perfora).toBeNull()
    expect(comportamientoDelInstrumento({ nombre: 'Broca AO 3,2 mm' }).perfora?.diametroMm).toBe(3.2)
  })

  it('el PFNA trae un agujero distal oblongo a 35 mm de la punta; el PFN de dos tornillos, ninguno', () => {
    expect(orificiosDelClavo('Clavo cefalomedular PFNA 10 × 240 mm')).toEqual([
      { id: 'D1', zona: 'distal', desdeElExtremoMm: DISTAL_DEL_PFNA_DESDE_LA_PUNTA_MM, dinamico: true },
    ])
    expect(orificiosDelClavo('Clavo cefalomedular PFN 10 × 240 mm')).toEqual([])
  })
})

describe('el cefalomedular en el enclavado', () => {
  const bandeja = ['Clavo cefalomedular PFN 10 × 240 mm', 'Clavo femoral 11 × 380 mm', 'Clavo cefalomedular PFNA 10 × 240 mm', 'Clavo tibial 9 × 330 mm']

  it('el extremo proximal del fémur prefiere el cefalomedular, y la diáfisis el femoral', () => {
    expect(nombreDelClavoPrevisto(bandeja, 'Fémur (extremo proximal)')).toBe('Clavo cefalomedular PFNA 10 × 240 mm')
    expect(clavoPrevisto(bandeja, 'Fémur (extremo proximal)')).toEqual({ diametroMm: 10, largoMm: 240 })
    expect(nombreDelClavoPrevisto(bandeja, 'Fémur (diáfisis)')).toBe('Clavo femoral 11 × 380 mm')
  })

  it('antes del clavo pide la entrada y la apertura, y no la guía ni el fresado', () => {
    expect(loQueFaltaParaElClavo({ ...ENCLAVADO_VACIO, cefalomedular: true })).toEqual(['el punto de entrada', 'abrir el fémur con la broca canulada de 17'])
    expect(
      loQueFaltaParaElClavo({ ...ENCLAVADO_VACIO, cefalomedular: true, aperturaHecha: true, entrada: { buena: true, aviso: null } as never }),
    ).toEqual([])
    const lista = listaDelEnclavado({ ...ENCLAVADO_VACIO, cefalomedular: true }).map((p) => p.paso)
    expect(lista).toContain('Apertura')
    expect(lista).toContain('Hoja')
    expect(lista).not.toContain('Fresado')
  })

  it('el clavo se da por puesto cuando la hoja va a su altura, aunque asome unos milímetros por el trocánter', () => {
    const conClavo = (hundidoMm: number, alturaBien: boolean) =>
      listaDelEnclavado({
        ...ENCLAVADO_VACIO,
        cefalomedular: true,
        clavo: { diametroMm: 10, largoMm: 240, asiento: { asiento: hundidoMm < 0 ? 'saliente' : 'ideal', hundidoMm, aviso: null }, orificios: [] } as never,
        hoja: { ...HOJA_VACIA, linea: { altura: { bien: alturaBien, aviso: null } } } as never,
      }).find((p) => p.paso === 'Clavo')!
    // Lo que se vio en el caso 2834: con un cuello de 123° y el clavo de 130°, la hoja llega a su sitio con el clavo 5 mm fuera.
    expect(conClavo(-5, true).hecho).toBe(true)
    expect(conClavo(-5, true).texto).toMatch(/asoma 5 mm/)
    expect(conClavo(0, false).hecho).toBe(false)
    expect(conClavo(-(ASIENTO_TOLERADO_DEL_CEFALOMEDULAR_MM + 1), true).hecho).toBe(false)
  })

  it('el martillo golpea el escudo del brazo del PFNA sin impactador, y no el clavo suelto', () => {
    expect(golpearConElMartillo({ arcoMontado: true, impactadorMontado: false, conEscudo: true }).golpea).toBe(true)
    expect(golpearConElMartillo({ arcoMontado: false, impactadorMontado: false, conEscudo: true }).golpea).toBe(false)
    expect(golpearConElMartillo({ arcoMontado: true, impactadorMontado: false }).golpea).toBe(false)
  })
})

describe('la toma axial de la cadera', () => {
  it('se ofrece solo con una cadera medida, y las tres de siempre no cambian', () => {
    expect(proyeccionesDisponibles(false)).toBe(PROYECCIONES_DE_FLUOROSCOPIA)
    expect(proyeccionesDisponibles(true).map((p) => p.valor)).toEqual(['ap', 'lateral', 'oblicua', 'axial'])
  })

  it('el arco se centra en la cabeza: es lo que se mira en la AP y en la axial del PFNA', () => {
    const lienzo = readFileSync(join(process.cwd(), 'src/components/simulador/LienzoQuirurgico.tsx'), 'utf8')
    const consola = readFileSync(join(process.cwd(), 'src/components/simulador/ConsolaQuirurgica.tsx'), 'utf8')
    expect(lienzo).toMatch(/enclavado\?\.cefalica\.estado && enclavado\.cadera\?\.medida\) return enclavado\.cadera\.medida\.cabeza\.centro\.clone\(\)/)
    expect(consola).toMatch(/enclavado\?\.hoja \? 'la cabeza' : null/)
  })
})

/**
 * El brazo de puntería del PFNA es de PEEK con fibra de carbono (AO Foundation): en la fluoroscopia apenas se adivina. Como metal,
 * su bloque tapaba la cabeza en la axial —lo que se vio en el navegador, caso 2834—. La marca viaja en el GLB.
 */
describe('el brazo de carbono en la fluoroscopia', () => {
  it('el GLB marca radiotransparentes el mango, el brazo y sus bloques, y no el perno ni las camisas', () => {
    const glb = readFileSync(join(process.cwd(), 'ejemplos/instrumental/brazo-punteria-pfna.glb'))
    const largo = glb.readUInt32LE(12)
    const gltf = JSON.parse(glb.subarray(20, 20 + largo).toString('utf8')) as { nodes: { name: string; extras?: { radiotransparente?: boolean } }[] }
    const marcados = gltf.nodes.filter((n) => n.extras?.radiotransparente).map((n) => n.name).sort()
    expect(marcados).toEqual(['bloque_de_la_hoja', 'bloque_distal', 'brazo', 'mango'])
  })

  it('en la toma, lo radiotransparente queda tenue y el acero sigue siendo metal; al terminar, vuelve como estaba', () => {
    const escena = new THREE.Scene()
    const raiz = new THREE.Group()
    escena.add(raiz)
    const brazo = new THREE.Group()
    brazo.userData.radiotransparente = true
    const carbono = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial())
    const camisa = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial())
    brazo.add(carbono)
    escena.add(brazo, camisa)
    const original = carbono.material
    const f = prepararFluoroscopia()
    const restaurar = ponerRadiografiaTemporal({ escena, raiz, rolesAplicados: new Map() }, f)
    expect((carbono.material as unknown as THREE.ShaderMaterial).uniforms.uDensidad.value).toBeCloseTo(DENSIDAD_RADIOTRANSPARENTE)
    expect((camisa.material as unknown as THREE.ShaderMaterial).uniforms.uDensidad.value).toBeCloseTo(DENSIDAD_DEL_METAL)
    restaurar()
    expect(carbono.material).toBe(original)
    soltarFluoroscopia(f)
  })
})
