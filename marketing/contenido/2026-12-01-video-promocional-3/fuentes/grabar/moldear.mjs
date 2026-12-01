// La placa de tercio de caña moldeada al peroné distal antes de apoyarla, como en el pabellón (D-450): la plantilla de
// aluminio se aprieta sobre el hueso donde irá la placa y copia su contorno; la placa va a la mesa de modelado y la grifa
// la dobla y la tuerce, puente a puente, lo que la consola dice que le falta contra la plantilla; picada sobre la
// plantilla, la placa va donde estuvo ella. Recta, la placa tocaba el 4 % de su cara, a 3 mm de media y con 13 mm de
// hueco en la punta del maléolo: la cara lateral del peroné distal se curva y se tuerce.
import { sonda } from './utiles.mjs'
import { pedir } from './utiles.mjs'
import { elegir2 as elegir } from './elegir2.mjs'
import { enLaMano } from './utiles2.mjs'
import { elegirPlaca } from './e8.mjs'
import { pulsarRe, avisosRecientes } from './tornillos.mjs'

const lejos = (pagina) => pagina.mouse.move(1910, 1910)
export const estados = (pagina) => pagina.evaluate(() => [...document.querySelectorAll('[role=status]')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean))

async function clic(pagina, p, espera = 300) {
  await pagina.mouse.move(p.x, p.y); await pagina.waitForTimeout(espera)
  await pagina.mouse.down(); await pagina.mouse.up()
}

/** Coge de la mesa de instrumental; si el caso no lo trae, lo pide por su nombre (tecla I). */
async function coger(pagina, familia, nombre) {
  if (!(await elegir(pagina, familia, nombre))) console.log('   pedido:', await pedir(pagina, nombre))
  await pagina.waitForTimeout(600)
  const mano = await enLaMano(pagina)
  if (!mano.includes(nombre)) throw new Error(`no se pudo coger «${nombre}»: ${mano}`)
  return mano
}

/** Lo que la consola dice de la placa de la mesa contra la plantilla: `calza`, o la lista puente a puente. */
export const calce = (pagina) => pagina.evaluate(() => {
  const textos = [...document.querySelectorAll('p.consola-instrumento-texto')]
  if (textos.some((p) => /^La placa calza con la plantilla/.test(p.textContent.trim()))) return { calza: true, lineas: [] }
  const titulo = textos.find((p) => /^Contra la plantilla, de un extremo al otro/.test(p.textContent.trim()))
  const ul = titulo?.nextElementSibling
  return { calza: false, lineas: ul ? [...ul.querySelectorAll('li')].map((l) => l.textContent.replace(/\s+/g, ' ').trim()) : null }
})

/** Una línea del calce: «Faltan 6° de flexión (+6°) y falta 1° de torsión (+1°) a 13 mm del centro (hacia un extremo): …». */
export function leerLinea(linea) {
  const grados = (re) => { const m = linea.match(re); return m ? Number(m[1].replace('−', '-')) : 0 }
  const flexion = grados(/de flexión \(([+−]\d+)°\)/)
  const torsion = grados(/de torsión \(([+−]\d+)°\)/)
  let sMm = null
  if (/en el centro/.test(linea)) sMm = 0
  else {
    const m = linea.match(/a (\d+) mm del centro \((hacia un extremo|hacia el otro)\)/)
    if (m) sMm = Number(m[1]) * (m[2] === 'hacia un extremo' ? 1 : -1)
  }
  return { flexion, torsion, sMm }
}

/** Pulsa los botones de la mesa (+5, +1, −1, −5) hasta sumar `grados` en «Doblar» o «Torcer». */
async function pulsarGrados(pagina, cual, grados) {
  let resto = Math.round(grados)
  while (resto !== 0) {
    const paso = Math.abs(resto) >= 5 ? 5 * Math.sign(resto) : Math.sign(resto)
    const r = await pagina.evaluate(([cual, g]) => {
      const bloque = [...document.querySelectorAll('.consola-instrumento-articulacion')].find((b) => b.querySelector('span')?.textContent.trim().startsWith(cual))
      if (!bloque) return 'sin ' + cual
      const texto = g > 0 ? `+${g}°` : `−${-g}°`
      const b = [...bloque.querySelectorAll('button')].find((x) => x.textContent.trim() === texto)
      if (!b) return 'sin botón ' + texto
      b.click()
      return 'ok'
    }, [cual, paso])
    if (r !== 'ok') throw new Error(`${cual} ${paso}: ${r}`)
    resto -= paso
    await pagina.waitForTimeout(160)
  }
}

/**
 * La plantilla en `p` (un punto de la pantalla sobre el hueso, en la vista que se tenga), la placa a la mesa y doblada hasta
 * que calce, y «Llevar al hueso» con la placa en la mano. Devuelve lo dicho; la cámara queda en la mesa: quien llama vuelve
 * a su vista y pica sobre la plantilla con `picarSobreLaPlantilla`.
 */
export async function moldearLaPlaca(pagina, p, { nombre = 'Placa de tercio de caña 3,5 mm', agujeros = 6, pasoMm = 12, vista } = {}) {
  const dicho = {}
  // 1. La plantilla, apretada dos veces en el mismo sitio: la segunda pasada parte de la forma de la primera (D-450).
  dicho.plantilla = await coger(pagina, 'Modelado', 'Plantilla maleable de aluminio')
  for (let k = 0; k < 2; k++) {
    await clic(pagina, p)
    await pagina.waitForTimeout(1500)
    await lejos(pagina)
  }
  dicho.moldeada = (await estados(pagina)).find((e) => /^Moldeada sobre el hueso/.test(e)) ?? null
  const pl = await sonda(pagina, 'plantilla')
  dicho.contornoDeLaPlantilla = pl?.contorno ?? null
  console.log('  ', dicho.moldeada)
  if (!pl) throw new Error('la plantilla no se moldeó')
  // 2. La placa, del largo pedido, a la mesa de modelado.
  dicho.placa = await elegirPlaca(pagina, nombre, agujeros)
  await pagina.waitForTimeout(900)
  dicho.mesa = await pulsarRe(pagina, '^Llevar a la mesa de modelado$')
  await pagina.waitForTimeout(1200)
  console.log('  ', dicho.placa, '·', dicho.mesa, '·', (await avisosRecientes(pagina, 1))[0])
  // 3. La grifa dobla y tuerce. Cada línea del calce es un puente de la plantilla; se dobla en el puente de la placa más
  // cercano (los de la plantilla van cada 13 mm, los del tercio de caña cada 12), que es donde la consola lo cuenta.
  dicho.grifa = await coger(pagina, 'Modelado', 'Grifa de torsión')
  dicho.dobleces = []
  for (let vuelta = 0; vuelta < 6; vuelta++) {
    const c = await calce(pagina)
    if (c.calza) break
    if (!c.lineas || !c.lineas.length) throw new Error('la consola no dice qué le falta a la placa: ' + JSON.stringify(c))
    for (const linea of c.lineas) {
      const d = leerLinea(linea)
      if (d.sMm === null) { console.log('   no entiendo:', linea); continue }
      const sitio = Math.round(d.sMm / pasoMm) * pasoMm
      await sonda(pagina, 'mirarLaMesa', 240)
      await lejos(pagina)
      await pagina.waitForTimeout(500)
      const q = await sonda(pagina, 'sitioDeLaMesa', sitio)
      if (!q) throw new Error('no se ve el sitio ' + sitio + ' de la placa de la mesa')
      await clic(pagina, q)
      await pagina.waitForTimeout(500)
      await lejos(pagina)
      const donde = (await estados(pagina)).find((e) => /^Sitio:/.test(e)) ?? ''
      if (d.flexion) await pulsarGrados(pagina, 'Doblar', d.flexion)
      if (d.torsion) await pulsarGrados(pagina, 'Torcer', d.torsion)
      await pagina.waitForTimeout(400)
      dicho.dobleces.push({ linea, sitio, donde })
      console.log('   ', linea, '→', sitio, 'mm ·', donde)
    }
  }
  const final = await calce(pagina)
  dicho.calza = final.calza
  if (!final.calza) throw new Error('la placa no calza con la plantilla: ' + JSON.stringify(final.lineas))
  if (vista) await vista()
  // 4. Con la placa en la mano otra vez («Llevar al hueso»): la pica quien llama, sobre la plantilla.
  dicho.llevar = await pulsarRe(pagina, '^Llevar al hueso$')
  await pagina.waitForTimeout(900)
  return dicho
}

/** Pica la placa en `p`, sobre la plantilla: va donde estuvo ella, con la forma que le dio la mesa. */
export async function picarSobreLaPlantilla(pagina, p) {
  await clic(pagina, p)
  await pagina.waitForTimeout(2000)
  await lejos(pagina)
  return (await avisosRecientes(pagina, 2)).find((a) => /apoyada/.test(a)) ?? (await avisosRecientes(pagina, 1))[0]
}

/**
 * Lleva el largo de la placa al eje de los fragmentos con «Angulación», de grado en grado, mientras el desvío baje y la placa
 * siga asentada. Con el teclado de «Angular» (e11.mjs) no se movía: el ajuste quedaba en 0°.
 */
export async function alinearLaPlaca(pagina, alCuadro = async () => {}, { holguraMax = 1 } = {}) {
  let a = await sonda(pagina, 'asientoDeLaPlaca')
  for (const boton of ['Más: Angulación', 'Menos: Angulación']) {
    for (let k = 0; k < 15; k++) {
      const ok = await pagina.evaluate((b) => { const x = document.querySelector(`button[aria-label="${b}"]`); if (!x || x.disabled) return false; x.click(); return true }, boton)
      if (!ok) break
      await pagina.waitForTimeout(350)
      const n = await sonda(pagina, 'asientoDeLaPlaca')
      if (n.desvioDelEjeGrados < a.desvioDelEjeGrados - 0.05 && n.holguraMediaMm <= Math.max(holguraMax, a.holguraMediaMm)) { a = n; await alCuadro(); continue }
      const vuelta = boton.startsWith('Más') ? 'Menos: Angulación' : 'Más: Angulación'
      await pagina.evaluate((b) => document.querySelector(`button[aria-label="${b}"]`)?.click(), vuelta)
      await pagina.waitForTimeout(350)
      break
    }
  }
  return sonda(pagina, 'asientoDeLaPlaca')
}
