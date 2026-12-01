// El manifiesto del video nuevo: las tomas del V1 (a-, f-), las capas (c-) y el recorrido (r-), con la placa del V1
// (placa-v1.json: las tomas de los tornillos son las del V1 y su centro tiene que ser el de esa grabación).
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
const S = process.env.CARPETA ?? process.cwd()
const M = {}
for (const d of readdirSync(`${S}/tomas`)) {
  if (!/^(a|f\d|c|r)-/.test(d)) continue
  const n = readdirSync(`${S}/tomas/${d}`).filter((f) => f.endsWith('.jpg')).length
  const datos = existsSync(`${S}/tomas/${d}/datos.json`) ? JSON.parse(readFileSync(`${S}/tomas/${d}/datos.json`, 'utf8')) : []
  M[d] = { n, datos }
}
M.placa = JSON.parse(readFileSync(`${S}/placa-v1.json`, 'utf8'))
writeFileSync(`${S}/montaje/manifiesto2.js`, 'window.TOMAS = ' + JSON.stringify(M) + '\n')
console.log(Object.entries(M).filter(([k]) => k !== 'placa').map(([k, v]) => `${k}:${v.n}`).join(' '))
