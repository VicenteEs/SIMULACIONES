import { Cargando, EsqueletoCabecera, EsqueletoTabla, EsqueletoTarjetas } from '@/components/ui/Esqueleto'

/**
 * Mientras carga la página de una cuenta: sus cifras y su día por día. Propio y
 * no el de Usuarios, que enseña una tabla sola y haría saltar la página al
 * llegar las cifras.
 */
export default function CargandoLaCuenta() {
  return (
    <Cargando>
      <EsqueletoCabecera />
      <EsqueletoTarjetas n={4} />
      <EsqueletoTabla filas={8} />
    </Cargando>
  )
}
