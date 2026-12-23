'use server'

import { getPayload, type Payload } from 'payload'
import config from '@payload-config'
import { MODULOS } from '@/app/(frontend)/admin-panel/modulos'
import { puedeVerModulo, type UsuarioSesion } from '@/access/reglas'
import type { EntradaDelIndice } from '@/lib/buscadorGeneral'
import { codigoDelCaso, nombreDeRelacion } from '@/lib/casoQuirurgico'
import { segmentoDeLaPlataforma } from '@/lib/clasificacionAO'
import { TOPE_DEL_LISTADO } from '@/lib/listadosDeModulo'
import { modulosEnMantencion } from '@/lib/modulosEnMantencion'
import { obtenerSesion } from '@/lib/sesion'

type Fila = Record<string, unknown>
type SlugDeModulo = (typeof MODULOS)[number]['slug']

const texto = (valor: unknown): string => (typeof valor === 'string' ? valor.trim() : '')
const unidos = (...partes: unknown[]): string => partes.map(texto).filter(Boolean).join(' · ')

/**
 * Qué se lee de cada módulo y qué se enseña de ello: los mismos campos que su listado, que son los que ya se ven sin
 * abrir la ficha. Los textos no: buscar «rodilla» en el cuerpo devolvería media plataforma por una mención de paso.
 */
const LECTURA: Record<
  SlugDeModulo,
  { select: Record<string, unknown>; orden: string; entrada: (fila: Fila) => Pick<EntradaDelIndice, 'titulo' | 'detalle' | 'codigo'> }
> = {
  patologias: {
    select: { nombre: true, subtitulo: true, segmento: true, codigo: true, _status: true },
    orden: 'nombre',
    entrada: (f) => ({
      titulo: texto(f.nombre),
      detalle: unidos(nombreDeRelacion(f.segmento, 'nombre'), f.subtitulo),
      codigo: texto(f.codigo),
    }),
  },
  maniobras: {
    select: { nombre: true, evalua: true, segmento: true, _status: true },
    orden: 'nombre',
    entrada: (f) => ({
      titulo: texto(f.nombre),
      detalle: unidos(nombreDeRelacion(f.segmento, 'nombre'), f.evalua),
      codigo: '',
    }),
  },
  'casos-ao': {
    select: { titulo: true, codigo: true, tratamiento: true, _status: true },
    orden: 'titulo',
    entrada: (f) => ({
      titulo: texto(f.titulo),
      detalle: unidos(segmentoDeLaPlataforma(f.codigo), f.tratamiento),
      codigo: texto(f.codigo),
    }),
  },
  cirugias: {
    select: { nombre: true, codigo: true, hueso: true, clasificacion: true, _status: true },
    orden: 'nombre',
    entrada: (f) => ({
      titulo: texto(f.nombre),
      detalle: texto(nombreDeRelacion(f.hueso, 'nombre')),
      codigo: codigoDelCaso(f) ?? '',
    }),
  },
  'estudios-ia': {
    select: { nombre: true, codigo: true, _status: true },
    orden: 'nombre',
    entrada: (f) => ({ titulo: texto(f.nombre), detalle: '', codigo: texto(f.codigo) }),
  },
}

async function leerModulo(payload: Payload, slug: SlugDeModulo, usuario: unknown) {
  const { select, orden, entrada } = LECTURA[slug]
  const r = await payload.find({
    collection: slug,
    overrideAccess: false,
    user: usuario as never,
    limit: TOPE_DEL_LISTADO,
    depth: 1,
    select: select as never,
    // De cada relación, solo lo que se escribe: sin esto viajaría el segmento entero dentro de cada patología.
    populate: {
      segmentos: { nombre: true },
      'huesos-ao': { nombre: true, codigo: true },
      'clasificaciones-ao': { nombre: true, codigo: true },
    } as never,
    sort: orden,
  })
  const entradas = (r.docs as unknown as Fila[]).map((fila) => ({
    modulo: slug as string,
    id: String(fila.id),
    ...entrada(fila),
    borrador: fila._status === 'draft',
  }))
  return { entradas: entradas.filter((e) => e.titulo), completo: r.docs.length >= r.totalDocs }
}

export type RespuestaDelIndice =
  | { ok: true; indice: EntradaDelIndice[]; completo: boolean }
  | { ok: false; motivo: 'sin-sesion' | 'fallo' }

/**
 * El índice del buscador general (D-503): título, código y segmento de lo que esta cuenta puede leer en los módulos que ve.
 *
 * Con el usuario efectivo y la regla de lectura puesta, como los listados: a un residente no le llegan borradores ni
 * módulos que no tiene, y a quien mira «como residente», tampoco. No recibe lo que se busca: se busca en el navegador.
 *
 * Devuelve el fallo en vez de lanzarlo porque en producción Next cambia el mensaje de lo que lanza una acción por uno
 * genérico, y la caja no podría distinguir una sesión caducada de una base que no contesta.
 */
export async function indiceDelBuscador(): Promise<RespuestaDelIndice> {
  try {
    const { activo, usuarioEfectivo } = await obtenerSesion()
    if (!activo) return { ok: false, motivo: 'sin-sesion' }
    const enMantencion = await modulosEnMantencion()
    const visibles = MODULOS.filter((m) => puedeVerModulo(usuarioEfectivo as UsuarioSesion | null, m.slug, enMantencion))
    const payload = await getPayload({ config })
    const porModulo = await Promise.all(visibles.map((m) => leerModulo(payload, m.slug, usuarioEfectivo)))
    return { ok: true, indice: porModulo.flatMap((m) => m.entradas), completo: porModulo.every((m) => m.completo) }
  } catch (error) {
    console.error('[buscador] no se pudo leer el índice:', error)
    return { ok: false, motivo: 'fallo' }
  }
}
