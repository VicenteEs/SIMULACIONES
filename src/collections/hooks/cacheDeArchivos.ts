/**
 * Cabeceras de caché de los archivos subidos.
 *
 * Estos archivos salen por una ruta que comprueba la sesión, y eso cambia lo
 * que se puede cachear y dónde. Sin cabecera, el navegador vuelve a pedir cada
 * imagen en cada página, y una ficha con seis radiografías tras un túnel se
 * nota. Con la cabecera equivocada —`public`— un proxy compartido guardaría la
 * respuesta y se la daría a quien no tiene sesión, que es exactamente lo que se
 * acaba de cerrar al sacar la carpeta de `public/`.
 *
 * De ahí las tres piezas:
 *
 *   private          solo el navegador de esa persona, nunca un intermediario.
 *   max-age=3600     una hora sin volver a preguntar. Un archivo subido no
 *                    cambia: para cambiarlo se sube otro, con otro nombre.
 *   must-revalidate  pasada la hora se pregunta de verdad, sin servir algo
 *                    caducado por estar sin red.
 *
 * `Vary: Cookie` es la otra mitad: le dice a cualquier caché que la respuesta
 * depende de quién la pidió, de modo que la copia de una persona no se le
 * entrega a otra.
 *
 * Y una cuarta que no es de caché, pero va aquí porque esta función es el único
 * sitio por el que pasan las cabeceras de todo archivo subido: un archivo subido
 * **no ejecuta nada**. `medios` admite SVG, y un SVG es un documento: puede
 * llevar `<script>`. Dentro de un `<img>` el navegador no lo ejecuta, pero la
 * dirección del archivo se puede abrir sola en una pestaña —basta con que un
 * editor se la pase al administrador en un comentario o en un enlace de una
 * ficha—, y ahí el guion corría en el origen de la plataforma, con la sesión de
 * quien lo abriera: un editor conseguía así lo que hace un administrador. Con
 * `sandbox` el documento se abre en un origen opaco, sin guiones y sin cookies
 * que leer; `script-src 'none'` dice lo mismo para el navegador que no entienda
 * lo primero. Nada de esto afecta a cómo se ve el archivo dentro de una ficha:
 * la CSP de una respuesta solo gobierna a esa respuesta cuando es ella el
 * documento.
 *
 * **Esta CSP no es la que llega al navegador** (O-094, P-018 C1). Se creyó que
 * sustituía a la de `next.config.mjs`, y es al revés: Next escribe primero las
 * cabeceras de la configuración y de las de la ruta copia solo las que faltan,
 * así que esta se descartaba sin aviso. La que llega está en `next.config.mjs`,
 * en una entrada para los caminos de los archivos, detrás de la general. Esta
 * se queda igual de cerrada por si Next cambia esa regla, y porque es la que
 * leen las pruebas de la función.
 *
 * `nosniff` cierra la otra mitad: que el navegador no decida por su cuenta que
 * un archivo con tipo de imagen «parece» HTML.
 */
export function cacheDeArchivoPrivado({ headers }: { headers: Headers }): Headers {
  headers.set('Cache-Control', 'private, max-age=3600, must-revalidate')
  headers.set('Vary', 'Cookie')
  headers.set('Content-Security-Policy', "script-src 'none'; sandbox; frame-ancestors 'none'")
  headers.set('X-Content-Type-Options', 'nosniff')
  return headers
}

/**
 * Las de un archivo del pabellón del simulador (D-419), que sale con sesión
 * por `pabellon/[archivo]`.
 *
 * Las de arriba, salvo la caché: `private, no-cache` y no una hora. Un archivo
 * subido no cambia nunca de contenido, pero estos sí: `sala.glb` se llama igual
 * después de rehacerlo en Blender, y el manifiesto y el relieve del paño tienen
 * que llegar de la misma tanda. Con una hora, un despliegue dejaba a quien ya
 * había abierto el simulador con la sala nueva y el paño viejo. `no-cache` no
 * es «no guardar»: el navegador guarda la copia y pregunta cada vez con la
 * huella, y lo que vuelve es un 304 sin cuerpo. Era lo que hacía Next con
 * `public/` (`max-age=0`), y además cada pregunta vuelve a pasar por la sesión.
 *
 * `Cross-Origin-Resource-Policy` es la de las fotos públicas: que otra página
 * no los incruste, aunque sin la cookie no le llegaría nada.
 */
export function cabecerasDelPabellon(headers: Headers): Headers {
  cacheDeArchivoPrivado({ headers })
  headers.set('Cache-Control', 'private, no-cache')
  headers.set('Cross-Origin-Resource-Policy', 'same-origin')
  return headers
}

/**
 * Las cabeceras de una foto de las páginas públicas (P-007 E2), que se sirve
 * sin sesión por `api/pagina/[archivo]`.
 *
 * Lo contrario de la de arriba en lo que toca a la caché, y por la misma razón
 * dicha al revés: aquí no hay sesión de nadie que proteger, así que cualquier
 * caché puede guardarla, y por un año. Eso solo es honesto porque el nombre de
 * cada foto lleva la huella de su contenido (`nombreDeFoto`): una foto nueva es
 * otro nombre, nunca el mismo con otra imagen dentro.
 *
 * Lo demás se queda igual de cerrado: `nosniff`, y una CSP que no deja hacer
 * nada al archivo si se abre solo en una pestaña. La colección no admite
 * SVG, pero esta respuesta no se fía de eso: si un día alguien añade el tipo a
 * la lista, el archivo seguiría sin poder ejecutar nada.
 */
export function cabecerasDeArchivoPublico(headers: Headers): Headers {
  headers.set('Cache-Control', 'public, max-age=31536000, immutable')
  headers.set('Content-Security-Policy', "default-src 'none'; sandbox; frame-ancestors 'none'")
  headers.set('X-Content-Type-Options', 'nosniff')
  // Que otra página no la incruste como si fuera suya, gastando el ancho de
  // banda del túnel; las que la usan son de este mismo origen.
  headers.set('Cross-Origin-Resource-Policy', 'same-origin')
  return headers
}

/**
 * Las de una foto del equipo en la portada (D-277), que se sirve sin sesión por
 * `api/foto-del-equipo/[medio]`.
 *
 * Las de arriba, salvo la caché: una hora y no un año. Esta dirección es el
 * número del archivo en `medios` y no la huella de su contenido, así que no
 * cumple lo que hace honesto al `immutable`. Y quien deja el equipo deja de
 * verse en la portada al guardar, pero su foto seguiría un año en la caché de
 * quien ya la vio; así es una hora como mucho.
 */
export function cabecerasDeFotoDelEquipo(headers: Headers): Headers {
  cabecerasDeArchivoPublico(headers)
  headers.set('Cache-Control', 'public, max-age=3600, must-revalidate')
  return headers
}
