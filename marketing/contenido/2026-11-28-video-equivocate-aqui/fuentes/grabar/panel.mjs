// «Equivócate aquí», corte LinkedIn: la tarjeta «Dónde se equivocan más» del panel de actividad, con las cuentas y los
// recorridos de prueba que carga `cargar-panel.ts`. Misma cuenta y mismo Edge que la grabación de los errores
// (condición 8: una sola sesión). Filtrado a residentes, para que no cuenten los recorridos de la cuenta que grabó.
import { mkdirSync, writeFileSync } from 'node:fs'

export default async function capturarElPanel({ pagina, contexto, S, BASE }) {
  const cdp = await contexto.newCDPSession(pagina)
  // 1920 de ancho a DSF 3 (la tarjeta va a unos 840 px en el video: con DSF 2 se agrandaría): a 1280 la tarjeta es un tercio de 307 px y corta los pasos en «Reducción de…», que es justo
  // lo que la escena tiene que dejar leer. A 1920 los rótulos caben enteros en sus dos renglones.
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1200, deviceScaleFactor: 3, mobile: false })
  const respuesta = await pagina.goto(`${BASE}/admin-panel/actividad?quien=residentes`, { waitUntil: 'networkidle' })
  console.log('estado', respuesta?.status(), pagina.url())
  if (/\/entrar/.test(pagina.url()) || (respuesta && respuesta.status() >= 400)) {
    writeFileSync(`${S}/eq-detenida.txt`, `panel: sin sesión (${pagina.url()}, ${respuesta?.status()})\n`)
    console.log('DETENIDA: sin sesión'); return
  }
  if (await pagina.locator('.aviso-de-sesion-cerrada').count()) { console.log('DETENIDA: sesión cerrada'); return }
  const tarjeta = pagina.locator('.actividad-atascos')
  await tarjeta.waitFor({ timeout: 15000 })
  await tarjeta.scrollIntoViewIfNeeded()
  await pagina.waitForTimeout(1500)
  const texto = (await tarjeta.innerText()).replace(/\s+\n/g, '\n')
  console.log(texto)
  const caja = await tarjeta.boundingBox()
  console.log('caja', JSON.stringify(caja))
  mkdirSync(`${S}/consola`, { recursive: true })
  // Por CDP y no con `tarjeta.screenshot`: la de Playwright vuelve a la densidad 2 del contexto y la imagen sale a
  // 764 px aunque la página esté a DSF 3. Con el recorte de CDP sale a la densidad que tiene la página.
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { ...caja, scale: 1 } })
  writeFileSync(`${S}/consola/panel.png`, Buffer.from(data, 'base64'))
  const entero = await cdp.send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(`${S}/vistas/panel-entero.png`, Buffer.from(entero.data, 'base64'))
  writeFileSync(`${S}/panel.json`, JSON.stringify({ cuando: new Date().toISOString(), url: pagina.url(), texto, caja }, null, 1))
  console.log('panel:', `${S}/consola/panel.png`)
  await cdp.send('Emulation.clearDeviceMetricsOverride')
}
