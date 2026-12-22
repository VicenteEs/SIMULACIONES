import Link from 'next/link'

/**
 * El «no encontrado» de la página de una cuenta (D-493).
 *
 * El del panel (`admin-panel/not-found.tsx`) habla de fichas y manda a
 * Contenido, que es lo que se busca cuando falla una dirección de `contenido/`;
 * aquí se buscaba a una persona, y «esa ficha ya no existe» no dice nada.
 *
 * Tres casos dan esta pantalla y no se distinguen a propósito: la cuenta se
 * eliminó, la dirección está mal escrita, o es de otra institución y quien mira
 * administra la suya (`leerLaCuenta`). Lo de una cuenta eliminada sigue en el
 * registro sin su nombre (D-291), y el texto lo dice para que nadie lo busque
 * por él. Decir cuál de los tres sería decirle al
 * administrador de una institución que esa cuenta existe en otra parte.
 */
export default function CuentaNoEncontrada() {
  return (
    <div>
      <header className="admin-header">
        <h1 className="admin-title">Esa cuenta no está</h1>
        <p className="admin-subtitle">La dirección no lleva a ninguna cuenta que usted administre.</p>
      </header>

      <div className="admin-aviso admin-aviso-atencion" role="status">
        <strong>Puede que la cuenta se haya eliminado, o que el enlace llegara mal copiado.</strong>
        Lo que hizo una cuenta eliminada sigue en Auditoría de cuentas mientras dure el registro, pero sin su nombre:
        sale como «Cuenta eliminada».
      </div>

      <div className="admin-acciones">
        <Link className="admin-btn admin-btn-primary" href="/admin-panel/usuarios">
          Ver las cuentas
        </Link>
        <Link className="admin-btn admin-btn-secondary" href="/admin-panel/registro">
          Ir a Auditoría de cuentas
        </Link>
      </div>
    </div>
  )
}
