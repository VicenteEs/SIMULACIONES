// La pantalla de la lámina «Cada disparo, queda contado», tomada de esta cirugía y no de otro caso («quiero que las
// imágenes de las suturas sean las mías», 2026-11-30). Se corre al terminar la grabación, sobre la misma pestaña y sin
// recargar: recargar con «Seguir donde lo dejó» deja la piel sin la marca de la cara de dentro y las cabezas asoman.
//
// La de la fase `despues` no sirve para la lámina: `radiografia` pone la imagen al tamaño máximo para que la toma salga
// nítida, y entonces el monitor tapa el lienzo y el contador de disparos queda fuera, arriba del panel desplazado
// (captura-disparo-completa.png del ensayo de las 05:11). La del 2026-11-30 enseñaba la pierna a la izquierda y el
// monitor al lado, con el contador, las pestañas «Disparo · Vídeo», la última toma y «Disparar».
//
// `TAM` fija el tamaño de la imagen en el panel (el valor de la barra; sin él, se deja el que tenga) y `MM`/`G` la
// cámara. `ALTO` es el alto de la ventana (900 si no se dice): con 1000 caben en el panel, bajo la imagen, la última
// lateral, «Disparar» y «Centrar».
//
// `EJES=0` apaga la «Guía de ejes» del panel, encendida por omisión: con la fluoroscopia puesta dibuja en el lienzo el eje
// del hueso fijo (verde) y el del fragmento (ámbar), dos rayas largas que en la foto cruzaban la pierna y la sutura.
// `PLEGAR=1` pliega los atajos del lienzo con su propio botón: la barra de «Pedir instrumento… Fluoroscopia» llegaba
// hasta el panel y tapaba el contador y la pestaña «Disparo». Las dos cosas son de la interfaz y no tocan el caso.
import { mkdirSync } from 'node:fs'
import { sonda, capa } from './utiles.mjs'
import { cuadrada } from './utiles2.mjs'
import { DISTAL, GIRO, CAPAS } from './pcirugia.mjs'

export default async function capturaDisparo({ pagina, contexto, S }) {
  for (const cp of CAPAS) await capa(pagina, cp, true)
  await capa(pagina, 'Piel translúcida', false)
  await sonda(pagina, 'mirarAlrededor', DISTAL, 0.95, Number(process.env.MM ?? 330), Number(process.env.G ?? GIRO))
  await pagina.evaluate(() => document.documentElement.classList.remove('toma'))
  const cdp = await contexto.newCDPSession(pagina)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: Number(process.env.ALTO ?? 900), deviceScaleFactor: 2, mobile: false })
  await pagina.waitForTimeout(1200)
  const r = await pagina.evaluate(async ({ tam, ejes, plegar }) => {
    const espera = (ms) => new Promise((r) => setTimeout(r, ms))
    const salida = []
    if (!document.querySelector('[aria-label="Proyección"]')) {
      ;[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Fluoroscopia')?.click()
      await espera(600)
      const o = [...document.querySelectorAll('.consola-fluoro-opcion')].find((x) => x.textContent.trim().startsWith('AP'))
      if (!o) return 'sin opción AP'
      o.click(); salida.push('encendida en AP')
      await espera(1200)
    } else {
      ;[...document.querySelector('[aria-label="Proyección"]').querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('AP'))?.click()
      salida.push('cambiada a AP'); await espera(800)
    }
    const barra = document.querySelector('input[aria-label="Tamaño de la imagen de la fluoroscopia"]')
    if (barra && tam) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(barra, String(tam))
      barra.dispatchEvent(new Event('input', { bubbles: true }))
      barra.dispatchEvent(new Event('change', { bubbles: true }))
    }
    if (barra) salida.push(`tamaño ${barra.value} (${barra.min}–${barra.max})`)
    await espera(600)
    const z = document.querySelector('[aria-label="Acercamientos rápidos"]')
    ;[...(z?.querySelectorAll('button') ?? [])].find((x) => x.textContent.trim() === '2×')?.click()
    await espera(500)
    ;[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Centrar')?.click()
    if (ejes === '0') {
      const op = [...document.querySelectorAll('label.consola-escopia-opcion')].find((x) => x.querySelector('span')?.textContent.trim().startsWith('Guía de ejes'))
      const c = op?.querySelector('input')
      if (c?.checked) { c.click(); salida.push('sin guía de ejes') }
    }
    if (plegar === '1') {
      const b = document.querySelector('button[aria-label="Plegar los atajos del lienzo"]')
      if (b) { b.click(); salida.push('atajos plegados') }
    }
    await espera(400)
    return salida.join(' · ')
  }, { tam: process.env.TAM ?? null, ejes: process.env.EJES ?? '1', plegar: process.env.PLEGAR ?? '0' })
  console.log(' ', r)
  // El foco sube al centro del círculo como en las radiografías de la grabación (9 teclas de 0,12).
  await pagina.evaluate(() => document.querySelector('canvas.consola-escopia-imagen')?.focus())
  for (let k = 0; k < 9; k++) { await pagina.keyboard.press('ArrowUp'); await pagina.waitForTimeout(60) }
  await pagina.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Disparar'))?.click())
  await pagina.waitForTimeout(3500)
  // En la primera pasada (2026-12-01, al terminar la grabación) el buscador de «Pedir instrumento» quedó abierto encima
  // del panel y tapaba el contador y las pestañas; no se supo qué lo abrió (ni la flecha ni el disparo lo abren). Se
  // cierra como dice su propia ayuda: Esc con el foco en su caja.
  const abierto = await pagina.evaluate(() => {
    const caja = document.querySelector('input[placeholder^="Pida un instrumento"]')
    caja?.focus()
    return !!caja
  })
  if (abierto) { await pagina.keyboard.press('Escape'); await pagina.waitForTimeout(500); console.log('  buscador cerrado') }
  const dosis = await pagina.evaluate(() => {
    const p = document.querySelector('.consola-escopia-dosis')
    if (!p) return null
    p.scrollIntoView({ block: 'nearest' })
    const r = p.getBoundingClientRect()
    const panel = p.closest('section, aside, div[class*="escopia"]')?.getBoundingClientRect()
    const lienzo = document.querySelector('canvas:not(.consola-escopia-imagen)')?.getBoundingClientRect()
    const toma = document.querySelector('canvas.consola-escopia-imagen')?.getBoundingClientRect()
    const boton = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Disparar'))?.getBoundingClientRect()
    const caja = (b) => b && [b.x, b.y, b.width, b.height].map(Math.round)
    const buscador = !!document.querySelector('input[placeholder^="Pida un instrumento"]')
    return { texto: p.textContent.replace(/\s+/g, ' ').trim(), contador: caja(r), panel: caja(panel), lienzo: caja(lienzo), toma: caja(toma), disparar: caja(boton), buscador }
  })
  console.log(' ', JSON.stringify(dosis))
  await pagina.waitForTimeout(600)
  mkdirSync(`${S}/recursos`, { recursive: true })
  const nombre = process.env.NOMBRE ?? 'captura-disparo-panel'
  await pagina.screenshot({ path: `${S}/recursos/${nombre}.png` })
  console.log('  guardada', `${S}/recursos/${nombre}.png`)
  if (process.env.APAGAR === '1') {
    await pagina.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Apagar la fluoroscopia')?.click())
    await cuadrada(pagina, contexto)
  }
}
