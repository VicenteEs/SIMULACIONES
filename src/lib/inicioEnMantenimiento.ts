/**
 * El inicio sin sesión, en mantenimiento (D-490).
 *
 * Con esto en `true`, quien abre `/` sin haber entrado ve la pantalla de
 * mantenimiento (`EnMantenimiento`), y la portada pública pasa entera a
 * `/portada`. No cambia nada más: `/entrar` sigue abierta y quien ya entró ve
 * su inicio de siempre.
 *
 * **Para volver a la portada de antes, basta con ponerlo en `false` y
 * desplegar.** Los enlaces de la portada y de `/planes` salen de
 * `RUTA_DE_LA_PORTADA` y vuelven solos a `/`, y `/portada` redirige allí, así
 * que una dirección que alguien haya guardado mientras tanto no se rompe.
 *
 * Es una constante y no una variable del `.env` porque los dos servidores
 * tienen que decir lo mismo, y cada `.env` se edita a mano en el suyo: una
 * variable olvidada en uno dejaría ved y producción en estados distintos sin
 * que nada lo dijera. El precio es que apagarlo pide un despliegue.
 *
 * No es la «mantención» de los módulos (D-156), que se maneja desde el panel y
 * aparta un módulo de los residentes. Esto solo toca lo que ve quien no entró.
 */
export const INICIO_EN_MANTENIMIENTO: boolean = true

/** Dónde vive hoy la portada pública. Todo enlace a ella o a una de sus secciones sale de aquí. */
export const RUTA_DE_LA_PORTADA: '/' | '/portada' = INICIO_EN_MANTENIMIENTO ? '/portada' : '/'
