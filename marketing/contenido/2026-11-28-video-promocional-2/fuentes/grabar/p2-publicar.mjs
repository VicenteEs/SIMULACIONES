// Saca las publicaciones de montaje/publicaciones2.html al doble (2160 × 2700) en p2/posts; luego se bajan a 1080 × 1350.
import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
export default async function publicar({ contexto, S }) {
  const dir = `${S}/p2/posts`
  mkdirSync(dir, { recursive: true })
  const p = await contexto.newPage()
  const cdp = await contexto.newCDPSession(p)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1350, deviceScaleFactor: 2, mobile: false })
  await p.goto(pathToFileURL(`${S}/montaje/publicaciones2.html`).href)
  await p.evaluate(() => document.fonts.ready)
  const piezas = await p.evaluate(() => window.PIEZAS)
  for (let k = 0; k < piezas.length; k++) {
    const n = await p.evaluate((k) => window.pintar(k), k)
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(`${dir}/${n}.png`, Buffer.from(data, 'base64'))
  }
  console.log(piezas.length, 'piezas')
  await p.close()
}
