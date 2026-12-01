// Saca los cuadros de un video del montaje de la cirugía: VIDEO=1|2|3, FORMATO=v|h, CUADROS=0,45 para revisar unos pocos.
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
export default async function montar({ contexto, S }) {
  const video = process.env.VIDEO || '1', formato = process.env.FORMATO || 'v'
  const salida = process.env.SALIDA || `${S}/cuadros/v${video}${formato}`
  mkdirSync(salida, { recursive: true })
  const p = await contexto.newPage()
  const cdp = await contexto.newCDPSession(p)
  const [w, h] = formato === 'h' ? [1920, 1080] : [1080, 1920]
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false })
  await p.goto(pathToFileURL(`${S}/montaje/cirugia.html`).href + `?video=${video}&formato=${formato}` + (process.env.QUERY ? '&' + process.env.QUERY : ''))
  await p.evaluate(() => document.fonts.ready)
  const total = await p.evaluate(() => window.TOTAL)
  console.log('video', video, formato, 'cuadros', total, (total / 30).toFixed(1) + ' s')
  const lista = process.env.CUADROS ? process.env.CUADROS.split(',').map(Number) : [...Array(total).keys()]
  const t0 = Date.now()
  for (const f of lista) {
    await p.evaluate((f) => window.pintar(f), f)
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 })
    const { writeFileSync } = await import('node:fs')
    writeFileSync(`${salida}/${String(f).padStart(4, '0')}.jpg`, Buffer.from(data, 'base64'))
    if (f % 150 === 0) console.log('cuadro', f, Math.round((Date.now() - t0) / 1000) + ' s')
  }
  await p.close()
}
