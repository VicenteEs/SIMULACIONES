import type { FinDeLaEntrada } from '@/lib/entradas'
import { NOMBRE_DE_MODULO } from '../modulos'

/**
 * Cómo se rotula lo que sale del registro y de las entradas, en Auditoría de
 * cuentas y en la página de cada cuenta (D-493).
 *
 * Vivía dentro de `registro/page.tsx`, y una página de Next no puede exportar
 * nada más que lo suyo: la de la cuenta habría tenido que copiarlo, y dos
 * copias de «cómo terminó una entrada» acaban diciendo dos cosas.
 */

/** El fin de una entrada, en corto para la tabla: el largo (`ETIQUETAS_DEL_FIN`) va en el globo. */
export const FIN_EN_LA_TABLA: Record<FinDeLaEntrada, string> = {
  abierta: 'Abierta',
  salio: 'Salió',
  'otra-entrada': 'Otro equipo entró',
  caduco: 'Caducó',
  cerrada: 'Se cerró antes',
}

/**
 * Lo que se anota además de los cinco módulos: todas las colecciones que se escriben desde el panel, con el nombre que
 * tienen en él. Con solo cuatro, el Resumen y la auditoría decían «modelos-3d» o «textos-pagina», que son nombres de la
 * base (D-501). `rotulosDelRegistro.test.ts` falla si se agrega una colección y no se le pone nombre aquí.
 */
const NOMBRE_DEL_SITIO: Record<string, string> = {
  usuarios: 'Cuentas',
  medios: 'Medios',
  ingesta: 'Ingesta de libros',
  segmentos: 'Segmentos anatómicos',
  'tipos-de-ficha': 'Tipos de ficha',
  'huesos-ao': 'Huesos y segmentos',
  'clasificaciones-ao': 'Clasificaciones AO',
  'tecnicas-quirurgicas': 'Técnicas quirúrgicas',
  'fases-quirurgicas': 'Fases quirúrgicas',
  instrumental: 'Instrumental',
  'modelos-3d': 'Modelos 3D',
  'instancias-atlas': 'Taller anatómico',
  'estructuras-anatomicas': 'Estructuras',
  'resoluciones-de-referencia': 'Taller anatómico',
  comentarios: 'Comentarios',
  revisiones: 'Revisión del contenido',
  'sesiones-de-revision': 'Revisión del contenido',
  requisitos: 'Requisitos',
  equipo: 'Equipo',
  instituciones: 'Instituciones',
  cotizaciones: 'Cotizaciones',
  difusiones: 'Difusión',
  'lecturas-de-avisos': 'Difusión',
  'medios-pagina': 'Medios de la página',
  'textos-pagina': 'Medios de la página',
  ajustes: 'Ajustes',
  actividad: 'Uso',
  'tiempo-activo': 'Uso',
  entradas: 'Auditoría de cuentas',
  'registro-de-acciones': 'Auditoría de cuentas',
}

/** Dónde ocurrió un acto del registro, en palabras: el sitio, el módulo o, si no se reconoce, su nombre interno. */
export const sitioEnPalabras = (coleccion: string): string =>
  coleccion ? NOMBRE_DEL_SITIO[coleccion] ?? NOMBRE_DE_MODULO[coleccion] ?? coleccion : '—'

/** La insignia del rol, con el color que tiene en Penpot. */
export const INSIGNIA_DEL_ROL: Record<string, string> = {
  admin: 'insignia insignia-acento registro-rol-admin',
  editor: 'insignia insignia-ok',
  lector: 'insignia insignia-info',
}

/** Los módulos de una lista de permisos, en palabras. La lista vacía es «todos»: ver `modulosVisibles` en `Usuarios`. */
export const modulosEnPalabras = (lista: readonly string[]): string =>
  lista.length === 0 ? 'todos' : lista.map((m) => NOMBRE_DE_MODULO[m] ?? m).join(', ')

/**
 * La fecha con el segundo: en una auditoría, dos actos del mismo minuto tienen
 * que poder ordenarse a ojo. En 24 horas desde D-493: con «p. m.» la hora no
 * cabía en su columna, y al final de una frase quedaba «p. m..».
 */
export const fechaHora = (valor?: string | null): string =>
  valor
    ? new Date(valor).toLocaleString('es-CL', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      })
    : '—'
