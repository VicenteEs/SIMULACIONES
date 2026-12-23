'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Search } from 'lucide-react'
import { indiceDelBuscador } from '@/app/(frontend)/acciones/buscador'
import { NOMBRE_DE_MODULO, rutaPublica } from '@/app/(frontend)/admin-panel/modulos'
import { RESULTADOS_A_LA_VISTA, buscarEnElIndice, prepararIndice, type EntradaPreparada } from '@/lib/buscadorGeneral'
import { puntoPegado } from '@/lib/tipografia'
import { Modal } from '@/components/ui/Modal'
import { IconoDeModulo } from '@/components/ui/IconoDeModulo'
import { IDENTIDAD_DE_MODULO } from '@/components/ui/modulos'

/** Pasado este rato el índice se vuelve a pedir al abrir: lo publicado entretanto tiene que salir. */
const VIGENCIA_DEL_INDICE = 10 * 60 * 1000

type Estado =
  | { fase: 'cargando' }
  | { fase: 'fallo'; motivo: 'sin-sesion' | 'fallo' }
  | { fase: 'listo'; indice: EntradaPreparada[]; completo: boolean; leidoEn: number }

/**
 * El buscador de toda la plataforma, en la barra (D-503).
 *
 * Un botón que abre una caja, y no un campo suelto en la barra: en el teléfono no cabe, y en el escritorio la fila de
 * módulos ya va justa. Se abre también con Ctrl+K (⌘K en un Mac), que es lo que prueba quien viene de otras aplicaciones.
 *
 * El índice se pide al abrirlo por primera vez y no con cada página: son unas decenas de KB que la mayoría de las visitas
 * no usan.
 */
export function BuscadorGeneral() {
  const [abierto, setAbierto] = useState(false)
  const [estado, setEstado] = useState<Estado>({ fase: 'cargando' })
  const pidiendo = useRef(false)

  const pedir = useCallback(async () => {
    if (pidiendo.current) return
    pidiendo.current = true
    try {
      const r = await indiceDelBuscador()
      if (r.ok) setEstado({ fase: 'listo', indice: prepararIndice(r.indice), completo: r.completo, leidoEn: Date.now() })
      // Si ya había un índice, uno de hace un rato sirve más que un error.
      else setEstado((antes) => (antes.fase === 'listo' && r.motivo === 'fallo' ? antes : { fase: 'fallo', motivo: r.motivo }))
    } catch {
      // Sin conexión, la llamada misma falla y no llega ninguna respuesta que leer.
      setEstado((antes) => (antes.fase === 'listo' ? antes : { fase: 'fallo', motivo: 'fallo' }))
    } finally {
      pidiendo.current = false
    }
  }, [])

  const abrir = useCallback(() => {
    setAbierto(true)
    if (estado.fase === 'listo' && Date.now() - estado.leidoEn < VIGENCIA_DEL_INDICE) return
    // Con un índice viejo se sigue buscando mientras llega el nuevo; sin ninguno, se dice que se está cargando.
    if (estado.fase !== 'listo') setEstado({ fase: 'cargando' })
    void pedir()
  }, [estado, pedir])

  useEffect(() => {
    const alTeclear = (evento: KeyboardEvent) => {
      if (!(evento.ctrlKey || evento.metaKey) || evento.shiftKey || evento.altKey) return
      if (evento.key.toLowerCase() !== 'k') return
      // Con otra caja abierta —la confirmación de un borrado, el propio buscador— el atajo no pone una encima.
      if (document.querySelector('[aria-modal="true"]:not([inert] *):not([inert])')) return
      evento.preventDefault()
      abrir()
    }
    document.addEventListener('keydown', alTeclear)
    return () => document.removeEventListener('keydown', alTeclear)
  }, [abrir])

  return (
    <>
      <button type="button" className="buscador-boton" onClick={abrir} aria-haspopup="dialog" aria-label="Buscar en la plataforma">
        <Search size={17} aria-hidden="true" />
        <span className="buscador-boton-texto">Buscar</span>
        <kbd className="buscador-boton-atajo" aria-hidden="true">
          Ctrl K
        </kbd>
      </button>
      {/* Al final de `<body>` por lo mismo que la campana: dentro de la barra no podría pasar por encima de la página. Solo
          se abre con un gesto, así que aquí siempre hay `document`. */}
      {abierto
        ? createPortal(
            <CajaDelBuscador
              estado={estado}
              reintentar={() => {
                setEstado({ fase: 'cargando' })
                void pedir()
              }}
              cerrar={() => setAbierto(false)}
            />,
            document.body,
          )
        : null}
    </>
  )
}

function CajaDelBuscador({ estado, reintentar, cerrar }: { estado: Estado; reintentar: () => void; cerrar: () => void }) {
  const [texto, setTexto] = useState('')
  const buscado = useDeferredValue(texto)
  const rutaActual = usePathname()
  const campo = useRef<HTMLInputElement>(null)
  const lista = useRef<HTMLUListElement>(null)

  const indice = estado.fase === 'listo' ? estado.indice : null
  const resultados = useMemo(() => (indice ? buscarEnElIndice(indice, buscado) : []), [indice, buscado])
  const aLaVista = resultados.slice(0, RESULTADOS_A_LA_VISTA)
  const hayTexto = buscado.trim().length > 0

  /** Flechas entre el campo y los resultados. Son enlaces de verdad, así que Intro los abre sin que haya que hacer nada. */
  const alTeclear = (evento: React.KeyboardEvent) => {
    if (evento.key !== 'ArrowDown' && evento.key !== 'ArrowUp') return
    const enlaces = Array.from(lista.current?.querySelectorAll<HTMLElement>('a') ?? [])
    if (enlaces.length === 0) return
    evento.preventDefault()
    const donde = enlaces.indexOf(document.activeElement as HTMLElement)
    const siguiente = evento.key === 'ArrowDown' ? donde + 1 : donde - 1
    if (siguiente < 0) campo.current?.focus()
    else enlaces[Math.min(siguiente, enlaces.length - 1)].focus()
  }

  const alAbrirUno = (evento: React.MouseEvent, entrada: EntradaPreparada) => {
    // Con Ctrl o ⌘ se abre en otra pestaña, y la búsqueda se queda para abrir la siguiente.
    if (evento.ctrlKey || evento.metaKey || evento.shiftKey) return
    cerrar()
    // Desde el propio examen físico el enlace solo cambia el ancla, y Next la cambia con `pushState`, que no lanza el
    // `hashchange` que escucha la página: la maniobra no se abría. Escribiéndola a mano, sí.
    if (entrada.modulo === 'maniobras' && rutaActual === '/examen-fisico') {
      evento.preventDefault()
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- no sale de la página: es solo el ancla
      window.location.assign(`#maniobra-${entrada.id}`)
    }
  }

  return (
    <Modal titulo="Buscar en la plataforma" onCerrar={cerrar} ancho="ancho">
      <div className="buscador" onKeyDown={alTeclear}>
        <form
          role="search"
          className="buscador-campo"
          onSubmit={(evento) => {
            evento.preventDefault()
            lista.current?.querySelector<HTMLElement>('a')?.click()
          }}
        >
          <Search size={18} aria-hidden="true" />
          <input
            ref={campo}
            type="search"
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            placeholder="Una patología, una técnica, una maniobra o un código AO"
            aria-label="Qué busca"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            data-foco-inicial
          />
        </form>

        <p className="buscador-cuenta" aria-live="polite">
          {estado.fase === 'cargando'
            ? 'Preparando el buscador…'
            : estado.fase === 'fallo'
              ? estado.motivo === 'sin-sesion'
                ? 'Su sesión terminó. Vuelva a entrar para buscar.'
                : 'No se pudo preparar el buscador. Revise la conexión y vuelva a intentarlo.'
              : !hayTexto
                ? 'Busca en los títulos, los códigos y los segmentos de todos sus módulos.'
                : resultados.length === 0
                  ? `Nada con «${buscado.trim()}». Pruebe con menos palabras o con el código AO.`
                  : resultados.length > aLaVista.length
                    ? `${resultados.length} resultados. Se ven los primeros ${aLaVista.length}: escriba algo más para acotar.`
                    : resultados.length === 1
                      ? '1 resultado'
                      : `${resultados.length} resultados`}
        </p>
        {estado.fase === 'fallo' && estado.motivo === 'fallo' ? (
          <button type="button" className="boton boton-secundario boton-sm" onClick={reintentar}>
            Volver a intentarlo
          </button>
        ) : null}
        {estado.fase === 'listo' && !estado.completo ? (
          <p className="buscador-cuenta">Hay más fichas de las que caben en el buscador: si no encuentra una, búsquela en su módulo.</p>
        ) : null}

        <ul className="buscador-resultados" ref={lista}>
          {aLaVista.map((r) => (
            <li key={`${r.modulo}:${r.id}`}>
              <Link href={rutaPublica(r.modulo, r.id)} prefetch={false} onClick={(evento) => alAbrirUno(evento, r)}>
                <span className={`icono-modulo icono-modulo-sm ${IDENTIDAD_DE_MODULO[r.modulo]?.clase ?? ''}`}>
                  <IconoDeModulo coleccion={r.modulo} tamano={16} />
                </span>
                <span className="buscador-resultado-texto">
                  <span className="buscador-resultado-titulo">{puntoPegado(r.titulo)}</span>
                  <span className="buscador-resultado-detalle">
                    {[NOMBRE_DE_MODULO[r.modulo], r.detalle].filter(Boolean).join(' · ')}
                  </span>
                </span>
                {r.codigo ? <span className="codigo">{r.codigo}</span> : null}
                {r.borrador ? <span className="borrador">Borrador</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  )
}
