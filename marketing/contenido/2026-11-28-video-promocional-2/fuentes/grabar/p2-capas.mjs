// Las capas del video nuevo: la misma vuelta de cámara grabada cuatro veces —con piel, sin piel, sin fascia, solo hueso—
// para que el montaje pase de una a otra con un barrido que coincide cuadro a cuadro. Una tanda sobre la pierna recién
// fracturada (c-antes-N) y, tras la cirugía entera sin grabar, otra sobre la pierna operada (c-despues-N).
// ENSAYO=1 saca solo el primer y el último cuadro de cada pasada a vistas/; HASTA=antes corta antes de operar.
import { preparar, nuevaToma, DISTAL, GIRO, CAPAS } from '../../../2026-11-28-videos-cirugia/fuentes/grabar/cirugia.mjs'
import { FASES } from '../../../2026-11-28-videos-cirugia/fuentes/grabar/completa.mjs'
import { capa, sonda } from '../../../2026-11-28-videos-cirugia/fuentes/grabar/utiles.mjs'
import { suave, vista } from '../../../2026-11-28-videos-cirugia/fuentes/grabar/utiles2.mjs'
import { ponerMirar } from '../../../2026-11-28-videos-cirugia/fuentes/grabar/e4.mjs'
import { pulsarTexto } from '../../../2026-11-28-videos-cirugia/fuentes/grabar/e3.mjs'

const ENSAYO = process.env.ENSAYO === '1'
const N = Number(process.env.N ?? 210)
const PASADAS = [['0', ['Piel', 'Fascia', 'Músculo']], ['1', ['Fascia', 'Músculo']], ['2', ['Músculo']], ['3', []]]

// La pierna fracturada: de lejos y de lado hacia la cara medial y el foco, donde se ve la fractura desplazada (el final
// de f1-fractura: 330° y 260 mm).
const ANTES = (s) => [DISTAL, 0.95, 600 - 330 * suave(s), 250 + 80 * suave(s)]
// La pierna operada: de frente a la placa hacia el lado del paño (el otro lado asoma la sala de costado, como en f9-final).
const DESPUES = (s) => [DISTAL, 0.95, 440 - 130 * suave(s), GIRO + 15 - 60 * suave(s)]

// La sesión de la cuenta de prueba es una sola: entrar con ella en otro navegador cierra esta, la consola deja de
// guardar (en la primera pasada los tornillos no se pusieron y la reducción no quedó) y abajo sale el aviso. Se comprueba
// antes de cada pasada.
const sinSesion = (pagina) => pagina.evaluate(() => /Se inició sesión con su cuenta en otro equipo/.test(document.body.innerText))

async function pasadas(c, prefijo, camino) {
  const { pagina, cdp } = c
  if (await sinSesion(pagina)) throw new Error('la sesión se cerró: ¿se entró con la misma cuenta en otro navegador?')
  const t = nuevaToma(pagina, { send: (...a) => c.cdp.send(...a) }, c.S, !ENSAYO)
  for (const [k, encendidas] of PASADAS) {
    for (const cp of CAPAS) await capa(pagina, cp, encendidas.includes(cp))
    await capa(pagina, 'Piel translúcida', false)
    await sonda(pagina, 'mirarAlrededor', ...camino(0))
    await pagina.waitForTimeout(2000)
    if (ENSAYO) {
      await vista(pagina, c.cdp, c.S, `${prefijo}-${k}-a`)
      await sonda(pagina, 'mirarAlrededor', ...camino(1)); await pagina.waitForTimeout(800)
      await vista(pagina, c.cdp, c.S, `${prefijo}-${k}-b`)
      continue
    }
    if (await sinSesion(pagina)) throw new Error('la sesión se cerró en medio de las pasadas')
    t.empezar(`${prefijo}-${k}`)
    for (let i = 0; i <= N; i++) { await sonda(pagina, 'mirarAlrededor', ...camino(i / N)); await t.cuadro() }
    console.log('  pasada', prefijo, k, t.terminar(), 'cuadros')
  }
  for (const cp of CAPAS) await capa(pagina, cp, true)
}

export default async function grabarCapas(ctx) {
  const { pagina, S } = ctx
  const c = { pagina, contexto: ctx.contexto, S }
  c.cdp = await preparar(ctx)
  c.t = nuevaToma(pagina, { send: (...a) => c.cdp.send(...a) }, S, false)
  await ponerMirar(pagina, false)
  await pulsarTexto(pagina, 'De pie')
  await pagina.waitForTimeout(1200)
  console.log('== capas antes')
  await pasadas(c, 'c-antes', ANTES)
  if (process.env.HASTA === 'antes') return
  for (const f of ['incision', 'separadores', 'fascia', 'reduccion', 'periostio', 'placa', 'tornillos']) {
    const t0 = Date.now()
    console.log('== fase', f)
    await FASES[f](c)
    console.log('   ', ((Date.now() - t0) / 1000).toFixed(0), 's')
  }
  // Los Farabeuf fuera, como antes de la vuelta final del V1.
  for (let k = 0; k < 2; k++) console.log('  farabeuf', await pagina.evaluate(async () => {
    const fila = [...document.querySelectorAll('button.barra-instrumental-en-uso-fila')].find((b) => /Separador de Farabeuf/.test(b.textContent))
    if (!fila) return 'no hay'
    if (fila.getAttribute('aria-expanded') !== 'true') { fila.click(); await new Promise((r) => setTimeout(r, 400)) }
    const b = [...document.querySelectorAll('button, [role=menuitem]')].find((x) => /^Retirar/.test(x.textContent.replace(/\s+/g, ' ').trim()))
    if (!b) return 'sin botón'
    b.click(); return 'ok'
  }))
  await pagina.waitForTimeout(1500)
  const puestos = await sonda(pagina, 'tornillos')
  console.log('  reducida', JSON.stringify(c.reducida && Object.fromEntries(Object.entries(c.reducida).map(([k, v]) => [k, v.v]))), 'tornillos', puestos.length)
  if (puestos.length !== 6) throw new Error('faltan tornillos: ' + puestos.length)
  await pulsarTexto(pagina, 'De pie')
  await pagina.waitForTimeout(1000)
  console.log('== capas después')
  await pasadas(c, 'c-despues', DESPUES)
  console.log('  tornillos', JSON.stringify((await sonda(pagina, 'tornillos')).map((x) => [x.id + 1, x.largoMm, x.bicortical])))
}
