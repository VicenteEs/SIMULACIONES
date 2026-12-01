import { tomaOn, sonda, cuadro, capa } from './utiles.mjs'
export default async function grabar({ pagina, S, captura }) {
  await tomaOn(pagina)
  await pagina.mouse.move(1079, 1919)
  let i = 0
  const orden = [null, 'Paño', 'Piel', 'Fascia', 'Músculo']
  for (let b = 0; b < orden.length; b++) {
    if (orden[b]) console.log(orden[b], await capa(pagina, orden[b], false))
    for (let k = 0; k < 15; k++) {
      const t = (b * 15 + k) / (orden.length * 15 - 1)
      await sonda(pagina, 'mirar', 'Piel_2_1', 0.47, 200 + 260 * (t * t * (3 - 2 * t)))
      await cuadro(pagina, S, 't3', i++)
    }
  }
  console.log('cuadros', i)
}
