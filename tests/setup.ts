/**
 * Preparación del entorno de pruebas.
 *
 * Next.js carga `.env` por su cuenta, pero Vitest no. Sin esto,
 * `DATABASE_URI` y `PAYLOAD_SECRET` no existen y las pruebas de integración se
 * omiten en silencio aunque la base esté levantada.
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { inject } from 'vitest'
import { URI_RECHAZADA } from '../src/lib/baseDePruebas'

const archivo = resolve(process.cwd(), '.env')
if (existsSync(archivo)) {
  process.loadEnvFile(archivo)
}

// Ninguna prueba manda correo de verdad (O-062). En el servidor el `.env` es el
// de producción, con las credenciales de cPanel, y las de integración crean
// comentarios: cada uno intentaba avisar a los administradores por el SMTP real
// —60 intentos en una pasada, contra la cuota por hora que comparten todos los
// avisos—. `hayCorreo()` y `payload.config.ts` deciden por esta variable, así
// que vaciarla basta. Va después de cargar el `.env`, que es quien la trae; la
// prueba que necesite un servidor de correo se pone el suyo, falso, como ya
// hacen las de `src/correo`.
process.env.SMTP_HOST = ''

// La base de las pruebas no es la del `.env` (P-018, C2). El `.env` es el de la
// aplicación: en Windows lleva a la base de desarrollo del dueño, y en un
// servidor a la de producción. Una pasada de integración que lo tomó tal cual
// dejó filas de prueba en la del dueño (D-447). La base la decide
// `prepararLaBaseDePruebas.ts`, una vez por pasada, y solo vale una marcada
// como desechable; si no la hay, `DATABASE_URI` lleva a ninguna parte y el
// motivo queda en `MOTIVO_SIN_BASE_DE_PRUEBAS`, que las guardias de las de
// integración ponen delante de su fallo. Va después de `loadEnvFile`, que no
// pisa una variable ya puesta, pero sí la pisaría esta línea si fuera antes.
//
// Sin la preparación —otra configuración de Vitest que no la declare—,
// `inject` no trae nada y se trata como una base rechazada: es preferible no
// probar a probar contra la base que no es.
const base = inject('baseDePruebas') ?? {
  uri: URI_RECHAZADA,
  motivo: 'No corrió tests/prepararLaBaseDePruebas.ts (falta en el globalSetup de la configuración de Vitest).',
}
process.env.DATABASE_URI = base.uri
process.env.MOTIVO_SIN_BASE_DE_PRUEBAS = base.motivo ?? ''
