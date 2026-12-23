'use client'

import { useMemo, useRef, useState } from 'react'
import { Search, SearchX } from 'lucide-react'
import type { FichaParaElNavegador } from '@/components/NavegadorPorClasificacion'
import { RejillaPorTandas } from '@/components/RejillaPorTandas'
import { TarjetaFicha } from '@/components/TarjetaFicha'
import { Vacio } from '@/components/ui/Vacio'
import { useVistaDelListado } from '@/components/useVistaDelListado'
import { filtrarFichas } from '@/lib/busqueda'
import { FICHAS_POR_TANDA } from '@/lib/listadosDeModulo'

/** Con menos fichas que estas se encuentran con la vista, y un buscador encima solo las empuja hacia abajo. */
const MINIMO_PARA_BUSCAR = 12

/**
 * «Todas las técnicas», con buscador por nombre y código (D-498).
 *
 * El navegador por clasificación de encima solo encuentra las que traen un código AO que se pueda leer, y casi ninguna de
 * las importadas lo trae: a las demás solo se llegaba bajando por la lista, que además terminaba en la doscientas.
 */
export function TodasLasTecnicas({ fichas }: { fichas: FichaParaElNavegador[] }) {
  const [texto, setTexto] = useState('')
  const [arranque, setArranque] = useState({ mostradas: FICHAS_POR_TANDA, vez: 0 })
  const buscador = useRef<HTMLInputElement>(null)
  const guardar = useVistaDelListado((vista) => {
    setTexto(vista.filtros.texto ?? '')
    setArranque({ mostradas: vista.mostradas, vez: 1 })
  })

  function buscar(nuevo: string) {
    setTexto(nuevo)
    setArranque((antes) => ({ ...antes, mostradas: FICHAS_POR_TANDA }))
    guardar({ filtros: { texto: nuevo }, mostradas: FICHAS_POR_TANDA })
  }

  const buscables = useMemo(() => fichas.map((f) => ({ ...f, nombre: f.titulo })), [fichas])
  const resultado = useMemo(() => filtrarFichas(buscables, { texto }), [buscables, texto])

  return (
    <section aria-labelledby="todas-las-tecnicas">
      <div className="listado-cabecera">
        <h2 id="todas-las-tecnicas" className="navegador-ao-titulo">
          Todas las técnicas
        </h2>
        {fichas.length >= MINIMO_PARA_BUSCAR ? (
          <div className="campo-busqueda">
            <Search size={18} aria-hidden="true" className="icono-lupa" />
            <input
              ref={buscador}
              type="search"
              value={texto}
              onChange={(e) => buscar(e.target.value)}
              placeholder="Buscar por nombre o código AO"
              aria-label="Buscar técnicas"
            />
          </div>
        ) : null}
      </div>
      <p className="recuento" aria-live="polite">
        {resultado.length.toLocaleString('es-CL')} {resultado.length === 1 ? 'técnica' : 'técnicas'}
        {texto.trim() ? ` de ${fichas.length.toLocaleString('es-CL')}` : ''}
      </p>
      {resultado.length === 0 ? (
        <Vacio
          icono={SearchX}
          titulo="Ninguna técnica coincide con la búsqueda"
          compacto
          accion={
            <button
              type="button"
              className="boton boton-secundario"
              onClick={() => {
                buscar('')
                buscador.current?.focus()
              }}
            >
              Ver todas
            </button>
          }
        />
      ) : (
        <RejillaPorTandas
          key={`${arranque.vez}|${texto}`}
          fichas={resultado}
          mostradasAlEntrar={arranque.mostradas}
          alMostrar={(mostradas) => guardar({ filtros: { texto }, mostradas })}
          pintar={(d) => (
            <TarjetaFicha
              href={`/tecnica-ao/${d.id}`}
              titulo={d.titulo}
              codigo={d.codigo}
              borrador={d.borrador}
              leida={d.leida}
              accion="Ver técnica"
            />
          )}
        />
      )}
    </section>
  )
}
