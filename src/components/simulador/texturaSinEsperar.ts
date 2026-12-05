import * as THREE from 'three'

/**
 * Una textura que se abre fuera del hilo principal (D-486).
 *
 * `TextureLoader` trae un `<img>`, y el navegador no lo descomprime hasta que la tarjeta lo pide: en pleno dibujo. La de los
 * pliegues de la tela, de 4 millones de píxeles, congelaba la página medio segundo en un equipo lento, justo al aparecer el
 * paciente. `createImageBitmap` la descomprime aparte y entrega los píxeles hechos. Las opciones son las de `GLTFLoader`:
 * sin voltear, sin premultiplicar y sin convertir el color, que en un mapa de normales no es color.
 *
 * La textura existe desde ya, vacía, para que el material nazca con ella puesta; los píxeles no viajan hasta `pedir`. Lo que la
 * lleve no se enseña antes de que termine: un mapa de normales vacío deja la tela negra.
 */
export function texturaSinEsperar(url: string, alLlegar: () => void): { textura: THREE.Texture; pedir: () => Promise<void> } {
  const textura = new THREE.Texture()
  const poner = (imagen: ImageBitmap | HTMLImageElement | ImageData) => {
    textura.image = imagen
    textura.needsUpdate = true
    alLlegar()
  }
  const pedir = async () => {
    try {
      // Sin `createImageBitmap` —navegadores viejos, y las pruebas— como siempre.
      if (typeof createImageBitmap !== 'function') {
        poner(await new THREE.ImageLoader().loadAsync(url))
        return
      }
      const respuesta = await fetch(url)
      if (!respuesta.ok) throw new Error(`${url} respondió ${respuesta.status}`)
      poner(await createImageBitmap(await respuesta.blob(), { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
    } catch {
      // Sin su relieve, la tela lisa: un píxel que mira de frente. Vacía, la textura la dejaría negra.
      if (typeof ImageData === 'function') poner(new ImageData(new Uint8ClampedArray([128, 128, 255, 255]), 1, 1))
    }
  }
  return { textura, pedir }
}
