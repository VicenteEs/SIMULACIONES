import { tomaOn, tomaOff, sonda, cuadro, pedir, pulsar } from './utiles.mjs'
export default async function grabar({ pagina, S, captura }) {
  console.log(await pedir(pagina, 'bisturi de piel'))
  await tomaOn(pagina)
  await sonda(pagina, 'mirar', 'Piel_2_1', 0.47, 230)
  await pagina.waitForTimeout(600)
  await pagina.mouse.move(770, 640); await pagina.mouse.down()
  for (let k = 1; k <= 30; k++) { await pagina.mouse.move(770, 640 + 620 * k / 30); await pagina.waitForTimeout(15) }
  await pagina.mouse.up()
  await pagina.waitForTimeout(800)
  await tomaOff(pagina)
  console.log(await pedir(pagina, 'farabeuf'))
  await tomaOn(pagina)
  await sonda(pagina, 'mirar', 'Piel_2_1', 0.47, 230)
  await pagina.waitForTimeout(800)
  let i = 0
  // Primero unos cuadros de la herida recién hecha, sin nada encima.
  await pagina.mouse.move(1070, 1900)
  for (let k = 0; k < 8; k++) await cuadro(pagina, S, 't2', i++)
  for (const [lado, dx] of [['menos', -1], ['mas', 1]]) {
    const p = (await sonda(pagina, 'labiosEnPantalla', 'piel', 0.5))[lado]
    for (let k = 1; k <= 6; k++) { await pagina.mouse.move(1070 + (p.x - 1070) * k / 6, 1900 + (p.y - 1900) * k / 6); await cuadro(pagina, S, 't2', i++) }
    await pagina.mouse.down(); await pagina.mouse.up()
    await pagina.waitForTimeout(700)
    await cuadro(pagina, S, 't2', i++)
    await pagina.mouse.down({ button: 'right' })
    for (let k = 1; k <= 14; k++) { await pagina.mouse.move(p.x, p.y - 7 * k); await pagina.waitForTimeout(30); await cuadro(pagina, S, 't2', i++) }
    await pagina.mouse.up({ button: 'right' })
    await pagina.waitForTimeout(300)
    console.log(lado, JSON.stringify((await sonda(pagina, 'separadores')).map((s) => [s.lado, s.aperturaMm])))
  }
  console.log(await pulsar(pagina, 'Soltar'))
  await pagina.mouse.move(1079, 1919)
  for (let k = 0; k < 30; k++) {
    await sonda(pagina, 'mirar', 'Piel_2_1', 0.47, 230 - 60 * (k / 29) ** 1.5)
    await cuadro(pagina, S, 't2', i++)
  }
  console.log('cuadros', i)
  await captura('t2c-fin')
}
