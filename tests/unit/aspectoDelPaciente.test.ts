import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import {
  ADELANTO_DE_LA_FASCIA_MM,
  ATRIBUTO_DEL_MUSCULO,
  CORTICAL_DE_LA_METAFISIS_MM,
  CORTICAL_DEL_ANILLO_MM,
  LINEA_DE_LO_DIFUSO,
  OPACIDAD_DE_LA_PIEL_TRANSLUCIDA,
  aplicarAlSombreador,
  aspectoDe,
  campoDeLasTapas,
  grosorDeLaTapa,
  crearAspectoDelModelo,
  materialConAspecto,
  musculoDebajo,
  soltarElAspecto,
  translucirLaPiel,
  velloAlDia,
  vestirElModelo,
  type Aspecto,
} from '@/components/simulador/aspectoDelPaciente'
import type { HeridaEnCapa } from '@/components/simulador/heridas'
import { partirMalla } from '@/lib/osteotomia'
import type { RolDePieza } from '@/lib/piezasDelCaso'

const pieza = (name: string, sistema?: string) => ({ name, userData: sistema ? { sistema } : {} })

describe('el aspecto de cada pieza', () => {
  it('sale del papel en el caso, con la fascia aparte de la piel y los vasos aparte del músculo', () => {
    expect(aspectoDe(pieza('Skin'), 'piel')).toBe('piel')
    // La fascia superficial se corta con la piel, pero no es piel: no lleva poros ni vello.
    expect(aspectoDe(pieza('Superficial fascia of head'), 'piel')).toBe('fascia')
    expect(aspectoDe(pieza('Fascia lata', 'Sistema de fascias'), 'fascia')).toBe('fascia')
    expect(aspectoDe(pieza('Tibia'), 'hueso')).toBe('hueso')
    expect(aspectoDe(pieza('Fragmento 2'), 'fragmento')).toBe('hueso')
    expect(aspectoDe(pieza('Right biceps brachii', 'muscular'), 'musculo')).toBe('musculo')
    // Sin sistema (un modelo viejo), lo que el caso llama músculo se toma por músculo: «Right soleus» no lo dice.
    expect(aspectoDe(pieza('Right soleus'), 'musculo')).toBe('musculo')
    // Lo que el caso pone como «músculo» y no tiene fibras: por el nombre, con tilde o sin ella, o por el sistema.
    expect(aspectoDe(pieza('Femoral artery'), 'musculo')).toBe('humedo')
    expect(aspectoDe(pieza('Great saphenous vein', 'muscular'), 'musculo')).toBe('humedo')
    expect(aspectoDe(pieza('Tendón de Aquiles'), 'musculo')).toBe('humedo')
    expect(aspectoDe(pieza('Right sciatic', 'nervous'), 'musculo')).toBe('humedo')
    expect(aspectoDe(pieza('Medial collateral', 'connective'), 'musculo')).toBe('humedo')
    // El implante es metal y lo viste el entorno, no esto; lo que no tiene papel no se toca.
    expect(aspectoDe(pieza('Placa LCP'), 'implante')).toBeNull()
    expect(aspectoDe(pieza('Tibia'), undefined)).toBeNull()
  })

  it('el ojo y su córnea llevan el suyo, aunque el caso los ponga con papel de músculo, y no el de lo húmedo', () => {
    // Un objeto del ojo lleva todo el color en los vértices (D-227): con el estriado de las fibras, que le daría
    // `humedo` por ser del sistema sensorial, una esclera se leería como un músculo.
    const ojo = { name: 'ojos', userData: { sistema: 'sensory', aspecto: 'ojos' } }
    const cornea = { name: 'cornea', userData: { sistema: 'sensory', aspecto: 'cornea' } }
    expect(aspectoDe(ojo, 'musculo')).toBe('ojo')
    expect(aspectoDe(cornea, 'musculo')).toBe('ojo')
    expect(aspectoDe(pieza('Left eyeball', 'sensory'), 'musculo')).toBe('humedo')
    // Un implante no se viste nunca, lleve lo que lleve.
    expect(aspectoDe(ojo, 'implante')).toBeNull()
  })
})

describe('el sombreador de cada aspecto', () => {
  const aspectos: Aspecto[] = ['piel', 'fascia', 'musculo', 'humedo', 'hueso', 'ojo']
  const conAspecto = (aspecto: Aspecto) => {
    const s = { vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader, uniforms: {} }
    aplicarAlSombreador(s, aspecto, { uMmPorUnidad: { value: 1 } })
    return s
  }

  it('encuentra en los sombreadores de three cada trozo donde se engancha', () => {
    // Si three renombra un trozo, el reemplazo no falla: no ocurre, y el paciente sale liso. Esto es lo que lo dice.
    for (const aspecto of aspectos) {
      const s = conAspecto(aspecto)
      expect(s.vertexShader).toContain('vPosObjeto = transformed;')
      expect(s.fragmentShader).toContain('float azar3(')
      expect(s.fragmentShader).toContain('float alturaDelAspecto')
      expect(s.fragmentShader).toContain('roughnessFactor = clamp( roughnessFactor + rugosidadDelAspecto')
      expect(s.fragmentShader).toContain('normal = conRelieve( normal, alturaDelAspecto );')
      expect(s.uniforms).toHaveProperty('uMmPorUnidad')
    }
  })

  it('pone la dispersión solo en la piel, tras la línea de lo difuso que three escribe hoy', () => {
    expect(THREE.ShaderChunk.lights_physical_pars_fragment).toContain(LINEA_DE_LO_DIFUSO)
    expect(conAspecto('piel').fragmentShader).toContain('vec3( 0.85, 0.32, 0.22 )')
    expect(conAspecto('musculo').fragmentShader).not.toContain('vec3( 0.85, 0.32, 0.22 )')
  })

  it('da las tapas solo al hueso, y el eje de las fibras solo a lo fibroso', () => {
    expect(conAspecto('hueso').vertexShader).toContain('vTapa = aTapa;')
    expect(conAspecto('hueso').fragmentShader).toContain('uniform sampler2D uCampoDeLasTapas;')
    expect(conAspecto('piel').vertexShader).not.toContain('aTapa')
    expect(conAspecto('musculo').fragmentShader).toContain('uniform vec3 uEjeFibra;')
    expect(conAspecto('piel').fragmentShader).not.toContain('uEjeFibra')
    expect(conAspecto('ojo').fragmentShader).not.toContain('uEjeFibra')
    expect(conAspecto('ojo').vertexShader).not.toContain('aTapa')
  })

  it('el hueso lee su canal medular y la cortical de cada tapa, y nada más los lee (D-336, D-337)', () => {
    const hueso = conAspecto('hueso')
    expect(hueso.vertexShader).toContain('attribute float aCanal;')
    expect(hueso.vertexShader).toContain('vCanal = aCanal;')
    expect(hueso.fragmentShader).toContain('uniform float uTapaGrosor[ 4 ];')
    // La pared del canal es esponjoso, como las caras de detrás; y con grosor 0, la regla de antes.
    expect(hueso.fragmentShader).toContain('step( 0.5, vCanal )')
    expect(hueso.fragmentShader).toContain('uTapaGrosor[ k ] > 0.0 ? uTapaGrosor[ k ] : clamp( 0.3 * uTapaRadio[ k ] * uMmPorUnidad, 0.8, 5.0 )')
    for (const otro of ['piel', 'fascia', 'musculo', 'humedo', 'ojo'] as const) expect(conAspecto(otro).vertexShader).not.toContain('aCanal')
  })

  it('la piel lee la humedad del color por vértice, solo cuando el material lo trae', () => {
    // Lo rojo y húmedo (los labios) lleva el verde muy bajo; con `USE_COLOR` apagado la rama no se compila y la
    // piel sin pigmentación sigue exactamente igual que antes.
    const piel = conAspecto('piel').fragmentShader
    expect(piel).toContain('#ifdef USE_COLOR')
    expect(piel).toContain('smoothstep( 0.62, 0.34, vColor.g )')
    expect(THREE.ShaderChunk.color_pars_fragment).toContain('varying vec4 vColor;')
  })
})

describe('el material con aspecto', () => {
  it('conserva el color, la opacidad y las caras del archivo, y comparte programa con los de su aspecto', () => {
    const original = new THREE.MeshStandardMaterial({ color: 0xaa3322, transparent: true, opacity: 0.4, side: THREE.DoubleSide, name: 'rojo' })
    const m = materialConAspecto(original, 'musculo', { mmPorUnidad: 1000, unidadesPorMm: 0.001, ejeFibra: [0, 0, 1] })
    expect(m).toBeInstanceOf(THREE.MeshPhysicalMaterial)
    expect(m.color.getHex()).toBe(0xaa3322)
    expect(m.transparent).toBe(true)
    expect(m.opacity).toBe(0.4)
    expect(m.side).toBe(THREE.DoubleSide)
    expect(m.name).toBe('rojo')
    expect(m.metalness).toBe(0)
    expect(m.customProgramCacheKey()).toBe('aspecto-musculo')
    const s = { vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader, uniforms: {} as Record<string, THREE.IUniform> }
    m.onBeforeCompile(s as unknown as THREE.WebGLProgramParametersWithUniforms, undefined as unknown as THREE.WebGLRenderer)
    expect(s.uniforms.uEjeFibra.value).toEqual(new THREE.Vector3(0, 0, 1))
    expect(s.uniforms.uFibra.value).toBe(1)
    expect(s.uniforms.uMmPorUnidad.value).toBe(1000)
  })

  it('la fascia es una lámina maciza: en el simulador no se dibuja translúcida aunque el archivo lo diga (P-015)', () => {
    // El atlas la trae al 45 o al 60 % para que se vea lo de debajo (P-006). En la herida era el «cristal» del pedido
    // del dueño: un vidrio brillante, sin profundidad, con los músculos transparentándose a través de sus facetas.
    const delAtlas = new THREE.MeshStandardMaterial({ color: 0xd9cdbb, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide })
    const medidas = { mmPorUnidad: 1000, unidadesPorMm: 0.001 }
    const fascia = materialConAspecto(delAtlas, 'fascia', medidas)
    expect(fascia.transparent).toBe(false)
    expect(fascia.opacity).toBe(1)
    expect(fascia.depthWrite).toBe(true)
    // Lo demás del archivo se conserva: el color y las dos caras.
    expect(fascia.color.getHex()).toBe(0xd9cdbb)
    expect(fascia.side).toBe(THREE.DoubleSide)
    // Mate y con poco barniz: el brillo de una aponeurosis es ancho y nacarado, no el de un cristal.
    expect(fascia.roughness).toBeGreaterThan(0.5)
    expect(fascia.clearcoat).toBeLessThan(0.25)
    expect(fascia.clearcoatRoughness).toBeGreaterThan(0.4)
    // Los demás aspectos respetan lo que diga el archivo: un músculo que el atlas trae translúcido lo sigue siendo.
    for (const otro of ['piel', 'musculo', 'humedo', 'hueso', 'ojo'] as const) {
      const m = materialConAspecto(delAtlas, otro, medidas)
      expect(m.transparent).toBe(true)
      expect(m.opacity).toBe(0.45)
      expect(m.depthWrite).toBe(false)
    }
  })

  it('copia el color por vértice del archivo, y sin él no lo enciende', () => {
    // El material con aspecto es nuevo: el cargador solo enciende `vertexColors` en el que él mismo creó, y sin
    // copiarlo la pigmentación (D-227) se perdería justo al vestir la malla, sin ningún error que lo diga.
    const medidas = { mmPorUnidad: 1, unidadesPorMm: 1 }
    const conColor = new THREE.MeshStandardMaterial({ vertexColors: true })
    expect(materialConAspecto(conColor, 'piel', medidas).vertexColors).toBe(true)
    expect(materialConAspecto(conColor, 'ojo', medidas).vertexColors).toBe(true)
    expect(materialConAspecto(new THREE.MeshStandardMaterial(), 'piel', medidas).vertexColors).toBe(false)
  })

  it('el ojo es un material mojado: poca rugosidad y barniz, sin fibras ni poros', () => {
    const m = materialConAspecto(new THREE.MeshStandardMaterial(), 'ojo', { mmPorUnidad: 1, unidadesPorMm: 1 })
    expect(m.roughness).toBeLessThan(0.3)
    expect(m.clearcoat).toBe(1)
    expect(m.customProgramCacheKey()).toBe('aspecto-ojo')
    const s = { vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader, uniforms: {} as Record<string, THREE.IUniform> }
    m.onBeforeCompile(s as unknown as THREE.WebGLProgramParametersWithUniforms, undefined as unknown as THREE.WebGLRenderer)
    expect(s.uniforms.uEjeFibra).toBeUndefined()
    expect(s.uniforms.uFibra).toBeUndefined()
  })

  it('el hueso lee 0 en las tapas y el canal que su malla no trae, y no lo que otro programa dejó en la ranura', () => {
    const m = materialConAspecto(new THREE.MeshStandardMaterial(), 'hueso', { mmPorUnidad: 1, unidadesPorMm: 1 }) as THREE.MeshPhysicalMaterial & {
      defaultAttributeValues?: Record<string, number[]>
    }
    expect(m.defaultAttributeValues).toEqual({ aCanal: [0], aTapa: [0] })
    const s = { vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader, uniforms: {} as Record<string, THREE.IUniform> }
    m.onBeforeCompile(s as unknown as THREE.WebGLProgramParametersWithUniforms, undefined as unknown as THREE.WebGLRenderer)
    expect(s.uniforms.uTapaGrosor.value).toEqual([0, 0, 0, 0])
  })

  it('la cortical de la tapa: el anillo de una diáfisis, entero; el disco de una metáfisis, fino; sin canal, la regla de antes', () => {
    expect(grosorDeLaTapa({ agujeros: 1 }, true)).toBe(CORTICAL_DEL_ANILLO_MM)
    expect(grosorDeLaTapa({ agujeros: 0 }, true)).toBe(CORTICAL_DE_LA_METAFISIS_MM)
    expect(grosorDeLaTapa({ agujeros: 0 }, false)).toBe(0)
    expect(grosorDeLaTapa({ agujeros: 1 }, false)).toBe(0)
    // El anillo de una diáfisis del atlas no llega a 5 mm de ancho por ningún lado: con 5, va entero de cortical.
    expect(CORTICAL_DEL_ANILLO_MM).toBeGreaterThanOrEqual(5)
  })

  it('suelta la textura de las tapas del hueso cuando se suelta el material', () => {
    const tapas = campoDeLasTapas([])
    const soltada = vi.spyOn(tapas.textura, 'dispose')
    const m = materialConAspecto(new THREE.MeshStandardMaterial(), 'hueso', { mmPorUnidad: 1, unidadesPorMm: 1, tapas })
    m.dispose()
    expect(soltada).toHaveBeenCalledOnce()
  })
})

describe('lo que la fascia profunda tiene debajo (D-412)', () => {
  /** Un cuadrado de `lado` mm en el plano z = `z`, en dos triángulos, nueve números por triángulo. */
  const plano = (z: number, lado = 200) => {
    const m = lado / 2
    return Float32Array.from([-m, -m, z, m, -m, z, m, m, z, -m, -m, z, m, m, z, -m, m, z])
  }
  const punto = Float32Array.from([0, 0, 0, 30, 20, 0])

  it('mide a la superficie: un músculo de triángulos grandes a 1 mm cuenta entero', () => {
    // Medido a sus vértices, que están a 140 mm, el tibial anterior del caso 4 quedaba «lejos» aunque rozara la fascia.
    expect([...musculoDebajo(punto, plano(-1), new Float32Array())]).toEqual([1, 1])
  })

  it('con el hueso delante, o sin músculo cerca, no hay rojo que se transparente', () => {
    expect([...musculoDebajo(punto, plano(-5), plano(-1))]).toEqual([0, 0])
    expect([...musculoDebajo(punto, new Float32Array(), plano(-1))]).toEqual([0, 0])
    expect([...musculoDebajo(punto, plano(-9), new Float32Array())]).toEqual([0, 0])
  })

  it('se apaga con la distancia', () => {
    const [a] = musculoDebajo(punto, plano(-4), new Float32Array())
    expect(a).toBeGreaterThan(0)
    expect(a).toBeLessThan(1)
  })

  it('el sombreador de la fascia lee el atributo y se adelanta hacia la cámara; los demás, no', () => {
    const conAspecto = (aspecto: Aspecto) => {
      const s = { vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader, uniforms: {} }
      aplicarAlSombreador(s, aspecto, {})
      return s
    }
    const fascia = conAspecto('fascia')
    expect(fascia.vertexShader).toContain(`vMusculo = ${ATRIBUTO_DEL_MUSCULO};`)
    expect(fascia.vertexShader).toContain(`uProfunda * ${ADELANTO_DE_LA_FASCIA_MM.toFixed(2)} * uUnidadesPorMm`)
    // El adelanto va después de proyectar: si three cambia el trozo, esto lo dice.
    expect(fascia.vertexShader.indexOf('normalize( - mvPosition.xyz )')).toBeGreaterThan(fascia.vertexShader.indexOf('mvPosition = modelViewMatrix'))
    expect(fascia.fragmentShader).toContain('varying float vMusculo;')
    expect(fascia.fragmentShader).toContain('clamp( vMusculo, 0.0, 1.0 )')
    for (const otro of ['piel', 'musculo', 'humedo', 'hueso', 'ojo'] as const) {
      expect(conAspecto(otro).vertexShader).not.toContain(ATRIBUTO_DEL_MUSCULO)
      expect(conAspecto(otro).vertexShader).not.toContain('normalize( - mvPosition.xyz )')
    }
  })

  it('la profunda lleva `uProfunda` en 1 y la superficial en 0, y las dos leen 0 sin el atributo', () => {
    const medidas = { mmPorUnidad: 1, unidadesPorMm: 1 }
    const uniformes = (m: THREE.MeshPhysicalMaterial) => {
      const s = { vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader, uniforms: {} as Record<string, THREE.IUniform> }
      m.onBeforeCompile(s as unknown as THREE.WebGLProgramParametersWithUniforms, undefined as unknown as THREE.WebGLRenderer)
      return s.uniforms
    }
    const profunda = materialConAspecto(new THREE.MeshStandardMaterial(), 'fascia', { ...medidas, profunda: true })
    const superficial = materialConAspecto(new THREE.MeshStandardMaterial(), 'fascia', medidas)
    expect(uniformes(profunda).uProfunda.value).toBe(1)
    expect(uniformes(superficial).uProfunda.value).toBe(0)
    for (const m of [profunda, superficial]) {
      expect((m as unknown as { defaultAttributeValues: Record<string, number[]> }).defaultAttributeValues[ATRIBUTO_DEL_MUSCULO]).toEqual([0])
    }
    // El programa es el mismo: solo cambia el valor.
    expect(profunda.customProgramCacheKey()).toBe(superficial.customProgramCacheKey())
  })

  it('al vestir el modelo, la fascia profunda sabe dónde tiene el músculo debajo, y la superficial no lleva nada', () => {
    const { raiz, roles, rolDe } = paciente()
    // Una lámina a 1 mm de la cara +X del músculo de juguete (una caja de 10 × 10 × 80 mm en el origen).
    const lamina = new THREE.PlaneGeometry(60, 30, 12, 6).rotateY(Math.PI / 2).translate(6, 0, 0)
    const profunda = new THREE.Mesh(lamina, new THREE.MeshStandardMaterial())
    profunda.name = 'Crural fascia'
    const superficial = new THREE.Mesh(lamina.clone().translate(30, 0, 0), new THREE.MeshStandardMaterial())
    superficial.name = 'Superficial fascia'
    raiz.add(profunda, superficial)
    roles['Crural fascia'] = 'fascia'
    roles['Superficial fascia'] = 'piel'
    vestirElModelo(crearAspectoDelModelo(), raiz, rolDe, 1)
    const valor = profunda.geometry.getAttribute(ATRIBUTO_DEL_MUSCULO) as THREE.BufferAttribute
    expect(valor.count).toBe(lamina.getAttribute('position').count)
    // Sobre la caja, entero; pasado su borde (|y| > 5 mm, a más de 6 de la cara), nada.
    const posicion = lamina.getAttribute('position')
    for (let i = 0; i < valor.count; i++) {
      if (Math.abs(posicion.getY(i)) <= 4) expect(valor.getX(i)).toBe(1)
      if (Math.abs(posicion.getY(i)) >= 12) expect(valor.getX(i)).toBe(0)
    }
    expect(superficial.geometry.getAttribute(ATRIBUTO_DEL_MUSCULO)).toBeUndefined()
  })
})

/** Un paciente de juguete, en milímetros: una piel esférica, un hueso partido y un músculo. */
function paciente() {
  const raiz = new THREE.Group()
  const original = new THREE.MeshStandardMaterial({ color: 0xe0b090 })
  const piel = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), original)
  piel.name = 'Skin'
  const cilindro = new THREE.CylinderGeometry(12, 12, 100, 48, 20, true)
  const { haciaLaNormal } = partirMalla(
    {
      posiciones: Float32Array.from(cilindro.getAttribute('position').array),
      normales: Float32Array.from(cilindro.getAttribute('normal').array),
      indices: Uint32Array.from(cilindro.getIndex()!.array),
    },
    { punto: [0, 5, 0], normal: [0, 1, 0] },
  )
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(haciaLaNormal.posiciones, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(haciaLaNormal.normales, 3))
  g.setIndex(new THREE.BufferAttribute(haciaLaNormal.indices, 1))
  const hueso = new THREE.Mesh(g, new THREE.MeshStandardMaterial())
  hueso.name = 'Tibia'
  const musculo = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 80), new THREE.MeshStandardMaterial())
  musculo.name = 'Soleus'
  raiz.add(piel, hueso, musculo)
  const roles: Record<string, RolDePieza | undefined> = { Skin: 'piel', Tibia: 'hueso', Soleus: 'musculo' }
  return { raiz, piel, hueso, musculo, original, roles, rolDe: (n: string) => roles[n] }
}

const vello = (m: THREE.Mesh) => m.children.find((c) => c.name === 'vello') as THREE.InstancedMesh | undefined

describe('vestir el modelo', () => {
  it('pone a cada malla su aspecto, el vello en la piel y las tapas en el hueso', () => {
    const { raiz, piel, hueso, musculo, rolDe } = paciente()
    const a = crearAspectoDelModelo()
    vestirElModelo(a, raiz, rolDe, 1)
    expect(piel.material).toBeInstanceOf(THREE.MeshPhysicalMaterial)
    expect((musculo.material as THREE.Material).customProgramCacheKey()).toBe('aspecto-musculo')
    const v = vello(piel)
    // 314 cm² a 2,5 por cm².
    expect(v?.count).toBeGreaterThan(700)
    expect(v?.userData.deInterfaz).toBe(true)
    expect(v?.castShadow).toBe(false)
    const tapa = hueso.geometry.getAttribute('aTapa')
    expect([...(tapa.array as Float32Array)].filter((x) => x === 1).length).toBeGreaterThan(40)
    expect(piel.castShadow && piel.receiveShadow && hueso.castShadow).toBe(true)
  })

  it('en un hueso con canal marca su pared y pinta de cortical entera el anillo de la tapa (D-336, D-337)', () => {
    /** Un tubo de 12 mm de radio con su canal de 6, partido como el del paciente: el anillo de la tapa mide 6 mm. */
    const conCanal = () => {
      const deThree = (c: THREE.CylinderGeometry, alReves: boolean) => {
        const indices = Uint32Array.from(c.getIndex()!.array)
        if (alReves) for (let t = 0; t < indices.length; t += 3) [indices[t + 1], indices[t + 2]] = [indices[t + 2], indices[t + 1]]
        const normales = Float32Array.from(c.getAttribute('normal').array, (x) => (alReves ? -x : x))
        return { posiciones: Float32Array.from(c.getAttribute('position').array), normales, indices }
      }
      const fuera = deThree(new THREE.CylinderGeometry(12, 12, 100, 48, 20, true), false)
      const canal = deThree(new THREE.CylinderGeometry(6, 6, 60, 32, 12, true), true)
      const desde = fuera.posiciones.length / 3
      const { haciaLaNormal } = partirMalla(
        {
          posiciones: Float32Array.from([...fuera.posiciones, ...canal.posiciones]),
          normales: Float32Array.from([...fuera.normales, ...canal.normales]),
          indices: Uint32Array.from([...fuera.indices, ...Array.from(canal.indices, (i) => i + desde)]),
        },
        { punto: [0, 5, 0], normal: [0, 1, 0] },
      )
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(haciaLaNormal.posiciones, 3))
      g.setAttribute('normal', new THREE.BufferAttribute(haciaLaNormal.normales, 3))
      g.setIndex(new THREE.BufferAttribute(haciaLaNormal.indices, 1))
      return g
    }
    const grosores = (m: THREE.Mesh) => {
      const s = { vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader, uniforms: {} as Record<string, THREE.IUniform> }
      ;(m.material as THREE.Material).onBeforeCompile(s as unknown as THREE.WebGLProgramParametersWithUniforms, undefined as unknown as THREE.WebGLRenderer)
      return s.uniforms.uTapaGrosor.value as number[]
    }

    const conElCanal = paciente()
    conElCanal.hueso.geometry = conCanal()
    vestirElModelo(crearAspectoDelModelo(), conElCanal.raiz, conElCanal.rolDe, 1)
    const g = conElCanal.hueso.geometry
    const marca = g.getAttribute('aCanal')
    const posicion = g.getAttribute('position')
    const normal = g.getAttribute('normal')
    // Es canal la pared de 6 mm, y no la de 12 ni la tapa, que lleva la normal del corte.
    let mal = 0
    let delCanal = 0
    for (let i = 0; i < posicion.count; i++) {
      const esperado = Math.hypot(posicion.getX(i), posicion.getZ(i)) < 9 && Math.abs(normal.getY(i)) < 0.5 ? 1 : 0
      if (marca.getX(i) !== esperado) mal++
      delCanal += marca.getX(i)
    }
    expect(mal).toBe(0)
    expect(delCanal).toBeGreaterThan(100)
    expect(grosores(conElCanal.hueso)).toEqual([CORTICAL_DEL_ANILLO_MM, 0, 0, 0])

    // Sin canal, la regla de antes; y si el archivo dice que el hueso lo tiene, es la tapa de una metáfisis.
    const sinCanal = paciente()
    vestirElModelo(crearAspectoDelModelo(), sinCanal.raiz, sinCanal.rolDe, 1)
    expect([...(sinCanal.hueso.geometry.getAttribute('aCanal').array as Float32Array)].every((x) => x === 0)).toBe(true)
    expect(grosores(sinCanal.hueso)).toEqual([0, 0, 0, 0])
    const metafisis = paciente()
    metafisis.hueso.userData.canalMedular = true
    vestirElModelo(crearAspectoDelModelo(), metafisis.raiz, metafisis.rolDe, 1)
    expect(grosores(metafisis.hueso)).toEqual([CORTICAL_DE_LA_METAFISIS_MM, 0, 0, 0])
  })

  it('no pone vello donde el archivo pinta mucosa, y deja el resto de la piel como estaba', () => {
    const { raiz, piel, rolDe } = paciente()
    vestirElModelo(crearAspectoDelModelo(), raiz, rolDe, 1)
    const sinColor = vello(piel)!.count

    // La mitad de arriba de la esfera «labio» (rojiza, verde apagado) y la de abajo sin tocar.
    const { raiz: raiz2, piel: piel2, rolDe: rolDe2 } = paciente()
    const posicion = piel2.geometry.getAttribute('position')
    const colores = new Float32Array(posicion.count * 4)
    for (let i = 0; i < posicion.count; i++) {
      const labio = posicion.getY(i) > 0
      colores.set(labio ? [0.72, 0.27, 0.33, 1] : [1, 1, 1, 1], i * 4)
    }
    piel2.geometry.setAttribute('color', new THREE.BufferAttribute(colores, 4))
    vestirElModelo(crearAspectoDelModelo(), raiz2, rolDe2, 1)
    const conColor = vello(piel2)!.count

    // Quedó la mitad de abajo: ni todo ni nada.
    expect(conColor).toBeLessThan(sinColor * 0.65)
    expect(conColor).toBeGreaterThan(sinColor * 0.35)
  })

  it('no rehace lo que ya lleva su aspecto, y devuelve el material del archivo a lo que lo pierde', () => {
    const { raiz, piel, original, roles, rolDe } = paciente()
    const a = crearAspectoDelModelo()
    vestirElModelo(a, raiz, rolDe, 1)
    const propio = piel.material as THREE.MeshPhysicalMaterial
    const soltado = vi.spyOn(propio, 'dispose')
    vestirElModelo(a, raiz, rolDe, 1)
    expect(piel.material).toBe(propio)
    expect(piel.children.filter((c) => c.name === 'vello')).toHaveLength(1)
    roles.Skin = undefined
    vestirElModelo(a, raiz, rolDe, 1)
    expect(piel.material).toBe(original)
    expect(vello(piel)).toBeUndefined()
    expect(soltado).toHaveBeenCalledOnce()
  })

  it('al soltarlo todo, cada malla vuelve a su material', () => {
    const { raiz, piel, hueso, original, rolDe } = paciente()
    const delHueso = hueso.material
    const a = crearAspectoDelModelo()
    vestirElModelo(a, raiz, rolDe, 1)
    soltarElAspecto(a)
    expect(piel.material).toBe(original)
    expect(hueso.material).toBe(delHueso)
    expect(vello(piel)).toBeUndefined()
    expect(a.vestidos.size).toBe(0)
  })
})

describe('el vello y las heridas', () => {
  it('se esconde junto a una incisión de la piel y vuelve cuando se cierra', () => {
    const { raiz, piel, rolDe } = paciente()
    const a = crearAspectoDelModelo()
    vestirElModelo(a, raiz, rolDe, 1)
    const v = vello(piel)!
    const antes = Float32Array.from(v.instanceMatrix.array)
    const herida = { malla: piel, incision: 0, unidadesPorMm: 1, trazo: { puntos: [new THREE.Vector3(50, 0, 0)] } } as unknown as HeridaEnCapa
    velloAlDia(a, [[herida]])
    const escondidos = () => {
      let n = 0
      // Escondido es escalado a cero: las tres columnas de la base vacías.
      for (let h = 0; h < v.count; h++) if (v.instanceMatrix.array.subarray(h * 16, h * 16 + 12).every((x) => x === 0)) n++
      return n
    }
    // Un casquete de 12 mm de radio sobre una esfera de 50: unos 4,5 cm², una docena de vellos.
    expect(escondidos()).toBeGreaterThan(3)
    expect(escondidos()).toBeLessThan(40)
    // Con las mismas heridas no se rehace nada.
    v.instanceMatrix.needsUpdate = false
    const version = v.instanceMatrix.version
    velloAlDia(a, [[herida]])
    expect(v.instanceMatrix.version).toBe(version)
    velloAlDia(a, [])
    expect(escondidos()).toBe(0)
    expect(Float32Array.from(v.instanceMatrix.array)).toEqual(antes)
  })
})

describe('la piel translúcida (D-469)', () => {
  /** El paciente de siempre con una fascia profunda encima del músculo, que también deja ver lo de debajo. */
  const conFascia = () => {
    const p = paciente()
    const fascia = new THREE.Mesh(new THREE.PlaneGeometry(60, 30).rotateY(Math.PI / 2).translate(6, 0, 0), new THREE.MeshStandardMaterial())
    fascia.name = 'Fascia lata'
    p.raiz.add(fascia)
    p.roles['Fascia lata'] = 'fascia'
    return { ...p, fascia }
  }
  const material = (m: THREE.Mesh) => m.material as THREE.MeshPhysicalMaterial

  it('deja ver a través de la piel y de la fascia, sin escribir en la profundidad, y esconde el vello', () => {
    const { raiz, piel, fascia, musculo, rolDe } = conFascia()
    const a = crearAspectoDelModelo()
    vestirElModelo(a, raiz, rolDe, 1)
    expect(translucirLaPiel(a, true)).toBe(true)
    for (const m of [piel, fascia]) {
      expect(material(m).transparent).toBe(true)
      expect(material(m).opacity).toBe(OPACIDAD_DE_LA_PIEL_TRANSLUCIDA)
      // Escribiendo en la profundidad, el músculo de debajo no se dibujaría: la piel lo taparía igual que maciza.
      expect(material(m).depthWrite).toBe(false)
    }
    expect(vello(piel)!.visible).toBe(false)
    // El músculo y el hueso no cambian: es lo que se quiere ver.
    expect(material(musculo).transparent).toBe(false)
    // Y pedirlo otra vez no tiene nada que redibujar.
    expect(translucirLaPiel(a, true)).toBe(false)
  })

  it('al quitarla, la fascia vuelve a ser maciza y la piel a lo que traía el archivo', () => {
    const { raiz, piel, fascia, original, rolDe } = conFascia()
    // Una piel que ya venía algo transparente del archivo vuelve a eso, y no a una opaca que nadie pidió.
    original.transparent = true
    original.opacity = 0.9
    const a = crearAspectoDelModelo()
    vestirElModelo(a, raiz, rolDe, 1)
    const antes = { transparent: material(piel).transparent, opacity: material(piel).opacity, depthWrite: material(piel).depthWrite }
    translucirLaPiel(a, true)
    expect(translucirLaPiel(a, false)).toBe(true)
    expect({ transparent: material(piel).transparent, opacity: material(piel).opacity, depthWrite: material(piel).depthWrite }).toEqual(antes)
    expect(material(fascia).transparent).toBe(false)
    expect(material(fascia).opacity).toBe(1)
    expect(material(fascia).depthWrite).toBe(true)
    expect(vello(piel)!.visible).toBe(true)
    expect(translucirLaPiel(a, false)).toBe(false)
  })

  it('lo que se viste después, con la piel ya translúcida, sale translúcido', () => {
    // La consola vuelve a vestir el modelo al cambiar los papeles de las piezas o al cargar las heridas de la sesión:
    // sin esto, una fascia que pasa a serlo con el interruptor puesto saldría maciza en medio de las translúcidas.
    const { raiz, piel, rolDe, roles } = paciente()
    const a = crearAspectoDelModelo()
    vestirElModelo(a, raiz, rolDe, 1)
    translucirLaPiel(a, true)
    const fascia = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshStandardMaterial())
    fascia.name = 'Fascia lata'
    raiz.add(fascia)
    roles['Fascia lata'] = 'fascia'
    vestirElModelo(a, raiz, rolDe, 1)
    expect(material(fascia).transparent).toBe(true)
    expect(material(fascia).opacity).toBe(OPACIDAD_DE_LA_PIEL_TRANSLUCIDA)
    expect(material(piel).opacity).toBe(OPACIDAD_DE_LA_PIEL_TRANSLUCIDA)
  })
})
