import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { avanzarElHundimiento, elTejidoCedeEn, hundimientoMm, hundimientoQueCabe, sinHundir, totalHundido } from '@/lib/tejidoQueCede'
import { UNIFORMES_DEL_TEJIDO, crearTejidoEnLaEscena, grosorHastaElHueso } from '@/components/simulador/tejidoEnLaEscena'
import { aplicarAlSombreador } from '@/components/simulador/aspectoDelPaciente'

describe('el tejido que cede (D-489)', () => {
  it('está en prueba en un solo caso', () => {
    expect(elTejidoCedeEn(' Fractura oblicua de diáfisis tibial ')).toBe(true)
    expect(elTejidoCedeEn('Fractura de diáfisis tibial · clavo endomedular')).toBe(false)
  })

  it('cede más con músculo debajo que con el hueso pegado, y nunca llega al hueso', () => {
    expect(hundimientoMm(4, 'apretado')).toBeLessThan(1.5)
    expect(hundimientoMm(40, 'apretado')).toBeGreaterThan(6)
    expect(hundimientoMm(20, 'posado')).toBeLessThan(hundimientoMm(20, 'hoja'))
    for (const grosor of [0, 0.5, 2, 5, 12, 30, 60]) expect(hundimientoMm(grosor, 'apretado')).toBeLessThanOrEqual(grosor * 0.4)
    expect(hundimientoQueCabe(6, 4)).toBeLessThan(1.6)
    expect(hundimientoQueCabe(1, 40)).toBe(1)
  })

  it('se hunde, vuelve más despacio y se queda quieto: si no, se dibujaría para siempre', () => {
    const h = sinHundir()
    avanzarElHundimiento(h, 6, 0.1)
    const alDecimo = totalHundido(h)
    expect(alDecimo).toBeGreaterThan(3)
    while (avanzarElHundimiento(h, 6, 0.016));
    expect(totalHundido(h)).toBeCloseTo(6, 5)
    avanzarElHundimiento(h, 0, 0.1)
    expect(6 - totalHundido(h)).toBeLessThan(alDecimo)
    while (avanzarElHundimiento(h, 0, 0.016));
    expect(totalHundido(h)).toBe(0)
    expect(avanzarElHundimiento(h, 0, 0.016)).toBe(false)
  })

  it('un cuadro larguísimo no lo dispara', () => {
    const h = sinHundir()
    avanzarElHundimiento(h, 6, 100)
    expect(totalHundido(h)).toBeLessThanOrEqual(6)
  })

  it('el grosor es el menor de alrededor: junto a la cresta, el del hueso de al lado', () => {
    const hueso = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial())
    hueso.position.set(12, -10, 0)
    hueso.updateMatrixWorld(true)
    const arriba = new THREE.Vector3(0, 1, 0)
    expect(grosorHastaElHueso(new THREE.Vector3(0, 0, 0), arriba, [hueso], 1)).toBeCloseTo(5)
    expect(grosorHastaElHueso(new THREE.Vector3(-40, 0, 0), arriba, [hueso], 1)).toBe(60)
  })

  it('el instrumento baja con la piel y vuelve con ella', () => {
    const t = crearTejidoEnLaEscena()
    const instrumento = new THREE.Object3D()
    t.avanzar(0)
    t.apretar(true)
    t.apoyar({ punto: new THREE.Vector3(), normal: new THREE.Vector3(0, 1, 0), grosorMm: 40, corta: false, instrumento, unidadesPorMm: 1 })
    for (let ms = 16; ms < 5000; ms += 16) t.avanzar(ms)
    expect(instrumento.position.y).toBeCloseTo(-hundimientoMm(40, 'apretado'), 3)
    expect(UNIFORMES_DEL_TEJIDO.uCedeMedidas.value.x).toBeCloseTo(-instrumento.position.y, 6)
    t.apoyar(null)
    for (let ms = 5000; ms < 15000; ms += 16) t.avanzar(ms)
    expect(UNIFORMES_DEL_TEJIDO.uCedeMedidas.value.x).toBe(0)
    expect(t.avanzar(15016)).toBe(false)
  })

  it('llega al sombreador de lo blando y no al del hueso', () => {
    const de = (aspecto: 'piel' | 'musculo' | 'fascia' | 'hueso') => {
      const s = { vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader, uniforms: {} as Record<string, THREE.IUniform> }
      aplicarAlSombreador(s, aspecto, {})
      return s
    }
    for (const blando of ['piel', 'musculo', 'fascia'] as const) {
      expect(de(blando).vertexShader).toContain('uCedeMedidas.x > 0.0')
      expect(de(blando).uniforms.uCedeMedidas).toBe(UNIFORMES_DEL_TEJIDO.uCedeMedidas)
      // Después de proyectar y antes de guardar lo que ve la luz: si three los cambia de orden, el hoyo saldría sin sombrear.
      const v = de(blando).vertexShader
      expect(v.indexOf('uCedeMedidas.x > 0.0')).toBeLessThan(v.indexOf('vViewPosition = - mvPosition.xyz'))
    }
    expect(de('hueso').vertexShader).not.toContain('uCedeMedidas')
  })

  it('no toca la geometría: los cortes y las medidas no se enteran', () => {
    const fuente = readFileSync('src/components/simulador/tejidoEnLaEscena.ts', 'utf8')
    expect(fuente).not.toMatch(/attributes|needsUpdate/)
  })
})
