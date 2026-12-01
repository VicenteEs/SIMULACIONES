// Geometría en el mundo a partir de la sonda: la cámara de `encuadre()`, el rayo de cada píxel y el punto 3D donde ese
// rayo toca un hueso (`golpesEn` da la distancia). Con eso, el plano de la fractura del peroné medido sobre el hueso y
// los puntos de entrada y salida del tornillo de tracción perpendicular a él. Todo en mm del mundo.
import { sonda } from './utiles.mjs'

export const sumar = (a, b) => a.map((v, i) => v + b[i])
export const restar = (a, b) => a.map((v, i) => v - b[i])
export const por = (a, k) => a.map((v) => v * k)
export const punto = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0)
export const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const largo = (a) => Math.hypot(...a)
export const unidad = (a) => por(a, 1 / largo(a))

/** La cámara en mm: dónde está, hacia dónde mira y los ejes de la pantalla, calibrados con `pantallaDe`. */
export async function camara(pagina, distanciaMm) {
  const e = await sonda(pagina, 'encuadre')
  const k = distanciaMm / e.distancia
  const C = por(e.centro, k), D = unidad(e.direccion), U = unidad(e.arriba)
  // `direccion` puede ir de la cámara al centro o al revés. Lo que está sobre la recta de la mirada cae siempre en el
  // centro de la pantalla, sea cual sea el lado, así que se prueba con un punto corrido: el que queda más cerca de la
  // cámara se ve más lejos del centro. (La primera versión miraba un punto de la recta y ponía la cámara del otro lado:
  // los puntos 3D salían al doble de lejos del centro.)
  const P0 = await sonda(pagina, 'pantallaDe', ...C)
  const lado = unidad(cruz(D, U))
  const masD = await sonda(pagina, 'pantallaDe', ...sumar(sumar(C, por(lado, 10)), por(D, 50)))
  const menosD = await sonda(pagina, 'pantallaDe', ...sumar(sumar(C, por(lado, 10)), por(D, -50)))
  const camaraDelLadoDeD = Math.hypot(masD.x - P0.x, masD.y - P0.y) > Math.hypot(menosD.x - P0.x, menosD.y - P0.y)
  const E = camaraDelLadoDeD ? sumar(C, por(D, distanciaMm)) : restar(C, por(D, distanciaMm))
  const F = camaraDelLadoDeD ? por(D, -1) : D
  const d = 20
  const Pu = await sonda(pagina, 'pantallaDe', ...sumar(C, por(U, d)))
  const R0 = unidad(cruz(F, U))
  const Pr = await sonda(pagina, 'pantallaDe', ...sumar(C, por(R0, d)))
  const f = (Math.hypot(Pu.x - P0.x, Pu.y - P0.y) * distanciaMm) / d
  // Los signos: hacia dónde se mueve el píxel al moverse por U y por R.
  const sy = Pu.y < P0.y ? -1 : 1, sx = Pr.x > P0.x ? 1 : -1
  return { E, F, U, R: R0, f, x0: P0.x, y0: P0.y, sx, sy, k }
}

/** El rayo de un píxel, unitario. */
export function rayo(c, x, y) {
  const r = ((x - c.x0) / c.f) * c.sx, u = ((y - c.y0) / c.f) * c.sy
  return unidad(sumar(sumar(c.F, por(c.R, r)), por(c.U, u)))
}

/** Los golpes de un píxel con su punto 3D. */
export async function golpes3d(pagina, c, x, y) {
  const g = (await sonda(pagina, 'golpesEn', x, y)) || []
  const r = rayo(c, x, y)
  return g.map((o) => ({ ...o, p: sumar(c.E, por(r, o.distanciaMm)) }))
}

/** Componentes principales de una nube: centro y ejes del mayor al menor (iteración de potencias, 3×3). */
export function componentes(pts) {
  const n = pts.length
  const m = [0, 1, 2].map((i) => pts.reduce((s, p) => s + p[i], 0) / n)
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (const p of pts) { const q = restar(p, m); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] += (q[i] * q[j]) / n }
  const mul = (M, v) => M.map((f) => punto(f, v))
  const ejes = []
  let A = C.map((f) => [...f])
  for (let k = 0; k < 3; k++) {
    let v = unidad([1, 0.3 + k, 0.7 - k * 0.2])
    for (let it = 0; it < 200; it++) v = unidad(mul(A, v))
    const l = punto(v, mul(A, v))
    ejes.push({ v, l })
    A = A.map((f, i) => f.map((x, j) => x - l * v[i] * v[j]))
  }
  return { m, ejes }
}
