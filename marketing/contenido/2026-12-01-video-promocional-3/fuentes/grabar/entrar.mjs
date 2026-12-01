// Entra con la cuenta de prueba de la base desechable (55441). La clave se lee del archivo y no se escribe en ningún
// registro: solo se dice adónde llevó la entrada.
import { readFileSync } from 'node:fs'

export default async function entrar({ pagina, S, BASE }) {
  const { clave } = JSON.parse(readFileSync(`${S}/cuenta-de-prueba.json`, 'utf8'))
  await pagina.setViewportSize({ width: 1600, height: 900 })
  await pagina.goto(`${BASE}/entrar`, { waitUntil: 'networkidle', timeout: 180000 })
  await pagina.fill('input[type=email]', 'mirar-simulador@prueba.invalid')
  await pagina.fill('input[type=password]', clave)
  await Promise.all([pagina.waitForURL((u) => !u.pathname.startsWith('/entrar'), { timeout: 120000 }), pagina.click('button[type=submit]')])
  console.log('dentro:', pagina.url())
  // Desde P-011 cada cuenta acepta el aviso al entrar: si aparece, se acepta para seguir.
  await pagina.waitForTimeout(2500)
  const aviso = await pagina.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /^(Acepto|Aceptar)/.test(x.innerText.trim()))
    if (!b) return 'sin aviso'
    b.click(); return 'aviso aceptado: ' + b.innerText.trim()
  })
  console.log(aviso)
}
