import type { Metadata } from 'next'

/**
 * Cómo se llama cada pantalla en la pestaña del navegador (D-502).
 *
 * Todas las de dentro se llamaban igual, «Plataforma docente de traumatología»: ni la página ni la ficha ponían título, y
 * salía el de la plantilla. Con la técnica abierta al lado de su patología —que es como se estudia— las dos pestañas eran
 * la misma, y en el historial y en los marcadores una ficha no se distinguía de otra.
 *
 * Lo propio va primero y la marca al final: una pestaña estrecha enseña quince letras, y tienen que ser las que
 * distinguen. El nombre de una persona no se pone nunca, tampoco en la página de su cuenta: el título queda en el
 * historial del navegador.
 */
export const MARCA_EN_LA_PESTANA = 'TraumaHub'

export function tituloDePestana(pantalla: string, zona?: 'panel'): Metadata {
  return { title: [pantalla, ...(zona === 'panel' ? ['Panel'] : []), MARCA_EN_LA_PESTANA].join(' · ') }
}
