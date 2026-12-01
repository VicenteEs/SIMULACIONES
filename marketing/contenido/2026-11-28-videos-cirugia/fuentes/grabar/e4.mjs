// La diagonal con el pabellón encendido, desde un caso limpio: «Mirar» comprobado antes de cada arrastre, porque en
// «Trazar» el arrastre raya la piel.
import { vista } from './utiles2.mjs'
import { sonda } from './utiles.mjs'
import { preparar } from './cirugia.mjs'
import { pulsarTexto, arrastrar } from './e3.mjs'

/** «Mirar» es un interruptor: un clic de más lo apaga y el arrastre vuelve a trazar. Se pone en el estado pedido. */
export const ponerMirar = (pagina, si = true) => pagina.evaluate((si) => {
  const b = [...document.querySelectorAll('button.consola-lienzo-boton')].find((x) => x.textContent.trim() === 'Mirar')
  if (!b) return null
  if ((b.getAttribute('aria-pressed') === 'true') !== si) b.click()
  return b.getAttribute('aria-pressed')
}, si)
export const enMirar = (pagina) => pagina.evaluate(() => [...document.querySelectorAll('button.consola-lienzo-boton')].find((x) => x.textContent.trim() === 'Mirar')?.getAttribute('aria-pressed') === 'true')
export async function pabellon(pagina) {
  const antes = await pagina.evaluate(() => [...document.querySelectorAll('button')].find((x) => /Pabellón completo/.test(x.textContent))?.getAttribute('aria-pressed'))
  if (antes !== 'true') await pagina.evaluate(() => [...document.querySelectorAll('button')].find((x) => /Pabellón completo/.test(x.textContent)).click())
  await pagina.waitForTimeout(3000)
  return pagina.evaluate(() => [...document.querySelectorAll('button')].find((x) => /Pabellón completo/.test(x.textContent))?.getAttribute('aria-pressed'))
}

export default async function ensayo(ctx) {
  const { pagina, S } = ctx
  const cdp = await preparar(ctx)
  console.log('pabellón', await pabellon(pagina))
  const variantes = JSON.parse(process.env.VARIANTES ?? '[[0,60,-70],[0,120,-80],[0,-60,-80],[2,90,-60]]')
  for (const [rueda, dx, dy] of variantes) {
    console.log(await pulsarTexto(pagina, 'Supino'))
    await pagina.waitForTimeout(1200)
    await ponerMirar(pagina, true); await pagina.waitForTimeout(300); console.log('mirar', await enMirar(pagina))
    await pagina.mouse.move(960, 960)
    for (let k = 0; k < rueda; k++) { await pagina.mouse.wheel(0, 240); await pagina.waitForTimeout(80) }
    await pagina.waitForTimeout(500)
    if (!(await enMirar(pagina))) { console.log('no está en Mirar: no se arrastra'); continue }
    await arrastrar(pagina, dx, dy)
    await pagina.waitForTimeout(800)
    const e = await sonda(pagina, 'encuadre')
    console.log(rueda, dx, dy, JSON.stringify({ d: e.direccion.map((n) => +n.toFixed(2)), a: e.arriba.map((n) => +n.toFixed(2)), dist: +e.distancia.toFixed(2) }))
    await vista(pagina, cdp, S, `e3-${rueda}_${dx}_${dy}`)
  }
  console.log('heridas', JSON.stringify(await sonda(pagina, 'heridas')).slice(0, 200))
}
