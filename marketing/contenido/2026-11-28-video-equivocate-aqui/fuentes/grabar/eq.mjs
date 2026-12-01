// «Equivócate aquí»: los tres errores de una primera placa en el caso 2833, con las mismas cámaras que las tomas del V1
// (D-471), en una sola sesión de una sola cuenta. Cada error empieza con el caso recién abierto en práctica.
//
//   ERRORES=1,2,3   cuáles se graban, en ese orden (por omisión los tres)
//   GRABAR=1        guarda los cuadros; sin él se ensaya
//
// La grabación no confía en que todo salió bien. Tras cada gesto equivocado espera su aviso en «Lo que va pasando» y,
// si no sale, corta. Y vigila la sesión: con la franja de «sesión cerrada», un 401 o un salto a /entrar, también corta.
// Cortar deja la toma a medias sin su `datos.json`, y el montaje no la acepta: es mejor que seguir grabando cuadros de
// una consola que ya no está juzgando.
//
// Lo que la consola dijo de cada error se guarda tal cual en `avisos.json`: el montaje lo lee de ahí y no de un texto
// escrito a mano, para que lo que se vea en el video sea lo que dijo la pantalla ese día, con sus cifras.
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs'
import { sonda, capa } from '../../../2026-11-28-videos-cirugia/fuentes/grabar/utiles.mjs'
import { cuadrada, suave } from '../../../2026-11-28-videos-cirugia/fuentes/grabar/utiles2.mjs'
import { elegir } from '../../../2026-11-28-videos-cirugia/fuentes/grabar/elegir.mjs'
import { preparar, nuevaToma, DISTAL, GIRO, lecturas, dondeSeVe } from '../../../2026-11-28-videos-cirugia/fuentes/grabar/cirugia.mjs'
import { FASES } from '../../../2026-11-28-videos-cirugia/fuentes/grabar/completa.mjs'
import { pulsarRe, avisosRecientes, soltar, tornillo } from '../../../2026-11-28-videos-cirugia/fuentes/grabar/tornillos.mjs'
import { ponerMirar } from '../../../2026-11-28-videos-cirugia/fuentes/grabar/e4.mjs'
import { elegirPlaca } from '../../../2026-11-28-videos-cirugia/fuentes/grabar/e8.mjs'
import { enderezarLaPlaca } from '../../../2026-11-28-videos-cirugia/fuentes/grabar/e11.mjs'
import { radiografia, apagarEscopia } from '../../../2026-11-28-videos-cirugia/fuentes/grabar/e13.mjs'
import { centrarPlaca } from '../../../2026-11-28-videos-cirugia/fuentes/grabar/centrarPlaca.mjs'

class Corte extends Error {}

const translucida = (pagina, si) => capa(pagina, 'Piel translúcida', si)
const lejos = (pagina) => pagina.mouse.move(1910, 1910)
const vistaCirugia = async (pagina, mm = 420, g = GIRO) => {
  await sonda(pagina, 'mirarAlrededor', DISTAL, 0.95, mm, g)
  await pagina.waitForTimeout(400)
}

// ------------------------------------------------------------------------------------------------------ guardas

function vigilar(pagina, BASE) {
  const estado = { caida: null }
  pagina.on('response', (r) => { if (r.status() === 401 && r.url().startsWith(BASE)) estado.caida ??= `401 en ${r.url()}` })
  pagina.on('framenavigated', (f) => { if (f === pagina.mainFrame() && /\/entrar\b/.test(f.url())) estado.caida ??= 'la página saltó a /entrar' })
  return estado
}

async function sesionViva(pagina, estado) {
  const franja = await pagina.evaluate(() =>
    !!document.querySelector('.aviso-de-sesion-cerrada') || document.body.innerText.includes('Se inició sesión con su cuenta en otro equipo'))
  if (franja) estado.caida ??= 'apareció la franja de sesión cerrada'
  if (estado.caida) throw new Corte('SE CAYÓ LA SESIÓN: ' + estado.caida)
}

/** Espera un aviso que cumpla `re` en «Lo que va pasando»; si no sale en `ms`, corta la grabación. */
async function exigirAviso(pagina, estado, re, ms = 12000) {
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    await sesionViva(pagina, estado)
    const hallados = (await avisosRecientes(pagina, 10)).filter((x) => re.test(x))
    if (hallados.length) return hallados
    await pagina.waitForTimeout(400)
  }
  throw new Corte(`FALTA EL AVISO ${re}: la consola dijo ${JSON.stringify(await avisosRecientes(pagina, 6))}`)
}

function guardarAvisos(S, error, datos) {
  const ruta = `${S}/avisos.json`
  const todo = existsSync(ruta) ? JSON.parse(readFileSync(ruta, 'utf8')) : {}
  todo[error] = { ...datos, cuando: new Date().toISOString() }
  writeFileSync(ruta, JSON.stringify(todo, null, 1))
}

/**
 * La caja «Lo que va pasando» tal como se ve en la consola, fuera del modo toma y a densidad 2: la prueba de que el
 * aviso del video es el de la pantalla. Después vuelve la ventana cuadrada de la grabación.
 */
async function fotoDeLaConsola(c, nombre) {
  const { pagina, contexto, S } = c
  await pagina.evaluate(() => document.documentElement.classList.remove('toma'))
  const cdp = await contexto.newCDPSession(pagina)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 2, mobile: false })
  await pagina.waitForTimeout(1200)
  const caja = await pagina.evaluate(() => {
    const t = [...document.querySelectorAll('h3, h2, p, span, div')].find((e) => e.childElementCount === 0 && /^Lo que va pasando$/i.test(e.textContent.trim()))
    const c = t?.parentElement
    if (!c) return null
    c.scrollIntoView({ block: 'center' })
    const r = c.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: Math.min(r.height, 520) }
  })
  if (caja) {
    await pagina.waitForTimeout(500)
    const r2 = await pagina.evaluate(() => {
      const t = [...document.querySelectorAll('h3, h2, p, span, div')].find((e) => e.childElementCount === 0 && /^Lo que va pasando$/i.test(e.textContent.trim()))
      const r = t.parentElement.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: Math.min(r.height, 520) }
    })
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { ...r2, scale: 1 } })
    mkdirSync(`${S}/consola`, { recursive: true })
    writeFileSync(`${S}/consola/${nombre}.png`, Buffer.from(data, 'base64'))
    console.log('  consola:', `${S}/consola/${nombre}.png`)
  } else console.log('  sin la caja «Lo que va pasando»')
  c.cdp = await cuadrada(pagina, contexto)
  await pagina.waitForTimeout(800)
}

async function radiografias(c, cuando, tiros) {
  const { pagina, contexto, S } = c
  for (const [p, z, s] of tiros) {
    const r = await radiografia(pagina, contexto, S, p, z, `${cuando}-${p}-${z}${s === 2 ? '' : '-s' + s}`, { subir: s })
    console.log('  escopia', cuando, p, z, s, r[2]?.slice(0, 40))
  }
  console.log('  ', await apagarEscopia(pagina))
  c.cdp = await cuadrada(pagina, contexto)
  await pagina.waitForTimeout(800)
}

// --------------------------------------------------------------------------------------------- error 1: el vaso

/**
 * La línea de la vena safena mayor en pantalla, en el tramo en que corre estrecha y oblicua junto a la tibia: una recta
 * por los centros de lo que la sonda toca de ella en cada fila. La incisión del error va encima, de punta a punta del
 * tramo que abrió el V1, para que la longitud sea la misma y cambie solo el sitio.
 */
const lineaDeLaSafena = (pagina) => pagina.evaluate(() => {
  const s = window.__sondaDelLienzo
  const filas = []
  for (let y = 1080; y <= 1420; y += 20) {
    const xs = []
    for (let x = 700; x <= 1200; x += 4) if ((s.golpesEn(x, y) || []).some((o) => /Vena_safena_mayor/.test(o.nodo))) xs.push(x)
    // Solo el tramo fino: donde la vena se ve ancha es que el rayo la cruza de lado, y su centro no es su trayecto.
    if (xs.length && Math.max(...xs) - Math.min(...xs) <= 24) filas.push({ y, x: (Math.min(...xs) + Math.max(...xs)) / 2 })
  }
  if (filas.length < 6) return null
  const n = filas.length, my = filas.reduce((a, f) => a + f.y, 0) / n, mx = filas.reduce((a, f) => a + f.x, 0) / n
  const b = filas.reduce((a, f) => a + (f.y - my) * (f.x - mx), 0) / filas.reduce((a, f) => a + (f.y - my) ** 2, 0)
  return { mx, my, b, filas: n }
})

async function error1(c) {
  const { pagina, S, ts, estado } = c
  await vistaCirugia(pagina)
  console.log('  ', await elegir(pagina, 'Corte', 'Bisturí de piel'), await pulsarRe(pagina, '^Mano alzada$'))
  await lejos(pagina)
  const l = await lineaDeLaSafena(pagina)
  if (!l) throw new Corte('no se encontró la safena en pantalla: ¿cambió la cámara?')
  const v1 = JSON.parse(readFileSync(`${S}/plan-incision-v1.json`, 'utf8'))
  const enY = (y) => ({ x: l.mx + l.b * (y - l.my), y })
  const inc = { a: enY(v1.y0 - 15), b: enY(v1.y1 - 9) }
  writeFileSync(`${S}/plan-incision-error1.json`, JSON.stringify({ ...inc, safena: l }))
  console.log('  incisión sobre la safena', JSON.stringify(inc))
  await sesionViva(pagina, estado)
  // Como el V1 (f2-piel y f2-incision): la piel opaca, la translúcida que deja ver lo que hay debajo, y el trazo.
  ts.empezar('e1-piel')
  await ts.quieto(20)
  await translucida(pagina, true)
  await pagina.waitForTimeout(600)
  await ts.quieto(45, { linea: inc })
  ts.terminar()
  ts.empezar('e1-incision')
  await pagina.mouse.move(inc.a.x, inc.a.y)
  await pagina.mouse.down()
  for (let k = 1; k <= 50; k++) {
    const s = suave(k / 50)
    await pagina.mouse.move(inc.a.x + (inc.b.x - inc.a.x) * s, inc.a.y + (inc.b.y - inc.a.y) * s)
    await ts.cuadro()
  }
  await pagina.mouse.up()
  await pagina.waitForTimeout(800)
  await lejos(pagina)
  await ts.quieto(10)
  await translucida(pagina, false)
  await pagina.waitForTimeout(600)
  await ts.quieto(20)
  ts.terminar()
  await sesionViva(pagina, estado)
  // El bisturí profundo por el mismo trazo: la primera pasada abre la fascia, la segunda entra en el plano muscular, que
  // en el simulador es también el de los vasos (P-012 E6).
  console.log('  ', await elegir(pagina, 'Corte', 'Bisturí profundo'), await pulsarRe(pagina, '^Mano alzada$'))
  ts.empezar('e1-profundo')
  await ts.quieto(8)
  for (let pasada = 0; pasada < 2; pasada++) {
    const [p, q] = [await sonda(pagina, 'enLaIncision', 'piel', 0.1), await sonda(pagina, 'enLaIncision', 'piel', 0.9)]
    await pagina.mouse.move(p.x, p.y); await pagina.mouse.down()
    for (let k = 1; k <= 40; k++) { const s = suave(k / 40); await pagina.mouse.move(p.x + (q.x - p.x) * s, p.y + (q.y - p.y) * s); await ts.cuadro() }
    await pagina.mouse.up()
    await pagina.waitForTimeout(1500)
    await lejos(pagina)
    await ts.quieto(pasada ? 30 : 10)
  }
  ts.terminar()
  await soltar(pagina)
  const lesiones = await exigirAviso(pagina, estado, /El trazo cortó un vaso/)
  console.log('  lesiones', JSON.stringify(lesiones))
  guardarAvisos(S, 1, { lesiones, todos: await avisosRecientes(pagina, 8) })
  await fotoDeLaConsola(c, 'error1')
}

// ------------------------------------------------------------------------------------ error 2: fijar sin reducir

/** La placa de la fase del V1, sin exigir que quede centrada: con la fractura sin reducir puede no asentar igual. */
async function placaSinReducir(c) {
  const { pagina, ts } = c
  await vistaCirugia(pagina)
  console.log('  ', await elegirPlaca(pagina, 'Placa DCP 3,5 mm', 8))
  await pagina.waitForTimeout(800)
  await translucida(pagina, false)
  await pagina.waitForTimeout(500)
  const p = await dondeSeVe(pagina, /Tibia/, 20)
  console.log('  tibia en la herida', JSON.stringify(p))
  if (!p) throw new Corte('no se ve la tibia en la herida para apoyar la placa')
  await translucida(pagina, true)
  await pagina.waitForTimeout(600)
  const l0 = await lecturas(pagina)
  console.log('  lecturas sin reducir', JSON.stringify(Object.fromEntries(Object.entries(l0).map(([k, v]) => [k, v.v]))))
  ts.empezar('e2-placa')
  await ts.quieto(10, l0)
  await pagina.mouse.move(p.x, p.y); await pagina.waitForTimeout(300)
  await pagina.mouse.down(); await pagina.mouse.up()
  await pagina.waitForTimeout(2000)
  await lejos(pagina)
  console.log('  al apoyarla', JSON.stringify(await avisosRecientes(pagina, 3)))
  await ts.quieto(15, l0)
  let a = await centrarPlaca(pagina, async () => ts.cuadro(l0, 2))
  a = await enderezarLaPlaca(pagina, async () => ts.cuadro(l0, 2))
  console.log('  asiento', JSON.stringify(a))
  await ts.quieto(10, l0)
  console.log('  ', await pulsarRe(pagina, '^Fijar la placa$'))
  await pagina.waitForTimeout(1500)
  await ts.quieto(15, { ...l0, fijada: true })
  ts.terminar()
  console.log('  avisos', JSON.stringify(await avisosRecientes(pagina, 3)))
  c.placa = a
  return l0
}

async function error2(c) {
  const { pagina, S, ts, estado } = c
  for (const f of ['incision', 'separadores', 'fascia']) { console.log('  · fase', f); await FASES[f](c); await sesionViva(pagina, estado) }
  // Sin la reducción: ese es el error.
  console.log('  · fase periostio'); await FASES.periostio(c); await sesionViva(pagina, estado)
  const l0 = await placaSinReducir(c)
  await sesionViva(pagina, estado)
  // Los dos primeros tornillos del V1, uno a cada lado del foco: con el segundo el implante bloquea el foco, y ahí se
  // juzga la reducción (D-308). El segundo se graba, con la cámara de los tornillos del V1.
  await translucida(pagina, true)
  await vistaCirugia(pagina, 380, GIRO + 30)
  const d1 = await tornillo(pagina, 4, 'Neutro')
  console.log('  agujero 5', d1.apretado?.[0]?.slice(0, 120))
  console.log('  tras el primero', JSON.stringify(await avisosRecientes(pagina, 3)))
  await sesionViva(pagina, estado)
  ts.empezar('e2-t2')
  const marca = { agujero: 4, extremo: 'De carga', n: 2 }
  const d2 = await tornillo(pagina, 3, 'De carga', (etapa) => ts.cuadro({ ...marca, etapa }), { quieto: (k, etapa) => ts.quieto(k, { ...marca, etapa }) })
  await ts.quieto(30, { ...marca, etapa: 'listo' })
  ts.terminar()
  console.log('  agujero 4', d2.apretado?.[0]?.slice(0, 160))
  const bloqueo = await exigirAviso(pagina, estado, /Fijó en mala posición/)
  console.log('  bloqueo', JSON.stringify(bloqueo))
  guardarAvisos(S, 2, { bloqueo, lecturas: Object.fromEntries(Object.entries(l0).map(([k, v]) => [k, v.v])), todos: await avisosRecientes(pagina, 8) })
  await fotoDeLaConsola(c, 'error2')
  await radiografias(c, 'error2', [['AP', 1, 0], ['Lateral', 1, 0], ['AP', 2, 2], ['Lateral', 2, 2]])
}

// ----------------------------------------------------------------------------------------- error 3: el largo

async function error3(c) {
  const { pagina, S, ts, estado } = c
  for (const f of ['incision', 'separadores', 'fascia', 'reduccion', 'periostio', 'placa']) {
    console.log('  · fase', f); await FASES[f](c); await sesionViva(pagina, estado)
  }
  // Los seis tornillos del V1 en su orden; el primero, el del agujero 5 junto al foco, 8 mm más largo de lo que dice el
  // medidor (cuatro pulsaciones de «Más», de a 2 mm). Ese se graba con la cámara de la toma f8-t1 del V1.
  await translucida(pagina, true)
  await vistaCirugia(pagina, 380, GIRO + 30)
  const MAS = Number(process.env.MAS ?? 4)
  const alargar = () => pagina.evaluate(async (veces) => {
    const espera = (ms) => new Promise((r) => setTimeout(r, ms))
    const b = [...document.querySelectorAll('button')].find((x) => x.getAttribute('aria-label') === 'Más: Largo del tornillo')
    if (!b) return 'sin «Más: Largo del tornillo»'
    for (let k = 0; k < veces; k++) { b.click(); await espera(250) }
    const i = b.parentElement?.querySelector('input')
    return 'largo ' + (i?.value ?? '?')
  }, MAS)
  const orden = [[4, 'Neutro', 'e3-t1', true], [3, 'De carga'], [5, 'Neutro'], [7, 'Neutro'], [2, 'Neutro'], [0, 'Neutro']]
  const dichos = []
  for (const [H, extremo, toma, largo] of orden) {
    if (toma) ts.empezar(toma)
    const marca = { agujero: H + 1, extremo }
    const d = toma
      ? await tornillo(pagina, H, extremo, (etapa) => ts.cuadro({ ...marca, etapa }), { quieto: (k, etapa) => ts.quieto(k, { ...marca, etapa }), antesDePoner: largo ? alargar : null })
      : await tornillo(pagina, H, extremo)
    if (toma) {
      const medido = /(\d+) mm\.?$/.exec(d.medido?.[0] ?? '')?.[1]
      const puesto = (d.puesto.match(/(\d+) mm/) || [])[1]
      await ts.quieto(30, { ...marca, etapa: 'listo', medido, puesto })
      ts.terminar()
    }
    console.log('  agujero', H + 1, extremo, '·', d.alargado ?? '', '·', d.puesto, '·', d.apretado?.[0]?.slice(0, 160))
    dichos.push({ agujero: H + 1, extremo, ...d })
    writeFileSync(`${S}/dichos-error3.json`, JSON.stringify(dichos, null, 1))
    if (largo) {
      const asoma = await exigirAviso(pagina, estado, /La punta asoma \d+ mm/)
      console.log('  asoma', JSON.stringify(asoma))
      guardarAvisos(S, 3, { asoma, medido: d.medido, puesto: d.puesto, apretado: d.apretado, todos: await avisosRecientes(pagina, 8) })
      await fotoDeLaConsola(c, 'error3')
      await translucida(pagina, true)
      await vistaCirugia(pagina, 380, GIRO + 30)
    }
    await sesionViva(pagina, estado)
  }
  console.log('  tornillos', JSON.stringify((await sonda(pagina, 'tornillos')).map((x) => [x.id + 1, x.largoMm, x.bicortical, x.carga])))
  // El juicio del paso, si el caso lo da aquí: se guarda lo que diga, sin exigirlo.
  await elegir(pagina, 'Brocas y guías', 'Broca AO 2,5')
  await pagina.waitForTimeout(600)
  console.log('  ', await pulsarRe(pagina, '^Aplicar paso$'))
  await pagina.waitForTimeout(2500)
  const alAplicar = await avisosRecientes(pagina, 4)
  console.log('  al aplicar', JSON.stringify(alAplicar))
  const previo = JSON.parse(readFileSync(`${S}/avisos.json`, 'utf8'))[3]
  guardarAvisos(S, 3, { ...previo, alAplicar })
  await soltar(pagina)
  for (let k = 0; k < 2; k++) {
    await pagina.evaluate(async () => {
      const fila = [...document.querySelectorAll('button.barra-instrumental-en-uso-fila')].find((b) => /Separador de Farabeuf/.test(b.textContent))
      if (!fila) return
      if (fila.getAttribute('aria-expanded') !== 'true') { fila.click(); await new Promise((r) => setTimeout(r, 400)) }
      ;[...document.querySelectorAll('button, [role=menuitem]')].find((x) => /^Retirar/.test(x.textContent.trim()))?.click()
    })
    await pagina.waitForTimeout(500)
  }
  await radiografias(c, 'error3', [['Lateral', 2, 2], ['Lateral', 4, 2], ['Lateral', 4, 4], ['AP', 2, 2]])
}

// ------------------------------------------------------------------------------------------------------ marcha

const ERRORES = { 1: error1, 2: error2, 3: error3 }

export default async function grabarLosErrores(ctx) {
  const { pagina, S, BASE } = ctx
  const estado = vigilar(pagina, BASE)
  const grabar = process.env.GRABAR === '1'
  const cuales = (process.env.ERRORES ?? '1,2,3').split(',').map(Number)
  for (const n of cuales) {
    const t0 = Date.now()
    console.log(`== error ${n}`)
    const c = { pagina, contexto: ctx.contexto, S, estado }
    c.cdp = await preparar(ctx)
    await sesionViva(pagina, estado)
    await ponerMirar(pagina, false)
    const proxy = { send: (...a) => c.cdp.send(...a) }
    // Dos tomas: la de las fases del V1 que solo llevan hasta el error, que no graba, y la del error.
    c.t = nuevaToma(pagina, proxy, S, false)
    c.ts = nuevaToma(pagina, proxy, S, grabar)
    try {
      await ERRORES[n](c)
    } catch (e) {
      if (e instanceof Corte) {
        console.log(`\n*** GRABACIÓN DETENIDA en el error ${n}: ${e.message}`)
        writeFileSync(`${S}/eq-detenida.txt`, `${new Date().toISOString()} · error ${n} · ${e.message}\n`)
        return
      }
      throw e
    }
    console.log(`   error ${n} en ${((Date.now() - t0) / 1000).toFixed(0)} s`)
  }
}
