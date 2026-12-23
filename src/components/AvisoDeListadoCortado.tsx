/**
 * Lo que dice un listado cuando no trajo todas sus fichas (D-498).
 *
 * Con `TOPE_DEL_LISTADO` en 5.000 no debería verse nunca. Está para el día en que se vea: un listado cortado que no lo
 * dice se lee como «no existe», y quien busca una ficha que sí está la vuelve a escribir.
 */
export function AvisoDeListadoCortado({ total, mostradas }: { total: number; mostradas: number }) {
  if (mostradas >= total) return null
  return (
    <p className="advertencia perla" role="status">
      Este listado enseña {mostradas.toLocaleString('es-CL')} de {total.toLocaleString('es-CL')} fichas. Las demás se
      encuentran en «Contenido», en el panel.
    </p>
  )
}
