// La placa a 0° del eje y fijada; después, un tornillo entero por la guía: neutro, broca 2,5, medir y atornillar.
import { cuadrada, vista, boton, ultimos, enLaMano } from './utiles2.mjs'
import { sonda, capa } from './utiles.mjs'
import { elegir } from './elegir.mjs'
import { elegirMovimiento } from './cirugia.mjs'

export async function enderezarLaPlaca(pagina, alCuadro = null) {
  let a = await sonda(pagina, 'asientoDeLaPlaca')
  console.log('antes', a.desvioDelEjeGrados)
  console.log(await elegirMovimiento(pagina, 'Angular', null))
  await pagina.waitForTimeout(300)
  for (const tecla of ['Shift+ArrowRight', 'Shift+ArrowLeft']) {
    for (let k = 0; k < 30; k++) {
      await pagina.keyboard.press(tecla)
      await pagina.waitForTimeout(120)
      const n = await sonda(pagina, 'asientoDeLaPlaca')
      if (n.desvioDelEjeGrados < a.desvioDelEjeGrados - 0.05) { a = n; if (alCuadro) await alCuadro(); continue }
      await pagina.keyboard.press(tecla.includes('Right') ? 'Shift+ArrowLeft' : 'Shift+ArrowRight')
      await pagina.waitForTimeout(120)
      break
    }
  }
  await pagina.keyboard.press('Escape')
  return a
}

/** El extremo de la guía doble: 'Neutro' o 'De carga'. */
export const extremoDeLaGuia = (pagina, cual) => pagina.evaluate((cual) => {
  const g = document.querySelector('[aria-label="Extremo de la guía"]')
  const b = g && [...g.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(cual))
  if (!b) return 'sin ' + cual
  b.click(); return 'ok ' + cual
}, cual)

export default async function ensayo({ pagina, contexto, S }) {
  const cdp = await cuadrada(pagina, contexto)
  await capa(pagina, 'Piel translúcida', true)
  const a = await enderezarLaPlaca(pagina)
  console.log('enderezada', JSON.stringify(a))
  console.log(await boton(pagina, /^Fijar la placa$/))
  await pagina.waitForTimeout(1500)
  console.log('avisos', await ultimos(pagina, 2))
  console.log('placa', JSON.stringify(await sonda(pagina, 'placa')).slice(0, 300))
  const ag = await sonda(pagina, 'agujerosDeLaPlaca')
  console.log('agujeros', JSON.stringify(ag.map((p) => [Math.round(p.x), Math.round(p.y)])))
  await vista(pagina, cdp, S, 'e11-fijada')
  // Un tornillo: el agujero 4 (el primero del fragmento distal, junto al foco).
  const H = Number(process.env.H ?? 4)
  console.log(await elegir(pagina, 'Brocas y guías', 'Guía de broca doble DCP 2,5'), await enLaMano(pagina))
  await pagina.waitForTimeout(500)
  console.log(await extremoDeLaGuia(pagina, 'Neutro'))
  await pagina.mouse.move(ag[H].x, ag[H].y); await pagina.waitForTimeout(300)
  await pagina.mouse.down(); await pagina.mouse.up()
  await pagina.waitForTimeout(1200)
  console.log('guía', JSON.stringify(await sonda(pagina, 'guiaDeBroca')).slice(0, 300))
  console.log('avisos', await ultimos(pagina, 2))
  await vista(pagina, cdp, S, 'e11-guia')
  console.log(await elegir(pagina, 'Brocas y guías', 'Broca AO 2,5'), await enLaMano(pagina))
  await pagina.waitForTimeout(800)
  const b = (await sonda(pagina, 'agujerosDeLaPlaca'))[H]
  await pagina.mouse.move(b.x, b.y); await pagina.waitForTimeout(300)
  await pagina.mouse.down(); await pagina.mouse.up()
  await pagina.waitForTimeout(700)
  await pagina.mouse.down({ button: 'right' })
  for (let k = 1; k <= 46; k++) { await pagina.mouse.move(b.x, b.y - 9 * k); await pagina.waitForTimeout(20) }
  await pagina.mouse.up({ button: 'right' })
  await pagina.waitForTimeout(1500)
  console.log('perforado', await ultimos(pagina, 2))
  console.log('agujero', JSON.stringify(await sonda(pagina, 'estadoDelAgujero', H)))
  await vista(pagina, cdp, S, 'e11-broca')
  console.log(await elegir(pagina, 'Medidores', 'Medidor de profundidad'), await enLaMano(pagina))
  await pagina.waitForTimeout(800)
  console.log(await boton(pagina, new RegExp(`^Medir el agujero ${H + 1}`)))
  await pagina.waitForTimeout(1500)
  console.log('medido', await ultimos(pagina, 2))
  await vista(pagina, cdp, S, 'e11-medidor')
  console.log(await elegir(pagina, 'Tornillos', 'Tornillo cortical 3,5'), await enLaMano(pagina))
  await pagina.waitForTimeout(1000)
  const r = await pagina.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /^Tornillo de \d+ mm en el agujero/.test(x.textContent.replace(/\s+/g, ' ').trim())); if (!b) return 'sin botón'; const t = b.textContent.replace(/\s+/g, ' ').trim(); b.click(); return 'ok ' + t })
  console.log(r)
  await pagina.waitForTimeout(1500)
  await vista(pagina, cdp, S, 'e11-tornillo-entrando')
  console.log(await boton(pagina, /Atornillar hasta el final/))
  await pagina.waitForTimeout(3000)
  console.log('atornillado', await ultimos(pagina, 3))
  console.log('tornillos', JSON.stringify(await sonda(pagina, 'tornillos')).slice(0, 400))
  await vista(pagina, cdp, S, 'e11-tornillo')
}
