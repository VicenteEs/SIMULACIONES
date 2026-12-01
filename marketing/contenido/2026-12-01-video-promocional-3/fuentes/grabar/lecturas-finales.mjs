// Lo que dice la consola con la cirugía terminada, sin tocar nada: las lecturas de la reducción, los tornillos puestos
// y el abultamiento de la piel. El tablero «Así sale» toma las lecturas del último cuadro de la reducción, que es de
// antes del tornillo de tracción y de la placa: aquí se ve si cambiaron al fijar.
import { writeFileSync } from 'node:fs'
import { lecturas } from './cirugia.mjs'
import { sonda } from './utiles.mjs'

export default async function lecturasFinales({ pagina, S }) {
  const l = await lecturas(pagina)
  const t = ((await sonda(pagina, 'tornillos')) ?? []).map((x) => ({ id: x.id, largoMm: x.largoMm, bicortical: x.bicortical, diametroMm: x.diametroMm, agujero: x.agujero, libre: x.libre }))
  const bulto = await sonda(pagina, 'abultamientoDeLaPiel')
  const r = { lecturas: l, tornillos: t, abultamiento: bulto }
  writeFileSync(`${S}/lecturas-finales.json`, JSON.stringify(r, null, 1))
  console.log(JSON.stringify(r, null, 1).slice(0, 3000))
}
