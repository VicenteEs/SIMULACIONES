'use client'

import { Fragment, useEffect, useId, useState } from 'react'
import { X } from 'lucide-react'
import {
  EL_PLANO,
  HILOS_DEL_CIERRE,
  HILOS_DEL_SUBCUTANEO,
  PUNTOS_DEL_CIERRE,
  hiloDelCierre,
  hiloDelSubcutaneo,
  type FamiliaDeHilo,
  type PlanoQueSeCierra,
  type TipoDePunto,
} from '@/lib/cierreDeUnClic'
import type { HiloDeSutura } from '@/lib/sutura'

/**
 * El cuadro «Cerrar la herida» (P-013, pedido 16 de Cristóbal): «Pondría algo como "cerrar fascia" y que permita elegir el
 * hilo y su diámetro y pinchar la fascia y que quede toda cerrada [...] Elegir el hilo "nylon, monocryl, corchetes" y que al
 * pinchar la piel, que quede cerrado».
 *
 * Una fila por plano, de lo profundo a lo superficial, con su hilo, su calibre y su punto. «Cerrar» no cierra todavía: arma el
 * cierre, y es el clic sobre ese plano en el paciente el que lo cierra entero (\`cerrarElPlanoDeUnClic\` en el lienzo). Así se
 * sigue aprendiendo dónde está cada plano, que es lo que enseña el cierre por planos, sin coser punto por punto lo que ya se
 * sabe coser. El cuadro no tapa el centro del lienzo: va abajo a la izquierda, porque el clic que cierra es sobre la herida.
 *
 * El punto (corrido, simple, intradérmico) y la fila del celular subcutáneo llegaron con D-434: «podrías ofrecerme el tipo de
 * punto, plano a suturar y material de la sutura», con el ejemplo de fascia en Vicryl 2-0 corrido, subcutáneo en Vicryl 3-0
 * corrido y piel en nailon 3-0 simple o corchetes. El subcutáneo no es una capa de estos modelos —la grasa va pegada a la piel
 * (P-012 E8)—: su fila se cierra con su botón, sin picar, y queda anotada sin dibujarse.
 */

export interface EstadoDelPlanoQueSeCierra {
  plano: PlanoQueSeCierra
  /** El plano tiene herida: sin ella no hay nada que cerrar. */
  conHerida: boolean
  /** Cuánto está cerrada su herida, de 0 a 1. */
  cierre: number
}

/** El subcutáneo (D-434): si se puede cerrar ya —la piel tiene herida y sigue abierta— y con qué se cerró, si se cerró. */
export interface EstadoDelSubcutaneo {
  sePuedeCerrar: boolean
  cerradoCon: string | null
}

const NOMBRE_DE_LA_FILA: Readonly<Record<PlanoQueSeCierra, string>> = { fascia: 'Fascia', piel: 'Piel' }

interface Eleccion {
  clave: string
  calibre: string | null
  punto: TipoDePunto | null
}

/** Lo que se ofrece primero en cada plano: el hilo habitual con su calibre y su punto habituales. */
const ELECCION_INICIAL: Readonly<Record<PlanoQueSeCierra | 'subcutaneo', Eleccion>> = {
  fascia: { clave: 'vicryl', calibre: '2-0', punto: 'corrido' },
  subcutaneo: { clave: 'vicryl', calibre: '3-0', punto: 'corrido' },
  piel: { clave: 'nylon', calibre: '3-0', punto: 'simple' },
}

/** El hilo, el calibre y el punto de una fila: la familia elegida y, dentro de ella, lo elegido si lo ofrece. */
function lineaDeLaFila(familias: readonly FamiliaDeHilo[], elegida: Eleccion) {
  const familia = familias.find((f) => f.clave === elegida.clave) ?? familias[0]
  const calibre = elegida.calibre && familia.calibres.includes(elegida.calibre) ? elegida.calibre : familia.calibrePorDefecto
  const punto = elegida.punto && familia.puntos.includes(elegida.punto) ? elegida.punto : (familia.puntos[0] ?? null)
  return { familia, calibre, punto }
}

/** Los botones del hilo, el calibre y el punto de una fila. */
function ElegirHilo({
  familias,
  elegida,
  etiqueta,
  alCambiar,
}: {
  familias: readonly FamiliaDeHilo[]
  elegida: Eleccion
  etiqueta: string
  alCambiar: (nueva: Eleccion) => void
}) {
  const { familia, calibre, punto } = lineaDeLaFila(familias, elegida)
  return (
    <>
      <div className="consola-cuadro-cierre-hilos" role="radiogroup" aria-label={`Hilo para ${etiqueta}`}>
        {familias.map((f) => (
          <button
            key={f.clave}
            type="button"
            role="radio"
            aria-checked={f.clave === familia.clave}
            className={`consola-cuadro-cierre-hilo${f.clave === familia.clave ? ' elegido' : ''}`}
            title={f.descripcion}
            onClick={() => alCambiar({ clave: f.clave, calibre: f.calibrePorDefecto, punto: f.puntos[0] ?? null })}
          >
            {f.nombre}
          </button>
        ))}
      </div>
      {familia.calibres.length > 0 ? (
        <label className="consola-cuadro-cierre-calibre">
          <span>Calibre</span>
          <select value={calibre ?? ''} onChange={(e) => alCambiar({ clave: familia.clave, calibre: e.target.value, punto })}>
            {familia.calibres.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {familia.puntos.length > 0 ? (
        <div className="consola-cuadro-cierre-hilos" role="radiogroup" aria-label={`Punto para ${etiqueta}`}>
          <span className="consola-cuadro-cierre-rotulo">Punto</span>
          {familia.puntos.map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={p === punto}
              className={`consola-cuadro-cierre-hilo${p === punto ? ' elegido' : ''}`}
              title={PUNTOS_DEL_CIERRE[p].descripcion}
              onClick={() => alCambiar({ clave: familia.clave, calibre, punto: p })}
            >
              {PUNTOS_DEL_CIERRE[p].nombre}
            </button>
          ))}
        </div>
      ) : null}
      <p className="consola-cuadro-cierre-descripcion">
        {familia.descripcion}
        {punto ? ` ${PUNTOS_DEL_CIERRE[punto].descripcion}` : ''}
      </p>
    </>
  )
}

export function CuadroDelCierre({
  planos,
  subcutaneo,
  armado,
  alArmar,
  alReabrir,
  alCerrarElSubcutaneo,
  alCerrar,
}: {
  planos: readonly EstadoDelPlanoQueSeCierra[]
  subcutaneo: EstadoDelSubcutaneo
  /** El plano cuyo cierre está armado, esperando el clic sobre el paciente. */
  armado: PlanoQueSeCierra | null
  alArmar: (plano: PlanoQueSeCierra, hilo: HiloDeSutura) => void
  /** Quita lo cosido en ese plano: la herida vuelve a abrirse, por si se cerró antes de tiempo. */
  alReabrir: (plano: PlanoQueSeCierra) => void
  /** Cierra el subcutáneo con ese hilo: se anota, no se dibuja. */
  alCerrarElSubcutaneo: (hilo: HiloDeSutura) => void
  alCerrar: () => void
}) {
  const base = useId()
  const [eleccion, setEleccion] = useState(ELECCION_INICIAL)
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') alCerrar()
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [alCerrar])

  const filaDelSubcutaneo = (
    <fieldset className="consola-cuadro-cierre-plano">
      <legend>
        Celular subcutáneo{' '}
        <span className="consola-cuadro-cierre-estado">· {subcutaneo.cerradoCon ? `cerrado con ${subcutaneo.cerradoCon}` : 'abierto'}</span>
      </legend>
      <ElegirHilo
        familias={HILOS_DEL_SUBCUTANEO}
        elegida={eleccion.subcutaneo}
        etiqueta="el subcutáneo"
        alCambiar={(nueva) => setEleccion((antes) => ({ ...antes, subcutaneo: nueva }))}
      />
      <div className="consola-instrumento-acciones">
        <button
          type="button"
          className="consola-aplicar"
          disabled={!subcutaneo.sePuedeCerrar}
          title={subcutaneo.sePuedeCerrar ? undefined : 'Se cierra con la piel abierta, después de la fascia.'}
          onClick={() => {
            const { familia, calibre, punto } = lineaDeLaFila(HILOS_DEL_SUBCUTANEO, eleccion.subcutaneo)
            const hilo = hiloDelSubcutaneo(familia.clave, calibre, punto)
            if (hilo) alCerrarElSubcutaneo(hilo)
          }}
        >
          Cerrar el subcutáneo
        </button>
      </div>
    </fieldset>
  )

  return (
    <div className="consola-cuadro-cierre" role="dialog" aria-labelledby={`${base}-titulo`}>
      <div className="consola-cuadro-reduccion-cabecera">
        <strong id={`${base}-titulo`}>Cerrar la herida por planos</strong>
        <button type="button" className="consola-plegar" aria-label="Cerrar el cuadro" onClick={alCerrar}>
          <X size={14} aria-hidden />
        </button>
      </div>
      <p className="consola-cuadro-cierre-ayuda">
        De lo profundo a lo superficial. Elija el hilo, su calibre y el punto, pulse «Cerrar» y pique sobre ese plano en el
        paciente: queda cerrado entero.
      </p>
      {planos.map(({ plano, conHerida, cierre }) => {
        const { familia, calibre, punto } = lineaDeLaFila(HILOS_DEL_CIERRE[plano], eleccion[plano])
        const cerrado = conHerida && cierre >= 0.999
        const estado = !conHerida ? 'sin herida' : cerrado ? 'cerrada' : cierre > 0 ? `cerrada al ${Math.round(cierre * 100)} %` : 'abierta'
        return (
          <Fragment key={plano}>
            {/* El subcutáneo va entre la fascia y la piel, que es donde está. */}
            {plano === 'piel' ? filaDelSubcutaneo : null}
            <fieldset className={`consola-cuadro-cierre-plano${armado === plano ? ' armado' : ''}`}>
              <legend>
                {NOMBRE_DE_LA_FILA[plano]} <span className="consola-cuadro-cierre-estado">· {estado}</span>
              </legend>
              <ElegirHilo
                familias={HILOS_DEL_CIERRE[plano]}
                elegida={eleccion[plano]}
                etiqueta={EL_PLANO[plano]}
                alCambiar={(nueva) => setEleccion((antes) => ({ ...antes, [plano]: nueva }))}
              />
              <div className="consola-instrumento-acciones">
                <button
                  type="button"
                  className="consola-aplicar"
                  disabled={!conHerida}
                  aria-pressed={armado === plano}
                  onClick={() => {
                    const hilo = hiloDelCierre(plano, familia.clave, calibre, punto)
                    if (hilo) alArmar(plano, hilo)
                  }}
                >
                  {armado === plano ? `Pique sobre ${EL_PLANO[plano]}…` : `Cerrar ${EL_PLANO[plano]}`}
                </button>
                {cierre > 0 ? (
                  <button type="button" className="consola-boton" onClick={() => alReabrir(plano)}>
                    Quitar el cierre
                  </button>
                ) : null}
              </div>
            </fieldset>
          </Fragment>
        )
      })}
      {planos.some((p) => p.plano === 'piel') ? null : filaDelSubcutaneo}
    </div>
  )
}
