import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

import { prepararHerramienta } from '@/instrumental/herramienta3d'
import { metaDeRaiz } from '@/instrumental/modelo'
import { colocarPlaca, crearImplantes, medirBajoElAgujero } from '@/components/simulador/implantesEnLaEscena'
import { medirElGancho } from '@/components/simulador/ganchoEnLaEscena'
import {
  PROFUNDIDADES_DEL_GANCHO_MM,
  TOLERANCIA_DE_LA_REDUCCION_MM,
  juicioDelGancho,
  profundidadSugerida,
} from '@/lib/placaEnGancho'

/**
 * La placa en gancho de clavícula (P-017 E17): la regla que juzga la profundidad del gancho contra el acromion, y la
 * placa de verdad, con su modelo, sobre una clavícula y un acromion de cartón.
 */

describe('la regla del gancho', () => {
  const bajoElAcromion = (profundidadMm: number, holguraMm: number, grosorDelAcromionMm = 9) =>
    juicioDelGancho({ profundidadMm, bajo: 'acromion', holguraMm, grosorDelAcromionMm, sobreLaClavicula: true })

  it('la caja trae los ganchos de 12, 15 y 18, y se dan por reducidos ±2 mm', () => {
    expect([...PROFUNDIDADES_DEL_GANCHO_MM]).toEqual([12, 15, 18])
    expect(TOLERANCIA_DE_LA_REDUCCION_MM).toBe(2)
  })

  it('la que se sugiere es la más cercana, y entre dos iguales la más honda', () => {
    expect(profundidadSugerida(10)).toBe(12)
    expect(profundidadSugerida(14)).toBe(15)
    expect(profundidadSugerida(13.5)).toBe(15)
    expect(profundidadSugerida(16.5)).toBe(18)
    expect(profundidadSugerida(25)).toBe(18)
  })

  it('con la punta en la cara de abajo del acromion, reduce', () => {
    const j = bajoElAcromion(15, 0.8)
    expect(j.estado).toBe('reduce')
    expect(j.juicio).toBe('bien')
    expect(j.sugeridaMm).toBe(15)
    expect(j.texto).toMatch(/Gancho de 15 mm bajo el acromion/)
    expect(j.texto).toMatch(/le queda 0,8 mm/)
    expect(bajoElAcromion(18, -0.8, 7.3).texto).toMatch(/se mete 0,8 mm en él/)
    expect(bajoElAcromion(15, 0.3).texto).not.toMatch(/le queda|se mete/)
    // Al borde del margen todavía reduce; un poco más, ya no.
    expect(bajoElAcromion(15, 2).estado).toBe('reduce')
    expect(bajoElAcromion(15, -2).estado).toBe('reduce')
    expect(bajoElAcromion(15, 2.1).estado).toBe('hondo')
    expect(bajoElAcromion(15, -2.1).estado).toBe('corto')
  })

  it('hondo de más: la clavícula queda alta lo que medía el hueco, y se sugiere uno menos hondo', () => {
    const j = bajoElAcromion(18, 4.5)
    expect(j.estado).toBe('hondo')
    expect(j.juicio).toBe('atencion')
    expect(j.residualMm).toBe(4.5)
    expect(j.idealMm).toBeCloseTo(13.5, 6)
    expect(j.sugeridaMm).toBe(15)
    expect(j.texto).toMatch(/queda 4,5 mm alta: reducción insuficiente/)
    expect(j.texto).toMatch(/Pruebe el de 15 mm/)
  })

  it('corto: hay que bajar la clavícula por debajo del acromion, y se sugiere uno más hondo', () => {
    const j = bajoElAcromion(12, -3)
    expect(j.estado).toBe('corto')
    expect(j.sugeridaMm).toBe(15)
    expect(j.texto).toMatch(/se mete 3 mm en el acromion/)
    expect(j.texto).toMatch(/sobrerreducción/)
    expect(j.texto).toMatch(/Pruebe el de 15 mm/)
  })

  it('en los extremos de la caja no hay otro que probar, y se dice', () => {
    expect(bajoElAcromion(12, 5).texto).toMatch(/Es el menos hondo de la caja/)
    expect(bajoElAcromion(18, -5).texto).toMatch(/Es el más hondo de la caja/)
  })

  it('la profundidad sola no dice que roce el manguito: el que reduce bajo un acromion delgado sigue estando bien', () => {
    // En el hombro del atlas, el de 18 reduce bajo un acromion de 7,4: la primera versión lo daba por pinzamiento, y
    // también al corto al que en la misma frase le pedía uno más hondo.
    const j = bajoElAcromion(18, 0.2, 7.4)
    expect(j.estado).toBe('reduce')
    expect(j.juicio).toBe('bien')
    expect(j.texto).not.toMatch(/manguito/)
    const corto = bajoElAcromion(15, -2.8, 7.4)
    expect(corto.texto).toMatch(/Pruebe el de 18 mm/)
    expect(corto.texto).not.toMatch(/manguito/)
  })

  it('fuera del acromion, bajo la clavícula o con el cuerpo fuera de ella, no se juzga la profundidad', () => {
    const base = { profundidadMm: 15, sobreLaClavicula: true }
    expect(juicioDelGancho({ ...base, bajo: 'nada' }).estado).toBe('fuera')
    expect(juicioDelGancho({ ...base, bajo: 'nada' }).texto).toMatch(/no queda bajo el acromion/)
    expect(juicioDelGancho({ ...base, bajo: 'clavicula' }).texto).toMatch(/bajo la propia clavícula/)
    const fuera = juicioDelGancho({ ...base, bajo: 'acromion', holguraMm: 0, sobreLaClavicula: false })
    expect(fuera.estado).toBe('fueraDeLaClavicula')
    expect(fuera.residualMm).toBeUndefined()
  })
})

describe('la meta del gancho', () => {
  const th = (gancho: unknown) => ({ th: JSON.stringify({ instrumento: 'placa', agujeros: [[0, 1]], gancho }) })

  it('se lee entera o no se lee', () => {
    const g = { profundidad: 15, desde: 18, apoyo: [[0, 30, -15]] }
    expect(metaDeRaiz(th(g))?.gancho).toEqual(g)
    expect(metaDeRaiz(th({ ...g, profundidad: 0 }))?.gancho).toBeUndefined()
    expect(metaDeRaiz(th({ ...g, apoyo: [] }))?.gancho).toBeUndefined()
    expect(metaDeRaiz(th({ ...g, apoyo: [[0, 30]] }))?.gancho).toBeUndefined()
    expect(metaDeRaiz(th(undefined))?.gancho).toBeUndefined()
  })
})

// --- la placa de verdad -------------------------------------------------------------------------------------------

const CARPETA = join(process.cwd(), 'ejemplos', 'instrumental')

async function abrir(slug: string): Promise<THREE.Object3D | null> {
  try {
    const bytes = readFileSync(join(CARPETA, `${slug}.glb`))
    const gltf = await new GLTFLoader().parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
      '',
    )
    return gltf.scene
  } catch {
    return null
  }
}

/**
 * Una clavícula de cartón con la cara de arriba en z = 6 que termina en y = `finDeLaClavicula`, y un acromion de
 * `grosor` mm a su lado, con la cara de abajo `distancia` mm por debajo de la de arriba de la clavícula. La placa se
 * apoya en la clavícula con el largo por +Y, que es hacia donde va el gancho.
 */
async function enElHombro(
  slug: string,
  o: { distancia?: number; grosor?: number; sinAcromion?: boolean; finDeLaClavicula?: number; acromionDesde?: number } = {},
) {
  const modelo = await abrir(slug)
  if (!modelo) return null
  const h = prepararHerramienta(modelo)
  h.raiz.scale.setScalar(1000)
  const fin = o.finDeLaClavicula ?? 10
  const largo = fin + 70
  const clavicula = new THREE.Mesh(new THREE.BoxGeometry(16, largo, 12, 8, Math.round(largo / 2), 6), new THREE.MeshStandardMaterial())
  clavicula.name = 'Clavicula_derecha'
  clavicula.position.set(0, fin - largo / 2, 0)
  const huesos: THREE.Mesh[] = [clavicula]
  if (!o.sinAcromion) {
    const grosor = o.grosor ?? 9
    const desde = o.acromionDesde ?? 12
    const acromion = new THREE.Mesh(new THREE.BoxGeometry(40, 40, grosor, 8, 8, 4), new THREE.MeshStandardMaterial())
    acromion.name = 'Escapula_derecha'
    acromion.position.set(0, desde + 20, 6 - (o.distancia ?? 15) + grosor / 2)
    huesos.push(acromion)
  }
  const escena = new THREE.Scene()
  for (const m of huesos) escena.add(m)
  escena.updateMatrixWorld(true)
  const placa = colocarPlaca({
    escena,
    plantilla: h.raiz,
    nombre: h.meta!.nombre,
    agujerosMm: h.meta!.agujeros,
    punto: new THREE.Vector3(0, -12, 6),
    normal: new THREE.Vector3(0, 0, 1),
    ejeDelHueso: new THREE.Vector3(0, 1, 0),
    milimetrosPorUnidad: 1,
    huesos,
    implantes: crearImplantes(),
    meta: h.meta,
  })!
  return { meta: h.meta!, placa, huesos, clavicula }
}

describe('la placa en gancho sobre un hombro de cartón', () => {
  it('el modelo dice su gancho: 15 mm, y la cara de arriba de la punta a 15 mm bajo el cuerpo', async () => {
    const r = await enElHombro('placa-gancho-clavicular')
    if (!r) return
    expect(r.meta.gancho?.profundidad).toBe(15)
    expect(r.meta.agujeros).toHaveLength(4)
    // La cara de arriba de la punta, mirada desde arriba en cada punto de apoyo: 15 mm por debajo de la clavícula.
    const g = medirElGancho(r.placa, r.huesos)!
    for (const p of g.puntos) {
      const golpe = new THREE.Raycaster(p.punto.clone().setZ(60), new THREE.Vector3(0, 0, -1)).intersectObject(r.placa.grupo, true)[0]
      expect(golpe.point.z, `en y = ${p.punto.y.toFixed(1)}`).toBeCloseTo(6 - 15, 0)
    }
  })

  it('el cuerpo apoya en la clavícula aunque el acromion quede sobre el gancho', async () => {
    // Antes de E17 el gancho contaba en el asiento: con el acromion encima, la placa subía hasta dejarlo sobre él.
    const r = await enElHombro('placa-gancho-clavicular', { distancia: 15 })
    if (!r) return
    for (const k of [0, 1, 2, 3]) expect(medirBajoElAgujero(r.placa, k, [r.clavicula])!.distanciaAlHuesoMm, `agujero ${k}`).toBeLessThan(0.3)
    expect(r.placa.asiento!.trozos.map((t) => t.nodo)).toEqual(['Clavicula_derecha'])
  })

  it('con el acromion a la profundidad del gancho, reduce', async () => {
    const r = await enElHombro('placa-gancho-clavicular', { distancia: 15 })
    if (!r) return
    const g = medirElGancho(r.placa, r.huesos)!
    expect(g.medida.bajo).toBe('acromion')
    expect(g.medida.sobreLaClavicula).toBe(true)
    expect(Math.abs(g.medida.holguraMm!)).toBeLessThan(0.5)
    expect(g.medida.grosorDelAcromionMm).toBeCloseTo(9, 0)
    expect(g.juicio.estado).toBe('reduce')
  })

  it('con el de 18 en el mismo hombro queda hondo de más, y con el de 12, corto', async () => {
    const hondo = await enElHombro('placa-gancho-clavicular-18', { distancia: 15 })
    const corto = await enElHombro('placa-gancho-clavicular-12', { distancia: 15 })
    if (!hondo || !corto) return
    const h = medirElGancho(hondo.placa, hondo.huesos)!
    expect(h.medida.holguraMm).toBeCloseTo(3, 0)
    expect(h.juicio.estado).toBe('hondo')
    expect(h.juicio.sugeridaMm).toBe(15)
    const c = medirElGancho(corto.placa, corto.huesos)!
    expect(c.medida.holguraMm).toBeCloseTo(-3, 0)
    expect(c.juicio.estado).toBe('corto')
    expect(c.juicio.sugeridaMm).toBe(15)
  })

  it('un acromion delgado y alto pide el de 12, y mide su grosor sobre la punta', async () => {
    const r = await enElHombro('placa-gancho-clavicular', { distancia: 10, grosor: 7 })
    if (!r) return
    const g = medirElGancho(r.placa, r.huesos)!
    expect(g.juicio.estado).toBe('hondo')
    expect(g.juicio.sugeridaMm).toBe(12)
    expect(g.medida.grosorDelAcromionMm).toBeCloseTo(7, 0)
  })

  it('sin acromion sobre la punta, o con la punta bajo la clavícula, no se juzga la profundidad', async () => {
    const sin = await enElHombro('placa-gancho-clavicular', { sinAcromion: true })
    if (!sin) return
    expect(medirElGancho(sin.placa, sin.huesos)!.juicio.estado).toBe('fuera')
    // La clavícula sigue hasta pasada la punta: el gancho queda bajo ella, como con la placa demasiado medial.
    const medial = await enElHombro('placa-gancho-clavicular', { finDeLaClavicula: 60, acromionDesde: 62 })
    if (!medial) return
    expect(medirElGancho(medial.placa, medial.huesos)!.juicio.estado).toBe('bajoLaClavicula')
  })

  it('una placa sin gancho no se mide', async () => {
    const r = await enElHombro('placa-lcp-recta-3-5')
    if (!r) return
    expect(medirElGancho(r.placa, r.huesos)).toBeNull()
  })
})
