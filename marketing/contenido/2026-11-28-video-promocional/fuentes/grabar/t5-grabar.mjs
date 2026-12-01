import { tomaOn, tomaOff, sonda, cuadro, pulsar, densidad } from './utiles.mjs'
export default async function grabar({ pagina, contexto, S }) {
  await tomaOff(pagina)
  await pagina.evaluate(() => [...document.querySelectorAll('.barra-instrumental-mano button')].find((b) => b.innerText.trim() === 'Soltar')?.click())
  await tomaOn(pagina)
  await pagina.mouse.move(1079, 1919)
  for (let k = 0; k < 60; k++) {
    const t = k / 59, e = t * t * (3 - 2 * t)
    await sonda(pagina, 'mirar', 'Piel_2_1', 0.455 - 0.03 * e, 330 - 150 * e)
    await cuadro(pagina, S, 't5', k)
  }
  // La fluoroscopia de la placa: AP y lateral, a 1× y 2×, en el monitor grande.
  await tomaOff(pagina)
  await densidad(pagina, contexto, 2)
  await pagina.evaluate(() => document.querySelector('button.consola-fluoro').click())
  await pagina.waitForTimeout(600)
  await pagina.evaluate(() => [...document.querySelectorAll('.consola-fluoro-opcion')].find((b) => b.innerText.startsWith('AP'))?.click())
  await pagina.waitForTimeout(1500)
  const grande = pagina.locator('button[aria-label="Ver el monitor en grande"]')
  if (await grande.count()) await grande.click({ force: true })
  await pagina.waitForTimeout(1000)
  for (const zoom of ['1×', '2×', '4×']) {
    console.log(await pulsar(pagina, zoom))
    for (const proy of ['AP', 'Lateral']) {
      await pulsar(pagina, proy); await pagina.waitForTimeout(900)
      await pulsar(pagina, 'Disparar'); await pagina.waitForTimeout(2200)
      await pagina.locator('canvas.consola-escopia-imagen').first().screenshot({ path: `${S}/vistas/placa-${proy}-${zoom[0]}.png` })
    }
  }
  await pagina.screenshot({ path: `${S}/vistas/placa-monitor-ui.png` })
  await pulsar(pagina, '1×')
  await densidad(pagina, contexto, 1)
}
