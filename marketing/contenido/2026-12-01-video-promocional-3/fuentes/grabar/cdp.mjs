// Control del Edge persistente (9341): `node cdp.mjs <archivo-de-acciones.mjs>` ejecuta la función por
// omisión de ese archivo con { pagina, contexto, S, BASE, captura, sonda } y cierra solo la conexión.
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const require = createRequire('D:/simulaciones/package.json')
const { chromium } = require('playwright')

// La carpeta de trabajo, con tomas/, montaje/ y vistas/ dentro. No es esta: las tomas pesan 170 MB y no se versionan.
export const S = process.env.CARPETA ?? process.cwd()
export const BASE = process.env.BASE ?? 'http://localhost:3121'

const navegador = await chromium.connectOverCDP('http://127.0.0.1:9341')
const contexto = navegador.contexts()[0]
let pagina = contexto.pages().find((p) => p.url().startsWith(BASE)) ?? contexto.pages()[0]
await pagina.bringToFront()

const captura = async (nombre) => {
  const ruta = `${S}/vistas/${nombre}.png`
  await pagina.screenshot({ path: ruta, scale: 'css' })
  console.log('captura:', ruta)
}

const acciones = await import(pathToFileURL(process.argv[2]).href)
try {
  await acciones.default({ pagina, contexto, S, BASE, captura })
} catch (e) {
  console.log('fallo:', e.message.slice(0, 500))
}
await navegador.close().catch(() => {})
process.exit(0)
