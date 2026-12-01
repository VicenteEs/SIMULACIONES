import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
export default async function publicar({ contexto, S }) {
  mkdirSync(`${S}/posts`, { recursive: true })
  const p = await contexto.newPage()
  await p.setViewportSize({ width: 1080, height: 1350 })
  await p.goto(pathToFileURL(`${S}/montaje/publicaciones.html`).href)
  await p.evaluate(() => document.fonts.ready)
  for (const id of await p.evaluate(() => window.LISTA)) {
    await p.evaluate((id) => window.pintar(id), id)
    await p.screenshot({ path: `${S}/posts/${id}.png` })
  }
  await p.close()
}
