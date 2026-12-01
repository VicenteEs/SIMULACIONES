// Cuenta los cuadros de cada toma y junta sus datos en montaje/manifiesto.js (el montaje es un file:// y no puede
// listar carpetas). Con placa.json, el centro de la placa en la toma de pie.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
// La carpeta de trabajo, la misma de cdp.mjs: las tomas no viven en el repositorio.
const S = process.env.CARPETA ?? process.cwd()
const RAIZ = process.argv[2] || `${S}`
const M = {}
for (const d of readdirSync(`${RAIZ}/tomas`)) {
  if (!/^(a|f\d)-/.test(d)) continue
  const n = readdirSync(`${RAIZ}/tomas/${d}`).filter((f) => f.endsWith('.jpg')).length
  const datos = existsSync(`${RAIZ}/tomas/${d}/datos.json`) ? JSON.parse(readFileSync(`${RAIZ}/tomas/${d}/datos.json`, 'utf8')) : []
  M[d] = { n, datos }
  console.log(d, n)
}
if (existsSync(`${RAIZ}/placa.json`)) M.placa = JSON.parse(readFileSync(`${RAIZ}/placa.json`, 'utf8'))
writeFileSync(`${S}/montaje/manifiesto.js`, 'window.TOMAS = ' + JSON.stringify(M) + '\n')
