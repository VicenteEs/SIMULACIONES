'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import {
  ConsolaQuirurgica,
  type VistaDelEnsayo,
} from '@/components/simulador/ConsolaQuirurgica'
import type { MandoDelLienzo } from '@/components/simulador/LienzoQuirurgico'
import { listarInstrumental } from '@/app/(frontend)/acciones/instrumental'
import { reexportarConEstructurasSeparadas } from '@/app/(frontend)/acciones/atlas'
import { useConfirmar } from '@/components/ui/Confirmar'
import type { Campo } from '@/admin/esquema'
import { casoDesdeElFormulario, type InstrumentoParaElEditor } from '@/lib/casoQuirurgico'
import { encuadreDelGrupo, grupoDelEncuadre } from '@/lib/encuadreDelPaso'
import { medidaDeLaZona, panoDelCaso, zonaParaElCaso } from '@/lib/campoQuirurgico'
import {
  agregarPieza,
  cambiarRolDePieza,
  desplazamientoEnMilimetros,
  hayFragmento,
  piezasHuerfanas,
  propuestasDelModelo,
  quitarPieza,
  rellenarDesdeElModelo,
  repararPiezasConElModelo,
  type PiezaEnEdicion,
  type RolDePieza,
} from '@/lib/piezasDelCaso'
import { CLAVE_DE_FILA, claveEstable, nuevaClave } from '@/admin/identidadDeBloques'
import { PanelDeGrabacion, useGrabadoraDelPaso } from './GrabadoraDelPaso'
import { FilaDeCampos, valoresPorOmision, type Relaciones } from './Campos'
import { transformacionValida, yaEstaEnSuSitio, type ResultadoDeLaReduccion, type TransformacionRigida } from '@/lib/reduccionAutomatica'
import { PasosEntreCirugias } from './PasosEntreCirugias'
import { claveDelPasoDelEditor, guardarPasoDelEditor, leerPasoDelEditor } from '@/lib/ensayoDelEditor'
import { sinCorte } from '@/lib/sinCorte'

/**
 * El editor de un caso quirúrgico: la consola del residente con el panel de
 * edición encima (D-166).
 *
 * Antes el autor escribía los pasos en un formulario y, para ver cómo quedaban,
 * tenía que guardar y abrir el simulador en otra pestaña. Ahora escribe sobre la
 * propia consola: lo que cambia en el panel cambia en el lienzo, en las medidas,
 * en la bandeja y en el texto que lee el residente, y «Probar este paso» dice si
 * el gesto que se acaba de hacer pasaría con las tolerancias que se acaban de
 * escribir.
 *
 * No hay un segundo lienzo ni una segunda lista de pasos: el panel escribe en
 * los mismos valores del formulario que el resto de la ficha, y la consola se
 * rehace de ellos con `casoDesdeElFormulario`, la misma traducción que usa la
 * página del residente. Guardar, publicar, revisar y recuperar copias siguen
 * siendo del formulario de siempre.
 */

type Fila = Record<string, unknown>

/** Qué campos del paso importan según lo que se evalúa; el resto se esconde. */
const CAMPOS_DEL_OBJETIVO: Record<string, string[]> = {
  instrumento: [],
  trazo: ['trazoMinimo', 'trazoMaximo'],
  reduccion: [
    'toleranciaDesplazamiento',
    'toleranciaDiastasis',
    'toleranciaAngulacion',
    // Los topes por plano y la técnica que los pone (D-305).
    'tecnicaDeReduccion',
    'toleranciaCoronal',
    'toleranciaSagital',
    'toleranciaRotacion',
    'toleranciaAcortamiento',
  ],
  fuerza: ['fuerzaMinima', 'fuerzaMaxima'],
  perforacion: ['calibreBroca', 'anguloMinimo', 'anguloMaximo', 'exigeBicortical'],
  fijacion: ['tornillosMinimos', 'tornillosPorFragmento', 'exigeBicortical', 'exigeCompresion'],
  planos: ['musculoDelPlano', 'accionDelPlano'],
}
const TODOS_LOS_RANGOS = Object.values(CAMPOS_DEL_OBJETIVO).flat()

const ROLES: { valor: RolDePieza; etiqueta: string }[] = [
  { valor: 'piel', etiqueta: 'Piel' },
  { valor: 'fascia', etiqueta: 'Fascia' },
  { valor: 'musculo', etiqueta: 'Músculo' },
  { valor: 'vaso', etiqueta: 'Vaso' },
  { valor: 'nervio', etiqueta: 'Nervio' },
  { valor: 'hueso', etiqueta: 'Hueso fijo' },
  { valor: 'fragmento', etiqueta: 'Fragmento móvil' },
  { valor: 'implante', etiqueta: 'Implante' },
]

/** El identificador de una relación, venga como número, texto u objeto poblado. */
const idDelModelo = (v: unknown): string =>
  typeof v === 'object' && v !== null ? String((v as { id?: unknown }).id ?? '') : String(v ?? '')

const esNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const redondear = (n: number) => Math.round(n * 10) / 10

export function EditorDelSimulador({
  campos,
  valores,
  alCambiar,
  relaciones,
  alRecargarRelacion,
  documentoId,
}: {
  /** Los campos de la sección, tal cual los declara el esquema. */
  campos: Campo[]
  valores: Fila
  alCambiar: (nombre: string, valor: unknown) => void
  relaciones: Relaciones
  alRecargarRelacion?: (coleccion: string) => void
  documentoId: string | null
}) {
  const confirmar = useConfirmar()
  const mando = useRef<MandoDelLienzo | null>(null)
  // El paso en que se estaba sobrevive a que el editor se vuelva a montar (guardar un caso nuevo por primera
  // vez cambia de página): ver `ensayoDelEditor.ts`. La clave es el modelo y no la ficha, que es lo que cambia.
  const claveDelPaso = claveDelPasoDelEditor(idDelModelo(valores.modelo))
  const [indice, setIndice] = useState(() => leerPasoDelEditor(claveDelPaso) ?? 0)
  const [pestana, setPestana] = useState<'paso' | 'piezas' | 'pano' | 'caso'>('paso')
  const [instrumentos, setInstrumentos] = useState<InstrumentoParaElEditor[]>([])
  const [errorDeInstrumentos, setErrorDeInstrumentos] = useState<string | null>(null)
  const [clasicoAbierto, setClasicoAbierto] = useState(false)
  // Lo que el editor rehizo solo al cambiar de modelo (D-169), con lo de antes
  // para poder devolverlo. El modelo para el que ya se miró vive en una ref: es
  // una decisión por modelo, y si el autor quita piezas a mano después no se
  // las vuelve a poner.
  // «Volver a exportar con estructuras separadas» (P-003 E9): trabajando, o el motivo si no se pudo.
  const [reexportando, setReexportando] = useState(false)
  const [errorAlReexportar, setErrorAlReexportar] = useState<string | null>(null)
  const [reparacion, setReparacion] = useState<{
    texto: string
    antes: { piezas: PiezaEnEdicion[]; pasos: Fila[] }
  } | null>(null)
  const reparadoPara = useRef<string | null>(null)
  // El modelo con el que se abrió el editor: distinguir «se abrió un caso ya
  // guardado» de «el autor acaba de elegir otro modelo» decide cuánto se toca.
  // Por el identificador del campo y no por la dirección: la dirección depende de
  // que las opciones de la relación ya hayan llegado.
  const [modeloAlAbrir] = useState(() => idDelModelo(valores.modelo))

  // El catálogo entero con sus modelos: es lo que la bandeja del editor enseña.
  useEffect(() => {
    let vivo = true
    void sinCorte(listarInstrumental()).then((r) => {
      if (!vivo) return
      if (!r.exito || !r.datos) {
        setErrorDeInstrumentos(r.mensaje ?? 'No se pudo leer el instrumental.')
        return
      }
      setInstrumentos(
        r.datos.map((i) => ({
          id: i.id,
          nombre: i.nombre,
          slug: i.slug,
          icono: i.icono,
          descripcion: i.descripcion,
          categoria: i.categoria,
          modeloUrl: i.modelo?.url ?? null,
          ajustes: i.ajustes,
        })),
      )
    })
    return () => {
      vivo = false
    }
  }, [])

  const campoDePasos = campos.find((c) => c.nombre === 'pasos' && c.tipo === 'lista')
  const camposDelPaso = campoDePasos && campoDePasos.tipo === 'lista' ? campoDePasos.campos : []
  // El paño tiene pestaña propia (P-014 E6): su ventana se ajusta sobre el lienzo, y eso no cabe entre los campos
  // de «El caso». Con la consola sin montar —falta el modelo o no hay pasos— no hay pestañas, y entonces sí va con ellos.
  const campoDelPano = campos.find((c) => c.nombre === 'pano' && c.tipo === 'grupo')
  const camposDelCaso = campos.filter((c) => c.nombre !== 'pasos' && c.nombre !== 'piezas')
  const camposDelCasoSinElPano = camposDelCaso.filter((c) => c !== campoDelPano)
  const pano = (valores.pano ?? {}) as Fila

  const pasos = useMemo(
    () => (Array.isArray(valores.pasos) ? (valores.pasos as Fila[]) : []),
    [valores.pasos],
  )
  const piezas = useMemo(
    () => (Array.isArray(valores.piezas) ? (valores.piezas as PiezaEnEdicion[]) : []),
    [valores.piezas],
  )
  const indiceVigente = Math.min(indice, Math.max(0, pasos.length - 1))
  const pasoActual = pasos[indiceVigente]
  useEffect(() => {
    guardarPasoDelEditor(claveDelPaso, indiceVigente)
  }, [claveDelPaso, indiceVigente])

  const caso = useMemo(
    () =>
      casoDesdeElFormulario(valores, {
        opciones: relaciones,
        instrumentos,
      }),
    [valores, relaciones, instrumentos],
  )

  // ------------------------------------------------------------ los pasos
  const escribirPasos = useCallback((nuevos: Fila[]) => alCambiar('pasos', nuevos), [alCambiar])

  const cambiarDelPaso = (nombre: string, valor: unknown) =>
    escribirPasos(pasos.map((p, i) => (i === indiceVigente ? { ...p, [nombre]: valor } : p)))

  const escribirVariosDelPaso = (cambios: Fila) =>
    escribirPasos(pasos.map((p, i) => (i === indiceVigente ? { ...p, ...cambios } : p)))

  // La grabación de la demostración (P-013, pedido 11) termina de subir segundos o minutos después de pulsar, y para
  // entonces puede estar abierto otro paso, o haberse escrito en este: se escribe sobre los pasos de ese momento, y en
  // el paso por su clave, no en el abierto. Es lo que hace `escritorPorClave` con los bloques, por la misma razón.
  const pasosVigentes = useRef({ pasos, escribirPasos })
  useEffect(() => {
    pasosVigentes.current = { pasos, escribirPasos }
  }, [pasos, escribirPasos])
  const escribirEnElPaso = useCallback((clave: string, cambios: Fila) => {
    const { pasos: ahora, escribirPasos: escribir } = pasosVigentes.current
    const i = ahora.findIndex((p) => claveEstable(p) === clave)
    if (i < 0) return false
    escribir(ahora.map((p, j) => (j === i ? { ...p, ...cambios } : p)))
    return true
  }, [])
  const grabadora = useGrabadoraDelPaso(mando)

  const anadirPaso = () => {
    const nuevo = { ...valoresPorOmision(camposDelPaso), [CLAVE_DE_FILA]: nuevaClave() }
    escribirPasos([...pasos, nuevo])
    setIndice(pasos.length)
    setPestana('paso')
  }

  const moverPaso = (direccion: -1 | 1) => {
    const destino = indiceVigente + direccion
    if (destino < 0 || destino >= pasos.length) return
    const copia = [...pasos]
    const [movido] = copia.splice(indiceVigente, 1)
    copia.splice(destino, 0, movido)
    escribirPasos(copia)
    setIndice(destino)
  }

  const quitarPaso = async () => {
    if (!pasoActual) return
    const si = await confirmar({
      titulo: `¿Quitar el paso ${indiceVigente + 1}?`,
      mensaje: 'Se pierde lo que tenga escrito.',
      confirmar: 'Quitar paso',
      peligro: true,
    })
    if (!si) return
    escribirPasos(pasos.filter((_, i) => i !== indiceVigente))
    setIndice(Math.max(0, indiceVigente - 1))
  }

  // ------------------------------------------------------- la bandeja
  const idsDeLaBandeja = (): string[] =>
    (Array.isArray(valores.instrumental) ? (valores.instrumental as unknown[]) : []).map((v) =>
      typeof v === 'object' && v !== null ? String((v as { id?: unknown }).id) : String(v),
    )

  const alternarEnLaBandeja = (id: string) => {
    // Con la mesa completa todo está en la bandeja (P-004 E3): quitar uno la deja en «Solo lo que elijo» con todos los
    // demás, que es lo que dice quitar un instrumento de la mesa.
    if (valores.bandeja !== 'acotada') {
      alCambiar('instrumental', instrumentos.filter((i) => i.id !== id).map((i) => i.id))
      alCambiar('bandeja', 'acotada')
      return
    }
    const actuales = idsDeLaBandeja()
    alCambiar('instrumental', actuales.includes(id) ? actuales.filter((x) => x !== id) : [...actuales, id])
  }

  // ------------------------------------------------------- las piezas
  const escalaMm = esNumero(valores.milimetrosPorUnidad) && valores.milimetrosPorUnidad > 0 ? valores.milimetrosPorUnidad : 1000

  const sinPasos = pasos.length === 0
  const sinModelo = !caso.modeloUrl

  if (sinModelo || sinPasos) {
    return (
      <div className="editor-simulador editor-simulador-vacio">
        <div className="editor-simulador-aviso" role="status">
          <strong>
            {sinModelo ? 'Falta elegir el modelo 3D del caso.' : 'Este caso todavía no tiene pasos.'}
          </strong>
          <p>
            {sinModelo
              ? 'Elija abajo el modelo 3D: en cuanto lo haga, aparece aquí la consola tal como la ve el residente, y los pasos se escriben sobre ella.'
              : 'Añada el primero y se abre la consola: desde ahí se escriben todos los demás.'}
          </p>
          {!sinModelo ? (
            <button type="button" className="admin-btn admin-btn-primary" onClick={anadirPaso}>
              <Plus size={16} aria-hidden /> Añadir el primer paso
            </button>
          ) : null}
          {errorDeInstrumentos ? <p className="campo-error">{errorDeInstrumentos}</p> : null}
        </div>
        <FilaDeCampos
          campos={camposDelCaso}
          valores={valores}
          alCambiar={alCambiar}
          relaciones={relaciones}
          alRecargarRelacion={alRecargarRelacion}
        />
      </div>
    )
  }

  const camposVisiblesDelPaso = (): Campo[] => {
    const objetivo = typeof pasoActual?.objetivo === 'string' ? pasoActual.objetivo : 'instrumento'
    const delObjetivo = CAMPOS_DEL_OBJETIVO[objetivo] ?? []
    return camposDelPaso.filter((c) => {
      if (!TODOS_LOS_RANGOS.includes(c.nombre)) return true
      // Un rango que no toca a este objetivo se esconde, salvo que ya tenga un
      // valor: escondido y lleno, el servidor lo rechazaría (`exigeAlguno` /
      // `prohibeAlguno`) y nadie sabría dónde está.
      return delObjetivo.includes(c.nombre) || esNumero(pasoActual?.[c.nombre]) || (typeof pasoActual?.[c.nombre] === 'string' && pasoActual[c.nombre] !== '')
    })
  }

  /**
   * Si el modelo cambió y el caso se quedó hablando del anterior, lo rehace solo.
   *
   * El aviso de la consola decía «Rellenar desde el modelo lo arregla», y era
   * cierto, pero quien elige otro modelo no tendría por qué saber que le toca
   * hacer ese arreglo: el editor lo hace y lo cuenta, con un «Deshacer» por si
   * el autor sí quería lo que tenía (`repararPiezasConElModelo`).
   */
  const repararAlCambiarDeModelo = (vivo: VistaDelEnsayo) => {
    if (!vivo.modeloCargado || !caso.modeloUrl || reparadoPara.current === caso.modeloUrl) return
    reparadoPara.current = caso.modeloUrl
    const cambioDeModelo = idDelModelo(valores.modelo) !== modeloAlAbrir
    const muestraDe = (p: Fila): string[] | null =>
      Array.isArray(p.muestra)
        ? (p.muestra as Fila[]).map((m) => (typeof m.nodo === 'string' ? m.nodo : '')).filter(Boolean)
        : null
    const r = repararPiezasConElModelo(
      piezas,
      pasos.map(muestraDe),
      propuestasDelModelo(vivo.datosDeLosNodos),
      vivo.nodosDelArchivo,
      cambioDeModelo,
    )
    if (!r) return
    const pasosNuevos = pasos.map((p, i) => {
      const muestra = r.muestraPorPaso[i]
      if (!muestra || !Array.isArray(p.muestra)) return p
      return { ...p, muestra: muestra.map((nodo) => ({ nodo, [CLAVE_DE_FILA]: nuevaClave() })) }
    })
    alCambiar('piezas', r.piezas)
    alCambiar('pasos', pasosNuevos)
    setReparacion({
        antes: { piezas, pasos },
        texto:
          `${r.quitadas.length === 1 ? 'Una pieza del caso era de otro archivo y se quitó' : `${r.quitadas.length} piezas del caso eran de otro archivo y se quitaron`}: ahora son las ${r.piezas.length} de este modelo. ` +
          (r.perdidos.length > 0
            ? `Un paso enseñaba ${r.perdidos.join(', ')} y este modelo no lo trae: revise lo que muestra. `
            : 'Lo que cada paso enseñaba pasó al modelo por su papel. ') +
          (hayFragmento(r.piezas) ? '' : 'Falta marcar cuál es el fragmento móvil, en «Piezas».'),
    })
  }

  /**
   * Crea un modelo nuevo desde la misma preparación con cada estructura como objeto propio y lo pone en el caso. El
   * viejo no se borra. El caso solo puede enseñar el modelo nuevo cuando la lista de modelos está al día, de ahí
   * `alRecargarRelacion`: lo escrito en el formulario se conserva, porque el componente no se desmonta.
   */
  const reexportarSeparado = async () => {
    setReexportando(true)
    setErrorAlReexportar(null)
    const r = await sinCorte(reexportarConEstructurasSeparadas(idDelModelo(valores.modelo)))
    setReexportando(false)
    if (!r.exito || !r.datos) {
      setErrorAlReexportar(r.mensaje ?? 'No se pudo volver a exportar.')
      return
    }
    const id = Number(r.datos.id)
    // La lista de modelos del desplegable se pidió al abrir la página y no trae el recién creado: sin pedirla de nuevo
    // el caso no encuentra su dirección y el editor dice «Falta elegir el modelo 3D».
    alRecargarRelacion?.('modelos-3d')
    alCambiar('modelo', Number.isFinite(id) ? id : r.datos.id)
  }

  const panel = (vivo: VistaDelEnsayo) => (
    <>
      <AlTenerElModelo vivo={vivo} hacer={repararAlCambiarDeModelo} />
      {vivo.modeloCargado &&
      vivo.datosDeLosNodos.length > 0 &&
      // Un objeto fundido por sistema trae `sistema` pero ningún `nombreOriginal` (solo lo llevan las piezas sueltas):
      // es la marca de un modelo del atlas exportado como antes. Uno de Blender no trae `sistema` y no se reexporta.
      vivo.datosDeLosNodos.some((d) => {
        const x = d.datos as { sistema?: unknown; nombreOriginal?: unknown } | null
        return typeof x?.sistema === 'string' && typeof x?.nombreOriginal !== 'string'
      }) ? (
        <div className="editor-simulador-alerta" role="status">
          <strong>Este modelo agrupa las estructuras por sistema.</strong>
          <p>
            Con «Seleccionar estructura» no se puede pinchar un músculo suelto. Volver a exportar crea un modelo nuevo desde la misma
            preparación, con cada estructura por separado, y lo pone en este caso; el modelo de ahora no se borra y las
            piezas del caso se rehacen solas (hay «Deshacer»).
          </p>
          <div className="editor-simulador-capturas-botones">
            <button type="button" className="consola-boton" disabled={reexportando} onClick={() => void reexportarSeparado()}>
              {reexportando ? 'Exportando…' : 'Volver a exportar con estructuras separadas'}
            </button>
          </div>
          {errorAlReexportar ? <p className="campo-error">{errorAlReexportar}</p> : null}
        </div>
      ) : null}
      {reparacion ? (
        <div className="editor-simulador-alerta" role="status">
          <strong>Se cambió de modelo y las piezas se rehicieron solas.</strong>
          <p>{reparacion.texto}</p>
          <div className="editor-simulador-capturas-botones">
            <button
              type="button"
              className="consola-boton"
              onClick={() => {
                alCambiar('piezas', reparacion.antes.piezas)
                alCambiar('pasos', reparacion.antes.pasos)
                setReparacion(null)
              }}
            >
              Deshacer
            </button>
            <button type="button" className="consola-boton" onClick={() => setReparacion(null)}>
              Entendido
            </button>
          </div>
        </div>
      ) : null}
      <div className="editor-simulador-pestanas" role="tablist" aria-label="Qué se edita">
        {(
          [
            ['paso', `Paso ${indiceVigente + 1}`],
            ['piezas', 'Piezas'],
            ...(campoDelPano ? ([['pano', 'Paño']] as const) : []),
            ['caso', 'El caso'],
          ] as const
        ).map(([valor, etiqueta]) => (
          <button
            key={valor}
            type="button"
            role="tab"
            aria-selected={pestana === valor}
            className={`editor-simulador-pestana${pestana === valor ? ' activa' : ''}`}
            onClick={() => setPestana(valor)}
          >
            {etiqueta}
          </button>
        ))}
      </div>

      {pestana === 'paso' && pasoActual ? (
        <div className="editor-simulador-cuerpo" role="tabpanel">
          {/* La clave por paso importa por los editores de texto enriquecido: TipTap guarda su contenido dentro
              y no lo relee cuando solo cambia el valor, así que al pasar del paso 1 al 2 «Qué se hace» seguía
              enseñando el texto del 1 (y escribir ahí lo mezclaba). Con la clave se monta un editor nuevo. */}
          <FilaDeCampos
            key={String(pasoActual.id ?? indiceVigente)}
            campos={camposVisiblesDelPaso()}
            valores={pasoActual}
            alCambiar={cambiarDelPaso}
            relaciones={relaciones}
            alRecargarRelacion={alRecargarRelacion}
          />
          <CapturasDelPaso
            paso={pasoActual}
            vivo={vivo}
            mando={mando}
            escribir={escribirVariosDelPaso}
          />
          <PanelDeGrabacion
            grabadora={grabadora}
            paso={pasoActual}
            numero={indiceVigente + 1}
            escribirEnElPaso={escribirEnElPaso}
          />
        </div>
      ) : null}

      {pestana === 'piezas' ? (
        <div className="editor-simulador-cuerpo" role="tabpanel">
          <PanelDePiezas
            piezas={piezas}
            vivo={vivo}
            mando={mando}
            escalaMm={escalaMm}
            desplazamiento={(valores.desplazamientoInicial ?? {}) as Fila}
            alCambiarPiezas={(nuevas) => alCambiar('piezas', nuevas)}
            alCambiarDesplazamiento={(nuevo) =>
              alCambiar('desplazamientoInicial', { ...(valores.desplazamientoInicial as Fila), ...nuevo })
            }
          />
        </div>
      ) : null}

      {pestana === 'pano' && campoDelPano?.tipo === 'grupo' ? (
        <div className="editor-simulador-cuerpo" role="tabpanel">
          <PanelDelPano
            campos={campoDelPano.campos}
            pano={pano}
            vivo={vivo}
            relaciones={relaciones}
            alCambiar={(nombre, valor) => alCambiar('pano', { ...pano, [nombre]: valor })}
          />
        </div>
      ) : null}

      {pestana === 'caso' ? (
        <div className="editor-simulador-cuerpo" role="tabpanel">
          <FilaDeCampos
            campos={camposDelCasoSinElPano}
            valores={valores}
            alCambiar={alCambiar}
            relaciones={relaciones}
            alRecargarRelacion={alRecargarRelacion}
          />
        </div>
      ) : null}
    </>
  )

  return (
    <div className="editor-simulador">
      <ConsolaQuirurgica
        // Con otro modelo se rehace entera: el lienzo ya lo hace solo, pero el
        // estado de la consola —capas, avisos, ensayo— era del modelo anterior.
        key={caso.modeloUrl}
        caso={caso}
        documentoId={documentoId ?? ''}
        alMarcarComoLeido={() => {}}
        mandoRef={mando}
        editor={{
          indice: indiceVigente,
          alCambiarIndice: setIndice,
          panel,
          barraDePasos: (
            <>
              <PasosEntreCirugias
                nombreDelCaso={typeof valores.nombre === 'string' ? valores.nombre : ''}
                pasos={pasos}
                indiceActual={indiceVigente}
                nodosDelModelo={() => {
                  const nodos = mando.current?.nodosDelModelo()
                  return nodos && nodos.length > 0 ? nodos : null
                }}
                alPegar={(nuevos, primero) => {
                  escribirPasos(nuevos)
                  setIndice(primero)
                  setPestana('paso')
                }}
              />
              <button type="button" className="consola-boton" onClick={anadirPaso}>
                <Plus size={14} aria-hidden /> Paso
              </button>
              <button
                type="button"
                className="consola-boton"
                onClick={() => moverPaso(-1)}
                disabled={indiceVigente === 0}
                aria-label="Mover el paso hacia atrás"
              >
                <ChevronLeft size={14} aria-hidden />
              </button>
              <button
                type="button"
                className="consola-boton"
                onClick={() => moverPaso(1)}
                disabled={indiceVigente >= pasos.length - 1}
                aria-label="Mover el paso hacia delante"
              >
                <ChevronRight size={14} aria-hidden />
              </button>
              <button
                type="button"
                className="consola-boton"
                onClick={() => void quitarPaso()}
                aria-label={`Quitar el paso ${indiceVigente + 1}`}
              >
                <Trash2 size={14} aria-hidden />
              </button>
            </>
          ),
          alSenalar: (nodo) => {
            const propuesta = propuestasDelModelo(mando.current?.datosDeLosNodos() ?? []).find(
              (p) => p.nodo === nodo,
            )
            const nuevas = agregarPieza(piezas, nodo, propuesta)
            if (nuevas !== piezas) alCambiar('piezas', nuevas)
          },
          alAlternarEnLaBandeja: alternarEnLaBandeja,
          // La bandeja queda exactamente con lo marcado al terminar (P-003 E7).
          alFijarLaBandeja: (ids) => {
            alCambiar('instrumental', ids)
            alCambiar('bandeja', 'acotada')
          },
          alCambiarLaBandeja: (modo) => alCambiar('bandeja', modo),
          alUsarEnElPaso: (id) => escribirVariosDelPaso({ instrumento: id, instrumentoPropuesto: '' }),
          // El marco de la ventana solo con su pestaña abierta: en las demás taparía lo que se está editando.
          marcoDelPano:
            pestana === 'pano' && pano.apagado !== true
              ? { alCambiar: (zona) => alCambiar('pano', { ...pano, zona: zonaParaElCaso(zona) }) }
              : null,
          instrumentoDelPaso:
            pasoActual?.instrumento === undefined || pasoActual.instrumento === null
              ? null
              : typeof pasoActual.instrumento === 'object'
                ? String((pasoActual.instrumento as { id?: unknown }).id)
                : String(pasoActual.instrumento),
        }}
      />
      {errorDeInstrumentos ? <p className="campo-error">{errorDeInstrumentos}</p> : null}

      {/* Los mismos campos, como formulario de toda la vida: para quien prefiera
          escribir las cifras o use un lector de pantalla, y por si alguna vez
          hace falta un campo que el panel todavía no enseña. Solo se monta con
          el detalle abierto: trae su propio visor 3D y no tiene sentido pagar un
          segundo lienzo para algo que casi nunca se abre. */}
      <details
        className="editor-simulador-clasico"
        onToggle={(e) => setClasicoAbierto((e.currentTarget as HTMLDetailsElement).open)}
      >
        <summary>Ver todos los campos como formulario</summary>
        {clasicoAbierto ? (
          <FilaDeCampos
            campos={campos}
            valores={valores}
            alCambiar={alCambiar}
            relaciones={relaciones}
            alRecargarRelacion={alRecargarRelacion}
          />
        ) : null}
      </details>
    </div>
  )
}

/**
 * Los botones que llenan un rango con lo que el autor acaba de hacer en el
 * lienzo: trazar la incisión y «usarla», dejar el fragmento en el límite de lo
 * aceptable y «fijarlo». Es más rápido y más fiel que adivinar milímetros, que
 * es lo que obliga a hacer el formulario.
 */
function CapturasDelPaso({
  paso,
  vivo,
  mando,
  escribir,
}: {
  paso: Fila
  vivo: VistaDelEnsayo
  mando: React.MutableRefObject<MandoDelLienzo | null>
  escribir: (cambios: Fila) => void
}) {
  const objetivo = typeof paso.objetivo === 'string' ? paso.objetivo : 'instrumento'
  return (
    <div className="editor-simulador-capturas">
      <p className="campo-ayuda">
        Desde el lienzo: haga el gesto y capture el resultado en vez de escribir las cifras.
      </p>
      <div className="editor-simulador-capturas-botones">
        {objetivo === 'trazo' ? (
          <button
            type="button"
            className="consola-boton"
            disabled={vivo.trazoMm <= 0}
            onClick={() =>
              escribir({
                trazoMinimo: redondear(vivo.trazoMm * 0.8),
                trazoMaximo: redondear(vivo.trazoMm * 1.2),
              })
            }
          >
            {vivo.trazoMm > 0
              ? `Usar la incisión trazada (${vivo.trazoMm} mm ± 20 %)`
              : 'Trace una incisión para capturarla'}
          </button>
        ) : null}
        {objetivo === 'reduccion' ? (
          <button
            type="button"
            className="consola-boton"
            onClick={() =>
              escribir({
                toleranciaDesplazamiento: Math.max(1, Math.ceil(vivo.reduccion.desplazamiento)),
                toleranciaDiastasis: Math.max(1, Math.ceil(vivo.reduccion.diastasis)),
                toleranciaAngulacion: Math.max(1, Math.ceil(vivo.reduccion.angulacion)),
              })
            }
          >
            Fijar como límite lo que mide el fragmento ahora ({vivo.reduccion.desplazamiento} mm ·{' '}
            {vivo.reduccion.diastasis} mm · {vivo.reduccion.angulacion}°)
          </button>
        ) : null}
        {objetivo === 'fuerza' ? (
          <button
            type="button"
            className="consola-boton"
            onClick={() =>
              escribir({
                fuerzaMinima: Math.round(vivo.fuerza * 0.75),
                fuerzaMaxima: Math.round(vivo.fuerza * 1.25),
              })
            }
          >
            Usar la fuerza del deslizador ({vivo.fuerza} N ± 25 %)
          </button>
        ) : null}
        <button
          type="button"
          className="consola-boton"
          onClick={() =>
            escribir({
              muestra: (mando.current?.nodosVisibles() ?? []).map((nodo) => ({ nodo, [CLAVE_DE_FILA]: nuevaClave() })),
            })
          }
        >
          Que este paso muestre lo que se ve ahora
        </button>
        {/* El encuadre del paso (P-009, mejora de uso 1): se deja la cámara como se quiere que la vea el residente al
            entrar y se guarda. Son diez números que nadie sabría teclear; por eso el campo no sale en el formulario. */}
        <button
          type="button"
          className="consola-boton"
          onClick={() => {
            const encuadre = mando.current?.encuadreActual()
            if (encuadre) escribir({ encuadre: grupoDelEncuadre(encuadre) })
          }}
        >
          {encuadreDelGrupo(paso.encuadre) ? 'Guardar este encuadre (reemplaza el guardado)' : 'Guardar este encuadre'}
        </button>
        {encuadreDelGrupo(paso.encuadre) ? (
          <button
            type="button"
            className="consola-boton"
            onClick={() =>
              escribir({
                encuadre: { dx: null, dy: null, dz: null, ax: null, ay: null, az: null, cx: null, cy: null, cz: null, distancia: null },
              })
            }
          >
            Quitar el encuadre
          </button>
        ) : null}
      </div>
    </div>
  )
}

/** La zona del caso sin ninguno de sus cuatro números: es como se guarda «la automática». */
const ZONA_AUTOMATICA = { xMin: null, xMax: null, yMin: null, yMax: null }

/**
 * La pestaña «Paño» (P-014 E6): si el caso lleva colchón y paño, de qué color, y qué deja descubierto.
 *
 * Los dos primeros son campos del esquema y se pintan como cualquiera. La ventana no: son cuatro milímetros
 * sobre el plano del cuerpo que nadie sabría escribir, así que no hay casillas. Se ajusta en el lienzo, que con
 * esta pestaña abierta enseña el marco con sus asas (`MarcoDelPano`); aquí queda lo que el marco no puede decir
 * —cuánto mide, si es la automática— y la manera de volver a ella.
 */
function PanelDelPano({
  campos,
  pano,
  vivo,
  relaciones,
  alCambiar,
}: {
  /** Los subcampos del grupo `pano`, tal cual los declara el esquema. La zona viene oculta y no se pinta. */
  campos: Campo[]
  pano: Fila
  vivo: VistaDelEnsayo
  relaciones: Relaciones
  alCambiar: (nombre: string, valor: unknown) => void
}) {
  const apagado = pano.apagado === true
  const delCaso = panoDelCaso(pano)
  const ventana = vivo.campo?.zona ?? vivo.campo?.zonaAutomatica ?? null
  return (
    <>
      <FilaDeCampos campos={campos} valores={pano} alCambiar={alCambiar} relaciones={relaciones} />
      <div className="editor-simulador-capturas">
        {!vivo.modeloCargado || !vivo.campo ? (
          <p className="campo-ayuda">Cargando el modelo…</p>
        ) : apagado ? (
          <p className="campo-ayuda">Este caso va sin colchón ni paño: se ve el modelo solo, como antes.</p>
        ) : !vivo.campo.hay ? (
          // Sin esto la pestaña ofrecería ajustar una ventana que en el lienzo no existe, y sin decir por qué.
          <p className="campo-ayuda">
            Este modelo no lleva colchón ni paño: solo los llevan los que se exportan desde el taller anatómico, que
            son los que saben en qué parte del cuerpo estaban. El color y la casilla de arriba no cambian nada aquí.
          </p>
        ) : (
          <>
            <p className="campo-ayuda">
              <strong>
                Ventana de {ventana ? medidaDeLaZona(ventana) : '—'} · {delCaso.zona ? 'ajustada a mano' : 'automática'}.
              </strong>{' '}
              {delCaso.zona
                ? 'Queda descubierto lo que usted enmarcó.'
                : 'Queda descubierto lo que se recortó en el taller anatómico.'}{' '}
              Para cambiarla, arrastre sobre el modelo los puntos blancos del marco: uno en cada borde y el del centro,
              que la mueve entera. También se mueven con las flechas del teclado.
            </p>
            <div className="editor-simulador-capturas-botones">
              <button type="button" className="consola-boton" disabled={!delCaso.zona} onClick={() => alCambiar('zona', ZONA_AUTOMATICA)}>
                Volver a la automática
              </button>
            </div>
          </>
        )}
      </div>
    </>
  )
}

/**
 * La lista de piezas del caso, sobre el lienzo de la consola.
 *
 * Es el taller de piezas de siempre sin su visor: el que señala, aísla y
 * arrastra es el lienzo de la consola, que ya está en pantalla. Señalar se hace
 * con el modo «Señalar» del panel izquierdo.
 */
function PanelDePiezas({
  piezas,
  vivo,
  mando,
  escalaMm,
  desplazamiento,
  alCambiarPiezas,
  alCambiarDesplazamiento,
}: {
  piezas: PiezaEnEdicion[]
  vivo: VistaDelEnsayo
  mando: React.MutableRefObject<MandoDelLienzo | null>
  escalaMm: number
  desplazamiento: Fila
  alCambiarPiezas: (nuevas: PiezaEnEdicion[]) => void
  alCambiarDesplazamiento: (nuevo: Fila) => void
}) {
  const [aviso, setAviso] = useState<string | null>(null)
  const [avisoDeLaReduccion, setAvisoDeLaReduccion] = useState<string | null>(null)
  const [ancla, setAncla] = useState('')
  const animacion = useRef<number | null>(null)
  useEffect(
    () => () => {
      if (animacion.current !== null) cancelAnimationFrame(animacion.current)
    },
    [],
  )
  const propuestas = propuestasDelModelo(vivo.datosDeLosNodos)
  const huerfanas = vivo.modeloCargado ? piezasHuerfanas(piezas, vivo.nodosDelArchivo) : []
  const sinUsar = vivo.nodosDelArchivo.filter((n) => !piezas.some((p) => p.nodo === n))

  const rellenar = () => {
    const resultado = rellenarDesdeElModelo(piezas, propuestas)
    if (resultado.piezas === piezas) {
      setAviso('Todas las piezas del modelo ya estaban en la lista. No se cambió nada.')
      return
    }
    alCambiarPiezas(resultado.piezas)
    setAviso(
      `${resultado.nuevas > 0 ? `Añadidas ${resultado.nuevas}` : 'Ninguna nueva'}` +
        `${resultado.etiquetadas > 0 ? `, etiquetadas ${resultado.etiquetadas}` : ''}` +
        // La que trae el archivo del taller (D-304): sin ella, el paso de reducción no tiene contra qué medir.
        `${resultado.conPosicionReducida > 0 ? ', con la posición reducida que trae el modelo' : ''}` +
        // Los de antes de P-012 (E6), que figuraban como músculo porque no había otro papel.
        `${resultado.conSuPapel > 0 ? `, ${resultado.conSuPapel === 1 ? '1 vaso o nervio' : `${resultado.conSuPapel} vasos o nervios`} con su papel` : ''} desde el modelo.` +
        (hayFragmento(resultado.piezas) ? '' : ' Falta marcar cuál es el fragmento móvil.'),
    )
  }

  const quitarLasQueNoEstan = () => {
    let nuevas = piezas
    for (const nodo of huerfanas) nuevas = quitarPieza(nuevas, nodo)
    alCambiarPiezas(nuevas)
    setAviso(`Quitadas ${huerfanas.length} piezas que no estaban en el archivo.`)
  }

  const capturar = () => {
    if (!hayFragmento(piezas)) {
      setAviso('Marque antes una pieza como fragmento móvil: es la que se desplaza.')
      return
    }
    const estado = mando.current?.estadoDelFragmento()
    if (!estado) {
      setAviso('Espere a que el modelo termine de cargar.')
      return
    }
    const quieto = [
      estado.posicion.x,
      estado.posicion.y,
      estado.posicion.z,
      estado.giros.x,
      estado.giros.y,
      estado.giros.z,
    ].every((n) => n === 0)
    if (quieto) {
      setAviso('El fragmento está en su sitio: con el modo «Mover», arrástrelo antes de capturar.')
      return
    }
    alCambiarDesplazamiento(desplazamientoEnMilimetros(estado, escalaMm))
    setAviso('Desplazamiento inicial capturado.')
  }

  // ------------------------------------------------- el hueso reducido (P-008 E5)

  const nodoDe = (p: PiezaEnEdicion) => (typeof p.nodo === 'string' ? p.nodo : '')
  const nombreDe = (nodo: string) => {
    const p = piezas.find((q) => nodoDe(q) === nodo)
    return typeof p?.etiqueta === 'string' && p.etiqueta.trim() ? p.etiqueta.trim() : nodo.replace(/_/g, ' ')
  }
  const conComa = (n: number, decimales: number) => n.toFixed(decimales).replace('.', ',')
  const huesos = piezas.filter((p) => p.rol === 'hueso' || p.rol === 'fragmento').map(nodoDe).filter(Boolean)
  const reduccionesDelCaso = Object.fromEntries(
    piezas.flatMap((p) => {
      const t = transformacionValida(p.posicionReducida)
      return t ? [[nodoDe(p), t] as const] : []
    }),
  )
  const cuantasReducidas = Object.keys(reduccionesDelCaso).length

  /** Mueve los trozos a su sitio reducido en 600 ms, como la reducción automática del residente. */
  const llevarALaReduccion = (reducciones: Record<string, TransformacionRigida>) => {
    const m = mando.current
    if (!m) return
    if (animacion.current !== null) cancelAnimationFrame(animacion.current)
    m.llevarPiezasALaReduccion(0, reducciones)
    // La hora de partida la da el primer cuadro y no `performance.now()`: el compilador de React la marca como impura en
    // el cuerpo del componente (`react-hooks/purity`), y la marca que pasa `requestAnimationFrame` es la misma hora.
    animacion.current = requestAnimationFrame((inicio) => {
      const cuadro = (ahora: number) => {
        const k = Math.min(1, (ahora - inicio) / 600)
        m.llevarPiezasALaReduccion(k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, reducciones)
        animacion.current = k < 1 ? requestAnimationFrame(cuadro) : null
      }
      cuadro(inicio)
    })
  }

  /**
   * Escribe las posiciones reducidas en las piezas —añadiendo las que el caso aún no declaraba— y, si el fragmento
   * cambia de sitio de reposo, pone a cero su desplazamiento inicial: lo escrito se midió contra el sitio viejo, y con
   * cero el caso empieza como está el modelo, que es la fractura que el editor construyó.
   */
  const guardarReducciones = (reducciones: Record<string, TransformacionRigida | null>): boolean => {
    let nuevas = piezas
    for (const nodo of Object.keys(reducciones)) {
      if (!nuevas.some((p) => nodoDe(p) === nodo)) nuevas = agregarPieza(nuevas, nodo, propuestas.find((p) => p.nodo === nodo))
    }
    nuevas = nuevas.map((p) => (nodoDe(p) in reducciones ? { ...p, posicionReducida: reducciones[nodoDe(p)] } : p))
    alCambiarPiezas(nuevas)
    const fragmento = piezas.find((p) => p.rol === 'fragmento')
    const habiaDesplazamiento = ['x', 'y', 'z', 'giroX', 'giroY', 'giroZ'].some((k) => typeof desplazamiento[k] === 'number' && desplazamiento[k] !== 0)
    if (fragmento && nodoDe(fragmento) in reducciones && habiaDesplazamiento) {
      alCambiarDesplazamiento({ x: 0, y: 0, z: 0, giroX: 0, giroY: 0, giroZ: 0 })
      return true
    }
    return false
  }

  const explicarSinEncaje = (r: ResultadoDeLaReduccion) =>
    r.sueltos.length > 0
      ? `${r.sueltos.map(nombreDe).join(', ')} ${r.sueltos.length === 1 ? 'tiene' : 'tienen'} caras de corte, pero no encajan con las de ningún otro trozo. `
      : 'No hay trozos con caras de corte planas que encajen entre sí. '

  const reducir = () => {
    const resultado = mando.current?.reduccionPorLasCaras(ancla || null)
    if (!resultado) {
      setAvisoDeLaReduccion('Espere a que el modelo termine de cargar.')
      return
    }
    if (resultado.colocados.length === 0) {
      setAvisoDeLaReduccion(
        explicarSinEncaje(resultado) +
          'La reducción automática funciona con huesos partidos por cortes planos: el «Recortar» del atlas o un corte en Blender. Si no, coloque los trozos con «Mover» y pulse «Guardar la posición actual como reducida».',
      )
      return
    }
    const moviles = resultado.colocados.filter((c) => !yaEstaEnSuSitio(c))
    if (moviles.length === 0) {
      setAvisoDeLaReduccion(
        `Los trozos ya están reducidos en el modelo: encajan sobre ${resultado.anclas.map((a) => `«${nombreDe(a)}»`).join(' y ')} sin moverse. No hay nada que guardar.`,
      )
      return
    }
    const reducciones: Record<string, TransformacionRigida | null> = Object.fromEntries(moviles.map((c) => [c.nodo, c.transformacion]))
    // Los que encajaron donde ya estaban, y las anclas, se quedan sin posición reducida: si tenían una vieja, sobra.
    for (const nodo of [...resultado.anclas, ...resultado.colocados.filter((c) => yaEstaEnSuSitio(c)).map((c) => c.nodo)]) {
      if (nodo in reduccionesDelCaso) reducciones[nodo] = null
    }
    const desplazamientoACero = guardarReducciones(reducciones)
    llevarALaReduccion(Object.fromEntries(moviles.map((c) => [c.nodo, c.transformacion])))
    const vertices = moviles.reduce((s, c) => s + c.vertices, 0)
    const error = Math.max(...moviles.map((c) => c.errorMm))
    const sinFragmento = !piezas.some((p) => p.rol === 'fragmento')
    setAvisoDeLaReduccion(
      `Reducido sobre ${resultado.anclas.map((a) => `«${nombreDe(a)}»`).join(' y ')}: ${moviles.length} ${moviles.length === 1 ? 'trozo encajado' : 'trozos encajados'} por sus caras de corte ` +
        `(${vertices} vértices coinciden; error ${error < 0.01 ? 'menor de 0,01' : conComa(error, 2)} mm). ` +
        moviles.map((c) => `${nombreDe(c.nodo)}: ${conComa(c.desplazamientoMm, 1)} mm y ${conComa(c.giroGrados, 1)}°`).join(' · ') +
        '. Se guarda con el caso: el residente empieza con la fractura como está en el modelo y la reducción automática lleva los trozos a este sitio.' +
        (desplazamientoACero ? ' El desplazamiento inicial del fragmento se puso a cero: el caso empieza como está el modelo.' : '') +
        (sinFragmento ? ' Marque como fragmento móvil el trozo que el residente reduce a mano: se medirá contra este sitio.' : '') +
        (resultado.sueltos.length > 0 ? ` Sin encajar: ${resultado.sueltos.map(nombreDe).join(', ')}.` : ''),
    )
  }

  const guardarAMano = () => {
    const hechas = mando.current?.reduccionHechaAMano(huesos) ?? {}
    const nodos = Object.keys(hechas)
    if (nodos.length === 0) {
      setAvisoDeLaReduccion(
        'Ningún trozo está apartado de donde lo trae el modelo. Colóquelos en su sitio con «Mover» (a la izquierda) y vuelva a pulsar.',
      )
      return
    }
    const desplazamientoACero = guardarReducciones(hechas)
    setAvisoDeLaReduccion(
      `Guardada como reducida la posición de ${nodos.map(nombreDe).join(', ')}.` +
        (desplazamientoACero ? ' El desplazamiento inicial del fragmento se puso a cero: el caso empieza como está el modelo.' : ''),
    )
  }

  const quitarReduccion = () => {
    guardarReducciones(Object.fromEntries(Object.keys(reduccionesDelCaso).map((nodo) => [nodo, null])))
    mando.current?.dejarComoEnElArchivo()
    setAvisoDeLaReduccion('Quitada la posición reducida: el caso vuelve a medir contra el modelo tal como está en el archivo.')
  }

  return (
    <div className="editor-simulador-piezas">
      {huerfanas.length > 0 ? (
        <div className="editor-simulador-alerta" role="alert">
          <strong>
            {huerfanas.length === piezas.length
              ? 'Ninguna de las piezas del caso está en este modelo.'
              : `${huerfanas.length} de ${piezas.length} piezas no están en este modelo.`}
          </strong>
          <p>
            El lienzo muestra el modelo entero mientras tanto. Suele pasar al volver a exportar el
            hueso con otros nombres.
          </p>
          <div className="editor-simulador-capturas-botones">
            {propuestas.length > 0 ? (
              <button type="button" className="consola-boton" onClick={rellenar}>
                Rellenar desde el modelo
              </button>
            ) : null}
            <button type="button" className="consola-boton" onClick={quitarLasQueNoEstan}>
              Quitar las que no están
            </button>
          </div>
        </div>
      ) : null}

      <p className="campo-ayuda">
        Con el modo <strong>Señalar</strong> (a la izquierda), pinche un trozo del modelo y se añade
        con su nombre exacto. Marque un solo <strong>fragmento móvil</strong>: es el que el residente
        reduce. Con <strong>Mover</strong> colóquelo como quiere enseñar la fractura y capture.
      </p>

      <div className="editor-simulador-capturas-botones">
        {propuestas.length > 0 && huerfanas.length === 0 ? (
          <button type="button" className="consola-boton" onClick={rellenar}>
            Rellenar desde el modelo ({propuestas.length})
          </button>
        ) : null}
        <button type="button" className="consola-boton" onClick={capturar}>
          Capturar el desplazamiento actual como inicial
        </button>
      </div>
      <p className="campo-ayuda" role="status">
        {aviso}
      </p>

      <section className="editor-simulador-reduccion" aria-labelledby="editor-simulador-reduccion-titulo">
        <h3 id="editor-simulador-reduccion-titulo">Hueso reducido</h3>
        <p className="campo-ayuda">
          Si el modelo trae la fractura ya desplazada, aquí se decide dónde va cada trozo. <strong>Reducir automáticamente</strong>{' '}
          los encaja por sus caras de corte, sin mover el que queda quieto. Si no encajan, colóquelos con <strong>Mover</strong>{' '}
          y guarde esa posición.
        </p>
        {huesos.length > 1 ? (
          <label className="editor-simulador-ancla">
            <span>Queda quieto</span>
            <select className="campo-control" value={ancla} onChange={(e) => setAncla(e.target.value)}>
              <option value="">El trozo más grande</option>
              {huesos.map((nodo) => (
                <option key={nodo} value={nodo}>
                  {nombreDe(nodo)}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <div className="editor-simulador-capturas-botones">
          <button type="button" className="admin-btn admin-btn-primary" onClick={reducir}>
            Reducir automáticamente
          </button>
          <button type="button" className="consola-boton" onClick={guardarAMano}>
            Guardar la posición actual como reducida
          </button>
          {cuantasReducidas > 0 ? (
            <>
              <button type="button" className="consola-boton" onClick={() => llevarALaReduccion(reduccionesDelCaso)}>
                Ver reducido
              </button>
              <button type="button" className="consola-boton" onClick={() => mando.current?.dejarComoEnElArchivo()}>
                Ver como está en el modelo
              </button>
              <button type="button" className="consola-boton" onClick={quitarReduccion}>
                Quitar la posición reducida
              </button>
            </>
          ) : null}
        </div>
        <p className="campo-ayuda" role="status">
          {avisoDeLaReduccion ??
            (cuantasReducidas > 0
              ? `${cuantasReducidas} ${cuantasReducidas === 1 ? 'trozo tiene' : 'trozos tienen'} posición reducida guardada: ${Object.keys(reduccionesDelCaso).map(nombreDe).join(', ')}.`
              : null)}
        </p>
      </section>

      {sinUsar.length > 0 ? (
        <details className="editor-simulador-sinusar">
          <summary>En el archivo y sin usar ({sinUsar.length})</summary>
          <div className="editor-simulador-capturas-botones">
            {sinUsar.map((nodo) => (
              <button
                key={nodo}
                type="button"
                className="consola-boton"
                onClick={() =>
                  alCambiarPiezas(
                    agregarPieza(piezas, nodo, propuestas.find((p) => p.nodo === nodo)),
                  )
                }
              >
                {nodo}
              </button>
            ))}
          </div>
        </details>
      ) : null}

      <table className="editor-simulador-tabla">
        <thead>
          <tr>
            <th scope="col">Objeto</th>
            <th scope="col">Qué es</th>
            <th scope="col" aria-label="Acciones" />
          </tr>
        </thead>
        <tbody>
          {piezas.map((p, i) => {
            const nodo = typeof p.nodo === 'string' ? p.nodo : ''
            const existe = !vivo.modeloCargado || !huerfanas.includes(nodo)
            return (
              <tr key={`${nodo}-${i}`} className={existe ? undefined : 'huerfana'}>
                <th scope="row">
                  <code>{nodo || '(sin nombre)'}</code>
                  {!existe ? <span className="editor-simulador-falta"> no está en el archivo</span> : null}
                </th>
                <td>
                  <select
                    className="campo-control"
                    aria-label={`Qué es «${nodo || 'sin nombre'}»`}
                    value={typeof p.rol === 'string' ? p.rol : 'hueso'}
                    onChange={(e) => alCambiarPiezas(cambiarRolDePieza(piezas, nodo, e.target.value as RolDePieza))}
                  >
                    {ROLES.map((r) => (
                      <option key={r.valor} value={r.valor}>
                        {r.etiqueta}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="editor-simulador-acciones">
                  <button
                    type="button"
                    className="consola-boton"
                    onClick={() => mando.current?.mostrar([nodo])}
                    aria-label={`Ver solo «${nodo || 'sin nombre'}»`}
                    disabled={!existe}
                  >
                    Solo esto
                  </button>
                  <button
                    type="button"
                    className="consola-boton"
                    onClick={() => alCambiarPiezas(quitarPieza(piezas, nodo))}
                    aria-label={`Quitar «${nodo || 'sin nombre'}» de la lista`}
                  >
                    Quitar
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {piezas.length > 0 ? (
        <button type="button" className="consola-boton" onClick={() => mando.current?.mostrar(null)}>
          Ver todo otra vez
        </button>
      ) : (
        <p className="campo-ayuda">Todavía no hay piezas: la consola muestra el modelo entero.</p>
      )}
    </div>
  )
}

/**
 * Corre `hacer` en cuanto el modelo está abierto, y otra vez si cambia.
 *
 * Es un componente y no una llamada en el cuerpo del panel porque lo que hace
 * escribe en el formulario, y eso no se hace durante el dibujo. `hacer` se
 * protege solo contra repetirse (una vez por modelo), de modo que correr en cada
 * dibujo no cuesta nada.
 */
function AlTenerElModelo({ vivo, hacer }: { vivo: VistaDelEnsayo; hacer: (vivo: VistaDelEnsayo) => void }) {
  useEffect(() => {
    hacer(vivo)
  })
  return null
}
