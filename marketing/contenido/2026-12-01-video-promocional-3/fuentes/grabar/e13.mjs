// La fluoroscopia nítida: fuera del modo toma (la interfaz tiene que medir algo para que el lienzo salga a 768),
// el recuadro al máximo, densidad 2, la proyección por su grupo cuando ya está encendida y el acercamiento rápido.
import { writeFileSync, mkdirSync } from 'node:fs'
import { cuadrada, enLaMano } from './utiles2.mjs'

const espera = (ms) => new Promise((r) => setTimeout(r, ms))

export async function radiografia(pagina, contexto, S, proy, zoom, nombre, { subir = 0, correr = 0, filtro = null } = {}) {
  await pagina.evaluate(() => document.documentElement.classList.remove('toma'))
  const cdp = await contexto.newCDPSession(pagina)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 2, mobile: false })
  await pagina.waitForTimeout(900)
  const r = await pagina.evaluate(async ([proy, zoom]) => {
    const espera = (ms) => new Promise((r) => setTimeout(r, ms))
    const salida = []
    const grupo = () => document.querySelector('[aria-label="Proyección"]')
    if (!grupo()) {
      [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Fluoroscopia')?.click()
      await espera(600)
      const o = [...document.querySelectorAll('.consola-fluoro-opcion')].find((x) => x.textContent.trim().startsWith(proy))
      if (!o) return 'sin opción ' + proy
      o.click(); salida.push('encendida en ' + proy)
      await espera(1200)
    } else {
      const b = [...grupo().querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(proy))
      if (!b) return 'sin ' + proy + ' en ' + grupo().textContent
      b.click(); salida.push('cambiada a ' + proy)
      await espera(800)
    }
    const tam = document.querySelector('input[aria-label="Tamaño de la imagen de la fluoroscopia"]')
    if (tam) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(tam, tam.max)
      tam.dispatchEvent(new Event('input', { bubbles: true }))
      tam.dispatchEvent(new Event('change', { bubbles: true }))
      salida.push('tamaño ' + tam.max)
    }
    await espera(500)
    const z = document.querySelector('[aria-label="Acercamientos rápidos"]')
    const bz = z && [...z.querySelectorAll('button')].find((x) => x.textContent.trim() === zoom + '×')
    if (bz) { bz.click(); salida.push('zoom ' + zoom) }
    await espera(700)
    return salida.join(' · ')
  }, [proy, zoom])
  await pagina.waitForTimeout(800)
  // Las flechas sobre la imagen mueven la extremidad bajo el arco (0,12 por tecla): se sube el foco al centro del círculo.
  if (subir || correr) {
    await pagina.evaluate(() => { [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Centrar')?.click(); document.querySelector('canvas.consola-escopia-imagen')?.focus() })
    const tecla = subir > 0 ? 'ArrowUp' : 'ArrowDown'
    for (let k = 0; k < Math.abs(subir); k++) { await pagina.keyboard.press(tecla); await pagina.waitForTimeout(60) }
    // De lado: en la lateral del tobillo la pierna cae a la derecha del círculo.
    const lado = correr > 0 ? 'ArrowRight' : 'ArrowLeft'
    for (let k = 0; k < Math.abs(correr); k++) { await pagina.keyboard.press(lado); await pagina.waitForTimeout(60) }
  }
  if (filtro) await pagina.evaluate((f) => [...document.querySelectorAll('button.consola-escopia-vista')].find((x) => x.textContent.trim() === f)?.click(), filtro)
  await pagina.waitForTimeout(400)
  const d = await pagina.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Disparar')); if (!b) return 'sin Disparar'; b.click(); return 'ok' })
  await pagina.waitForTimeout(3500)
  const img = await pagina.evaluate(() => {
    const c = document.querySelector('canvas.consola-escopia-imagen')
    if (!c) return null
    return { w: c.width, h: c.height, rect: Math.round(c.getBoundingClientRect().width), etiqueta: c.getAttribute('aria-label').slice(0, 90), url: c.toDataURL('image/png') }
  })
  if (img) { mkdirSync(`${S}/escopia`, { recursive: true }); writeFileSync(`${S}/escopia/${nombre}.png`, Buffer.from(img.url.split(',')[1], 'base64')) }
  return [r, d, img && `${img.w}×${img.h} (${img.rect}px) ${img.etiqueta}`]
}

export async function apagarEscopia(pagina) {
  return pagina.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Apagar la fluoroscopia')
    if (!b) return 'ya apagada'
    b.click(); return 'apagada'
  })
}

export default async function ensayo({ pagina, contexto, S }) {
  console.log('mano', await enLaMano(pagina))
  for (const [p, z] of [['AP', 1], ['Lateral', 1], ['AP', 2], ['Lateral', 2]]) console.log(p, z, JSON.stringify(await radiografia(pagina, contexto, S, p, z, `e13-${p}-${z}`)))
  console.log(await apagarEscopia(pagina))
  await cuadrada(pagina, contexto)
}
