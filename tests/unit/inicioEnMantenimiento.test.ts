import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

/**
 * El inicio en mantenimiento y la portada en su otra dirección (D-490).
 *
 * Se prueban las dos posiciones del interruptor, la de hoy y la de después: la
 * de después es la que nadie mira hasta el día en que se apaga, y ese día lo
 * que tiene que volver es la portada entera, con sus enlaces.
 */

const estado = vi.hoisted(() => ({ encendido: true, usuario: null as null | { id: number } }))

vi.mock('@/lib/inicioEnMantenimiento', () => ({
  get INICIO_EN_MANTENIMIENTO() {
    return estado.encendido
  },
  get RUTA_DE_LA_PORTADA() {
    return estado.encendido ? '/portada' : '/'
  },
}))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('@/lib/sesion', () => ({
  obtenerSesion: async () => ({ usuario: estado.usuario, usuarioEfectivo: estado.usuario, activo: false, rolReal: null }),
}))
vi.mock('@/lib/modulosEnMantencion', () => ({ modulosEnMantencion: async () => [] }))
vi.mock('@/lib/buscadoresServidor', () => ({ elServidorEstaAbierto: async () => true }))
vi.mock('@/components/portada/datos', () => ({
  leerLaPaginaPublica: async () => ({ texto: () => '' }),
  leerElEquipoPublico: async () => [],
}))
vi.mock('next/navigation', () => ({
  redirect: (a: string) => {
    throw new Error(`redirige a ${a}`)
  },
}))

const { default: Inicio, generateMetadata } = await import('@/app/(frontend)/page')
const { default: Portada, metadata: metadatosDePortada } = await import('@/app/(frontend)/portada/page')
const { EnMantenimiento } = await import('@/components/EnMantenimiento')
const { PortadaPublica } = await import('@/components/portada/PortadaPublica')
const { Ancla } = await import('@/components/portada/Ancla')

const pintado = async (pagina: () => Promise<unknown>) => ((await pagina()) as ReactElement).type

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '')
})
afterEach(() => {
  estado.encendido = true
  estado.usuario = null
  vi.unstubAllEnvs()
})

describe('qué ve en el inicio quien no ha entrado', () => {
  it('encendido, la pantalla de mantenimiento; la portada queda en /portada', async () => {
    expect(await pintado(Inicio)).toBe(EnMantenimiento)
    expect(await pintado(Portada)).toBe(PortadaPublica)
  })

  it('apagado, la portada vuelve al inicio y /portada manda allí', async () => {
    estado.encendido = false
    expect(await pintado(Inicio)).toBe(PortadaPublica)
    await expect(Portada()).rejects.toThrow('redirige a /')
  })

  it('quien tiene cuenta nunca ve la pantalla de mantenimiento', async () => {
    estado.usuario = { id: 1 }
    const vista = await pintado(Inicio)
    expect(vista).not.toBe(EnMantenimiento)
    expect(vista).not.toBe(PortadaPublica)
  })
})

describe('la pantalla de mantenimiento', () => {
  const html = renderToStaticMarkup(createElement(EnMantenimiento))

  it('deja entrar', () => {
    expect(html).toMatch(/href="[^"]*\/entrar"/)
  })

  it('no ofrece lo que se apartó: ni la portada ni los planes', () => {
    expect(html).not.toMatch(/href="[^"]*\/(portada|planes)/)
  })

  it('es hija directa de `body` con la clase de la que cuelgan el alto y el pie marino', () => {
    // `body:has(> .portada-publica)` en `estilos.css`: envolverla en otro elemento le quita los dos.
    const raiz = EnMantenimiento() as ReactElement<{ className: string }>
    expect(raiz.type).toBe('main')
    expect(raiz.props.className).toBe('portada-publica')
  })
})

describe('los buscadores', () => {
  it('el inicio no se sale de los resultados por estar en mantenimiento', async () => {
    expect((await generateMetadata()).robots).toEqual({ index: true, follow: true })
  })

  it('la portada en su otra dirección no se abre: hereda el noindex de la plantilla', () => {
    expect(metadatosDePortada.robots).toBeUndefined()
    expect(metadatosDePortada.alternates).toBeUndefined()
  })
})

describe('los enlaces a las secciones de la portada', () => {
  const desdePlanes = () => renderToStaticMarkup(createElement(Ancla, { id: 'cotizar', enLaPortada: false }))

  it('siguen a la portada a donde esté', () => {
    expect(desdePlanes()).toMatch(/href="[^"]*\/portada#cotizar"/)
    estado.encendido = false
    expect(desdePlanes()).toMatch(/href="[^"]*\/#cotizar"/)
  })

  it('ningún componente de la portada enlaza al inicio con la dirección escrita a mano', () => {
    // Funcionaría y no fallaría nada: el visitante que pulsa el logotipo saldría de la portada a la pantalla de
    // mantenimiento, y «Cotizar» lo dejaría en una página sin formulario.
    const carpeta = join(process.cwd(), 'src', 'components', 'portada')
    for (const archivo of readdirSync(carpeta).filter((a) => a.endsWith('.tsx'))) {
      const sinComentarios = readFileSync(join(carpeta, archivo), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
      expect(sinComentarios, archivo).not.toMatch(/href="\/"|ruta\([`'"]\/#/)
    }
  })
})
