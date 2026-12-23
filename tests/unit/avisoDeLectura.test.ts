import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { alCambiarLaLectura, alPedirCambioDeLectura, contarCambioDeLectura, pedirCambioDeLectura } from '@/lib/avisoDeLectura'

/** La casilla de arriba y el botón del final de la ficha son la misma marca (D-499). */

const FICHA = { coleccion: 'patologias', documentoId: '2' }
const OTRA = { coleccion: 'casos-ao', documentoId: '2' }

// Las pruebas corren sin navegador: de `window` solo hacen falta los avisos, y eso lo da `EventTarget`.
beforeEach(() => vi.stubGlobal('window', new EventTarget()))
afterEach(() => vi.unstubAllGlobals())

describe('el aviso de lectura', () => {
  it('el pedido llega a la casilla de esa ficha y no a la de otra', () => {
    const esta = vi.fn()
    const otra = vi.fn()
    alPedirCambioDeLectura(FICHA, esta)
    alPedirCambioDeLectura(OTRA, otra)
    pedirCambioDeLectura(FICHA)
    expect(esta).toHaveBeenCalledTimes(1)
    expect(otra).not.toHaveBeenCalled()
  })

  it('el botón del final se entera de cómo quedó la marca, también cuando se deshace', () => {
    const oido = vi.fn()
    alCambiarLaLectura(FICHA, oido)
    contarCambioDeLectura(FICHA, true)
    contarCambioDeLectura(FICHA, false)
    contarCambioDeLectura(OTRA, true)
    expect(oido.mock.calls).toEqual([[true], [false]])
  })

  it('al irse de la ficha se deja de escuchar', () => {
    const oido = vi.fn()
    alCambiarLaLectura(FICHA, oido)()
    contarCambioDeLectura(FICHA, true)
    expect(oido).not.toHaveBeenCalled()
  })
})
