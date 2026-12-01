// El tornillo de tracción de 3,5 del peroné distal, perpendicular al trazo, con la técnica de la broca de deslizamiento:
// se mide el plano de la fractura sobre el hueso reducido (solo hueso, tres cámaras alrededor del foco), se calcula por
// dónde entra (cara anterior, fragmento proximal) y por dónde sale (cara posterior, fragmento distal) la recta de la
// normal que pasa por el centro del trazo, y se opera: trayectoria de dos clics, 3,5 hasta el trazo, 2,5 hasta la
// cortical lejana, avellanado, medida, machuelo y cortical de 3,5. Lo que dice la consola en cada gesto se guarda para
// comprobar que el tornillo comprime (registro: «comprime 1,0 mm»).
import { writeFileSync } from 'node:fs'
import { sonda, capa } from './utiles.mjs'
import { DISTAL, CAPAS } from './pcirugia.mjs'
import { camara, rayo, componentes, sumar, restar, por, punto, unidad, largo } from './plano.mjs'
import { elegir2 as elegir } from './elegir2.mjs'
import { pulsarRe, avisosRecientes, soltar } from './tornillos.mjs'
import { enLaMano } from './utiles2.mjs'

const PERONE = /Perone_derecho/
// Anclado al principio del nombre: suelto, «Perone» con /i casaba con «Retinaculo_peroneo_superior» y con «Peroneo_largo»,
// que la consola no cuenta como hueso (mallasDeHueso) y no tapan el clic, y el guion daba la salida por imposible.
const HUESO = /^(Perone|Tibia|Astragalo|Calcaneo|Escafoides|Cuboides|Cuneiforme|Metatarsiano|Falange)_/i
const r1 = (v) => v.map((q) => +q.toFixed(1))
const lejos = (pagina) => pagina.mouse.move(1910, 1910)

/** La cámara que hay ahora, sin saber a qué distancia se puso: la da el encuadre (en metros, 1 unidad = 1000 mm). */
export async function camaraActual(pagina) {
  const e = await sonda(pagina, 'encuadre')
  return camara(pagina, e.distancia * 1000)
}

async function enGiro(pagina, g, mm = 200, nodo = DISTAL, alto = 0.95) {
  await sonda(pagina, 'mirarAlrededor', nodo, alto, mm, g)
  await pagina.waitForTimeout(250)
  return camara(pagina, mm)
}

/**
 * El plano del trazo: en cada cámara, la cuadrícula de rayos que tocan peroné y el borde entre el fragmento proximal y el
 * distal, pasado a puntos 3D; el plano es el que mejor pasa por ellos. Con las capas apagadas: el rayo tiene que ver el
 * hueso. A 230° el peroné queda detrás de la tibia y no aporta borde (ver-plano, 2026-12-01).
 */
export async function medirElPlano(pagina, { giros = [160, 180, 205], mm = 200 } = {}) {
  const borde = [], hueso = []
  for (const g of giros) {
    const c = await enGiro(pagina, g, mm)
    await lejos(pagina)
    await pagina.waitForTimeout(400)
    const paso = 8, R = 480
    const filas = await pagina.evaluate(([x0, y0, paso, R]) => {
      const s = window.__sondaDelLienzo, out = []
      for (let y = Math.round(y0 - R); y <= y0 + R; y += paso) for (let x = Math.round(x0 - R); x <= x0 + R; x += paso) {
        if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue
        const g = (s.golpesEn(x, y) || []).find((o) => /Perone_derecho/.test(o.nodo))
        if (g) out.push([x, y, g.nodo.includes('proximal') ? 'P' : 'D', g.distanciaMm])
      }
      return out
    }, [c.x0, c.y0, paso, R])
    const mapa = new Map(filas.map(([x, y, f, d]) => [`${x},${y}`, [f, d]]))
    for (const [k, [f, d]] of mapa) {
      const [x, y] = k.split(',').map(Number)
      if ((x / paso + y / paso) % 5 === 0) hueso.push(sumar(c.E, por(rayo(c, x, y), d)))
      for (const [dx, dy] of [[paso, 0], [0, paso]]) {
        const w = mapa.get(`${x + dx},${y + dy}`)
        if (!w || w[0] === f) continue
        // El borde está entre las dos celdas: su rayo, con la distancia del primer peroné que toca.
        const xm = x + dx / 2, ym = y + dy / 2
        const g3 = ((await sonda(pagina, 'golpesEn', xm, ym)) || []).find((o) => PERONE.test(o.nodo))
        if (g3) borde.push(sumar(c.E, por(rayo(c, xm, ym), g3.distanciaMm)))
      }
    }
  }
  if (borde.length < 30) throw new Error(`el borde del trazo tiene ${borde.length} puntos: no se ve la fractura`)
  const pl = componentes(borde), ej = componentes(hueso)
  const normal = pl.ejes[2].v, eje = ej.ejes[0].v
  const residuo = borde.map((p) => Math.abs(punto(restar(p, pl.m), normal)))
  const medio = residuo.reduce((a, b) => a + b, 0) / residuo.length
  if (medio > 0.6) throw new Error(`el trazo no es un plano: ${medio.toFixed(2)} mm de media`)
  return { centro: pl.m, normal, eje, puntos: borde.length, residuoMm: medio, conElEje: 90 - (Math.acos(Math.abs(punto(normal, eje))) * 180) / Math.PI }
}

/**
 * Por dónde entra y sale la recta de la normal que pasa por el centro del trazo. El centro sale de cuatro rayos —lateral,
 * medial, anterior y posterior—, primero el mediolateral y después el anteroposterior por ese centro, dos vueltas: medido
 * en el borde lateral, el peroné salía con la mitad de grosor. Cada borde se busca recorriendo la recta en pasos de 0,25 mm
 * y mirando, desde delante o desde detrás, cuándo el punto queda delante de la primera superficie de peroné.
 */
export async function entradaYSalida(pagina, plano, { mm = 200 } = {}) {
  let n = unidad(plano.normal)
  if (n[2] < 0) n = por(n, -1) // hacia delante: se entra por la cara anterior
  const M = plano.centro
  const primero = async (c, P) => {
    const p = await sonda(pagina, 'pantallaDe', ...P)
    const h = ((await sonda(pagina, 'golpesEn', p.x, p.y)) || []).find((o) => PERONE.test(o.nodo))
    return { p, h, d: largo(restar(P, c.E)) }
  }
  const superficie = async (g, P) => {
    const c = await enGiro(pagina, g, mm)
    const { h, p } = await primero(c, P)
    if (!h) throw new Error(`sin peroné desde ${g}° en ${JSON.stringify(p)}`)
    return sumar(c.E, por(rayo(c, p.x, p.y), h.distanciaMm))
  }
  let Xc = M[0], Zc = M[2]
  let lat, med, ant, pos
  for (let vuelta = 0; vuelta < 2; vuelta++) {
    lat = await superficie(180, [Xc, M[1], Zc]); med = await superficie(0, [Xc, M[1], Zc])
    Xc = (lat[0] + med[0]) / 2
    ant = await superficie(270, [Xc, M[1], Zc]); pos = await superficie(90, [Xc, M[1], Zc])
    Zc = (ant[2] + pos[2]) / 2
  }
  const Q = [Xc, M[1] - (n[0] * (Xc - M[0]) + n[2] * (Zc - M[2])) / n[1], Zc]
  const borde = async (g, signo) => {
    const c = await enGiro(pagina, g, mm)
    let ultimo = 0
    for (let s = 0; Math.abs(s) <= 30; s += 0.25 * signo) {
      const { h, d } = await primero(c, sumar(Q, por(n, s)))
      if (!h || d < h.distanciaMm - 0.05) return ultimo
      ultimo = s
    }
    throw new Error('la recta no sale del hueso en 30 mm')
  }
  const sE = await borde(270, 1), sS = await borde(90, -1)
  const eje = unidad(plano.eje)
  return {
    Q, n, entrada: sumar(Q, por(n, sE)), salida: sumar(Q, por(n, sS)),
    alTrazoMm: sE, largoMm: sE - sS,
    anchoMm: med[0] - lat[0], gruesoMm: ant[2] - pos[2],
    conElEje: (Math.acos(Math.abs(punto(n, eje))) * 180) / Math.PI,
  }
}

/**
 * Si un clic en ese punto daría en él: que el primer hueso visible del rayo sea peroné y esté a menos de 0,6 mm del punto.
 * Es lo que hace `huesoBajoElCursor` del lienzo, salvo el paño y el colchón, que no salen en `golpesEn`.
 */
export async function seDaEn(pagina, P) {
  const c = await camaraActual(pagina)
  const p = await sonda(pagina, 'pantallaDe', ...P)
  if (!p || p.x < 5 || p.y < 5 || p.x > 1915 || p.y > 1915) return { ok: false, p, por: 'fuera de la pantalla' }
  const h = ((await sonda(pagina, 'golpesEn', p.x, p.y)) || []).find((o) => o.visible && HUESO.test(o.nodo))
  const error = h ? h.distanciaMm - largo(restar(P, c.E)) : null
  return { ok: !!h && PERONE.test(h.nodo) && Math.abs(error) < 0.6, p, hueso: h?.nodo, error }
}

export const rotulo = (pagina) => pagina.evaluate(() => document.querySelector('div.consola-lienzo-lectura')?.textContent?.replace(/\s+/g, ' ').trim() ?? '')
const estado = (pagina) => pagina.evaluate(() => [...document.querySelectorAll('[role=status]')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | '))
export const mm = (texto, re) => { const m = texto.match(re); return m ? Number(m[1].replace(',', '.')) : null }
// La profundidad del rótulo: «… con el eje del hueso · 8,0 mm» la broca; «… por la trayectoria · 8,0 mm» el machuelo.
const PROFUNDIDAD = /(?:con el eje del hueso|por la trayectoria) · (\d+,\d) mm/

async function clic(pagina, p, espera = 300) {
  await pagina.mouse.move(p.x, p.y); await pagina.waitForTimeout(espera)
  await pagina.mouse.down(); await pagina.mouse.up()
}

/**
 * Mete lo que hay en la mano por la trayectoria: un clic corto sobre el hueso lo pone en la entrada y el arrastre derecho
 * hacia arriba lo mete, 0,5 mm cada 10 px, hasta que `basta(rótulo, profundidad)`. Si el cursor llega arriba de la
 * pantalla, suelta y vuelve a tomar desde el punto: lo metido se queda.
 */
export async function meter(pagina, p, basta, { alCuadro = async () => {}, max = 140 } = {}) {
  await pagina.mouse.move(p.x, p.y); await pagina.waitForTimeout(300)
  await pagina.mouse.down(); await pagina.waitForTimeout(40); await pagina.mouse.up()
  await pagina.waitForTimeout(500)
  let texto = await rotulo(pagina), d = mm(texto, PROFUNDIDAD), k = 0
  if (d !== null && basta(texto, d)) return { k, d, texto }
  await pagina.mouse.down({ button: 'right' })
  let y = p.y
  for (k = 1; k <= max; k++) {
    if (y < 60) { await pagina.mouse.up({ button: 'right' }); y = p.y; await pagina.mouse.move(p.x, y); await pagina.mouse.down({ button: 'right' }) }
    y -= 10
    await pagina.mouse.move(p.x, y); await pagina.waitForTimeout(25)
    texto = await rotulo(pagina); d = mm(texto, PROFUNDIDAD)
    if (k % 2 === 0) await alCuadro()
    if (d !== null && basta(texto, d)) break
  }
  await pagina.mouse.up({ button: 'right' })
  return { k, d, texto }
}

/**
 * Toma un instrumento de la bandeja, salvo que ya esté en la mano: con la secuencia encadenada la consola pone la broca
 * siguiente sola, y pulsarla otra vez en la mesa no se sabe si la deja o la suelta.
 */
export async function tomar(pagina, familia, nombre) {
  if ((await enLaMano(pagina)).includes(nombre)) return 'ya en la mano'
  const ok = await elegir(pagina, familia, nombre)
  await pagina.waitForTimeout(700)
  const mano = await enLaMano(pagina)
  if (!ok || !mano.includes(nombre)) throw new Error(`no se pudo tomar ${nombre}: en la mano «${mano}»`)
  return mano
}

/** El «Largo del tornillo» del panel: un campo sin aria-label, rotulado por su <label>. */
export const largoDelTornillo = (pagina) => pagina.evaluate(() => {
  const l = [...document.querySelectorAll('label.consola-campo-numerico-etiqueta')].find((x) => x.textContent.trim() === 'Largo del tornillo')
  const i = l && document.getElementById(l.htmlFor)
  return i ? Number(i.value.replace(',', '.')) : null
})

/** Lo lleva a `objetivo` con sus botones − y +, de a un paso de la serie: escribir en el campo pide foco y Enter. */
export async function ajustarElLargo(pagina, objetivo) {
  for (let k = 0; k < 40; k++) {
    const v = await largoDelTornillo(pagina)
    if (v === null || v === objetivo) return v
    const b = v > objetivo ? 'Menos: Largo del tornillo' : 'Más: Largo del tornillo'
    const ok = await pagina.evaluate((b) => { const x = document.querySelector(`button[aria-label="${b}"]`); if (!x || x.disabled) return false; x.click(); return true }, b)
    if (!ok) return v
    await pagina.waitForTimeout(150)
  }
  return largoDelTornillo(pagina)
}

/** Elige el diámetro en «Diámetro del tornillo» (valores '3.5', '4'…). Va después de coger el tornillo: cogerlo lo repone. */
export const elegirDiametro = (pagina, valor) => pagina.evaluate((valor) => {
  const s = document.querySelector('select[aria-label="Diámetro del tornillo"]')
  if (!s) return 'sin selector'
  if (s.value !== valor) {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, valor)
    s.dispatchEvent(new Event('change', { bubbles: true }))
  }
  return s.value
}, valor)

export const retirar = async (pagina) => {
  const r = await pulsarRe(pagina, '^Retirar$')
  if (r.startsWith('sin')) await pagina.keyboard.press('Escape')
  await pagina.waitForTimeout(500)
}

/**
 * La fase entera. `vista` pone la cámara de la toma; `t` es la toma (nuevaToma). Devuelve lo dicho en cada gesto.
 * GIROS_SALIDA: desde dónde se pincha la salida, que mira al colchón y desde arriba no se ve.
 */
export async function operarLaTraccion({ pagina, S, t, vista }) {
  const dicho = {}
  // 1. Medir, con las capas apagadas y sin la piel translúcida, que no tapa pero cambia lo que se pinta.
  for (const cp of CAPAS) await capa(pagina, cp, false)
  const plano = await medirElPlano(pagina)
  const r = await entradaYSalida(pagina, plano)
  dicho.plano = { conElEje: +plano.conElEje.toFixed(1), puntos: plano.puntos, residuoMm: +plano.residuoMm.toFixed(2) }
  dicho.recta = { entrada: r1(r.entrada), salida: r1(r.salida), alTrazoMm: r.alTrazoMm, largoMm: r.largoMm, anchoMm: +r.anchoMm.toFixed(1), gruesoMm: +r.gruesoMm.toFixed(1), conElEje: +r.conElEje.toFixed(1) }
  console.log('  trazo a', dicho.plano.conElEje, '° del eje;', JSON.stringify(dicho.recta))
  writeFileSync(`${S}/tornillo-traccion.json`, JSON.stringify({ plano, ...r }, null, 1))
  for (const cp of CAPAS) await capa(pagina, cp, true)

  // 2. La trayectoria: entrada desde la vista de la toma; salida desde abajo y de lado, sin el paño, que tapa el rayo.
  dicho.broca35 = await tomar(pagina, 'Brocas y guías', 'Broca AO 3,5 mm')
  // Una trayectoria a medio marcar (un ensayo que se cortó tras la entrada) deja el botón en «Cancelar» y la entrada puesta:
  // el clic siguiente sería la salida. Se cancela antes de empezar.
  dicho.cancelada = await pagina.evaluate(() => {
    const b = [...document.querySelectorAll('.consola-instrumento-acciones button')].find((x) => x.textContent.trim() === 'Cancelar' && /trayectoria|Entrada marcada|donde entra el tornillo/.test(x.closest('.consola-instrumento-acciones')?.previousElementSibling?.textContent ?? ''))
    if (!b) return false
    b.click()
    return true
  })
  if (dicho.cancelada) await pagina.waitForTimeout(500)
  dicho.marcar = await pulsarRe(pagina, '^Marcar (la|otra) trayectoria$')
  await pagina.waitForTimeout(500)
  await vista()
  await lejos(pagina)
  await pagina.waitForTimeout(600)
  const e = await seDaEn(pagina, r.entrada)
  console.log('  entrada en pantalla', JSON.stringify(e))
  if (!e.ok) throw new Error('la entrada no es el primer hueso que se ve desde la vista de la toma')
  await clic(pagina, e.p)
  await pagina.waitForTimeout(800)
  dicho.entradaMarcada = await rotulo(pagina)
  await capa(pagina, 'Paño', false)
  let marcada = null
  for (const [g, d] of (process.env.GIROS_SALIDA ?? '165:200,175:200,155:200,145:200,165:120').split(',').map((x) => x.split(':').map(Number))) {
    await enGiro(pagina, g, d)
    await lejos(pagina)
    await pagina.waitForTimeout(500)
    const s = await seDaEn(pagina, r.salida)
    if (!s.ok) { console.log('  salida desde', g, d, 'no:', JSON.stringify(s)); continue }
    await clic(pagina, s.p)
    await pagina.waitForTimeout(900)
    const a = await avisosRecientes(pagina, 1)
    if (/^Trayectoria marcada/.test(a[0] ?? '')) { marcada = a[0]; console.log('  salida desde', g, d); break }
    console.log('  salida desde', g, d, 'sin marcar:', await rotulo(pagina), '|', a[0])
  }
  await capa(pagina, 'Paño', true)
  if (!marcada) throw new Error('no se pudo marcar la salida')
  dicho.trayectoria = marcada
  console.log('  ', marcada)
  await vista()
  await lejos(pagina)
  await pagina.waitForTimeout(800)
  const pE = (await seDaEn(pagina, r.entrada)).p
  const datos = { etapa: 'deslizamiento' }
  const cuadro = (extra = {}) => t.cuadro({ ...datos, ...extra })
  t.empezar('f6-traccion')
  await t.quieto(14, datos)

  // 3. El agujero de deslizamiento: la 3,5 hasta el trazo, sin pasar a la cortical lejana.
  const r35 = await meter(pagina, pE, (_, d) => d >= r.alTrazoMm, { alCuadro: cuadro })
  console.log('  3,5 hasta', r35.d, 'mm en', r35.k, 'pasos ·', r35.texto.slice(0, 120))
  await t.quieto(6, datos)
  await retirar(pagina)
  await lejos(pagina)
  dicho.deslizamiento = await avisosRecientes(pagina, 2)
  await t.quieto(8, datos)

  // 4. La de 2,5 por el mismo agujero, hasta la cortical lejana: lo que dice el rótulo antes de entrar es cuánto hueso cruza.
  datos.etapa = 'rosca'
  dicho.broca25 = await tomar(pagina, 'Brocas y guías', 'Broca AO 2,5')
  await pagina.mouse.move(pE.x, pE.y); await pagina.waitForTimeout(500)
  const apunta = await rotulo(pagina)
  const cruza = mm(apunta, /atravesaría (\d+(?:,\d)?) mm/) ?? r.largoMm
  console.log('  la 2,5 apunta:', apunta.slice(0, 160))
  const r25 = await meter(pagina, pE, (texto, d) => /en la cortical opuesta/.test(texto) || d >= cruza - 0.3, { alCuadro: cuadro })
  console.log('  2,5 hasta', r25.d, 'mm de', cruza, '·', r25.texto.slice(0, 120))
  await pagina.waitForTimeout(800)
  if (/Broca/.test(await rotulo(pagina))) await retirar(pagina)
  await lejos(pagina)
  dicho.rosca = await avisosRecientes(pagina, 2)
  await t.quieto(8, datos)

  // 5. El asiento de la cabeza con el avellanador, hasta su hombro.
  datos.etapa = 'avellanar'
  dicho.avellanador = await tomar(pagina, 'Brocas y guías', 'Avellanador 6,0')
  const rAv = await meter(pagina, pE, (texto) => /tallado/.test(texto), { alCuadro: cuadro, max: 30 })
  console.log('  avellanador', rAv.texto.slice(0, 120))
  await pagina.waitForTimeout(800)
  if (/Avellanador/.test(await rotulo(pagina))) await retirar(pagina)
  await lejos(pagina)
  dicho.asiento = await avisosRecientes(pagina, 1)
  await t.quieto(8, datos)

  // 6. La medida, desde el fondo del asiento.
  datos.etapa = 'medir'
  dicho.medidor = await tomar(pagina, 'Medidores', 'Medidor de profundidad')
  await clic(pagina, pE)
  await pagina.waitForTimeout(1200)
  await lejos(pagina)
  dicho.medida = await avisosRecientes(pagina, 1)
  const pide = mm(dicho.medida[0] ?? '', /Pida un tornillo de (\d+) mm/)
  console.log('  ', dicho.medida[0])
  if (!pide) throw new Error('el medidor no dio el largo')
  datos.largo = pide
  await t.quieto(14, datos)

  // 7. El machuelo de 3,5 hasta la cortical lejana.
  datos.etapa = 'machuelo'
  dicho.machuelo = await tomar(pagina, 'Brocas y guías', 'Machuelo 3,5')
  const rMa = await meter(pagina, pE, (texto) => /en la cortical opuesta/.test(texto), { alCuadro: cuadro })
  console.log('  machuelo', rMa.d, 'mm ·', rMa.texto.slice(0, 120))
  await pagina.waitForTimeout(800)
  if (/Machuelo/.test(await rotulo(pagina))) await retirar(pagina)
  await lejos(pagina)
  dicho.roscado = await avisosRecientes(pagina, 1)
  await t.quieto(8, datos)

  // 8. El cortical de 3,5 del largo medido: entra de una vez, apretado con el hexagonal.
  datos.etapa = 'tornillo'
  dicho.tornillo = await tomar(pagina, 'Tornillos', 'Tornillo cortical 3,5')
  dicho.diametro = await elegirDiametro(pagina, '3.5')
  await pagina.waitForTimeout(400)
  if ((await largoDelTornillo(pagina)) !== pide) await ajustarElLargo(pagina, pide)
  dicho.largoPuesto = await largoDelTornillo(pagina)
  console.log('  diámetro', dicho.diametro, 'largo', dicho.largoPuesto, 'pide', pide)
  await clic(pagina, pE)
  await pagina.waitForTimeout(1500)
  await lejos(pagina)
  dicho.puesto = await avisosRecientes(pagina, 1)
  console.log('  ', dicho.puesto[0])
  const comprime = mm(dicho.puesto[0] ?? '', /comprime (\d+,\d) mm/)
  if (!/por la trayectoria: bicortical/.test(dicho.puesto[0] ?? '') || !comprime) throw new Error('el tornillo de tracción no quedó bicortical comprimiendo')
  datos.comprime = comprime
  await t.quieto(20, datos)
  await soltar(pagina)
  t.terminar()
  // La línea amarilla de la trayectoria se dibuja encima de todo: fuera, que el tornillo ya está puesto.
  dicho.borrar = await pulsarRe(pagina, '^Borrar la trayectoria$')
  await pagina.waitForTimeout(600)
  dicho.tornillos = await sonda(pagina, 'tornillos')
  console.log('  tornillos puestos', JSON.stringify(dicho.tornillos.map((x) => [x.id, x.largoMm, x.bicortical])))
  writeFileSync(`${S}/traccion-dicho.json`, JSON.stringify(dicho, null, 1))
  return dicho
}
