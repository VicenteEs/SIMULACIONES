// La cirugía del caso 2833 por fases, para ensayar y para grabar con el mismo código. Cada fase recibe `t`, que sabe
// tomar un cuadro de la toma en curso (o nada, si se ensaya) y apuntar las lecturas de ese cuadro.
import { mkdirSync, writeFileSync } from 'node:fs'
import { cuadrada, vista, boton, ultimos, enLaMano, coger, suave, dosCuadros } from './utiles2.mjs'
import { sonda, capa, pulsarEmpieza } from './utiles.mjs'
import { elegir } from './elegir.mjs'

export const DISTAL = 'Tibia_derecha_1_fragmento_distal'
export const PROXIMAL = 'Tibia_derecha_2_fragmento_proximal'
export const GIRO = 295 // la vista medial (c0-angulo): la pierna cruza el cuadro de lado a lado
export const CAPAS = ['Paño', 'Piel', 'Fascia', 'Músculo']

export const lecturas = (pagina) => pagina.evaluate(() => {
  const o = {}
  for (const m of document.querySelectorAll('.consola-medida')) {
    const n = m.querySelector('dt')?.textContent.trim()
    const v = m.querySelector('.consola-medida-valor')?.textContent.trim()
    const num = v ? Number((v.match(/[\d.,]+/) || ['NaN'])[0].replace(',', '.')) : NaN
    if (n) o[n] = { v, num, desglose: m.querySelector('.consola-desglose')?.textContent.trim() ?? null }
  }
  return o
})

/** La toma en curso: cada `cuadro()` guarda un jpeg numerado y, si se le pasa, lo que dice ese cuadro. */
export function nuevaToma(pagina, cdp, S, grabar) {
  let nombre = null, i = 0, datos = []
  return {
    empezar(n) { nombre = n; i = 0; datos = []; if (grabar) mkdirSync(`${S}/tomas/${n}`, { recursive: true }) },
    async cuadro(extra = null, veces = 1) {
      if (!grabar || !nombre) { await dosCuadros(pagina); return }
      await dosCuadros(pagina)
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 })
      const b = Buffer.from(data, 'base64')
      // Una copia y no el objeto: los guiones pasan el mismo `datos` a cada `quieto` y lo cambian después (la etapa,
      // el largo), y con la referencia todos los cuadros quietos acababan diciendo la última etapa. La toma del tornillo
      // de tracción del 2026-12-01 salió así: «Cortical 3,5 · 22 mm · comprime 1,0» antes de la primera broca.
      const copia = extra && typeof extra === 'object' ? JSON.parse(JSON.stringify(extra)) : extra
      for (let k = 0; k < veces; k++) {
        writeFileSync(`${S}/tomas/${nombre}/${String(i).padStart(4, '0')}.jpg`, b)
        datos.push(copia)
        i++
      }
    },
    async quieto(n, extra = null) { await this.cuadro(extra, n) },
    terminar() { if (grabar && nombre) writeFileSync(`${S}/tomas/${nombre}/datos.json`, JSON.stringify(datos)); const r = i; nombre = null; return r },
    get grabar() { return grabar },
  }
}

/** Mueve la cámara de una vista a otra en `n` cuadros, interpolando el giro, la altura y la distancia. */
export async function viajar(pagina, t, desde, hasta, n, nodo = DISTAL) {
  for (let k = 0; k <= n; k++) {
    const s = suave(k / n)
    const v = desde.map((d, j) => d + (hasta[j] - d) * s)
    await sonda(pagina, 'mirarAlrededor', nodo, v[0], v[1], v[2])
    await t.cuadro()
  }
}

export async function retirarPinza(pagina) {
  return pagina.evaluate(async () => {
    const fila = [...document.querySelectorAll('button.barra-instrumental-en-uso-fila')].find((b) => /Pinza de reduccion/.test(b.textContent))
    if (!fila) return 'no hay'
    if (fila.getAttribute('aria-expanded') !== 'true') { fila.click(); await new Promise((r) => setTimeout(r, 400)) }
    const r = [...document.querySelectorAll('button, [role=menuitem]')].find((b) => /^Retirar \(soltar la pinza\)/.test(b.textContent.trim()))
    if (!r) return 'sin retirar'
    r.click(); return 'retirada'
  })
}

export const elegirMovimiento = (pagina, accion, eje) => pagina.evaluate(async ([a, e]) => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms))
  const menu = () => document.querySelector('[aria-label="Mover por ejes"]')
  if (!menu()) return 'sin menú'
  const grupo = () => menu().querySelector('[aria-label^="Eje de"]')
  // Pulsar la acción que ya está abierta la cierra: si su grupo de ejes está a la vista, se elige el eje directamente.
  const abierta = grupo()?.getAttribute('aria-label')?.toLowerCase() === ('eje de ' + a).toLowerCase()
  if (!abierta || !e) {
    const b = [...menu().querySelectorAll('button')].find((x) => x.textContent.trim() === a)
    if (!b) return 'sin ' + a
    b.click()
    await espera(300)
  }
  if (!e) return 'ok ' + a
  const be = grupo() && [...grupo().querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(e))
  if (!be) return 'sin eje ' + e + ' en ' + (grupo()?.getAttribute('aria-label') ?? '-') + ' / ' + menu().textContent
  be.click()
  return 'ok ' + a + ' ' + e
}, [accion, eje])

/** Un punto de la pantalla donde lo primero que se ve es el nodo pedido, el más cercano al centro de lo que se ve de él. */
export const dondeSeVe = (pagina, re, paso = 30, saltar = null) => pagina.evaluate(([src, paso, saltarSrc]) => {
  const r = new RegExp(src), s = window.__sondaDelLienzo, sal = saltarSrc ? new RegExp(saltarSrc) : null
  const puntos = []
  for (let y = 0; y < innerHeight; y += paso) for (let x = 0; x < innerWidth; x += paso) {
    const v = (s.queSeVeEn(x, y) || []).filter((o) => !(sal && sal.test(o.nodo)))
    if (v[0] && r.test(v[0].nodo)) puntos.push([x, y])
  }
  if (!puntos.length) return null
  const cx = puntos.reduce((a, p) => a + p[0], 0) / puntos.length, cy = puntos.reduce((a, p) => a + p[1], 0) / puntos.length
  puntos.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy))
  return { x: puntos[0][0], y: puntos[0][1], n: puntos.length, cx, cy }
}, [re.source, paso, saltar?.source ?? null])

// ------------------------------------------------------------------------------------------------------ fases

/** Desde cero, en práctica, con la toma cuadrada puesta. */
export async function preparar({ pagina, contexto, BASE }) {
  await pagina.goto(`${BASE}/simulador/2833`, { waitUntil: 'networkidle', timeout: 180000 })
  await pagina.evaluate(() => sessionStorage.clear())
  await pagina.reload({ waitUntil: 'networkidle', timeout: 180000 })
  await pagina.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  await pagina.waitForTimeout(7000)
  console.log(await pulsarEmpieza(pagina, 'Empezar de nuevo en práctica'))
  await pagina.waitForTimeout(5000)
  console.log(await pulsarEmpieza(pagina, 'Entendido, ocultar'))
  const cdp = await cuadrada(pagina, contexto)
  return cdp
}

/** Continuar donde quedó el ensayo anterior (la consola guarda el recorrido en la pestaña). */
export async function seguir({ pagina, contexto, BASE }) {
  await pagina.goto(`${BASE}/simulador/2833`, { waitUntil: 'networkidle', timeout: 180000 })
  await pagina.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  await pagina.waitForTimeout(7000)
  console.log(await pulsarEmpieza(pagina, 'Seguir donde lo dejó'))
  await pagina.waitForTimeout(4000)
  return cuadrada(pagina, contexto)
}

/**
 * La tibia en pantalla, a lo largo de su eje: en cada sitio del eje, el tramo de la perpendicular en que el rayo toca
 * hueso (aunque la piel lo tape), su centro y qué trozo toca primero. De ahí salen la línea de la cara que mira a la
 * cámara y el foco de la fractura, sin coordenadas escritas a mano: valen para cualquier vista.
 */
export const lineaDeLaTibia = (pagina, pasos = 28, ancho = 420, fino = 14) => pagina.evaluate(([pasos, ancho, fino]) => {
  const s = window.__sondaDelLienzo
  const A = s.aPantalla('Tibia_derecha_2_fragmento_proximal', 0.5), B = s.aPantalla('Tibia_derecha_1_fragmento_distal', 0.5)
  let ux = B.x - A.x, uy = B.y - A.y
  const L = Math.hypot(ux, uy); ux /= L; uy /= L
  const nx = -uy, ny = ux
  const filas = []
  for (let k = 0; k <= pasos; k++) {
    const t = -0.25 + (1.5 * k) / pasos
    const px = A.x + (B.x - A.x) * t, py = A.y + (B.y - A.y) * t
    let min = null, max = null, primero = null
    for (let d = -ancho; d <= ancho; d += fino) {
      const x = px + nx * d, y = py + ny * d
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue
      const g = (s.golpesEn(x, y) || []).find((o) => /Tibia/.test(o.nodo))
      if (!g) continue
      if (min === null) { min = d; primero = g.nodo.includes('proximal') ? 'P' : 'D' }
      max = d
    }
    if (min !== null) filas.push({ t, x: px + nx * (min + max) / 2, y: py + ny * (min + max) / 2, anchoPx: max - min, primero })
  }
  return { A, B, u: [ux, uy], n: [nx, ny], filas }
}, [pasos, ancho, fino])

/** La incisión: un tramo de la línea de la tibia de `largoPx`, centrado en el foco (donde el primer trozo cambia). */
export function incisionSobreElFoco(linea, largoPx) {
  const f = linea.filas
  // El foco: el medio del tramo en que se pasa de ver el proximal a ver el distal.
  let iP = -1, iD = -1
  f.forEach((r, i) => { if (r.primero === 'P') iP = i; if (r.primero === 'D' && iD < 0) iD = i })
  const foco = iP >= 0 && iD >= 0 ? { x: (f[iP].x + f[iD].x) / 2, y: (f[iP].y + f[iD].y) / 2 } : { x: f[f.length >> 1].x, y: f[f.length >> 1].y }
  // La dirección, ajustada por mínimos cuadrados a los centros de las filas que no están en los extremos.
  const c = f.slice(2, -2)
  const mx = c.reduce((a, r) => a + r.x, 0) / c.length, my = c.reduce((a, r) => a + r.y, 0) / c.length
  let sxx = 0, sxy = 0, syy = 0
  for (const r of c) { sxx += (r.x - mx) ** 2; sxy += (r.x - mx) * (r.y - my); syy += (r.y - my) ** 2 }
  const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy)
  let dx = Math.cos(ang), dy = Math.sin(ang)
  if (dx * linea.u[0] + dy * linea.u[1] < 0) { dx = -dx; dy = -dy }
  // El foco sobre la recta ajustada.
  const k = (foco.x - mx) * dx + (foco.y - my) * dy
  const fx = mx + dx * k, fy = my + dy * k
  return { foco: { x: fx, y: fy }, x0: fx - (dx * largoPx) / 2, y0: fy - (dy * largoPx) / 2, x1: fx + (dx * largoPx) / 2, y1: fy + (dy * largoPx) / 2 }
}

/** Cuántos píxeles mide un milímetro a la altura del foco: de la distancia entre los dos centros de los trozos. */
export const pxPorMm = (pagina) => pagina.evaluate(() => {
  const s = window.__sondaDelLienzo
  const a = s.aPantalla('Tibia_derecha_1_fragmento_distal', 0.95), b = s.aPantalla('Tibia_derecha_1_fragmento_distal', 0.95, 50)
  // Adelantar 50 mm hacia la cámara no sirve para medir de lado; se usa el giro de mirar desde la sonda.
  return null
})

/**
 * La franja de hueso que se ve en la herida: en cada fila, el tramo donde lo primero que se ve es la tibia, y una recta
 * por sus centros. Devuelve los extremos de un trazo de `largoPx` centrado en ella: por ahí se pasa el periostótomo, sobre
 * hueso de verdad (el trazo de la incisión cae sobre la fascia en las puntas de la herida, y ahí el periostótomo no
 * despega nada).
 */
export const franjaDeHueso = (pagina, largoPx = 380, caja = [560, 360, 1360, 1560], paso = 16) => pagina.evaluate(([largoPx, caja, paso]) => {
  const s = window.__sondaDelLienzo
  const filas = []
  for (let y = caja[1]; y <= caja[3]; y += paso) {
    const xs = []
    for (let x = caja[0]; x <= caja[2]; x += paso) {
      const v = s.queSeVeEn(x, y) || []
      if (v[0] && /Tibia/.test(v[0].nodo)) xs.push(x)
    }
    if (xs.length >= 3) filas.push({ y, x: (Math.min(...xs) + Math.max(...xs)) / 2, ancho: Math.max(...xs) - Math.min(...xs) })
  }
  if (filas.length < 4) return { filas }
  const n = filas.length, my = filas.reduce((a, f) => a + f.y, 0) / n, mx = filas.reduce((a, f) => a + f.x, 0) / n
  const b = filas.reduce((a, f) => a + (f.y - my) * (f.x - mx), 0) / filas.reduce((a, f) => a + (f.y - my) ** 2, 0)
  const dy = largoPx / 2 / Math.sqrt(1 + b * b)
  return { a: { x: mx - b * dy, y: my - dy }, b: { x: mx + b * dy, y: my + dy }, centro: { x: mx, y: my }, filas: n, desde: filas[0].y, hasta: filas[n - 1].y, anchoMedio: Math.round(filas.reduce((a, f) => a + f.ancho, 0) / n) }
}, [largoPx, caja, paso])
