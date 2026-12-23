'use client'

import { useCallback, useLayoutEffect } from 'react'
import { CAMPO_DE_LA_VISTA, vistaGuardada, type VistaDelListado } from '@/lib/listadosDeModulo'

/**
 * Recuerda los filtros de un listado para cuando se vuelve de una ficha con «atrás» (D-498).
 *
 * El residente que filtraba por «Cadera», abría una ficha y volvía se encontraba el listado entero desde arriba, y tenía
 * que filtrar otra vez por cada ficha que leía.
 *
 * Se guarda en la propia entrada del historial (`history.state`) y no en la dirección ni en el almacenamiento del
 * navegador. En la dirección, lo que alguien busca acabaría en los registros del servidor y en la analítica, y eso no lo
 * cuenta el aviso de privacidad. En el almacenamiento, entrar al módulo de nuevo desde el menú lo abriría filtrado por
 * algo de ayer. La entrada del historial es justo lo que «atrás» recupera, y nada más.
 *
 * Next reparte su propio estado en ese objeto y lo conserva al restaurar una página, así que se le añade un campo sin
 * tocar los suyos.
 */
export function useVistaDelListado(alVolver: (vista: VistaDelListado) => void): (vista: VistaDelListado) => void {
  // Antes de pintar y no en un `useEffect`: el navegador recupera la altura a la que se estaba, y con la rejilla
  // todavía sin filtrar esa altura es otra.
  useLayoutEffect(() => {
    const vista = vistaGuardada(window.history.state)
    if (vista) alVolver(vista)
    // Solo al montar: después manda lo que se pulse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return useCallback((vista: VistaDelListado) => {
    // Safari lanza a los cien cambios en treinta segundos, y aquí hay uno por letra. Perder un guardado cuesta un filtro;
    // dejar pasar el error, la página.
    try {
      window.history.replaceState({ ...window.history.state, [CAMPO_DE_LA_VISTA]: vista }, '')
    } catch {
      // Se queda lo último que se pudo guardar.
    }
  }, [])
}
