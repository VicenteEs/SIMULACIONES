import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { VERSION_DEL_AVISO_DE_PRIVACIDAD } from '@/lib/avisoDePrivacidad'
import { olvidarAvisos } from '@/lib/avisosEnMemoria'

/**
 * Toda acción de servidor pasa por su guardia antes de tocar los datos.
 *
 * Una acción exportada de un archivo `'use server'` es un extremo HTTP: se
 * invoca con los argumentos que se quiera, sin la página que la ofrece. La
 * guardia de la página no la protege, y la del panel tampoco. Lo único que
 * separa a un residente de `eliminarDocumento` es la primera línea de la propia
 * acción.
 *
 * ## Qué se prueba, y por qué así
 *
 * No se busca `exigirAdmin(` en el texto. Una prueba que lee el código se deja
 * engañar por una guardia puesta después de la consulta, por una guardia en una
 * rama que no corre, o por un comentario que la nombra. Aquí se **llama** a cada
 * acción con cada clase de sesión y se registra si llegó a tocar algo: un
 * método de Payload, un respaldo en disco o el catálogo del atlas. Una sesión
 * que no debe pasar tiene que salir sin haber tocado nada; una que sí, tiene
 * que llegar.
 *
 * ## Las acciones se descubren, no se listan
 *
 * Se leen todos los archivos de `src/app/(frontend)/acciones` y se importan
 * todas sus exportaciones. Cada una tiene que estar clasificada en `GUARDIAS`
 * con la guardia que le corresponde; una acción nueva sin clasificar hace
 * fallar la prueba, y clasificarla obliga a decir quién puede llamarla y a que
 * la conducta lo confirme.
 *
 * Las clases son las que usa el proyecto:
 *
 *  - `admin`: `exigirAdmin`. Cuentas, respaldos, borrar comentarios.
 *  - `editor`: `exigirEditor`. Taller del atlas y bandeja de comentarios.
 *  - Cualquiera de las dos con `soloCentral`: además, solo una cuenta de
 *    TraumaHub (`exigirAdminCentral`, `exigirEditorCentral`).
 *  - Cualquiera de las dos con `soloInstituciones`: lo contrario, lo que solo
 *    existe en una institución (su enlace de invitación, D-402).
 *  - `edicionDeModulo`: `exigirEdicionDe(coleccion)`. El editor de contenido:
 *    además del rol, el módulo.
 *  - `sesion`: cuenta activa, y el módulo visible si la fila cuelga de uno. Lo
 *    que el residente escribe sobre sí mismo: su lectura, su comentario.
 *  - `publica`: antes de haber sesión —entrar, recuperar la clave, instalar—.
 *    No tienen guardia de rol; lo que se les exige es que no toquen más que el
 *    método de Payload que su puerta necesita.
 */

// ------------------------------------------------------------------ dobles

const { estado, llamadas } = vi.hoisted(() => ({
  estado: {
    sesion: null as unknown,
    /** Lo que contesta `count`: 1 = instalación ya hecha. */
    cuentas: 1,
  },
  llamadas: [] as string[],
}))

vi.mock('@/lib/sesion', () => ({ obtenerSesion: async () => estado.sesion }))

/**
 * Una instancia de Payload que apunta cada método que se le pide.
 *
 * `then` se deja sin definir para que `await getPayload()` no la confunda con
 * una promesa; `logger` y `config` no cuentan como tocar datos.
 */
vi.mock('payload', async (original) => {
  const respuestas: Record<string, (...a: unknown[]) => unknown> = {
    find: () => ({ docs: [], totalDocs: 0, page: 1, totalPages: 1 }),
    findVersions: () => ({ docs: [], totalDocs: 0 }),
    count: () => ({ totalDocs: estado.cuentas }),
    findByID: () => ({ id: 5, email: 'cuenta@prueba.invalid', nombre: 'x', contenido: { piezas: [] } }),
    forgotPassword: () => 'testigo',
    resetPassword: () => null,
    login: () => ({}),
  }
  const instancia = new Proxy(
    {},
    {
      get: (_objetivo, propiedad) => {
        if (propiedad === 'then') return undefined
        if (propiedad === 'logger') return { error() {}, warn() {}, info() {} }
        if (propiedad === 'config') return { collections: [] }
        return async (...argumentos: unknown[]) => {
          // Leer la lista de módulos en mantención (D-156) no es tocar datos de
          // nadie: es una lectura de un ajuste de la plataforma que las acciones
          // del residente hacen antes de preguntar si el módulo se le enseña. Si
          // contara, ninguna de ellas podría pasar la prueba de «no toca nada
          // antes de la guardia», que es justo lo que se quiere seguir vigilando.
          const esLecturaDeAjustes =
            propiedad === 'find' && (argumentos[0] as { collection?: string } | undefined)?.collection === 'ajustes'
          if (!esLecturaDeAjustes) llamadas.push(String(propiedad))
          return (respuestas[String(propiedad)] ?? (() => ({ id: 5, docs: [], errors: [] })))(...argumentos)
        }
      },
    },
  )
  return {
    ...((await original()) as object),
    getPayload: async () => instancia,
  }
})

vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))

// El candado de la base (D-393) abre una transacción, y este Payload de mentira
// no tiene base. Se corre el trabajo sin candado, que para esta prueba basta:
// lo que mide es si la guardia deja llegar a los datos, y lo que hay dentro del
// candado son esos datos. El candado se prueba contra una base de verdad en
// `tests/integration/estadoCompartido.test.ts`.
vi.mock('@/lib/sqlDirecto', async (original) => ({
  ...((await original()) as object),
  conCandado: async (_payload: unknown, _nombre: string, trabajo: (req: object) => Promise<unknown>) => trabajo({}),
}))
vi.mock('next/headers', () => ({
  cookies: async () => ({ set() {}, delete() {}, get: () => undefined }),
  headers: async () => new Headers(),
}))

// Los respaldos escriben en disco y no pasan por Payload: para esta prueba
// crear o borrar uno es tocar datos igual que un `delete`.
vi.mock('@/lib/respaldosServidor', () => ({
  crearRespaldo: async () => {
    llamadas.push('crearRespaldo')
    return { nombre: 'base-20260101-000000.sql.gz', bytes: 0, fecha: '' }
  },
  eliminarRespaldo: async () => {
    llamadas.push('eliminarRespaldo')
  },
  listarRespaldos: async () => {
    llamadas.push('listarRespaldos')
    return []
  },
}))

// El taller del atlas lee su catálogo del disco antes de consultar la base en
// varias acciones. Leerlo es la primera cosa que hacen al pasar la guardia.
vi.mock('node:fs/promises', async (original) => ({
  ...((await original()) as object),
  readFile: async () => {
    llamadas.push('readFile')
    throw new Error('Sin atlas en esta prueba.')
  },
}))

// ----------------------------------------------------------------- sesiones

const MODULO_AJENO = 'patologias'

const cuenta = (id: number, rol: string, activo: boolean, extra: Record<string, unknown> = {}) => ({
  id,
  rol,
  activo,
  email: `${rol}${id}@prueba.invalid`,
  ...extra,
})

/** Lo que devuelve `obtenerSesion` para una cuenta, con o sin vista previa. */
const sesionDe = (usuario: Record<string, unknown> | null, rolEfectivo?: string) => ({
  usuario,
  activo: usuario?.activo === true,
  rolReal: (usuario?.rol as string) ?? null,
  rol: rolEfectivo ?? (usuario?.rol as string) ?? null,
  simulando: Boolean(rolEfectivo && rolEfectivo !== usuario?.rol),
  usuarioEfectivo: usuario ? { ...usuario, rol: rolEfectivo ?? usuario.rol } : null,
})

const SESIONES = {
  anonimo: sesionDe(null),
  // Administrador y desactivado: el rol más alto no salva a una cuenta de baja.
  desactivado: sesionDe(cuenta(2, 'admin', false)),
  lector: sesionDe(cuenta(3, 'lector', true)),
  editor: sesionDe(cuenta(4, 'editor', true)),
  admin: sesionDe(cuenta(1, 'admin', true)),
  // Un administrador mirando «como residente» sigue administrando: las
  // guardias miran el rol real (`src/lib/guardias.ts`).
  adminComoResidente: sesionDe(cuenta(1, 'admin', true), 'lector'),
  // Un lector no sube de rol pidiendo una vista previa que no le corresponde.
  lectorComoAdmin: { ...sesionDe(cuenta(3, 'lector', true)), rol: 'admin' },
  // Los roles de una institución son los de siempre con la marca (D-396): su
  // administrador pasa `exigirAdmin`, y lo que es solo de TraumaHub lo para.
  adminDeInstitucion: sesionDe(cuenta(10, 'admin', true, { institucion: 7 })),
  editorDeInstitucion: sesionDe(cuenta(11, 'editor', true, { institucion: 7 })),
} as const

/** Las sesiones que una acción `soloCentral` tiene que rechazar aunque su rol pase. */
const DE_INSTITUCION: ReadonlySet<NombreDeSesion> = new Set(['adminDeInstitucion', 'editorDeInstitucion'])

type NombreDeSesion = keyof typeof SESIONES

/** Lo que dice la política de cada guardia sobre cada sesión sin restricciones. */
const PASA: Record<Guardia, Record<NombreDeSesion, boolean>> = {
  admin: {
    anonimo: false,
    desactivado: false,
    lector: false,
    editor: false,
    admin: true,
    adminComoResidente: true,
    lectorComoAdmin: false,
    adminDeInstitucion: true,
    editorDeInstitucion: false,
  },
  editor: {
    anonimo: false,
    desactivado: false,
    lector: false,
    editor: true,
    admin: true,
    adminComoResidente: true,
    lectorComoAdmin: false,
    adminDeInstitucion: true,
    editorDeInstitucion: true,
  },
  edicionDeModulo: {
    anonimo: false,
    desactivado: false,
    lector: false,
    editor: true,
    admin: true,
    adminComoResidente: true,
    lectorComoAdmin: false,
    adminDeInstitucion: true,
    editorDeInstitucion: true,
  },
  sesion: {
    anonimo: false,
    desactivado: false,
    lector: true,
    editor: true,
    admin: true,
    adminComoResidente: true,
    lectorComoAdmin: true,
    adminDeInstitucion: true,
    editorDeInstitucion: true,
  },
  // Las públicas no se juzgan por sesión, sino por lo que tocan.
  publica: {
    anonimo: true,
    desactivado: true,
    lector: true,
    editor: true,
    admin: true,
    adminComoResidente: true,
    lectorComoAdmin: true,
    adminDeInstitucion: true,
    editorDeInstitucion: true,
  },
}

// ------------------------------------------------------------ clasificación

type Guardia = 'admin' | 'editor' | 'edicionDeModulo' | 'sesion' | 'publica'

interface Clasificacion {
  guardia: Guardia
  /**
   * Argumentos con los que la acción llega a tocar datos si la guardia la deja
   * pasar. Recibe el módulo sobre el que se prueba la restricción.
   */
  argumentos: (modulo: string) => unknown[]
  /**
   * De qué módulo cuelga la acción: `'argumento'` si lo recibe, un slug si lo
   * tiene fijo. Solo lo llevan las que restringen por módulo.
   */
  modulo?: 'argumento' | string
  /** Para las públicas: los únicos métodos de Payload que pueden tocar. */
  permitidos?: string[]
  /**
   * Solo para cuentas de TraumaHub (P-016 E5.3, D-396): lo que es de toda la
   * plataforma o del catálogo común. Una cuenta de institución con el rol que
   * pide la guardia tampoco pasa.
   */
  soloCentral?: boolean
  /**
   * Solo para cuentas de una institución (P-016 E5.7, D-402): lo que la
   * central no tiene, como el enlace de invitación. Una cuenta de TraumaHub con
   * el rol que pide la guardia tampoco llega a tocar nada.
   */
  soloInstituciones?: boolean
}

const USUARIO_NUEVO = ['nueva@prueba.invalid', 'Cuenta nueva', 'una-clave-larga-de-prueba', 'lector']
const RESULTADO = { puntaje: 1, puntajeMaximo: 2, complicaciones: [] }
const AVANCE = {
  v: 1,
  paso: 2,
  modo: 'practica',
  puntaje: 10,
  resueltos: ['a'],
  fallados: [],
  complicados: [],
  automaticas: [],
  complicaciones: [],
  insumos: {},
  instantanea: { sesion: '{"v":3}', colocado: '' },
  guardadoEn: '2026-11-04T10:00:00.000Z',
}
const INSTITUCION = {
  nombre: 'Hospital de prueba',
  subdominio: 'hprueba',
  modalidad: 'piloto',
  inicio: '2026-11-16',
  vence: '2026-12-01',
  cupo: '30',
  correoDelAdministrador: 'admin-hprueba@prueba.invalid',
  nombreDelAdministrador: 'Ana Prueba',
}
const DIFUSION = { asunto: 'Aviso', mensaje: 'Un aviso para todas las cuentas.', audiencia: 'todas' }

const GUARDIAS: Record<string, Clasificacion> = {
  'admin.ts:crearUsuario': { guardia: 'admin', argumentos: () => USUARIO_NUEVO },
  'admin.ts:actualizarUsuario': { guardia: 'admin', argumentos: () => ['5', { nombre: 'Otro nombre' }] },
  'admin.ts:cambiarActivoUsuario': { guardia: 'admin', argumentos: () => ['5', true] },
  'admin.ts:eliminarUsuario': { guardia: 'admin', argumentos: () => ['5'] },
  'admin.ts:generarEnlaceDeClave': { guardia: 'admin', argumentos: () => ['5'] },
  'admin.ts:regenerarCodigoDeInvitacion': { guardia: 'admin', soloInstituciones: true, argumentos: () => [] },
  'admin.ts:resolverSolicitud': { guardia: 'admin', argumentos: () => ['5', 'activar', 'lector'] },
  // Los comentarios van todos a TraumaHub, y las instituciones no los ven (D-371, D-401).
  'admin.ts:eliminarComentario': { guardia: 'admin', soloCentral: true, argumentos: () => ['5'] },
  // El editor resuelve comentarios —es quien arregla lo señalado— pero no los borra.
  'admin.ts:actualizarComentario': { guardia: 'editor', soloCentral: true, argumentos: () => ['5', 'resuelto'] },
  'admin.ts:resolverTodosLosComentarios': { guardia: 'editor', soloCentral: true, argumentos: () => [] },
  // El interruptor de mantención de un módulo (D-156): del administrador, con su
  // rol real, porque decide qué ve cada residente.
  'admin.ts:cambiarMantencionDeModulo': { guardia: 'admin', soloCentral: true, argumentos: () => ['patologias', true] },

  'contenido.ts:listarDocumentos': { guardia: 'edicionDeModulo', modulo: 'argumento', argumentos: (m) => [m, {}] },
  'contenido.ts:opcionesDeRelacion': { guardia: 'edicionDeModulo', modulo: 'argumento', argumentos: (m) => [m] },
  // El selector de archivo del editor: busca y trae de uno en uno, en vez de cargar 500 filas de `medios`.
  // `medios` es material de apoyo: no se restringe por módulo (`puedeEditar`), así que la guardia que le toca es la de editor.
  'contenido.ts:buscarArchivos': { guardia: 'editor', argumentos: () => ['medios', { busqueda: 'x' }] },
  'contenido.ts:archivoPorId': { guardia: 'editor', argumentos: () => ['medios', '1'] },
  // «¿No está? Agregar» del hueso, la clasificación, la técnica y la fase: el catálogo es vocabulario del módulo
  // de cirugías, así que se gobierna con el permiso de ese módulo (`MODULO_DEL_VOCABULARIO`).
  'contenido.ts:agregarAlCatalogo': {
    guardia: 'edicionDeModulo', soloCentral: true,
    modulo: 'cirugias',
    argumentos: () => ['tecnicas-quirurgicas', { nombre: 'Fijación de prueba' }],
  },
  // La resolución de referencia de un caso (D-373): la solución del caso, que solo fija quien edita el simulador.
  'resolucionDeReferencia.ts:grabarResolucionDeReferencia': {
    guardia: 'edicionDeModulo',
    modulo: 'cirugias',
    argumentos: () => ['5', { v: 1, pasos: [{ paso: 'paso-1', intentos: [] }] }],
  },
  'contenido.ts:guardarDocumento': {
    guardia: 'edicionDeModulo',
    modulo: 'argumento',
    argumentos: (m) => [m, '5', { nombre: 'Ficha de prueba', segmento: 1 }, false],
  },
  'contenido.ts:cambiarPublicacion': { guardia: 'edicionDeModulo', modulo: 'argumento', argumentos: (m) => [m, '5', true] },
  'contenido.ts:eliminarDocumento': { guardia: 'edicionDeModulo', modulo: 'argumento', argumentos: (m) => [m, '5'] },
  'contenido.ts:duplicarDocumento': { guardia: 'edicionDeModulo', modulo: 'argumento', argumentos: (m) => [m, '5'] },

  'atlas.ts:versionDelAtlas': { guardia: 'editor', soloCentral: true, argumentos: () => [] },
  'atlas.ts:listarInstancias': { guardia: 'editor', soloCentral: true, argumentos: () => [] },
  'atlas.ts:listarModelosDelAtlas': { guardia: 'editor', soloCentral: true, argumentos: () => [] },
  'atlas.ts:obtenerInstancia': { guardia: 'editor', soloCentral: true, argumentos: () => ['5'] },
  'atlas.ts:guardarInstancia': { guardia: 'editor', soloCentral: true, argumentos: () => [null, { nombre: 'Preparación' }] },
  'atlas.ts:duplicarInstancia': { guardia: 'editor', soloCentral: true, argumentos: () => ['5'] },
  'atlas.ts:eliminarInstancia': { guardia: 'editor', soloCentral: true, argumentos: () => ['5'] },
  // Cambia un modelo por otro en todo lo que lo usa (D-372); que quien lo pide edite cada ficha lo mira dentro.
  'modelos.ts:reemplazarModeloEnTodo': { guardia: 'editor', soloCentral: true, argumentos: () => ['5', '6'] },
  'atlas.ts:exportarComoModelo': { guardia: 'editor', soloCentral: true, argumentos: () => ['5'] },
  // Crea un modelo nuevo: es de quien edita (P-003 E9).
  'atlas.ts:reexportarConEstructurasSeparadas': { guardia: 'editor', soloCentral: true, argumentos: () => ['5'] },
  // La paleta del simulador y del taller (P-014 E7): la elige el médico, que es editor, aunque el campo viva
  // en `ajustes`, que es del administrador. Qué escribe y qué no, en `temas.test.ts`.
  'atlas.ts:guardarElTema': { guardia: 'editor', soloCentral: true, argumentos: () => ['clara'] },

  // El listado global de estructuras anatómicas (D-179): llenan el editor y el administrador; cargar las
  // piezas del atlas toca miles de filas y es solo del administrador.
  'estructuras.ts:leerEstructura': { guardia: 'editor', soloCentral: true, argumentos: () => ['FJ1'] },
  // Solo lee, y es para cualquier sesión activa: la ficha de «Info» la ve también el residente (P-003 E9).
  'fichaDelSimulador.ts:leerFichaParaElSimulador': { guardia: 'sesion', argumentos: () => ['FJ1'] },
  'estructuras.ts:guardarEstructura': {
    guardia: 'editor', soloCentral: true,
    argumentos: () => ['FJ1', { campos: { definicion: 'Hueso largo.' }, base: { definicion: '' } }],
  },
  'estructuras.ts:restaurarVersionDeEstructura': { guardia: 'editor', soloCentral: true, argumentos: () => ['FJ1', '5'] },
  'estructuras.ts:cargarPiezasDelAtlas': { guardia: 'admin', soloCentral: true, argumentos: () => [] },

  // El instrumental del taller (D-165): el editor describe, el administrador carga y retoca el modelo.
  'instrumental.ts:listarInstrumental': { guardia: 'editor', soloCentral: true, argumentos: () => [] },
  'instrumental.ts:crearInstrumento': { guardia: 'editor', soloCentral: true, argumentos: () => [{ nombre: 'Un instrumento de prueba' }] },
  'instrumental.ts:editarInstrumento': { guardia: 'editor', soloCentral: true, argumentos: () => ['5', { nombre: 'Otro nombre' }] },
  'instrumental.ts:completarElCatalogo': { guardia: 'admin', soloCentral: true, argumentos: () => [] },
  // El archivo sube por la ruta de subidas; estas dos solo enlazan el id que devolvió.
  'instrumental.ts:enlazarModeloDeInstrumento': { guardia: 'admin', soloCentral: true, argumentos: () => ['5', '7'] },
  'instrumental.ts:enlazarModeloPorNombre': { guardia: 'admin', soloCentral: true, argumentos: () => ['tijera-mayo.glb', '7'] },
  'instrumental.ts:quitarModeloDeInstrumento': { guardia: 'admin', soloCentral: true, argumentos: () => ['5'] },
  'instrumental.ts:guardarRetoquesDeInstrumento': { guardia: 'admin', soloCentral: true, argumentos: () => ['5', {}] },
  'instrumental.ts:eliminarInstrumento': { guardia: 'admin', soloCentral: true, argumentos: () => ['5'] },

  // Un correo a todas las cuentas es de administrador, y la prueba de ese correo
  // también: gasta la misma cuota del hosting.
  'difusion.ts:enviarPruebaDeDifusion': { guardia: 'admin', soloCentral: true, argumentos: () => [DIFUSION] },
  'difusion.ts:iniciarDifusion': { guardia: 'admin', soloCentral: true, argumentos: () => [DIFUSION] },
  'difusion.ts:reanudarDifusion': { guardia: 'admin', soloCentral: true, argumentos: () => ['5'] },
  'difusion.ts:detenerDifusion': { guardia: 'admin', soloCentral: true, argumentos: () => ['5'] },
  'difusion.ts:retirarAviso': { guardia: 'admin', soloCentral: true, argumentos: () => ['5'] },
  'correo.ts:enviarCorreoDePrueba': { guardia: 'admin', soloCentral: true, argumentos: () => [] },

  // La revisión del contenido (D-142). Lo del revisor —medir su tiempo y dar la
  // ficha por lista— pide poder editar el módulo, igual que guardarla; lo que
  // gobierna a los revisores —devolver, asignar, meter o sacar de revisión,
  // publicar en bloque y la lista de cuentas— es del administrador.
  'revision.ts:latidoDeRevision': {
    guardia: 'edicionDeModulo',
    modulo: 'argumento',
    argumentos: (m) => [m, '5', 'sesion-de-prueba-1234', { abiertos: 10, activos: 5 }],
  },
  'revision.ts:marcarListaParaPublicar': {
    guardia: 'edicionDeModulo',
    modulo: 'argumento',
    argumentos: (m) => [m, '5', undefined, '', true],
  },
  'revision.ts:notasDeLaFicha': {
    guardia: 'edicionDeModulo',
    modulo: 'argumento',
    argumentos: (m) => [m, '5'],
  },
  'revision.ts:devolverAlRevisor': { guardia: 'admin', argumentos: () => ['patologias', '5', 'Falta la clasificación.'] },
  'revision.ts:asignarRevisor': { guardia: 'admin', argumentos: () => [[{ coleccion: 'patologias', id: '5' }], null] },
  'revision.ts:enviarARevision': { guardia: 'admin', argumentos: () => ['patologias', '5', {}] },
  'revision.ts:sacarDeRevision': { guardia: 'admin', argumentos: () => ['patologias', '5'] },
  'revision.ts:publicarValidadas': { guardia: 'admin', argumentos: () => [[{ coleccion: 'patologias', id: '5' }]] },
  'revision.ts:revisoresPosibles': { guardia: 'admin', argumentos: () => [] },

  'respaldos.ts:respaldarAhora': { guardia: 'admin', soloCentral: true, argumentos: () => [] },
  'respaldos.ts:borrarRespaldo': { guardia: 'admin', soloCentral: true, argumentos: () => ['base-20260101-000000.sql.gz'] },

  // Cerrar los avisos de la barra (D-406): cada cuenta anota los suyos, y solo
  // los que de verdad le llegan.
  'avisos.ts:marcarAvisosLeidos': { guardia: 'sesion', argumentos: () => [['5'], '5'] },
  // El índice del buscador general (D-503): lee, con la regla de lectura de la cuenta, y no recibe lo que se busca.
  'buscador.ts:indiceDelBuscador': { guardia: 'sesion', argumentos: () => [] },
  // El latido de actividad (D-145): cualquier cuenta con sesión activa.
  'registro.ts:registrarLatidoDeActividad': { guardia: 'sesion', argumentos: () => ['/biblioteca'] },
  'actividad.ts:registrarVisita': { guardia: 'sesion', modulo: 'argumento', argumentos: (m) => [m, '12'] },
  'actividad.ts:marcarComoLeida': { guardia: 'sesion', modulo: 'argumento', argumentos: (m) => [m, '12', true] },
  // Solo los módulos que se abren en una pestaña o un paso; el simulador se ignora sin escribir.
  'actividad.ts:anotarSeccion': { guardia: 'sesion', modulo: 'casos-ao', argumentos: () => ['casos-ao', '12', 3] },
  // La bienvenida del primer ingreso (D-237): la cuenta anota su propia fecha,
  // y el recorrido elegido tiene que ser de un módulo que ve.
  'bienvenida.ts:cerrarLaBienvenida': { guardia: 'sesion', modulo: 'cirugias', argumentos: () => ['pabellon'] },
  // El aviso de privacidad al entrar (D-292): la cuenta acepta por sí misma, y
  // solo la versión vigente. No cuelga de ningún módulo.
  'privacidad.ts:aceptarElAvisoDePrivacidad': {
    guardia: 'sesion',
    argumentos: () => [VERSION_DEL_AVISO_DE_PRIVACIDAD],
  },
  'actividad.ts:registrarResultadoDeCirugia': {
    guardia: 'sesion',
    modulo: 'cirugias',
    argumentos: () => ['12', RESULTADO],
  },
  // Dónde se quedó en un caso (P-009): como el resultado, cada cuenta escribe su propia fila, y del simulador.
  'actividad.ts:guardarAvanceDelCaso': {
    guardia: 'sesion',
    modulo: 'cirugias',
    argumentos: () => ['12', AVANCE],
  },
  // Los comentarios del taller (E2, D-158): la lista es del editor y del
  // administrador, con su rol real, y de TraumaHub, como el taller (D-401).
  'comentarios.ts:listarComentariosDe': {
    guardia: 'editor',
    soloCentral: true,
    argumentos: () => ['instancias-atlas', '5'],
  },
  'comentarios.ts:crearComentario': {
    guardia: 'sesion',
    modulo: 'argumento',
    argumentos: (m) => [m, '12', 'Un comentario sobre la ficha.'],
  },

  // El buzón de requisitos del módulo anunciado (D-163): de editores y
  // administradores, con su rol real. Responder y borrar son del administrador.
  'requisitos.ts:listarRequisitos': { guardia: 'editor', soloCentral: true, argumentos: () => [] },
  'requisitos.ts:proponerRequisito': { guardia: 'editor', soloCentral: true, argumentos: () => ['Un título', 'Una descripción'] },
  'requisitos.ts:votarRequisito': { guardia: 'editor', soloCentral: true, argumentos: () => ['5'] },
  'requisitos.ts:editarRequisito': { guardia: 'editor', soloCentral: true, argumentos: () => ['5', 'Otro título', 'Otra descripción'] },
  'requisitos.ts:responderRequisito': { guardia: 'admin', soloCentral: true, argumentos: () => ['5', 'aceptado', 'Lo hacemos.'] },
  'requisitos.ts:eliminarRequisito': { guardia: 'admin', soloCentral: true, argumentos: () => ['5'] },
  // Las instituciones (P-016 E5.5): su plazo y su cupo son lo que se contrató.
  'instituciones.ts:crearInstitucion': { guardia: 'admin', soloCentral: true, argumentos: () => [INSTITUCION] },
  'instituciones.ts:actualizarInstitucion': { guardia: 'admin', soloCentral: true, argumentos: () => ['5', INSTITUCION] },
  'instituciones.ts:invitarAdministrador': { guardia: 'admin', soloCentral: true, argumentos: () => ['5'] },
  // Las cotizaciones de la portada (P-007 E3): traen datos de alguien de fuera.
  'cotizaciones.ts:actualizarCotizacion': { guardia: 'admin', soloCentral: true, argumentos: () => ['5', { estado: 'cerrada' }] },
  'cotizaciones.ts:eliminarCotizacion': { guardia: 'admin', soloCentral: true, argumentos: () => ['5'] },
  // La segunda acción pública que escribe, con el mismo trato que
  // `solicitarCuenta`: crea la fila y busca a quién avisar. Nada de `count`
  // —no hay cuenta que proteger—, ni de `update`, `delete` o `login`.
  'cotizar.ts:pedirCotizacion': {
    guardia: 'publica',
    permitidos: ['create', 'find', 'sendEmail'],
    argumentos: () => [
      {
        nombre: 'Persona Nueva',
        correo: 'nueva@prueba.invalid',
        institucion: 'Hospital de prueba',
        cargo: 'Jefa de programa',
        residentes: '6 a 10',
        modulos: ['patologias', 'cirugias'],
        mensaje: 'Queremos probarlo con una generación.',
        sitioWeb: '',
      },
    ],
  },
  // «Medios de la página» (P-007 E2): lo que cambian lo ve cualquier visitante.
  'mediosPagina.ts:guardarTextosDeLaPagina': {
    guardia: 'admin', soloCentral: true,
    argumentos: () => [[{ espacio: 'portada.hero.titular', texto: 'Otro titular' }]],
  },
  'mediosPagina.ts:restaurarTextoDeLaPagina': { guardia: 'admin', soloCentral: true, argumentos: () => ['portada.hero.titular'] },
  'mediosPagina.ts:restaurarFotoDeLaPagina': { guardia: 'admin', soloCentral: true, argumentos: () => ['portada.capas.piel'] },
  'mediosPagina.ts:retirarFotosAnteriores': { guardia: 'admin', soloCentral: true, argumentos: () => ['portada.capas.piel'] },

  'sesion.ts:entrar': { guardia: 'publica', permitidos: ['login'], argumentos: () => ['a@prueba.invalid', 'clave'] },
  // Salir ya no es solo borrar la cookie (O-059): da de baja su propia sesión en
  // la fila de la cuenta, y para eso lee quién llama y reescribe esa fila. Ni
  // una llamada más: es una acción pública y actúa con `overrideAccess`.
  'sesion.ts:salir': { guardia: 'publica', permitidos: ['auth', 'findByID', 'update', 'create'], argumentos: () => [] },
  // El correo sale por `enviarSinEsperar`, que sin SMTP no llama a nada; con él,
  // `sendEmail` es lo único más que puede tocar.
  // `find`, para mirar que la cuenta sea del lugar antes de pedir el testigo
  // (D-396): cada testigo invalida el anterior.
  'sesion.ts:pedirEnlaceDeClave': {
    guardia: 'publica',
    permitidos: ['find', 'forgotPassword', 'sendEmail'],
    argumentos: () => ['a@prueba.invalid'],
  },
  // La primera acción pública que escribe: cuenta las cuentas (para no fabricar
  // la primera, que nacería administradora), busca el correo, crea la cuenta
  // desactivada y busca a quién avisar. Nada de `update`, `delete` ni `login`.
  'sesion.ts:solicitarCuenta': {
    guardia: 'publica',
    permitidos: ['count', 'find', 'create', 'sendEmail'],
    argumentos: () => [
      {
        nombre: 'Persona Nueva',
        correo: 'nueva@prueba.invalid',
        institucion: 'Hospital de prueba',
        motivo: 'Residente de segundo año.',
        contrasena: 'una-clave-larga-de-prueba',
        sitioWeb: '',
      },
    ],
  },
  'sesion.ts:fijarClaveNueva': {
    guardia: 'publica',
    permitidos: ['resetPassword'],
    argumentos: () => ['un-testigo-de-prueba', 'una-clave-larga-de-prueba'],
  },
  // Con la plataforma ya instalada (`count` = 1) no puede crear nada: su única
  // barrera es esa cuenta, y es lo que la separa de un extremo público para
  // fabricar administradores.
  'sesion.ts:crearPrimeraCuenta': {
    guardia: 'publica',
    permitidos: ['count'],
    argumentos: () => ['Intruso', 'intruso@prueba.invalid', 'una-clave-larga-de-prueba'],
  },
  'sesion.ts:faltaLaPrimeraCuenta': { guardia: 'publica', permitidos: ['count'], argumentos: () => [] },
  // El selector de ved (D-396). Pública porque se usa antes de entrar, para
  // elegir dónde; fuera del servidor de pruebas se niega sin tocar nada, y en
  // él solo busca si la institución existe.
  'institucionDePrueba.ts:elegirInstitucionDePrueba': { guardia: 'publica', permitidos: ['find'], argumentos: () => ['uchile'] },
}

/**
 * Los archivos cuyo trabajo es escribir contenido de la plataforma.
 *
 * Sus acciones no pueden clasificarse como `sesion` ni `publica`: eso diría que
 * basta con tener cuenta para escribir una ficha o una preparación. Sin esta
 * regla, la forma más corta de poner verde una acción nueva sin guardia sería
 * clasificarla como «de sesión».
 */
const ARCHIVOS_DE_CONTENIDO = ['contenido.ts', 'atlas.ts', 'estructuras.ts']

/**
 * Los archivos de lo que es de toda la plataforma o del catálogo común (D-396).
 * Toda acción suya es `soloCentral`: así, la que se añada mañana a uno de ellos
 * no puede quedar abierta a las instituciones por olvido.
 */
const ARCHIVOS_CENTRALES = [
  'atlas.ts',
  'correo.ts',
  'cotizaciones.ts',
  'difusion.ts',
  'estructuras.ts',
  'instituciones.ts',
  'instrumental.ts',
  'mediosPagina.ts',
  'modelos.ts',
  'requisitos.ts',
  'respaldos.ts',
]

// ------------------------------------------------------------ descubrimiento

const CARPETA = resolve(process.cwd(), 'src/app/(frontend)/acciones')
const ARCHIVOS = readdirSync(CARPETA).filter((a) => a.endsWith('.ts'))

const ACCIONES: { clave: string; archivo: string; accion: (...a: unknown[]) => Promise<unknown> }[] = []
for (const archivo of ARCHIVOS) {
  const modulo = (await import(resolve(CARPETA, archivo))) as Record<string, unknown>
  for (const [nombre, valor] of Object.entries(modulo)) {
    if (typeof valor === 'function') {
      ACCIONES.push({ clave: `${archivo}:${nombre}`, archivo, accion: valor as never })
    }
  }
}

/** Corre la acción con una sesión y devuelve lo que tocó. */
async function tocadoPor(
  accion: (...a: unknown[]) => Promise<unknown>,
  sesion: unknown,
  argumentos: unknown[],
): Promise<string[]> {
  estado.sesion = sesion
  llamadas.length = 0
  await accion(...argumentos).catch(() => {})
  return [...llamadas]
}

beforeEach(() => {
  estado.cuentas = 1
  // Los avisos vigentes viven medio minuto en memoria (D-406). Sin olvidarlos,
  // la primera sesión que cierra avisos guarda la lista vacía de este Payload
  // falso, y las siguientes ya no preguntan nada: parecería que su guardia las
  // paró antes de llegar a los datos.
  olvidarAvisos()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('el inventario de acciones', () => {
  it('encuentra acciones en todos los archivos: si no, lo que falla es la importación', () => {
    for (const archivo of ARCHIVOS) {
      expect(
        ACCIONES.some((a) => a.archivo === archivo),
        `${archivo} no exporta ninguna acción, o no se pudo importar`,
      ).toBe(true)
    }
  })

  it('toda acción exportada tiene su guardia clasificada', () => {
    const sinClasificar = ACCIONES.map((a) => a.clave).filter((c) => !GUARDIAS[c])
    expect(
      sinClasificar,
      'acciones nuevas sin guardia declarada en tests/unit/accionesConGuardia.test.ts',
    ).toEqual([])
  })

  it('la clasificación no conserva acciones que ya no existen', () => {
    const existentes = new Set(ACCIONES.map((a) => a.clave))
    expect(Object.keys(GUARDIAS).filter((c) => !existentes.has(c))).toEqual([])
  })

  it('las acciones de lo que es de toda la plataforma son solo de TraumaHub', () => {
    const abiertas = Object.entries(GUARDIAS)
      .filter(([clave]) => ARCHIVOS_CENTRALES.includes(clave.split(':')[0]))
      .filter(([, c]) => !c.soloCentral)
      .map(([clave]) => clave)
    expect(abiertas).toEqual([])
  })

  it('las acciones que escriben contenido exigen editor, no solo sesión', () => {
    const flojas = Object.entries(GUARDIAS)
      .filter(([clave]) => ARCHIVOS_DE_CONTENIDO.includes(clave.split(':')[0]))
      .filter(([, c]) => c.guardia === 'sesion' || c.guardia === 'publica')
      .map(([clave]) => clave)
    expect(flojas).toEqual([])
  })
})

describe.each(ACCIONES.filter((a) => GUARDIAS[a.clave]?.guardia !== 'publica'))('$clave', ({ clave, accion }) => {
  const { guardia, argumentos, modulo, soloCentral, soloInstituciones } = GUARDIAS[clave] ?? {
    guardia: 'admin',
    argumentos: () => [],
  }
  // Sobre qué módulo se llama: el fijo, o uno distinto del que se le deja al
  // restringido, para que la restricción tenga algo que negar.
  const objetivo = modulo && modulo !== 'argumento' ? modulo : 'cirugias'

  it.each(Object.keys(SESIONES) as NombreDeSesion[])('con la sesión «%s»', async (nombre) => {
    const tocado = await tocadoPor(accion, SESIONES[nombre], argumentos(objetivo))
    const deSuLugar = soloCentral ? !DE_INSTITUCION.has(nombre) : soloInstituciones ? DE_INSTITUCION.has(nombre) : true
    if (PASA[guardia][nombre] && deSuLugar) {
      expect(tocado, `${clave} no llegó a tocar nada con «${nombre}», que sí debía pasar`).not.toEqual([])
    } else {
      expect(tocado, `${clave} tocó datos con «${nombre}» antes de rechazarla`).toEqual([])
    }
  })

  if (guardia === 'edicionDeModulo') {
    it('un editor restringido a otro módulo no pasa; restringido a este, sí', async () => {
      const ajeno = sesionDe(cuenta(6, 'editor', true, { modulosEditables: [MODULO_AJENO] }))
      const propio = sesionDe(cuenta(6, 'editor', true, { modulosEditables: [objetivo] }))
      expect(await tocadoPor(accion, ajeno, argumentos(objetivo)), 'editó un módulo que no tiene').toEqual([])
      expect(await tocadoPor(accion, propio, argumentos(objetivo)), 'no pudo con su propio módulo').not.toEqual([])
    })

    it('un editor que no ve este módulo tampoco lo edita, aunque sus editables estén vacíos', async () => {
      // Editables vacíos es «todos», así que la restricción solo puede salir de
      // la lectura. Es la combinación que el modal de permisos deja guardar y
      // con la que el panel listaba, reescribía y borraba lo que la plataforma
      // no le dejaba abrir.
      const sinVer = sesionDe(cuenta(8, 'editor', true, { modulosVisibles: [MODULO_AJENO], modulosEditables: [] }))
      const conVer = sesionDe(cuenta(8, 'editor', true, { modulosVisibles: [objetivo], modulosEditables: [] }))
      expect(await tocadoPor(accion, sinVer, argumentos(objetivo)), 'editó un módulo que no puede ver').toEqual([])
      expect(await tocadoPor(accion, conVer, argumentos(objetivo)), 'no pudo con el módulo que sí ve').not.toEqual([])
    })
  }

  if (guardia === 'sesion' && modulo) {
    it('un lector sin ese módulo visible no escribe; con él, sí', async () => {
      const ajeno = sesionDe(cuenta(7, 'lector', true, { modulosVisibles: [MODULO_AJENO] }))
      const propio = sesionDe(cuenta(7, 'lector', true, { modulosVisibles: [objetivo] }))
      expect(await tocadoPor(accion, ajeno, argumentos(objetivo)), 'escribió en un módulo vetado').toEqual([])
      expect(await tocadoPor(accion, propio, argumentos(objetivo)), 'no pudo con su módulo visible').not.toEqual([])
    })
  }
})

describe.each(ACCIONES.filter((a) => GUARDIAS[a.clave]?.guardia === 'publica'))('$clave', ({ clave, accion }) => {
  const { argumentos, permitidos = [] } = GUARDIAS[clave]

  it.each(Object.keys(SESIONES) as NombreDeSesion[])(
    'con la sesión «%s» no toca más que lo que su puerta necesita',
    async (nombre) => {
      const tocado = await tocadoPor(accion, SESIONES[nombre], argumentos(''))
      const demas = tocado.filter((m) => !permitidos.includes(m))
      expect(demas, `${clave} tocó ${demas.join(', ')}`).toEqual([])
    },
  )
})
