// La cirugía entera del peroné distal (caso 2837) para el video promocional rehecho tras la revisión del traumatólogo:
// las capas de la pierna fracturada, las radiografías de antes, la apertura en la sala, el abordaje lateral (piel,
// Farabeuf, fascia), la reducción con la pinza de puntas, el tornillo de tracción de 3,5 perpendicular al trazo, la
// placa de tercio de caña de neutralización con tres tornillos por fragmento, las radiografías de después, el cierre
// por planos y las capas de la pierna operada. GRABAR=1 guarda los cuadros; HASTA=<fase> corta ahí y DESDE=<fase> con
// SEGUIR=1 retoma el recorrido guardado en la pestaña.
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs'
import { vista, enLaMano, coger, suave, cuadrada } from './utiles2.mjs'
import { radiografia, apagarEscopia } from './e13.mjs'
import { elegirPlaca } from './e8.mjs'
import { moldearLaPlaca, picarSobreLaPlantilla, alinearLaPlaca, estados } from './moldear.mjs'
import { sonda, capa } from './utiles.mjs'
import { elegir2 as elegir } from './elegir2.mjs'
import { nuevaToma, lecturas, retirarPinza, elegirMovimiento, dondeSeVe, viajar } from './cirugia.mjs'
import { preparar, seguir, vistaCirugia, lineaDelPerone, trazoSobreElFoco, DISTAL, PROXIMAL, GIRO, MM, CAPAS } from './pcirugia.mjs'
import { pulsarTexto } from './e3.mjs'
import { ponerMirar, pabellon } from './e4.mjs'
import { pulsarRe, avisosRecientes, soltar } from './tornillos.mjs'
import { operarLaTraccion, meter, rotulo, mm, tomar, retirar, elegirDiametro, ajustarElLargo, largoDelTornillo } from './traccion.mjs'

export const translucida = (pagina, si) => capa(pagina, 'Piel translúcida', si)
export const lejos = (pagina) => pagina.mouse.move(1910, 1910)
const costo = (l) => (l.Desplazamiento?.num ?? 99) + (l['Angulación']?.num ?? 99) + (l['Diástasis']?.num ?? 99)
const sinSesion = (pagina) => pagina.evaluate(() => /Se inició sesión con su cuenta en otro equipo/.test(document.body.innerText))

/** Baja el Farabeuf número k de la piel a la fascia, desde su menú «en uso» («Profundizar: a la fascia»). */
export const profundizar = (pagina, k) => pagina.evaluate(async (k) => {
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

/** Quita un instrumento puesto desde su fila «en uso». */
export const retirarFila = (pagina, src, botonSrc) => pagina.evaluate(async ([src, botonSrc]) => {
  const re = new RegExp(src), rb = new RegExp(botonSrc)
  const fila = [...document.querySelectorAll('button.barra-instrumental-en-uso-fila')].find((b) => re.test(b.textContent))
  if (!fila) return 'no hay'
  if (fila.getAttribute('aria-expanded') !== 'true') { fila.click(); await new Promise((r) => setTimeout(r, 400)) }
  const b = [...document.querySelectorAll('button, [role=menuitem]')].find((x) => rb.test(x.textContent.replace(/\s+/g, ' ').trim()))
  if (!b) return 'sin botón; hay: ' + [...document.querySelectorAll('.barra-instrumental-en-uso button')].map((x) => x.textContent.trim()).join(' | ').slice(0, 300)
  b.click(); return 'ok ' + b.textContent.trim()
}, [src, botonSrc])

// ---------------------------------------------------------------------------------------------------------- fases

async function apertura(c) {
  // La sala desde arriba, detrás de la arsenalera y su mesa, y un solo movimiento de grúa hasta la cara lateral de la
  // pierna, que es donde empieza la toma de la piel.
  const { pagina, t } = c
  console.log('  pabellón', await pabellon(pagina))
  for (const cp of CAPAS) await capa(pagina, cp, true)
  await translucida(pagina, false)
  await pulsarTexto(pagina, 'Supino')
  await pagina.waitForTimeout(1500)
  await sonda(pagina, 'mirarAlrededor', DISTAL, 0.95, 3500, GIRO - 5)
  await pagina.waitForTimeout(2500)
  t.empezar('a-apertura')
  await t.quieto(24)
  // El nodo va explícito: el de `viajar` por omisión es el fragmento distal de la tibia, que este modelo no tiene.
  await viajar(pagina, t, [0.95, 3500, GIRO - 5], [0.95, MM, GIRO], 180, DISTAL)
  await t.quieto(12)
  t.terminar()
}

async function incision(c) {
  const { pagina, t, S } = c
  await vistaCirugia(pagina)
  await translucida(pagina, false)
  console.log('  ', await elegir(pagina, 'Corte', 'Bisturí de piel'), await enLaMano(pagina))
  console.log('  ', await pulsarRe(pagina, '^Mano alzada$'))
  await lejos(pagina)
  await pagina.waitForTimeout(500)
  const linea = await lineaDelPerone(pagina)
  const inc = trazoSobreElFoco(linea, Number(process.env.LARGO ?? 580), Number(process.env.CORRER ?? -10))
  writeFileSync(`${S}/plan-incision.json`, JSON.stringify(inc))
  t.empezar('f2-piel')
  await t.quieto(20)
  // La piel translúcida deja ver el peroné y el trazo debajo de donde va a ir el bisturí.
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
  console.log('  heridas', JSON.stringify((await sonda(pagina, 'heridas')).map((h) => [h.capa, Math.round(h.aberturaMm), h.grieta?.largoMm])))
  console.log('  ', await pulsarRe(pagina, '^Aplicar paso$'))
  await pagina.waitForTimeout(2500)
  console.log('  avisos', await avisosRecientes(pagina, 2))
}

async function separadores(c) {
  const { pagina, t } = c
  await vistaCirugia(pagina)
  console.log('  ', await elegir(pagina, 'Separadores', 'Separador de Farabeuf'), await enLaMano(pagina))
  await pagina.waitForTimeout(600)
  t.empezar('f3-separadores')
  await t.quieto(6)
  // Los dos labios de la piel, cada uno apartado hacia su lado: arriba (anterior) y abajo (posterior) en la toma. El de
  // atrás tira menos: con 120 px (22 mm) la fascia crural de ese labio se doblaba sobre los peroneos en facetas rojas
  // con rendijas negras (203 aristas dobladas, una de 179°; ver-vueltos, 2026-12-01).
  const ANT = Number(process.env.SEP_ANT ?? 120), POST = Number(process.env.SEP_POST ?? 120)
  for (const lado of ['menos', 'mas']) {
    const labios = await sonda(pagina, 'labiosEnPantalla', 'piel', 0.5)
    const p = labios[lado], o = labios[lado === 'menos' ? 'mas' : 'menos']
    const cuanto = p.y > o.y ? POST : ANT
    let dx = p.x - o.x, dy = p.y - o.y
    const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L
    await pagina.mouse.move(p.x, p.y); await pagina.waitForTimeout(250)
    await pagina.mouse.down(); await pagina.mouse.up()
    await pagina.waitForTimeout(600)
    await t.quieto(4)
    await pagina.mouse.down({ button: 'right' })
    for (let k = 1; k <= 18; k++) { const s = cuanto * suave(k / 18); await pagina.mouse.move(p.x + dx * s, p.y + dy * s); await t.cuadro() }
    await pagina.mouse.up({ button: 'right' })
    await pagina.waitForTimeout(400)
    await t.quieto(4)
  }
  // El arrastre abre la pareja hasta el tope (22 mm); la hoja de atrás se afloja después con la barra del panel, que
  // mueve solo esa. A 8 mm la fascia crural de ese labio ya no se dobla sobre los peroneos (ver-hoja, 2026-12-01).
  const ATRAS = Number(process.env.HOJA_ATRAS ?? 8)
  const i = await hojaDeAtras(pagina)
  if (i >= 0 && ATRAS < 22) {
    for (let mm = 20; mm > ATRAS; mm -= 2) { await abrirHoja(pagina, i, mm); await lejos(pagina); await t.cuadro() }
    console.log('  hoja de atrás', await abrirHoja(pagina, i, ATRAS))
    await lejos(pagina)
    await t.quieto(4)
  }
  await soltar(pagina)
  await lejos(pagina)
  await pagina.waitForTimeout(600)
  await t.quieto(15)
  t.terminar()
  console.log('  separadores', JSON.stringify((await sonda(pagina, 'separadores')).map((s) => [s.lado, s.plano, Math.round(s.aperturaMm ?? -1)])))
}

async function fascia(c) {
  // La fascia crural por el mismo trazo, con el bisturí profundo, entre los labios ya separados; después cada Farabeuf
  // baja a la fascia y la aparta hasta el peroné.
  const { pagina, t } = c
  await vistaCirugia(pagina)
  await translucida(pagina, false)
  console.log('  ', await elegir(pagina, 'Corte', 'Bisturí profundo'), await enLaMano(pagina))
  console.log('  ', await pulsarRe(pagina, '^Mano alzada$'))
  const [a, b] = [await sonda(pagina, 'enLaIncision', 'piel', 0.1), await sonda(pagina, 'enLaIncision', 'piel', 0.9)]
  t.empezar('f4-fascia')
  await t.quieto(8)
  await pagina.mouse.move(a.x, a.y); await pagina.mouse.down()
  for (let k = 1; k <= 40; k++) { const s = suave(k / 40); await pagina.mouse.move(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s); await t.cuadro() }
  await pagina.mouse.up()
  await pagina.waitForTimeout(1500)
  await soltar(pagina)
  await lejos(pagina)
  await t.quieto(12)
  for (const k of (process.env.PROF ?? '0,1').split(',').filter(Boolean).map(Number)) {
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
  // se vea moverse el hueso. Cada tecla vale si baja su medida sin empeorar el total.
  const { pagina, t } = c
  await vistaCirugia(pagina)
  await retirarPinza(pagina)
  console.log('  ', await coger(pagina, 'Pinzas de reducción', 'Pinza de reduccion con puntas', elegir))
  await pagina.waitForTimeout(600)
  let l = await lecturas(pagina)
  console.log('  antes', JSON.stringify(Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v.v]))))
  await translucida(pagina, false)
  await pagina.waitForTimeout(500)
  const p = await dondeSeVe(pagina, new RegExp(DISTAL), 12)
  console.log('  distal se ve en', JSON.stringify(p))
  if (!p) throw new Error('no se ve el fragmento distal en la herida')
  await pagina.mouse.move(p.x, p.y); await pagina.waitForTimeout(300)
  await pagina.mouse.down(); await pagina.mouse.up()
  await pagina.waitForTimeout(1200)
  await lejos(pagina)
  await translucida(pagina, true)
  await pagina.waitForTimeout(700)
  l = await lecturas(pagina)
  t.empezar('f5-reduccion')
  await t.quieto(20, l)
  const movimientos = [
    ['Angular', 'Coronal', 'Angulación'], ['Angular', 'Sagital', 'Angulación'], ['Rotar', null, 'Angulación'],
    ['Trasladar', 'Axial', 'Diástasis'], ['Trasladar', 'Coronal', 'Desplazamiento'], ['Trasladar', 'Sagital', 'Desplazamiento'],
  ]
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
  writeFileSync(`${c.S}/reducida.json`, JSON.stringify(l))
}

async function traccion(c) {
  // El tornillo de tracción de 3,5 de delante atrás, perpendicular al trazo y no al eje: el trazo corre a unos 43° del
  // eje y un tornillo perpendicular al hueso lo cruzaría de sesgo, cizallando en vez de comprimir. La consola dice «no
  // quedó perpendicular al eje del hueso» en las perforaciones (ámbar, no bloquea): es la regla de los tornillos de placa.
  const { pagina, t, S } = c
  await translucida(pagina, true)
  const MM_T = Number(process.env.MM_TRACCION ?? 300), G_T = Number(process.env.GIRO_TRACCION ?? GIRO)
  c.traccion = await operarLaTraccion({ pagina, S, t, vista: () => vistaCirugia(pagina, MM_T, G_T) })
  // La línea amarilla de la trayectoria sigue dibujada después del tornillo: cruzaba la placa en todas las tomas y, con la
  // piel cerrada, asomaba por encima de ella (cr-4-cerrada.jpg, 2026-12-01). El botón está en el panel de lo que la sigue
  // (broca, medidor, tornillo); si lo de la mano no lo enseña, se coge la broca de 2,5 un momento.
  let borrada = await pulsarRe(pagina, '^Borrar la trayectoria$')
  if (!/^ok/.test(borrada)) {
    await tomar(pagina, 'Brocas y guías', 'Broca AO 2,5')
    await pagina.waitForTimeout(500)
    borrada = await pulsarRe(pagina, '^Borrar la trayectoria$')
  }
  console.log('  trayectoria', borrada)
  if (!/^ok/.test(borrada)) throw new Error('no se pudo borrar la trayectoria del tornillo de tracción')
  await soltar(pagina)
  // Con el tornillo puesto, la pinza de puntas sobra: él sostiene la reducción y la placa va donde estaba la pinza.
  console.log('  pinza', await retirarPinza(pagina))
  await pagina.waitForTimeout(800)
  console.log('  avisos', await avisosRecientes(pagina, 2))
}

// ------------------------------------------------------------------------------------------ radiografías y capas

/**
 * AP y lateral con acercamiento 2 y el tobillo al centro del círculo. Sin subir, el 2× mira la diáfisis: la pierna entera
 * cabe en el 1× con el tobillo abajo. Subida 9 pone el foco en el centro (ver-escopia, 2026-12-01), y en la lateral la
 * pierna cae a la derecha del círculo hasta correrla 4 a la izquierda.
 */
async function radiografias(c, cuando, alFinal = null) {
  const { pagina, contexto, S } = c
  for (const [p, z, s, r] of [['AP', 2, 9, 0], ['Lateral', 2, 9, -4]]) {
    const x = await radiografia(pagina, contexto, S, p, z, `${cuando}-${p}-${z}`, { subir: s, correr: r })
    console.log('  escopia', cuando, p, z, x[2]?.slice(0, 40))
  }
  if (alFinal) await alFinal()
  console.log('  ', await apagarEscopia(pagina))
  c.cdp = await cuadrada(pagina, contexto)
  await pagina.waitForTimeout(800)
}

// La misma vuelta de cámara cuatro veces —con piel, sin piel, sin fascia, solo hueso— para que el montaje pase de una a
// otra con un barrido que coincide cuadro a cuadro. Sin el paño: se ve la pierna entera.
const PASADAS = [['0', ['Piel', 'Fascia', 'Músculo']], ['1', ['Fascia', 'Músculo']], ['2', ['Músculo']], ['3', []]]
const N_CAPAS = Number(process.env.N_CAPAS ?? 210)
// La pierna fracturada: de lejos hacia el foco, girando hacia la cara lateral. La operada: de frente a la placa,
// acercándose y girando un poco hacia delante.
// Con CAMINO=nivel, sin girar, solo acercándose por la cara lateral: el giro alrededor de la pierna acostada arrancaba
// 35° por debajo, con la cámara mirando al techo desde el colchón y la sala torcida (tira-c-antes.jpg, 2026-12-01), y las
// capas del video del 2026-11-30 son una pierna de lado y a nivel.
const NIVEL = process.env.CAMINO === 'nivel'
const CAMINO_ANTES = (s) => (NIVEL ? [DISTAL, 0.95, 620 - 220 * suave(s), GIRO] : [DISTAL, 0.95, 640 - 240 * suave(s), GIRO - 35 + 35 * suave(s)])
const CAMINO_DESPUES = (s) => (NIVEL ? [DISTAL, 0.95, 520 - 160 * suave(s), GIRO] : [DISTAL, 0.95, 470 - 130 * suave(s), GIRO + 25 - 35 * suave(s)])

async function pasadas(c, prefijo, camino) {
  const { pagina } = c
  const ensayo = process.env.GRABAR !== '1'
  for (const [k, encendidas] of PASADAS) {
    for (const cp of CAPAS) await capa(pagina, cp, encendidas.includes(cp))
    await translucida(pagina, false)
    await sonda(pagina, 'mirarAlrededor', ...camino(0))
    await pagina.waitForTimeout(2000)
    if (ensayo) {
      await vista(pagina, c.cdp, c.S, `${prefijo}-${k}-a`)
      await sonda(pagina, 'mirarAlrededor', ...camino(1)); await pagina.waitForTimeout(800)
      await vista(pagina, c.cdp, c.S, `${prefijo}-${k}-b`)
      continue
    }
    if (await sinSesion(pagina)) throw new Error('la sesión se cerró en medio de las pasadas')
    c.t.empezar(`${prefijo}-${k}`)
    for (let i = 0; i <= N_CAPAS; i++) { await sonda(pagina, 'mirarAlrededor', ...camino(i / N_CAPAS)); await c.t.cuadro() }
    console.log('  pasada', prefijo, k, c.t.terminar(), 'cuadros')
  }
  for (const cp of CAPAS) await capa(pagina, cp, true)
}

async function antes(c) {
  await radiografias(c, 'antes')
}

async function capasAntes(c) {
  await pasadas(c, 'c-antes', CAMINO_ANTES)
  await vistaCirugia(c.pagina)
}

// ------------------------------------------------------------------------------------------ la placa y sus tornillos

const AGUJEROS = Number(process.env.AGUJEROS ?? 6)
const centroDeLaPlaca = (ag) => ({ x: Math.round(ag.reduce((s, p) => s + p.x, 0) / ag.length), y: Math.round(ag.reduce((s, p) => s + p.y, 0) / ag.length) })
const trozos = (a) => Object.entries(a?.agujerosPorTrozo || {}).sort(([x], [y]) => (x < y ? -1 : 1)).map(([, v]) => v).join(' · ')

// Cuánto se corre hacia distal el sitio de la plantilla desde el centro del peroné que se ve en la herida, y cuántos
// píxeles es un milímetro en la vista de trabajo (420 mm, 205°). Apoyada en el centro, la consola contaba 4 agujeros en el
// proximal y 2 en el distal; corrida 3 mm hacia el pie, 3 y 3 (ensayo-donde.mjs, 2026-12-01). La sonda contaba 3 y 3 en
// los dos sitios: su rejilla no es la de la consola, y lo que se juzga al fijar es lo de la consola.
const CORRER_PLACA_MM = Number(process.env.CORRER_PLACA_MM ?? 3)
const PX_POR_MM = Number(process.env.PX_POR_MM ?? 6.12)
// «Agujeros sobre cada fragmento: Peroné derecho_2, fragmento proximal, 3; Peroné derecho_1, fragmento distal, 3.»
const cuentaDeLaConsola = (linea) => {
  const m = (linea ?? '').match(/Agujeros sobre cada fragmento: ([^.]*)\./)
  return m ? m[1].split(';').map((s) => Number(s.trim().match(/(\d+)$/)?.[1] ?? 0)) : null
}

/**
 * Dónde va la placa, en la vista de trabajo: el centro del peroné que se ve en la herida, corrido hacia distal. Se mide una
 * vez, antes del periostio, y lo usan el periostio y la placa: con la franja ya despegada, lo primero que se ve en parte de
 * la herida es la franja y no el peroné, y el centro saldría corrido.
 */
async function sitioDeLaPlaca(c) {
  if (c.sitio) return c.sitio
  const { pagina } = c
  await vistaCirugia(pagina)
  await soltar(pagina)
  await translucida(pagina, false)
  await pagina.waitForTimeout(500)
  await lejos(pagina)
  const centro = await dondeSeVe(pagina, /Perone_derecho/, 12)
  console.log('  peroné en la herida', JSON.stringify(centro))
  if (!centro) throw new Error('no se ve el peroné en la herida')
  const { u } = await lineaDelPerone(pagina, { pasos: 4 })
  c.sitio = { x: Math.round(centro.x + u[0] * CORRER_PLACA_MM * PX_POR_MM), y: Math.round(centro.y + u[1] * CORRER_PLACA_MM * PX_POR_MM) }
  console.log('  sitio de la placa', JSON.stringify(c.sitio), 'hacia distal', JSON.stringify(u.map((v) => +v.toFixed(2))))
  writeFileSync(`${c.S}/sitio-de-la-placa.json`, JSON.stringify(c.sitio))
  return c.sitio
}

// La franja del periostio en la vista de trabajo, respecto del sitio de la placa: apoyada donde estuvo la plantilla, la
// placa queda horizontal en esta vista, con los agujeros 5 px por debajo del sitio y del 6 al 1 entre 182 px antes y 184
// después de él (ensayo del 2026-12-01). La franja va 6 mm más allá de cada punta: el disco de la hoja tiene que cubrir el
// centro de cada agujero con 1,5 mm de margen (`MARGEN_DEL_AGUJERO_MM`, lib/periostio.ts).
const FRANJA = { antes: 220, despues: 222, abajo: 5 }

async function pasada(pagina, t, a, b, pasos) {
  await pagina.mouse.move(a.x, a.y); await pagina.waitForTimeout(250)
  await pagina.mouse.down()
  for (let k = 1; k <= pasos; k++) {
    const s = suave(k / pasos)
    await pagina.mouse.move(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s)
    await pagina.waitForTimeout(25)
    await t.cuadro({ etapa: 'periostio' })
  }
  await pagina.mouse.up()
  await pagina.waitForTimeout(600)
}

async function periostio(c) {
  // El periostótomo AO de Lambotte con la hoja de 6 mm, a lo largo de la cara lateral donde irá la placa: lo que la placa
  // cubre y no más. La consola lo juzga al fijar la placa: cada agujero sobre hueso despegado y sin pasar de 2500 mm²
  // (lib/periostio.ts). Sin esta fase decía «No se despegó el periostio». Va después del tornillo de tracción, que no lo
  // necesita, y antes de la plantilla, para que la plantilla copie el hueso ya desnudo. En la punta del maléolo el
  // retináculo extensor inferior tapa la cortical: la primera pasada lo despega y lo aparta, y la segunda, sobre la mitad
  // distal, despega el periostio que quedó a la vista.
  const { pagina, t } = c
  const p = await sitioDeLaPlaca(c)
  console.log('  ', await elegir(pagina, 'Periostótomos', 'Periostótomo'), await enLaMano(pagina))
  await pagina.waitForTimeout(500)
  console.log('  hoja', await pagina.evaluate(() => {
    const s = document.querySelector('select[aria-label="Ancho de la hoja"]')
    if (!s) return 'sin selector'
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '6')
    s.dispatchEvent(new Event('change', { bubbles: true }))
    return s.value
  }))
  await translucida(pagina, true)
  await lejos(pagina)
  await pagina.waitForTimeout(600)
  const a = { x: p.x - FRANJA.antes, y: p.y + FRANJA.abajo }, b = { x: p.x + FRANJA.despues, y: p.y + FRANJA.abajo }
  t.empezar('f6-periostio')
  await t.quieto(8, { etapa: 'periostio' })
  await pasada(pagina, t, a, b, 60)
  const tras1 = (await estados(pagina)).filter((e) => /tapa|despegado|Expuesto|Apunte/.test(e))
  console.log('  primera pasada', JSON.stringify(tras1))
  await pasada(pagina, t, { x: p.x + 60, y: a.y }, b, 30)
  await lejos(pagina)
  const tras2 = (await estados(pagina)).filter((e) => /tapa|despegado|Expuesto|Apunte/.test(e))
  console.log('  segunda pasada', JSON.stringify(tras2))
  await t.quieto(12, { etapa: 'periostio' })
  t.terminar()
  c.periostio = { franja: [a, b], tras1, tras2 }
  if (tras2.some((e) => /tapa el hueso|Apunte al hueso/.test(e))) throw new Error('el periostótomo no llegó al hueso: ' + tras2.join(' | '))
  await soltar(pagina)
}

async function placa(c) {
  // La de tercio de caña de seis agujeros en la cara lateral del peroné, con el foco al medio (tres agujeros sobre cada
  // fragmento), moldeada antes de apoyarla, alineada con el eje y fijada. Va después del tornillo de tracción: lo protege,
  // no comprime. Recta tocaba el 4 % de su cara con 13 mm de hueco en la punta del maléolo, y en el peroné distal se
  // moldea siempre: la plantilla copia la cara lateral, la grifa dobla la placa en la mesa y se apoya donde estuvo la
  // plantilla (moldear.mjs). Desde D-475, apoyarla ya no se lleva el tornillo de tracción.
  const { pagina, t } = c
  const p = await sitioDeLaPlaca(c)
  await vistaCirugia(pagina)
  await soltar(pagina)
  await translucida(pagina, true)
  await pagina.waitForTimeout(600)
  c.moldeado = await moldearLaPlaca(pagina, p, { nombre: 'Placa de tercio de caña 3,5 mm', agujeros: AGUJEROS, vista: () => vistaCirugia(pagina) })
  writeFileSync(`${c.S}/moldeado.json`, JSON.stringify(c.moldeado, null, 1))
  console.log('  dobleces', c.moldeado.dobleces.length, '· calza', c.moldeado.calza)
  await lejos(pagina)
  await pagina.waitForTimeout(800)
  // La toma empieza con la plantilla sobre el hueso y la placa doblada en la mano: al picar, la plantilla se va y la
  // placa queda donde estuvo ella.
  t.empezar('f7-placa')
  await t.quieto(10)
  const apoyada = await picarSobreLaPlantilla(pagina, p)
  console.log('  ', apoyada)
  const cuenta = cuentaDeLaConsola(apoyada)
  const mitad = AGUJEROS / 2
  if (!cuenta || cuenta.length !== 2 || cuenta.some((n) => n !== mitad)) throw new Error('la consola no cuenta tres agujeros sobre cada fragmento: ' + apoyada)
  let a = await sonda(pagina, 'asientoDeLaPlaca')
  console.log('  asiento', JSON.stringify(a))
  const dato = async () => { const n = await sonda(pagina, 'asientoDeLaPlaca'); return { desvio: n?.desvioDelEjeGrados, holgura: n?.holguraMediaMm, contacto: n?.contactoPct } }
  await t.quieto(15, await dato())
  a = await alinearLaPlaca(pagina, async () => t.cuadro(await dato(), 2), { holguraMax: 1 })
  console.log('  alineada', JSON.stringify(a), JSON.stringify((await sonda(pagina, 'placa'))?.ajuste))
  if (a.holguraMediaMm > 2.5) throw new Error('la placa no quedó asentada: ' + JSON.stringify(a))
  await t.quieto(10, await dato())
  console.log('  ', await pulsarRe(pagina, '^Fijar la placa$'))
  // Al fijarla, la consola pone la broca en la mano («Poner el siguiente en la mano», P-013): su motor entraba en la toma
  // de frente a la cámara, como un bulto negro bajo la pierna. Se suelta antes del cuadro siguiente.
  await pagina.waitForTimeout(400)
  await soltar(pagina)
  await lejos(pagina)
  await pagina.waitForTimeout(1100)
  const fijada = (await avisosRecientes(pagina, 3)).find((a) => /fijada/.test(a)) ?? ''
  console.log('  ', fijada)
  // Lo que se dice al fijarla es el juicio del periostio y del asiento: con todo bien, solo «fijada».
  if (/periostio|Se despegó mucho|no apoya|sin hueso/i.test(fijada)) throw new Error('la consola objeta la placa al fijarla: ' + fijada)
  await t.quieto(15, { ...(await dato()), fijada: true })
  t.terminar()
  console.log('  asiento final', JSON.stringify(await sonda(pagina, 'asientoDeLaPlaca')))
  // Para el tablero de la escena: los dobleces y los agujeros por fragmento como los dijo la consola al apoyarla.
  const dobleces = Number((apoyada.match(/\((\d+) dobleces/) || [])[1] ?? c.moldeado.dobleces.length)
  c.placa = { ...(c.placa || {}), recta: centroDeLaPlaca(await sonda(pagina, 'agujerosDeLaPlaca')), dobleces, trozos: cuenta.join(' · '), apoyada, fijada }
  writeFileSync(`${c.S}/placa.json`, JSON.stringify(c.placa))
  console.log('  avisos', await avisosRecientes(pagina, 2))
}

async function clic(pagina, p, espera = 300) {
  await pagina.mouse.move(p.x, p.y); await pagina.waitForTimeout(espera)
  await pagina.mouse.down(); await pagina.mouse.up()
}

/**
 * Un tornillo por un agujero del tercio de caña: broca 2,5 al centro del agujero, medidor y tornillo. Sin guía: la bandeja
 * del tercio de caña no la trae y la consola no la pide (`llevaGuiaDoble`, src/lib/guiaDeBrocaDcp.ts). La broca entra lo
 * que el rótulo dice que cruza («atraviesaría N mm»): con el arrastre fijo de 20 mm de la tibia se pasaba 8 de la cortical
 * lejana de un peroné de 12, que es el aviso de partes blandas y el riesgo de vaso o nervio. `unicortical`, para los del
 * maléolo frente al astrágalo: la cortical de cerca y el esponjoso, hasta 3 mm de la lejana, que ahí es carilla articular,
 * y un esponjoso de 4,0 del largo perforado: el medidor mide el hueso entero y pediría el bicortical. `justo`, para el
 * bicortical con la tibia detrás a menos de 3 mm: el largo del hueso y la placa, sin los 2 mm de punta del medidor.
 */
async function tornilloDePlaca(pagina, H, { unicortical = false, justo = false, alCuadro = async () => {}, quieto = async () => {} } = {}) {
  const dicho = {}
  dicho.broca = await tomar(pagina, 'Brocas y guías', 'Broca AO 2,5')
  const b = (await sonda(pagina, 'agujerosDeLaPlaca'))[H]
  await pagina.mouse.move(b.x, b.y); await pagina.waitForTimeout(600)
  const apunta = await rotulo(pagina)
  const cruza = mm(apunta, /atravesaría (\d+(?:,\d)?) mm/)
  if (!cruza) throw new Error(`la broca no dice cuánto hueso cruza en el agujero ${H + 1}: «${apunta}»`)
  const hasta = unicortical ? Math.max(6, Math.floor(cruza - 3)) : cruza - 0.2
  const r = await meter(pagina, b, (_, d) => d >= hasta, { alCuadro: () => alCuadro('broca') })
  dicho.perforacion = { cruza, hasta, d: r.d, rotulo: r.texto }
  await pagina.waitForTimeout(900)
  if (/Broca/.test(await rotulo(pagina))) await retirar(pagina)
  await lejos(pagina)
  dicho.perforado = await avisosRecientes(pagina, 1)
  dicho.agujero = await sonda(pagina, 'estadoDelAgujero', H)
  await quieto(6, 'broca')
  dicho.medidor = await tomar(pagina, 'Medidores', 'Medidor de profundidad')
  dicho.medir = await pulsarRe(pagina, `^Medir el agujero ${H + 1}\\b`)
  await pagina.waitForTimeout(1200)
  await quieto(12, 'medidor')
  dicho.medido = await avisosRecientes(pagina, 1)
  // «Agujero 1: hueso de 14 mm y 3 mm de placa y holgura. Pida un tornillo de 20 mm.»
  const medida = dicho.medido?.[0] ?? ''
  const espesor = mm(medida, /hueso de (\d+(?:,\d)?) mm/)
  const antes = mm(medida, /y (\d+(?:,\d)?) mm de placa y holgura/) ?? 3
  if (unicortical) {
    dicho.tornillo = await tomar(pagina, 'Tornillos', 'Tornillo de esponjosa 6,5')
    dicho.diametro = await elegirDiametro(pagina, '4')
    await pagina.waitForTimeout(400)
    // Lo perforado más la placa, al par de abajo: la punta queda al fondo del agujero, a 3 mm de la carilla. Con solo lo
    // perforado (el ensayo del 2026-12-01) quedaban 10 y 12 mm, y en el hueso entraban 7 y 8 de los 14 y 16 que hay.
    dicho.largo = await ajustarElLargo(pagina, Math.floor((r.d + antes) / 2) * 2)
  } else {
    dicho.tornillo = await tomar(pagina, 'Tornillos', 'Tornillo cortical 3,5')
    dicho.diametro = await elegirDiametro(pagina, '3.5')
    dicho.largo = await largoDelTornillo(pagina)
    // Con la tibia a 1,6 mm detrás del agujero 3 (la incisura, a la altura de la sindesmosis), el del medidor —hueso, placa y
    // 2 mm de punta— la tocaba. El justo, al par de arriba, la consola lo sigue contando bicortical (punta ≥ −0,5 mm,
    // `juzgarTornillo` en src/lib/fijacion.ts).
    if (justo && espesor) dicho.largo = await ajustarElLargo(pagina, Math.ceil((espesor + antes) / 2) * 2)
  }
  await pagina.waitForTimeout(500)
  dicho.puesto = await pulsarRe(pagina, `^Tornillo de \\d+ mm en el agujero ${H + 1}\\b`)
  await pagina.waitForTimeout(900)
  await quieto(6, 'tornillo')
  dicho.atornillar = await pulsarRe(pagina, 'Atornillar hasta el final')
  for (let j = 0; j < 40; j++) { await pagina.waitForTimeout(60); await alCuadro('atornillar') }
  await pagina.waitForTimeout(800)
  dicho.apretado = await avisosRecientes(pagina, 2)
  await soltar(pagina)
  await lejos(pagina)
  dicho.estado = await sonda(pagina, 'estadoDelAgujero', H)
  return dicho
}

/**
 * Qué hay detrás de cada agujero, mirando la placa de frente: el último golpe de peroné y el primer hueso que sigue. Un
 * agujero con el astrágalo detrás está a la altura de la mortaja, y un tornillo que pase la cortical de dentro del
 * maléolo entra a la articulación. La consola no avisa de eso (los avisos articulares son del clavo y la hoja cefálica).
 */
async function detrasDeLosAgujeros(pagina) {
  await sonda(pagina, 'mirarLaPlaca', 'frente', 140, 0)
  await lejos(pagina)
  await pagina.waitForTimeout(900)
  const ag = await sonda(pagina, 'agujerosDeLaPlaca')
  const out = []
  for (const [i, p] of ag.entries()) {
    const g = ((await sonda(pagina, 'golpesEn', p.x, p.y)) || []).filter((o) => /Perone|Tibia|Astragalo|Talus|Calcaneo/i.test(o.nodo))
    const u = g.map((o) => /Perone/.test(o.nodo)).lastIndexOf(true)
    const sig = u >= 0 ? g[u + 1] : null
    out.push({ agujero: i + 1, peroneMm: u >= 0 ? +(g[u].distanciaMm - g[0].distanciaMm).toFixed(1) : null, detras: sig ? sig.nodo : null, aMm: sig ? +(sig.distanciaMm - g[u].distanciaMm).toFixed(1) : null })
  }
  return out
}

async function tornillos(c) {
  // Seis tornillos, tres por fragmento. En el proximal, corticales bicorticales; en el distal, bicortical el que no tiene
  // el astrágalo detrás y esponjoso de 4,0 unicortical el que sí. Primero el del proximal junto al foco con su secuencia
  // entera a la vista (f8-t1) y el resto seguidos (f8-resto).
  const { pagina, t } = c
  const detras = await detrasDeLosAgujeros(pagina)
  console.log('  detrás de los agujeros', JSON.stringify(detras))
  await translucida(pagina, true)
  // De lado: de frente, el motor de la broca viene derecho a la cámara y tapa la placa entera. A 235° (GIRO + 30) la broca no
  // alcanzaba los agujeros 5 y 6 —algo del campo tapaba el rayo del hueso y no salía su rótulo—; a 220° llega a los seis y
  // el motor queda bajo la placa, sin taparla (diag-vistas.mjs, 2026-12-01).
  await vistaCirugia(pagina, 380, GIRO + 15)
  c.placa = { ...(c.placa || {}), oblicua: centroDeLaPlaca(await sonda(pagina, 'agujerosDeLaPlaca')) }
  writeFileSync(`${c.S}/placa.json`, JSON.stringify(c.placa))
  // Qué agujeros caen en el distal: el pie queda a la derecha de la toma, así que los de x mayor.
  const ag = await sonda(pagina, 'agujerosDeLaPlaca')
  const porX = ag.map((p, i) => [p.x, i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i)
  const mitad = ag.length / 2
  const proximales = porX.slice(0, mitad), distales = porX.slice(mitad)
  const articular = (H) => /Astragalo|Talus/i.test(detras[H]?.detras ?? '') && (detras[H].aMm ?? 99) < 10
  // La tibia a menos de 3 mm detrás: el agujero cae frente a la incisura, y la punta de 2 mm del medidor la tocaría.
  const tibiaCerca = (H) => /Tibia/i.test(detras[H]?.detras ?? '') && (detras[H].aMm ?? 99) < 3
  console.log('  proximales', proximales.map((i) => i + 1), 'distales', distales.map((i) => i + 1), 'frente al astrágalo', distales.filter(articular).map((i) => i + 1), 'tibia cerca', distales.filter(tibiaCerca).map((i) => i + 1))
  // La Verbrugge sujeta la placa contra el hueso antes del primer agujero: sin ella la broca la corre 2 mm al morder
  // (lib/pinzasDeReduccion.ts). Se cierra sobre la placa entre los dos agujeros del medio, encima del trazo.
  console.log('  ', await coger(pagina, 'Pinzas de reducción', 'Pinza de reducción de Verbrugge', elegir))
  const m1 = ag[proximales[mitad - 1]], m2 = ag[distales[0]]
  await clic(pagina, { x: Math.round((m1.x + m2.x) / 2), y: Math.round((m1.y + m2.y) / 2) })
  await pagina.waitForTimeout(1200)
  await lejos(pagina)
  console.log('  verbrugge:', (await avisosRecientes(pagina, 1))[0])
  // Junto al foco primero en cada fragmento, después hacia las puntas.
  const orden = [
    [proximales[mitad - 1], false, 'f8-t1'], [proximales[mitad - 2], false, 'f8-resto'], [proximales[0], false, null],
    ...distales.map((H) => [H, articular(H), null]),
  ]
  let n = 0
  for (const [H, unicortical, toma] of orden) {
    if (toma) { if (n) t.terminar(); t.empezar(toma) }
    n++
    const marca = { agujero: H + 1, n, unicortical }
    const justo = !unicortical && tibiaCerca(H)
    const d = await tornilloDePlaca(pagina, H, { unicortical, justo, alCuadro: (etapa) => t.cuadro({ ...marca, etapa }), quieto: (k, etapa) => t.quieto(k, { ...marca, etapa }) })
    const largo = (d.puesto.match(/(\d+) mm/) || [])[1]
    await t.quieto(8, { ...marca, etapa: 'listo', largo })
    console.log('  agujero', H + 1, unicortical ? 'unicortical' : 'bicortical', JSON.stringify(d.perforacion).slice(0, 160), '·', d.medido?.[0]?.slice(0, 80), '·', d.apretado?.[0]?.slice(0, 160))
    c.dichos = [...(c.dichos || []), { agujero: H + 1, unicortical, ...d }]
    writeFileSync(`${c.S}/dichos.json`, JSON.stringify(c.dichos, null, 1))
    const as = await sonda(pagina, 'asientoDeLaPlaca')
    console.log('  asiento', as.holguraMediaMm, 'mm', as.desvioDelEjeGrados, '°', as.contactoPct, '%')
    if (as.holguraMediaMm > 4) throw new Error('la placa se separó del hueso: ' + JSON.stringify(as))
  }
  await t.quieto(15)
  t.terminar()
  console.log('  verbrugge', await retirarFila(pagina, 'Verbrugge', '^Retirar'))
  const puestos = await sonda(pagina, 'tornillos')
  console.log('  tornillos', JSON.stringify(puestos.map((x) => [x.id + 1, x.largoMm, x.bicortical, x.carga])))
  writeFileSync(`${c.S}/tornillos.json`, JSON.stringify(puestos))
  console.log('  ', await pulsarRe(pagina, '^Aplicar paso$'))
  await pagina.waitForTimeout(2500)
  console.log('  avisos', await avisosRecientes(pagina, 3))
}

async function despues(c) {
  // Antes de la fluoroscopia final, fuera la pinza y los Farabeuf: las radiografías salen limpias, con el hueso, el
  // tornillo de tracción y la placa. Al final, la pantalla tal cual, con el contador de disparos, para la lámina
  // «Cada disparo, queda contado».
  const { pagina, S } = c
  console.log('  pinza', await retirarPinza(pagina))
  for (let k = 0; k < 2; k++) console.log('  farabeuf', await retirarFila(pagina, 'Separador de Farabeuf', '^Retirar'))
  await pagina.waitForTimeout(1200)
  await radiografias(c, 'despues', async () => {
    mkdirSync(`${S}/recursos`, { recursive: true })
    await pagina.screenshot({ path: `${S}/recursos/captura-disparo-completa.png` })
    console.log('  captura del disparo guardada')
  })
}

/** Lo que dice el cuadro «Cerrar la herida por planos»: por plano, su leyenda, lo elegido en cada grupo y el calibre. */
export const cuadroDelCierre = (pagina) => pagina.evaluate(() => {
  const d = [...document.querySelectorAll('[role=dialog]')].find((x) => /Cerrar la herida por planos/.test(x.textContent))
  if (!d) return null
  return [...d.querySelectorAll('fieldset')].map((f) => ({
    plano: f.querySelector('legend')?.textContent.replace(/\s+/g, ' ').trim(),
    elegido: [...f.querySelectorAll('[role=radio][aria-checked=true]')].map((r) => r.textContent.trim()).join(' · '),
    calibre: f.querySelector('select')?.value ?? null,
  }))
})

/**
 * Lo que en pantalla el lienzo toma por un implante: el rectángulo de la placa (de sus agujeros, a 12 mm uno de otro, y de
 * su largo y su ancho) más 2 mm, y 4 mm alrededor de cada tornillo. En el peroné distal la fascia queda a menos de 1,5 mm
 * por encima de la placa, y el lienzo le da el clic a ella (`objetoPuestoBajoElCursor`): se abre el menú de la placa y el
 * cierre de un clic no se entera. Así falló el ensayo 2, sin una línea en el registro (diag-fascia4.mjs, 2026-12-01).
 */
async function sobreLosImplantes(pagina) {
  const ag = await sonda(pagina, 'agujerosDeLaPlaca')
  const pl = await sonda(pagina, 'placa')
  const tor = ((await sonda(pagina, 'tornillos')) ?? []).filter((t) => t.punta)
  if (!ag?.length || ag.length < 2 || !pl) return () => false
  const a = ag[0], b = ag[ag.length - 1]
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1
  const pxmm = d / ((ag.length - 1) * 12)
  const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d
  const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2
  const medioLargo = (pl.largoMm / 2 + 2) * pxmm, medioAncho = (pl.anchoMm / 2 + 2) * pxmm
  return (q) => {
    const s = (q.x - cx) * ux + (q.y - cy) * uy, n = -(q.x - cx) * uy + (q.y - cy) * ux
    if (Math.abs(s) <= medioLargo && Math.abs(n) <= medioAncho) return true
    return tor.some((t) => Math.hypot(q.x - t.punta.x, q.y - t.punta.y) < 4 * pxmm)
  }
}

/** Cierra el menú de un objeto puesto que haya quedado abierto: sobre él, el siguiente clic no llega al lienzo. */
export async function cerrarMenus(pagina) {
  for (let k = 0; k < 3; k++) {
    const hay = await pagina.evaluate(() => document.querySelectorAll('[role=menu]').length)
    if (!hay) return
    await pagina.keyboard.press('Escape')
    await pagina.waitForTimeout(300)
  }
}

/**
 * Un punto de la incisión de esa capa donde lo primero que se ve es lo que `acepta` y que no cae sobre un implante: un clic
 * de Coser sobre la placa, un tornillo o un separador abre su menú en vez de coser, y sobre la piel equivocada cose otro plano.
 */
async function puntoDeLaHerida(pagina, capaHerida, acepta) {
  const evitar = await sobreLosImplantes(pagina)
  const prueba = async (q, donde) => {
    const ve = await sonda(pagina, 'queSeVeEn', q.x, q.y)
    const primero = (Array.isArray(ve) ? ve : [])[0]?.nodo ?? ''
    return acepta.test(primero) ? { x: Math.round(q.x), y: Math.round(q.y), primero, donde } : { primero }
  }
  // En el peroné, sin los Farabeuf la herida queda como una rendija: en su línea lo primero que se ve es el peroné o el
  // retináculo extensor, que la consola no toma por la fascia («La fascia se ve al fondo de la herida abierta»), y a 10 px
  // ya está la piel. La fascia crural asoma en el borde de la rendija en algunos tramos, y fuera de la placa solo en la
  // punta proximal de la herida, que pasa 2 a 4 mm del extremo de la placa: se recorre la línea entera, de 2 en 2 %, del
  // centro hacia las puntas (diag-fascia.mjs y diag-fascia4.mjs, 2026-12-01).
  const vistos = {}
  const dondes = Array.from({ length: 51 }, (_, i) => i / 50).sort((x, y) => Math.abs(x - 0.5) - Math.abs(y - 0.5))
  for (const donde of dondes) {
    const p = await sonda(pagina, 'enLaIncision', capaHerida, donde)
    const p2 = await sonda(pagina, 'enLaIncision', capaHerida, Math.min(1, donde + 0.03))
    if (!p || !p2) continue
    const tx = p2.x - p.x, ty = p2.y - p.y, L = Math.hypot(tx, ty) || 1
    const nx = -ty / L, ny = tx / L
    for (const k of [0, 3, -3, 6, -6, 9, -9, 12, -12, 15, -15, 18, -18, 21, -21, 24, -24]) {
      const q = { x: p.x + nx * k, y: p.y + ny * k }
      if (evitar(q)) { vistos['(sobre un implante)'] = (vistos['(sobre un implante)'] ?? 0) + 1; continue }
      const r = await prueba(q, donde)
      if (r.x !== undefined) return r
      vistos[r.primero] = (vistos[r.primero] ?? 0) + 1
    }
  }
  console.log('  ', capaHerida, 'sin', acepta.source, 'a la vista fuera de la placa; se vio', JSON.stringify(vistos))
  return null
}

/** Corta con la tijera de hilos los cabos todavía largos: un clic en la punta de cada cabo, que cae fuera de la herida. */
export async function cortarLosCabos(pagina, t, datos) {
  let cortados = 0
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    const largos = ((await sonda(pagina, 'nudos')) || []).filter((n) => n.cabos === 'largo' && (n.cabo || n.enPantalla))
    if (!largos.length) break
    for (const n of largos) {
      const p = n.cabo ?? n.enPantalla
      await pagina.mouse.move(p.x, p.y); await pagina.waitForTimeout(200)
      await pagina.mouse.down(); await pagina.mouse.up()
      await pagina.waitForTimeout(350)
      await lejos(pagina)
      cortados++
      await t.quieto(2, datos)
    }
  }
  const quedan = ((await sonda(pagina, 'nudos')) || []).filter((n) => n.cabos === 'largo').length
  return { cortados, quedan }
}

async function cierre(c) {
  // Por planos, de lo hondo a lo superficial, como se cierra un abordaje lateral del tobillo: la fascia con Vicryl 2-0
  // corrido, el subcutáneo con Vicryl 3-0 corrido y la piel con Nylon 3-0 en puntos simples, que son los valores por
  // omisión del cuadro. Los cabos de la fascia se cortan antes de cerrar la piel, a 3 mm; los de la piel, a 5 mm, para
  // poder tomarlos al sacar los puntos. Los Farabeuf ya salieron antes de las radiografías.
  const { pagina, t } = c
  for (const cp of CAPAS) await capa(pagina, cp, true)
  await translucida(pagina, false)
  await soltar(pagina)
  await vistaCirugia(pagina, Number(process.env.MM_CIERRE ?? MM), GIRO)
  await lejos(pagina)
  await pagina.waitForTimeout(1200)
  const datos = { plano: 'abierta' }
  t.empezar('f9-cierre')
  await t.quieto(10, datos)
  console.log('  ', await pulsarRe(pagina, '^Cerrar la herida$'))
  await pagina.waitForTimeout(800)
  const elegido = await cuadroDelCierre(pagina)
  console.log('  cuadro', JSON.stringify(elegido))
  const esperado = [/Vicryl · Corrido/, /Vicryl · Corrido/, /Nylon · Simple/]
  const calibres = ['2-0', '3-0', '3-0']
  if (!elegido || elegido.length !== 3 || elegido.some((f, i) => !esperado[i].test(f.elegido) || f.calibre !== calibres[i])) {
    throw new Error('el cuadro del cierre no trae Vicryl 2-0 corrido, Vicryl 3-0 corrido y Nylon 3-0 simple')
  }
  // La fascia: un clic al fondo de la herida, sobre la fascia o el músculo y fuera de la placa.
  await cerrarMenus(pagina)
  console.log('  ', await pulsarRe(pagina, '^Cerrar la fascia$'))
  await pagina.waitForTimeout(600)
  const pf = await puntoDeLaHerida(pagina, 'fascia', /Fascia_crural|Peroneo|Extensor|Musculo|Músculo/)
  if (!pf) throw new Error('no se ve la fascia en la herida')
  console.log('   fascia en', JSON.stringify(pf))
  await pagina.mouse.move(pf.x, pf.y); await pagina.waitForTimeout(300)
  await pagina.mouse.down(); await pagina.mouse.up()
  await pagina.waitForTimeout(1500)
  await lejos(pagina)
  // Detrás del cierre la consola juzga los bordes («Bordes afrontados: …»): la línea del cierre no es siempre la última.
  const fascia = (await avisosRecientes(pagina, 3)).filter((x) => /^La fascia quedó cerrada/.test(x))
  console.log('  ', fascia[0])
  if (!/^La fascia quedó cerrada con una sutura continua de Vicryl 2-0/.test(fascia[0] ?? '')) throw new Error('la fascia no se cerró: ' + JSON.stringify(await avisosRecientes(pagina, 3)))
  datos.plano = 'fascia'
  // Sus cabos, antes de que la piel los tape, y fuera de cuadro. Largos, los del Vicryl se dibujan por encima de la piel,
  // a 25 mm de la herida y en todas direcciones (cr-1-fascia.jpg, 2026-12-01): en la toma eran un segundo de hilos
  // morados sueltos sobre la pierna. El cirujano los corta al anudar; la toma enseña la fascia ya cerrada y con los cabos
  // a 3 mm. Coger la tijera desarma el cierre: el cuadro se vuelve a abrir después.
  const sinCuadros = { quieto: async () => {} }
  console.log('  ', await elegir(pagina, 'Suturas', 'Tijera de hilos recta'), await enLaMano(pagina))
  await pagina.waitForTimeout(600)
  console.log('  cabos de la fascia', JSON.stringify(await cortarLosCabos(pagina, sinCuadros, datos)), (await avisosRecientes(pagina, 1))[0])
  await soltar(pagina)
  await lejos(pagina)
  await pagina.waitForTimeout(600)
  await t.quieto(16, datos)
  if (!(await cuadroDelCierre(pagina))) { console.log('  ', await pulsarRe(pagina, '^Cerrar la herida$')); await pagina.waitForTimeout(800) }
  console.log('  ', await pulsarRe(pagina, '^Cerrar el subcutáneo$'))
  await pagina.waitForTimeout(800)
  console.log('  ', (await avisosRecientes(pagina, 1))[0])
  datos.plano = 'subcutaneo'
  await t.quieto(10, datos)
  // La piel: un clic sobre ella, junto a un labio.
  console.log('  ', await pulsarRe(pagina, '^Cerrar la piel$'))
  await pagina.waitForTimeout(600)
  const labios = await sonda(pagina, 'labiosEnPantalla', 'piel', 0.5)
  const pp = labios?.mas ?? labios?.menos
  if (!pp) throw new Error('no se encuentran los labios de la piel')
  await pagina.mouse.move(pp.x, pp.y); await pagina.waitForTimeout(300)
  await pagina.mouse.down(); await pagina.mouse.up()
  await pagina.waitForTimeout(1500)
  await lejos(pagina)
  const piel = await avisosRecientes(pagina, 4)
  console.log('  ', piel.join(' | '))
  if (!piel.some((x) => /^La piel quedó cerrada con \d+ puntos simples de Nylon 3-0/.test(x) || /^Herida cerrada por planos/.test(x))) throw new Error('la piel no se cerró')
  // El cuadro se cierra con su X: ya no queda nada armado que desarmar.
  await pagina.evaluate(() => document.querySelector('[aria-label="Cerrar el cuadro"]')?.click())
  // Los cabos de la piel, también fuera de cuadro y por lo mismo: los catorce puntos con sus cabos largos se cruzan en
  // equis sobre la herida (cr-3-piel-cabos-largos.jpg), y cortarlos de a uno era la mitad de la toma. «La sutura está fea»
  // era el reparo del traumatólogo: lo que queda en pantalla es la piel terminada, puntos simples parejos con los cabos a
  // 5 mm, el doble de tiempo que antes.
  datos.plano = 'piel'
  console.log('  ', await elegir(pagina, 'Suturas', 'Tijera de hilos recta'), await enLaMano(pagina))
  await pagina.waitForTimeout(600)
  console.log('  cabos de la piel', JSON.stringify(await cortarLosCabos(pagina, sinCuadros, datos)), (await avisosRecientes(pagina, 1))[0])
  await soltar(pagina)
  await lejos(pagina)
  await pagina.waitForTimeout(800)
  // Las cabezas no asoman: la piel se abulta sobre la placa (D-340). Sin la marca de la cara de dentro no se abulta, y así
  // queda si la pestaña se retomó con «Seguir donde lo dejó» (ensayo-cierre.log, 2026-12-01): la grabación va de corrido.
  const bulto = await sonda(pagina, 'abultamientoDeLaPiel')
  console.log('   abultamiento', JSON.stringify(bulto))
  if (!(bulto ?? []).some((b) => /^Piel/.test(b.nodo) && b.mm > 0)) throw new Error('la piel no se abultó sobre la placa: las cabezas asoman')
  await t.quieto(16, datos)
  datos.plano = 'cerrada'
  await t.quieto(32, datos)
  t.terminar()
  c.cierre = { fascia: fascia[0], piel, nudos: await sonda(pagina, 'nudos'), abultamiento: bulto }
  writeFileSync(`${c.S}/cierre-dicho.json`, JSON.stringify(c.cierre, null, 1))
  console.log('  avisos', await avisosRecientes(pagina, 3))
}

async function capturas(c) {
  // La herida cerrada, de cerca y con la sala detrás, para la lámina del informe; se elige después la que sirve.
  const { pagina, S } = c
  for (const cp of CAPAS) await capa(pagina, cp, true)
  await translucida(pagina, false)
  for (const [mm, g, alto] of [[300, GIRO, 0.95], [420, GIRO - 20, 0.95], [700, GIRO - 30, 0.9]]) {
    await sonda(pagina, 'mirarAlrededor', DISTAL, alto, mm, g)
    await pagina.waitForTimeout(1500)
    await vista(pagina, c.cdp, S, `cierre-${mm}-${g}`)
  }
}

async function capasDespues(c) {
  await pasadas(c, 'c-despues', CAMINO_DESPUES)
}

export const FASES = { antes, capasAntes, apertura, incision, separadores, fascia, reduccion, traccion, periostio, placa, tornillos, despues, cierre, capturas, capasDespues }

export default async function grabar(ctx) {
  const { pagina, S } = ctx
  const c = { pagina, contexto: ctx.contexto, S }
  c.cdp = process.env.SEGUIR === '1' ? await seguir(ctx) : await preparar(ctx)
  c.t = nuevaToma(pagina, { send: (...a) => c.cdp.send(...a) }, S, process.env.GRABAR === '1')
  await ponerMirar(pagina, false)
  const nombres = Object.keys(FASES)
  const desde = nombres.indexOf(process.env.DESDE ?? nombres[0]), hasta = nombres.indexOf(process.env.HASTA ?? nombres[nombres.length - 1])
  for (const f of nombres.slice(desde, hasta + 1)) {
    if (await sinSesion(pagina)) throw new Error('la sesión se cerró: ¿se entró con la misma cuenta en otro navegador?')
    const t0 = Date.now()
    console.log('== fase', f)
    await FASES[f](c)
    await vista(pagina, c.cdp, S, `k-${f}`)
    console.log('   ', ((Date.now() - t0) / 1000).toFixed(0), 's')
  }
}

/**
 * Abre la hoja i de los separadores puestos a `mm` con la barra del panel, que mueve solo la elegida (la rueda y el
 * arrastre derecho mueven la pareja). El panel se ve con el Farabeuf en la mano.
 */
export const abrirHoja = (pagina, i, mm) => pagina.evaluate(async ([i, mm]) => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms))
  const b = [...document.querySelectorAll('.consola-separadores li button.consola-separador-nombre')][i]
  if (!b) return 'no hay hoja ' + i
  b.click(); await espera(300)
  const r = document.querySelector('input[type=range][aria-label^="Apertura de"]')
  if (!r) return 'sin barra'
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(r, String(mm))
  r.dispatchEvent(new Event('input', { bubbles: true }))
  r.dispatchEvent(new Event('change', { bubbles: true }))
  await espera(500)
  return [...document.querySelectorAll('.consola-separadores li button.consola-separador-nombre')][i].textContent.replace(/\s+/g, ' ').trim()
}, [i, mm])

/** Cuál de las hojas puestas sostiene el labio de atrás: la de borde más abajo en la toma. */
export const hojaDeAtras = async (pagina) => {
  const s = (await sonda(pagina, 'separadores')) || []
  let mejor = -1, y = -Infinity
  s.forEach((q, i) => { const b = q.enPantalla?.borde; if (b && b.y > y) { y = b.y; mejor = i } })
  return mejor
}
