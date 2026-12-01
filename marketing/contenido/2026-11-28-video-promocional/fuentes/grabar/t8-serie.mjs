import { elegir } from './elegir.mjs'
import { tomaOn, tomaOff, sonda, pulsarEmpieza, avisos, mano } from './utiles.mjs'
import { atornillar } from './t8-tornillo.mjs'
export default async function grabar({ pagina, captura }) {
  for (const H of [0, 2, 5, 6, 7]) {
    await tomaOff(pagina)
    if (!/Broca AO 2,5/.test(await mano(pagina))) await elegir(pagina, 'Brocas', 'Broca AO 2,5')
    await pagina.waitForTimeout(900)
    await tomaOn(pagina)
    await sonda(pagina, 'mirar', 'Piel_2_1', 0.47, 300)
    await pagina.waitForTimeout(700)
    const a = (await sonda(pagina, 'agujerosDeLaPlaca'))[H]
    await pagina.mouse.move(a.x, a.y); await pagina.waitForTimeout(400)
    await pagina.mouse.down(); await pagina.mouse.up()
    await pagina.waitForTimeout(700)
    await pagina.mouse.down({ button: 'right' })
    for (let k = 1; k <= 46; k++) { await pagina.mouse.move(a.x, a.y - 9 * k); await pagina.waitForTimeout(20) }
    await pagina.mouse.up({ button: 'right' })
    await pagina.waitForTimeout(1200)
    console.log(H, 'perforado:', JSON.stringify(await avisos(pagina, 1)).slice(0, 160))
    await tomaOff(pagina)
    console.log(await pulsarEmpieza(pagina, 'Medir el agujero'))
    await pagina.waitForTimeout(1200)
    await atornillar(pagina)
  }
  await tomaOn(pagina)
  await sonda(pagina, 'mirar', 'Piel_2_1', 0.47, 300)
  await pagina.mouse.move(1079, 1919); await pagina.waitForTimeout(600)
  await captura('t8-todos')
}
