// Lo común de la cirugía del peroné distal (caso 2837) para el video promocional rehecho: los nombres de los trozos,
// la vista de trabajo en supino desde lateral, cómo se abre el caso y dónde cae el peroné en pantalla.
import { cuadrada } from './utiles2.mjs'
import { sonda, pulsarEmpieza } from './utiles.mjs'
import { pulsarTexto } from './e3.mjs'

export const CASO = Number(process.env.CASO ?? 2837)
export const DISTAL = 'Perone_derecho_1_fragmento_distal'
export const PROXIMAL = 'Perone_derecho_2_fragmento_proximal'
// La cara lateral en supino, un poco desde arriba: la pierna cruza el cuadro de izquierda a derecha con el pie a la
// derecha, la tibia detrás y el peroné delante. De pie el paño tapaba la cara lateral (ver-giros, 2026-12-01).
export const GIRO = Number(process.env.GIRO ?? 205)
export const MM = Number(process.env.MM ?? 420)
export const CAPAS = ['Paño', 'Piel', 'Fascia', 'Músculo']

export const vistaCirugia = async (pagina, mm = MM, g = GIRO, alto = 0.95) => {
  await sonda(pagina, 'mirarAlrededor', DISTAL, alto, mm, g)
  await pagina.waitForTimeout(400)
}

/** Desde cero, en práctica, en supino y con la toma cuadrada puesta. */
export async function preparar({ pagina, contexto, BASE }) {
  await pagina.goto(`${BASE}/simulador/${CASO}`, { waitUntil: 'networkidle', timeout: 180000 })
  await pagina.evaluate(() => sessionStorage.clear())
  await pagina.reload({ waitUntil: 'networkidle', timeout: 180000 })
  await pagina.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  await pagina.waitForTimeout(7000)
  console.log(await pulsarEmpieza(pagina, 'Empezar de nuevo en práctica'))
  await pagina.waitForTimeout(5000)
  console.log(await pulsarEmpieza(pagina, 'Entendido, ocultar'))
  const cdp = await cuadrada(pagina, contexto)
  await pulsarTexto(pagina, 'Supino')
  await pagina.waitForTimeout(1200)
  return cdp
}

/** Seguir donde quedó (la consola guarda el recorrido en la pestaña). */
export async function seguir({ pagina, contexto, BASE }) {
  await pagina.goto(`${BASE}/simulador/${CASO}`, { waitUntil: 'networkidle', timeout: 180000 })
  await pagina.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  await pagina.waitForTimeout(7000)
  console.log(await pulsarEmpieza(pagina, 'Seguir donde lo dejó'))
  await pagina.waitForTimeout(4000)
  const cdp = await cuadrada(pagina, contexto)
  await pulsarTexto(pagina, 'Supino')
  await pagina.waitForTimeout(1200)
  return cdp
}

/**
 * El peroné en pantalla a lo largo de su eje (como `lineaDeLaTibia`): en cada sitio, el tramo de la perpendicular en
 * que el rayo toca peroné aunque la piel lo tape, su centro y qué trozo toca primero.
 */
export const lineaDelPerone = (pagina, { pasos = 40, ancho = 260, fino = 4, desde = -0.8, hasta = 1.8 } = {}) => pagina.evaluate(([P, D, pasos, ancho, fino, desde, hasta]) => {
  const s = window.__sondaDelLienzo
  const A = s.aPantalla(P, 0.12), B = s.aPantalla(D, 0.6)
  let ux = B.x - A.x, uy = B.y - A.y
  const L = Math.hypot(ux, uy); ux /= L; uy /= L
  const nx = -uy, ny = ux
  const filas = []
  for (let k = 0; k <= pasos; k++) {
    const t = desde + ((hasta - desde) * k) / pasos
    const px = A.x + (B.x - A.x) * t, py = A.y + (B.y - A.y) * t
    let min = null, max = null, primero = null
    for (let d = -ancho; d <= ancho; d += fino) {
      const x = px + nx * d, y = py + ny * d
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue
      const g = (s.golpesEn(x, y) || []).find((o) => /Perone_derecho/.test(o.nodo))
      if (!g) continue
      if (min === null) { min = d; primero = g.nodo.includes('proximal') ? 'P' : 'D' }
      max = d
    }
    if (min !== null) filas.push({ t, x: px + nx * (min + max) / 2, y: py + ny * (min + max) / 2, anchoPx: max - min, primero, min, max })
  }
  return { A, B, L, u: [ux, uy], n: [nx, ny], filas }
}, [PROXIMAL, DISTAL, pasos, ancho, fino, desde, hasta])

/** Un trazo de `largoPx` sobre la recta ajustada a los centros del peroné, centrado en el foco más `corrimiento` px. */
export function trazoSobreElFoco(linea, largoPx, corrimiento = 0) {
  const f = linea.filas
  let iP = -1, iD = -1
  f.forEach((r, i) => { if (r.primero === 'P') iP = i; if (r.primero === 'D' && iD < 0) iD = i })
  const foco = iP >= 0 && iD >= 0 ? { x: (f[iP].x + f[iD].x) / 2, y: (f[iP].y + f[iD].y) / 2 } : { x: f[f.length >> 1].x, y: f[f.length >> 1].y }
  const c = f.filter((r) => r.anchoPx > 4)
  const mx = c.reduce((a, r) => a + r.x, 0) / c.length, my = c.reduce((a, r) => a + r.y, 0) / c.length
  let sxx = 0, sxy = 0, syy = 0
  for (const r of c) { sxx += (r.x - mx) ** 2; sxy += (r.x - mx) * (r.y - my); syy += (r.y - my) ** 2 }
  const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy)
  let dx = Math.cos(ang), dy = Math.sin(ang)
  if (dx * linea.u[0] + dy * linea.u[1] < 0) { dx = -dx; dy = -dy }
  const k = (foco.x - mx) * dx + (foco.y - my) * dy + corrimiento
  const fx = mx + dx * k, fy = my + dy * k
  return { foco: { x: fx, y: fy }, d: [dx, dy], x0: fx - (dx * largoPx) / 2, y0: fy - (dy * largoPx) / 2, x1: fx + (dx * largoPx) / 2, y1: fy + (dy * largoPx) / 2 }
}
