// Corre una fase de pcompleta.mjs sobre la pestaña tal como está, sin recargar: `FASE=capasDespues GRABAR=1 node cdp.mjs
// solo-fase.mjs`. Hace falta para volver a grabar las capas de la pierna operada: recargar con «Seguir donde lo dejó»
// devuelve la piel cortada y sin la marca de la cara de dentro, el abultamiento se queda en 0 mm y las cabezas de los
// tornillos asoman por la piel cerrada (ensayo-cierre.log, 2026-12-01). Sin recargar, la piel sigue marcada.
import { FASES } from './pcompleta.mjs'
import { cuadrada } from './utiles2.mjs'
import { nuevaToma } from './cirugia.mjs'
import { ponerMirar } from './e4.mjs'
import { vista } from './utiles2.mjs'

export default async function soloFase(ctx) {
  const { pagina, S } = ctx
  const nombre = process.env.FASE
  if (!FASES[nombre]) throw new Error('no hay fase ' + nombre + '; hay ' + Object.keys(FASES).join(', '))
  const c = { pagina, contexto: ctx.contexto, S }
  c.cdp = await cuadrada(pagina, ctx.contexto)
  c.t = nuevaToma(pagina, { send: (...a) => c.cdp.send(...a) }, S, process.env.GRABAR === '1')
  await ponerMirar(pagina, false)
  const t0 = Date.now()
  console.log('== fase', nombre, '(sin recargar)')
  await FASES[nombre](c)
  await vista(pagina, c.cdp, S, `k-${nombre}`)
  console.log('   ', ((Date.now() - t0) / 1000).toFixed(0), 's')
}
