import { tomaOn, sonda, cuadro } from './utiles.mjs'
export default async function grabar({ pagina, S, captura }) {
  await tomaOn(pagina)
  await sonda(pagina, 'mirar', 'Piel_2_1', 0.47, 230)
  await pagina.waitForTimeout(600)
  const X = 770, Y0 = 640, Y1 = 1260
  let i = 0
  // La hoja entra desde abajo a la derecha hasta el punto de inicio.
  for (let k = 0; k <= 10; k++) {
    const t = k / 10, e = 1 - (1 - t) ** 3
    await pagina.mouse.move(X + 260 * (1 - e), Y0 + 300 * (1 - e))
    await cuadro(pagina, S, 't1', i++)
  }
  await pagina.mouse.down()
  const pasos = 40
  for (let k = 1; k <= pasos; k++) {
    const t = k / pasos, e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
    await pagina.mouse.move(X + 6 * Math.sin(t * Math.PI), Y0 + (Y1 - Y0) * e)
    await cuadro(pagina, S, 't1', i++)
  }
  await pagina.mouse.up()
  for (let k = 0; k < 24; k++) { await pagina.waitForTimeout(40); await cuadro(pagina, S, 't1', i++) }
  // La hoja sale.
  for (let k = 1; k <= 10; k++) { await pagina.mouse.move(X + 30 * k, Y1 + 40 * k); await cuadro(pagina, S, 't1', i++) }
  console.log('cuadros', i, 'heridas', JSON.stringify(await sonda(pagina, 'heridas')).slice(0, 400))
  await captura('t1-fin')
}
