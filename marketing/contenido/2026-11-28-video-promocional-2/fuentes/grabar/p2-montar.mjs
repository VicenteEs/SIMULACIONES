// Saca los cuadros del video promocional nuevo (montaje/promo2.html): FORMATO=v|h, CUADROS=0,45 para revisar unos pocos.
import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
export default async function montar({ contexto, S }) {
  const formato = process.env.FORMATO || 'v'
  const salida = process.env.SALIDA || `${S}/cuadros/p2${formato}`
  mkdirSync(salida, { recursive: true })
  const p = await contexto.newPage()
  const cdp = await contexto.newCDPSession(p)
  const [w, h] = formato === 'h' ? [1920, 1080] : [1080, 1920]
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false })
  await p.goto(pathToFileURL(`${S}/montaje/promo2.html`).href + `?formato=${formato}`)
  await p.evaluate(() => document.fonts.ready)
  const total = await p.evaluate(() => window.TOTAL)
  console.log('promo', formato, 'cuadros', total, (total / 30).toFixed(1) + ' s')
  console.log(await p.evaluate(() => window.LISTA.map((n, k) => `${window.INICIOS[k]}:${n}`).join(' ')))
  const lista = process.env.CUADROS ? process.env.CUADROS.split(',').map(Number) : [...Array(total).keys()]
  const t0 = Date.now()
  for (const f of lista) {
    await p.evaluate((f) => window.pintar(f), f)
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 })
    writeFileSync(`${salida}/${String(f).padStart(4, '0')}.jpg`, Buffer.from(data, 'base64'))
    if (f % 300 === 0) console.log('cuadro', f, Math.round((Date.now() - t0) / 1000) + ' s')
  }
  await p.close()
}
