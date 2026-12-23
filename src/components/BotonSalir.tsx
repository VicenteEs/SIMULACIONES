'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { salir } from '@/app/(frontend)/acciones/sesion'
import { LogOut } from 'lucide-react'
import { sinCorte } from '@/lib/sinCorte'
import { olvidarDonde } from '@/lib/volverTrasEntrar'
import { AvisoDeFallo } from '@/components/ui/AvisoDeFallo'

/**
 * Cierre de sesión.
 *
 * Existe porque la plataforma se usa desde equipos compartidos del servicio, y
 * dejar la sesión abierta en el computador del pabellón no es aceptable en algo
 * cuyo acceso es cerrado por decisión (D-020).
 */
export function BotonSalir({ clase = 'enlace-nav' }: { clase?: string } = {}) {
  const router = useRouter()
  const [enCurso, iniciar] = useTransition()
  const [fallo, setFallo] = useState(false)

  return (
    <>
      <button
        type="button"
        className={clase}
        disabled={enCurso}
        onClick={() =>
          iniciar(async () => {
            setFallo(false)
            const resultado = await sinCorte(salir())
            if (!resultado.exito) {
              // En un equipo compartido hay que decirlo: creer que se salió y
              // dejar la cuenta abierta es justo lo que este botón evita.
              setFallo(true)
              return
            }
            olvidarDonde()
            router.push('/entrar')
            router.refresh()
          })
        }
      >
        <LogOut size={16} aria-hidden="true" />
        {enCurso ? 'Saliendo…' : 'Salir'}
      </button>
      {fallo ? (
        <AvisoDeFallo alCerrar={() => setFallo(false)}>
          No se pudo cerrar la sesión y sigue abierta en este equipo. Revise la conexión y pulse «Salir» otra vez.
        </AvisoDeFallo>
      ) : null}
    </>
  )
}
