// Entra con la cuenta de prueba local en el segundo Edge (la clave se lee del archivo, no se escribe aquí).
import { readFileSync } from 'node:fs'
export default async function entrar({ pagina, S, BASE }) {
  const { clave } = JSON.parse(readFileSync(`${S}/cuenta-de-prueba.json`, 'utf8'))
  await pagina.goto(`${BASE}/entrar`, { waitUntil: 'networkidle', timeout: 180000 })
  await pagina.fill('input[type=email]', 'mirar-simulador@prueba.invalid')
  await pagina.fill('input[type=password]', clave)
  await Promise.all([pagina.waitForURL((u) => !u.pathname.startsWith('/entrar'), { timeout: 90000 }), pagina.click('button[type=submit]')])
  console.log('dentro:', pagina.url())
}
