import { UsersRound, type LucideIcon } from 'lucide-react'
import { IDENTIDAD_DE_MODULO } from './modulos'

/** Los iconos de lo que no es un módulo pero vive en la barra («Equipo»). */
const ICONO_AJENO_A_LOS_MODULOS: Record<string, LucideIcon> = { equipo: UsersRound }

/** El icono del módulo, si lo tiene; un módulo nuevo sin identidad sale sin él. Lo usan la barra y el buscador general. */
export function IconoDeModulo({ coleccion, tamano }: { coleccion: string; tamano: number }) {
  const Icono = IDENTIDAD_DE_MODULO[coleccion]?.icono ?? ICONO_AJENO_A_LOS_MODULOS[coleccion]
  return Icono ? <Icono size={tamano} aria-hidden="true" /> : null
}
