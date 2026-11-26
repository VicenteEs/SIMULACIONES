import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { INSTRUMENTAL_BASE } from '@/lib/instrumental'
import {
  esBrocaCalibrada,
  juicioDelPerno,
  lecturaDeLaBrocaCalibrada,
  punteriaDeLaBroca,
  textoDeLoQueFaltaEnElOrificio,
  type EstadoDelOrificio,
} from '@/lib/pernoDelClavo'
import { restaurarLoColocado, serializarLoColocado } from '@/components/simulador/sesionDeLoColocado'
import {
  cambiarLaGuia,
  colocarElClavo,
  colocarLaGuia,
  crearEnclavado,
  estadoDelEnclavado,
  medirElCanal,
  ponerElCanal,
  ponerLaEntrada,
  quitarElClavo,
} from '@/components/simulador/enclavadoEnLaEscena'
import type { Taller } from '@/components/simulador/LienzoQuirurgico'
import { ponerRadiografiaTemporal, prepararFluoroscopia, soltarFluoroscopia } from '@/components/simulador/radiografiaEnLaEscena'
import { DENSIDAD_DEL_METAL } from '@/lib/radiografia'

/**
 * El perno de bloqueo del clavo con su ciclo (P-017 E10): brocar con la de 4,2 las dos corticales por el orificio, medir —con el
 * medidor o con la escala de la broca calibrada contra la camisa— y poner el perno. Hasta E10 el perno entraba con un clic, sin brocar
 * ni medir, y la puntería se juzgaba al ponerlo; ahora la decide la broca, que es la que acierta o choca con el clavo.
 */

const raiz = process.cwd()
const leer = (ruta: string) => readFileSync(join(raiz, ruta), 'utf8').replace(/\r\n/g, '\n')
const lienzo = leer('src/components/simulador/LienzoQuirurgico.tsx')
const consola = leer('src/components/simulador/ConsolaQuirurgica.tsx')
const sonda = leer('src/components/simulador/sondaDelLienzo.ts')

const brocado = (o: Partial<EstadoDelOrificio> = {}): EstadoDelOrificio => ({
  perforado: { diametroMm: 4.2, profundidadMm: 32, bicortical: true },
  medido: null,
  punteria: 'acierta',
  corrimientoMm: 0,
  ...o,
})

describe('la broca en el orificio del clavo', () => {
  it('con el arco acierta siempre, aunque el clic se aparte', () => {
    const r = punteriaDeLaBroca({ desviacionMm: 9, guiadoPorElArco: true, orificio: 'P1' })
    expect(r).toEqual({ punteria: 'acierta', pasa: true, aviso: null })
  })

  it('a pulso: dentro de 2 mm acierta, entre 2 y 4 roza y pasa con aviso, más allá choca con el clavo y no pasa', () => {
    expect(punteriaDeLaBroca({ desviacionMm: 1.5, guiadoPorElArco: false, orificio: 'D1' }).punteria).toBe('acierta')
    const roza = punteriaDeLaBroca({ desviacionMm: -3, guiadoPorElArco: false, orificio: 'D1' })
    expect(roza.punteria).toBe('roza')
    expect(roza.pasa).toBe(true)
    expect(roza.aviso).toMatch(/roza el borde del orificio \(3 mm fuera del centro\)/)
    const choca = punteriaDeLaBroca({ desviacionMm: 6.27, guiadoPorElArco: false, orificio: 'D2' })
    expect(choca.punteria).toBe('falla')
    expect(choca.pasa).toBe(false)
    expect(choca.aviso).toMatch(/chocó con el clavo, 6,3 mm fuera del orificio D2: no lo atraviesa/)
    expect(choca.aviso).toMatch(/círculo perfecto/)
  })
})

describe('la broca calibrada', () => {
  it('se reconoce por el nombre: la de 4,2 del catálogo lo es, la de 4,3 no', () => {
    const nombre = (slug: string) => INSTRUMENTAL_BASE.find((i) => i.slug === slug)?.nombre
    expect(esBrocaCalibrada(nombre('broca-4-2'))).toBe(true)
    expect(esBrocaCalibrada(nombre('broca-4-3'))).toBe(false)
    expect(esBrocaCalibrada(null)).toBe(false)
  })

  it('contra una camisa y bicortical, el largo se lee en ella, en la serie de los pernos', () => {
    const l = lecturaDeLaBrocaCalibrada({ calibrada: true, conCamisa: true, bicortical: true, profundidadMm: 31.2 })
    // Con la misma regla que el medidor: lo que asoma por la cortical lejana para que la rosca agarre, y el siguiente de la serie.
    expect(l).toEqual({ espesorMm: 31.2, sugeridoMm: 34, aviso: null })
  })

  it('sin camisa, sin la cortical lejana o sin escala no se lee: hace falta el medidor', () => {
    expect(lecturaDeLaBrocaCalibrada({ calibrada: true, conCamisa: false, bicortical: true, profundidadMm: 30 })).toBeNull()
    expect(lecturaDeLaBrocaCalibrada({ calibrada: true, conCamisa: true, bicortical: false, profundidadMm: 12 })).toBeNull()
    expect(lecturaDeLaBrocaCalibrada({ calibrada: false, conCamisa: true, bicortical: true, profundidadMm: 30 })).toBeNull()
  })

  it('lo que se sale de la serie de los pernos lo avisa', () => {
    const l = lecturaDeLaBrocaCalibrada({ calibrada: true, conCamisa: true, bicortical: true, profundidadMm: 104 })
    expect(l?.sugeridoMm).toBe(100)
    expect(l?.aviso).toBeTruthy()
  })
})

describe('el juicio del perno', () => {
  it('sin brocar no entra, y dice que se broca con la de 4,2 las dos corticales', () => {
    const j = juicioDelPerno({ estado: undefined, orificio: 'D1', diametroMm: 5 })
    expect(j.puede).toBe(false)
    expect(j.texto).toMatch(/D1 todavía no está brocado: se broca con la de 4,2 las dos corticales/)
  })

  it('donde la broca chocó con el clavo no hay túnel', () => {
    const j = juicioDelPerno({ estado: brocado({ punteria: 'falla', perforado: { diametroMm: 4.2, profundidadMm: 9, bicortical: false } }), orificio: 'D2', diametroMm: 5 })
    expect(j.puede).toBe(false)
    expect(j.texto).toMatch(/chocó con el clavo y no hay túnel/)
  })

  it('brocado solo en la cortical cercana no entra', () => {
    const j = juicioDelPerno({ estado: brocado({ perforado: { diametroMm: 4.2, profundidadMm: 10, bicortical: false } }), orificio: 'D1', diametroMm: 5 })
    expect(j.puede).toBe(false)
    expect(j.texto).toMatch(/solo en la cortical cercana/)
  })

  it('brocado pero sin medir no entra', () => {
    const j = juicioDelPerno({ estado: brocado(), orificio: 'P2', diametroMm: 5 })
    expect(j.puede).toBe(false)
    expect(j.texto).toBe(textoDeLoQueFaltaEnElOrificio('medir', 'P2', 'atornillar'))
  })

  it('brocado y medido entra; con la broca de otro calibre, lo dice sin impedirlo', () => {
    const medido = { espesorMm: 31, sugeridoMm: 32 }
    expect(juicioDelPerno({ estado: brocado({ medido }), orificio: 'D1', diametroMm: 5 })).toEqual({ puede: true, texto: null, calibre: null })
    const conOtra = juicioDelPerno({ estado: brocado({ medido, perforado: { diametroMm: 3.2, profundidadMm: 31, bicortical: true } }), orificio: 'D1', diametroMm: 5 })
    expect(conOtra.puede).toBe(true)
    expect(conOtra.calibre).toMatch(/perno de bloqueo de 5 mm lleva 4,2 mm: el agujero quedó estrecho/)
  })
})

/** Un hueso partido en dos, con el clavo de 9 × 330 en el canal (como en `sesionDeLoColocado.test.ts`). */
function escenaConElClavo(): Taller {
  const escena = new THREE.Scene()
  const raizDeLaEscena = new THREE.Group()
  const material = new THREE.MeshBasicMaterial()
  const proximal = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.03), material)
  proximal.name = 'Tibia_fragmento_proximal'
  proximal.position.set(0, 0.1, 0)
  const distal = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.03), material)
  distal.name = 'Tibia_fragmento_distal'
  distal.position.set(0, -0.12, 0)
  raizDeLaEscena.add(proximal, distal)
  escena.add(raizDeLaEscena)
  escena.updateMatrixWorld(true)
  return {
    escena,
    raiz: raizDeLaEscena,
    fragmento: distal,
    origenDelFragmento: { posicion: distal.position.clone(), rotacion: distal.rotation.clone() },
    puntosDelTrazo: [],
    materialesOriginales: new Map(),
    rolesAplicados: new Map(),
    normalesDelTrazo: [],
    heridas: new Map(),
    agujeros: [],
  } as unknown as Taller
}

const contexto = (t: Taller) => ({ t, milimetrosPorUnidad: 1000, ejeLargo: 'y' as const, huesos: () => [], vivo: () => true })

function conElClavo(t: Taller) {
  const e = (t.enclavado = crearEnclavado())
  const proximal = t.escena!.getObjectByName('Tibia_fragmento_proximal')!
  const distal = t.escena!.getObjectByName('Tibia_fragmento_distal')!
  const punto = new THREE.Vector3(0, 0.19, 0.015)
  const canal = medirElCanal({ entrada: punto, cajaProximal: new THREE.Box3().setFromObject(proximal), cajaDistal: new THREE.Box3().setFromObject(distal), eje: 'y', milimetrosPorUnidad: 1000 })
  ponerLaEntrada(t.escena!, e, punto, new THREE.Vector3(0, 0, 1), canal, 1000, { proximal, distal })
  colocarLaGuia(t.escena!, e, 300, 1000)
  e.cabezasMm = [8.5, 9, 9.5]
  ponerElCanal(t.escena!, e, 9.5, 300, 1000)
  cambiarLaGuia(e)
  colocarElClavo(t.escena!, e, { diametroMm: 9, largoMm: 330, nombre: 'Clavo tibial 9 × 330 mm' }, 324, 1000)
  return e
}

describe('lo hecho en los orificios, en el estado y en la sesión', () => {
  it('la consola ve cada orificio con lo hecho: brocado, medido, la broca que chocó o la cortical cercana', () => {
    const t = escenaConElClavo()
    const e = conElClavo(t)
    e.orificios.set('P1', brocado({ guiadoPorElArco: true }))
    e.orificios.set('P2', brocado({ medido: { espesorMm: 30, sugeridoMm: 30 }, leidoEnLaBroca: true }))
    e.orificios.set('D1', brocado({ punteria: 'falla', corrimientoMm: 6, perforado: { diametroMm: 4.2, profundidadMm: 9, bicortical: false } }))
    e.orificios.set('D2', brocado({ perforado: { diametroMm: 4.2, profundidadMm: 9, bicortical: false } }))
    const tuneles = Object.fromEntries((estadoDelEnclavado(e, null, null).clavo?.orificios ?? []).map((o) => [o.id, o.tunel]))
    expect(tuneles).toMatchObject({ P1: 'brocado', P2: 'medido', D1: 'choco', D2: 'cercana' })
    expect(tuneles.P3).toBeNull()
  })

  it('vuelve al recargar la página, y sin clavo no vuelve', async () => {
    const a = escenaConElClavo()
    const e = conElClavo(a)
    e.orificios.set('D1', brocado({ corrimientoMm: 1.2, medido: { espesorMm: 31, sugeridoMm: 32 } }))
    const texto = serializarLoColocado(a)
    const b = escenaConElClavo()
    await restaurarLoColocado(texto, contexto(b))
    expect(b.enclavado?.orificios.get('D1')).toEqual(e.orificios.get('D1'))
    // Lo restaurado es una copia: tocarlo no toca lo del texto de otra escena.
    expect(b.enclavado?.orificios.get('D1')).not.toBe(e.orificios.get('D1'))

    const roto = JSON.parse(texto)
    roto.enclavado.clavo = null
    const c = escenaConElClavo()
    await restaurarLoColocado(JSON.stringify(roto), contexto(c))
    expect(c.enclavado?.orificios.size ?? 0).toBe(0)
  })

  it('se olvida al retirar el clavo', () => {
    const t = escenaConElClavo()
    const e = conElClavo(t)
    e.orificios.set('D1', brocado())
    quitarElClavo(e)
    expect(e.orificios.size).toBe(0)
  })
})

/**
 * El orificio en la fluoroscopia (P-017 E10): hueco, resta metal y sale claro —el círculo perfecto del bloqueo a pulso—; con su perno
 * dentro, no resta, y el perno se ve cruzando el clavo. Antes la marca del orificio era metal y salía más densa que el clavo.
 */
describe('el orificio en la fluoroscopia', () => {
  function conLasMarcas() {
    const t = escenaConElClavo()
    const e = conElClavo(t)
    const marcas: THREE.Mesh[] = []
    t.escena!.traverse((o) => {
      if (o.name === 'orificio-del-clavo') marcas.push(o as THREE.Mesh)
    })
    return { t, e, marcas }
  }

  it('cada orificio tiene su marca, y la marca sabe si su orificio lleva perno', () => {
    const { e, marcas } = conLasMarcas()
    expect(marcas).toHaveLength(6)
    const conPerno = (i: number) => (marcas[i].userData.conPerno as () => boolean)()
    expect(conPerno(3)).toBe(false)
    e.bloqueos.push({ orificio: 'D1', zona: 'distal', tornilloId: 1, punteria: 'acierta', bloquea: true })
    expect(conPerno(3)).toBe(true)
    expect(conPerno(4)).toBe(false)
  })

  it('el hueco resta, después de todo lo demás, y vuelve como estaba', () => {
    const { t, marcas } = conLasMarcas()
    const original = marcas[3].material
    const f = prepararFluoroscopia()
    const restaurar = ponerRadiografiaTemporal({ escena: t.escena!, raiz: t.raiz, rolesAplicados: new Map() }, f)
    const m = marcas[3].material as THREE.ShaderMaterial
    expect(m.blendEquation).toBe(THREE.ReverseSubtractEquation)
    expect(m.uniforms.uDensidad.value).toBeGreaterThan(DENSIDAD_DEL_METAL)
    expect(marcas[3].renderOrder).toBe(1000)
    // El clavo sigue sumando: es metal, como siempre.
    const clavo = t.escena!.getObjectByName('clavo-endomedular') as THREE.Mesh
    expect((clavo.material as THREE.ShaderMaterial).blendEquation).toBe(THREE.AddEquation)
    restaurar()
    expect(marcas[3].material).toBe(original)
    expect(marcas[3].renderOrder).toBe(0)
    soltarFluoroscopia(f)
  })

  it('con su perno, el orificio no resta: se esconde mientras dura la toma', () => {
    const { t, e, marcas } = conLasMarcas()
    e.bloqueos.push({ orificio: 'D2', zona: 'distal', tornilloId: 1, punteria: 'acierta', bloquea: true })
    const f = prepararFluoroscopia()
    const restaurar = ponerRadiografiaTemporal({ escena: t.escena!, raiz: t.raiz, rolesAplicados: new Map() }, f)
    expect(marcas[4].visible).toBe(false)
    expect(marcas[3].visible).toBe(true)
    restaurar()
    expect(marcas[4].visible).toBe(true)
    soltarFluoroscopia(f)
  })
})

describe('el cableado', () => {
  it('la broca a la altura de un orificio va por su línea, guiada por el arco en los proximales (y en el distal del PFNA), y la que no acierta se queda en el clavo', () => {
    expect(lienzo).toMatch(/const enElClavo = orificioDelClavoBajoElRayo\(golpe\)/)
    // P-017 E11: el brazo del PFNA corto guía también su agujero distal.
    expect(lienzo).toMatch(/const guiado = \(enElClavo\.o\.zona === 'proximal' \|\| llevaHoja\(enclavado\.clavo\.nombre\)\) && enclavado\.arcoMontado/)
    expect(lienzo).toMatch(/punteriaDeLaBroca\(\{ desviacionMm: enElClavo\.desviacionMm, guiadoPorElArco: guiado/)
    expect(lienzo).toMatch(/t\.orificio && !t\.orificio\.pasa\s*\?\s*Math\.min\(t\.orificio\.alClavoMm \* unidadesPorMm/)
  })

  it('lo brocado se anota en el orificio, con la lectura de la broca calibrada contra la camisa', () => {
    expect(lienzo).toMatch(/esBrocaCalibrada\(ultimas\.current\.instrumento\?\.nombre\)/)
    expect(lienzo).toMatch(/lecturaDeLaBrocaCalibrada\(\{ calibrada: !!config\.calibrada, conCamisa: o\.guiado \|\| !!p\.porLaCamisa/)
    expect(lienzo).toMatch(/enclavadoDelOrificio\.orificios\.set\(o\.id, estado\)/)
  })

  it('el perno pide lo brocado y lo medido, y entra por donde pasó la broca', () => {
    const desde = lienzo.indexOf('const ponerElTornilloDeBloqueo')
    const cuerpo = lienzo.slice(desde, desde + 4000)
    expect(cuerpo).toMatch(/juicioDelPerno\(\{ estado: tunel/)
    expect(cuerpo).toMatch(/if \(!perno\.puede \|\| !tunel\)/)
    expect(cuerpo).toMatch(/const corrimientoMm = tunel\.corrimientoMm \?\? 0/)
    expect(cuerpo).not.toMatch(/alLargoDelClic/)
  })

  it('el medidor mide por la línea del orificio, con la serie de los pernos, antes que la trayectoria libre', () => {
    expect(lienzo).toMatch(/largoSugerido\(medida\.espesorMm, medida\.distanciaAlHuesoMm, serie\)[\s\S]{0,200}orificio: o\.id|SERIES_DE_LARGOS\.pernoDeClavo/)
    expect(lienzo).toMatch(/if \(inst\.mide && !imp\.placa && !t\.trayectoriaDelTornillo && medirElOrificioDelClavo\(\)\) return/)
  })

  it('la broca que topa con el clavo lo dice mientras se empuja, y la camisa del arco protege las partes blandas', () => {
    expect(lienzo).toMatch(/const enElClavo = !!perforando\?\.orificio && !perforando\.orificio\.pasa && profundidad >= perforando\.maxima/)
    expect(lienzo).toMatch(/topa con metal: es el clavo, y la broca no avanza/)
    expect(lienzo).toMatch(/const proteccion: Proteccion = t\.porLaCamisa \|\| t\.orificio\?\.guiado \? 'camisa'/)
  })

  it('el medidor sin túnel dice lo suyo, y lo brocado o medido se avisa a la lista de la consola', () => {
    const medir = lienzo.slice(lienzo.indexOf('const medirElOrificioDelClavo'), lienzo.indexOf('const medirElOrificioDelClavo') + 3500)
    expect(medir).toMatch(/no hay túnel hasta la cortical lejana, donde engancha el medidor/)
    expect(medir).toMatch(/avisarElEnclavado\(\)/)
    expect(lienzo).toMatch(/enclavadoDelOrificio\.orificios\.set\(o\.id, estado\)\s*\n\s*\/\/[^\n]*\n\s*avisarElEnclavado\(\)/)
  })

  it('tras un brocado que no cruzó las dos corticales, la secuencia vuelve a la broca y no al medidor', () => {
    expect(consola).toMatch(
      /suceso\.orificio && suceso\.tipo !== 'tornillo' && delObjetivo\?\.perforado && !delObjetivo\.perforado\.bicortical\s*\?\s*'brocar'/,
    )
  })

  it('el clavo que avanza deja atrás lo brocado', () => {
    expect(lienzo).toMatch(/const sinTunel = nuevo !== e\.clavo\.avanceMm && e\.orificios\.size > 0\s*\n\s*if \(sinTunel\) e\.orificios\.clear\(\)/)
  })

  it('la secuencia sigue por el orificio con el perno de la bandeja, y la consola lista lo hecho', () => {
    expect(consola).toMatch(/suceso\.orificio \? \(estado\?\.orificios\?\.find\(\(o\) => o\.id === suceso\.orificio\)/)
    expect(consola).toMatch(/const pernoDeLaBandeja = suceso\.orificio/)
    expect(consola).toMatch(/'brocado y medido: listo para el perno'/)
    expect(consola).toMatch(/\{bloqueDeLosOrificiosDelClavo\}/)
  })

  it('la sonda dice dónde cae cada orificio y lo hecho en él', () => {
    expect(sonda).toMatch(/orificiosDelClavo\(\): \{ id: string; zona: string; centro: PuntoEnPantalla \| null/)
    expect(lienzo).toMatch(/orificiosDelClavo: orificiosParaLaSonda\(taller\.current\.enclavado/)
  })

  it('el catálogo dice el ciclo del perno', () => {
    const perno = INSTRUMENTAL_BASE.find((i) => i.slug === 'tornillo-bloqueo-clavo-5-0')
    expect(perno?.descripcion).toMatch(/brocado con la de 4,2 por las dos corticales y medido/)
    expect(INSTRUMENTAL_BASE.find((i) => i.slug === 'medidor-profundidad')?.descripcion).toMatch(/orificio brocado del clavo/)
  })
})
