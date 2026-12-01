// Un tornillo entero por la guía doble DCP: guía (neutra o de carga), broca 2,5, medidor y cortical 3,5. Cada gesto
// llama a `alCuadro` mientras pasa, para que la toma lo vea. Todo por textContent: en el modo toma la interfaz está oculta.
import { sonda } from './utiles.mjs'
import { elegir } from './elegir.mjs'
import { suave } from './utiles2.mjs'

const nada = async () => {}

export const soltar = (pagina) => pagina.evaluate(() => {
  const b = document.querySelector('button.barra-instrumental-soltar')
  if (!b) return 'mano vacía'
  b.click(); return 'soltado'
})

export const pulsarRe = (pagina, src) => pagina.evaluate((src) => {
  const re = new RegExp(src)
  const b = [...document.querySelectorAll('button')].find((x) => re.test(x.textContent.replace(/\s+/g, ' ').trim()))
  if (!b) return 'sin ' + src
  const t = b.textContent.replace(/\s+/g, ' ').trim(); b.click(); return 'ok ' + t
}, src)

export const avisosRecientes = (pagina, n = 2) => pagina.evaluate((n) => {
  const t = [...document.querySelectorAll('h3, h2, p, span, div')].find((e) => e.childElementCount === 0 && /^Lo que va pasando$/i.test(e.textContent.trim()))
  const caja = t?.parentElement
  return caja ? [...caja.querySelectorAll('li, p')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, n) : []
}, n)

export const extremoDeLaGuia = (pagina, cual) => pagina.evaluate((cual) => {
  const g = document.querySelector('[aria-label="Extremo de la guía"]')
  const b = g && [...g.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(cual))
  if (!b) return 'sin ' + cual
  b.click(); return 'ok ' + cual
}, cual)

async function clic(pagina, p, espera = 300) {
  await pagina.mouse.move(p.x, p.y); await pagina.waitForTimeout(espera)
  await pagina.mouse.down(); await pagina.mouse.up()
}

/**
 * H es el índice del agujero (0..7); el rótulo de la interfaz es H + 1. `extremo` es 'Neutro' o 'De carga'.
 * Devuelve lo que dijo la consola en cada gesto, para comprobar que el tornillo quedó como se quería.
 */
export async function tornillo(pagina, H, extremo, alCuadro = nada, { quieto = nada, antesDePoner = null } = {}) {
  const dicho = {}
  dicho.guia = await elegir(pagina, 'Brocas y guías', 'Guía de broca doble DCP 2,5')
  await pagina.waitForTimeout(500)
  dicho.extremo = await extremoDeLaGuia(pagina, extremo)
  await clic(pagina, (await sonda(pagina, 'agujerosDeLaPlaca'))[H])
  await pagina.waitForTimeout(900)
  await pagina.mouse.move(1900, 1900)
  await quieto(10, 'guia')
  dicho.guiaPuesta = await avisosRecientes(pagina, 1)
  dicho.broca = await elegir(pagina, 'Brocas y guías', 'Broca AO 2,5')
  await pagina.waitForTimeout(700)
  const b = (await sonda(pagina, 'agujerosDeLaPlaca'))[H]
  await clic(pagina, b)
  await pagina.waitForTimeout(600)
  await pagina.mouse.down({ button: 'right' })
  // Arrastre derecho hacia arriba: la broca avanza. 46 pasos de 9 px pasan las dos corticales con margen.
  for (let k = 1; k <= 46; k++) { await pagina.mouse.move(b.x, b.y - 9 * k); await pagina.waitForTimeout(15); if (k % 2 === 0) await alCuadro('broca') }
  await pagina.mouse.up({ button: 'right' })
  await pagina.waitForTimeout(900)
  dicho.perforado = await avisosRecientes(pagina, 1)
  await soltar(pagina)
  await pagina.mouse.move(1900, 1900)
  await quieto(6, 'broca')
  dicho.medidor = await elegir(pagina, 'Medidores', 'Medidor de profundidad')
  await pagina.waitForTimeout(700)
  dicho.medir = await pulsarRe(pagina, `^Medir el agujero ${H + 1}\\b`)
  await pagina.waitForTimeout(1200)
  await quieto(12, 'medidor')
  dicho.medido = await avisosRecientes(pagina, 1)
  dicho.tornillo = await elegir(pagina, 'Tornillos', 'Tornillo cortical 3,5')
  await pagina.waitForTimeout(900)
  // «Equivócate aquí» (D-473): el error 3 cambia el largo que dejó escrito el medidor antes de pedir el tornillo. Sin
  // `antesDePoner` el tornillo es el del medidor, como en los videos de D-471 y D-472.
  if (antesDePoner) dicho.alargado = await antesDePoner()
  dicho.puesto = await pulsarRe(pagina, `^Tornillo de \\d+ mm en el agujero ${H + 1}\\b`)
  await pagina.waitForTimeout(900)
  await quieto(6, 'tornillo')
  dicho.atornillar = await pulsarRe(pagina, 'Atornillar hasta el final')
  // El tornillo entra con su animación: se graba mientras dura.
  for (let k = 0; k < 40; k++) { await pagina.waitForTimeout(60); await alCuadro('atornillar') }
  await pagina.waitForTimeout(800)
  dicho.apretado = await avisosRecientes(pagina, 2)
  await soltar(pagina)
  await pagina.mouse.move(1900, 1900)
  dicho.estado = await sonda(pagina, 'estadoDelAgujero', H)
  return dicho
}
