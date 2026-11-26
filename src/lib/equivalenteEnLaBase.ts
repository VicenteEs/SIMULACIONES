/**
 * El instrumento del catálogo base al que equivale uno viejo, guardado sin `slug` (D-428).
 *
 * El primer catálogo lo creó `scripts/caso-de-prueba.ts` antes de que existiera `INSTRUMENTAL_BASE`: trece filas con
 * nombre y sin `slug` —«Pinza de reducción», «Separador de Hohmann», «Separador de Farabeuf», «Bisturí N°10 (piel)»…—
 * que siguen en las bases de ved y de Contabo, en la mesa completa de cada caso y en los pasos de los casos que se
 * armaron con ellas. Como no tienen `slug`, `instrumental-a-sql.ts` nunca les enlazó un modelo, y el residente que
 * cogía «Pinza de reducción» de la mesa leía «Modelo no disponible» junto a la «Pinza de reducción con puntas», que sí
 * lo tiene. Lo que hacían en la escena lo adivinaba el nombre (`sinSutura`, en `comportamientoDelInstrumento.ts`), que
 * se parece al de la base pero no es el mismo: el Hohmann de nombre no traía el ancho de su pala.
 *
 * Se resuelve al leer y no con una migración de datos, por lo mismo que la categoría (`categoriaDelInstrumento`): vale
 * con las filas que ya hay en cada servidor sin tocar lo guardado, y un paso que pide la fila vieja la sigue pidiendo
 * por su `id`, así que nada de lo calificado cambia. Lo que cambia es lo que se ve y lo que hace: la fila vieja toma el
 * `slug` y el modelo de su equivalente, y en la mesa completa deja de salir repetida (`bandejaDelCaso`).
 *
 * Fundirlas de verdad —repuntar los pasos a la fila de la base y borrar la vieja— sería más limpio, pero es tocar datos
 * de producción que no se ven desde aquí. Queda para cuando se decida con la base delante.
 *
 * Puro: lo leen la página del caso, `casoQuirurgico.ts` y las pruebas.
 */

import { INSTRUMENTAL_BASE } from './instrumental'

/** Sin tildes, en minúsculas y con espacios en vez de signos: «Porta-agujas» y «Portaagujas» se leen igual. */
const normalizar = (texto: string): string =>
  texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const SLUGS_DE_LA_BASE = new Set(INSTRUMENTAL_BASE.map((b) => b.slug))
const BASE_POR_NOMBRE = new Map(INSTRUMENTAL_BASE.map((b) => [normalizar(b.nombre), b.slug]))

/**
 * Lo que dice el nombre, en el orden en que se prueba: gana la primera regla que encaja.
 *
 * El periostótomo de Farabeuf va antes que el separador, y las pinzas de reducción antes que las de disección, por lo
 * mismo que en `categoriaDelInstrumento`: el apellido no basta. «Pinza de reducción» a secas es la de puntas (Weber),
 * que es la que se coge cuando no se dice otra; «Pinza de disección» a secas, la Adson con dientes, que es la que toma
 * la piel, y para lo que la usaban los casos viejos. El «Impactador de clavo» no estaba: la base no traía impactador, y
 * prestarle el martillo habría cambiado lo que hace. Desde P-017 E9 la base lo trae, con su modelo.
 */
const REGLAS: readonly (readonly [RegExp, string])[] = [
  [/periostotomo.*farabeuf|farabeuf.*periostotomo/, 'periostotomo-farabeuf'],
  [/periostotomo|lambotte/, 'periostotomo-lambotte'],
  [/\bfreer\b/, 'elevador-freer'],
  [/pinza.*reduccion.*bola|bola.*reduccion/, 'pinza-reduccion-bola'],
  [/verbrugge/, 'pinza-reduccion-verbrugge'],
  [/pinza.*reduccion|weber|camaron/, 'pinza-reduccion-puntas'],
  [/pinza.*diseccion.*sin dientes/, 'pinza-diseccion-sin-dientes'],
  [/pinza.*diseccion|adson/, 'pinza-diseccion-con-dientes'],
  [/porta ?agujas/, 'portaagujas-mayo-hegar'],
  [/metzenbaum/, 'tijera-metzenbaum'],
  [/tijera.*mayo/, 'tijera-mayo'],
  [/electro ?bisturi/, 'electrobisturi'],
  [/bisturi.*(piel|\b(10|11|20|21|22)\b)/, 'bisturi-piel-n22'],
  [/bisturi/, 'bisturi-profundo-n15'],
  [/hohmann/, 'separador-hohmann'],
  [/separador.*farabeuf|^farabeuf/, 'separador-farabeuf'],
  [/senn ?miller/, 'separador-senn-miller'],
  [/gelpi/, 'separador-gelpi'],
  [/weitlaner/, 'separador-weitlaner'],
  [/beckman/, 'separador-beckman-adson'],
  [/punzon (de entrada|iniciador)/, 'punzon-iniciador'],
  [/guia endomedular|punta de oliva/, 'guia-punta-oliva'],
  [/fresa (flexible|canulada)/, 'fresa-flexible'],
  [/tubo de intercambio/, 'tubo-intercambio'],
  [/dedo reductor/, 'dedo-reductor'],
  [/impactador/, 'impactador-clavo'],
  // El de los tornillos de bloqueo del clavo, que llevan Stardrive (ver `tornillo-bloqueo-clavo-5-0`) de la talla T25: hasta
  // D-439 era el T15, el único de la base, y la fila vieja tomaba el modelo de un destornillador que no calza en el perno.
  [/atornillador de bloqueo/, 'destornillador-stardrive-t25'],
]

/**
 * El `slug` de la base al que equivale un instrumento, o `null` si ya tiene uno de la base o el nombre no dice cuál.
 *
 * Solo para los que no tienen `slug` de la base: uno que ya lo tiene es él mismo, y uno con un `slug` propio que la base
 * no conoce —un instrumento nuevo creado desde el panel— no se toca, porque su autor quiso otra cosa.
 */
export function slugEquivalente(i: { slug?: string | null; nombre?: string | null }): string | null {
  if (i.slug) return null
  const nombre = normalizar(i.nombre ?? '')
  if (!nombre) return null
  return BASE_POR_NOMBRE.get(nombre) ?? REGLAS.find(([regla]) => regla.test(nombre))?.[1] ?? null
}

type Documento = Record<string, unknown>

const comoDocumento = (x: unknown): Documento | null => (x && typeof x === 'object' ? (x as Documento) : null)

/** ¿Trae el documento un modelo con dirección? Una relación que llegó como número no cuenta: no se sabe de dónde bajarlo. */
const tieneModelo = (doc: Documento): boolean => {
  const modelo = comoDocumento(doc.modelo)
  return typeof modelo?.url === 'string' && modelo.url !== ''
}

/** Los documentos de instrumento del caso: los declarados (con la mesa y los compañeros ya puestos) y los de cada paso. */
function instrumentosDelDocumento(documento: Documento): Documento[] {
  const declarados = Array.isArray(documento.instrumental) ? documento.instrumental : []
  const pasos = Array.isArray(documento.pasos) ? documento.pasos : []
  return [...declarados, ...pasos.map((p) => comoDocumento(p)?.instrumento)].flatMap((x) => {
    const doc = comoDocumento(x)
    return doc ? [doc] : []
  })
}

/**
 * Los `slug` de la base que hay que pedir al catálogo para prestar su modelo: los de los instrumentos viejos que no
 * traen modelo y cuyo equivalente no está ya en `aMano` (la mesa completa, que ya los trae a todos).
 */
export function equivalentesQueFaltan(documento: Documento, aMano: readonly Documento[] = []): string[] {
  const yaEstan = new Set(aMano.map((d) => (typeof d.slug === 'string' ? d.slug : '')).filter(Boolean))
  const faltan = new Set<string>()
  for (const doc of instrumentosDelDocumento(documento)) {
    if (tieneModelo(doc)) continue
    const slug = slugEquivalente({ slug: typeof doc.slug === 'string' ? doc.slug : null, nombre: String(doc.nombre ?? '') })
    if (slug && SLUGS_DE_LA_BASE.has(slug) && !yaEstan.has(slug)) faltan.add(slug)
  }
  return [...faltan]
}

/**
 * El documento del caso con cada instrumento viejo vestido de su equivalente: su `slug` va en `__slugEquivalente` (el
 * propio sigue vacío, para que nada lo confunda con la fila de la base) y, si no tenía modelo, el de la base con sus
 * retoques del taller, que apuntan a los nodos de ese mismo modelo. Lo demás —id, nombre, descripción— es el suyo:
 * los pasos lo piden por su `id`, y el residente lo encuentra por el nombre que le puso el caso.
 *
 * `catalogo` son documentos de instrumental poblados (`depth: 2`); un equivalente que no esté ahí deja al instrumento
 * como venía. No muta nada: devuelve copias.
 */
export function conLosModelosDeLaBase(documento: Documento, catalogo: readonly Documento[]): Documento {
  const porSlug = new Map<string, Documento>()
  for (const d of catalogo) if (typeof d.slug === 'string' && d.slug) porSlug.set(d.slug, d)

  const vestir = (x: unknown): unknown => {
    const doc = comoDocumento(x)
    if (!doc) return x
    const slug = slugEquivalente({ slug: typeof doc.slug === 'string' ? doc.slug : null, nombre: String(doc.nombre ?? '') })
    if (!slug) return x
    const base = porSlug.get(slug)
    const prestado = !tieneModelo(doc) && base && tieneModelo(base)
    return {
      ...doc,
      __slugEquivalente: slug,
      ...(prestado ? { modelo: base.modelo, ajustes: doc.ajustes ?? base.ajustes ?? null } : {}),
    }
  }

  const declarados = Array.isArray(documento.instrumental) ? documento.instrumental.map(vestir) : documento.instrumental
  const pasos = Array.isArray(documento.pasos)
    ? documento.pasos.map((p) => {
        const paso = comoDocumento(p)
        return paso ? { ...paso, instrumento: vestir(paso.instrumento) } : p
      })
    : documento.pasos
  return { ...documento, instrumental: declarados, pasos }
}
