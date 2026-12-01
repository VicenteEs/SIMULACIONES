// Recorta una captura para una lámina del montaje: `node recortar.mjs <entrada> <salida.jpg> <x> <y> <ancho> <alto> <anchoFinal> <altoFinal>`.
// El recorte se escala al tamaño final con lanczos y sale en jpg de calidad 92, como los demás recursos del montaje.
import { createRequire } from 'node:module'
const require = createRequire('D:/simulaciones/package.json')
const sharp = require('sharp')
const [entrada, salida, x, y, w, h, W, H] = process.argv.slice(2)
const n = (v) => Math.round(Number(v))
const info = await sharp(entrada).metadata()
const izq = Math.max(0, n(x)), arr = Math.max(0, n(y))
const ancho = Math.min(n(w), info.width - izq), alto = Math.min(n(h), info.height - arr)
await sharp(entrada).extract({ left: izq, top: arr, width: ancho, height: alto }).resize(n(W), n(H), { kernel: 'lanczos3', fit: 'fill' }).jpeg({ quality: 92 }).toFile(salida)
console.log(`${salida}: ${ancho}×${alto} desde (${izq}, ${arr}) de ${info.width}×${info.height} → ${W}×${H}`)
