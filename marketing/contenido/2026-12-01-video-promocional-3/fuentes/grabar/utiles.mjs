import { mkdirSync } from 'node:fs'
export const CSS_TOMA = `
  html.toma .consola-lienzo { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; z-index: 99990 !important; }
  html.toma .consola-lienzo > div:first-child { width: 100% !important; height: 100% !important; }
  html.toma .consola-lienzo-lectura, nextjs-portal { display: none !important; }
  html.toma body { overflow: hidden !important; }`
export async function tomaOn(pagina, w = 1080, h = 1920) {
  await pagina.addStyleTag({ content: CSS_TOMA })
  await pagina.evaluate(() => document.documentElement.classList.add('toma'))
  await pagina.setViewportSize({ width: w, height: h })
  await pagina.waitForTimeout(1200)
}
export async function tomaOff(pagina) {
  await pagina.evaluate(() => document.documentElement.classList.remove('toma'))
  await pagina.setViewportSize({ width: 1600, height: 900 })
  await pagina.waitForTimeout(1000)
}
export const dosCuadros = (pagina) => pagina.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
export async function cuadro(pagina, S, nombre, i, opciones = {}) {
  mkdirSync(`${S}/tomas/${nombre}`, { recursive: true })
  await dosCuadros(pagina)
  await pagina.screenshot({ path: `${S}/tomas/${nombre}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 93, scale: 'css', ...opciones })
}
export const sonda = (pagina, metodo, ...args) => pagina.evaluate(([m, a]) => window.__sondaDelLienzo[m](...a), [metodo, args])
export const capa = (pagina, nombre, encendida) => pagina.evaluate(([n, e]) => {
  const l = [...document.querySelectorAll('label.consola-interruptor')].find((x) => x.querySelector('span')?.textContent.trim() === n)
  const i = l?.querySelector('input')
  if (!i) return 'sin ' + n
  if (i.checked !== e) i.click()
  return i.checked
}, [nombre, encendida])
export async function pedir(pagina, texto) {
  await pagina.getByText('Pedir instrumento').click()
  await pagina.waitForTimeout(500)
  await pagina.keyboard.type(texto)
  await pagina.waitForTimeout(800)
  await pagina.keyboard.press('Enter')
  await pagina.waitForTimeout(1500)
  return (await pagina.locator('.barra-instrumental-mano-texto').innerText()).replace(/\s+/g, ' ')
}
export const pulsar = (pagina, texto) => pagina.evaluate((t) => {
  const b = [...document.querySelectorAll('button')].find((x) => x.innerText.replace(/\s+/g, ' ').trim() === t)
  if (!b) return 'no está: ' + t
  b.click(); return 'ok ' + t
}, texto)
export async function densidad(pagina, contexto, dsf, w = 1600, h = 900) {
  const cdp = await contexto.newCDPSession(pagina)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dsf, mobile: false })
  await pagina.waitForTimeout(800)
  return cdp
}
export const avisos = (pagina, n = 3) => pagina.evaluate((n) => {
  const t = [...document.querySelectorAll('h3, h2, p, span, div')].find((e) => e.childElementCount === 0 && /^Lo que va pasando$/i.test(e.textContent.trim()))
  const caja = t?.parentElement
  return caja ? caja.innerText.split('\n').filter(Boolean).slice(1, 1 + n) : []
}, n)
export const pulsarEmpieza = (pagina, texto) => pagina.evaluate((t) => {
  const b = [...document.querySelectorAll('button')].find((x) => x.innerText.replace(/\s+/g, ' ').trim().startsWith(t))
  if (!b) return 'no está: ' + t
  const dicho = b.innerText.replace(/\s+/g, ' ').trim(); b.click(); return 'ok ' + dicho
}, texto)
export const mano = async (pagina) => (await pagina.locator('.barra-instrumental-mano-texto').innerText()).replace(/\s+/g, ' ')
