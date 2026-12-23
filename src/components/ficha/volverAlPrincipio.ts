/**
 * Al cambiar de sección, deja su principio a la vista (D-499).
 *
 * Las pestañas acompañan al leer, así que se puede cambiar de sección desde la mitad de otra. La página se quedaba a esa
 * altura, y la sección nueva aparecía empezada por el medio. Solo sube cuando el principio quedó tapado por arriba: si se
 * ve, mover la página bajo quien lee sobra.
 *
 * Sin animación: lo que hay en pantalla ya es otra cosa, y recorrerla deprisa no enseña nada.
 */
export function volverAlPrincipio(seccion: HTMLElement | null, conFoco: boolean): void {
  if (!seccion) return
  // El margen que la hoja ya le reserva a la sección bajo las barras pegajosas (`scroll-margin-top`).
  const reservado = parseFloat(getComputedStyle(seccion).scrollMarginTop) || 0
  if (seccion.getBoundingClientRect().top < reservado - 1) seccion.scrollIntoView({ block: 'start', behavior: 'instant' })
  // Quien pasó de sección desde el final pierde el botón que pulsó: el foco va al título de lo que se abrió, que es
  // también lo que tiene que leer el lector de pantalla.
  if (conFoco) seccion.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
}
