// La segunda tanda graba en cuadrado: el lienzo a 1920 × 1920 y densidad 1, del que salen el vertical (recorte de
// 1080 de ancho) y el horizontal (recorte de 1080 de alto) sin volver a grabar. Lo importante tiene que caer en el
// cuadrado central de 1080. Toda la interfaz se maneja por el DOM: con la clase `toma` el lienzo la tapa entera.
import { mkdirSync, writeFileSync } from 'node:fs'
import { CSS_TOMA } from './utiles.mjs'

export const LADO = 1920
export const C = LADO / 2

export async function cuadrada(pagina, contexto, lado = LADO) {
  await pagina.evaluate(() => window.scrollTo(0, 0))
  // Una sola hoja de estilo aunque se llame en cada guion: se reconoce por su id.
  await pagina.evaluate((css) => {
    let e = document.getElementById('estilo-de-la-toma')
    if (!e) { e = document.createElement('style'); e.id = 'estilo-de-la-toma'; document.head.appendChild(e) }
    e.textContent = css
  }, CSS_TOMA + ' html.toma .consola-lienzo { display: block !important; }')
  await pagina.evaluate(() => document.documentElement.classList.add('toma'))
  const cdp = await contexto.newCDPSession(pagina)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: lado, height: lado, deviceScaleFactor: 1, mobile: false })
  await pagina.waitForTimeout(1500)
  return cdp
}

export async function sinCuadrada(pagina, cdp) {
  await cdp.send('Emulation.clearDeviceMetricsOverride').catch(() => {})
  await pagina.evaluate(() => document.documentElement.classList.remove('toma'))
  await pagina.waitForTimeout(1000)
}

export const dosCuadros = (pagina) => pagina.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))

/** Un cuadro de la toma, por CDP (respeta la densidad 1 del override), en `tomas/<nombre>/NNNN.jpg`. */
export async function foto(pagina, cdp, S, nombre, i) {
  const dir = `${S}/tomas/${nombre}`
  mkdirSync(dir, { recursive: true })
  await dosCuadros(pagina)
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90 })
  writeFileSync(`${dir}/${String(i).padStart(4, '0')}.jpg`, Buffer.from(data, 'base64'))
}

/** Una captura suelta para mirar, en `vistas/`. */
export async function vista(pagina, cdp, S, nombre) {
  mkdirSync(`${S}/vistas`, { recursive: true })
  await dosCuadros(pagina)
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })
  writeFileSync(`${S}/vistas/${nombre}.jpg`, Buffer.from(data, 'base64'))
  console.log('vista:', `${S}/vistas/${nombre}.jpg`)
}

/** Pulsa por el DOM un botón cuyo texto o aria-label cumpla la expresión. */
export const boton = (pagina, re) => pagina.evaluate((src) => {
  const r = new RegExp(src)
  const b = [...document.querySelectorAll('button')].find((x) => r.test(x.innerText.replace(/\s+/g, ' ').trim()) || r.test(x.getAttribute('aria-label') || ''))
  if (!b) return 'no está: ' + src
  b.click(); return 'ok ' + (b.innerText.replace(/\s+/g, ' ').trim() || b.getAttribute('aria-label'))
}, re.source)

/** Los avisos de «Lo que va pasando», el más nuevo primero. */
export const ultimos = (pagina, n = 3) => pagina.evaluate((n) => {
  const s = [...document.querySelectorAll('section')].find((x) => x.getAttribute('aria-label') === 'Lo que va pasando')
  return s ? s.innerText.split('\n').filter(Boolean).slice(1, 1 + n) : []
}, n)

export const enLaMano = async (pagina) => (await pagina.locator('.barra-instrumental-mano-texto').innerText().catch(() => '?')).replace(/\s+/g, ' ')

export const suave = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)

/** Coger un instrumento y comprobar que quedó en la mano: un clic sobre el que ya estaba en la mano lo suelta. */
export async function coger(pagina, familia, comienzo, elegir) {
  for (let intento = 0; intento < 3; intento++) {
    const mano = await enLaMano(pagina)
    if (mano.includes(comienzo)) return mano
    await elegir(pagina, familia, comienzo)
    await pagina.waitForTimeout(900)
    // El cuadro «Reducción manual / automática» sale la primera vez que se coge una pinza en el paso de reducir.
    await pagina.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.innerText.replace(/\s+/g, ' ').trim().startsWith('Reducción manual'))?.click())
    await pagina.waitForTimeout(500)
  }
  return enLaMano(pagina)
}
