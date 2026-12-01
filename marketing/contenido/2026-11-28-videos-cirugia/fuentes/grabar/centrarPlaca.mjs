// La placa puesta y sin fijar, corrida a lo largo del hueso hasta que el foco le quede al medio: 4 agujeros sobre cada
// fragmento. Al caer donde se hizo clic quedaba con 3 y 5 (la oblicua corta la cara medial más abajo de donde se ve el
// centro del hueso), y así los tornillos «tres por fragmento» del guion no caben: el de carga quedaba en el mismo
// fragmento que el neutro.
import { sonda } from './utiles.mjs'
import { elegirMovimiento } from './cirugia.mjs'

const cuentas = (a) => {
  const c = { D: 0, P: 0 }
  for (const [k, v] of Object.entries(a?.agujerosPorTrozo || {})) c[k.includes('distal') ? 'D' : 'P'] = v
  return c
}

/** Devuelve el asiento final. `alCuadro` se llama tras cada paso para grabarlo. */
export async function centrarPlaca(pagina, alCuadro = null, { holguraMax = 1.5, extra = 2, tope = 40 } = {}) {
  let a = await sonda(pagina, 'asientoDeLaPlaca')
  let c = cuentas(a)
  if (c.D === c.P) return a
  console.log('  ', await elegirMovimiento(pagina, 'Trasladar', 'Proximal'))
  await pagina.waitForTimeout(300)
  // ArrowLeft lleva la placa hacia distal (ensayado): el fragmento con menos agujeros es hacia donde hay que correrla.
  const tecla = c.D < c.P ? 'Shift+ArrowLeft' : 'Shift+ArrowRight'
  let k = 0
  while (c.D !== c.P && k < tope) {
    await pagina.keyboard.press(tecla); await pagina.waitForTimeout(140); k++
    a = await sonda(pagina, 'asientoDeLaPlaca'); c = cuentas(a)
    if (alCuadro) await alCuadro()
  }
  // Unos pasos más dentro del tramo de 4 y 4, para que el foco no quede justo bajo el agujero del borde, mientras asiente.
  for (let e = 0; e < extra && c.D === c.P; e++) {
    await pagina.keyboard.press(tecla); await pagina.waitForTimeout(140)
    const n = await sonda(pagina, 'asientoDeLaPlaca'), cn = cuentas(n)
    if (cn.D !== cn.P || n.holguraMediaMm > holguraMax) {
      await pagina.keyboard.press(tecla.includes('Left') ? 'Shift+ArrowRight' : 'Shift+ArrowLeft'); await pagina.waitForTimeout(140)
      a = await sonda(pagina, 'asientoDeLaPlaca'); break
    }
    a = n; c = cn
    if (alCuadro) await alCuadro()
  }
  await pagina.keyboard.press('Escape')
  console.log('  centrada en', k, 'pasos:', JSON.stringify(cuentas(a)), a.holguraMediaMm, 'mm', a.desvioDelEjeGrados, '°')
  return a
}
