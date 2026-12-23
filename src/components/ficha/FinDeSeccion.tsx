'use client'

import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, CircleCheck } from 'lucide-react'
import { alCambiarLaLectura, pedirCambioDeLectura } from '@/lib/avisoDeLectura'

export interface VecinoDeLectura {
  titulo: string
  alElegir: () => void
}

/**
 * Lo que hay al terminar de leer una sección de la ficha o un paso de la técnica (D-499): ir a la anterior, ir a la
 * siguiente y, en la última, marcar la ficha como leída.
 *
 * Antes la lectura se cortaba al final de cada sección: había que subir hasta las pestañas para seguir, y hasta la
 * cabecera para marcarla. En una ficha de seis secciones eran seis viajes de vuelta, y en el teléfono, varias pantallas
 * cada uno.
 */
export function FinDeSeccion({
  rotulo,
  anterior,
  siguiente,
  coleccion,
  documentoId,
  leidaAlEntrar,
}: {
  /** Qué recorre esta navegación, para el lector de pantalla: «Secciones de la ficha». */
  rotulo: string
  anterior: VecinoDeLectura | null
  siguiente: VecinoDeLectura | null
  coleccion: string
  documentoId: string
  leidaAlEntrar: boolean
}) {
  const [leida, setLeida] = useState(leidaAlEntrar)
  useEffect(() => alCambiarLaLectura({ coleccion, documentoId }, setLeida), [coleccion, documentoId])

  return (
    <nav className="fin-de-seccion" aria-label={rotulo}>
      {anterior ? (
        <button type="button" className="fin-de-seccion-vecino" onClick={anterior.alElegir}>
          <ArrowLeft size={18} aria-hidden="true" />
          <span>
            <span className="fin-de-seccion-rotulo">Anterior</span>
            {anterior.titulo}
          </span>
        </button>
      ) : null}
      {siguiente ? (
        <button
          type="button"
          className="fin-de-seccion-vecino fin-de-seccion-siguiente"
          onClick={siguiente.alElegir}
        >
          <span>
            <span className="fin-de-seccion-rotulo">Siguiente</span>
            {siguiente.titulo}
          </span>
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      ) : (
        <button
          type="button"
          className="fin-de-seccion-vecino fin-de-seccion-siguiente"
          data-leida={leida ? '' : undefined}
          aria-pressed={leida}
          onClick={() => pedirCambioDeLectura({ coleccion, documentoId })}
        >
          <span>
            <span className="fin-de-seccion-rotulo">Fin de la lectura</span>
            {leida ? 'Marcada como leída' : 'Marcar como leída'}
          </span>
          <CircleCheck size={20} aria-hidden="true" />
        </button>
      )}
    </nav>
  )
}
