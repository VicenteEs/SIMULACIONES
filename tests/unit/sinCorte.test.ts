import { afterEach, describe, expect, it, vi } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { UnrecognizedActionError } from 'next/dist/client/components/unrecognized-action-error'
import { redirect } from 'next/navigation'
import {
  MENSAJE_DE_CORTE,
  MENSAJE_DE_FALLO_DEL_SERVIDOR,
  MENSAJE_DE_PAGINA_VIEJA,
  mensajeSinRespuesta,
  sinCorte,
} from '@/lib/sinCorte'

/**
 * Una acción de servidor que no contesta no puede llevarse la página.
 *
 * Con la red cortada, la llamada lanza dentro de `startTransition` y React
 * cambia la página entera por «Algo se rompió», con lo escrito dentro (D-505).
 * La segunda mitad de este archivo mira que ninguna pantalla vuelva a llamar a
 * una acción sin recoger ese caso: olvidarlo compila, y solo se nota el día que
 * a alguien se le cae el wifi.
 */

afterEach(() => vi.restoreAllMocks())

describe('sinCorte', () => {
  it('deja pasar lo que la acción contestó, haya salido bien o mal', async () => {
    expect(await sinCorte(Promise.resolve({ exito: true, datos: 3 }))).toEqual({ exito: true, datos: 3 })
    expect(await sinCorte(Promise.resolve({ exito: false, mensaje: 'No.' }))).toEqual({ exito: false, mensaje: 'No.' })
  })

  it('un corte de red vuelve como un fallo que se puede enseñar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const respuesta = await sinCorte(Promise.reject(new TypeError('Failed to fetch')))
    expect(respuesta).toEqual({ exito: false, mensaje: MENSAJE_DE_CORTE })
  })

  it('distingue el corte, la página de antes de una actualización y el fallo del servidor', () => {
    expect(mensajeSinRespuesta(new Error('lo que sea'), false)).toBe(MENSAJE_DE_CORTE)
    expect(mensajeSinRespuesta(new UnrecognizedActionError('no está'), true)).toBe(MENSAJE_DE_PAGINA_VIEJA)
    // En producción Next tapa el motivo con un texto en inglés: no se enseña.
    expect(mensajeSinRespuesta(new Error('An error occurred in the Server Components render.'), true)).toBe(
      MENSAJE_DE_FALLO_DEL_SERVIDOR,
    )
  })

  it('una redirección de Next no es un fallo', async () => {
    const enviar = async () => redirect('/entrar')
    await expect(sinCorte(enviar())).rejects.toMatchObject({ digest: expect.stringContaining('NEXT_REDIRECT') })
  })
})

// ---------------------------------------------------------------- las pantallas

const SRC = join(process.cwd(), 'src')

const archivos = (carpeta: string): string[] =>
  readdirSync(carpeta, { withFileTypes: true }).flatMap((e) => {
    const camino = join(carpeta, e.name)
    return e.isDirectory() ? archivos(camino) : /\.tsx?$/.test(e.name) ? [camino] : []
  })

/**
 * Las que no propagan nada por su cuenta: su propio `try` está en el servidor y
 * lo que se pierde no lo echa de menos nadie (la visita, el latido, en qué
 * sección se iba). Se llaman sueltas, fuera de una transición, así que un corte
 * se queda en la consola.
 */
const SUELTAS = new Set(['registrarVisita', 'anotarSeccion', 'registrarLatidoDeActividad', 'marcarAvisosLeidos'])

/** ¿Está esta posición dentro de un `try { … }`? Se sube por las llaves abiertas. */
function dentroDeTry(codigo: string, posicion: number): boolean {
  let cerradas = 0
  for (let i = posicion; i >= 0; i--) {
    if (codigo[i] === '}') cerradas++
    else if (codigo[i] === '{') {
      if (cerradas > 0) cerradas--
      else if (/\btry\s*$/.test(codigo.slice(Math.max(0, i - 8), i))) return true
    }
  }
  return false
}

/** ¿Lleva la llamada que abre en `parentesis` su propio `.catch(…)`? */
function conCatch(codigo: string, parentesis: number): boolean {
  let abiertos = 0
  for (let i = parentesis; i < codigo.length; i++) {
    if (codigo[i] === '(') abiertos++
    else if (codigo[i] === ')' && --abiertos === 0) return /^\s*\.catch\(/.test(codigo.slice(i + 1))
  }
  return false
}

/** Las llamadas esperadas (`await accion(…)`) de un componente de cliente que nadie recoge si no contestan. */
function sinRecoger(fuente: string): string[] {
  if (!/^['"]use client['"]/m.test(fuente)) return []
  const codigo = fuente.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')
  const acciones = [...codigo.matchAll(/import\s*\{([^}]*)\}\s*from\s*'[^']*\/acciones\/[^']*'/g)]
    .flatMap((m) => m[1].split(','))
    .filter((n) => !/^\s*type\s/.test(n))
    .map((n) => n.trim().split(/\s+as\s+/).pop()!)
    .filter((n) => /^[a-z]\w*$/.test(n) && !SUELTAS.has(n))
  // `tarea` es el nombre que las tablas del panel dan a la acción que les pasan
  // para ejecutarla con su aviso: `ejecutar(() => eliminarComentario(id), …)`.
  return [...new Set([...acciones, 'tarea'])].flatMap((nombre) =>
    [...codigo.matchAll(new RegExp(`\\bawait ${nombre}\\(`, 'g'))]
      .filter((m) => !dentroDeTry(codigo, m.index) && !conCatch(codigo, m.index + m[0].length - 1))
      .map(() => nombre),
  )
}

describe('ninguna pantalla llama a una acción sin recoger el corte', () => {
  it('reconoce la que falta y la que está bien', () => {
    const con = (cuerpo: string) =>
      `'use client'\nimport { guardar } from '@/app/(frontend)/acciones/admin'\nconst f = async () => { ${cuerpo} }`
    expect(sinRecoger(con('const r = await guardar(1)'))).toEqual(['guardar'])
    expect(sinRecoger(con('const r = await sinCorte(guardar(1))'))).toEqual([])
    expect(sinRecoger(con('try { await guardar(1) } catch { avisar() }'))).toEqual([])
    expect(sinRecoger(con('await guardar(f(1)).catch(() => null)'))).toEqual([])
    expect(sinRecoger(con('try { otra() } catch {} await guardar(1)'))).toEqual(['guardar'])
    expect(sinRecoger(con('const r = await tarea()'))).toEqual(['tarea'])
  })

  it('en todo `src`', () => {
    const faltan = archivos(SRC).flatMap((camino) =>
      sinRecoger(readFileSync(camino, 'utf8')).map((n) => `${camino.slice(SRC.length + 1).replace(/\\/g, '/')}: ${n}`),
    )
    expect(faltan, 'envuelva la llamada en `sinCorte(…)` y enseñe `mensaje`').toEqual([])
  })
})
