import { tomaOn, sonda, capa } from './utiles.mjs'
export default async function grabar({ pagina, S }) {
  await tomaOn(pagina)
  for (const c of ['Paño', 'Piel', 'Fascia', 'Músculo', 'Hueso']) await capa(pagina, c, true)
  await pagina.mouse.move(1079, 1919)
  for (const [n, d, a] of [['herida-a', 210, 0.47], ['herida-b', 260, 0.46]]) {
    await sonda(pagina, 'mirar', 'Piel_2_1', a, d)
    await pagina.waitForTimeout(900)
    await pagina.screenshot({ path: `${S}/montaje/recursos/${n}.jpg`, type: 'jpeg', quality: 95, scale: 'css' })
  }
}
