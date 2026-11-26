/**
 * El instrumental del simulador: categorías, catálogo base y las funciones
 * puras que lo leen (P-001, E5, D-165).
 *
 * El catálogo vive en la colección `instrumental` (`src/collections/catalogos.ts`)
 * y lo edita el traumatólogo desde el panel. Esta lista es el **punto de
 * partida**: los instrumentos del documento de Cristóbal con sus medidas, cada
 * uno con un `slug` que es también el nombre de su modelo 3D
 * (`scripts/instrumental/<slug>.py` escribe `<slug>.glb`). Con ese nombre en
 * común, subir los cuarenta y siete archivos de una vez los enlaza solos, sin que
 * nadie tenga que elegir cuál va con cuál.
 *
 * Sin imports: lo leen la colección (servidor), el taller (navegador) y las
 * pruebas, y ninguno debe arrastrar a Payload ni a three por esto.
 */

export const CATEGORIAS_DE_INSTRUMENTAL = [
  { value: 'corte', label: 'Corte y disección' },
  { value: 'suturas', label: 'Suturas y cierre' },
  { value: 'exposicion', label: 'Separadores y exposición' },
  { value: 'periostio', label: 'Periostótomos y elevadores' },
  { value: 'reduccion', label: 'Pinzas de reducción' },
  { value: 'fijacion', label: 'Perforación y fijación' },
  { value: 'modelado', label: 'Modelado de placas' },
  { value: 'enclavado', label: 'Enclavado endomedular' },
  // Los implantes (D-168): lo que queda dentro del paciente. Van aparte del
  // instrumental porque el residente los elige por otra razón —qué fijación
  // cabe en esta fractura— y no por la maniobra que toca.
  { value: 'placas', label: 'Placas' },
  { value: 'tornillos', label: 'Tornillos' },
  { value: 'clavos', label: 'Clavos endomedulares' },
  { value: 'injerto', label: 'Injerto óseo' },
] as const

export type CategoriaDeInstrumental = (typeof CATEGORIAS_DE_INSTRUMENTAL)[number]['value']

export const ETIQUETA_DE_CATEGORIA: Readonly<Record<string, string>> = Object.fromEntries(
  CATEGORIAS_DE_INSTRUMENTAL.map((c) => [c.value, c.label]),
)

export interface InstrumentoBase {
  slug: string
  nombre: string
  categoria: CategoriaDeInstrumental
  icono: string
  descripcion: string
  especificaciones: string
}

/** «Tijera de Mayo» → `tijera-de-mayo`: sin tildes, en minúsculas y con guiones. */
export function slugDeInstrumento(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

/** El `slug` que corresponde al nombre de un archivo subido: `tijera-mayo.glb` → `tijera-mayo`. */
export function slugDeArchivo(nombreDeArchivo: string): string {
  return slugDeInstrumento(nombreDeArchivo.replace(/\.[a-z0-9]+$/i, ''))
}

export const INSTRUMENTAL_BASE: readonly InstrumentoBase[] = [
  // ------------------------------------------------------------ corte
  { slug: 'bisturi-piel-n22', nombre: 'Bisturí de piel (mango 4, hoja 22)', categoria: 'corte', icono: 'bisturi', descripcion: 'Hace la incisión de la piel.', especificaciones: 'Mango n.º 4 · hoja n.º 22 (la 20 a la 22 son de piel) · largo total 171 mm.' },
  { slug: 'bisturi-profundo-n15', nombre: 'Bisturí profundo (mango 3, hoja 15)', categoria: 'corte', icono: 'bisturi', descripcion: 'Corta fascia, periostio y planos profundos.', especificaciones: 'Mango n.º 3 · hoja n.º 15 (de la 10 a la 15 son de plano profundo) · largo total 153 mm.' },
  { slug: 'electrobisturi', nombre: 'Electrobisturí de dos botones', categoria: 'corte', icono: 'generico', descripcion: 'Corta y coagula. Amarillo = corte (CUT), azul = coagulación (COAG).', especificaciones: 'Lápiz de 176 mm con electrodo de hoja de 20 mm, cable y conector de tres clavijas.' },
  { slug: 'tijera-mayo', nombre: 'Tijera de Mayo recta', categoria: 'corte', icono: 'tijera', descripcion: 'Corta hilos y tejido grueso.', especificaciones: 'Largo 170 mm · hojas de 62 mm.' },
  { slug: 'tijera-metzenbaum', nombre: 'Tijera de Metzenbaum', categoria: 'corte', icono: 'tijera', descripcion: 'Disecciona planos profundos con punta roma.', especificaciones: 'Largo 180 mm · hojas de 70 mm.' },
  { slug: 'pinza-diseccion-con-dientes', nombre: 'Pinza de disección con dientes (Adson 1×2)', categoria: 'corte', icono: 'pinza', descripcion: 'Toma piel y fascia sin resbalar.', especificaciones: 'Largo 120 mm · puntas con dientes 1×2.' },
  { slug: 'pinza-diseccion-sin-dientes', nombre: 'Pinza de disección sin dientes', categoria: 'corte', icono: 'pinza', descripcion: 'Toma tejidos delicados sin lesionarlos.', especificaciones: 'Largo 120 mm · puntas estriadas.' },
  { slug: 'portaagujas-mayo-hegar', nombre: 'Portaagujas de Mayo-Hegar', categoria: 'suturas', icono: 'pinza', descripcion: 'Sostiene la aguja al suturar.', especificaciones: 'Largo 150 mm · mandíbulas de carburo de tungsteno · trinquete.' },
  // Las pinzas hemostáticas y la tijera de hilos (P-017 E15, D-451).
  { slug: 'pinza-mosquito', nombre: 'Pinza mosquito (Halsted) curva', categoria: 'corte', icono: 'pinza', descripcion: 'Pinza los vasos finos que sangran y sirve de reparo de los hilos.', especificaciones: 'Largo 125 mm · mandíbulas curvas de 22 mm, estriadas en todo su largo · trinquete.' },
  { slug: 'pinza-kelly', nombre: 'Pinza de Kelly curva', categoria: 'corte', icono: 'pinza', descripcion: 'Pinza los vasos gruesos y sirve de reparo de los hilos.', especificaciones: 'Largo 140 mm · mandíbulas curvas de 30 mm, estriadas en su mitad distal · trinquete.' },
  { slug: 'tijera-hilos', nombre: 'Tijera de hilos recta', categoria: 'suturas', icono: 'tijera', descripcion: 'Corta los cabos de la sutura.', especificaciones: 'Largo 145 mm · hojas rectas de 45 mm, punta roma y aguda.' },
  // El cierre (P-017 E16, D-452): la corchetera, el extractor y el drenaje.
  { slug: 'corchetera-piel', nombre: 'Corchetera de piel', categoria: 'suturas', icono: 'generico', descripcion: 'Cierra la piel con corchetes de acero, uno por disparo.', especificaciones: 'Desechable · 35 corchetes anchos de 6,5 × 4,7 mm cerrados.' },
  { slug: 'extractor-corchetes', nombre: 'Extractor de corchetes', categoria: 'suturas', icono: 'pinza', descripcion: 'Saca los corchetes de la piel, uno a uno.', especificaciones: 'Largo 128 mm · acero inoxidable · zapata con ranura y hoja que dobla el corchete en M.' },
  { slug: 'drenaje-redon', nombre: 'Drenaje aspirativo de Redon CH 12', categoria: 'suturas', icono: 'generico', descripcion: 'Se deja en el lecho antes de cerrar la fascia; sale por una contraabertura al frasco de vacío.', especificaciones: 'Tubo de PVC de 50 cm y 4 mm · 13,5 cm perforados · trocar de acero.' },
  // ------------------------------------------------------------ suturas
  { slug: 'sutura-vicryl-3-0', nombre: 'Sutura Vicryl 3-0', categoria: 'suturas', icono: 'aguja', descripcion: 'Absorbible trenzada, violeta. Planos profundos.', especificaciones: 'Poliglactina 910 · 3-0 · aguja curva de 3/8.' },
  { slug: 'sutura-vicryl-2-0', nombre: 'Sutura Vicryl 2-0', categoria: 'suturas', icono: 'aguja', descripcion: 'Absorbible trenzada, violeta. Fascia y planos profundos.', especificaciones: 'Poliglactina 910 · 2-0 · aguja curva de 3/8.' },
  { slug: 'sutura-nylon-3-0', nombre: 'Sutura Nylon 3-0', categoria: 'suturas', icono: 'aguja', descripcion: 'No absorbible, negra. Cierre de piel.', especificaciones: 'Nailon monofilamento · 3-0 · aguja curva de 3/8.' },
  { slug: 'sutura-monocryl-5-0', nombre: 'Sutura Monocryl 5-0', categoria: 'suturas', icono: 'aguja', descripcion: 'Absorbible monofilamento, incolora. Sutura subcuticular.', especificaciones: 'Poliglecaprona 25 · 5-0 · aguja curva de 3/8.' },
  // ------------------------------------------------------------ exposición
  { slug: 'separador-senn-miller', nombre: 'Separador de Senn-Miller', categoria: 'exposicion', icono: 'separador', descripcion: 'Separa en espacios chicos, justo al abrir la piel.', especificaciones: 'Largo 160 mm · rastrillo de 3 garras romas y pala de 17 × 26 mm.' },
  { slug: 'separador-farabeuf', nombre: 'Separador de Farabeuf', categoria: 'exposicion', icono: 'separador', descripcion: 'Abre la piel y el plano subcutáneo. Se usa en pareja.', especificaciones: 'Largo 120–150 mm · palas de 10 × 25 y 12 × 30 mm.' },
  { slug: 'separador-hohmann', nombre: 'Separador de Hohmann', categoria: 'exposicion', icono: 'separador', descripcion: 'Retrae partes blandas y pasa por detrás del hueso.', especificaciones: 'Largo 240 mm · pala de 18 mm (6–8 mm los mini, 18–24 mm los de palanca) · punta en gancho.' },
  { slug: 'separador-gelpi', nombre: 'Separador autoestático de Gelpi', categoria: 'exposicion', icono: 'separador', descripcion: 'Se queda abierto solo, con puntas que se clavan en el borde de la herida.', especificaciones: 'Largo 120–180 mm · puntas afiladas · trinquete.' },
  { slug: 'separador-weitlaner', nombre: 'Separador autoestático de Weitlaner', categoria: 'exposicion', icono: 'separador', descripcion: 'Abre la herida y la mantiene abierta.', especificaciones: 'Largo 130–200 mm · rastrillos de 3 y 4 dientes · trinquete.' },
  { slug: 'separador-beckman-adson', nombre: 'Separador autoestático de Beckman-Adson', categoria: 'exposicion', icono: 'separador', descripcion: 'Como el de Weitlaner, más largo, para planos profundos.', especificaciones: 'Largo 200 mm · rastrillos 4 × 4 · trinquete.' },
  // ------------------------------------------------------------ periostio
  { slug: 'periostotomo-lambotte', nombre: 'Periostótomo AO / Lambotte', categoria: 'periostio', icono: 'punzon', descripcion: 'Despega el periostio respetando su irrigación.', especificaciones: 'Hojas planas de 6 mm (pequeño fragmento) y 14 mm (gran fragmento) · largo 200 mm.' },
  { slug: 'periostotomo-farabeuf', nombre: 'Periostótomo de Farabeuf (hoja curva)', categoria: 'periostio', icono: 'punzon', descripcion: 'Despega el periostio con una hoja acanalada.', especificaciones: 'Hoja curva o recta de 11 a 15 mm · largo 200 mm.' },
  { slug: 'elevador-freer', nombre: 'Elevador de Freer', categoria: 'periostio', icono: 'punzon', descripcion: 'Elevador fino de doble punta para abordajes periarticulares y minifragmentos.', especificaciones: 'Largo 180 mm · doble punta, afilada y roma.' },
  // ------------------------------------------------------------ reducción
  { slug: 'pinza-reduccion-verbrugge', nombre: 'Pinza de reducción de Verbrugge', categoria: 'reduccion', icono: 'pinza', descripcion: 'Sostiene el hueso con cremallera: ideal para fracturas espiroideas u oblicuas.', especificaciones: 'Longitudes de 140, 200 y 260 mm · ramas con trinquete · mandíbulas de garra.' },
  { slug: 'pinza-reduccion-puntas', nombre: 'Pinza de reducción con puntas (camarón / Weber)', categoria: 'reduccion', icono: 'pinza', descripcion: 'Tira de un fragmento con dos puntas que se clavan en el hueso.', especificaciones: 'Largo 180 mm · cremallera · dos puntas por mandíbula.' },
  { slug: 'pinza-reduccion-bola', nombre: 'Pinza de reducción de punta de bola', categoria: 'reduccion', icono: 'pinza', descripcion: 'Reduce fragmentos de pelvis y acetábulo sin dañar el hueso.', especificaciones: 'Largo 250 mm · cremallera · esferas de 4,6 mm.' },
  // ------------------------------------------------------------ perforación y fijación
  // Hasta D-300 la de 2,5 decía servir también para el bloqueado LCP, que lleva la de 2,8; la de 2,5 es la de su núcleo cortical.
  { slug: 'broca-2-5', nombre: 'Broca AO 2,5 mm', categoria: 'fijacion', icono: 'fresa', descripcion: 'Túnel piloto del tornillo cortical de 3,5 mm y del de esponjosa de 4,0 mm.', especificaciones: 'Ø 2,5 × 110 mm (110–150 mm en pequeño fragmento) · acople rápido AO.' },
  { slug: 'broca-2-8', nombre: 'Broca AO 2,8 mm', categoria: 'fijacion', icono: 'fresa', descripcion: 'Túnel del tornillo bloqueado LCP de 3,5 mm, a través de la guía roscada.', especificaciones: 'Ø 2,8 × 165 mm · marcas de profundidad · pequeño fragmento · acople rápido AO.' },
  { slug: 'broca-3-2', nombre: 'Broca AO 3,2 mm', categoria: 'fijacion', icono: 'fresa', descripcion: 'Túnel piloto del tornillo cortical de 4,5 mm y del de esponjosa de 6,5 mm.', especificaciones: 'Ø 3,2 × 145 mm (145–195 mm en gran fragmento) · acople rápido AO.' },
  { slug: 'guia-broca-doble-dcp', nombre: 'Guía de broca doble DCP 2,5 / 3,5', categoria: 'fijacion', icono: 'guia', descripcion: 'Pequeño fragmento: centra la broca de 2,5 en el óvalo (extremo neutro, verde) o la corre 1 mm lejos de la fractura para comprimir (de carga, dorado, con la flecha hacia el foco).', especificaciones: 'Largo 78 mm · broca de 2,5 mm · LC-DCP 3,5 (como la 323.350).' },
  { slug: 'guia-broca-doble-dcp-3-2', nombre: 'Guía de broca doble DCP 3,2 / 4,5', categoria: 'fijacion', icono: 'guia', descripcion: 'Gran fragmento: centra la broca de 3,2 en el óvalo (extremo neutro, verde) o la corre 1 mm lejos de la fractura para comprimir (de carga, dorado, con la flecha hacia el foco).', especificaciones: 'Largo 90 mm · broca de 3,2 mm · DCP 4,5 (como la 323.450).' },
  // La guía es la de la broca de 2,8 del bloqueado de 3,5 (D-300): cada bloqueado tiene la suya, con el calibre de su broca.
  { slug: 'guia-broca-roscada-lcp', nombre: 'Guía de broca roscada LCP 2,8', categoria: 'fijacion', icono: 'guia', descripcion: 'Se enrosca en el agujero de bloqueo de la LCP de 3,5 y lleva la broca de 2,8 por el eje de la rosca: el bloqueado se traba. Se retira después de perforar.', especificaciones: 'Largo 92 mm · punta roscada cónica · para la broca de 2,8 mm del tornillo bloqueado de 3,5 mm (como la 323.027).' },
  { slug: 'guia-broca-roscada-lcp-4-3', nombre: 'Guía de broca roscada LCP 4,3', categoria: 'fijacion', icono: 'guia', descripcion: 'Gran fragmento: se enrosca en el agujero de bloqueo de la LCP de 4,5/5,0 y lleva la broca de 4,3 por el eje de la rosca. Se retira después de perforar.', especificaciones: 'Largo 105 mm · punta roscada cónica · para la broca de 4,3 mm del tornillo bloqueado de 5,0 mm (como la 323.042).' },
  { slug: 'camisa-proteccion-trocar', nombre: 'Camisa de protección con guía y trocar', categoria: 'fijacion', icono: 'guia', descripcion: 'Para perforar a través de la piel cerrada: incisión punzante, el trocar abre paso romo hasta el hueso, se retira, y la broca pasa por la camisa sin tocar las partes blandas. En abierto no hace falta.', especificaciones: 'Camisa Ø 8 mm con mango lateral · camisa de broca interna Ø 6 mm · trocar de tres facetas · largo 96 mm (como las del bloqueo percutáneo de AO).' },
  { slug: 'medidor-profundidad', nombre: 'Medidor de profundidad AO', categoria: 'fijacion', icono: 'generico', descripcion: 'Da el largo del tornillo tras perforar, y el del perno por el orificio brocado del clavo.', especificaciones: 'Escala de 0 a 60 mm (pequeño fragmento) o a 110 mm (gran fragmento) · gancho en la punta.' },
  { slug: 'avellanador', nombre: 'Avellanador 6,0 mm', categoria: 'fijacion', icono: 'fresa', descripcion: 'Talla en la cortical cercana el asiento de la cabeza de un tornillo sin placa: la cabeza apoya en toda su cara, no sobresale y no raja la cortical. No perfora: entra por un agujero hecho.', especificaciones: 'Cabeza Ø 6,0 mm (tornillos 2,7 y 3,5) u 8,0 mm (tornillos 4,5) · piloto de 3,5 mm que entra en el agujero de deslizamiento · asiento de 1,5 mm.' },
  { slug: 'machuelo-3-5', nombre: 'Machuelo 3,5 mm', categoria: 'fijacion', icono: 'fresa', descripcion: 'Talla la rosca en el agujero de la broca de 2,5, a mano, en cortical densa. No cambia el calibre del agujero. Con el cortical autorroscante es optativo.', especificaciones: 'Rosca 3,5 mm · núcleo 2,5 mm · paso 1,25 mm · 110 mm, 45 de rosca, dorado (4,5 mm: núcleo 3,2 y paso 1,75; 6,5 mm: paso 2,75).' },
  { slug: 'aguja-kirschner', nombre: 'Aguja de Kirschner 1,6 mm', categoria: 'fijacion', icono: 'aguja', descripcion: 'Fija la reducción de forma transitoria o guía un tornillo canulado.', especificaciones: 'Ø 1,6 × 150 mm (1,0 a 2,5 mm) · punta trocar o lanceta.' },
  { slug: 'destornillador-hexagonal', nombre: 'Destornillador hexagonal 2,5 con mango en T', categoria: 'fijacion', icono: 'atornillador', descripcion: 'Coloca a mano los tornillos corticales de 3,5 y 4,0 mm.', especificaciones: 'Hexágono 2,5 mm · largo 190 mm.' },
  { slug: 'destornillador-stardrive', nombre: 'Destornillador Stardrive T15', categoria: 'fijacion', icono: 'atornillador', descripcion: 'Coloca los tornillos bloqueados LCP de 3,5 mm sin resbalar.', especificaciones: 'Stardrive T15 · largo 210 mm.' },
  { slug: 'limitador-torque', nombre: 'Limitador de torque 1,5 N·m', categoria: 'fijacion', icono: 'atornillador', descripcion: 'Evita barrer la rosca de una placa bloqueada.', especificaciones: '1,5 N·m (bloqueados de 3,5) · acople AO.' },
  // P-017 E3 (D-439): un destornillador por cabeza y un limitador por torque. Hasta entonces el T15 y el de 1,5 N·m eran los únicos, y su
  // ficha nombraba los otros: la volar de 2,4 y la LCP de 5,0 no se podían apretar bien con nada de la bandeja.
  { slug: 'destornillador-stardrive-t8', nombre: 'Destornillador Stardrive T8', categoria: 'fijacion', icono: 'atornillador', descripcion: 'Coloca los tornillos de 2,4 y 2,7 mm de la placa volar de radio distal, bloqueados y corticales.', especificaciones: 'Stardrive T8 · autorretentivo · largo 165 mm.' },
  { slug: 'destornillador-stardrive-t25', nombre: 'Destornillador Stardrive T25', categoria: 'fijacion', icono: 'atornillador', descripcion: 'Coloca los tornillos bloqueados LCP de 5,0 mm y los pernos de bloqueo de los clavos.', especificaciones: 'Stardrive T25 · autorretentivo · largo 250 mm.' },
  { slug: 'destornillador-hexagonal-3-5', nombre: 'Destornillador hexagonal 3,5 con mango en T', categoria: 'fijacion', icono: 'atornillador', descripcion: 'Coloca a mano el cortical de 4,5 y el esponjosa de 6,5 (gran fragmento).', especificaciones: 'Hexágono 3,5 mm · largo 230 mm.' },
  { slug: 'limitador-torque-0-8', nombre: 'Limitador de torque 0,8 N·m', categoria: 'fijacion', icono: 'atornillador', descripcion: 'Aprieta los bloqueados de 2,4 sin trabar la cabeza ni barrer la rosca de la placa.', especificaciones: '0,8 N·m (bloqueados de 2,4) · acople rápido (como el 511.776).' },
  { slug: 'limitador-torque-4-0', nombre: 'Limitador de torque 4,0 N·m', categoria: 'fijacion', icono: 'atornillador', descripcion: 'Aprieta los bloqueados LCP de 5,0 hasta su par.', especificaciones: '4,0 N·m (bloqueados de 5,0) · acople AO (como el 511.771).' },
  { slug: 'motor-quirurgico', nombre: 'Motor quirúrgico a batería', categoria: 'fijacion', icono: 'generico', descripcion: 'Lleva la broca y la aguja de Kirschner en su acople rápido: la consola da la broca montada. A mano, sin él, la broca avanza mucho más despacio.', especificaciones: 'Pistola de unos 170 mm · acople rápido AO · gatillos de avance y reversa · batería en la empuñadura (como el Colibri II).' },
  // En «Enclavado» y no en «Perforación y fijación» (D-270): en la mesa, esta categoría se parte en brocas, medidores y
  // destornilladores, y el martillo acababa entre las brocas. Donde más se usa es al meter el clavo.
  { slug: 'martillo', nombre: 'Martillo con caras de nailon', categoria: 'enclavado', icono: 'martillo', descripcion: 'Golpea la cabeza del impactador del clavo, nunca el clavo ni el arco; también el separador de Hohmann.', especificaciones: 'Cabeza Ø 40 mm con dos caras de nailon · mango de 260 mm.' },
  // ------------------------------------------------------------ modelado
  { slug: 'grifas-torsion', nombre: 'Grifa de torsión (bending iron)', categoria: 'modelado', icono: 'generico', descripcion: 'Dobla y tuerce la placa en los tres planos. Se usan en pareja.', especificaciones: 'Largo 250 mm · ranuras de 2,7/3,5 y 4,5 mm.' },
  { slug: 'alicate-doblado', nombre: 'Alicate de doblado de tres puntos', categoria: 'modelado', icono: 'pinza', descripcion: 'Dobla placas de reconstrucción de 3,5 y 4,5 mm.', especificaciones: 'Largo 215 mm · tres clavijas · empuñaduras de goma.' },
  { slug: 'plantilla-aluminio', nombre: 'Plantilla maleable de aluminio', categoria: 'modelado', icono: 'generico', descripcion: 'Copia el contorno del hueso para moldear la placa antes de colocarla.', especificaciones: 'Aluminio maleable · 12 orificios a 13 mm · 11 × 1,6 mm.' },
  // ------------------------------------------------------------ enclavado
  { slug: 'punzon-iniciador', nombre: 'Punzón iniciador curvo (awl)', categoria: 'enclavado', icono: 'punzon', descripcion: 'Marca el punto de entrada del clavo: vértice del trocánter mayor, tubérculo anterior de la tibia.', especificaciones: 'Largo 250 mm · vástago curvo · punta de tres filos.' },
  { slug: 'guia-punta-oliva', nombre: 'Guía de punta de oliva', categoria: 'enclavado', icono: 'aguja', descripcion: 'Pasa el canal medular y guía las fresas canuladas.', especificaciones: 'Ø 3,0 o 3,2 mm × 950–1.000 mm · esfera en la punta.' },
  { slug: 'tubo-intercambio', nombre: 'Tubo de intercambio', categoria: 'enclavado', icono: 'guia', descripcion: 'Permite retirar la guía de punta de oliva y pasar una guía lisa.', especificaciones: 'Largo 330 mm · Ø 8,6 / 6,6 mm.' },
  { slug: 'dedo-reductor', nombre: 'Dedo reductor endomedular', categoria: 'enclavado', icono: 'punzon', descripcion: 'Reduce indirectamente fragmentos dentro del canal sin abrir el foco.', especificaciones: 'Ø 9 mm · largo 420 mm · punta curva · empuñadura en T.' },
  { slug: 'fresa-flexible', nombre: 'Fresa flexible canulada', categoria: 'enclavado', icono: 'fresa', descripcion: 'Prepara el canal medular antes del clavo.', especificaciones: 'Cabezas de 8,5 a 12,0 mm de 0,5 en 0,5 · eje flexible · acople AO/Hudson.' },
  { slug: 'arco-insercion', nombre: 'Arco de inserción del clavo (guía proximal)', categoria: 'enclavado', icono: 'guia', descripcion: 'Se monta en el clavo: guía los tornillos de bloqueo proximales y recibe el impactador.', especificaciones: 'Específico de cada clavo · perno de conexión · camisas de bloqueo.' },
  // El impactador (P-017 E9): estaba en `POR_SLUG` desde P-005, pero no en el catálogo ni con modelo, y el martillo golpeaba el clavo.
  { slug: 'impactador-clavo', nombre: 'Impactador de clavo', categoria: 'enclavado', icono: 'martillo', descripcion: 'Se enrosca arriba del arco de inserción, en la línea del clavo: el martillo golpea su cabeza, y no el clavo ni el arco.', especificaciones: 'Barra Ø 12 × 190 mm · cabeza de impacto Ø 34 mm · rosca al arco (como el «hammer guide» o la barra de impacto de los clavos tibiales).' },
  // El instrumental del PFNA (P-017 E11), por la técnica de Synthes: la aguja de 3,2 marca la entrada y después va al cuello por el
  // brazo; la broca de 17 abre el trocánter; el medidor lee el largo de la hoja; la broca de 11 abre la cortical lateral y la fresa,
  // con su camisa puesta a la medida, el túnel; el insertador mete la hoja y la bloquea girando.
  { slug: 'aguja-guia-3-2', nombre: 'Aguja guía de 3,2 mm × 400 mm', categoria: 'enclavado', icono: 'punzon', descripcion: 'Marca la entrada del PFNA en la punta del trocánter mayor y, con el clavo puesto, va por el brazo de puntería al centro de la cabeza femoral: por ella corren la broca, la fresa y la hoja.', especificaciones: 'Ø 3,2 × 400 mm · punta de trocar roscada · acero (como la 357.399).' },
  { slug: 'broca-apertura-17', nombre: 'Broca canulada de 17,0 mm para abrir el fémur', categoria: 'enclavado', icono: 'fresa', descripcion: 'Abre el trocánter sobre la aguja guía de 3,2, por su camisa de 20,0/17,0, hasta el tope: el canal para el extremo grueso del PFNA.', especificaciones: 'Ø 17 mm · canulada · por la camisa de 20,0/17,0 · tope dorado (como la 309.600 o la 356.825).' },
  { slug: 'brazo-punteria-pfna', nombre: 'Brazo de puntería PFNA 130°', categoria: 'enclavado', icono: 'guia', descripcion: 'Se atornilla en el clavo y es su mango: apunta la camisa de la hoja a 130° hacia el cuello, guía el bloqueo distal del clavo corto y recibe los golpes suaves en su escudo.', especificaciones: 'Para el PFNA de 240 mm, CCD 130° · camisa de la hoja con tuerca · camisa distal verde · escudo de impacto.' },
  { slug: 'medidor-guia-3-2', nombre: 'Medidor para aguja guía de 3,2 mm', categoria: 'enclavado', icono: 'generico', descripcion: 'Se apoya en la camisa de protección sobre la aguja guía y lee cuánto de ella está en el hueso: el largo de la hoja, con su punta a ras de la de la aguja.', especificaciones: 'Escala de 70 a 130 mm · para la aguja de 3,2 × 400 (como el 356.829).' },
  { slug: 'broca-canulada-11', nombre: 'Broca canulada de 11,0 mm para la hoja PFNA', categoria: 'enclavado', icono: 'fresa', descripcion: 'Abre la cortical lateral sobre la aguja guía, hasta su tope en la camisa. Va antes de la fresa.', especificaciones: 'Ø 11 mm · canulada para la aguja de 3,2 · tope dorado (como la 356.822).' },
  { slug: 'fresa-canulada-11', nombre: 'Fresa canulada de 11,0 mm con camisa de fijación', categoria: 'enclavado', icono: 'fresa', descripcion: 'Con su camisa puesta en el largo medido, abre el túnel de la hoja sobre la aguja guía hasta el tope. Solo después de la broca de 11.', especificaciones: 'Ø 11 mm · camisa de fijación con escala de 70 a 130 mm (como la 356.821 con la 357.046).' },
  { slug: 'insertador-hoja-pfna', nombre: 'Insertador de la hoja PFNA', categoria: 'enclavado', icono: 'atornillador', descripcion: 'Lleva la hoja montada y desbloqueada por la aguja guía hasta el tope, con golpes suaves; girado en sentido horario, la bloquea.', especificaciones: 'Canulado · mango dorado acanalado · cabeza de impacto (como el 356.823).' },
  // ------------------------------------------------- brocas que faltaban (D-168)
  { slug: 'broca-1-5', nombre: 'Broca AO 1,5 mm', categoria: 'fijacion', icono: 'fresa', descripcion: 'Túnel piloto del tornillo de 2,0 mm en minifragmentos (mano, falanges).', especificaciones: 'Ø 1,5 × 60 mm · sistema mini · acople rápido AO.' },
  // La del 2,4 (D-300): llegó con la placa volar de radio distal, la primera del catálogo con tornillos de 2,4.
  { slug: 'broca-1-8', nombre: 'Broca AO 1,8 mm', categoria: 'fijacion', icono: 'fresa', descripcion: 'Túnel del tornillo de 2,4 mm, cortical o bloqueado: radio distal y mano.', especificaciones: 'Ø 1,8 × 80 mm · sistema 2,4 · acople rápido AO.' },
  // El bloqueado de 2,4 lleva la de 1,8 (D-300); esta es la del 2,7, cortical o bloqueado.
  { slug: 'broca-2-0', nombre: 'Broca AO 2,0 mm', categoria: 'fijacion', icono: 'fresa', descripcion: 'Túnel piloto del tornillo cortical y del bloqueado de 2,7 mm.', especificaciones: 'Ø 2,0 × 80 mm · fragmento pequeño · acople rápido AO.' },
  { slug: 'broca-3-5', nombre: 'Broca AO 3,5 mm', categoria: 'fijacion', icono: 'fresa', descripcion: 'Agujero de deslizamiento del tornillo cortical de 3,5 mm usado como tornillo de tracción.', especificaciones: 'Ø 3,5 × 110 mm · acople rápido AO.' },
  { slug: 'broca-4-5', nombre: 'Broca AO 4,5 mm', categoria: 'fijacion', icono: 'fresa', descripcion: 'Agujero de deslizamiento del tornillo cortical de 4,5 mm usado como tornillo de tracción.', especificaciones: 'Ø 4,5 × 145 mm · acople rápido AO.' },
  // Las tres que la tabla de D-300 pedía y no estaban (P-017 E2, D-438): sin ellas, el bloqueado de 5,0, el perno del clavo y el
  // cortical de 1,5 solo se podían perforar con una broca que dejaba el agujero estrecho o ancho, y la secuencia ofrecía otra.
  { slug: 'broca-4-3', nombre: 'Broca AO 4,3 mm', categoria: 'fijacion', icono: 'fresa', descripcion: 'Túnel del tornillo bloqueado de 5,0 mm de la LCP de 4,5/5,0, a través de su guía roscada.', especificaciones: 'Ø 4,3 × 180 mm · calibrada · gran fragmento · acople rápido AO (como la 310.431).' },
  { slug: 'broca-4-2', nombre: 'Broca AO 4,2 mm calibrada', categoria: 'fijacion', icono: 'fresa', descripcion: 'Túnel del perno de bloqueo de 5,0 mm de los clavos tibial y femoral: atraviesa las dos corticales por el orificio del clavo, y el largo del perno se lee en su escala.', especificaciones: 'Ø 4,2 mm · calibrada · largo de unos 300 mm, por confirmar · acople rápido AO.' },
  { slug: 'broca-1-1', nombre: 'Broca AO 1,1 mm', categoria: 'fijacion', icono: 'fresa', descripcion: 'Túnel piloto del tornillo cortical de 1,5 mm en minifragmentos (falanges, metacarpianos).', especificaciones: 'Ø 1,1 × 60 mm · sistema mini · acople rápido AO (como la 310.11).' },
  // ------------------------------------------------------------ placas (D-168)
  { slug: 'placa-dcp-4-5', nombre: 'Placa DCP 4,5 mm estrecha', categoria: 'placas', icono: 'placa', descripcion: 'Placa de compresión dinámica: sus óvalos con avellanado inclinado comprimen el foco al apretar el tornillo.', especificaciones: 'Ancho 12 mm · grosor 3,6 mm · 8 agujeros a 16 mm · tornillos de 4,5 mm.' },
  { slug: 'placa-lc-dcp-3-5', nombre: 'Placa LC-DCP 3,5 mm', categoria: 'placas', icono: 'placa', descripcion: 'Compresión dinámica con contacto limitado: la cara que toca el hueso va rebajada entre agujeros y respeta la irrigación del periostio.', especificaciones: 'Ancho 10 mm · grosor 3,2 mm · 8 agujeros a 13 mm · tornillos de 3,5 mm.' },
  { slug: 'placa-lcp-recta-3-5', nombre: 'Placa LCP recta 3,5 mm', categoria: 'placas', icono: 'placa', descripcion: 'Placa de compresión bloqueada: cada agujero combinado admite un tornillo normal (compresión) o uno bloqueado.', especificaciones: 'Ancho 11 mm · grosor 4,0 mm · 8 agujeros combinados a 13 mm.' },
  { slug: 'placa-lcp-recta-4-5', nombre: 'Placa LCP recta 4,5/5,0 mm ancha', categoria: 'placas', icono: 'placa', descripcion: 'La LCP de hueso largo: fémur, húmero y tibia, con tornillos de 4,5 o bloqueados de 5,0.', especificaciones: 'Ancho 16 mm · grosor 5,2 mm · 8 agujeros combinados a 16 mm.' },
  { slug: 'placa-lcp-anatomica-tibia-proximal', nombre: 'Placa LCP anatómica de tibia proximal lateral', categoria: 'placas', icono: 'placa', descripcion: 'Precontorneada para la meseta tibial lateral: la cabeza curva abraza la metáfisis y lleva dos filas de agujeros de bloqueo.', especificaciones: 'Cabeza de 44 mm con 6 agujeros de bloqueo · cuerpo de 12 mm con 7 combinados · grosor 4,5 mm.' },
  { slug: 'placa-tercio-de-cana', nombre: 'Placa de tercio de caña 3,5 mm', categoria: 'placas', icono: 'placa', descripcion: 'Delgada y curva como un tercio de tubo, para el maléolo lateral, el peroné distal y la clavícula.', especificaciones: 'Ancho 10 mm · grosor 1,0 mm · 6 agujeros ovales a 12 mm.' },
  { slug: 'placa-reconstruccion-3-5', nombre: 'Placa de reconstrucción 3,5 mm', categoria: 'placas', icono: 'placa', descripcion: 'Con muescas entre agujeros: se moldea en los tres planos sobre pelvis, acetábulo y clavícula.', especificaciones: 'Ancho 10 mm · grosor 2,7 mm · 10 agujeros a 10 mm.' },
  { slug: 'placa-t-3-5', nombre: 'Placa en T 3,5 mm', categoria: 'placas', icono: 'placa', descripcion: 'Cabeza horizontal con tres agujeros y cuerpo recto: radio distal, húmero distal, meseta.', especificaciones: 'Cabeza de 30 mm · cuerpo de 10 mm con 4 óvalos · grosor 3,2 mm.' },
  { slug: 'placa-l-3-5', nombre: 'Placa en L 3,5 mm', categoria: 'placas', icono: 'placa', descripcion: 'Como la T pero con la cabeza hacia un solo lado: existe derecha e izquierda.', especificaciones: 'Cabeza de 28 mm · cuerpo de 10 mm con 4 óvalos · grosor 3,2 mm.' },
  // Las tres profundidades de gancho de la caja (P-017 E17): se prueba con la de 15 y se pasa a la de 12 o a la de 18 según
  // quede la clavícula. «3,5» en el nombre da el diámetro de sus tornillos (`diametroDelTornilloDeLaPlaca`): sin él, 4,5.
  { slug: 'placa-gancho-clavicular-12', nombre: 'Placa en gancho 3,5 mm para clavícula (gancho de 12 mm)', categoria: 'placas', icono: 'placa', descripcion: 'Para la luxación acromioclavicular y la fractura distal de clavícula: el cuerpo va sobre la clavícula y el gancho baja por detrás de la articulación y pasa bajo el acromion. Se elige el gancho que deja la clavícula a la altura del acromion.', especificaciones: 'Ancho 11 mm · grosor 3,0 mm · 4 agujeros de 3,5 · gancho de 12 mm.' },
  { slug: 'placa-gancho-clavicular', nombre: 'Placa en gancho 3,5 mm para clavícula (gancho de 15 mm)', categoria: 'placas', icono: 'placa', descripcion: 'Para la luxación acromioclavicular y la fractura distal de clavícula: el cuerpo va sobre la clavícula y el gancho baja por detrás de la articulación y pasa bajo el acromion. Se elige el gancho que deja la clavícula a la altura del acromion.', especificaciones: 'Ancho 11 mm · grosor 3,0 mm · 4 agujeros de 3,5 · gancho de 15 mm.' },
  { slug: 'placa-gancho-clavicular-18', nombre: 'Placa en gancho 3,5 mm para clavícula (gancho de 18 mm)', categoria: 'placas', icono: 'placa', descripcion: 'Para la luxación acromioclavicular y la fractura distal de clavícula: el cuerpo va sobre la clavícula y el gancho baja por detrás de la articulación y pasa bajo el acromion. Se elige el gancho que deja la clavícula a la altura del acromion.', especificaciones: 'Ancho 11 mm · grosor 3,0 mm · 4 agujeros de 3,5 · gancho de 18 mm.' },
  // La derecha y la izquierda, que es su espejo (D-426). «LCP» y «2,4» en el nombre no son adorno: de ahí saca el simulador el
  // diámetro de sus tornillos (`diametroDelTornilloDeLaPlaca`), y la forma de sus agujeros cuando el modelo no la dice.
  { slug: 'placa-volar-radio-distal-2-4', nombre: 'Placa LCP volar de radio distal 2,4 mm (derecha)', categoria: 'placas', icono: 'placa', descripcion: 'Anatómica para la cara volar del radio distal derecho: la cabeza en T, más larga del lado radial, sube 10° hacia volar y se ahueca para apoyarse en la epífisis.', especificaciones: 'Largo 55 mm · cabeza de 25 mm con 4 + 3 agujeros de bloqueo de 2,4 · vástago de 9,5 mm con 3 combinados · grosor 2,2 mm.' },
  { slug: 'placa-volar-radio-distal-2-4-izquierda', nombre: 'Placa LCP volar de radio distal 2,4 mm (izquierda)', categoria: 'placas', icono: 'placa', descripcion: 'Anatómica para la cara volar del radio distal izquierdo: la cabeza en T, más larga del lado radial, sube 10° hacia volar y se ahueca para apoyarse en la epífisis.', especificaciones: 'Largo 55 mm · cabeza de 25 mm con 4 + 3 agujeros de bloqueo de 2,4 · vástago de 9,5 mm con 3 combinados · grosor 2,2 mm.' },
  // ---------------------------------------------------------- tornillos (D-168)
  { slug: 'tornillo-cortical-3-5', nombre: 'Tornillo cortical 3,5 mm', categoria: 'tornillos', icono: 'tornillo', descripcion: 'Rosca en todo su largo, para hueso cortical: fija la placa o actúa como tornillo de tracción.', especificaciones: 'Ø 3,5 mm · núcleo 2,4 · paso 1,25 · de 10 a 60 mm · cabeza hexagonal de 2,5.' },
  { slug: 'tornillo-esponjosa-6-5', nombre: 'Tornillo de esponjosa 6,5 mm', categoria: 'tornillos', icono: 'tornillo', descripcion: 'Rosca ancha y parcial, para metáfisis: al apretar, la rosca avanza y comprime el fragmento.', especificaciones: 'Ø 6,5 mm · núcleo 3,0 · paso 2,75 · de 30 a 120 mm · rosca de 16 o 32 mm.' },
  { slug: 'tornillo-bloqueado-lcp-3-5', nombre: 'Tornillo bloqueado LCP 3,5 mm', categoria: 'tornillos', icono: 'tornillo', descripcion: 'Su cabeza tiene rosca y se traba en la placa: forma un solo bloque de ángulo fijo.', especificaciones: 'Ø 3,5 mm · núcleo 2,9 · Stardrive T15 · de 10 a 60 mm.' },
  { slug: 'tornillo-bloqueo-clavo-5-0', nombre: 'Tornillo de bloqueo de clavo 5,0 mm', categoria: 'tornillos', icono: 'tornillo', descripcion: 'Atraviesa el hueso y un orificio del clavo para controlar la rotación y el acortamiento. Va en un orificio brocado con la de 4,2 por las dos corticales y medido, y se aprieta con el Stardrive T25.', especificaciones: 'Ø 5,0 mm · de 20 a 100 mm · cabeza baja con Stardrive.' },
  // ------------------------------------------------------------- clavos (D-168)
  { slug: 'clavo-tibial-9x330', nombre: 'Clavo tibial 9 × 330 mm', categoria: 'clavos', icono: 'clavo', descripcion: 'Clavo endomedular tibial con curva proximal para entrar bajo el tendón rotuliano.', especificaciones: 'Ø 9 mm · 330 mm · curva proximal de 11° · 3 agujeros proximales (uno dinámico) y 3 distales de Ø 5.' },
  { slug: 'clavo-femoral-11x380', nombre: 'Clavo femoral 11 × 380 mm', categoria: 'clavos', icono: 'clavo', descripcion: 'Clavo femoral anterógrado: sigue el arco anterior del fémur y entra por el trocánter mayor.', especificaciones: 'Ø 11 mm · 380 mm · radio 1.500 mm · desvío proximal de 5° · 2 agujeros proximales y 3 distales.' },
  { slug: 'clavo-pfna-240', nombre: 'Clavo cefalomedular PFNA 10 × 240 mm', categoria: 'clavos', icono: 'clavo', descripcion: 'Para fracturas trocantéreas (31-A): entra por la punta del trocánter mayor y una sola hoja helicoidal va al centro de la cabeza femoral.', especificaciones: 'Ø 10 mm distal · 16,5 mm proximal · 240 mm · desvío de 6° · CCD 130° · agujero de la hoja Ø 11 · un agujero distal oblongo de Ø 5.' },
  { slug: 'hoja-helicoidal-pfna', nombre: 'Hoja helicoidal PFNA', categoria: 'clavos', icono: 'tornillo', descripcion: 'Compacta el hueso esponjoso de la cabeza al entrar y queda trabada contra la rotación: se pone por la aguja guía, a 5–10 mm de la articulación y con la punta cerca del ápice (TAD < 25 mm).', especificaciones: 'Ø 11 mm · de 80 a 120 mm de 5 en 5 · canulada · se bloquea girando el insertador en sentido horario.' },
  { slug: 'clavo-pfn-240', nombre: 'Clavo cefalomedular PFN 10 × 240 mm', categoria: 'clavos', icono: 'clavo', descripcion: 'Para fracturas pertrocantéricas: un tornillo cefálico y otro antirrotatorio van al cuello y la cabeza femoral.', especificaciones: 'Ø 10 mm · 240 mm · desvío proximal de 6° · ángulo cuello-diáfisis 130° · cefálico Ø 10,35 y antirrotatorio Ø 6,5.' },
  // ------------------------------------------------------------- injerto (D-168)
  { slug: 'injerto-oseo-tricortical', nombre: 'Injerto óseo tricortical de cresta ilíaca', categoria: 'injerto', icono: 'injerto', descripcion: 'Bloque con tres corticales y esponjosa, para rellenar un defecto estructural y dar soporte.', especificaciones: 'Unos 30 × 15 × 18 mm · autoinjerto de la cresta ilíaca.' },
  { slug: 'injerto-oseo-esponjoso', nombre: 'Injerto óseo esponjoso en trozos', categoria: 'injerto', icono: 'injerto', descripcion: 'Esponjosa en fragmentos de 3 a 8 mm, para alojar en un defecto o en el foco de una pseudoartrosis.', especificaciones: 'Trozos de 3 a 8 mm · autoinjerto de la cresta ilíaca o de la metáfisis.' },
]

/** Sin tildes, en minúsculas y con espacios en vez de guiones: «Porta-agujas» y «Portaagujas» se buscan igual. */
function paraComparar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const BASE_POR_SLUG = new Map<string, CategoriaDeInstrumental>(INSTRUMENTAL_BASE.map((b) => [b.slug, b.categoria]))
const BASE_POR_NOMBRE = new Map<string, CategoriaDeInstrumental>(
  INSTRUMENTAL_BASE.map((b) => [paraComparar(b.nombre), b.categoria]),
)

/**
 * Las palabras que delatan cada familia, en el orden en que se prueban: gana la primera que aparece en el nombre.
 *
 * El orden no es el de la mesa, y tiene dos razones. El periostótomo de Farabeuf va antes que el separador de
 * Farabeuf, y el dedo reductor endomedular antes que las pinzas de reducción: el apellido y la raíz no bastan, la
 * palabra que manda es la otra. Y el martillo va con el clavo por lo dicho en la base.
 */
const PALABRAS_DE_CADA_CATEGORIA: readonly (readonly [CategoriaDeInstrumental, RegExp])[] = [
  ['periostio', /periostotomo|elevador|freer|legra|cobb/],
  ['enclavado', /endomedular|intramedular|punzon|fresa flexible|fresa canulada|impactador|punta de oliva|tubo de intercambio|arco de insercion|martillo/],
  ['corte', /bisturi|tijera|diseccion/],
  ['suturas', /porta ?agujas|sutura/],
  ['exposicion', /separador|hohmann|gelpi|weitlaner|senn miller|beckman/],
  ['reduccion', /pinza de reduccion|verbrugge|weber/],
  ['modelado', /grifa|alicate de doblado|plantilla/],
  // La última, para lo que llega sin categoría: el atornillador de bloqueo del guion no caía en ninguna y salía en
  // «Otros». Con la categoría por omisión da igual, porque ya es esta.
  ['fijacion', /broca|destornillador|atornillador|limitador|medidor|calibrador|machuelo|avellanador|motor|camisa|kirschner/],
]

/**
 * Los implantes se reconocen por la **primera** palabra y no por cualquiera: un «Destornillador» o un «Medidor de largo
 * de tornillo» llevan «tornillo» dentro y no son tornillos. El clavo no está: «Clavo de Steinmann» es una aguja gruesa
 * y no un clavo endomedular, y la base ya trae los suyos con su categoría.
 */
const IMPLANTE_POR_LA_PRIMERA_PALABRA: Readonly<Record<string, CategoriaDeInstrumental>> = {
  tornillo: 'tornillos',
  placa: 'placas',
  injerto: 'injerto',
}

function categoriaPorElNombre(slug: string, nombre: string): CategoriaDeInstrumental | null {
  const deLaBase = BASE_POR_SLUG.get(slug) ?? BASE_POR_NOMBRE.get(paraComparar(nombre))
  if (deLaBase) return deLaBase
  const texto = paraComparar(nombre || slug)
  const implante = IMPLANTE_POR_LA_PRIMERA_PALABRA[texto.split(' ')[0] ?? '']
  if (implante) return implante
  return PALABRAS_DE_CADA_CATEGORIA.find(([, palabras]) => palabras.test(texto))?.[0] ?? null
}

/**
 * La categoría con que un instrumento se ve en el simulador: en qué familia de la mesa está, y bajo qué título sale en
 * los insumos y al añadirlo a la bandeja (O-083, D-270).
 *
 * Manda la del catálogo, salvo cuando es «Perforación y fijación» o falta. Esa es la que la columna pone por omisión
 * (`defaultValue` en `catalogos.ts`, y la migración `20261008_210126` se la dio a todas las filas que ya existían), y en
 * la base no se distingue la elegida de la heredada. Así acabaron en «Brocas y guías» los dos bisturís, la tijera, el
 * portaagujas, la pinza de disección, la de reducción y los cuatro instrumentos del clavo que `scripts/caso-de-prueba.ts`
 * creaba sin categoría: el residente leía «En la mano: Bisturí N°10 (piel)», abría «Corte» y no estaba.
 *
 * Se corrige al leer, y no con una migración de datos, para que valga con las filas que ya hay en el servidor y en
 * cualquier base sin tocar ni el esquema ni lo guardado. Primero se busca el instrumento en la base de arriba, por su
 * slug o por su nombre; si no está, decide el nombre con las palabras de cada familia. Lo que no dice nada se queda en
 * «Perforación y fijación», que es donde van la broca, la guía y el motor.
 *
 * El coste: un instrumento puesto adrede en «Perforación y fijación» con nombre de otra familia —un separador que
 * alguien quisiera junto a las brocas— cambia de sitio. No se ha visto ninguno, y el arreglo es darle otro nombre.
 */
export function categoriaDelInstrumento(i: {
  categoria?: string | null
  slug?: string | null
  nombre?: string | null
}): string | null {
  const guardada = i.categoria || null
  if (guardada && guardada !== 'fijacion') return guardada
  return categoriaPorElNombre(i.slug ?? '', i.nombre ?? '') ?? guardada
}
