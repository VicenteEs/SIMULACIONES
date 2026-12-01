// El manifiesto de «Equivócate aquí»: las tomas de los errores (e1-, e2-, e3-, de eq.mjs) y las del V1 que hacen de
// «así sí» (f-), lo que dijo la consola (avisos.json) y los ajustes del encuadre (eq-extra.json: la placa del V1, el
// anillo sobre la punta del tornillo largo). Se niega si falta algo: una toma sin `datos.json` es una toma que se cortó,
// y un error sin su aviso es un error que la consola no juzgó, y ninguno de los dos entra al video.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
const S = process.env.CARPETA ?? process.cwd()
const NECESARIAS = ['e1-piel', 'e1-incision', 'e1-profundo', 'e2-placa', 'e3-t1', 'f2-piel', 'f2-incision', 'f5-reduccion', 'f8-t1']
const M = {}
for (const d of readdirSync(`${S}/tomas`)) {
  if (!/^(e\d|f\d)-/.test(d)) continue
  const n = readdirSync(`${S}/tomas/${d}`).filter((f) => f.endsWith('.jpg')).length
  const ruta = `${S}/tomas/${d}/datos.json`
  M[d] = { n, datos: existsSync(ruta) ? JSON.parse(readFileSync(ruta, 'utf8')) : null }
}
const faltan = NECESARIAS.filter((d) => !M[d] || !M[d].n || !M[d].datos)
const avisos = existsSync(`${S}/avisos.json`) ? JSON.parse(readFileSync(`${S}/avisos.json`, 'utf8')) : {}
const sinAviso = [[1, 'lesiones'], [2, 'bloqueo'], [3, 'asoma']].filter(([n, k]) => !avisos[n]?.[k]?.length).map(([n]) => `error ${n}`)
if (faltan.length || sinAviso.length) {
  console.error('No se monta. Tomas incompletas:', faltan.join(', ') || '—', '· Sin aviso:', sinAviso.join(', ') || '—')
  process.exit(1)
}
const extra = existsSync(`${S}/eq-extra.json`) ? JSON.parse(readFileSync(`${S}/eq-extra.json`, 'utf8')) : {}
extra.placa = JSON.parse(readFileSync(`${S}/placa-v1.json`, 'utf8'))
writeFileSync(`${S}/montaje/manifiesto-eq.js`, 'window.TOMAS = ' + JSON.stringify(M) + '\nwindow.AVISOS = ' + JSON.stringify(avisos) + '\nwindow.EXTRA = ' + JSON.stringify(extra) + '\n')
console.log(Object.entries(M).map(([k, v]) => `${k}:${v.n}`).join(' '))
