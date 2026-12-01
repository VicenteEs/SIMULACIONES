// La cirugía entera del caso 2833 para los videos de noviembre: apertura en la sala, la fractura sola, abordaje medial
// (piel, Farabeuf, fascia), reducción con la pinza, periostio, DCP 3,5 de 8 agujeros recta y centrada, seis tornillos
// por la guía (uno de carga), las radiografías de antes y de después y la vuelta final. GRABAR=1 guarda los cuadros.
// HASTA=<fase> corta ahí (para ensayar por tramos); DESDE=<fase> con SEGUIR=1 retoma el recorrido guardado.
import { writeFileSync } from 'node:fs'
import { vista, enLaMano, coger, suave, cuadrada } from './utiles2.mjs'
import { sonda, capa } from './utiles.mjs'
import { elegir } from './elegir.mjs'
import {
  preparar, seguir, nuevaToma, lineaDeLaTibia, incisionSobreElFoco, lecturas, retirarPinza, elegirMovimiento, dondeSeVe, viajar,
  DISTAL, GIRO, CAPAS, franjaDeHueso,
} from './cirugia.mjs'
import { pulsarTexto } from './e3.mjs'
import { ponerMirar, pabellon } from './e4.mjs'
import { elegirPlaca } from './e8.mjs'
import { enderezarLaPlaca } from './e11.mjs'
import { radiografia, apagarEscopia } from './e13.mjs'
import { centrarPlaca } from './centrarPlaca.mjs'
import { tornillo, soltar, avisosRecientes, pulsarRe } from './tornillos.mjs'

const capas = async (pagina, si) => { for (const c of CAPAS) await capa(pagina, c, si) }
const translucida = (pagina, si) => capa(pagina, 'Piel translúcida', si)
const vistaCirugia = async (pagina, mm = 420, g = GIRO, alto = 0.95) => {
  await sonda(pagina, 'mirarAlrededor', DISTAL, alto, mm, g)
  await pagina.waitForTimeout(400)
}
const deVueltaDePie = async (pagina) => {
  await pulsarTexto(pagina, 'De pie')
  await pagina.waitForTimeout(700)
  await vistaCirugia(pagina)
}
const centroDeLaPlaca = (ag) => ({ x: Math.round(ag.reduce((s, p) => s + p.x, 0) / ag.length), y: Math.round(ag.reduce((s, p) => s + p.y, 0) / ag.length) })
const lejos = (pagina) => pagina.mouse.move(1910, 1910)
const costo = (l) => (l.Desplazamiento?.num ?? 99) + (l['Angulación']?.num ?? 99) + (l['Diástasis']?.num ?? 99)

/** Quita un instrumento puesto desde su fila «en uso» (los Farabeuf antes de la vuelta final). */
const retirarFila = (pagina, src, botonSrc) => pagina.evaluate(async ([src, botonSrc]) => {
  const re = new RegExp(src), rb = new RegExp(botonSrc)
  const fila = [...document.querySelectorAll('button.barra-instrumental-en-uso-fila')].find((b) => re.test(b.textContent))
  if (!fila) return 'no hay'
  if (fila.getAttribute('aria-expanded') !== 'true') { fila.click(); await new Promise((r) => setTimeout(r, 400)) }
  const b = [...document.querySelectorAll('button, [role=menuitem]')].find((x) => rb.test(x.textContent.replace(/\s+/g, ' ').trim()))
  if (!b) return 'sin botón; hay: ' + [...document.querySelectorAll('.barra-instrumental-en-uso button')].map((x) => x.textContent.trim()).join(' | ').slice(0, 300)
  b.click(); return 'ok ' + b.textContent.trim()
}, [src, botonSrc])

/**
 * Baja el Farabeuf número k de la piel a la fascia, desde su menú «en uso» («Profundizar: a la fascia»). Sin esto los
 * separadores sostienen solo la piel, la fascia cortada se queda en una rendija de 4 mm y el hueso no se ve: en la primera
 * pasada el periostótomo no encontró hueso y la placa se asentó sobre la fascia, a 9 mm de la tibia.
 */
const profundizar = (pagina, k) => pagina.evaluate(async (k) => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms))
  const filas = [...document.querySelectorAll('button.barra-instrumental-en-uso-fila')].filter((b) => /Farabeuf/.test(b.textContent))
  const f = filas[k]
  if (!f) return 'no hay fila ' + k
  for (const o of filas) if (o !== f && o.getAttribute('aria-expanded') === 'true') { o.click(); await espera(300) }
  if (f.getAttribute('aria-expanded') !== 'true') { f.click(); await espera(400) }
  const b = [...document.querySelectorAll('[role=menu] button, [role=menu] [role=menuitem]')].find((x) => /^Profundizar/.test(x.textContent.trim()))
  if (!b) return 'sin «Profundizar»'
  const t = b.textContent.trim(); b.click(); await espera(300); return t
}, k)

async function radiografias(c, cuando) {
  const { pagina, contexto, S } = c
  for (const [p, z, s] of [['AP', 1, 0], ['Lateral', 1, 0], ['AP', 2, 2], ['Lateral', 2, 2]]) {
    const r = await radiografia(pagina, contexto, S, p, z, `${cuando}-${p}-${z}`, { subir: s })
    console.log('  escopia', cuando, p, z, r[2]?.slice(0, 40))
  }
  console.log('  ', await apagarEscopia(pagina))
  c.cdp = await cuadrada(pagina, contexto)
  await pagina.waitForTimeout(800)
}

// ---------------------------------------------------------------------------------------------------------- fases

async function antes(c) {
  await radiografias(c, 'antes')
}

async function apertura(c) {
  // La sala desde arriba en diagonal, detrás de la arsenalera y su mesa, y un solo movimiento de grúa hasta la pierna.
  // Se graba en supino (la sala derecha); el vertical gira 90° en el montaje para acabar en la vista de pie.
  const { pagina, t } = c
  console.log('  pabellón', await pabellon(pagina))
  await capas(pagina, true)
  await translucida(pagina, false)
  await pulsarTexto(pagina, 'Supino')
  await pagina.waitForTimeout(1500)
  await sonda(pagina, 'mirarAlrededor', DISTAL, 0.95, 3500, 200)
  await pagina.waitForTimeout(2500)
  t.empezar('a-apertura')
  await t.quieto(24)
  await viajar(pagina, t, [0.95, 3500, 200], [0.95, 420, GIRO], 180)
  await t.quieto(12)
  t.terminar()
  await deVueltaDePie(pagina)
  t.empezar('a-depie')
  await t.quieto(1)
  t.terminar()
}

async function fractura(c) {
  const { pagina, t } = c
  await deVueltaDePie(pagina)
  await capas(pagina, false)
  await pagina.waitForTimeout(800)
  const l = await lecturas(pagina)
  console.log('  lecturas', JSON.stringify(Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v.v]))))
  t.empezar('f1-fractura')
  for (let k = 0; k <= 150; k++) {
    await sonda(pagina, 'mirarAlrededor', DISTAL, 0.95, 300 - 40 * suave(k / 150), 235 + 95 * suave(k / 150))
    await t.cuadro(l)
  }
  t.terminar()
  await capas(pagina, true)
  await vistaCirugia(pagina)
}

async function incision(c) {
  const { pagina, t, S } = c
  await vistaCirugia(pagina)
  await elegir(pagina, 'Corte', 'Bisturí de piel')
  await pulsarRe(pagina, '^Mano alzada$')
  await lejos(pagina)
  const linea = await lineaDeLaTibia(pagina)
  const inc = incisionSobreElFoco(linea, 840)
  const bajar = Number(process.env.BAJAR ?? 50)
  for (const k of ['y0', 'y1']) inc[k] += bajar
  inc.foco.y += bajar
  writeFileSync(`${S}/plan-incision.json`, JSON.stringify(inc))
  t.empezar('f2-piel')
  await t.quieto(20)
  await translucida(pagina, true)
  await pagina.waitForTimeout(600)
  await t.quieto(45, { foco: inc.foco })
  t.terminar()
  t.empezar('f2-incision')
  await pagina.mouse.move(inc.x0, inc.y0)
  await pagina.mouse.down()
  for (let k = 1; k <= 50; k++) {
    const s = suave(k / 50)
    await pagina.mouse.move(inc.x0 + (inc.x1 - inc.x0) * s, inc.y0 + (inc.y1 - inc.y0) * s)
    await t.cuadro()
  }
  await pagina.mouse.up()
  await pagina.waitForTimeout(800)
  await lejos(pagina)
  await t.quieto(10)
  await translucida(pagina, false)
  await pagina.waitForTimeout(600)
  await t.quieto(20)
  t.terminar()
  console.log('  heridas', JSON.stringify((await sonda(pagina, 'heridas')).map((h) => [h.capa, Math.round(h.aberturaMm)])))
  console.log('  ', await pulsarRe(pagina, '^Aplicar paso$'))
  await pagina.waitForTimeout(2500)
  console.log('  avisos', await avisosRecientes(pagina, 2))
}

async function separadores(c) {
  const { pagina, t } = c
  await deVueltaDePie(pagina)
  await elegir(pagina, 'Separadores', 'Separador de Farabeuf')
  await pagina.waitForTimeout(600)
  t.empezar('f3-separadores')
  await t.quieto(6)
  for (const lado of ['menos', 'mas']) {
    const p = (await sonda(pagina, 'labiosEnPantalla', 'piel', 0.5))[lado]
    await pagina.mouse.move(p.x, p.y); await pagina.waitForTimeout(250)
    await pagina.mouse.down(); await pagina.mouse.up()
    await pagina.waitForTimeout(600)
    await t.quieto(4)
    await pagina.mouse.down({ button: 'right' })
    for (let k = 1; k <= 18; k++) { await pagina.mouse.move(p.x, p.y - 120 * suave(k / 18)); await t.cuadro() }
    await pagina.mouse.up({ button: 'right' })
    await pagina.waitForTimeout(400)
    await t.quieto(4)
  }
  await soltar(pagina)
  await lejos(pagina)
  await pagina.waitForTimeout(600)
  await t.quieto(15)
  t.terminar()
  console.log('  separadores', JSON.stringify((await sonda(pagina, 'separadores')).map((s) => [s.lado, Math.round(s.aperturaMm ?? -1)])))
}

async function fascia(c) {
  // La fascia crural por el mismo trazo, con el bisturí profundo, entre los labios ya separados.
  const { pagina, t } = c
  await vistaCirugia(pagina)
  await translucida(pagina, false)
  await elegir(pagina, 'Corte', 'Bisturí profundo')
  await pulsarRe(pagina, '^Mano alzada$')
  const [a, b] = [await sonda(pagina, 'enLaIncision', 'piel', 0.12), await sonda(pagina, 'enLaIncision', 'piel', 0.88)]
  t.empezar('f4-fascia')
  await t.quieto(8)
  await pagina.mouse.move(a.x, a.y); await pagina.mouse.down()
  for (let k = 1; k <= 40; k++) { const s = suave(k / 40); await pagina.mouse.move(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s); await t.cuadro() }
  await pagina.mouse.up()
  await pagina.waitForTimeout(1500)
  await soltar(pagina)
  await lejos(pagina)
  await t.quieto(12)
  // Cada Farabeuf baja a la fascia y la aparta: de la rendija del corte a la tibia descubierta.
  for (let k = 0; k < 2; k++) {
    console.log('  ', await profundizar(pagina, k))
    await lejos(pagina)
    await t.quieto(14)
  }
  await t.quieto(16)
  t.terminar()
  console.log('  separadores', JSON.stringify((await sonda(pagina, 'separadores')).map((s) => [s.lado, s.plano, Math.round(s.aperturaMm ?? -1)])))
  console.log('  avisos', await avisosRecientes(pagina, 2))
  console.log('  heridas', JSON.stringify((await sonda(pagina, 'heridas')).map((h) => [h.capa, h.malla, Math.round(h.aberturaMm)])))
}

async function reduccion(c) {
  // La pinza de puntas en el fragmento distal y la reducción por ejes, tecla a tecla, con la piel translúcida para que
  // se vea moverse el hueso entero. Cada tecla vale si baja su medida sin empeorar el total.
  const { pagina, t } = c
  await vistaCirugia(pagina)
  await retirarPinza(pagina)
  console.log('  ', await coger(pagina, 'Pinzas de reducción', 'Pinza de reduccion con puntas', elegir))
  await pagina.waitForTimeout(600)
  let l = await lecturas(pagina)
  await translucida(pagina, false)
  await pagina.waitForTimeout(500)
  const p = await dondeSeVe(pagina, /fragmento_distal/, 24)
  console.log('  distal se ve en', JSON.stringify(p))
  await pagina.mouse.move(p.x, p.y); await pagina.waitForTimeout(300)
  await pagina.mouse.down(); await pagina.mouse.up()
  await pagina.waitForTimeout(1200)
  await lejos(pagina)
  await translucida(pagina, true)
  await pagina.waitForTimeout(700)
  t.empezar('f5-reduccion')
  await t.quieto(20, l)
  const movimientos = [
    ['Angular', 'Coronal', 'Angulación'], ['Angular', 'Sagital', 'Angulación'], ['Rotar', null, 'Angulación'],
    ['Trasladar', 'Axial', 'Diástasis'], ['Trasladar', 'Coronal', 'Desplazamiento'], ['Trasladar', 'Sagital', 'Desplazamiento'],
  ]
  // De a pocas teclas por movimiento y en rueda: angular sola corre el fragmento (gira alrededor de la pinza), y si se
  // la deja seguir el desplazamiento sube de 6 a 16 mm antes de bajar. Con tandas de tres, la traslación que viene
  // detrás recoge lo que la angulación corrió, y las tres lecturas bajan juntas, como se reduce de verdad.
  const LOTE = 3
  const sentido = {}
  let teclas = 0, vueltas = 0, alguno = true
  while (alguno && vueltas < 40) {
    alguno = false; vueltas++
    for (const [a, e, medida] of movimientos) {
      if ((l[medida]?.num ?? 0) < 0.05) continue
      const r = await elegirMovimiento(pagina, a, e)
      if (!r.startsWith('ok')) { console.log('  ', r.slice(0, 200)); continue }
      await pagina.waitForTimeout(200)
      const finos = (l[medida]?.num ?? 0) > 1.2 ? [false, true] : [true]
      let hechas = 0
      for (const fino of finos) {
        if (hechas) break
        const clave = a + (e || '') + fino
        const orden = sentido[clave] === 'ArrowLeft' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft']
        for (const tecla of orden) {
          const combo = (fino ? 'Shift+' : '') + tecla
          let k = 0
          while (k < LOTE) {
            await pagina.keyboard.press(combo)
            await pagina.waitForTimeout(90)
            const n = await lecturas(pagina)
            if ((n[medida]?.num ?? 99) < (l[medida]?.num ?? 99) - 0.05 && costo(n) <= costo(l) + 0.25) { k++; teclas++; l = n; await t.cuadro(l, fino ? 1 : 2); continue }
            await pagina.keyboard.press((fino ? 'Shift+' : '') + (tecla === 'ArrowRight' ? 'ArrowLeft' : 'ArrowRight'))
            await pagina.waitForTimeout(90)
            break
          }
          if (k) { sentido[clave] = tecla; hechas += k; alguno = true; break }
        }
      }
    }
  }
  console.log('  vueltas', vueltas)
  await pagina.keyboard.press('Escape')
  await t.quieto(25, l)
  t.terminar()
  console.log('  teclas', teclas, 'después', JSON.stringify(Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v.v]))))
  console.log('  ', await pulsarRe(pagina, '^Aplicar paso$'))
  await pagina.waitForTimeout(2500)
  console.log('  avisos', await avisosRecientes(pagina, 2))
  c.reducida = l
}

async function periostio(c) {
  // El periostótomo de Lambotte, hoja de 14 mm, a lo largo de la cara donde irá la placa: lo que la placa cubre y no más.
  const { pagina, t } = c
  await deVueltaDePie(pagina)
  // La franja se busca con la piel opaca, como se probó; la translúcida vuelve para la toma.
  await translucida(pagina, false)
  console.log('  ', await elegir(pagina, 'Periostótomos', 'Periostótomo'), await enLaMano(pagina))
  await pagina.waitForTimeout(500)
  console.log('  hoja', await pagina.evaluate(() => {
    const s = document.querySelector('select[aria-label="Ancho de la hoja"]')
    if (!s) return 'sin selector'
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, String(Math.max(...[...s.options].map((o) => Number(o.value)))))
    s.dispatchEvent(new Event('change', { bubbles: true }))
    return s.value
  }))
  // Sobre el hueso que se ve en la herida, no sobre el trazo de la piel: en las puntas de la herida la fascia sigue
  // tapando la tibia y ahí el periostótomo no despega nada. 380 px son unos 120 mm a esta distancia: la placa (102 mm)
  // y un poco más.
  await lejos(pagina)
  const f = await franjaDeHueso(pagina)
  console.log('  franja de hueso', JSON.stringify(f))
  if (!f.a) throw new Error('el periostótomo no tiene hueso a la vista: ¿siguen los Farabeuf en la piel?')
  let { a, b } = f
  // Si una punta cae fuera del hueso (en la fascia de la punta de la herida), se acorta hacia el centro.
  for (let k = 0; k < 6; k++) {
    const va = ((await sonda(pagina, 'queSeVeEn', a.x, a.y)) || [])[0]?.nodo ?? '', vb = ((await sonda(pagina, 'queSeVeEn', b.x, b.y)) || [])[0]?.nodo ?? ''
    if (/Tibia/.test(va) && /Tibia/.test(vb)) break
    a = { x: a.x + (f.centro.x - a.x) * 0.15, y: a.y + (f.centro.y - a.y) * 0.15 }
    b = { x: b.x + (f.centro.x - b.x) * 0.15, y: b.y + (f.centro.y - b.y) * 0.15 }
  }
  console.log('  se ve en a', JSON.stringify((await sonda(pagina, 'queSeVeEn', a.x, a.y) || []).slice(0, 2).map((o) => o.nodo)))
  await translucida(pagina, true)
  await pagina.waitForTimeout(500)
  t.empezar('f6-periostio')
  await t.quieto(8)
  await pagina.mouse.move(a.x, a.y); await pagina.waitForTimeout(200)
  await pagina.mouse.down()
  for (let k = 1; k <= 36; k++) { const s = suave(k / 36); await pagina.mouse.move(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s); await pagina.waitForTimeout(20); await t.cuadro() }
  await pagina.mouse.up()
  await pagina.waitForTimeout(800)
  await lejos(pagina)
  await t.quieto(15)
  t.terminar()
  console.log('  avisos', await avisosRecientes(pagina, 2))
  console.log('  exposición', await pagina.evaluate(() => [...document.querySelectorAll('p[role=status]')].map((x) => x.textContent.trim()).filter((x) => /periostio|expuest|despeg/i.test(x)).slice(0, 2)))
  await soltar(pagina)
}

async function placa(c) {
  const { pagina, t } = c
  await vistaCirugia(pagina)
  console.log('  ', await elegirPlaca(pagina, 'Placa DCP 3,5 mm', 8))
  await pagina.waitForTimeout(800)
  await translucida(pagina, false)
  await pagina.waitForTimeout(500)
  const p = await dondeSeVe(pagina, /Tibia/, 20)
  console.log('  tibia en la herida', JSON.stringify(p))
  await translucida(pagina, true)
  await pagina.waitForTimeout(600)
  t.empezar('f7-placa')
  await t.quieto(10)
  await pagina.mouse.move(p.x, p.y); await pagina.waitForTimeout(300)
  await pagina.mouse.down(); await pagina.mouse.up()
  await pagina.waitForTimeout(2000)
  await lejos(pagina)
  let a = await sonda(pagina, 'asientoDeLaPlaca')
  console.log('  asiento', JSON.stringify(a))
  const trozos = (a) => Object.entries(a?.agujerosPorTrozo || {}).sort(([x], [y]) => (x < y ? -1 : 1)).map(([, v]) => v).join(' · ')
  const dato = async () => { const n = await sonda(pagina, 'asientoDeLaPlaca'); return { desvio: n?.desvioDelEjeGrados, trozos: trozos(n) } }
  await t.quieto(15, { desvio: a?.desvioDelEjeGrados, trozos: trozos(a) })
  a = await centrarPlaca(pagina, async () => t.cuadro(await dato(), 2))
  a = await enderezarLaPlaca(pagina, async () => t.cuadro(await dato(), 2))
  a = await sonda(pagina, 'asientoDeLaPlaca')
  console.log('  centrada y derecha', JSON.stringify(a))
  if (trozos(a) !== '4 · 4' || a.holguraMediaMm > 2.5) throw new Error('la placa no quedó centrada y asentada: ' + JSON.stringify(a))
  await t.quieto(10, { desvio: a?.desvioDelEjeGrados, trozos: trozos(a) })
  console.log('  ', await pulsarRe(pagina, '^Fijar la placa$'))
  await pagina.waitForTimeout(1500)
  await t.quieto(15, { desvio: a?.desvioDelEjeGrados, trozos: trozos(a), fijada: true })
  t.terminar()
  console.log('  asiento final', JSON.stringify(await sonda(pagina, 'asientoDeLaPlaca')))
  c.placa = { recta: centroDeLaPlaca(await sonda(pagina, 'agujerosDeLaPlaca')) }
  console.log('  avisos', await avisosRecientes(pagina, 2))
}

async function tornillos(c) {
  // Primero el neutro junto al foco en un fragmento, luego el de carga junto al foco en el otro (comprime), y el resto
  // neutros: tres por fragmento.
  const { pagina, t } = c
  await translucida(pagina, true)
  // 30° fuera de la cara medial: de frente, el motor de la broca viene derecho a la cámara y tapa la placa entera.
  await vistaCirugia(pagina, 380, GIRO + 30)
  c.placa = { ...(c.placa || {}), oblicua: centroDeLaPlaca(await sonda(pagina, 'agujerosDeLaPlaca')) }
  writeFileSync(`${c.S}/placa.json`, JSON.stringify(c.placa))
  const orden = [[4, 'Neutro', 'f8-t1'], [3, 'De carga', 'f8-t2'], [5, 'Neutro', 'f8-resto'], [7, 'Neutro', null], [2, 'Neutro', null], [0, 'Neutro', null]]
  let n = 0
  for (const [H, extremo, toma] of orden) {
    if (toma) { if (n) t.terminar(); t.empezar(toma) }
    n++
    const marca = { agujero: H + 1, extremo, n }
    const d = await tornillo(pagina, H, extremo, (etapa) => t.cuadro({ ...marca, etapa }), { quieto: (k, etapa) => t.quieto(k, { ...marca, etapa }) })
    const largo = (d.puesto.match(/(\d+) mm/) || [])[1]
    await t.quieto(8, { ...marca, etapa: 'listo', largo, comprime: /Comprime ([\d,]+) mm/.exec(d.apretado?.[0] ?? '')?.[1] ?? null })
    console.log('  agujero', H + 1, extremo, '·', d.medido?.[0]?.slice(0, 70), '·', d.apretado?.[0]?.slice(0, 160))
    c.dichos = [...(c.dichos || []), { agujero: H + 1, extremo, ...d }]
    writeFileSync(`${c.S}/dichos.json`, JSON.stringify(c.dichos, null, 1))
    const as = await sonda(pagina, 'asientoDeLaPlaca')
    console.log('  asiento', as.holguraMediaMm, 'mm', as.desvioDelEjeGrados, '°', as.contactoPct, '%')
    if (as.holguraMediaMm > 4) throw new Error('la placa se separó del hueso: ' + JSON.stringify(as))
  }
  await t.quieto(15)
  t.terminar()
  // El paso 3 pide una perforación de 2,5: con la broca en la mano se da por hecho.
  await elegir(pagina, 'Brocas y guías', 'Broca AO 2,5')
  await pagina.waitForTimeout(600)
  console.log('  ', await pulsarRe(pagina, '^Aplicar paso$'))
  await pagina.waitForTimeout(2500)
  console.log('  avisos', await avisosRecientes(pagina, 2))
  await soltar(pagina)
  console.log('  pinza', await retirarPinza(pagina))
  console.log('  tornillos', JSON.stringify((await sonda(pagina, 'tornillos')).map((x) => [x.id + 1, x.largoMm, x.bicortical, x.carga])))
}

async function despues(c) {
  for (let k = 0; k < 2; k++) console.log('  farabeuf', await retirarFila(c.pagina, 'Separador de Farabeuf', '^Retirar'))
  await radiografias(c, 'despues')
}

async function final(c) {
  // El hueso con su placa, sin nada encima: una vuelta entera. Antes, los Farabeuf fuera.
  const { pagina, t } = c
  await deVueltaDePie(pagina)
  await translucida(pagina, true)
  await pagina.waitForTimeout(600)
  t.empezar('f9-translucida')
  for (let k = 0; k <= 90; k++) { await sonda(pagina, 'mirarAlrededor', DISTAL, 0.95, 420 - 60 * suave(k / 90), GIRO - 50 * suave(k / 90)); await t.cuadro() }
  t.terminar()
  await translucida(pagina, false)
  await capas(pagina, false)
  await pagina.waitForTimeout(800)
  // Un vaivén hacia un solo lado y no la vuelta entera: media vuelta alrededor del eje de la pierna pasa por debajo de la
  // mesa (en la primera pasada un tercio de la toma era el suelo gris), y hacia el lado positivo asoma la arsenalera de
  // costado, porque la pierna está de pie y la sala no. Hacia el negativo el fondo es el paño. Empieza y acaba de frente
  // a la placa.
  t.empezar('f9-final')
  for (let k = 0; k <= 240; k++) { await sonda(pagina, 'mirarAlrededor', DISTAL, 0.95, 310 - 30 * Math.sin(Math.PI * k / 240), GIRO - 60 * Math.sin(Math.PI * k / 240)); await t.cuadro() }
  await t.quieto(10)
  t.terminar()
  await capas(pagina, true)
}

const FASES = { antes, apertura, fractura, incision, separadores, fascia, reduccion, periostio, placa, tornillos, despues, final }

export default async function grabar(ctx) {
  const { pagina, S } = ctx
  const c = { pagina, contexto: ctx.contexto, S }
  c.cdp = process.env.SEGUIR === '1' ? await seguir(ctx) : await preparar(ctx)
  // La toma pide la sesión de CDP vigente: las radiografías cambian la ventana y dejan otra.
  c.t = nuevaToma(pagina, { send: (...a) => c.cdp.send(...a) }, S, process.env.GRABAR === '1')
  await ponerMirar(pagina, false)
  const nombres = Object.keys(FASES)
  const desde = nombres.indexOf(process.env.DESDE ?? 'antes'), hasta = nombres.indexOf(process.env.HASTA ?? 'final')
  for (const f of nombres.slice(desde, hasta + 1)) {
    const t0 = Date.now()
    console.log('== fase', f)
    await FASES[f](c)
    await vista(pagina, c.cdp, S, `k-${f}`)
    console.log('   ', ((Date.now() - t0) / 1000).toFixed(0), 's')
  }
}

// Para el video promocional 2 (p2-capas.mjs): las mismas fases, sin grabar, para llegar a la pierna operada.
export { FASES }
