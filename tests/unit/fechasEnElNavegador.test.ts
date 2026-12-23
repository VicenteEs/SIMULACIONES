import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Toda fecha que se escribe en el navegador lleva la zona de Chile.
 *
 * El servidor corre con `TZ=America/Santiago` (`docker-compose.prod.yml`), y lo
 * que se pinta allí sale a la hora de Chile sin decir nada. Un componente
 * `'use client'` no: se pinta otra vez en el navegador, con la zona del equipo
 * de quien mira. El 2026-12-22 dos se habían quedado sin ella —la columna
 * «Editada» de cada listado y las firmas del editor—, y desde un equipo con la
 * hora de Europa una ficha editada a las 22:30 de Chile salía con el día
 * siguiente y la firma cuatro horas más tarde. En el editor, además, el texto
 * del servidor y el del navegador no coincidían, y React volvía a dibujar la
 * caja de revisión entera.
 *
 * **Por qué se lee el código.** La falla no se ve en ninguna prueba que corra
 * en la zona de Chile, y las de este proyecto corren así. Lo que se busca es
 * concreto: cada `toLocaleDateString`, `toLocaleTimeString`,
 * `Intl.DateTimeFormat` y `toLocaleString` con campos de fecha de un archivo
 * `'use client'` tiene que nombrar `timeZone` en la misma llamada. El
 * `toLocaleString('es-CL')` de un número no tiene campos de fecha y se deja.
 *
 * **Lo que no cubre.** Una función de `src/lib` que formatee una fecha y que un
 * componente del navegador importe. Las de allí que se usan en el navegador ya
 * la llevan (`impresion.ts`, `visitas.ts`); la que no, `guardadoAutomatico.ts`,
 * dice a qué hora se guardó en el reloj de quien escribe, que es lo que quiere.
 */

const RAIZ = resolve(__dirname, '../../src')

function archivos(carpeta: string): string[] {
  return readdirSync(carpeta, { withFileTypes: true }).flatMap((e) => {
    const ruta = join(carpeta, e.name)
    if (e.isDirectory()) return archivos(ruta)
    return /\.tsx?$/.test(e.name) ? [ruta] : []
  })
}

const esDelNavegador = (texto: string) => /^\s*(['"])use client\1/.test(texto)

// El texto de la llamada que empieza en `desde`, con sus paréntesis equilibrados.
function llamada(texto: string, desde: number): string {
  const abre = texto.indexOf('(', desde)
  let hondo = 0
  for (let i = abre; i < texto.length; i++) {
    if (texto[i] === '(') hondo++
    else if (texto[i] === ')' && --hondo === 0) return texto.slice(desde, i + 1)
  }
  return texto.slice(desde)
}

const CAMPOS_DE_FECHA = /\b(day|month|year|weekday|hour|minute|second|dateStyle|timeStyle)\b/

function fechasSinZona(texto: string): string[] {
  const halladas: string[] = []
  for (const m of texto.matchAll(/\b(toLocaleDateString|toLocaleTimeString|toLocaleString|Intl\.DateTimeFormat)\s*\(/g)) {
    const trozo = llamada(texto, m.index!)
    if (m[1] === 'toLocaleString' && !CAMPOS_DE_FECHA.test(trozo)) continue
    if (/\btimeZone\b/.test(trozo)) continue
    const linea = texto.slice(0, m.index).split('\n').length
    halladas.push(`${linea}: ${trozo.replace(/\s+/g, ' ').slice(0, 90)}`)
  }
  return halladas
}

describe('las fechas que se escriben en el navegador', () => {
  const delNavegador = archivos(RAIZ)
    .map((ruta) => ({ ruta, texto: readFileSync(ruta, 'utf8') }))
    .filter(({ texto }) => esDelNavegador(texto))

  it('encuentra los componentes del navegador', () => {
    // Si la búsqueda dejara de encontrarlos, la prueba de abajo pasaría sin mirar nada.
    expect(delNavegador.length).toBeGreaterThan(50)
  })

  it('llevan todas la zona de Chile', () => {
    const sinZona = delNavegador.flatMap(({ ruta, texto }) =>
      fechasSinZona(texto).map((h) => `${relative(RAIZ, ruta).replaceAll('\\', '/')}:${h}`),
    )
    expect(sinZona).toEqual([])
  })

  it('distingue una fecha de un número', () => {
    expect(fechasSinZona(`n.toLocaleString('es-CL', { maximumFractionDigits: 1 })`)).toEqual([])
    expect(fechasSinZona(`d.toLocaleString('es-CL', { day: '2-digit' })`)).toHaveLength(1)
    expect(fechasSinZona(`d.toLocaleDateString('es-CL')`)).toHaveLength(1)
    expect(fechasSinZona(`new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeZone: 'America/Santiago' })`)).toEqual([])
  })
})
