import * as THREE from 'three'
import { avanzarElHundimiento, hundimientoMm, hundimientoQueCabe, sinHundir, totalHundido, type Apoyo } from '@/lib/tejidoQueCede'

/**
 * El hoyo que deja el instrumento al apoyarse, en la tarjeta (D-489). El cálculo está en `tejidoQueCede.ts`; aquí, lo que lee el
 * sombreador y el sitio donde se apoya.
 *
 * Los uniformes son de la página y no de cada material: la piel, la grasa, la fascia y el músculo ceden juntos bajo la misma punta, y
 * un material que se vista después —cada corte los estrena— se entera sin que nadie se lo diga.
 */
export const UNIFORMES_DEL_TEJIDO = {
  uCedePunto: { value: new THREE.Vector3() },
  /** Hacia fuera de la piel, en el mundo. */
  uCedeNormal: { value: new THREE.Vector3(0, 1, 0) },
  /** Cuánto se hunde, el radio del hoyo y el grosor hasta el hueso, en unidades de la escena. Con el primero en 0 no pasa nada. */
  uCedeMedidas: { value: new THREE.Vector3(0, 1, 1) },
}

export const CEDE_DECLARACIONES = /* glsl */ `
uniform vec3 uCedePunto;
uniform vec3 uCedeNormal;
uniform vec3 uCedeMedidas;
`

/**
 * Va después de `project_vertex`, y corrige lo ya proyectado: `transformed` se queda como estaba, y con él los poros, que son ruido
 * en el espacio del objeto y tienen que hundirse con la piel y no resbalar por ella.
 *
 * El hundimiento baja hasta cero en el hueso (`1 + altura / grosor`): las capas se aprietan sin cruzarse, y las que quedan al otro
 * lado del miembro no se mueven.
 */
export const CEDE_EN_EL_VERTICE = /* glsl */ `
if ( uCedeMedidas.x > 0.0 ) {
	vec4 sitioDelVertice = vec4( transformed, 1.0 );
	#ifdef USE_INSTANCING
		sitioDelVertice = instanceMatrix * sitioDelVertice;
	#endif
	vec3 desdeElApoyo = ( modelMatrix * sitioDelVertice ).xyz - uCedePunto;
	float altura = dot( desdeElApoyo, uCedeNormal );
	vec3 alLado = ( desdeElApoyo - altura * uCedeNormal ) / uCedeMedidas.y;
	float cuanto = uCedeMedidas.x * exp( -0.5 * dot( alLado, alLado ) ) * clamp( 1.0 + altura / uCedeMedidas.z, 0.0, 1.0 );
	mvPosition.xyz -= mat3( viewMatrix ) * uCedeNormal * cuanto;
	gl_Position = projectionMatrix * mvPosition;
	#ifndef FLAT_SHADED
		vNormal = normalize( vNormal - mat3( viewMatrix ) * alLado * ( cuanto / uCedeMedidas.y ) );
	#endif
}
`

/** El radio del hoyo, en mm: el de una punta, no el de un dedo. */
const RADIO_MM: Record<Apoyo, number> = { posado: 8, apretado: 9, hoja: 5 }

/** Lo más hondo que se busca el hueso, en mm. Más allá el tejido ya da todo lo que da. */
const GROSOR_MAXIMO_MM = 60

/**
 * Lo que hay de tejido bajo un punto hasta el hueso, en mm: lo menor entre lo que mide la punta misma y cuatro sitios a su alrededor.
 * Junto a la cresta de la tibia, un centímetro al lado la piel ya está sobre el hueso, y el hoyo la metería en él.
 */
export function grosorHastaElHueso(punto: THREE.Vector3, normal: THREE.Vector3, huesos: THREE.Object3D[], unidadesPorMm: number): number {
  const alLado = new THREE.Vector3().crossVectors(normal, Math.abs(normal.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize()
  const alOtro = new THREE.Vector3().crossVectors(normal, alLado)
  const hacia = normal.clone().negate()
  const tope = GROSOR_MAXIMO_MM * unidadesPorMm
  let menor = tope
  for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const origen = punto.clone().addScaledVector(alLado, a * RADIO_MM.apretado * unidadesPorMm).addScaledVector(alOtro, b * RADIO_MM.apretado * unidadesPorMm)
    const golpe = new THREE.Raycaster(origen, hacia, 0, menor).intersectObjects(huesos, false)[0]
    if (golpe) menor = golpe.distance
  }
  return menor / unidadesPorMm
}

export interface TejidoEnLaEscena {
  /** Apoya la punta ahí, o la levanta con `null`. `instrumento` baja con la piel: si no, queda en el aire sobre su propio hoyo. */
  apoyar(sitio: { punto: THREE.Vector3; normal: THREE.Vector3; grosorMm: number; corta: boolean; instrumento: THREE.Object3D; unidadesPorMm: number } | null): void
  /** Se aprieta mientras el botón está pulsado. */
  apretar(si: boolean): void
  /** El cuadro siguiente. Devuelve si hay que volver a dibujar. */
  avanzar(ahora: number): boolean
  /** Vuelve todo a su sitio de golpe: al apagar la prueba y al cerrar el simulador. */
  soltarlo(): void
}

export function crearTejidoEnLaEscena(): TejidoEnLaEscena {
  const hundido = sinHundir()
  const { uCedePunto, uCedeNormal, uCedeMedidas } = UNIFORMES_DEL_TEJIDO
  let sitio: Parameters<TejidoEnLaEscena['apoyar']>[0] = null
  const baseDelInstrumento = new THREE.Vector3()
  let unidadesPorMm = 1
  let apretando = false
  let antes = 0
  /** Lo hundido, en unidades de la escena. Al pasar de la pantorrilla a la cresta lo de antes ya no cabe: se recorta. */
  const hondo = () => (sitio ? hundimientoQueCabe(totalHundido(hundido), sitio.grosorMm) : totalHundido(hundido)) * unidadesPorMm
  return {
    apoyar(nuevo) {
      sitio = nuevo
      if (!nuevo) return
      unidadesPorMm = nuevo.unidadesPorMm
      baseDelInstrumento.copy(nuevo.instrumento.position)
      uCedePunto.value.copy(nuevo.punto)
      uCedeNormal.value.copy(nuevo.normal)
      const apoyo: Apoyo = nuevo.corta ? 'hoja' : apretando ? 'apretado' : 'posado'
      uCedeMedidas.value.y = RADIO_MM[apoyo] * unidadesPorMm
      uCedeMedidas.value.z = Math.max(nuevo.grosorMm, 0.5) * unidadesPorMm
      uCedeMedidas.value.x = hondo()
      // El instrumento se acaba de posar en la piel sin hundir: baja ya lo que la piel tiene bajado, y no en el cuadro siguiente.
      nuevo.instrumento.position.addScaledVector(nuevo.normal, -hondo())
    },
    apretar(si) {
      apretando = si
    },
    avanzar(ahora) {
      const dt = Math.min(0.25, (ahora - antes) / 1000)
      antes = ahora
      const apoyo: Apoyo = apretando ? (sitio?.corta ? 'hoja' : 'apretado') : 'posado'
      if (!avanzarElHundimiento(hundido, sitio ? hundimientoMm(sitio.grosorMm, apoyo) : 0, dt)) return false
      uCedeMedidas.value.x = hondo()
      if (sitio) sitio.instrumento.position.copy(baseDelInstrumento).addScaledVector(sitio.normal, -hondo())
      return true
    },
    soltarlo() {
      sitio = null
      Object.assign(hundido, sinHundir())
      uCedeMedidas.value.x = 0
    },
  }
}
