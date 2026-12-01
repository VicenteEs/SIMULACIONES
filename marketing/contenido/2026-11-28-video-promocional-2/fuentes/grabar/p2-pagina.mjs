// El recorrido por la página del video nuevo, cuadro a cuadro, en escritorio (FORMATO=h: 1440 × 810 a densidad 2) o en
// teléfono (FORMATO=v: 412 × 732 a densidad 3). Cada tramo es una toma `r-<formato>-<tramo>` con, por cuadro, dónde está
// el puntero y si se pulsa: el montaje dibuja el puntero (escritorio) o el toque (teléfono) encima.
//
// Una captura tarda 230–330 ms, así que el tiempo de la página no puede correr solo: las animaciones (las apariciones al
// desplazarse, los interruptores) se pausan y se adelantan a mano 1/30 s por cuadro, y los videos de la página igual,
// con un seek por cuadro. Sin eso las apariciones se ven a saltos y el video de la rodilla corre diez veces más rápido.
// SOLO=hero,capas elige tramos; ENSAYO=1 saca solo el primer y el último cuadro.
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'

const F = process.env.FORMATO || 'h'
const [W, AL, DSF, MOVIL] = F === 'h' ? [1440, 810, 2, false] : [412, 732, 3, true]
const SOLO = process.env.SOLO ? process.env.SOLO.split(',') : null
const ENSAYO = process.env.ENSAYO === '1'
const DT = 1000 / 30

const LIMPIAR = `nextjs-portal{display:none!important} html{scroll-behavior:auto!important} *:focus,*:focus-visible{outline:none!important}
  .aviso-vista{display:none!important} a[href^="/admin-panel"]{display:none!important}`

// El reloj de la página: cada animación que aparece se pausa y su tiempo lo pone `__avanzar`. Las que terminan se dan por
// terminadas para que el estilo quede en su valor final y salgan de la lista.
const RELOJ = () => {
  const R = { t: 0, vistas: new Map() }
  window.__avanzar = async (dt) => {
    R.t += dt
    for (const a of document.getAnimations()) {
      if (!R.vistas.has(a)) { R.vistas.set(a, R.t - dt); a.pause() }
      const ct = R.t - R.vistas.get(a)
      const fin = a.effect?.getComputedTiming?.().endTime ?? Infinity
      if (Number.isFinite(fin) && ct >= fin) { try { a.finish() } catch { a.currentTime = fin } } else a.currentTime = ct
    }
    const esperas = []
    for (const v of document.querySelectorAll('video')) {
      if (!v.__mio) { v.__mio = true; v.pause(); v.__t = v.currentTime || 0 }
      if (!(v.duration > 0)) continue
      v.__t = (v.__t + dt / 1000) % v.duration
      esperas.push(new Promise((r) => { v.addEventListener('seeked', r, { once: true }); setTimeout(r, 600) }))
      v.currentTime = v.__t
    }
    await Promise.all(esperas)
  }
}

// Quita de la imagen lo que es de la base de pruebas (como en el primer video): avisos de material de demostración y
// etiquetas «prueba».
const limpiarTextos = () => {
  const frase = /\s*Material de demostración, no revisado clínicamente\.\s*Sirve para comprobar que la plataforma funciona, no para estudiar\./g
  for (const e of [...document.querySelectorAll('aside, .aviso, [class*=atencion], [class*=aviso]')]) if (/Material de demostración/.test(e.innerText)) e.remove()
  for (const e of [...document.querySelectorAll('button, a, span, li')]) if (/^\s*prueba\s*$/i.test(e.innerText) || (/PRUEBA/.test(e.innerText) && e.innerText.length < 120)) e.style.display = 'none'
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n; (n = w.nextNode());) if (frase.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(frase, '')
  for (const e of [...document.querySelectorAll('div, section, article')]) if (e.childElementCount < 6 && /Material de demostración/.test(e.innerText) && e.innerText.length < 400) e.style.display = 'none'
  // La cuenta con la que se graba no es de nadie: su nombre y «Salir» no salen en la barra.
  for (const e of [...document.querySelectorAll('a, button, span')]) if (/^(Cuenta de prueba local|Salir)$/.test(e.textContent.trim())) (e.closest('a, button') || e).style.visibility = 'hidden'
  // Un enlace de prueba entre los relacionados de la ficha.
  for (const e of [...document.querySelectorAll('a')]) if (/como el caso 11/.test(e.textContent)) e.style.display = 'none'
}

const suave = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

/** Una toma: lleva el puntero, el desplazamiento y los cuadros. */
function grabadora(p, cdp, S, nombre) {
  const dir = `${S}/tomas/${nombre}`
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  const datos = []
  let i = 0
  const g = {
    puntero: { x: W * 0.72, y: AL * 0.78 }, pulsa: 0, toque: null,
    async cuadro() {
      if (!MOVIL) await p.mouse.move(g.puntero.x, g.puntero.y)
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      await p.evaluate((dt) => window.__avanzar(dt), DT)
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(r)))
      if (!ENSAYO || i === 0) {
        const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90 })
        writeFileSync(`${dir}/${String(i).padStart(4, '0')}.jpg`, Buffer.from(data, 'base64'))
      }
      datos.push({ x: Math.round(g.puntero.x), y: Math.round(g.puntero.y), pulsa: g.pulsa, toque: g.toque, y0: await p.evaluate(() => Math.round(scrollY)) })
      if (g.pulsa > 0) g.pulsa = Math.max(0, g.pulsa - 1)
      i++
    },
    async quieto(n) { for (let k = 0; k < n; k++) await g.cuadro() },
    async desplazar(y1, n) {
      const y0 = await p.evaluate(() => scrollY)
      for (let k = 1; k <= n; k++) { await p.evaluate((y) => window.scrollTo(0, y), y0 + (y1 - y0) * suave(k / n)); await g.cuadro() }
    },
    /** El puntero hasta el centro de un elemento (en escritorio; en teléfono no hay puntero que mover). */
    async ir(selector, n, texto = null) {
      const r = await rect(p, selector, texto)
      if (!r) throw new Error(`no está ${selector} ${texto ?? ''}`)
      const a = { ...g.puntero }, b = { x: r.x + r.w / 2, y: r.y + r.h / 2 }
      for (let k = 1; k <= n; k++) { const s = suave(k / n); g.puntero = { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s }; await g.cuadro() }
      return b
    },
    async pulsar(selector, texto = null) {
      const r = await rect(p, selector, texto)
      if (!r) throw new Error(`no está ${selector} ${texto ?? ''}`)
      const c = { x: r.x + r.w / 2, y: r.y + r.h / 2 }
      g.puntero = c; g.pulsa = 8
      if (MOVIL) g.toque = { ...c, desde: i }
      await p.mouse.click(c.x, c.y)
    },
    terminar() { writeFileSync(`${dir}/datos.json`, JSON.stringify(datos)); console.log('  toma', nombre, i, 'cuadros'); return i },
  }
  return g
}

const rect = (p, selector, texto) => p.evaluate(([s, t]) => {
  const e = [...document.querySelectorAll(s)].find((x) => !t || x.textContent.replace(/\s+/g, ' ').trim() === t)
  if (!e) return null
  const r = e.getBoundingClientRect()
  return { x: r.x, y: r.y, w: r.width, h: r.height }
}, [selector, texto])
const arriba = (p, selector, margen = 0) => p.evaluate(([s, m]) => { const e = document.querySelector(s); return e ? Math.max(0, Math.round(e.getBoundingClientRect().top + scrollY - m)) : 0 }, [selector, margen])

async function abrir(contexto, BASE, ruta, { residente = false } = {}) {
  const p = await contexto.newPage()
  const cdp = await contexto.newCDPSession(p)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: AL, deviceScaleFactor: DSF, mobile: MOVIL })
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: MOVIL })
  await p.addInitScript(RELOJ)
  if (residente) {
    await p.goto(BASE + '/', { waitUntil: 'networkidle', timeout: 180000 })
    await p.evaluate(() => fetch('/api/vista-previa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rol: 'lector' }) }).then((r) => r.status))
  }
  await p.goto(BASE + ruta, { waitUntil: 'networkidle', timeout: 180000 })
  await p.addStyleTag({ content: LIMPIAR })
  await p.evaluate(limpiarTextos)
  await p.waitForTimeout(2500)
  return { p, cdp }
}

// ------------------------------------------------------------------------------------------------------- tramos

const TRAMOS = {
  // La portada pública, arriba: el título y las tres figuras (piel, músculo, hueso).
  async hero(g, p) {
    await g.quieto(30)
    await g.desplazar(MOVIL ? 90 : 60, 60)
  },
  // «Recorre el cuerpo capa por capa»: se baja a la sección y se pulsa Músculo y luego Hueso.
  async capas(g, p) {
    // Hasta que el selector Piel · Músculo · Hueso quede a la vista, cerca del borde de abajo, con la figura encima: en
    // la primera prueba se paraba en el título y los clics caían fuera de la pantalla.
    const pie = await p.evaluate(() => { const b = [...document.querySelectorAll('#modulos button')].find((x) => x.textContent.trim() === 'Hueso'); return b ? b.getBoundingClientRect().bottom + scrollY : 0 })
    const destino = Math.round(pie - (AL - (MOVIL ? 150 : 70)))
    await p.evaluate((y) => window.scrollTo(0, y), Math.max(0, destino - (MOVIL ? 380 : 300)))
    await g.quieto(2)
    await g.desplazar(destino, 36)
    await g.quieto(8)
    const sel = '#modulos button'
    await g.ir(sel, 14, 'Piel'); await g.pulsar(sel, 'Piel'); await g.quieto(14)
    await g.ir(sel, 12, 'Músculo'); await g.pulsar(sel, 'Músculo'); await g.quieto(26)
    await g.ir(sel, 12, 'Hueso'); await g.pulsar(sel, 'Hueso'); await g.quieto(30)
  },
  // La ficha de la fractura de la diáfisis tibial, como la ve un residente.
  async ficha(g, p) {
    await g.quieto(20)
    await g.desplazar(MOVIL ? 520 : 380, 70)
    await g.quieto(15)
  },
  // «Aprende qué buscar y qué significa lo que encuentras», con la rodilla en movimiento.
  async examina(g, p) {
    const y = await arriba(p, '#examina', MOVIL ? -60 : 40)
    await p.evaluate((y) => window.scrollTo(0, y), Math.max(0, y - 320))
    await g.quieto(2)
    await g.desplazar(y, 40)
    await g.quieto(16)
    await g.desplazar(y + (MOVIL ? 380 : 160), 50)
  },
  // El paso a paso de la técnica: se baja y se pasa al paso siguiente.
  async tecnica(g, p) {
    await g.quieto(16)
    await g.desplazar(MOVIL ? 260 : 60, 40)
    const sel = 'button, a'
    const t = await p.evaluate(() => [...document.querySelectorAll('button, a')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()).find((x) => /^Siguiente paso/.test(x)))
    if (t) { await g.ir(sel, 14, t); await g.pulsar(sel, t); await g.quieto(30) } else { console.log('  sin «Siguiente paso»'); await g.quieto(40) }
  },
  // «Opera antes de operar»: la consola y el botón «Ver el simulador», que se pulsa (el montaje entra al pabellón).
  async opera(g, p) {
    // Por el título y no por la sección: la sección empieza con un degradado alto y vacío.
    const y = await arriba(p, '#opera h2', MOVIL ? 140 : 150)
    await p.evaluate((y) => window.scrollTo(0, y), Math.max(0, y - 300))
    await g.quieto(2)
    await g.desplazar(y, 40)
    await g.quieto(12)
    if (MOVIL) await g.desplazar(y + 330, 34)
    const sel = '#opera a'
    await g.ir(sel, 16, 'Ver el simulador')
    await g.quieto(8)
    g.pulsa = 8
    await g.quieto(20)
  },
}

const DONDE = {
  hero: ['fuera', '/'], capas: ['fuera', '/'], examina: ['fuera', '/'], opera: ['fuera', '/'],
  ficha: ['dentro', '/biblioteca/2'], tecnica: ['dentro', '/tecnica-ao/2'],
}

export default async function grabarPagina({ contexto, S, BASE }) {
  const fuera = await contexto.browser().newContext()
  for (const [nombre, tramo] of Object.entries(TRAMOS)) {
    if (SOLO && !SOLO.includes(nombre)) continue
    const [quien, ruta] = DONDE[nombre]
    const { p, cdp } = await abrir(quien === 'fuera' ? fuera : contexto, BASE, ruta, { residente: quien === 'dentro' })
    // El puntero no se ve en la captura; el montaje lo dibuja con los datos de cada cuadro.
    const g = grabadora(p, cdp, S, `r-${F}-${nombre}`)
    const t0 = Date.now()
    await tramo(g, p)
    g.terminar()
    console.log('   ', ((Date.now() - t0) / 1000).toFixed(0), 's')
    await p.close()
  }
  await fuera.close()
}
