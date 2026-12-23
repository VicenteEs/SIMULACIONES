'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { FICHAS_POR_TANDA } from '@/lib/listadosDeModulo'

/**
 * La rejilla de tarjetas de un listado, pintada por tandas (D-498).
 *
 * Recibe la lista entera y pinta el principio; el botón de abajo añade otra tanda. Quien la usa le da una `key` con sus
 * filtros, y así cambiar de filtro vuelve a empezar por la primera tanda sin un efecto que lo vigile.
 */
export function RejillaPorTandas<T extends { id: string | number }>({
  fichas,
  pintar,
  mostradasAlEntrar = FICHAS_POR_TANDA,
  alMostrar,
}: {
  fichas: readonly T[]
  pintar: (ficha: T) => ReactNode
  /** Cuántas había a la vista al salir del listado: volver de la ficha 120 a una rejilla de 48 pierde el sitio. */
  mostradasAlEntrar?: number
  alMostrar?: (cuantas: number) => void
}) {
  const [mostradas, setMostradas] = useState(mostradasAlEntrar)
  const rejilla = useRef<HTMLUListElement>(null)
  // El índice de la primera tarjeta recién añadida, para llevarle el foco.
  const primeraNueva = useRef<number | null>(null)

  // El foco pasa a la primera tarjeta nueva. Con el teclado, quedarse en el botón obligaba a retroceder por las 48 que
  // acaban de aparecer encima.
  useEffect(() => {
    if (primeraNueva.current === null) return
    const tarjeta = rejilla.current?.children[primeraNueva.current]
    primeraNueva.current = null
    tarjeta?.querySelector('a')?.focus({ preventScroll: true })
  }, [mostradas])

  function mostrarMas() {
    const cuantas = Math.min(mostradas + FICHAS_POR_TANDA, fichas.length)
    primeraNueva.current = mostradas
    setMostradas(cuantas)
    alMostrar?.(cuantas)
  }

  const faltan = fichas.length - mostradas
  return (
    <>
      <ul className="rejilla-fichas" ref={rejilla}>
        {fichas.slice(0, mostradas).map((f) => (
          <li key={f.id}>{pintar(f)}</li>
        ))}
      </ul>
      {faltan > 0 ? (
        <div className="rejilla-mas">
          <p className="recuento" aria-live="polite">
            {mostradas.toLocaleString('es-CL')} de {fichas.length.toLocaleString('es-CL')} fichas a la vista
          </p>
          <button type="button" className="boton boton-secundario" onClick={mostrarMas}>
            <ChevronDown size={18} aria-hidden="true" />
            Mostrar {Math.min(faltan, FICHAS_POR_TANDA)} más
          </button>
        </div>
      ) : null}
    </>
  )
}
