// Dibuja el montaje cuadro a cuadro: `CUADROS=0,45,90` saca solo esos (para revisar); sin la variable, los 930.
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
export default async function montar({ contexto, S }) {
  const salida = process.env.SALIDA || `${S}/cuadros`
  mkdirSync(salida, { recursive: true })
  const p = await contexto.newPage()
  const cdp = await contexto.newCDPSession(p)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false })
  await p.goto(pathToFileURL(`${S}/montaje/video.html`).href)
  await p.evaluate(() => document.fonts.ready)
  console.log('Inter:', await p.evaluate(() => document.fonts.check('800 100px "Inter Variable"')))
  const total = await p.evaluate(() => window.TOTAL)
  const lista = process.env.CUADROS ? process.env.CUADROS.split(',').map(Number) : [...Array(total).keys()]
  const t0 = Date.now()
  for (const f of lista) {
    await p.evaluate((f) => window.pintar(f), f)
    await p.screenshot({ path: `${salida}/${String(f).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 95 })
    if (f % 100 === 0) console.log('cuadro', f, Math.round((Date.now() - t0) / 1000) + ' s')
  }
  await p.close()
}
