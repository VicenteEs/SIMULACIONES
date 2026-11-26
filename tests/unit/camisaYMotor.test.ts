import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { INSTRUMENTAL_BASE } from '@/lib/instrumental'
import { comportamientoDelInstrumento } from '@/lib/comportamientoDelInstrumento'
import {
  avanceDeLaBroca,
  avisoAlPonerLaCamisa,
  avisoDeLasPartesBlandas,
  FACTOR_DEL_AVANCE_A_MANO,
  textoAMano,
  textoDeLaCamisaPuesta,
  textoDeLaProteccion,
  vaEnElMotor,
} from '@/lib/camisaYMotor'

/**
 * La camisa con trocar y el motor (P-017 E8). Hasta entonces se podían coger y no hacían nada: la broca entraba por la piel
 * cerrada sin que nadie lo dijera, y giraba sola, sin motor y sin mano.
 */

const raiz = process.cwd()
const leer = (ruta: string) => readFileSync(join(raiz, ruta), 'utf8').replace(/\r\n/g, '\n')
const delCatalogo = (slug: string) => {
  const i = INSTRUMENTAL_BASE.find((x) => x.slug === slug)
  if (!i) throw new Error(`${slug} no está en el catálogo`)
  return i
}
// Los nombres de los nodos del glb, leídos del trozo JSON: el lienzo esconde el trocar por su nombre, y un modelo rehecho con
// otro nombre dejaría el trocar dentro de la camisa sin que fallara nada.
const nodosDelGlb = (ruta: string): string[] => {
  const b = readFileSync(join(raiz, ruta))
  const largo = b.readUInt32LE(12)
  const json = JSON.parse(b.subarray(20, 20 + largo).toString('utf8')) as { nodes?: { name?: string }[] }
  return (json.nodes ?? []).map((n) => n.name ?? '')
}

describe('la camisa y el motor, en el catálogo y con su modelo', () => {
  it('la camisa pone la camisa y el motor monta la broca; ninguno de los dos perfora ni coloca', () => {
    const camisa = comportamientoDelInstrumento(delCatalogo('camisa-proteccion-trocar'))
    const motor = comportamientoDelInstrumento(delCatalogo('motor-quirurgico'))
    expect([camisa.camisa, camisa.motor]).toEqual([true, false])
    expect([motor.camisa, motor.motor]).toEqual([false, true])
    for (const c of [camisa, motor]) expect([c.perfora, c.coloca, c.guiaRoscada, c.guiaDeBroca]).toEqual([null, null, null, null])
    // Son los únicos del catálogo base.
    expect(INSTRUMENTAL_BASE.filter((i) => comportamientoDelInstrumento(i).camisa).map((i) => i.slug)).toEqual(['camisa-proteccion-trocar'])
    expect(INSTRUMENTAL_BASE.filter((i) => comportamientoDelInstrumento(i).motor).map((i) => i.slug)).toEqual(['motor-quirurgico'])
  })

  it('creados a mano se reconocen por el nombre, y la guía roscada o la camisa de broca suelta no son la camisa', () => {
    const n = (nombre: string) => comportamientoDelInstrumento({ nombre })
    expect(n('Camisa de protección con trocar').camisa).toBe(true)
    expect(n('Camisa con trocar 8 mm').camisa).toBe(true)
    expect(n('Camisa de broca').camisa).toBe(false)
    expect(n('Guía de broca roscada LCP 2,8').camisa).toBe(false)
    expect(n('Motor quirúrgico').motor).toBe(true)
    expect(n('Motor Colibri II').motor).toBe(true)
    expect(n('Taladro a batería').motor).toBe(true)
    expect(n('Broca 3,2 mm').motor).toBe(false)
    expect(n('Limitador de torque').motor).toBe(false)
  })

  it('la ficha dice para qué es cada uno, y no promete lo que no hace', () => {
    expect(delCatalogo('camisa-proteccion-trocar').descripcion).toMatch(/piel cerrada.*trocar.*En abierto no hace falta/)
    expect(delCatalogo('motor-quirurgico').descripcion).toMatch(/acople rápido.*A mano, sin él, la broca avanza mucho más despacio/)
  })

  it('los modelos: la camisa con su mango lateral y el trocar con su collarín, que el lienzo esconde; el motor de pistola', () => {
    const f2 = leer('scripts/instrumental/fijacion2.py')
    expect(f2).toContain('def camisa_trocar(slug, nombre, medidas):')
    expect(f2).toContain('def motor(slug, nombre, medidas):')
    for (const malla of ["malla('mango_lateral'", "malla('trocar'", "malla('collarin_trocar'", "malla('empunadura'", "malla('bateria'", "malla('acople'"])
      expect(f2).toContain(malla)
    for (const [guion, slug] of [
      ['camisa_trocar.py', 'camisa-proteccion-trocar'],
      ['motor_quirurgico.py', 'motor-quirurgico'],
    ] as const) {
      expect(leer(`scripts/instrumental/${guion}`)).toContain(`'${slug}'`)
      expect(existsSync(join(raiz, 'ejemplos/instrumental', `${slug}.glb`)), slug).toBe(true)
    }
    const camisa = nodosDelGlb('ejemplos/instrumental/camisa-proteccion-trocar.glb')
    expect(camisa).toEqual(expect.arrayContaining(['camisa_exterior', 'guia_interna', 'mango_lateral', 'collarin_trocar', 'trocar']))
    // Lo que el lienzo esconde al poner la camisa: el trocar ya salió. Lo demás tiene que quedar a la vista.
    const seEsconde = (n: string) => /^trocar|collarin_trocar/.test(n)
    expect(camisa.filter(seEsconde).sort()).toEqual(['collarin_trocar', 'trocar', 'trocar.001'])
    const motor = nodosDelGlb('ejemplos/instrumental/motor-quirurgico.glb')
    expect(motor).toEqual(expect.arrayContaining(['acople', 'mandril', 'cuerpo', 'empunadura', 'bateria', 'gatillo', 'gatillo_reversa']))
  })
})

describe('el motor', () => {
  it('la broca y la aguja van en el motor; lo que talla, a mano siempre', () => {
    expect(vaEnElMotor({})).toBe(true)
    expect(vaEnElMotor(comportamientoDelInstrumento(delCatalogo('broca-2-5')).perfora)).toBe(true)
    expect(vaEnElMotor(comportamientoDelInstrumento(delCatalogo('aguja-kirschner')).perfora)).toBe(true)
    expect(vaEnElMotor(comportamientoDelInstrumento(delCatalogo('avellanador')).perfora)).toBe(false)
    expect(vaEnElMotor(comportamientoDelInstrumento(delCatalogo('machuelo-3-5')).perfora)).toBe(false)
    expect(vaEnElMotor(null)).toBe(false)
    expect(vaEnElMotor(undefined)).toBe(false)
  })

  it('a mano avanza a un cuarto; montada, lo de siempre', () => {
    expect(FACTOR_DEL_AVANCE_A_MANO).toBe(0.25)
    expect(avanceDeLaBroca(9, true)).toBe(9)
    expect(avanceDeLaBroca(9, false)).toBe(2.25)
  })

  it('lo que se dice a mano no da por ocurrido lo que la escena no simula', () => {
    expect(textoAMano()).toMatch(/a un cuarto/)
    expect(textoAMano()).toMatch(/«Broca en el motor»/)
    // La broca a mano va igual de recta que montada: la desviación se dice del quirófano, no de esta perforación.
    expect(textoAMano()).not.toMatch(/se tuerce más/)
    expect(textoAMano()).toMatch(/En el quirófano/)
  })
})

describe('las partes blandas', () => {
  it('la broca que cruza la piel cerrada sin protección avisa; con la camisa o la guía roscada, no', () => {
    const aviso = avisoDeLasPartesBlandas({ cruzaLaPiel: true, proteccion: null })
    expect(aviso).toMatch(/piel cerrada, sin camisa/)
    expect(aviso).toMatch(/enrolla y arranca/)
    expect(aviso).toMatch(/incisión punzante.*trocar.*camisa/)
    expect(avisoDeLasPartesBlandas({ cruzaLaPiel: true, proteccion: 'camisa' })).toBeNull()
    expect(avisoDeLasPartesBlandas({ cruzaLaPiel: true, proteccion: 'guia-roscada' })).toBeNull()
  })

  it('en abierto no hay nada que enrollar, y la aguja de Kirschner, lisa y fina, no avisa', () => {
    expect(avisoDeLasPartesBlandas({ cruzaLaPiel: false, proteccion: null })).toBeNull()
    expect(avisoDeLasPartesBlandas({ cruzaLaPiel: true, proteccion: null, alambre: true })).toBeNull()
  })

  it('al terminar, lo que protegió se dice solo si había piel que cruzar', () => {
    expect(textoDeLaProteccion('camisa', true)).toBe('Por la camisa: la broca no tocó las partes blandas.')
    expect(textoDeLaProteccion('guia-roscada', true)).toMatch(/guía roscada apartó las partes blandas/)
    expect(textoDeLaProteccion('camisa', false)).toBeNull()
    expect(textoDeLaProteccion(null, true)).toBeNull()
  })
})

describe('poner la camisa', () => {
  it('sobre el hueso y a través de la piel cerrada; si no, por qué no', () => {
    expect(avisoAlPonerLaCamisa({ sobreElHueso: true, cruzaLaPiel: true })).toBeNull()
    expect(avisoAlPonerLaCamisa({ sobreElHueso: false, cruzaLaPiel: false })).toMatch(/Apunte al hueso/)
    expect(avisoAlPonerLaCamisa({ sobreElHueso: true, cruzaLaPiel: false })).toMatch(/herida está abierta.*no hace falta/)
  })

  it('lo que se dice al ponerla: el tejido apartado, en mm enteros, y que la broca va por ella', () => {
    expect(textoDeLaCamisaPuesta(21.24)).toBe(
      'Incisión punzante y trocar: la camisa bajó hasta el hueso apartando el tejido (21 mm de partes blandas). Trocar retirado: ahora la broca, por la camisa.',
    )
    expect(textoDeLaCamisaPuesta(null)).not.toMatch(/mm de partes blandas/)
    expect(textoDeLaCamisaPuesta(Number.NaN)).not.toMatch(/mm de partes blandas/)
  })
})

describe('el cableado en el lienzo, la consola y la sonda', () => {
  const lienzo = leer('src/components/simulador/LienzoQuirurgico.tsx')
  const consola = leer('src/components/simulador/ConsolaQuirurgica.tsx')
  const sonda = leer('src/components/simulador/sondaDelLienzo.ts')

  it('la piel hasta el hueso cuenta la piel apagada y no la abierta', () => {
    const piel = lienzo.slice(lienzo.indexOf('const pielHastaElHueso = ('), lienzo.indexOf('const porLaCamisa = '))
    // Por el rol, no por lo que se ve: `mallasConRol` deja fuera lo apagado.
    expect(piel).toContain("const esPiel = new Set(ultimas.current.piezas.filter((p) => p.rol === 'piel').map((p) => p.nodo))")
    expect(piel).not.toContain('.visible')
    expect(piel).toContain('const r = new THREE.Raycaster(desde, salida.clone().negate(), 0, lejos - 0.5 * unidadesPorMm)')
  })

  it('un clic con la camisa la pone; la broca entra por ella, avisa sin ella y a mano avanza a un cuarto', () => {
    expect(lienzo).toContain('if (ultimas.current.instrumento?.camisa) {\n          ponerLaCamisa()')
    const poner = lienzo.slice(lienzo.indexOf('const ponerLaCamisa = () => {'), lienzo.indexOf('const trayectoriaDeBroca = ('))
    expect(poner).toContain('const aviso = avisoAlPonerLaCamisa({ sobreElHueso: true, cruzaLaPiel: tejidoMm !== null })')
    expect(poner).toContain("if (/^trocar|collarin_trocar/.test(o.name)) o.visible = false")
    expect(poner).toContain("modelo.name = 'camisa-puesta'")
    const empezar = lienzo.slice(lienzo.indexOf('const empezarPerforacion = '), lienzo.indexOf('const avisarDeLoQueAtraviesa = '))
    // Desde P-017 E13 la trayectoria se rehace si la placa sin sujetar se corre al morder la broca: las dos van por la camisa.
    expect(empezar).toContain('let t = porLaCamisa(trayectoriaDeBroca(golpe))')
    expect(empezar).toContain('if (corrido) t = porLaCamisa(trayectoriaDeBroca({ ...golpe, point: golpe.point.clone().add(corrido) }))')
    // Desde P-017 E10 también protege la camisa del arco, por la que va la broca en un orificio proximal del clavo.
    expect(empezar).toContain("const proteccion: Proteccion = t.porLaCamisa || t.orificio?.guiado ? 'camisa' : t.conGuiaRoscada ? 'guia-roscada' : null")
    expect(empezar).toContain("if (sinCamisa) ultimas.current.alGesto?.(sinCamisa, 'atencion')")
    expect(empezar).toContain('avanceMmPorSegundo: avanceDeLaBroca(config.avanceMmPorSegundo, !aMano)')
  })

  it('la camisa sale con la broca que pasó por ella, y con la placa que se quita', () => {
    expect(lienzo).toContain('if (p.porLaCamisa) quitarLaCamisa(taller.current)')
    expect(lienzo).toContain('if (taller.current.camisaPuesta?.agujero !== undefined) quitarLaCamisa(taller.current)')
  })

  it('el motor sigue a la broca, de perfil, y se reorienta al girar la cámara', () => {
    const reposar = lienzo.slice(lienzo.indexOf('const reposarElMotor = () => {'), lienzo.indexOf('const posarBroca = ('))
    expect(reposar).toContain('const visible = !!broca?.raiz.visible && montado && vaEnElMotor(perforando ? perforando.config : config)')
    // La regla de lo que sale de lado es común con el martillo (P-017 E9): `deLadoEnLaPantalla`.
    expect(reposar).toContain('deLadoEnLaPantalla(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), salida), salida, new THREE.Vector3(-1, 0, 0))')
    expect(lienzo).toContain('const hacia = new THREE.Vector3().crossVectors(vista, eje)')
    expect(reposar).toContain('largo - VASTAGO_EN_EL_ACOPLE_MM * unidadesPorMm')
    expect(lienzo).toContain("controles.addEventListener('change', reorientarElMotor)")
    expect(lienzo).toContain("controles.removeEventListener('change', reorientarElMotor)")
  })

  it('la consola: el interruptor del motor, las ayudas y lo que se anota al terminar', () => {
    expect(consola).toContain('motor: vaEnElMotor(queHace.perfora) ? { montado: brocaEnElMotor, url: urlDelMotorDeLaMesa } : null,')
    expect(consola).toContain('camisa: queHace.camisa,')
    expect(consola).toContain("else if (que?.perfora || que?.camisa) setModo('perforar')")
    expect(consola).toContain("{brocaEnElMotor ? 'Broca en el motor' : 'Broca en el motor (ahora a mano: avanza a un cuarto)'}")
    expect(consola).toContain('{bloqueDeLaCamisa}')
    expect(consola).toContain('{bloqueDelMotor}')
    // La línea de la perforación se arma fuera de la consola desde P-018 U4, para que en evaluación describa sin juzgar.
    expect(consola).toContain('const linea = lineaDeLaPerforacion(hecha, enPractica || editor !== undefined)')
    const linea = leer('src/lib/lineaDeLaPerforacion.ts')
    expect(linea).toContain("protegida ? ` ${protegida}` : ''\n  }${hecha.aMano ? ` ${textoAMano()}` : ''}`")
  })

  it('la sonda dice dónde está la camisa y si el motor y la broca se ven', () => {
    expect(sonda).toContain('camisa(): { punto: PuntoEnPantalla | null; tejidoMm: number | null; agujero: number | null; visible: boolean; trocarFuera: boolean } | null {')
    expect(sonda).toContain('brocaVisible: b.visible,')
    expect(sonda).toContain('acopleALaColaMm: r(acople.distanceTo(cola) * v.milimetrosPorUnidad),')
  })
})
