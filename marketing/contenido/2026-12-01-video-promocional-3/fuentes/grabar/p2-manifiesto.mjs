// El manifiesto del video rehecho con el peroné (2026-12-01): cuántos cuadros tiene cada toma y lo que guardó en cada
// uno, más lo que la grabación dejó escrito —el centro de la placa (placa.json), el foco de la incisión
// (plan-incision.json), los tornillos puestos (tornillos.json)— y los encuadres elegidos a ojo (ajustes.json).
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
const S = process.env.CARPETA ?? process.cwd()
const leer = (f, otro = null) => (existsSync(`${S}/${f}`) ? JSON.parse(readFileSync(`${S}/${f}`, 'utf8')) : otro)
const M = {}
for (const d of readdirSync(`${S}/tomas`)) {
  if (!/^(a|f\d|c|r)-/.test(d)) continue
  const n = readdirSync(`${S}/tomas/${d}`).filter((f) => f.endsWith('.jpg')).length
  M[d] = { n, datos: leer(`tomas/${d}/datos.json`, []) }
}
M.placa = leer('placa.json')
const inc = leer('plan-incision.json')
if (inc) M.foco = { x: Math.round(inc.foco.x), y: Math.round(inc.foco.y) }
// El primero que se puso es el de tracción; los demás, los de la placa.
const ts = leer('tornillos.json', [])
if (ts.length) M.puestos = { texto: `1 + ${ts.length - 1}` }
Object.assign(M, leer('ajustes.json', {}))
writeFileSync(`${S}/montaje/manifiesto2.js`, 'window.TOMAS = ' + JSON.stringify(M) + '\n')
console.log(Object.entries(M).filter(([, v]) => v && typeof v.n === 'number').map(([k, v]) => `${k}:${v.n}`).join(' '))
console.log('placa', JSON.stringify(M.placa), 'foco', JSON.stringify(M.foco), 'puestos', JSON.stringify(M.puestos))
