import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Quién entra a cada pantalla del panel, comprobado llamando a las pantallas.
 *
 * El panel tiene dos niveles (D-051): el editor entra a «Trabajo» —resumen,
 * contenido, taller del atlas y comentarios— y el administrador además a
 * cuentas, respaldos, estado del servidor y uso. Un lector no entra a
 * ninguna.
 *
 * La barra lateral ya esconde los enlaces según el rol, y eso no protege nada:
 * una ruta escondida se escribe a mano. Lo que protege es la primera línea de
 * cada `page.tsx`, y lo que se prueba aquí es esa línea **ejecutándose**: se
 * importa cada página, se la llama con cada sesión y se mira si redirige y si
 * llegó a consultar algo antes de hacerlo. Leer el texto buscando
 * `exigirPanel('admin')` aprobaría una página que la llama después de leer las
 * cuentas, o que la llama sin el nivel.
 *
 * Las páginas se descubren del disco. Una pantalla nueva sin nivel declarado en
 * `NIVEL_DE_PAGINA` hace fallar la prueba.
 */

class Redireccion extends Error {
  constructor(readonly destino: string) {
    super(`redirige a ${destino}`)
  }
}

const { estado, llamadas } = vi.hoisted(() => ({
  estado: { sesion: null as unknown },
  llamadas: [] as string[],
}))

vi.mock('@/lib/sesion', () => ({
  obtenerSesion: async () => estado.sesion,
  // Lo que preguntan las rutas de API (D-396): aquí, la misma cuenta.
  cuentaEnSuLugar: async () => {
    const usuario = (estado.sesion as { usuario?: unknown } | null)?.usuario ?? null
    return { user: usuario, delTestigo: usuario, lugar: { subdominio: '', institucion: null } }
  },
}))

vi.mock('next/navigation', async (original) => ({
  ...((await original()) as object),
  // Lanzan, como las de Next: nada de lo que va detrás en la página corre.
  redirect: (destino: string) => {
    throw new Redireccion(destino)
  },
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))

vi.mock('payload', async (original) => {
  const instancia = new Proxy(
    {},
    {
      get: (_objetivo, propiedad) => {
        if (propiedad === 'then') return undefined
        if (propiedad === 'logger') return { error() {}, warn() {}, info() {} }
        if (propiedad === 'config') return { collections: [] }
        return async () => {
          if (propiedad === 'auth') return { user: (estado.sesion as { usuario?: unknown })?.usuario ?? null }
          llamadas.push(String(propiedad))
          return { docs: [], totalDocs: 0, page: 1, totalPages: 1 }
        }
      },
    },
  )
  return { ...((await original()) as object), getPayload: async () => instancia }
})

vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))
vi.mock('next/headers', () => ({
  cookies: async () => ({ set() {}, delete() {}, get: () => undefined }),
  headers: async () => new Headers(),
}))
vi.mock('@/lib/respaldosServidor', () => ({
  directorioDeRespaldos: () => {
    llamadas.push('directorioDeRespaldos')
    return '/respaldos'
  },
  hayPgDump: async () => {
    llamadas.push('hayPgDump')
    return false
  },
  listarRespaldos: async () => {
    llamadas.push('listarRespaldos')
    return []
  },
  problemaDelDirectorio: async () => {
    llamadas.push('problemaDelDirectorio')
    return null
  },
  rutaDeRespaldo: (nombre: string) => {
    llamadas.push('rutaDeRespaldo')
    return `/respaldos/${nombre}`
  },
}))

import { exigirPanel, exigirPanelPara } from '@/app/(frontend)/admin-panel/acceso'

// ----------------------------------------------------------------- sesiones

const cuenta = (id: number, rol: string, activo: boolean, extra: Record<string, unknown> = {}) => ({
  id,
  rol,
  activo,
  ...extra,
})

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
  desactivado: sesionDe(cuenta(2, 'admin', false)),
  lector: sesionDe(cuenta(3, 'lector', true)),
  // Una vista previa no concede el rol que simula: la guardia mira el real.
  lectorComoAdmin: { ...sesionDe(cuenta(3, 'lector', true)), rol: 'admin' },
  editor: sesionDe(cuenta(4, 'editor', true)),
  admin: sesionDe(cuenta(1, 'admin', true)),
  // Y tampoco lo quita: el administrador que mira «como residente» sigue
  // entrando a su panel.
  adminComoResidente: sesionDe(cuenta(1, 'admin', true), 'lector'),
  // Los roles de una institución son los de siempre con la marca (D-396).
  adminDeInstitucion: sesionDe(cuenta(10, 'admin', true, { institucion: 7 })),
  editorDeInstitucion: sesionDe(cuenta(11, 'editor', true, { institucion: 7 })),
} as const
type NombreDeSesion = keyof typeof SESIONES

/**
 * `adminCentral` y `editorCentral` son `exigirPanelCentral`: el rol, y además
 * una cuenta de TraumaHub (P-016 E5.3). Lo de toda la plataforma y el
 * catálogo común no es de ninguna institución.
 */
type Nivel = 'editor' | 'admin' | 'modulo' | 'editorCentral' | 'adminCentral'

const ENTRA: Record<Nivel, Record<NombreDeSesion, boolean>> = {
  admin: { anonimo: false, desactivado: false, lector: false, lectorComoAdmin: false, editor: false, admin: true, adminComoResidente: true, adminDeInstitucion: true, editorDeInstitucion: false },
  editor: { anonimo: false, desactivado: false, lector: false, lectorComoAdmin: false, editor: true, admin: true, adminComoResidente: true, adminDeInstitucion: true, editorDeInstitucion: true },
  modulo: { anonimo: false, desactivado: false, lector: false, lectorComoAdmin: false, editor: true, admin: true, adminComoResidente: true, adminDeInstitucion: true, editorDeInstitucion: true },
  adminCentral: { anonimo: false, desactivado: false, lector: false, lectorComoAdmin: false, editor: false, admin: true, adminComoResidente: true, adminDeInstitucion: false, editorDeInstitucion: false },
  editorCentral: { anonimo: false, desactivado: false, lector: false, lectorComoAdmin: false, editor: true, admin: true, adminComoResidente: true, adminDeInstitucion: false, editorDeInstitucion: false },
}

/**
 * A dónde se echa a quien no entra. Al inicio del panel, la cuenta que sí es
 * del panel pero de una institución; a entrar, quien no tiene sesión que valga
 * (D-506); a la portada, todas las demás.
 */
const DESTINO_SIN_ENTRADA = (nivel: Nivel, nombre: NombreDeSesion): string => {
  if (nombre === 'anonimo' || nombre === 'desactivado') return '/entrar'
  const delRol = nivel === 'adminCentral' ? ENTRA.admin : nivel === 'editorCentral' ? ENTRA.editor : ENTRA[nivel]
  return delRol[nombre] ? '/admin-panel' : '/'
}

/**
 * El nivel de cada pantalla, por su ruta dentro de `admin-panel`.
 *
 * `modulo` es `exigirPanelPara(coleccion)`: editor, y además con permiso sobre
 * la colección que viene en la dirección.
 */
const NIVEL_DE_PAGINA: Record<string, Nivel> = {
  'page.tsx': 'editor',
  'contenido/page.tsx': 'editor',
  'contenido/[coleccion]/page.tsx': 'modulo',
  'contenido/[coleccion]/nuevo/page.tsx': 'modulo',
  'contenido/[coleccion]/[id]/page.tsx': 'modulo',
  // El taller y las estructuras escriben el catálogo común (D-396).
  'atlas/page.tsx': 'editorCentral',
  // Los comentarios van todos a TraumaHub, y las instituciones no los ven (D-371, D-401).
  'comentarios/page.tsx': 'editorCentral',
  // El listado global de estructuras anatómicas (D-179): lo llena el traumatólogo, que es editor.
  'estructuras/page.tsx': 'editorCentral',
  'usuarios/page.tsx': 'admin',
  // La página de cada cuenta (D-493): lo que hizo una persona, como Auditoría de cuentas.
  'usuarios/[id]/page.tsx': 'admin',
  'difusion/page.tsx': 'adminCentral',
  // Las fotos y los textos de la portada pública (P-007 E2): los ve cualquier visitante.
  'medios-pagina/page.tsx': 'adminCentral',
  // Las cotizaciones de la portada (P-007 E3): datos de alguien de fuera y un asunto comercial.
  'cotizaciones/page.tsx': 'adminCentral',
  'cotizaciones/[id]/page.tsx': 'adminCentral',
  'respaldos/page.tsx': 'adminCentral',
  // Estado del servidor, con el monitoreo dentro desde D-492: el servidor de
  // todas las instituciones y las visitas de todas (D-408).
  'sistema/page.tsx': 'adminCentral',
  // Las instituciones (P-016 E5.5): su plazo y su cupo son lo que se contrató.
  'instituciones/page.tsx': 'adminCentral',
  // Uso, que juntó Estadísticas y Actividad en D-492.
  'uso/page.tsx': 'admin',
  // La revisión del contenido (D-142): la cola es de quien revisa; la
  // revisión del contenido —la auditoría hasta D-492—, que dice cuánto tardó
  // cada revisor, del administrador.
  'revision/page.tsx': 'editor',
  'revision-del-contenido/page.tsx': 'admin',
  // Auditoría de cuentas: dice qué hace cada persona y desde dónde entra.
  'registro/page.tsx': 'admin',
}

// ------------------------------------------------------------ descubrimiento

const RAIZ = resolve(process.cwd(), 'src/app/(frontend)/admin-panel')

function paginasBajo(carpeta: string): string[] {
  return readdirSync(carpeta).flatMap((nombre) => {
    const ruta = join(carpeta, nombre)
    if (statSync(ruta).isDirectory()) return paginasBajo(ruta)
    return nombre === 'page.tsx' ? [relative(RAIZ, ruta).split('\\').join('/')] : []
  })
}

const PAGINAS = paginasBajo(RAIZ).sort()

type Pagina = (props: unknown) => Promise<unknown>
const COMPONENTE: Record<string, Pagina> = {}
for (const pagina of PAGINAS) {
  COMPONENTE[pagina] = ((await import(resolve(RAIZ, pagina))) as { default: Pagina }).default
}

/** Los parámetros de ruta con los que se llama a una página de colección. */
const propiedades = (coleccion: string) => ({
  params: Promise.resolve({ coleccion, id: '5' }),
  searchParams: Promise.resolve({}),
})

/** Llama a la página y resume qué pasó: a dónde redirigió y qué consultó. */
async function visitar(pagina: string, sesion: unknown, coleccion = 'cirugias') {
  estado.sesion = sesion
  llamadas.length = 0
  let destino: string | null = null
  try {
    await COMPONENTE[pagina](propiedades(coleccion))
  } catch (error) {
    if (error instanceof Redireccion) destino = error.destino
    // Cualquier otro fallo es de los dobles —una página que pasó la guardia y
    // se encontró una base vacía—, no de la guardia.
  }
  return { destino, consultado: [...llamadas] }
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

// -------------------------------------------------------------------- pruebas

describe('las pantallas del panel', () => {
  it('toda página tiene nivel declarado', () => {
    expect(
      PAGINAS.filter((p) => !NIVEL_DE_PAGINA[p]),
      'pantallas del panel sin nivel en tests/unit/panelPorRol.test.ts',
    ).toEqual([])
    expect(Object.keys(NIVEL_DE_PAGINA).filter((p) => !PAGINAS.includes(p))).toEqual([])
  })

  it('las pantallas de cuentas, respaldos y sistema son de administrador, no de editor', () => {
    // Fijado aparte de la tabla: bajar una de estas a `editor` en la tabla
    // pondría la matriz de abajo en verde con la pantalla abierta.
    for (const pagina of ['usuarios/page.tsx', 'usuarios/[id]/page.tsx', 'uso/page.tsx', 'revision-del-contenido/page.tsx', 'registro/page.tsx']) {
      expect(NIVEL_DE_PAGINA[pagina], pagina).toBe('admin')
    }
  })

  it('las de toda la plataforma son del administrador de TraumaHub, no del de una institución', () => {
    // Igual, fijado aparte (D-396): con `admin` en la tabla, la matriz pasaría
    // con la pantalla abierta al administrador de una institución.
    for (const pagina of ['respaldos/page.tsx', 'sistema/page.tsx', 'difusion/page.tsx', 'medios-pagina/page.tsx', 'cotizaciones/page.tsx', 'cotizaciones/[id]/page.tsx', 'instituciones/page.tsx']) {
      expect(NIVEL_DE_PAGINA[pagina], pagina).toBe('adminCentral')
    }
    for (const pagina of ['atlas/page.tsx', 'estructuras/page.tsx', 'comentarios/page.tsx']) {
      expect(NIVEL_DE_PAGINA[pagina], pagina).toBe('editorCentral')
    }
  })

  it('solo esas leen sin recortar al lugar', () => {
    // `clientePayload` recorta cada lectura a la institución de quien mira
    // (D-401); `clientePayloadDeTodas` no. Pedido desde una pantalla que
    // también abre un administrador de institución, le enseñaría las cuentas y
    // la actividad de todas las demás.
    const sinRecortar = PAGINAS.filter((p) => /clientePayloadDeTodas\(/.test(readFileSync(resolve(RAIZ, p), 'utf-8')))
    expect(sinRecortar.length).toBeGreaterThan(0)
    for (const pagina of sinRecortar) {
      expect(['adminCentral', 'editorCentral'], pagina).toContain(NIVEL_DE_PAGINA[pagina])
    }
  })
})

describe.each(PAGINAS.filter((p) => NIVEL_DE_PAGINA[p]))('%s', (pagina) => {
  const nivel = NIVEL_DE_PAGINA[pagina]

  it.each(Object.keys(SESIONES) as NombreDeSesion[])('con la sesión «%s»', async (nombre) => {
    const { destino, consultado } = await visitar(pagina, SESIONES[nombre])
    if (ENTRA[nivel][nombre]) {
      expect(destino, `${pagina} echó a «${nombre}», que sí entra`).not.toBe('/')
    } else {
      expect(destino, `${pagina} dejó entrar a «${nombre}»`).toBe(DESTINO_SIN_ENTRADA(nivel, nombre))
      expect(consultado, `${pagina} consultó ${consultado.join(', ')} antes de echar a «${nombre}»`).toEqual([])
    }
  })

  if (nivel === 'modulo') {
    it('un editor restringido a otro módulo vuelve a Contenido sin consultar nada', async () => {
      const restringido = sesionDe(cuenta(6, 'editor', true, { modulosEditables: ['patologias'] }))
      const ajeno = await visitar(pagina, restringido, 'cirugias')
      expect(ajeno.destino).toBe('/admin-panel/contenido')
      expect(ajeno.consultado).toEqual([])
      const propio = await visitar(pagina, restringido, 'patologias')
      expect(propio.destino, 'el editor restringido no entra a su propio módulo').toBeNull()
    })

    it('un editor que no ve el módulo vuelve a Contenido aunque sus editables estén vacíos', async () => {
      const sinVer = sesionDe(cuenta(8, 'editor', true, { modulosVisibles: ['patologias'], modulosEditables: [] }))
      const ajeno = await visitar(pagina, sinVer, 'cirugias')
      expect(ajeno.destino, 'abrió en el panel un módulo que no puede ver').toBe('/admin-panel/contenido')
      expect(ajeno.consultado).toEqual([])
      const propio = await visitar(pagina, sinVer, 'patologias')
      expect(propio.destino, 'no entra al módulo que sí ve').toBeNull()
    })
  }
})

describe('la guardia del panel', () => {
  const llamar = async (sesion: unknown, nivel?: 'editor' | 'admin') => {
    estado.sesion = sesion
    return exigirPanel(nivel).then(
      () => null,
      (e: unknown) => (e instanceof Redireccion ? e.destino : e),
    )
  }

  it('no deja pasar a un lector, ni pidiendo nivel de editor ni de administrador', async () => {
    expect(await llamar(SESIONES.lector)).toBe('/')
    expect(await llamar(SESIONES.lector, 'admin')).toBe('/')
  })

  it('el editor pasa el nivel de editor y no el de administrador', async () => {
    expect(await llamar(SESIONES.editor, 'editor')).toBeNull()
    expect(await llamar(SESIONES.editor, 'admin')).toBe('/')
  })

  it('una cuenta desactivada no pasa aunque sea administradora', async () => {
    expect(await llamar(SESIONES.desactivado, 'editor')).toBe('/entrar')
  })

  it('un rol desconocido no cuenta como editor', async () => {
    expect(await llamar(sesionDe(cuenta(9, 'invitado', true)))).toBe('/')
  })

  it('exigirPanelPara aplica el módulo solo a los módulos, y al administrador no lo restringe', async () => {
    estado.sesion = sesionDe(cuenta(6, 'editor', true, { modulosEditables: ['patologias'] }))
    await expect(exigirPanelPara('cirugias')).rejects.toThrow(/admin-panel\/contenido/)
    // El material de apoyo no se reparte por módulos (ver `puedeEditar`).
    await expect(exigirPanelPara('medios')).resolves.toBeTruthy()
    estado.sesion = sesionDe(cuenta(1, 'admin', true, { modulosEditables: ['patologias'] }))
    await expect(exigirPanelPara('cirugias')).resolves.toBeTruthy()
  })

  it('exigirPanelPara le cierra a una institución lo que no lleva su marca: el equipo y los catálogos', async () => {
    // El administrador de una institución es `admin`, que en todo lo demás
    // pasa sin mirar módulos (D-396).
    estado.sesion = SESIONES.adminDeInstitucion
    await expect(exigirPanelPara('equipo')).rejects.toThrow(/admin-panel\/contenido/)
    await expect(exigirPanelPara('instrumental')).rejects.toThrow(/admin-panel\/contenido/)
    await expect(exigirPanelPara('cirugias')).resolves.toBeTruthy()
    await expect(exigirPanelPara('medios')).resolves.toBeTruthy()
  })

  it('exigirPanelPara también cierra el módulo que la cuenta no ve, y su vocabulario', async () => {
    // Editables vacíos («todos») y la lectura restringida: la restricción
    // tiene que salir de `modulosVisibles`. Los catálogos del simulador cuelgan
    // de cirugías, así que se cierran con ella; el material de apoyo no.
    estado.sesion = sesionDe(cuenta(8, 'editor', true, { modulosVisibles: ['patologias'], modulosEditables: [] }))
    await expect(exigirPanelPara('cirugias')).rejects.toThrow(/admin-panel\/contenido/)
    await expect(exigirPanelPara('instrumental')).rejects.toThrow(/admin-panel\/contenido/)
    await expect(exigirPanelPara('patologias')).resolves.toBeTruthy()
    await expect(exigirPanelPara('medios')).resolves.toBeTruthy()
  })
})

describe('la descarga de un respaldo', () => {
  /**
   * No es una pantalla, pero es la mitad de la de respaldos que más importa: el
   * archivo es la base entera, con los correos y las contraseñas cifradas. Se
   * baja por `api/respaldos/[archivo]`, que no pasa por `exigirPanel`.
   */
  const descargar = async (sesion: unknown) => {
    estado.sesion = sesion
    llamadas.length = 0
    const { GET } = await import('@/app/(frontend)/api/respaldos/[archivo]/route')
    const respuesta = await GET(new Request('http://localhost/api/respaldos/x'), {
      params: Promise.resolve({ archivo: 'base-20260101-000000.sql.gz' }),
    })
    return { estado: respuesta.status, consultado: [...llamadas] }
  }

  it.each(['anonimo', 'desactivado', 'lector', 'editor', 'adminDeInstitucion'] as NombreDeSesion[])(
    'la sesión «%s» no llega a buscar el archivo',
    async (nombre) => {
      const { estado: codigo, consultado } = await descargar(SESIONES[nombre])
      expect(codigo).toBe(401)
      expect(consultado).toEqual([])
    },
  )

  it('el administrador sí llega a buscarlo', async () => {
    const { consultado } = await descargar(SESIONES.admin)
    expect(consultado).toContain('rutaDeRespaldo')
  })
})
