/**
 * El « · » de un título, pegado a la palabra de antes (D-504).
 *
 * Los títulos llevan el punto de separador —«Fractura de diáfisis tibial · clavo endomedular»— y en una columna estrecha
 * el renglón se partía por el espacio de delante: la segunda línea empezaba con un punto suelto. Con el espacio de no
 * separación el punto cierra la primera, y el texto se lee y se copia igual.
 */
export const puntoPegado = (titulo: string): string => titulo.replaceAll(' · ', '\u00a0· ')
