// Poner la DCP 3,5 de 8 agujeros sobre la cara medial, en el foco, y leer su asiento y su panel.
import { readFileSync } from 'node:fs'
import { vista, enLaMano } from './utiles2.mjs'
import { sonda, capa } from './utiles.mjs'
import { DISTAL, GIRO, dondeSeVe } from './cirugia.mjs'
import { cuadrada } from './utiles2.mjs'
import { pulsarTexto } from './e3.mjs'

export const elegirPlaca = (pagina, nombre, agujeros) => pagina.evaluate(async ([nombre, agujeros]) => {
  const buscar = () => [...document.querySelectorAll('button.placa-a-medida-opcion')].find((x) => x.querySelector('.placa-a-medida-nombre')?.textContent.trim() === nombre)
  if (!buscar()) { [...document.querySelectorAll('button.barra-instrumental-familia')].find((f) => (f.getAttribute('aria-label') || '').startsWith('Placas'))?.click(); await new Promise((r) => setTimeout(r, 600)) }
  const b = buscar()
  if (!b) return 'sin ' + nombre
  const sel = b.closest('.placa-a-medida').querySelector('select')
  const poner = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
  poner.call(sel, String(agujeros))
  sel.dispatchEvent(new Event('change', { bubbles: true }))
  return new Promise((r) => setTimeout(() => {
    const b2 = [...document.querySelectorAll('button.placa-a-medida-opcion')].find((x) => x.querySelector('.placa-a-medida-nombre')?.textContent.trim() === nombre)
    const datos = b2.querySelector('.placa-a-medida-datos')?.textContent
    b2.click()
    r('ok ' + nombre + ' · ' + datos)
  }, 400))
}, [nombre, agujeros])

export const panelDeLaPlaca = (pagina) => pagina.evaluate(() => [...document.querySelectorAll('button, input, select')].filter((x) => /placa|Placa|Fijar|Girar|°|Retirar/.test((x.textContent || '') + (x.getAttribute('aria-label') || '') + (x.title || ''))).map((x) => `${x.tagName} «${(x.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50)}» ${x.getAttribute('aria-label') || ''}`).filter((t) => !/placa-a-medida|Placa (DCP|LC|LCP|de)/.test(t)).slice(0, 40))

export default async function ensayo(ctx) {
  const { pagina, contexto, S } = ctx
  const cdp = await cuadrada(pagina, contexto)
  await sonda(pagina, 'mirarAlrededor', DISTAL, 0.95, 420, GIRO)
  await capa(pagina, 'Piel translúcida', true)
  console.log(await elegirPlaca(pagina, 'Placa DCP 3,5 mm', 8))
  await pagina.waitForTimeout(800)
  console.log(await enLaMano(pagina))
  // Donde se ve el hueso por la herida: ahí el clic da en la tibia y no en la piel.
  await capa(pagina, 'Piel translúcida', false)
  await pagina.waitForTimeout(500)
  const p = process.env.PX ? { x: +process.env.PX, y: +process.env.PY } : await dondeSeVe(pagina, /Tibia/, 20)
  console.log('tibia en la herida', JSON.stringify(p))
  await pagina.mouse.move(p.x, p.y); await pagina.waitForTimeout(400)
  await pagina.mouse.down(); await pagina.mouse.up()
  await pagina.waitForTimeout(2000)
  await pagina.mouse.move(1900, 1900)
  console.log('placa', JSON.stringify(await sonda(pagina, 'placa')).slice(0, 400))
  console.log('asiento', JSON.stringify(await sonda(pagina, 'asientoDeLaPlaca')))
  console.log('panel', JSON.stringify(await panelDeLaPlaca(pagina), null, 1))
  console.log('menú', await pagina.evaluate(() => document.querySelector('[aria-label="Mover por ejes"]')?.textContent))
  await capa(pagina, 'Piel translúcida', true)
  await pagina.waitForTimeout(500)
  await vista(pagina, cdp, S, 'e8-placa')
}
