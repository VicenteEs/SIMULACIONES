import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { corregirCatalogo, PAPEL_POR_NOMBRE, rolDeLaPieza } from '@/atlas/clasificacion'
import type { CatalogoDelAtlas } from '@/atlas/formato'
import { agruparParaGlb, type PiezaLeida } from '@/lib/exportarAtlas'
import { piezasConLasDelModelo, propuestaDelNodo } from '@/lib/piezasDelCaso'
import { migrations } from '@/migrations'

/**
 * La cintilla iliotibial entra en el caso como fascia (D-468).
 *
 * Es un engrosamiento de la fascia lata y en pabellón se incide con ella, de un solo corte. Como «músculo», el corte
 * de la fascia la dejaba entera, había que volver con el bisturí profundo, y «Al músculo» la encontraba demasiado
 * ancha para apartarla (D-466). Lo que se prueba aquí es que llegue a fascia por los tres caminos: el modelo que se
 * exporta hoy, el que se exportó antes (que la trae «músculo» con su nombre original al lado) y la fila que el taller
 * ya había declarado, que solo arregla la migración.
 */

const cuadrado = (nombre: string, sistema: string): PiezaLeida => ({
  id: nombre,
  nombre,
  sistema,
  posiciones: new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]),
  normales: new Int16Array([0, 0, 32767, 0, 0, 32767, 0, 0, 32767, 0, 0, 32767]),
  indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
})

describe('el papel de la pieza', () => {
  it('la cintilla de los dos lados es fascia, aunque su sistema sea el conectivo', () => {
    expect(rolDeLaPieza({ nombre: 'Right iliotibial tract', sistema: 'connective' })).toBe('fascia')
    expect(rolDeLaPieza({ nombre: 'Left iliotibial tract', sistema: 'connective' })).toBe('fascia')
  })

  it('lo demás sigue el papel de su sistema', () => {
    // Un tendón también es conectivo, y se aparta con el músculo: no se incide con la fascia.
    expect(rolDeLaPieza({ nombre: 'Patellar ligament', sistema: 'connective' })).toBe('musculo')
    expect(rolDeLaPieza({ nombre: 'Fascia lata', sistema: 'fascia-profunda' })).toBe('fascia')
    expect(rolDeLaPieza({ nombre: 'Right femur', sistema: 'skeletal' })).toBe('hueso')
  })

  it('los nombres de la tabla existen en el atlas, y su sistema no se toca', () => {
    // Si el atlas se regenerara con otro nombre, la tabla dejaría de servir sin que nada fallase: esta prueba es ese fallo.
    const crudo = JSON.parse(readFileSync(join(process.cwd(), 'public', 'atlas', 'catalogo.json'), 'utf8')) as CatalogoDelAtlas
    const catalogo = corregirCatalogo(crudo)
    for (const nombre of Object.keys(PAPEL_POR_NOMBRE)) {
      const pieza = catalogo.piezas.find((p) => p.nombre === nombre)
      expect(pieza, nombre).toBeDefined()
      // Sigue en el conectivo: con «fascia-profunda», el exportador daría la zona por servida y no generaría la fascia
      // lata, y el visor del atlas la pintaría translúcida como las envolturas.
      expect(pieza!.sistema).toBe('connective')
    }
  })
})

describe('el modelo que se exporta hoy', () => {
  it('suelta, sale fascia, con su sistema y su nombre original al lado', () => {
    const [objeto] = agruparParaGlb([cuadrado('Right iliotibial tract', 'connective')], {
      protagonistas: ['Right iliotibial tract'],
    })
    expect(objeto.extras).toMatchObject({ rol: 'fascia', sistema: 'connective', nombreOriginal: 'Right iliotibial tract' })
  })
})

describe('el modelo exportado antes de D-468', () => {
  // Lo que escribía el exportador: «músculo», con el nombre original al lado.
  const cintilla = {
    rol: 'musculo',
    etiqueta: 'Cintilla iliotibial derecha',
    sistema: 'connective',
    nombreOriginal: 'Right iliotibial tract',
  }

  it('la cintilla se lee como fascia, en el taller y en la consola', () => {
    expect(propuestaDelNodo('Cintilla_iliotibial_derecha_1', cintilla)?.rol).toBe('fascia')
    const enLaConsola = piezasConLasDelModelo([], [{ nodo: 'Cintilla_iliotibial_derecha_1', datos: cintilla }])
    expect(enLaConsola.map((p) => p.rol)).toEqual(['fascia'])
  })

  it('solo se corrige el «músculo»: otro papel escrito en el archivo lo eligió alguien', () => {
    expect(propuestaDelNodo('Cintilla_iliotibial_derecha_1', { ...cintilla, rol: 'hueso' })?.rol).toBe('hueso')
    // Y otro conectivo con su nombre sigue siendo músculo.
    const tendon = { ...cintilla, etiqueta: 'Ligamento rotuliano', nombreOriginal: 'Patellar ligament' }
    expect(propuestaDelNodo('Ligamento_rotuliano', tendon)?.rol).toBe('musculo')
  })

  it('una fila ya declarada «músculo» manda sobre el archivo: por eso la migración', () => {
    const declarada = { nodo: 'Cintilla_iliotibial_derecha_1', rol: 'musculo' as const, etiqueta: 'Cintilla iliotibial derecha' }
    const enLaConsola = piezasConLasDelModelo([declarada], [{ nodo: 'Cintilla_iliotibial_derecha_1', datos: cintilla }])
    expect(enLaConsola.map((p) => p.rol)).toEqual(['musculo'])
  })
})

describe('la migración de las filas declaradas', () => {
  const nombre = '20261128_120000_cintilla_iliotibial_como_fascia'
  const texto = readFileSync(join(process.cwd(), 'src', 'migrations', `${nombre}.ts`), 'utf8')

  it('está en la lista que aplica el despliegue', () => {
    expect(migrations.map((m) => m.name)).toContain(nombre)
  })

  it('cada `execute` lleva una sola orden', () => {
    // El patrón va como parámetro y la consulta sale preparada: PostgreSQL no admite dos órdenes en una, y el
    // despliegue se pararía en esta migración.
    const ordenes = [...texto.matchAll(/sql`([^`]*)`/g)].map((m) => m[1])
    expect(ordenes.length).toBeGreaterThan(0)
    for (const orden of ordenes) expect(orden.match(/UPDATE/g)?.length).toBe(1)
  })

  it('solo toca las filas «músculo» de la cintilla, con el guion bajo tomado al pie de la letra', () => {
    // Sin el escape, el «_» del LIKE vale cualquier carácter: «Cintilla iliotibial» con espacio también entraría, y
    // aquí no importa, pero un patrón que dice más de lo que se quiere acaba tocando lo que no debía.
    expect(texto).toContain(String.raw`const CINTILLA = 'Cintilla\\_iliotibial%'`)
    expect(texto).toMatch(/SET "rol" = 'fascia' WHERE "rol" = 'musculo' AND "nodo" LIKE \$\{CINTILLA\}/)
  })
})
