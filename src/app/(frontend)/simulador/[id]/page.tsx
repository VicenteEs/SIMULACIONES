import { preload } from 'react-dom'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'
import { obtenerSesion } from '@/lib/sesion'
import { puedeEditar } from '@/lib/guardias'
import { cerradoPorMantencion, puedeVerModulo, type UsuarioSesion } from '@/access/reglas'
import { modulosEnMantencion } from '@/lib/modulosEnMantencion'
import { SinAcceso, ModuloNoDisponible, SinAccesoAlModulo, Miga } from '@/components/Estados'
import { CasoConSuLectura } from '@/components/simulador/CasoConSuLectura'
import { FormularioComentario } from '@/components/FormularioComentario'
import {
  bandejaDelDocumento,
  casoParaLaConsola,
  companerosQueFaltan,
  conCompanerosDeLaPlaca,
  conTodaLaMesa,
} from '@/lib/casoQuirurgico'
import { traerCompanerosDeLaPlaca, traerInstrumentosPorSlug } from '@/lib/companerosDeLaPlaca'
import { conLosModelosDeLaBase, equivalentesQueFaltan } from '@/lib/equivalenteEnLaBase'
import { traerTodaLaMesa } from '@/lib/mesaCompleta'
import { lecturasDelResidente } from '@/lib/lecturas'
import { recorridoGuardado } from '@/lib/progresoDelSimulador'
import { avanceDeLaFila } from '@/lib/avanceDelCaso'
import { Rico } from '@/components/Rico'
import { GuiaDeLaConsola } from '@/components/simulador/GuiaDeLaConsola'
import { tituloDeLaFicha } from '@/lib/tituloDeLaFicha'
import { puntoPegado } from '@/lib/tipografia'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return tituloDeLaFicha('cirugias', (await params).id)
}

export default async function CirugiaSimulada({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { activo, usuarioEfectivo, usuario, rolReal, simulando } = await obtenerSesion()
  if (!activo) return <SinAcceso titulo="Simulador quirúrgico" />

  // Antes del `findByID`, y con el usuario efectivo que va a él: su `.catch`
  // convierte en `notFound()` también el `Forbidden` de la regla de lectura, y
  // quien no tiene el módulo leía «Esta ficha ya no está» sobre un caso
  // publicado. El porqué entero, en la cabecera de `SinAccesoAlModulo`.
  // Un módulo en mantención se le cierra al residente con su propia pantalla (D-156).
  const enMantencion = await modulosEnMantencion()
  if (!puedeVerModulo(usuarioEfectivo as UsuarioSesion | null, 'cirugias', enMantencion)) {
    return cerradoPorMantencion(usuarioEfectivo as UsuarioSesion | null, 'cirugias', enMantencion) ? (
      <ModuloNoDisponible titulo="Simulador quirúrgico" />
    ) : (
      <SinAccesoAlModulo titulo="Simulador quirúrgico" />
    )
  }

  const payload = await getPayload({ config })
  const cirugia = await payload
    .findByID({
      collection: 'cirugias',
      id,
      overrideAccess: false,
      user: usuarioEfectivo as never,
      // Profundidad 2: el paso trae su instrumento y su fase ya poblados, y el
      // caso trae su modelo con la dirección del archivo. Con profundidad 1 el
      // instrumento llegaría como número y la bandeja saldría vacía.
      depth: 2,
    })
    .catch(() => null)
  if (!cirugia) notFound()

  // «No encuentro los tornillos» (P-003 E6): con una placa en la bandeja se traen sus compañeros —tornillos, brocas,
  // medidor, destornillador— aunque el caso no los declare, marcados «para esta placa». Si el catálogo no responde, la
  // bandeja queda como estaba: es una ayuda, no una condición para abrir el caso.
  const documentoDelCaso = cirugia as unknown as Record<string, unknown>
  const companeros = await traerCompanerosDeLaPlaca(payload, usuarioEfectivo, companerosQueFaltan(documentoDelCaso))
  // Y la mesa completa (P-004 E3): un caso que no armó su bandeja la tiene con todo el instrumental, sin que el editor haya
  // tenido que ir metiéndolo. Uno con «Solo lo que elijo» conserva la suya y no consulta el catálogo.
  const mesa = bandejaDelDocumento(documentoDelCaso) === 'completa' ? await traerTodaLaMesa(payload, usuarioEfectivo) : []
  const conLaMesa = conTodaLaMesa(conCompanerosDeLaPlaca(documentoDelCaso, companeros), mesa)
  // Los instrumentos viejos, sin `slug` ni modelo, toman los de su equivalente de la base (D-428): la «Pinza de
  // reducción» del primer catálogo se veía «no disponible» al lado de la de puntas. Con la mesa completa el equivalente
  // ya viene en ella; si no, se pide aquí, que es una consulta y solo cuando hace falta.
  const equivalentes = await traerInstrumentosPorSlug(payload, usuarioEfectivo, equivalentesQueFaltan(conLaMesa, mesa))
  const caso = casoParaLaConsola(conLosModelosDeLaBase(conLaMesa, [...mesa, ...companeros, ...equivalentes]))

  // El modelo se pide con la página (D-486). Lo pedía el lienzo, que no existe hasta que baja y arranca el programa: con la
  // conexión de un hospital eran más de un segundo de línea vacía antes de empezar con lo que más pesa. `crossOrigin`
  // anónimo es como lo pide después `fetch`; con otro valor el navegador no reconoce el que ya trajo y lo baja dos veces.
  if (caso.modeloUrl) preload(caso.modeloUrl, { as: 'fetch', crossOrigin: 'anonymous' })

  // La casilla de «leída» tiene que nacer sabiendo si ya lo está, y
  // `RastreadorActividad` es de cliente: no puede consultarlo él. Sin esto la
  // casilla aparece en blanco en cada carga y el residente vuelve a marcar lo
  // que ya había marcado.
  //
  // De la misma fila sale el recorrido guardado del simulador —puntaje y
  // complicaciones—, y por el mismo motivo: `ConsolaQuirurgica` corre en el
  // navegador y no puede preguntarlo. Es una consulta y no dos: los tres campos
  // viven en esta misma fila (`src/collections/Actividad.ts`), y `depth: 0` no
  // se lleva por delante la lista de complicaciones, que es un `array` del
  // documento y no una relación.
  //
  // La pregunta es la misma en los cinco módulos y vive en `src/lib/lecturas.ts`
  // —antes era una copia literal por página—, que explica también por qué no
  // lanza: el caso se enseña igual con la tabla de actividad caída, sin casilla
  // marcada y sin recorrido anterior.
  const lecturas = await lecturasDelResidente(payload, usuarioEfectivo, 'cirugias', [id])
  const registroDeLectura = lecturas.registro(id)

  return (
    <main>
      <Miga href="/simulador" texto="Simulador" />
      {/* La casilla y la consola van juntas en `CasoConSuLectura` porque desde
          que terminar el caso lo marca como leído las dos escriben la misma
          marca, y la casilla tiene que enterarse sin recargar: su cabecera
          explica por qué no se resuelve desde aquí.

          `documentoId` es lo que le da a la consola dónde escribir, y
          `recorridoGuardado` lo que le devuelve lo de la vez anterior. Sin los
          dos, el puntaje y las complicaciones vuelven a ser estado local que
          muere con la pestaña, que es de donde se viene. */}
      <CasoConSuLectura
        caso={caso}
        documentoId={id}
        completadoInicial={lecturas.leida(id)}
        cirujano={typeof (usuarioEfectivo as { nombre?: unknown } | null)?.nombre === 'string' ? (usuarioEfectivo as { nombre: string }).nombre : ''}
        recorridoGuardado={recorridoGuardado(registroDeLectura)}
        avanceGuardado={avanceDeLaFila(registroDeLectura, caso.pasos.length)}
        // Guardar la resolución de referencia (D-373): quien edita el simulador, con el rol real y no en la vista
        // previa, que tiene que enseñar lo que ve el residente y nada más. Las mismas preguntas que la guardia de la
        // acción (`exigirEdicionDe('cirugias')`), para que el botón no se ofrezca a quien lo va a ver fallar.
        puedeGrabarLaReferencia={
          !simulando && !!usuario && (rolReal === 'admin' || rolReal === 'editor') && puedeEditar(usuario, 'cirugias')
        }
      >
        {/* El título y el resumen van dentro para que la casilla de «leída»
            se siente a su lado, en la cabecera del caso. */}
        <h1>{puntoPegado(caso.nombre)}</h1>
        <Rico valor={cirugia.resumen} className="entrada" />
      </CasoConSuLectura>

      {/* Las tres llamadas de Penpot, la primera vez (D-237). Fuera de la
          consola y no dentro: su cabecera explica por qué. */}
      <GuiaDeLaConsola />

      <FormularioComentario
        coleccion="cirugias"
        documentoId={id}
        label="¿Sugerencia o corrección sobre este caso? Comentar"
      />
    </main>
  )
}
