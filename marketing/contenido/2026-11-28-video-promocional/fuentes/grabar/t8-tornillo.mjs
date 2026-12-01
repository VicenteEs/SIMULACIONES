import { elegir } from './elegir.mjs'
import { tomaOff, sonda, avisos, mano } from './utiles.mjs'
export const atornillar = async (pagina) => {
  await tomaOff(pagina)
  if (!/cortical 3,5/.test(await mano(pagina))) console.log('cortical', await elegir(pagina, 'Tornillos', 'Tornillo cortical 3,5'))
  await pagina.waitForTimeout(1000)
  const r = await pagina.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /^Tornillo de \d+ mm en el agujero/.test(x.innerText.replace(/\s+/g, ' ').trim()))
    if (!b) return 'no está el botón'
    const t = b.innerText; b.click(); return 'ok ' + t
  })
  console.log(r)
  await pagina.waitForTimeout(1500)
  console.log('avisos:', JSON.stringify(await avisos(pagina, 1)).slice(0, 300))
  console.log('mano:', await mano(pagina))
  const fin = await pagina.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /Atornillar hasta el final/.test(x.innerText)); if (!b) return 'sin «hasta el final»'; b.click(); return 'ok final' })
  console.log(fin)
  await pagina.waitForTimeout(3000)
  console.log('avisos:', JSON.stringify(await avisos(pagina, 1)).slice(0, 300))
  console.log('tornillos:', (await sonda(pagina, 'tornillos')).length)
}
export default async function grabar({ pagina }) { await atornillar(pagina) }
