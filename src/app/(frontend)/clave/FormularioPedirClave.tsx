'use client'

import { useState, useTransition } from 'react'
import { pedirEnlaceDeClave } from '@/app/(frontend)/acciones/sesion'
import { sinCorte } from '@/lib/sinCorte'

export function FormularioPedirClave() {
  const [enCurso, iniciar] = useTransition()
  const [correo, setCorreo] = useState('')
  const [enviado, setEnviado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (enviado) {
    return (
      <div className="advertencia exito" role="status">
        Si esa dirección corresponde a una cuenta, le llegará un enlace para elegir contraseña
        nueva. Caduca en una hora y sirve una sola vez.
      </div>
    )
  }

  return (
    <form
      className="acceso-formulario"
      onSubmit={(evento) => {
        evento.preventDefault()
        // Se muestra el mismo mensaje pase lo que pase: distinguir los casos
        // convertiría este formulario en un comprobador de quién tiene cuenta.
        iniciar(async () => {
          setError(null)
          // Lo único que se distingue es que la petición no llegara: eso no
          // dice nada de la cuenta, y callarlo deja esperando un correo que
          // nadie pidió.
          const resultado = await sinCorte(pedirEnlaceDeClave(correo))
          if (resultado.exito) setEnviado(true)
          else setError(resultado.mensaje ?? 'No se pudo enviar la petición. Vuelva a intentarlo.')
        })
      }}
    >
      {error ? (
        <div className="advertencia error" role="alert">
          {error}
        </div>
      ) : null}

      <label className="acceso-campo">
        <span>Correo de su cuenta</span>
        <input
          type="email"
          autoComplete="username"
          required
          autoFocus
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
        />
      </label>

      <button type="submit" className="boton boton-lg boton-bloque" disabled={enCurso}>
        {enCurso ? 'Enviando…' : 'Enviar enlace'}
      </button>
    </form>
  )
}
