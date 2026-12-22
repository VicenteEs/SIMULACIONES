import { IDENTIDAD_DE_MODULO } from '@/components/ui/modulos'
import { NOMBRE_DE_MODULO } from './modulos'

/**
 * La insignia del módulo, con su color: en las tablas de lo leído se reconoce de
 * un vistazo de qué módulo es cada fila, como en el resto de la plataforma. Un
 * módulo que ya no existe sale neutro.
 *
 * Vivía dentro de la página de Uso; aquí desde que la usa también la página de
 * cada cuenta (D-493). Su color sale de `seguimiento.css` (`seguimiento-modulo`),
 * que la página que la pinta tiene que importar.
 */
export function InsigniaDeModulo({ coleccion }: { coleccion: string }) {
  const identidad = IDENTIDAD_DE_MODULO[coleccion]
  const nombre = NOMBRE_DE_MODULO[coleccion] ?? coleccion
  if (!identidad) return <span className="insignia insignia-neutra">{nombre}</span>
  const Icono = identidad.icono
  return (
    <span className={`insignia insignia-acento seguimiento-modulo ${identidad.clase}`}>
      <Icono aria-hidden size={12} />
      {nombre}
    </span>
  )
}
