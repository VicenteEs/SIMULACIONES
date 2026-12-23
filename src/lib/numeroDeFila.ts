/**
 * Si un texto es el número de fila de un documento de Payload: un entero
 * positivo que quepa en la columna.
 *
 * Existe porque `documentoId` en `actividad` y `comentarios` es texto libre —una
 * fila puede apuntar a cualquiera de los cinco módulos— y lo que luego se hace
 * con él es un `id in (…)` contra la tabla del módulo. PostgreSQL no compara un
 * `integer` con «abc» ni con 9 999 999 999: rechaza la consulta entera
 * (`22P02`, `22003`), y con ella caían los títulos de todas las fichas del
 * módulo, también los de las que existen (D-496).
 *
 * En un archivo sin importaciones porque lo usa también `presencia.ts`, que
 * viaja al navegador: `validacion.ts` arrastra la configuración de las
 * colecciones.
 */

/** El mayor `id` que cabe en las columnas `serial` de Payload, que son `integer`. */
const MAYOR_NUMERO_DE_FILA = 2_147_483_647

export const esNumeroDeFila = (valor: string): boolean =>
  /^\d{1,10}$/.test(valor) && Number(valor) > 0 && Number(valor) <= MAYOR_NUMERO_DE_FILA
