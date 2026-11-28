import correcciones from '@/atlas/correcciones-de-sistema.json'
import type { CatalogoDelAtlas } from '@/atlas/formato'
import type { RolDePieza } from '@/lib/piezasDelCaso'

/**
 * El puente entre los sistemas del atlas y las capas de la simulación.
 *
 * Son dos vocabularios que nacieron por separado y no se hablaban. El atlas
 * clasifica cada estructura por **sistema anatómico** —con los identificadores
 * en inglés de su origen: `skeletal`, `muscular`, `integumentary`— y la consola
 * quirúrgica apaga y enciende por **capa**: piel, músculo, hueso. Un modelo
 * exportado del atlas llegaba al simulador con objetos llamados «skeletal» o
 * «arterial» que ningún filtro reconocía, y el traumatólogo tenía que adivinar
 * qué rol ponerle a cada uno.
 *
 * Esta tabla es el único sitio donde se decide esa correspondencia. La leen el
 * exportador —que la escribe dentro del archivo— y el taller de piezas —que la
 * usa para proponer el rol de cada objeto—. Si hubiera dos copias, un sistema
 * nuevo acabaría en una capa en un sitio y en otra en el otro.
 *
 * ## Por qué casi todo va a «músculo»
 *
 * La consola tiene tres capas de tejido y las ordena por **profundidad**, que es
 * como se opera: se incide la piel, se separan las partes blandas y se llega al
 * hueso. «Músculo» es, en la práctica, la capa de partes blandas: lo que hay
 * entre la piel y el hueso. Por eso van ahí también los tendones y los
 * ligamentos: en un abordaje de pierna aparecen entre la piel y la tibia, y
 * apagarlos por separado exigiría capas que la consola no tiene.
 *
 * ## Los vasos y los nervios, en ese plano pero con su papel
 *
 * Fueron «músculo» hasta P-012 (E6). Siguen en ese plano —se encienden, se
 * apagan, se separan y se cosen con él (`esEstructuraNoble`)—, pero tienen papel
 * propio, `vaso` y `nervio`, porque no se tratan igual: el músculo se corta para
 * llegar al hueso, y una arteria cortada o un nervio perforado es una
 * complicación. Con los dos en «músculo», la consola no podía distinguirlos.
 *
 * El linfático se queda en «músculo». Sus vasos son de calibre mínimo y su
 * lesión no es la que se vigila en un abordaje de miembro, y contarla junto a la
 * de la arteria femoral enseñaría a temer lo que no importa.
 */
export const ROL_DE_SISTEMA: Readonly<Record<string, RolDePieza>> = {
  integumentary: 'piel',
  skeletal: 'hueso',
  muscular: 'musculo',
  connective: 'musculo',
  arterial: 'vaso',
  venous: 'vaso',
  nervous: 'nervio',
  lymphatic: 'musculo',
  cardiac: 'musculo',
  respiratory: 'musculo',
  digestive: 'musculo',
  urinary: 'musculo',
  reproductive: 'musculo',
  endocrine: 'musculo',
  sensory: 'musculo',
  // Las fascias (P-006). La profunda tiene su capa: se ve entre la piel y el músculo y se incide antes que
  // él. La superficial es la tela subcutánea y comparte plano con la piel: en una incisión se abre «piel y
  // celular subcutáneo» de un solo trazo. La meníngea y la visceral no tienen todavía cirugía que las use
  // (columna, abdomen) y van con las partes blandas; cuando la haya, cada una pide su rol (P-006, E10).
  'fascia-superficial': 'piel',
  'fascia-profunda': 'fascia',
  'fascia-meningea': 'musculo',
  'fascia-visceral': 'musculo',
}

/**
 * El rol que le toca a un sistema del atlas.
 *
 * Un sistema que no esté en la tabla —porque el atlas se regeneró con uno
 * nuevo— cae en «músculo» y no en «hueso»: una estructura desconocida tratada
 * como hueso fijo quedaría encendida debajo de todo y el residente la
 * atravesaría sin poder apagarla.
 */
export function rolDeSistema(sistema: string): RolDePieza {
  return ROL_DE_SISTEMA[sistema] ?? 'musculo'
}

/**
 * Piezas que en la simulación no hacen el papel de su sistema, por su nombre original del atlas (D-468).
 *
 * La cintilla iliotibial es un engrosamiento de la fascia lata, y en pabellón se incide con ella, en línea con la
 * piel, de un solo corte. Con el sistema «connective» salía músculo: el corte de la fascia no la abría, había que
 * cortarla otra vez con el bisturí profundo, y «Al músculo» la encontraba debajo de la fascia, demasiado ancha para
 * apartarla (D-466).
 *
 * Se corrige el papel y no el sistema. Con el sistema «fascia-profunda», `fasciasDeLaZona` daría la zona por servida
 * y dejaría de añadir la fascia profunda generada —el muslo se quedaría sin fascia lata, con la cintilla sola—, el
 * visor del atlas la pintaría translúcida como las envolturas, y la declaración de cambios de la licencia
 * (`atribucion.mjs`) tendría que decir que se movió de sistema lo que solo cambia de papel en la consola.
 */
export const PAPEL_POR_NOMBRE: Readonly<Record<string, RolDePieza>> = {
  'Right iliotibial tract': 'fascia',
  'Left iliotibial tract': 'fascia',
}

/** El papel de una pieza del atlas: el que le corrige su nombre, o el de su sistema. */
export function rolDeLaPieza(pieza: { nombre: string; sistema: string }): RolDePieza {
  return PAPEL_POR_NOMBRE[pieza.nombre] ?? rolDeSistema(pieza.sistema)
}

/**
 * Estructuras que el atlas de origen clasifica en el sistema equivocado.
 *
 * BodyParts3D mete en el esqueleto los tres peroneos y los tibiales anterior y
 * posterior —que son músculos— y la cintilla iliotibial —que es fascia—. Para
 * el atlas era un color raro; para la simulación es un error clínico: con la
 * capa de músculo apagada, el peroneo corto seguiría encendido pegado al peroné,
 * como si fuera hueso. Los dos tibiales se corrigieron después que el resto,
 * cuando la pierna derecha partida del caso de prueba los enseñaba fundidos con
 * el esqueleto durante la reducción.
 *
 * Se corrige aquí, al leer el catálogo, y no en `public/atlas/catalogo.json`:
 * ese archivo lo reescribe `scripts/atlas/preparar.mjs` cada vez que se
 * regenera el atlas, y una corrección hecha a mano allí desaparecería sin aviso.
 * Van por nombre original y no por identificador porque es lo que se puede
 * comprobar a ojo contra la anatomía.
 *
 * La lista vive en `correcciones-de-sistema.json` y no escrita aquí porque la
 * lee también `scripts/atlas/atribucion.mjs`, que redacta la declaración de
 * cambios del ATRIBUCION.md: CC BY 4.0 obliga a decir qué se modificó, y ese
 * guion es node a secas, sin TypeScript, así que no puede importar este
 * archivo. Con la lista copiada en los dos sitios, una corrección nueva se
 * aplicaría en la plataforma y no se declararía, o al revés, y la licencia se
 * incumpliría sin que nada fallase. Quien añada una corrección añade también su
 * porqué al párrafo de la plantilla, que eso no se puede deducir de la lista.
 */
export const CORRECCIONES_DE_SISTEMA: Readonly<Record<string, string>> = correcciones

/**
 * Devuelve el catálogo con los sistemas corregidos. No toca el que recibe.
 *
 * Tienen que pasar por aquí **todos** los que leen el catálogo: el cargador del
 * navegador, que agrupa por sistema al montar la escena, y la lectura del
 * servidor, que exporta. Si solo lo hiciera uno, el taller pintaría el peroneo
 * como músculo y el archivo exportado lo seguiría metiendo en el esqueleto.
 */
export function corregirCatalogo(catalogo: CatalogoDelAtlas): CatalogoDelAtlas {
  let cambia = false
  const piezas = catalogo.piezas.map((pieza) => {
    const corregido = CORRECCIONES_DE_SISTEMA[pieza.nombre]
    if (!corregido || corregido === pieza.sistema) return pieza
    cambia = true
    return { ...pieza, sistema: corregido }
  })
  return cambia ? { ...catalogo, piezas } : catalogo
}
