// La toma de apertura, segunda vuelta: «Orbitar» por su texto (en la toma la barra está oculta y no tiene innerText),
// «Supino» desde arriba, y un arrastre vertical que lleva la cámara al otro lado de la camilla, mirando a la arsenalera.
import { cuadrada, vista } from './utiles2.mjs'
import { sonda } from './utiles.mjs'

export const pulsarTexto = (pagina, texto) => pagina.evaluate((t) => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.replace(/\s+/g, ' ').trim() === t || x.getAttribute('aria-label') === t)
  if (!b) return 'no está: ' + t
  b.click(); return 'ok ' + t
}, texto)

export async function arrastrar(pagina, dx, dy, pasos = 20, alCuadro = null) {
  await pagina.mouse.move(960, 960); await pagina.mouse.down()
  for (let k = 1; k <= pasos; k++) {
    await pagina.mouse.move(960 + (dx * k) / pasos, 960 + (dy * k) / pasos)
    if (alCuadro) await alCuadro(); else await pagina.waitForTimeout(25)
  }
  await pagina.mouse.up()
}

export default async function ensayo({ pagina, contexto, S }) {
  const cdp = await cuadrada(pagina, contexto)
  console.log(await pulsarTexto(pagina, 'Mirar'))
  const variantes = JSON.parse(process.env.VARIANTES ?? '[[4,0,-150],[4,0,150],[4,120,-150],[6,0,-200]]')
  for (const [rueda, dx, dy] of variantes) {
    console.log(await pulsarTexto(pagina, 'Supino'))
    await pagina.waitForTimeout(1200)
    await pagina.mouse.move(960, 960)
    for (let k = 0; k < rueda; k++) { await pagina.mouse.wheel(0, 240); await pagina.waitForTimeout(80) }
    await pagina.waitForTimeout(500)
    await arrastrar(pagina, dx, dy)
    await pagina.waitForTimeout(800)
    const e = await sonda(pagina, 'encuadre')
    console.log(rueda, dx, dy, JSON.stringify({ d: e.direccion.map((n) => +n.toFixed(2)), a: e.arriba.map((n) => +n.toFixed(2)), dist: +e.distancia.toFixed(2) }))
    await vista(pagina, cdp, S, `e3-${rueda}_${dx}_${dy}`)
  }
}
