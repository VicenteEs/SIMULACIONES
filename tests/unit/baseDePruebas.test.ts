import { describe, it, expect } from 'vitest'
import {
  MARCA_DE_DESECHABLE,
  URI_RECHAZADA,
  decidirLaBaseDePruebas,
  nombreDeLaBase,
  uriDeLaBaseDePruebas,
} from '@/lib/baseDePruebas'

// P-018, C2: la integración solo corre contra una base marcada como desechable.
// Las cadenas llevan una contraseña de mentira para comprobar que no sale en
// ningún mensaje.
const DE_LA_APP = 'postgres://trauma:clave-de-mentira@127.0.0.1:5432/trauma'

describe('cuál es la base de pruebas', () => {
  it('es BASE_DE_PRUEBAS cuando está puesta, aunque haya DATABASE_URI', () => {
    expect(
      uriDeLaBaseDePruebas({ BASE_DE_PRUEBAS: 'postgres://trauma@127.0.0.1:55436/integracion', DATABASE_URI: DE_LA_APP }),
    ).toBe('postgres://trauma@127.0.0.1:55436/integracion')
  })

  it('sin ella, es la del .env con _pruebas al final, en el mismo servidor y con las mismas credenciales', () => {
    expect(uriDeLaBaseDePruebas({ DATABASE_URI: DE_LA_APP })).toBe(
      'postgres://trauma:clave-de-mentira@127.0.0.1:5432/trauma_pruebas',
    )
  })

  it('nunca es la misma base del .env', () => {
    expect(uriDeLaBaseDePruebas({ DATABASE_URI: DE_LA_APP })).not.toBe(DE_LA_APP)
  })

  it('conserva los parámetros de la cadena, como el sslmode', () => {
    expect(uriDeLaBaseDePruebas({ DATABASE_URI: 'postgres://u:p@db.ejemplo:5432/trauma?sslmode=require' })).toBe(
      'postgres://u:p@db.ejemplo:5432/trauma_pruebas?sslmode=require',
    )
  })

  it('a una que ya termina en _pruebas no le añade otro', () => {
    expect(uriDeLaBaseDePruebas({ DATABASE_URI: 'postgres://u@h:1/trauma_pruebas' })).toBe('postgres://u@h:1/trauma_pruebas')
  })

  it('sin ninguna de las dos, o con una que no se entiende, no hay base', () => {
    expect(uriDeLaBaseDePruebas({})).toBeNull()
    expect(uriDeLaBaseDePruebas({ BASE_DE_PRUEBAS: '  ', DATABASE_URI: '' })).toBeNull()
    expect(uriDeLaBaseDePruebas({ DATABASE_URI: 'esto no es una cadena' })).toBeNull()
    expect(uriDeLaBaseDePruebas({ DATABASE_URI: 'postgres://u@h:1/' })).toBeNull()
  })
})

describe('el nombre de la base en los mensajes', () => {
  it('dice servidor, puerto y base, y nunca la contraseña', () => {
    expect(nombreDeLaBase(DE_LA_APP)).toBe('127.0.0.1:5432/trauma')
    expect(nombreDeLaBase('postgres://u:p@db.ejemplo/trauma')).toBe('db.ejemplo:5432/trauma')
    expect(nombreDeLaBase('no es una cadena')).toBe('(una cadena de conexión que no se entiende)')
  })
})

describe('qué base usan las pruebas', () => {
  const conMarca = (marca: string | null) => async () => marca

  it('la marcada como desechable', async () => {
    const decision = await decidirLaBaseDePruebas({ DATABASE_URI: DE_LA_APP }, conMarca(MARCA_DE_DESECHABLE))
    expect(decision).toEqual({
      uri: 'postgres://trauma:clave-de-mentira@127.0.0.1:5432/trauma_pruebas',
      nombre: '127.0.0.1:5432/trauma_pruebas',
      motivo: null,
    })
  })

  it('una sin la marca no se usa, aunque se haya pedido por su nombre', async () => {
    const leidas: string[] = []
    const decision = await decidirLaBaseDePruebas({ BASE_DE_PRUEBAS: DE_LA_APP }, async (uri) => {
      leidas.push(uri)
      return null
    })
    expect(leidas).toEqual([DE_LA_APP])
    expect(decision.uri).toBe(URI_RECHAZADA)
    expect(decision.motivo).toContain('127.0.0.1:5432/trauma no está marcada como desechable')
    expect(decision.motivo).toContain('npm run db:pruebas')
    expect(decision.motivo).not.toContain('clave-de-mentira')
  })

  it('un comentario cualquiera no es la marca', async () => {
    const decision = await decidirLaBaseDePruebas({ DATABASE_URI: DE_LA_APP }, conMarca('base desechable, creo'))
    expect(decision.uri).toBe(URI_RECHAZADA)
  })

  it('una que no responde tampoco, y el motivo dice por qué', async () => {
    const decision = await decidirLaBaseDePruebas({ DATABASE_URI: DE_LA_APP }, async () => {
      throw new Error('database "trauma_pruebas" does not exist')
    })
    expect(decision.uri).toBe(URI_RECHAZADA)
    expect(decision.motivo).toContain('database "trauma_pruebas" does not exist')
    expect(decision.motivo).toContain('npm run db:pruebas')
  })

  it('sin ninguna cadena no pregunta a nadie', async () => {
    let preguntas = 0
    const decision = await decidirLaBaseDePruebas({}, async () => {
      preguntas++
      return MARCA_DE_DESECHABLE
    })
    expect(preguntas).toBe(0)
    expect(decision).toMatchObject({ uri: URI_RECHAZADA, nombre: null })
    expect(decision.motivo).toContain('BASE_DE_PRUEBAS')
  })

  it('la dirección rechazada no lleva a ninguna base de la máquina', () => {
    // Ni vacía —`pg` iría a localhost:5432 con el usuario del sistema— ni a un
    // puerto en el que pueda haber un PostgreSQL.
    const url = new URL(URI_RECHAZADA)
    expect(url.hostname).toBe('127.0.0.1')
    expect(url.port).toBe('1')
  })
})
