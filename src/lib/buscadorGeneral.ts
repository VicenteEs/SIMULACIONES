import { normalizarBusqueda } from '@/lib/listaDeManiobras'

/**
 * El buscador de toda la plataforma (D-503).
 *
 * Cada módulo tenía el suyo y ninguno miraba en los demás: quien quería repasar el radio distal entraba a la biblioteca,
 * lo buscaba, volvía, entraba a Técnica AO y lo volvía a buscar. Aquí se escribe una vez y salen la patología, la técnica,
 * la maniobra, el caso del simulador y la imagen.
 *
 * El servidor manda el índice —título, código y segmento de lo que la cuenta puede leer— y se busca en el navegador, como
 * en los listados. Así responde a cada letra y, sobre todo, lo que alguien busca no sale de su equipo: no hay petición
 * que registrar ni dato nuevo que declarar en el aviso de privacidad.
 *
 * Puro y sin servidor: lo usan la acción que arma el índice, el componente y su prueba.
 */

export interface EntradaDelIndice {
  /** El slug del módulo: de él salen el icono, el color y el enlace. */
  modulo: string
  id: string
  titulo: string
  /** Lo que va debajo del título: el segmento, el subtítulo, lo que evalúa. Se busca también en ello. */
  detalle: string
  codigo: string
  borrador: boolean
}

/** Cuántos resultados se pintan. Más no se recorren: se afina la búsqueda. */
export const RESULTADOS_A_LA_VISTA = 30

/** Palabras que no distinguen nada: «fractura de tobillo» tiene que encontrar «Fractura del tobillo». */
const PALABRAS_VACIAS = new Set(['a', 'al', 'con', 'de', 'del', 'el', 'en', 'la', 'las', 'los', 'o', 'por', 'un', 'una', 'y'])

/** «fracturas» encuentra «Fractura» y «lesiones», «Lesión». Solo palabras largas: «2r3s» o «lcas» se quedan como están. */
function enSingular(palabra: string): string {
  if (palabra.length > 6 && palabra.endsWith('iones')) return palabra.slice(0, -2)
  return palabra.length > 4 && palabra.endsWith('s') ? palabra.slice(0, -1) : palabra
}

/** El código sin guiones, puntos ni espacios: «42a2», «42-A2» y «42 A2» son el mismo. */
const compacto = (texto: string) => normalizarBusqueda(texto).replace(/[\s.\-/]+/g, '')

export function palabrasDeLaBusqueda(texto: string): string[] {
  const todas = normalizarBusqueda(texto).split(' ').filter(Boolean)
  const utiles = todas.filter((p) => !PALABRAS_VACIAS.has(p))
  return (utiles.length > 0 ? utiles : todas).map(enSingular)
}

export interface EntradaPreparada extends EntradaDelIndice {
  enElTitulo: string
  enTodo: string
  codigoCompacto: string
}

/** Lo que cuesta una vez por entrada y no en cada tecla. */
export function prepararIndice(indice: readonly EntradaDelIndice[]): EntradaPreparada[] {
  return indice.map((e) => ({
    ...e,
    enElTitulo: normalizarBusqueda(e.titulo),
    enTodo: normalizarBusqueda(`${e.titulo} ${e.detalle} ${e.codigo}`),
    codigoCompacto: compacto(e.codigo),
  }))
}

/**
 * Las entradas que casan, de la más parecida a la menos. Cada palabra tiene que aparecer, en cualquier orden y en
 * cualquiera de los campos.
 *
 * El orden: el código exacto, el título que empieza por lo escrito, el que contiene todas las palabras y, al final, las
 * que solo casan por el segmento o el subtítulo. Dentro de cada grupo se conserva el del índice, que es el de los módulos.
 */
export function buscarEnElIndice(indice: readonly EntradaPreparada[], texto: string): EntradaPreparada[] {
  const palabras = palabrasDeLaBusqueda(texto)
  if (palabras.length === 0) return []
  const entero = normalizarBusqueda(texto)
  const codigo = compacto(texto)
  // Un código tiene alguna cifra; sin ella, «la» casaría con cualquiera que llevara esas letras.
  const pareceCodigo = codigo.length >= 2 && /\d/.test(codigo)

  const grupoDe = (e: EntradaPreparada): number | null => {
    if (pareceCodigo && e.codigoCompacto.startsWith(codigo)) return 0
    if (e.enElTitulo.startsWith(entero)) return 1
    if (palabras.every((p) => e.enElTitulo.includes(p))) return 2
    if (palabras.every((p) => e.enTodo.includes(p))) return 3
    return null
  }

  const grupos: EntradaPreparada[][] = [[], [], [], []]
  for (const entrada of indice) {
    const grupo = grupoDe(entrada)
    if (grupo !== null) grupos[grupo].push(entrada)
  }
  return grupos.flat()
}
