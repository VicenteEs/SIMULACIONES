import Link from 'next/link'
import { MallaDeNodos } from '@/components/MallaDeNodos'
import { ruta } from '@/lib/rutas'

/**
 * Lo que ve en `/` y en `/planes` quien no ha entrado mientras el inicio está
 * en mantenimiento (D-490, D-491).
 *
 * Usa las clases `.portada-publica` de `estilos.css`, las de la portada de una
 * sola pantalla que hubo antes de la de P-007: es la misma forma —la marca, una
 * frase y la puerta— y ya traen resuelto lo que cuesta ver, el pie marino
 * pegado al fondo y el foco en cian. El correo de contacto no se repite aquí:
 * está en ese pie, que en esta pantalla sí se pinta.
 *
 * Lleva «Entrar» porque la plataforma no está parada, solo su inicio: un
 * residente que escribe la dirección de siempre y lee «en mantenimiento» sin
 * ninguna puerta cree que hoy no puede estudiar. No enlaza a la portada nueva
 * ni a los planes: lo que se quiso apartar no se ofrece desde aquí.
 */
export function EnMantenimiento() {
  return (
    <main className="portada-publica">
      <div className="portada-fondo" aria-hidden="true">
        <MallaDeNodos className="portada-malla" />
      </div>
      <div className="portada-hero">
        <img src={ruta('/logo-hd.png')} alt="TraumaHub" className="portada-logo" />
        <h1 className="portada-titular">
          Página en <em>mantenimiento</em>
        </h1>
        <p className="portada-bajada">
          Estamos haciendo mejoras en nuestra página de inicio. Vuelve&nbsp;pronto.
        </p>
        <div className="portada-acciones">
          <Link href="/entrar" className="boton boton-lg portada-boton">
            Entrar
          </Link>
        </div>
        <p className="portada-nota">Si ya tienes una cuenta, puedes entrar como siempre.</p>
      </div>
    </main>
  )
}
