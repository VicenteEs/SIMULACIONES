/**
 * Decide, una vez por pasada y antes de la primera prueba, contra qué base
 * corren las de integración (P-018, C2). La regla está en
 * `src/lib/baseDePruebas.ts`; aquí solo se aplica.
 *
 * Va en `globalSetup` y no en `tests/setup.ts` porque comprobar la marca es
 * abrir una conexión, y `setupFiles` corre antes de cada archivo de prueba: una
 * conexión por archivo, cientos por pasada, y con la base apagada, cientos de
 * esperas. Aquí se abre una y la decisión les llega a todos con `provide`;
 * `tests/setup.ts` la recoge con `inject` y la pone en `DATABASE_URI`.
 *
 * El `.env` se carga también aquí porque esto corre en el proceso principal de
 * Vitest, no en los de las pruebas, y es en él donde están `DATABASE_URI` y,
 * si se puso, `BASE_DE_PRUEBAS`.
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import type { TestProject } from 'vitest/node'
import { decidirLaBaseDePruebas, leerLaMarca, type DecisionDeLaBase } from '../src/lib/baseDePruebas'

declare module 'vitest' {
  export interface ProvidedContext {
    baseDePruebas: DecisionDeLaBase
  }
}

export default async function prepararLaBaseDePruebas(proyecto: TestProject) {
  const archivo = resolve(process.cwd(), '.env')
  if (existsSync(archivo)) {
    process.loadEnvFile(archivo)
  }
  proyecto.provide('baseDePruebas', await decidirLaBaseDePruebas(process.env, leerLaMarca))
}
