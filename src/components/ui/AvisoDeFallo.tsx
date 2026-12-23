'use client'

import { createPortal } from 'react-dom'

/**
 * Un fallo que hay que decir aunque el control que lo causó no esté a la vista.
 *
 * «Marcar como leída» también se pulsa al final de la lectura, con la casilla de
 * la cabecera varias pantallas más arriba, y «Salir» vive en una barra sin sitio
 * para una frase. Va fijo en la esquina, con la forma de los demás avisos.
 *
 * Con `createPortal`: dentro de la barra, `position: fixed` se mediría contra
 * ella. Solo se pinta después de un gesto, así que `document` ya existe.
 *
 * `salida` es lo que lo arregla, si hay algo: va como botón y deja «Cerrar» en
 * segundo plano. Dentro de la frase, un enlace azul sobre este marino no se ve.
 */
export function AvisoDeFallo({
  children,
  salida,
  alCerrar,
}: {
  children: React.ReactNode
  salida?: React.ReactNode
  alCerrar: () => void
}) {
  return createPortal(
    <div className="aviso-actualizacion" role="alert">
      <span>{children}</span>
      {salida}
      <button type="button" className={salida ? 'aviso-aplazar' : undefined} onClick={alCerrar}>
        Cerrar
      </button>
    </div>,
    document.body,
  )
}
