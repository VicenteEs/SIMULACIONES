import { mkdirSync } from 'node:fs'
const LIMPIAR = `nextjs-portal{display:none!important} a[href^="/admin-panel"]{display:none!important} html{scroll-behavior:auto!important} *:focus,*:focus-visible,:target,:target *{outline:none!important}`
// Quita de la imagen lo que es de la base de pruebas: los avisos de material de demostración y las etiquetas «prueba».
const limpiarTextos = () => {
  const frase = /\s*Material de demostración, no revisado clínicamente\.\s*Sirve para comprobar que la plataforma funciona, no para estudiar\./g
  for (const e of [...document.querySelectorAll('aside, .aviso, [class*=atencion], [class*=aviso]')]) if (/Material de demostración/.test(e.innerText)) e.remove()
  for (const e of [...document.querySelectorAll('button, a, span, li')]) if (/^\s*prueba\s*$/i.test(e.innerText) || /PRUEBA/.test(e.innerText) && e.innerText.length < 120) e.style.display = 'none'
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n; (n = w.nextNode());) if (frase.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(frase, '')
  for (const e of [...document.querySelectorAll('div, section, article')]) if (e.childElementCount < 6 && /Material de demostración/.test(e.innerText) && e.innerText.length < 400) e.style.display = 'none'
}
export default async function grabar({ contexto, S, BASE }) {
  const p = await contexto.newPage()
  const cdp = await contexto.newCDPSession(p)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 540, height: 960, deviceScaleFactor: 2, mobile: true })
  const tomas = [
    // m1 ya está grabada.
    ['m2', '/examen-fisico', () => { const c = document.querySelector('#maniobra-2'); const t = c ? c.getBoundingClientRect().top + scrollY - 140 : 300; return [Math.max(0, t - 250), t + 20] }],
    // ['m3', '/tecnica-ao/2', () => { const h = [...document.querySelectorAll('*')].find((e) => e.childElementCount === 0 && /^Principio AO$/i.test(e.textContent.trim())); return [0, 430] }],
  ]
  for (const [n, ruta, rango] of tomas) {
    if (n === 'm2') { await p.goto(BASE + ruta, { waitUntil: 'networkidle' }); await p.evaluate(() => { const a = [...document.querySelectorAll('a')].find((x) => x.getAttribute('href') === '#maniobra-2'); a?.click() }); await p.waitForTimeout(1200) }
    else await p.goto(BASE + ruta, { waitUntil: 'networkidle', timeout: 120000 })
    await p.addStyleTag({ content: LIMPIAR })
    await p.evaluate(limpiarTextos)
    await p.waitForTimeout(1500)
    const [y0, y1] = await p.evaluate(rango)
    console.log(n, Math.round(y0), Math.round(y1))
    mkdirSync(`${S}/tomas/${n}`, { recursive: true })
    for (let k = 0; k < 66; k++) {
      const t = Math.min(1, k / 60), e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2
      await p.evaluate((y) => window.scrollTo(0, y), y0 + (y1 - y0) * e)
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      await p.screenshot({ path: `${S}/tomas/${n}/${String(k).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, scale: 'device' })
    }
  }
  await p.close()
}
