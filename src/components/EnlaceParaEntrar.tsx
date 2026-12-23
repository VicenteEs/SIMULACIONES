'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { recordarDonde } from '@/lib/volverTrasEntrar'

/**
 * El enlace a «Entrar» de quien ya estaba en una página: al entrar vuelve a ella
 * (`volverTrasEntrar.ts`, D-506). El de la portada y los de `/registro` y
 * `/clave` siguen siendo un `<Link>` normal: ahí no hay nada a lo que volver.
 */
export function EnlaceParaEntrar({ className, children }: { className?: string; children: React.ReactNode }) {
  const pagina = usePathname()
  return (
    <Link
      href="/entrar"
      className={className}
      onClick={() => recordarDonde(pagina + window.location.search + window.location.hash)}
    >
      {children}
    </Link>
  )
}
