'use client'

import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { DETALLES, crearRitmoDelDibujo } from '@/lib/ritmoDelDibujo'
import { ruta } from '@/lib/rutas'
import {
  anchoDeLasSecciones,
  desplazamientoDesde,
  largoDelTrazo,
  medirReduccion,
  posicionAbsoluta,
  seccionesDelHueso,
  type EjeLargo,
} from '@/lib/reduccion'
import { desviosAlrededor, MARGEN_PARA_ARRASTRAR_PX, superaElMargen, trozoQueSeAgarra } from '@/lib/agarrarElTrozo'
import {
  largoVisibleDelAgujero,
  PASARSE_DE_LA_CORTICAL_MM,
  reconciliarConElModelo,
  type LesionDeEstructura,
} from '@/lib/simulador'
import { crearGizmo, escalaDelGizmo, type AsaDelGizmo } from '@/atlas/gizmo'
import { desplazamientoDelArrastre, giroDelArrastre } from '@/atlas/transformar'
import { ajustarAlSalto, barridoEnPantalla, centroLocalDe, colocarEnElMundo, moverPiezaPorEje } from './asasDelHueso'
import { encargarElIndice, instalarElIndiceDeRayos } from './indiceDeRayos'
import { rehacerLasMedidas } from './medidasDeLaMalla'
import { crearTejidoEnLaEscena, grosorHastaElHueso } from './tejidoEnLaEscena'
import {
  esEstructuraNoble,
  piezasConLasDelModelo,
  propuestaDelNodo,
  traducirMuestra,
  type PiezaEnEdicion,
  type RolDePieza,
} from '@/lib/piezasDelCaso'
import { esCasiIdentidad, reducirPorLasCarasDeCorte, type ResultadoDeLaReduccion, type TransformacionRigida } from '@/lib/reduccionAutomatica'
import { transformacionValida } from '@/lib/transformacionRigida'
import { anguloDelGiro, lecturaDelDesvio, type LecturaClinica } from '@/atlas/lecturaClinica'
import {
  correrElOrigenDelArchivo,
  desvioDelFragmento,
  ejesDelFragmento,
  trozoDelFragmento,
  nodosDeHuesoDelArchivo,
  poseDelArchivo,
  poseDelTrayecto,
  ponerPose,
  posesReducidasDe,
  registrarPosesDelArchivo,
  transformacionDesdeElArchivo,
  trayecto,
  trozosParaReducir,
  type TrayectoDeUnTrozo,
} from './reduccionEnLaEscena'
import {
  aplicarColores,
  aplicarEntorno,
  aplicarPose,
  liberarHerramienta,
  prepararHerramienta,
  type HerramientaCargada,
} from '@/instrumental/herramienta3d'
import { cargarModeloDelInstrumento } from '@/instrumental/cargarModelo'
import type { AjustesDeInstrumento, ArticulacionDeclarada } from '@/instrumental/modelo'
import type { PasoDelPfna, PlanoDeCorte } from '@/lib/comportamientoDelInstrumento'
import {
  ANCHO_VISIBLE_DE_LA_INCISION_MM,
  ARISTA_JUNTO_AL_CORTE_MM,
  EXTREMO_QUE_DA_A_LA_OTRA_MM,
  GROSOR_MAXIMO_DE_LA_PIEL_MM,
  aberturaDe,
  abrirCapa,
  asentarHeridas,
  cerrarCapa,
  cortarCapa,
  ladoDeLaHerida,
  refrescarBordes,
  sitioEnLaHerida,
  type HeridaEnCapa,
} from './heridas'
import {
  DURACION_DE_LA_RETRACCION_MS,
  avanceDeLaRetraccion,
  cuantoCruzaLaTension,
  cuantoCruzaLasFibras,
  retraccionDelLabioMm,
} from '@/lib/retraccionDelCorte'
import { ATRIBUTO_DE_LA_CARA_DE_DENTRO, crearAbultamientoDeLaPiel, quitarElAbultamiento } from './abultamientoEnLaEscena'
import { alargamiento, ejePrincipal } from '@/lib/aspectoAnatomico'
import { flotantesDe } from '@/atlas/canalDeLaGeometria'
import { EL_PLANO, planDelCierre, textoDelCierre, vaDeADos, type PlanoQueSeCierra } from '@/lib/cierreDeUnClic'
import {
  corredorDelRepasoMm,
  cruzarLaLinea,
  decidirElTrazo,
  lasQueNacenEn,
  medidaDeLaIncision,
  PASADO_DE_LA_LINEA_MM,
  puntasLibresDe,
  tramosDeLosTrazos,
  UMBRAL_PARA_ALARGAR_MM,
  unionesDe,
  type Nacimiento,
  type PedazoDeIncision,
  type Punto,
  type ResumenDeIncision,
} from '@/lib/incisiones'
import { juicioDeLaPotencia, type ModoDelElectrobisturi } from '@/lib/electrobisturi'
import {
  adviertePorLaTension,
  avisoDeLaPinzaEnLaPiel,
  ALTURA_INICIAL_DEL_PELLIZCO_MM,
  ALTURA_MAXIMA_DEL_PELLIZCO_MM,
  AGARRE_MINIMO_PARA_SOSTENER,
  abreLaCapa,
  aperturaMaxima,
  caben,
  direccionDelMango,
  ETIQUETA_DEL_PLANO,
  enElPlano,
  ladoAlColocar,
  ladosParaLaPareja,
  laPareja,
  limitarAgarre,
  limitarApertura,
  limitarSeparacionDePinzas,
  MAXIMO_DE_PELLIZCOS,
  MAXIMO_DE_SEPARADORES,
  PASO_DE_AGARRE,
  posicionQueAcompana,
  RETRASO_AL_ACOMPANAR_MM,
  SEPARACION_MAXIMA_DE_PINZAS_MM,
  tensionDeLaPiel,
  tipoDelSeparador,
  type CapaDeLaHerida,
  type Pellizco,
  type PlanoDelSeparador,
  type SeparadorColocado,
  type TensionDeLaPiel,
} from '@/lib/exposicion'
import { RADIO_DE_RETRACCION_MM, retraerVertices } from '@/lib/retraccion'
import { giroEnvuelto, rangosDeLaPlaca, sentidoSobreElEje } from '@/lib/ejesAnatomicos'
import {
  calibresPorFragmento,
  COLOR_DE_LA_ZONA,
  compresionAplicable,
  formaDelAgujero,
  formaDeLosAgujeros,
  ladoDeLaFractura,
  resultadoDeLaRoscaParcial,
  semilargoDelOval,
  resultadoDelDeslizamiento,
  resultadoDelOval,
  sumarCompresion,
  zonaDelOval,
  type CompresionTotal,
  type PerforacionDeLaTrayectoria,
  type ResultadoDeCompresion,
} from '@/lib/compresion'
import { loQueSigueTrasPerforar, siguienteDeLaSecuencia, type EtapaDeFijacion, type TipoDeTornillo } from '@/lib/tornillos'
import {
  MARGEN_PARA_PASARSE_MM,
  huesoDelNodo,
  lecturaDeLaBroca,
  profundidadTrasLaRueda,
  profundidadTrasUnCuadro,
  textoDeLaBroca,
  type LecturaDeLaBroca,
} from '@/lib/profundidadDeLaBroca'
import { estaAsentado, giroDelTornilloRad, metidoTrasLaRueda, textoDelTornilloQueEntra } from '@/lib/tornilloQueEntra'
import {
  ejeFisicoDelMovimiento,
  gradosDelArrastre,
  letraDelEje,
  lecturaDelMovimiento,
  vectorDelEje,
  type AccionDeMovimiento,
  type EjeAnatomico,
} from '@/lib/movimientoPorEjes'
import {
  HONDURA_PARA_CAMBIAR_DE_PLANO_MM,
  LIMITE_PARA_COLOCAR_MM,
  avisoDelClicSinEfecto,
  bajarAlMusculo,
  correrElApoyo,
  decidirElClicDelSeparador,
  invertirLaDireccion,
  type CandidatoDeHerida,
  type LoQueHayBajoLaHoja,
} from '@/lib/abordajePorPlanos'
import {
  aperturaPorLabioEnMm,
  avanzo,
  capaBlandaDelRol,
  separaElPlano,
  textoDeLaDiseccion,
  trazoDeLaDiseccion,
  type NodoDeDiseccion,
} from '@/lib/diseccionRoma'
import { esRectaValida, muestrasEntre, type TipoDeTrazo } from '@/lib/trazoRecto'
import {
  ejesDelPaciente,
  ELEVACION_MINIMA_CON_CAMILLA,
  ELEVACION_MINIMA_SIN_CAMILLA,
  girarLaVista,
  orbitarEnLaSala,
  poseDeLaPosicion,
  rodarLaVista,
  verticalDeLaPosicion,
  type EjeDelHueso,
  type PoseDeLaVista,
  type PosicionDelPaciente,
  type Vec3,
} from '@/lib/posicionDelPaciente'
import { POSE_AL_CARGAR, aplicarLaPose, poseActual, ponerLaPose, sincronizarElArriba } from './vistaDelPaciente'
import type { EncuadreDelPaso } from '@/lib/encuadreDelPaso'
import { acercarHacia, encuadreDeLaHerida, MAS_CERCA_MM, MAS_LEJOS_MM, muescasDeLaRueda } from '@/lib/acercarComoSeMira'
import type { InstantaneaDelLienzo } from '@/lib/avanceDelCaso'
import type { AjustesDeLaImagen, DesplazamientoDeLaImagen, ProyeccionDeFluoroscopia } from '@/lib/radiografia'
import {
  dibujarFluoroscopia,
  encuadreHaciaElPunto,
  prepararFluoroscopia,
  reiniciarLaFluoroscopia,
  revelarLaToma,
  soltarFluoroscopia,
  type EscenaParaRadiografia,
  type TallerDeFluoroscopia,
} from './radiografiaEnLaEscena'
import {
  aplicarSeparadoresALasHeridas,
  apoyarSeparadorEn,
  colocarInstrumento,
  soltarInstrumento,
  type InstrumentoColocado,
  crearPliegue,
  labioDelSeparador,
  labioEnLaPosicion,
  posarEn,
  posarPliegue,
  normalDeLaPielEncima,
  posarSeparador,
  posicionBajoLaHerida,
  deLadoDeLaHerida,
  soltarPellizco,
  soltarSeparador,
  type PellizcoEnEscena,
  type SeparadorEnEscena,
  type SitioDeSeparador,
} from './exposicionEnLaEscena'
import { abrirHasta, abrirLaPinza, posarEntrePuntas, puntasDe } from './pinzasEnLaEscena'
import {
  alambreCruzaElFoco,
  alSoltarLaPinza,
  cerrarLaWeber,
  corrimientoDeLaPlacaAlPerforar,
  empujarConLaBola,
  porQueNoSeMueve,
  type V3,
} from '@/lib/pinzasDeReduccion'
import {
  bajoLoQueLaTapa,
  cerradaDe,
  conSuBulto,
  conSuReposo,
  llevarAlReposo,
  porElRayoHastaLaCapa,
  porElTrazo,
  talComoSeVe,
  type MallaConReposo,
} from './trazoEnReposo'
import {
  SEPARACION_IDEAL_MM,
  TENSION_DE_CIERRE,
  cierreSegunDondeCaen,
  coberturaDeLaHerida,
  crucesConSitio,
  juicioDeLaPuntada,
  juicioDeLaTension,
  medirLaSutura,
  traccionDelHilo,
  type HiloDeSutura,
  type MedidaDeLaSutura,
  type PuntoDeSutura,
  type TipoDePunto,
} from '@/lib/sutura'
import {
  CONTEXTO_VIVO,
  ESPERA_ANTES_DE_REEMPLAZAR_EL_RENDERIZADOR_MS,
  alPerderse,
  alRestaurarse,
  calidadDelDibujo,
  crearLimitadorDeFallos,
  razonDePixeles,
  razonParaGrabar,
  type EstadoDelContexto,
} from '@/lib/controlDelContexto'

/**
 * Cuántas veces el navegador le ha quitado el contexto de WebGL a esta página desde que se cargó. Vive fuera del componente a propósito:
 * volver a montar el lienzo (a mano o solo) lo crea de nuevo, y es justo entonces cuando hay que saber que la tarjeta va justa para pedirle
 * menos (`calidadDelDibujo`).
 */
const CLAVE_DE_LAS_PERDIDAS = 'traumahub:perdidas-de-contexto'
/**
 * Se recuerda entre visitas, en este equipo: una tarjeta que ya perdió el contexto lo volverá a perder con la misma carga, y recargar la página no la hace más holgada. Así el
 * lienzo de la próxima vez parte pidiéndole menos, en vez de volver a tropezar con lo mismo a media cirugía. Tope de 3: más no baja nada.
 */
function perdidasGuardadas(): number {
  try {
    const n = Number(window.localStorage.getItem(CLAVE_DE_LAS_PERDIDAS))
    return Number.isFinite(n) && n > 0 ? Math.min(3, Math.floor(n)) : 0
  } catch {
    return 0
  }
}
function guardarLasPerdidas(n: number) {
  try {
    window.localStorage.setItem(CLAVE_DE_LAS_PERDIDAS, String(Math.min(3, n)))
  } catch {
    // sin almacenamiento: vale lo de esta visita
  }
}
let perdidasDeContexto = typeof window === 'undefined' ? 0 : perdidasGuardadas()
import {
  aplicarElContorno,
  crearMesa,
  estadoDeLaMesa,
  orificiosSMm,
  ponerLaMarca,
  sitioDeUnPunto,
  soltarLaMesa,
  type EstadoDeLaMesa,
  type MesaDeModelado,
} from './mesaDeModelado'
import { SIN_CONTORNO, deshacerLaUltima, doblar, orificioBajoElDoblez } from '@/lib/contornoDeLaPlaca'
import {
  comparacionConLaPlaca,
  dondeEstuvoLaPlantilla,
  estadoDeLaPlantilla,
  moldearLaPlantilla,
  ponerJuntoALaPlaca,
  quitarLaPlantilla,
  type EstadoDeLaPlantilla,
  type PlantillaEnElHueso,
} from './plantillaEnLaEscena'
import {
  crearPeriostio,
  estadoDelPeriostio,
  sembrarHuella,
  soltarElPeriostio,
  terminarLaPasada,
  volverACubrir,
  type EstadoDelPeriostio,
  type PeriostioEnLaEscena,
} from './periostioEnLaEscena'
import { agujerosSobrePeriostio, juicioDeLaExposicion, queHaceLaHoja, textoDeLoQueTapa } from '@/lib/periostio'
import { LARGO_DEL_ALAMBRE_MM, MAXIMO_DE_ALAMBRES, juzgarElAlambre, resumenDeLosAlambres, type EstadoDeLosAlambres } from '@/lib/alambreDeKirschner'
import { emparejarNodos, normalizarNombreDeNodo } from '@/lib/emparejarNodos'
import { restaurarLoColocado, serializarLoColocado } from './sesionDeLoColocado'
import { crearAspectoDelModelo, soltarElAspecto, translucirLaPiel, velloAlDia, vestirElModelo } from './aspectoDelPaciente'
import { crearEntornoDePabellon, crearOclusion, montarElPabellon, ponerLaSala, prepararElRenderizador, type Oclusion } from './pabellon'
import { crearElCampo, type CampoEnLaEscena } from './campoEnLaEscena'
import { crearLaMesaEnLaEscena, type MesaEnLaEscena } from './mesaEnLaEscena'
import { colocarLaMesa, type LugarDeLaMesa } from '@/lib/mesaDeArsenalera'
import { esSistemaDeFascia } from '@/atlas/fascias'
import {
  asasDelMarco,
  avisoDeLoTapado,
  cabeEnElCuerpo,
  camaraAlDarLaVuelta,
  centroDesdeElArchivo,
  contornoDeLaVentana,
  cruceConElPlano,
  decubitoDeLaPosicion,
  decubitoDeLaVista,
  despejeParaGirar,
  COLORES_DEL_PANO,
  type AsaDelMarco,
  type CampoDelCaso,
  type Decubito,
  type FormaDelRelieve,
  type QueTapa,
  type VistaDeLaCamara,
  type ZonaDelPano,
} from '@/lib/campoQuirurgico'
import { causaProbable, guardarDiagnostico, type RegistroDeUnaPerdida } from '@/lib/diagnosticoDelLienzo'
import { destornilladorDelNombre, juzgarElApriete, juzgarLaPunteria, posicionDelOrificioMm, type OrificioDelClavo, type Punteria } from '@/lib/bloqueoDelClavo'
import {
  esBrocaCalibrada,
  juicioDelPerno,
  lecturaDeLaBrocaCalibrada,
  punteriaDeLaBroca,
  textoDeLoQueFaltaEnElOrificio,
  type EstadoDelOrificio,
} from '@/lib/pernoDelClavo'
import { avisoAlApretarSinTrabar, ladoDelMedio, parteDelCombinado, roscaDelAgujero, seTraba, type ParteDelCombinado, type TrabaDelBloqueado } from '@/lib/roscaDelAgujero'
import {
  avisoAlPonerLaGuia,
  avisoDeLaBrocaEnLaGuia,
  avisoSinGuia,
  desviacionDeLaGuia,
  juzgarLaCarga,
  llevaGuiaDoble,
  textoDeLaGuiaPuesta,
  type ComoSePerforoElOval,
  type ExtremoDeLaGuia,
} from '@/lib/guiaDeBrocaDcp'
import { anguloSinGuia, avisoAlPonerLaGuiaRoscada, guiaRoscadaDeLaPlaca, textoDeLaGuiaRoscadaPuesta, textoDeLaPerforacionEnRosca } from '@/lib/guiaRoscada'
import { avanceDeLaBroca, avisoAlPonerLaCamisa, avisoDeLasPartesBlandas, textoDeLaCamisaPuesta, vaEnElMotor, type Proteccion } from '@/lib/camisaYMotor'
import { CERCA_DEL_FOCO_MM, VOLUMEN_POR_PUNADO_CC, juzgarElInjerto, largoDeBloqueParaElDefecto, type InjertoPuesto, type TipoDeInjerto } from '@/lib/injertoOseo'
import { colocarBloque, crearInjerto, depositarPunado, quitarInjerto, type InjertoEnLaEscena } from './injertoEnLaEscena'
import {
  ENTRADA_A_MANO_MM,
  avancePorGolpeMm,
  golpearConElMartillo,
  juzgarElAsiento,
  juzgarElCalibreDelClavo,
  juzgarElLargoDelClavo,
  loQueFaltaParaElClavo,
  ponerElImpactador,
  siguienteCabeza,
  type EstadoDelEnclavado,
  type ReduccionDelFoco,
} from '@/lib/enclavado'
import {
  alLargoDelTrayecto,
  avanceMaximo,
  cambiarLaGuia,
  colocarElClavo,
  colocarElDedo,
  colocarLaGuia,
  crearEnclavado,
  enElTrayecto,
  estadoDelEnclavado,
  extremoDelClavo,
  juicioDelPasoDeLaGuia,
  istmoDelHueso,
  medirElCanal,
  ponerElCanal,
  ponerLaEntrada,
  quitarElClavo,
  quitarElDedo,
  quitarTodoElEnclavado,
  remedirElCanal,
  luzDelCanalMm,
  retirarLaGuia,
  transversalDelClavo,
  type EnclavadoEnLaEscena,
} from './enclavadoEnLaEscena'
import {
  abrirElFemur,
  actualizarLaCefalica,
  axialDeLaCadera,
  crearLaGuiaCefalica,
  crearLaHoja,
  esFemur,
  lateralDelClavo,
  medirLaCadera,
  medirLaEntradaEnElFemur,
  trozosDelHueso,
} from './caderaEnLaEscena'
import {
  AVANCE_DE_LA_GUIA_CEFALICA_MM_POR_SEGUNDO,
  FALTA_TRAS_LA_MANO_MM,
  GOLPE_SUAVE_MM,
  GUIA_CEFALICA_MAXIMA_MM,
  VERSION_MAXIMA_GRADOS,
  esClavoCefalomedular,
  llevaHoja,
} from '@/lib/hojaCefalica'
import { medirElGancho } from './ganchoEnLaEscena'
import { agujeroBajoElPunto, ajustarPlaca, apoyoDeLaPlaca, reanclarPlaca, colocarPlaca, ejeDeLaPlaca, clonarConRecursos, colocarTornillo, colocarTornilloEnLinea, crearImplantes, grosorEnElAgujero, medirAlLoLargoDeUnaLinea, medirBajoElAgujero, posicionDelAgujero, quitarImplantes, quitarLaPlacaYSusTornillos, quitarTornillos, quitarUnTornillo, soltarGrupo, type ImplantesEnEscena, type PlacaColocada, type TornilloEnEscena } from './implantesEnLaEscena'
import {
  avisoDeCalibre,
  avisoDelAsiento,
  avisoDelLargo,
  claseDelTornillo,
  focoBloqueado,
  largoSugerido,
  loQueFaltaPara,
  SERIES_DE_LARGOS,
  serieDelSistema,
  textoDeLoQueFalta,
  type EstadoDelAgujero,
  type EstadoDeLaFijacion,
  type QueColoca,
  type TornilloPuesto,
} from '@/lib/fijacion'
import {
  PROFUNDIDAD_DEL_LECHO_MM,
  espesorDesdeElAsiento,
  estadoTrasTallar,
  juzgarAntesDeTallar,
  nombreDeLaTalla,
  notaDeLaRosca,
  notaDelTornilloLibre,
  textoDelAvellanado,
  type TallaDelAgujero,
} from '@/lib/tallaDelAgujero'
import { elIzquierdoAbreElMenu, type ObjetoPuesto } from '@/lib/menuDelObjeto'
import {
  AVISO_DE_LA_FASCIA,
  AVISO_DEL_REPASO,
  NOMBRE_DEL_PLANO,
  PLANOS_BLANDOS,
  PROFUNDIDAD_DEL_PLANO,
  planoDelRol,
  planoQueCorta,
  type PlanoBlando,
} from '@/lib/planosBlandos'
import {
  SEPARACION_IDEAL_POR_PLANO,
  cierreDeCadaHerida,
  cierreDeTodoElCierre,
  cierresPorPlano,
  hilosDeLasPuntadas,
  juicioDelHiloEnElPlano,
  medirPorPlanos,
  planoDeLaPuntada,
  repartirPorPlanos,
  puntoComun,
  resumirPorPlanos,
  type ResumenDeUnPlano,
} from '@/lib/planosDeLaSutura'
import {
  MAXIMO_DE_PUNTADAS,
  claveDelHilo,
  crearSutura,
  mallasVisibles,
  reconstruirHilo,
  soltarSutura,
  type SuturaEnEscena,
} from './hiloEnLaEscena'
import {
  actuarEnElPunto,
  crearSangrado,
  montarElPortaagujas,
  posarElSangrado,
  puntoQueSangraEn,
  quitarElSangrado,
  sangrarEnLaIncision,
  type SangradoEnEscena,
} from './partesBlandasEnLaEscena'
import { LA_PIEL_SANGRA, avisoAlCerrarSobreElSangrado, textoAlSangrar, type AccionSobreElPunto, type PinzaHemostatica } from '@/lib/sangrado'
import {
  alternarElReparo,
  cabosPorCortar,
  cortarLosCabos,
  nudosDeLaSutura,
  type EstadoDelCabo,
  type TijeraDelHilo,
} from '@/lib/cabosDeLaSutura'
import { avisoSinPortaagujas } from '@/lib/portaagujas'
import {
  SEPARACION_DE_LOS_CORCHETES_MM,
  avisoDelExtractor,
  corchetesDeLaSutura,
  juicioDelCorchete,
  sinElCorchete,
  textoAlQuitarElCorchete,
} from '@/lib/corchetes'
import {
  PESCA_MM,
  RADIO_DEL_DRENAJE_MM,
  apartarDelDrenaje,
  avisoDeLaPuntaDelDrenaje,
  avisoDelDrenajePescado,
  juicioDelDrenaje,
  puntadasQuePescan,
  type CruceDelDrenaje,
  type PlanoDelDrenaje,
} from '@/lib/drenaje'
import { caminoBajoLaPiel, colocarElDrenaje, cruceBajoElLabio, quitarElDrenaje, type DrenajeEnEscena } from './drenajeEnLaEscena'
// La regla base de `.consola-lienzo` vive en la hoja de la consola, y este
// lienzo lo monta también el taller de piezas del panel: sin importarla aquí,
// allí el contenedor mediría cero de alto. El porqué, en la cabecera de la hoja.
import '@/app/(frontend)/simulador/consola.css'
// Viven aparte, sin hoja de estilos, para que un guion de Node pueda leer los
// nodos de un modelo: importar este archivo arrastra la CSS de arriba, y Node no
// sabe cargarla (`scripts/pierna-derecha-en-el-caso.ts`). Se vuelven a exportar
// aquí porque es donde los buscan el panel y las pruebas.
import { datosDeLosNodos, esDeInterfazDelModelo, type DatosDeNodo } from './nodosDelModelo'
import { instalarLaSonda } from './sondaDelLienzo'
export { datosDeLosNodos, esDeInterfazDelModelo, type DatosDeNodo }

/**
 * El lienzo de la consola quirúrgica.
 *
 * Va en three.js imperativo y no en react-three-fiber, igual que el visor del
 * atlas y por el mismo motivo: aquí se cambian materiales, se mueve un nodo con
 * el ratón y se dibuja sobre la superficie. Envolver eso en el reconciliador de
 * React es pelearse con él en cada fotograma para no ganar nada.
 *
 * Lo que hace posible todo esto es que el modelo llega **ya partido** desde
 * Blender, con cada trozo como un objeto con nombre. Cortar geometría en el
 * navegador sería otro proyecto; buscar un nodo por su nombre y moverlo son dos
 * líneas. Esa decisión es la que separa esta consola de una imposible.
 *
 * Dibuja solo cuando algo cambia. Un bucle continuo calienta el portátil de
 * quien está mirando una pantalla quieta.
 */

export type Modo = 'orbitar' | 'trazar' | 'mover' | 'senalar' | 'separar' | 'pinzar' | 'perforar' | 'coser' | 'fijar' | 'disecar' | 'reducir' | 'modelar' | 'elevar' | 'enclavar' | 'info'

export interface Punto3 {
  x: number
  y: number
  z: number
}

/** Lo que el lienzo pudo y no pudo mostrar de lo que se le pidió (O-078). */
export interface ResultadoDeMostrar {
  /** Los nodos pedidos que el archivo no tiene. */
  ausentes: string[]
  /** No se pudo mostrar **ninguno** de los pedidos por su nombre. */
  sinCoincidencias: boolean
  /**
   * Con `sinCoincidencias`, lo que se enseñó fue lo que el modelo dice que es del
   * mismo papel (D-169) y no el modelo entero. Si no hay papel que case, `false`.
   */
  porPapel: boolean
}

/** Los separadores que hay puestos en la herida y cuál es el que responde a la rueda. */
export interface EstadoDeLosSeparadores {
  lista: SeparadorColocado[]
  /** El que se abre con la rueda y con la barra: el último puesto o el último que se tocó. */
  activo: number | null
}

/** Las pinzas que sostienen un pliegue de piel y cómo queda la piel. */
export interface EstadoDeLosPellizcos {
  lista: Pellizco[]
  activo: number | null
  tension: TensionDeLaPiel
}

/**
 * La disección roma en curso, para la consola: en qué plano, cuántas veces se separó y si la punta está
 * apoyada. `evento` dice qué acaba de pasar (la consola cierra las ramas al avanzar).
 */
export interface EstadoDeLaDiseccion {
  capa: CapaDeLaHerida
  /** Cuántas aperturas separaron el plano hasta ahora. */
  aperturas: number
  /** La punta está apoyada en el tejido, a la espera de abrir las ramas. */
  apoyada: boolean
  evento: 'apoyo' | 'separo' | 'cierre'
}

/** La disección roma, tal como la lleva el lienzo. */
interface DiseccionActiva {
  capa: CapaDeLaHerida
  /** Los puntos donde se separó el plano, en el orden en que se hizo: por ellos pasa la herida. */
  nodos: NodoDeDiseccion[]
  /**
   * La punta apoyada ahora, a la espera de las ramas. `sobreHerida`: en ese plano ya había una herida que esta
   * disección no hizo (una incisión con bisturí): las ramas la abren por donde está la punta, pero no la rehacen.
   */
  apoyada?: { punto: THREE.Vector3; normal: THREE.Vector3; separo: boolean; sobreHerida: boolean }
  /** Cuánto están abiertas las ramas, de 0 a 1. */
  fraccion: number
  aperturas: number
  /** Dónde cae el apoyo a lo largo de la herida del plano, de 0 a 1. */
  posicion: number
  /** Lo que separan las puntas con las ramas abiertas del todo. */
  maximoMm: number
  /** Dónde cae cada nodo a lo largo de la herida, en el orden de `nodos`. */
  posiciones: number[]
  /** La incisión que esta disección hizo —o sobre la que separa—: su separación roma abre solo esa (P-003 E4). */
  incision?: number
}

/** Cómo se hace un corte (`aplicarElCorte`). */
interface OpcionesDelCorte {
  /** Que el borde quede quemado (electrobisturí con demasiada potencia). */
  quemado?: boolean
  /** Es el reintento que rehace la herida de antes porque el trazo nuevo no cortó nada. */
  esRehacer?: boolean
  /** Es la herida de una disección roma: no borra los puntos de la disección. */
  deDiseccion?: boolean
  /** Cortar aunque la capa esté apagada: lo que se repite al recargar la sesión. */
  desdeLaSesion?: boolean
  /** Es esta incisión (la que se recarga o se rehace): conserva su número y no se pregunta si alarga otra. */
  id?: number
  /** Esta incisión se vuelve a hacer con el trazo de ahora (la herida de una disección que avanza). */
  reemplaza?: number
  /**
   * Es una rama de un trazo que cruzó una incisión (D-415): lo que es ya se decidió con el trazo entero, y no se pregunta
   * otra vez. Tampoco avisa si no corta nada: lo que se ve es lo que cortó el resto del trazo.
   */
  esRama?: boolean
  /**
   * Las incisiones en cuya línea nace este corte (D-420), como las guarda `CorteGuardado.nace`: con ellas es una sola
   * incisión en T o en cruz. Lo traen las ramas, lo que rehace la sesión y lo que se vuelve a cortar tras otra cosa.
   */
  nace?: NaceGuardado[]
}

/** El fragmento leído como en la ficha (D-303): lo que devuelve `lecturaDelFragmento`. */
export interface LecturaDelFragmento {
  /** Distal respecto del proximal, en milímetros y grados, con el signo de la ficha (`LecturaClinica`). */
  lectura: LecturaClinica
  /** La angulación total, por el camino más corto. */
  angulacion: number
  /** Cuánto se ha ido el foco, en milímetros y en los ejes del modelo: con eso se mide el % del diámetro. */
  separacionMm: Punto3
  /** Si se sabe de qué lado es el hueso. Sin él, varo y valgo podrían salir al revés y se dicen sin el sentido. */
  ladoConocido: boolean
}

/** Lo que el lienzo le cuenta a la consola de su campo quirúrgico (P-014). */
export interface EstadoDelCampo {
  /** Hay colchón y paño en la escena. Sin ellos la consola no enseña su interruptor. */
  hay: boolean
  /** Cómo está acostado el paciente; `null` sin campo. */
  decubito: Decubito | null
  /** La ventana que tiene ahora el paño, en el cuerpo y en metros; `null` si no la hay. */
  zona: ZonaDelPano | null
  /** La que saldría sola de lo recortado: es a la que vuelve el editor con «Volver a la automática». */
  zonaAutomatica: ZonaDelPano | null
}

/** Un punto del marco de la ventana en pantalla, en píxeles desde la esquina de arriba a la izquierda del lienzo. */
export interface PuntoDelMarco {
  x: number
  y: number
}

/**
 * El marco de la ventana del paño visto desde la cámara de ahora (P-014 E6): por dónde pasa su borde y dónde cae
 * cada asa. Lo dibuja el editor encima del lienzo (`MarcoDelPano`), en HTML y no en la escena, para que el
 * arrastre de un asa no tenga que abrirse paso entre los quince gestos que el lienzo ya atiende.
 */
export interface MarcoEnPantalla {
  /** Dónde está el lienzo en la ventana del navegador: lo que se dibuja encima se recorta a él. */
  caja: { izquierda: number; arriba: number; ancho: number; alto: number }
  /** El borde, punto a punto. `null` donde cae detrás de la cámara: ahí la línea se corta. */
  contorno: (PuntoDelMarco | null)[]
  /** Cada asa, con la altura de la escena a la que está: es el plano sobre el que se arrastra. */
  asas: Record<AsaDelMarco, (PuntoDelMarco & { altura: number }) | null>
}

export interface MandoDelLienzo {
  /**
   * Enciende o apaga los nodos indicados.
   *
   * Lo que el archivo no tiene se ignora, y si no tiene **nada** de lo pedido se
   * enseña el modelo entero y se dice (`sinCoincidencias`): antes eso apagaba
   * todas las mallas y el lienzo quedaba en negro (O-078).
   */
  mostrar: (nodos: string[] | null) => ResultadoDeMostrar
  /** ¿Trae el archivo el nodo declarado como fragmento móvil? */
  hayFragmento: () => boolean
  /** Los objetos que se ven ahora mismo: lo que el autor capturaría como «lo que se ve en este paso». */
  nodosVisibles: () => string[]
  /**
   * Pone al paciente de pie, en decúbito supino o en decúbito prono. Mueve la vista y no el modelo: lo que hay
   * puesto sobre el paciente (separadores, pinzas, hilo, placa) se queda donde está (`posicionDelPaciente.ts`).
   */
  ponerPosicion: (posicion: PosicionDelPaciente) => void
  /** Gira la vista sobre sí misma, en el plano de la pantalla: tumba o levanta al paciente a mano, en pasos. */
  rodarVista: (grados: number) => void
  /** Coloca el fragmento móvil en un desplazamiento dado, en unidades del archivo. */
  colocarFragmento: (posicion: Punto3, giros: Punto3) => void
  /**
   * Gira el fragmento sin moverlo de sitio.
   *
   * Va aparte de `colocarFragmento` porque la angulación se corrige con
   * controles propios y no arrastrando: el ratón traslada, que es un gesto de
   * dos ejes, y una rotación tiene tres. Sin esto, un caso que empieza con
   * angulación no se podría reducir nunca por mucho que se arrastrara.
   */
  girarFragmento: (giros: Punto3) => void
  /** Dónde está el fragmento ahora, en unidades del archivo y en grados. */
  estadoDelFragmento: () => { posicion: Punto3; giros: Punto3 }
  /**
   * El fragmento leído como en la ficha (D-303): en su foco, contra su sitio de reposo, con el giro de verdad y
   * partido en planos. Es lo que mide la consola; `estadoDelFragmento` sigue siendo lo que mueven sus mandos. `null`
   * sin fragmento o sin sitio de reposo.
   */
  lecturaDelFragmento: () => LecturaDelFragmento | null
  /**
   * Borra el trazo dibujado. La herida que ese trazo abrió **se queda**: el
   * residente pasa de un paso a otro y la piel cortada sigue cortada. Con
   * `deshacerCorte`, además, la cierra (el botón «Borrar trazo»).
   */
  borrarTrazo: (deshacerCorte?: boolean) => void
  /** Cierra todas las heridas: la piel y el músculo vuelven a como estaban. */
  cerrarHeridas: () => void
  /** Suelta una pinza de reducción (o todas): el trozo queda donde está (P-003 E5). */
  soltarPinzaDeReduccion: (id?: number) => void
  /** Cierra una incisión (la que dice el panel «Incisiones»); las demás se quedan abiertas (P-003 E4). */
  cerrarIncision: (id: number) => void
  /** Destaca una pieza del modelo con un tinte encima (el botón «Info», P-003 E9); `null` lo quita. */
  resaltarNodo: (nodo: string | null) => void
  /** Devuelve los músculos retraídos a su sitio (P-003 E10). */
  soltarRetracciones: () => void
  /** Borra la trayectoria de dos clics y su marca de entrada (P-004 E9). */
  borrarTrayectoriaDelTornillo: () => void
  /** Elige cuánto se corre la broca del centro de un orificio oval, con signo y en mm (P-004 E10). */
  fijarDesviacionDelAgujero: (indice: number, mm: number) => void
  /** Pone sobre la placa la marca del punto elegido para brocar en ese orificio oval, o la quita con `null` (pedido 14). */
  marcarElPuntoDeBrocado: (indice: number | null) => void
  /** Acerca la cámara al orificio (la vista de trabajo) o, con `null`, la devuelve a donde estaba. */
  acercarseAlAgujero: (indice: number | null) => void
  /** Retira la broca puesta (P-004 E8): dibuja el agujero y anota el calibre. */
  retirarLaBroca: () => void
  /** Enciende o apaga la broca puesta sin retirarla; sin argumento, alterna. */
  apagarLaBroca: (encendida?: boolean) => void
  /** Una muesca de la rueda con la broca puesta: mete (1) o saca (−1); con `fino`, la quinta parte. */
  moverLaBroca: (sentido: 1 | -1, fino?: boolean) => void
  /** Una muesca de la rueda con un tornillo entrando (pedido 13): mete (1) o saca (−1); con `fino`, la cuarta parte. */
  moverElTornillo: (sentido: 1 | -1, fino?: boolean) => void
  /** Asienta de una vez el tornillo que está entrando («Atornillar hasta el final»). */
  terminarElTornillo: () => void
  /**
   * Hace con el instrumento de la mano lo que toca en ese agujero de la placa, como un clic justo encima: medirlo o poner su
   * tornillo (D-430). Son los botones «Medir el agujero N» y «Tornillo en el agujero N» de la secuencia encadenada.
   */
  fijarEnElAgujero: (indice: number) => void
  /** Saca el tornillo que está entrando, sin tocar el agujero. */
  sacarElTornillo: () => void
  /**
   * Mueve el trozo elegido `valor` milímetros (trasladar) o grados (angular, rotar) por un eje del paciente, medido desde
   * donde está ahora (P-004 E7). Devuelve la lectura («Trasladar · axial · +3,0 mm») o `null` si no hay trozo elegido.
   */
  moverPorEje: (accion: AccionDeMovimiento, eje: EjeAnatomico, valor: number) => string | null
  /** El nombre del trozo elegido, o `null`. */
  piezaElegida: () => string | null
  /** Devuelve a su sitio un solo músculo retraído (la fila de «Estructuras separadas», P-004 E5). */
  soltarRetraccion: (id: number) => void
  /** Elige cuál de los músculos retraídos responde a la rueda. */
  elegirRetraccion: (id: number) => void
  /** Cambia el lado hacia el que se aparta un músculo retraído: hacia delante o hacia atrás (pedido 10). */
  invertirRetraccion: (id?: number) => void
  /** Corre la zona retraída a lo largo del músculo (Mayúsculas + rueda), en milímetros. */
  correrRetraccion: (deltaMm: number) => void
  /** Abre (o cierra) las heridas hasta `mm` de apertura, sin arrastrar. */
  abrirHeridas: (mm: number) => void
  /** Lo que hay abierto ahora mismo, o `null` si no se ha cortado nada. */
  estadoDeLasHeridas: () => EstadoDeLasHeridas | null
  /** Quita los agujeros hechos con la broca. */
  borrarAgujeros: () => void
  /** Quita la última puntada de la sutura (y, si la herida se había cerrado con ella, la reabre en lo que corresponda). */
  deshacerPuntada: () => void
  /** Quita toda la sutura y devuelve la herida a como estaba antes de coser. */
  quitarSutura: () => void
  /**
   * Quita las puntadas de un plano (P-013, pedido 16), y su herida vuelve a abrirse: por si se cerró la piel antes que la
   * fascia. Sin cierre por planos, todas.
   */
  quitarElCierreDe: (plano: PlanoBlando) => void
  /** Tira del hilo (o lo afloja): de 0, flojo, a 1, apretado del todo. Los labios de la herida se acercan. */
  tensarSutura: (tension: number) => void
  /** Cuánto se ha tirado del hilo ahora, de 0 a 1. */
  tensionDeLaSutura: () => number
  /** Devuelve cada trozo de hueso que se movió con «Mover» a donde estaba (el fragmento del caso no: ese lo coloca la consola). */
  restaurarPiezas: () => void
  /**
   * Dónde va cada trozo de hueso para que el hueso quede reducido, sacado de sus caras de corte (P-008 E5). No mueve
   * nada: lo calcula con cada trozo en su pose del archivo. Sin modelo, `null`.
   */
  reduccionPorLasCaras: (ancla?: string | null) => ResultadoDeLaReduccion | null
  /**
   * Lleva los trozos hacia su posición reducida: con `fraccion` 0 se anota de dónde sale cada uno, y con 1 llegan. Los
   * que no tienen posición reducida pero se movieron con «Mover» vuelven a su sitio, que es lo que la reducción
   * automática hacía antes con ellos. Con `reducciones` se usan esas y no las del caso, y se mueve también el fragmento:
   * es el editor, que acaba de calcularlas y todavía no las tiene en el caso. Devuelve cuántos trozos se mueven.
   */
  llevarPiezasALaReduccion: (fraccion: number, reducciones?: Record<string, TransformacionRigida>) => number
  /** Si algún trozo del caso tiene posición reducida. */
  hayPosicionesReducidas: () => boolean
  /**
   * Dónde está el fragmento en el archivo, medido como `estadoDelFragmento`, cuando su sitio de reposo es una posición
   * reducida; si no, `null`. Es el desplazamiento con que empieza un caso que no escribió ninguno.
   */
  desplazamientoDelArchivo: () => { posicion: Punto3; giros: Punto3 } | null
  /**
   * El ancho del hueso que se le enfrenta al fragmento, junto al foco y en la dirección dada (de través al eje largo), en
   * milímetros: el diámetro con que la consola escribe el desplazamiento en % (Q-010). `null` si no hay ese hueso.
   */
  anchoDelHuesoJuntoAlFoco: (direccion: Punto3) => number | null
  /** Cuánto se apartan de su pose del archivo los trozos dados: la reducción hecha a mano. Los que no se movieron no salen. */
  reduccionHechaAMano: (nodos: readonly string[]) => Record<string, TransformacionRigida>
  /** Deja todos los trozos, también el fragmento, como vinieron en el archivo. */
  dejarComoEnElArchivo: () => void
  /** La próxima puntada empieza una línea nueva: no se une con la anterior. */
  nuevaLineaDeSutura: () => void
  /**
   * Abre el separador activo hasta `mm` (la barra deslizante de una tableta). Con
   * `id` se elige otro antes de abrir. Sin ningún separador colocado no hace nada.
   */
  abrirSeparador: (mm: number, id?: number) => void
  /** Cambia la apertura del separador activo en `deltaMm` (una muesca de la rueda). */
  moverSeparador: (deltaMm: number) => void
  /** Elige cuál de los separadores colocados responde a la rueda y a la barra. */
  elegirSeparador: (id: number) => void
  /** Quita un separador colocado (o todos si no se dice cuál); la herida se cierra en lo que le tocaba. */
  quitarSeparador: (id?: number) => void
  /** Cambia cuánto levanta la pinza activa la piel, en milímetros. */
  levantarPellizco: (deltaMm: number) => void
  /** Elige qué pinza responde a la rueda. */
  elegirPellizco: (id: number) => void
  /** Separa (o junta) las dos pinzas de la pareja, tirando de los bordes de la piel: milímetros por cada una. */
  separarPinzas: (deltaMm: number) => void
  /** Abre (`sentido` +1) o cierra (−1) las mandíbulas de las pinzas, una muesca de la rueda. */
  abrirMandibulas: (sentido: number) => void
  /** Cambia el plano en que está apoyado un separador ya puesto: lo baja al músculo o lo sube a la piel. */
  cambiarPlanoDelSeparador: (id: number, plano: CapaDeLaHerida) => void
  /**
   * Abre las ramas de la tijera en disección roma, de 0 (cerradas) a 1 (abiertas del todo). Con la punta apoyada,
   * el plano se separa por tensión; la primera vez que las ramas pasan de un umbral, ese punto entra en la herida.
   */
  abrirDiseccion: (fraccion: number) => void
  /** Suelta una pinza (o todas si no se dice cuál): la piel vuelve a su sitio. */
  soltarPellizco: (id?: number) => void
  /** Cancela una línea recta empezada y todavía sin terminar. */
  cancelarTrazo: () => void
  /**
   * Dibuja la imagen del arco en C sobre un lienzo 2D, con la proyección y el
   * zoom pedidos. Devuelve `true` si dibujó y `false` si nada había cambiado
   * desde la última vez (la consola la llama a ritmo fijo y no hay que releer la
   * tarjeta gráfica sin motivo).
   */
  dibujarFluoroscopia: (
    destino: HTMLCanvasElement,
    proyeccion: ProyeccionDeFluoroscopia,
    zoom: number,
    desplazamiento?: DesplazamientoDeLaImagen,
    /** Píxeles por lado con que se dibuja: más grande el recuadro, más píxeles (`ladoDeLaImagen`). */
    lado?: number,
    /** Cómo se revela la toma: kilovoltios, contraste, brillo y filtro (P-003, E2). */
    ajustes?: Partial<AjustesDeLaImagen>,
  ) => boolean
  /**
   * El botón «Disparar» (P-003, E2): hace **una** toma ahora, aunque nada haya cambiado, y la revela. Es el modo por
   * omisión de la fluoroscopia: en pabellón se dispara, se mira y se apaga.
   */
  dispararFluoroscopia: (
    destino: HTMLCanvasElement,
    proyeccion: ProyeccionDeFluoroscopia,
    zoom: number,
    desplazamiento?: DesplazamientoDeLaImagen,
    lado?: number,
    ajustes?: Partial<AjustesDeLaImagen>,
  ) => boolean
  /**
   * Vuelve a revelar la última toma con otros ajustes, sin disparar: mover los kilovoltios, el contraste o el filtro
   * es leer de otra manera lo que ya se capturó. Devuelve `false` si no hay toma todavía.
   */
  revelarFluoroscopia: (destino: HTMLCanvasElement, ajustes?: Partial<AjustesDeLaImagen>) => boolean
  /**
   * El zoom y cuánto correr la extremidad bajo el arco para que lo puesto en un agujero —la broca, el tornillo que entra o el
   * medidor— caiga en el centro de la imagen con esta proyección (pedidos 3 y 13). `null` si no hay nada puesto.
   */
  encuadrarElInstrumento: (proyeccion: ProyeccionDeFluoroscopia) => { zoom: number; desplazamiento: DesplazamientoDeLaImagen } | null
  /**
   * La radiografía postoperatoria (P-004 E11): una toma de la escena como está ahora, rectangular y en positivo, dibujada en
   * `destino`. No es escopia: no suma exposición ni toca la imagen del arco en C.
   */
  radiografiaPostoperatoria: (
    destino: HTMLCanvasElement,
    proyeccion: ProyeccionDeFluoroscopia,
    zoom: number,
    ajustes?: Partial<AjustesDeLaImagen>,
    /** Cuánto se corre la extremidad bajo el tubo, como en la fluoroscopia (pedido 17). */
    desplazamiento?: DesplazamientoDeLaImagen,
  ) => boolean
  /**
   * Hace olvidar a la fluoroscopia lo que ya tenía dibujado, para que la próxima toma se haga aunque la escena sea la
   * misma: se llama cuando el lienzo de la imagen se vació o es otro (apagar y encender, cambiar de modo).
   */
  reiniciarFluoroscopia: () => void
  /**
   * Quita los tornillos puestos, y la placa si `conPlaca`. Con `dejandoLosAjenos` (y `conPlaca`) solo se va la placa y los
   * tornillos de sus agujeros: el de tracción, los de trayectoria libre y los de un clavo se quedan (D-478).
   */
  quitarImplantes: (conPlaca: boolean, dejandoLosAjenos?: boolean) => void
  /**
   * Retira un solo tornillo puesto (P-013, pedido 5 de Cristóbal: «necesito poder sacar un tornillo para poner otro»): el
   * de un agujero de la placa por su índice, el de la trayectoria o el de bloqueo del clavo por su número negativo, que es
   * la clave con que los guarda la escena. El orificio queda perforado y medido, como queda en el quirófano, y la
   * secuencia ofrece el tornillo otra vez. Devuelve si había ese tornillo.
   */
  quitarUnTornillo: (id: number) => boolean
  /**
   * Levanta un separador puesto para dejarlo en otro sitio del mismo plano (P-013, pedido 14: «mover en este mismo
   * plano»): queda en la mano con su apertura, y el clic siguiente junto al borde lo deja; Esc lo devuelve. Es lo que hacía
   * el clic sobre el separador antes de que abriera su menú. Devuelve si se levantó.
   */
  levantarSeparador: (id: number) => boolean
  /** Retira una sola aguja de Kirschner, por su número desde 1 (P-013, pedido 7). Devuelve si estaba. */
  quitarUnaAguja: (numero: number) => boolean
  /**
   * Lo que la tarjeta y la escena tienen reservado ahora (P-004 E2): geometrías y texturas que cuenta three.js,
   * programas compilados y objetos de la escena. Es para medir una fuga —el número tiene que volver al de partida
   * tras mover la placa cientos de veces—, no para pintarlo. `null` si el lienzo aún no está montado.
   */
  estadisticasDelDibujo: () => { geometrias: number; texturas: number; programas: number; objetos: number } | null
  /**
   * Provoca a propósito la pérdida del contexto de WebGL, y lo devuelve a los `volverEnMs` si se indica. Sirve
   * para probar la recuperación sin esperar a que el navegador la haga por su cuenta. `false` si el navegador no
   * ofrece la extensión `WEBGL_lose_context`.
   */
  perderElContexto: (volverEnMs?: number) => boolean
  /**
   * Mueve la placa puesta, sin fijar, y la vuelve a asentar sobre el hueso (P-003 E6): `largoMm` a lo largo del hueso,
   * `ladoMm` rodeándolo, `giroGrados` alrededor de la normal. Devuelve `false` si ahí no hay hueso.
   */
  ajustarLaPlaca: (ajuste: { largoMm: number; ladoMm: number; giroGrados: number }) => boolean
  /** Da la placa por buena (ya no se mueve y se perfora por sus agujeros) o la vuelve a dejar ajustable. */
  fijarLaPlaca: (fijar: boolean) => void
  /**
   * Pone la placa que se lleva en la mano sobre la **mesa de modelado** (P-005 E1): una copia suelta, en el lienzo y fuera del hueso, que se dobla
   * con el alicate y la grifa y se mueve arrastrándola. `false` si no hay una placa en la mano o aún no cargó su modelo.
   */
  ponerLaPlacaEnLaMesa: () => boolean
  /** Quita la placa de la mesa, con lo que se le hizo. */
  quitarLaPlacaDeLaMesa: () => void
  /** Quita la plantilla de aluminio del hueso, y su copia de junto a la placa de la mesa (P-017 E14). */
  quitarLaPlantilla: () => void
  /**
   * Dobla o tuerce la placa de la mesa en el sitio apuntado (un clic sobre ella): `flexionGrados` y `torsionGrados` son lo que se suma. Devuelve lo que
   * hay que decirle a quien dobla (el tope, el orificio que se deforma…), o `null` si no hay nada que decir.
   */
  doblarLaPlaca: (cambio: { flexionGrados?: number; torsionGrados?: number }) => string | null
  /** Deshace el último doblez de la placa de la mesa. */
  deshacerElDoblez: () => void
  /** Gira la placa de la mesa sobre sí misma, de cara a la cámara: `grados` alrededor de la vista, o `voltear` para darle la vuelta. */
  girarLaPlacaDeLaMesa: (giro: { grados?: number; voltear?: boolean }) => void
  /** Cómo está la placa de la mesa, o `null` si no hay. */
  estadoDeLaMesa: () => EstadoDeLaMesa | null
  /** Vuelve a cubrir todo el hueso con su periostio (P-005 E2): borra lo despegado. */
  volverACubrirElPeriostio: () => void
  /** Cuánto hueso hay expuesto, o `null` si no se despegó nada. */
  estadoDelPeriostio: () => EstadoDelPeriostio | null
  /** Quita todas las agujas de Kirschner que se dejaron puestas (P-005 E3). */
  quitarLosAlambres: () => void
  /** Quita todo el enclavado puesto —entrada, guía y canal fresado— y lo deja como al principio (P-005 E4). */
  quitarElEnclavado: () => void
  /** Retira la guía y el fresado, y deja la entrada marcada (P-005 E4). */
  retirarLaGuiaDelEnclavado: () => void
  /** Gira el clavo cefalomedular sobre su eje, con el mango, para darle la anteversión a la hoja (P-017 E11). */
  girarElClavo: (deltaGrados: number) => void
  /** Hace retroceder la aguja guía del cuello, o la saca entera con `null` (P-017 E11). */
  retrocederLaGuiaCefalica: (mm: number | null) => void
  /** Quita todo el injerto puesto: los trozos esponjosos y el bloque (P-005 E7). */
  quitarElInjerto: () => void
  /** Pone otro renderizador conservando toda la escena (se usa cuando el navegador no devuelve el contexto gráfico). `false` si no se pudo. */
  recrearElRenderizador: () => boolean
  /** Retira el clavo del canal, que queda fresado y con su guía lisa (P-005 E5). */
  retirarElClavo: () => void
  /** Lo que hay fijado ahora mismo, o `null` si no hay placa. */
  estadoDeLaFijacion: () => EstadoDeLaFijacion | null
  /** Encuadra lo que esté visible. */
  encuadrar: () => void
  /**
   * «Encuadrar la herida» (P-012 E5, tecla E): la incisión en el centro y de frente, en un movimiento corto. `false` si
   * todavía no hay ninguna, para que la consola lo diga en vez de no hacer nada.
   */
  encuadrarLaHerida: () => boolean
  /** Desde dónde se mira ahora mismo (P-009): lo que el editor guarda como encuadre del paso. `null` antes de cargar. */
  encuadreActual: () => EncuadreDelPaso | null
  /**
   * Dónde cae en pantalla el marco de esa ventana (P-014 E6). `null` si no hay paño a la vista —el caso no lo
   * lleva, está quitado en «Capas» o al paciente se le está dando la vuelta—: sin tela no hay ventana que enmarcar.
   */
  marcoDelPano: (zona: ZonaDelPano) => MarcoEnPantalla | null
  /**
   * El punto (x, y) del cuerpo que queda bajo el puntero, sobre el plano horizontal que pasa por esa altura de la
   * escena. `null` si la cámara mira de canto y el cruce no sirve para arrastrar (`cruceConElPlano`).
   */
  puntoDelCuerpo: (clienteX: number, clienteY: number, altura: number) => [number, number] | null
  /**
   * Abre el paño por esa zona sin que el caso la haya guardado: lo que se ve mientras se arrastra un asa. Con
   * `null` vuelve la del caso, que es lo que hay que hacer si el arrastre se abandona.
   */
  probarLaZonaDelPano: (zona: ZonaDelPano | null) => void
  /** Hasta dónde puede llegar la ventana: lo que cubre el relieve del decúbito de ahora. `null` sin campo. */
  limitesDelPano: () => FormaDelRelieve | null
  /**
   * Llama a `oyente` con el lienzo justo después de cada dibujo, hasta que se deje de escuchar (P-013, pedido 11): de
   * ahí copia sus cuadros la grabación del editor. Tiene que ser justo después porque el lienzo no guarda su imagen entre
   * un dibujo y otro (`preserveDrawingBuffer` apagado; encenderlo costaría en cada cuadro de cada residente), y leído en
   * otro momento puede salir en blanco. Al empezar a escuchar se pide un dibujo, para que el primero llegue enseguida
   * aunque nada se mueva. Devuelve cómo dejar de escuchar.
   *
   * Con `anchoDeseado`, mientras se escucha el lienzo se dibuja con más píxeles, hasta medir ese ancho
   * (`razonParaGrabar`); en pantalla mide lo mismo. Al dejar de escuchar vuelve la nitidez de siempre.
   */
  escucharLosCuadros: (oyente: (lienzo: HTMLCanvasElement) => void, anchoDeseado?: number) => () => void
  /**
   * Si `oyente` sigue recibiendo los cuadros de este lienzo. Es `false` cuando el lienzo se volvió a montar («Repetir
   * este paso», «Deshacer»), que empieza sin nadie escuchando. Quien graba no puede saberlo por el mando: este objeto se
   * rehace en cada pintado del lienzo aunque el lienzo sea el mismo.
   */
  sigueEscuchando: (oyente: (lienzo: HTMLCanvasElement) => void) => boolean
  /**
   * Lleva la cámara al encuadre de un paso (P-009, mejora de uso 1), en un movimiento corto para que se vea de dónde
   * viene. `posicion` es la del paciente que declara el paso, si declara una: «Encuadrar» vuelve a ella.
   */
  irAlEncuadre: (encuadre: EncuadreDelPaso, posicion?: PosicionDelPaciente | null, ms?: number) => void
  /** Lo que hay ahora en el paciente, como lo guarda la pestaña (P-009): para repetir el paso, deshacer o seguir otro día. */
  instantanea: () => InstantaneaDelLienzo
  /**
   * Deja en la pestaña lo que el lienzo que se monte a continuación tiene que devolver, y deja de guardar (P-009). Es
   * el primer medio de «Repetir este paso», «Deshacer» y «Seguir donde lo dejó»: se llama y después se vuelve a montar
   * el lienzo con otra clave, que al cargar lo devuelve como devuelve lo de una recarga.
   */
  prepararLaVuelta: (instantanea: InstantaneaDelLienzo) => void
  /** Los nombres de los objetos que trae el archivo. */
  nodosDelModelo: () => string[]
  /**
   * Cada objeto del archivo con lo que trae pegado en `userData`.
   *
   * Es por donde llegan al taller de piezas el rol y la etiqueta que el
   * exportador del atlas escribe en los `extras` de cada nodo. Va aparte de
   * `nodosDelModelo`, y no en su lugar, porque la consola y la lista de «sin
   * usar» solo necesitan nombres y no tienen por qué cambiar.
   */
  datosDeLosNodos: () => DatosDeNodo[]
}

/** El instrumento que el residente tiene en la mano, ya con lo que el administrador retocó. */
export interface InstrumentoEnEscena {
  url: string
  ajustes: AjustesDeInstrumento | null
  /** El valor de cada articulación, en su unidad (grados o milímetros). */
  articulaciones: Record<string, number>
  /**
   * Un instrumento de corte (el bisturí) no se posa como un separador: al trazar
   * se inclina hacia atrás, contra el avance, y la punta se hunde un poco. Es lo
   * que hace que la incisión se vea cortada y no pintada.
   */
  corta?: boolean
  /** Qué capa parte al trazar: la piel o los planos de abajo (D-167). Sin esto solo dibuja. */
  planoDeCorte?: PlanoDeCorte | null
  /** Cuántos orificios escribió el editor en el instrumento (una placa): reparte los agujeros si el modelo no los trae (P-004 E6). */
  orificios?: number | null
  /**
   * De qué tipo es el tornillo en la mano y, si es de rosca parcial, cuánto mide su rosca (P-004 E10). Desde D-438 manda la rosca y
   * no el tipo: el esponjosa de 6,5 de 16 o de 32 mm es de rosca parcial aunque su tipo sea «esponjosa». Sin `roscaMm`, completa.
   */
  tornillo?: { tipo: TipoDeTornillo; roscaMm?: number } | null
  /** Identificador y nombre del catálogo: un separador colocado se vuelve a dibujar y se nombra en pantalla. */
  id?: string
  nombre?: string
  /** Separa los bordes de una herida: cuánto abre como máximo y si se queda abierto solo. */
  separa?: { maximoMm: number; autoestatico: boolean; apoyoEnHueso?: boolean; anchoMm?: number; brazoMm?: number } | null
  /** Pellizca la piel hacia arriba: las pinzas de disección. */
  pellizca?: { conDientes: boolean } | null
  /** Es el electrobisturí: su modo y su potencia en vatios deciden si corta y cómo deja el borde. */
  electro?: { modo: ModoDelElectrobisturi; potenciaW: number } | null
  /**
   * Perfora el hueso: gira, avanza mientras se mantiene pulsado y deja un túnel. Con `talla`, el avellanador y el machuelo: entran
   * igual, pero solo por un agujero hecho, y lo tallan sin cambiar su calibre (D-435).
   */
  perfora?: { diametroMm: number; avanceMmPorSegundo: number; alambre?: boolean; talla?: TallaDelAgujero } | null
  /** Cose: cada clic suma una puntada y el hilo queda dibujado en la piel (D-169). */
  sutura?: HiloDeSutura | null
  /** Se coloca sobre el hueso: una placa se apoya, un tornillo se pone en un agujero (D-169). */
  coloca?: QueColoca | null
  /** Es el medidor de profundidad: apoyado en un agujero, lee cuánto hueso hay debajo. */
  mide?: boolean
  /** Está en disección roma: la punta apoyada y las ramas que se abren separan el plano sin cortarlo. */
  roma?: { maximoMm: number } | null
  /** Pinza de reducción: un clic en un trozo de hueso la deja agarrándolo (P-003 E5). */
  reduce?: { tipo: 'puntas' | 'garra' | 'bola' } | null
  /** Herramienta de modelado de placas (P-005 E1): el alicate dobla, la grifa tuerce, la plantilla copia el contorno del hueso. */
  modela?: 'flexion' | 'torsion' | 'plantilla' | null
  /** Despega el periostio (P-005 E2): arrastrar sobre el hueso deja una franja expuesta del ancho de la hoja elegida, en mm. */
  eleva?: { anchoMm: number } | null
  /** Paso del enclavado endomedular que hace la herramienta (P-005 E4); `cabezaMm` es la cabeza de fresa elegida. */
  enclava?: {
    funcion: 'entrada' | 'guia' | 'dedo' | 'fresa' | 'tubo' | 'clavo' | 'arco' | 'martillo' | 'impactador' | PasoDelPfna
    cabezaMm?: number
    /** Solo con la hoja del PFNA o su insertador (P-017 E11): el largo elegido en la consola. */
    largoHojaMm?: number
    /** Solo en el clavo: sus medidas, leídas de su nombre. */
    diametroMm?: number
    largoMm?: number
  } | null
  /** Aprieta los tornillos puestos (P-005 E6): el destornillador, o el limitador de torque que se monta en él. */
  atornilla?: { tipo: 'destornillador' } | { tipo: 'limitador'; torqueNm: number | null } | null
  /**
   * Con un tornillo en la mano, el destornillador de la mesa en que va cargado (P-017 E4, D-440): se ve en su punta, entra
   * girando con él y, al asentar la cabeza, deja el tornillo apretado sin un segundo clic. `limitadorNm` es el de la mesa con el
   * torque de un bloqueado de placa, si lo trae. `calza: false`: la mesa no tiene con qué meterlo, y el tornillo no entra; el
   * `aviso` dice cuál falta. Sin el dato —el taller de piezas, que no pone tornillos— entra como antes.
   */
  destornillador?: { calza: true; nombre: string; url: string | null; limitadorNm: number | null } | { calza: false; aviso: string } | null
  /** Es un injerto óseo (P-005 E7): `largoBloqueMm` es el del bloque estructural elegido. */
  injerta?: { tipo: TipoDeInjerto; largoBloqueMm?: number } | null
  /**
   * Es la guía de broca doble de la DCP (P-017 E6, D-442), con el extremo que eligió quien opera en la consola: un clic en un óvalo
   * de la placa fijada la deja puesta ahí, y la broca entra por donde ella la pone.
   */
  guiaDeBroca?: { extremo: ExtremoDeLaGuia; calibreMm: number | null } | null
  /**
   * Es la guía de broca roscada de la LCP (P-017 E7): un clic en un agujero con rosca de la placa fijada la enrosca ahí, y la broca
   * que pase por ella sigue el eje de la rosca. Sin ella, la broca entra por donde se mira.
   */
  guiaRoscada?: { calibreMm: number | null } | null
  /**
   * Es la camisa de protección con trocar (P-017 E8): un clic en el hueso, a través de la piel cerrada, la deja puesta ahí, y la
   * broca que entre por ella no toca las partes blandas.
   */
  camisa?: boolean
  /**
   * El motor en que va montada la broca (P-017 E8). Montada, avanza a su paso y el motor se dibuja en su cola; a mano, a un cuarto.
   * `url` es el modelo del motor: sin él se perfora igual, sin dibujo. Sin el dato, en el motor, como antes de E8.
   */
  motor?: { montado: boolean; url: string | null } | null
  /**
   * Es una pinza hemostática (P-017 E15): un clic sobre un punto que sangra lo pinza, y sobre un nudo con los cabos largos los
   * toma de reparo. El mosquito es para un vaso fino de la grasa; el Kelly, para la perforante y para el reparo.
   */
  hemostatica?: PinzaHemostatica | null
  /**
   * Con qué tijera se cortan los cabos de un nudo (P-017 E15): la de hilos y la de Mayo los cortan, y la Metzenbaum se mella. Un
   * clic sobre un nudo con ella es para eso, antes que lo demás que haga la tijera.
   */
  tijeraDelHilo?: TijeraDelHilo | null
  /**
   * El portaagujas de la mesa, en que va montada la aguja de la sutura de la mano (P-017 E15). `null` si la mesa no lo trae: entonces
   * no se cose, salvo con corchetes, que no llevan aguja. Con `url: null`, sin modelo, se cose igual y no se dibuja. Sin el dato —el
   * taller de piezas— se cose como antes de E15.
   */
  portaagujas?: { url: string | null } | null
  /** Es el portaagujas solo, sin hilo (P-017 E15): no cose, y el clic dice por qué. */
  montaLaAguja?: boolean
  /** Es el extractor de corchetes (P-017 E16): en «Coser», el clic saca el corchete que pica. */
  quitaCorchetes?: boolean
  /** Es el drenaje de Redon (P-017 E16): en «Coser», un clic en el lecho y otro en la piel lo dejan puesto. */
  drena?: boolean
  /**
   * Con la corchetera (P-017 E16): si la mesa trae una pinza de dientes con que el ayudante evierte los bordes antes de cada
   * disparo. Sin el dato —el taller de piezas— se da por evertida.
   */
  everteLaPiel?: boolean
}

/** Una pinza de reducción que tiene agarrado un trozo de hueso: es hija del trozo, así que lo acompaña (P-003 E5). */
export interface PinzaDeReduccion {
  id: number
  nombre: string
  pieza: THREE.Object3D
  instrumento: InstrumentoColocado
  /** Qué modelo es y cómo se pintó, para volver a ponerla al recargar la sesión (P-003). */
  url?: string
  ajustes?: AjustesDeInstrumento | null
  /**
   * Qué hace (P-017 E13, `pinzasDeReduccion.ts`): la de puntas —la Weber— se cierra entre dos trozos; la de bola solo empuja; la
   * de garra —la Verbrugge— sujeta la placa contra el hueso, o agarra un trozo como las de antes. Sin el dato, una de antes de E13.
   */
  tipo?: 'puntas' | 'garra' | 'bola'
  /** Dónde apoya en su trozo y la normal del hueso ahí, en el marco del trozo: la primera punta de la Weber; por donde empuja la bola. */
  apoyo?: THREE.Vector3
  normal?: THREE.Vector3
  /** La Weber cerrada (P-017 E13): el otro trozo y dónde está la otra punta, en su marco. */
  cerrada?: { otra: THREE.Object3D; apoyoEnLaOtra: THREE.Vector3 }
  /** Cuánto quedó abierta entre sus dos puntos de apoyo, en grados de su articulación (P-017 E13): para volver a abrirla al recargar. */
  apertura?: number
  /** La Verbrugge sobre la placa (P-017 E13): la sujeta contra el hueso y la placa no se corre al perforar. */
  sujetaLaPlaca?: boolean
  /**
   * Dónde estaba cada trozo que sostiene cuando lo agarró (P-017 E13): si se suelta la pinza sin nada más que lo sostenga, vuelve
   * ahí. La Weber anota los dos trozos, el de cada punta.
   */
  agarre?: Map<THREE.Object3D, { posicion: THREE.Vector3; giro: THREE.Quaternion }>
}

/** Qué pinzas de reducción hay puestas y en qué trozo, para el panel. */
export interface EstadoDeLaReduccion {
  pinzas: { id: number; nombre: string; pieza: string; tipo?: 'puntas' | 'garra' | 'bola'; cerrada?: boolean; sujetaLaPlaca?: boolean }[]
}

/** Cuántas pinzas de reducción a la vez: la de quien opera y la del ayudante. */
export const MAXIMO_DE_PINZAS_DE_REDUCCION = 2

/** Lo que acaba de pasar con la fijación, para escribirlo en el registro de la consola. */
export interface SucesoDeFijacion {
  /**
   * `retirado`: se sacó un tornillo puesto (P-013, pedido 5). No gasta insumo —el tornillo sale entero y el orificio ya
   * estaba hecho— y la secuencia vuelve a «atornillar» en ese orificio, que sigue perforado y medido.
   */
  tipo: 'placa' | 'tornillo' | 'medida' | 'aviso' | 'agujero' | 'retirado' | 'guia'
  texto: string
  /** Hay algo que corregir. */
  atencion: boolean
  /** El largo de tornillo que sugiere la medida, si fue una medida. */
  largoSugeridoMm?: number
  /** El agujero de la placa del que habla el suceso (índice desde 0), si habla de uno: la secuencia sigue por él (P-004 E9). */
  agujero?: number
  /** Habla de la trayectoria de dos clics y no de un agujero de placa (P-004 E9). */
  libre?: boolean
  /** Habla de un orificio del clavo, por su nombre (P-017 E10): la secuencia sigue por él. */
  orificio?: string
  /**
   * La broca que pasa por la guía que se acaba de poner (P-017 E7): la secuencia encadenada da esa y no la del tornillo que la placa
   * prefiere, que en una LCP es el cortical y su broca de 2,5, que no es la de la guía roscada.
   */
  brocaMm?: number
}

/** Lo que se sabe de la sutura que se está haciendo. */
export interface EstadoDeLaSutura extends MedidaDeLaSutura {
  /** Cuánto de la herida cerró la sutura, de 0 a 1. */
  cierre: number
  /** Separación de la última puntada con la anterior, en mm, o `null` si fue la primera de su línea. */
  ultimaSeparacionMm: number | null
  /** Si la última puntada no estuvo bien, por qué. */
  juicio: string | null
  /** La última puntada cruzó la herida. */
  ultimaCruza: boolean
  hilo: string
  /** Cuánto se ha tirado del hilo, de 0 a 1. */
  tension: number
  /** Lo que las puntadas que hay podrían cerrar, de 0 a 1: lo que se cierra con la tensión justa. */
  cierreMaximo: number
  /** Qué se dice de cómo está el hilo (flojo, justo, estrangula), o `null` si no hay nada que decir. */
  juicioDeLaTension: { texto: string; atencion: boolean; estrangula: boolean } | null
  /**
   * Cómo va cada plano por su cuenta (piel, fascia): sus puntadas, sus cruces, cuánto cierra su herida. Solo en un caso con
   * fascia, donde se cierra por planos (P-006, E11); `cierre`, `tension` y `juicioDeLaTension` son entonces del cierre entero
   * y del plano en que se está cosiendo.
   */
  planos?: ResumenDeUnPlano[]
  /** El plano de la última puntada: el que aprieta el deslizador. */
  planoActivo?: PlanoBlando
  /** Todo lo cosido lo puso el cierre de un clic (P-013, pedido 16): no se cuenta la separación puntada a puntada. */
  asistida?: boolean
  /** El punto de todo lo cosido, si es uno solo (D-434): con él se dice «puntos simples» y no «sutura continua». */
  punto?: TipoDePunto | null
  /** Todo lo cosido son corchetes: se cuentan corchetes, no puntadas. */
  corchetes?: boolean
  /** Cuántos nudos tienen todavía los cabos largos, sin cortar (P-017 E15). */
  cabosPorCortar?: number
}

/** Cómo apunta la broca respecto de la cortical, en grados: a lo largo del hueso y a lo ancho. */
export interface InclinacionDeBroca {
  longitudinal: number
  transversal: number
}

/** Lo que se sabe de las heridas abiertas en la escena. */
export interface EstadoDeLasHeridas {
  capas: PlanoDeCorte[]
  /** Lo que mide la incisión más larga: una en T o en cruz, la suma de sus pedazos (D-420). */
  largoMm: number
  /** Lo que mide cada pedazo de esa incisión, si tiene más de uno (D-420). */
  tramosMm?: number[]
  aperturaMm: number
  /** Cada incisión por separado, en el orden en que se hicieron (P-003 E4): el panel las lista con su «Cerrar». */
  incisiones: ResumenDeIncision[]
  /** Por qué no se cortó nada, si se intentó y no hubo dónde. */
  aviso?: string
}

/** Un agujero que acaba de hacerse con la broca. */
export interface PerforacionHecha {
  diametroMm: number
  profundidadMm: number
  /** Entre el eje de la broca y el eje largo del hueso: 90° es perpendicular. */
  anguloConElEje: number
  /** Atravesó la cortical opuesta (bicortical) o se quedó en la cercana. */
  bicortical: boolean
  /** Cuánto pasó de largo la cortical opuesta, en mm: más de unos pocos es riesgo para las partes blandas. */
  sePasoMm: number
  /**
   * Dónde entró la broca, en mm de la escena, y hacia dónde iba (D-330): con ellas la consola sabe si una perforación
   * repasa la trayectoria de antes —la broca de núcleo por el agujero de deslizamiento— o es otro agujero.
   */
  entradaMm: Punto
  direccion: Punto
  /** Se perforó a mano, sin el motor (P-017 E8). */
  aMano?: boolean
  /** Por la trayectoria de dos clics y no por el agujero de una placa: el registro no le juzga la perpendicular al eje (P-019 E3). */
  libre?: boolean
  /**
   * Si la broca cruzó la piel cerrada y qué la protegía (P-017 E8): la camisa, la guía roscada o nada. Sin el dato, en abierto.
   * El aviso de la que entró sin protección ya se dio al entrar.
   */
  partesBlandas?: { cruzaLaPiel: boolean; proteccion: Proteccion }
}

/**
 * Lo que la vista de rayos X dibuja de más para enseñar (D-166).
 *
 * Son ayudas de aprendizaje, no del caso: en una radioscopia real no se ve dónde
 * *debe* quedar el hueso ni el eje del fragmento. Se ofrecen aparte, apagables,
 * para que quien aprende pueda quitárselas cuando ya sabe leer la imagen.
 */
export interface AyudasDeEscopia {
  /** El fragmento en su sitio correcto, como silueta verde. */
  objetivo: boolean
  /** El eje del hueso fijo y el del fragmento: lo que separa a los dos es la angulación. */
  ejes: boolean
}

export interface PiezaDelCaso {
  nodo: string
  rol: RolDePieza
  etiqueta?: string | null
  /**
   * Lo que lleva el trozo de donde está en el archivo a donde va reducido (P-008 E5), o nada si el archivo ya lo trae
   * en su sitio. Es para los modelos que se exportaron con la fractura ya desplazada: sin esto, su «cero» era el hueso
   * roto y la reducción automática no tenía a dónde llevarlo.
   */
  posicionReducida?: TransformacionRigida | null
}

/**
 * Lo que tarda el paciente en darse la vuelta sobre la camilla (P-014 E4). Más corto no se entiende qué pasó —el
 * modelo aparece del revés—, y más largo estorba a quien solo quería mirar la otra cara.
 */
const DURACION_DE_LA_VUELTA_MS = 1100

/** Lo más que se espera a la tarjeta antes de dibujar lo recién llegado (ver `compilarAntesDeDibujar`). */
const TOPE_DE_LA_COMPILACION_MS = 3000

/** Lo que se espera para traer los paños del otro decúbito, desde que el paciente está acostado (ver `acostarAlPaciente`). */
const ESPERA_DEL_OTRO_DECUBITO_MS = 15_000

/**
 * La guía doble puesta en un óvalo (P-017 E6, D-442): en qué agujero, con qué extremo, para qué broca y su modelo en la escena. Hay
 * una sola, como en pabellón, donde la sostiene una mano: se va con la broca que pasó por ella, al ponerla en otro agujero y al
 * elegir el punto a mano en el panel de compresión.
 */
export interface GuiaEnElAgujero {
  indice: number
  /** El extremo de la guía doble que apoya, o `roscada`: la guía roscada de la LCP, enroscada en el agujero (P-017 E7). */
  extremo: ExtremoDeLaGuia | 'roscada'
  calibreMm: number | null
  modelo: THREE.Object3D | null
  /** La dirección del modelo, para volver a abrirlo al recargar la página (P-018 U6). */
  url?: string
}

function quitarLaGuia(t: { guiaEnElAgujero?: GuiaEnElAgujero; pedirDibujo?: () => void }) {
  if (!t.guiaEnElAgujero) return
  if (t.guiaEnElAgujero.modelo) soltarGrupo(t.guiaEnElAgujero.modelo)
  t.guiaEnElAgujero = undefined
  t.pedirDibujo?.()
}

/**
 * La camisa de protección puesta sobre el hueso, a través de la piel (P-017 E8): dónde apoya, por dónde va la broca que entre por
 * ella, cuánto tejido aparta y su modelo. Una sola, como la guía: se va con la broca que pasa por ella y al poner otra.
 */
export interface CamisaPuesta {
  /** La dirección del modelo, para volver a abrirlo al recargar la página (P-018 U6). */
  url?: string
  entrada: THREE.Vector3
  dirEntra: THREE.Vector3
  salida: THREE.Vector3
  anguloConElEje: number
  /** El agujero de la placa sobre el que se puso, si fue sobre uno: ahí manda el eje del agujero. */
  agujero?: number
  /** El orificio del clavo sobre el que se puso (P-017 E10): ahí manda la línea del orificio. */
  orificio?: string
  /** Cuánto mide lo que aparta, de la piel al hueso, en mm. */
  tejidoMm: number | null
  modelo: THREE.Object3D | null
}

/**
 * Abre el modelo del arco o del impactador montado en el clavo (P-017 E9), lo deja en la escena sin que el rayo lo toque y lo pone en
 * su sitio. Devuelve la limpieza del efecto: el modelo se cierra al retirarlo o al cambiar de caso.
 */
/**
 * Lo que guía la broca y el perno de bloqueo: el arco de inserción, o el brazo de puntería en el PFNA (P-017 E11). Es la
 * misma pieza para el código, pero en la caja y en el pabellón se llaman distinto, y quien opera busca la que se le nombra.
 */
const guiaDelClavo = (clavo: { nombre: string } | null | undefined): 'brazo' | 'arco' => (clavo && llevaHoja(clavo.nombre) ? 'brazo' : 'arco')

function cargarLoQueVaEnElClavo(
  taller: {
    current: {
      escena?: THREE.Scene
      entorno?: THREE.Texture
      arcoEnElClavo?: HerramientaCargada
      impactadorEnElArco?: HerramientaCargada
      reposarElArco?: () => void
      pedirDibujo?: () => void
    }
  },
  ultimas: { current: { milimetrosPorUnidad: number } },
  url: string | null,
  donde: 'arcoEnElClavo' | 'impactadorEnElArco',
): (() => void) | undefined {
  const escena = taller.current.escena
  if (!url || !escena) return undefined
  let vivo = true
  let cargado: HerramientaCargada | undefined
  cargarModeloDelInstrumento(
    url,
    (modelo) => {
      if (!vivo) return
      const h = prepararHerramienta(modelo)
      h.raiz.scale.setScalar(1000 / (ultimas.current.milimetrosPorUnidad || 1000))
      h.raiz.visible = false
      h.raiz.traverse((o) => {
        o.raycast = () => {}
      })
      aplicarEntorno(h, taller.current.entorno ?? null)
      escena.add(h.raiz)
      taller.current[donde] = h
      cargado = h
      taller.current.reposarElArco?.()
    },
    () => {},
  )
  return () => {
    vivo = false
    if (cargado) {
      liberarHerramienta(cargado)
      if (taller.current[donde] === cargado) taller.current[donde] = undefined
    }
    taller.current.pedirDibujo?.()
  }
}

/**
 * Los orificios del clavo puesto, para la sonda (P-017 E10): dónde cae el centro de cada uno en la escena, lo que se brocó y midió en
 * él y si ya tiene su perno.
 */
function orificiosParaLaSonda(
  e: EnclavadoEnLaEscena | undefined,
  milimetrosPorUnidad: number,
): { id: string; zona: string; centro: THREE.Vector3; estado: EstadoDelOrificio | null; bloqueado: boolean }[] | undefined {
  if (!e?.clavo || !e.entrada) return undefined
  const clavo = e.clavo
  return clavo.orificios.map((o) => ({
    id: o.id,
    zona: o.zona,
    // Por la curva del clavo (P-017 E12), no por la recta del canal.
    centro: enElTrayecto(e, posicionDelOrificioMm(clavo, o), milimetrosPorUnidad)!.punto,
    estado: e.orificios.get(o.id) ?? null,
    bloqueado: e.bloqueos.some((b) => b.orificio === o.id),
  }))
}

function quitarLaCamisa(t: { camisaPuesta?: CamisaPuesta; pedirDibujo?: () => void }) {
  if (!t.camisaPuesta) return
  if (t.camisaPuesta.modelo) soltarGrupo(t.camisaPuesta.modelo)
  t.camisaPuesta = undefined
  t.pedirDibujo?.()
}

/** Lo que se mete del vástago de la broca en el acople del motor, en mm: el motor se dibuja así de montado sobre su cola. */
const VASTAGO_EN_EL_ACOPLE_MM = 18
/**
 * La cadena del martillo al clavo (P-017 E9), en mm, de los modelos: el impactador entra con su rosca en la cabeza del arco, que llega a
 * 108 mm del extremo del clavo (`arco_insercion` en `doblado_y_clavo.py`); mide 190 y el martillo tiene la cara a 52 de su centro.
 */
const IMPACTADOR_EN_EL_ARCO_MM = 96
const LARGO_DEL_IMPACTADOR_MM = 190
const CARA_DEL_MARTILLO_MM = 52
/** Lo que el martillo se queda tocando la cabeza del impactador al golpear, antes de volver a quedar a 25 mm de ella. */
const MARTILLO_EN_LA_CABEZA_MS = 160

const EJES = ['x', 'y', 'z'] as const
const grados = (rad: number) => (rad * 180) / Math.PI
const radianes = (g: number) => (g * Math.PI) / 180

export function LienzoQuirurgico({
  url,
  piezas,
  modo,
  fluoroscopia,
  tejidoQueCede = false,
  giroLibre = false,
  alGirarLaVista,
  lugarDeLaMesa = 'derecha',
  puntoLibreDeLaMesa = null,
  conArsenalera = true,
  conPabellon = true,
  alPincharLaMesa,
  alMoverLaMesa,
  planoDelSeparador = 'auto',
  separadoresEnPareja = true,
  acompanarAlBisturi = false,
  alDisecar,
  instrumento = null,
  ayudas,
  inclinacionDeBroca = { longitudinal: 0, transversal: 0 },
  milimetrosPorUnidad = 1000,
  ejeLargo = 'y',
  alCargarInstrumento,
  alHerir,
  alPerforar,
  alLesionar,
  alIncidir,
  alCoser,
  alFijar,
  largoDeTornillo = 24,
  alRueda,
  capturaLaRueda = false,
  claveDeSesion,
  alCambiarLaEscena,
  alAbrirElMenu,
  alPincharUnObjeto,
  cierreDeUnClic = null,
  alCerrarElPlano,
  avisoAlRecuperar,
  pistas = false,
  encadenarLaFijacion = false,
  trazo: tipoDeTrazo = 'recto',
  moverTodo = false,
  alGesto,
  alSeparar,
  alPellizcar,
  alReducir,
  movimientoPorEje = null,
  asasLibres = false,
  alElegirPieza,
  alCambiarLaBroca,
  alCambiarElTornillo,
  diametroDeTornillo = null,
  marcandoLaTrayectoria = false,
  alCambiarLaTrayectoria,
  alTrazar,
  alMoverFragmento,
  alCargar,
  alSenalar,
  alInformar,
  alRetraer,
  musculoObjetivo,
  alFallar,
  alCambiarElContexto,
  alCambiarLaMesa,
  alCambiarLaPlantilla,
  alCambiarElPeriostio,
  alCambiarLosAlambres,
  alCambiarElEnclavado,
  alCambiarElLimitador,
  alCambiarElInjerto,
  medidasDelFoco,
  clavoPrevistoMm,
  clavoPrevistoCefalomedular = false,
  clavoPrevistoNombre = null,
  modeloDelArco = null,
  modeloDelImpactador = null,
  campo = null,
  panoALaVista = true,
  pielTranslucida = false,
  alCambiarElCampo,
  mando,
}: {
  url: string
  piezas: PiezaDelCaso[]
  modo: Modo
  /**
   * La fluoroscopia está encendida. El lienzo **no cambia por eso**: se sigue viendo la escena de siempre, con su
   * cámara; lo que se enciende son las ayudas de aprendizaje (ejes, dónde debe quedar) y la imagen del arco, que
   * la consola pide con `dibujarFluoroscopia`.
   */
  fluoroscopia: boolean
  /** La piel se hunde bajo el instrumento (D-489): en prueba, y solo en el caso que la consola dice. */
  tejidoQueCede?: boolean
  /**
   * El giro libre: arrastrar da la vuelta al paciente sin «arriba» fijo, así que se puede acostar a mano. Sin él
   * se orbita como siempre. Solo vale en los modos en que el arrastre gira la vista.
   */
  giroLibre?: boolean
  /** Se giró la vista con el giro libre: la consola deja de marcar ninguna de las tres posiciones. */
  alGirarLaVista?: () => void
  /** Dónde está la mesa de la arsenalera junto a la camilla (`mesaDeArsenalera.ts`). Sin camilla no hay mesa. */
  lugarDeLaMesa?: LugarDeLaMesa
  /** El punto del suelo, en el marco del colchón, donde se dejó la mesa en «Libre». */
  puntoLibreDeLaMesa?: { x: number; z: number } | null
  /** La arsenalera de pie junto a su mesa, por fuera, mirando a la camilla. Se puede quitar si estorba la vista. */
  conArsenalera?: boolean
  /**
   * El pabellón entero alrededor de la camilla: paredes, techo, piso y equipo (`recintoEnLaEscena.ts`). Se puede quitar:
   * pesa en la tarjeta gráfica y a quien mira el tobillo de cerca el fondo le sobra. Con la calidad más baja no se pone.
   */
  conPabellon?: boolean
  /** Se pinchó la mesa sin arrastrarla: es pedirle un instrumento a la arsenalera, como la tecla I. */
  alPincharLaMesa?: () => void
  /** Se terminó de arrastrar la mesa en «Libre»: el punto del suelo donde quedó, para guardarlo. */
  alMoverLaMesa?: (punto: { x: number; z: number }) => void
  /**
   * En qué plano se apoyan los separadores que se pongan a partir de ahora. `auto` (por omisión desde P-004 E5) lo decide el
   * clic —lo que se ve bajo el cursor y la herida más cercana—; `piel` y `musculo` lo fuerzan, como antes.
   */
  planoDelSeparador?: 'auto' | CapaDeLaHerida
  /** Un clic pone los dos separadores de mano, uno por borde (P-003 E3). Los autoestáticos y el Hohmann van de uno en uno. */
  separadoresEnPareja?: boolean
  /** Al terminar un corte, la pareja de pinzas y la de separadores más cercanas a la punta se corren tras ella (P-003 E3). */
  acompanarAlBisturi?: boolean
  /** Pasó algo en la disección roma: se apoyó la punta, se separó el plano o se cerraron las ramas. */
  alDisecar?: (estado: EstadoDeLaDiseccion | null) => void
  /**
   * El instrumento que el residente eligió. Aparece en la escena, sigue al
   * cursor sobre el modelo y se articula con los valores que le lleguen.
   */
  instrumento?: InstrumentoEnEscena | null
  /** Las ayudas que se dibujan con los rayos X encendidos. */
  ayudas?: AyudasDeEscopia
  /** Hacia dónde apunta la broca respecto de la cortical, mientras el modo es «perforar». */
  inclinacionDeBroca?: InclinacionDeBroca
  /**
   * Cuántos milímetros mide una unidad del archivo. El instrumento viene en
   * metros: sin esta cuenta, en un modelo exportado en milímetros saldría mil
   * veces más pequeño que el hueso.
   */
  milimetrosPorUnidad?: number
  /** Hacia dónde va el eje largo del hueso, para las proyecciones y la guía de eje. */
  ejeLargo?: EjeLargo
  /** El instrumento terminó de cargar: qué articulaciones declara, o por qué no abrió. */
  alCargarInstrumento?: (articulaciones: ArticulacionDeclarada[] | null, error?: string) => void
  /**
   * Cambió lo que hay cortado o abierto: al cortar, al soltar el separador y al
   * cerrar. No se llama en cada muestra del arrastre —repintar la consola entera
   * treinta veces por segundo es justo lo que `alTrazar` evita—; mientras se
   * arrastra, la apertura se lee en la etiqueta del propio lienzo.
   */
  alHerir?: (estado: EstadoDeLasHeridas | null) => void
  /** Se terminó un agujero (se soltó el botón con la broca). */
  alPerforar?: (hecha: PerforacionHecha) => void
  /**
   * Se cortó o se perforó un vaso o un nervio (P-012 E6). Una vez por estructura y por herida: la incisión que se
   * alarga vuelve a cortar lo que ya estaba cortado, y eso no es otra lesión.
   */
  alLesionar?: (lesion: LesionDeEstructura) => void
  /**
   * Un trazo de verdad abrió una incisión nueva (D-330): no la que alarga otra, ni la que rehace la sesión, un reintento
   * o una disección. Es lo que la consola cuenta para saber si en el paso hay una segunda aparte.
   */
  alIncidir?: (incision: { id: number; capa: PlanoDeCorte }) => void
  /** Cambió la sutura: se puso una puntada, se deshizo una o se quitó todo. `null` si ya no hay sutura. */
  alCoser?: (estado: EstadoDeLaSutura | null) => void
  /** Cambió la fijación (placa, tornillos) o se midió un agujero. */
  alFijar?: (estado: EstadoDeLaFijacion | null, suceso?: SucesoDeFijacion) => void
  /** Cuántos milímetros de largo tiene el tornillo que se pone. */
  largoDeTornillo?: number
  /**
   * La rueda del ratón sobre el lienzo, cuando el instrumento que se tiene en la mano la usa (D-171):
   * abre y cierra las tijeras y los separadores, tira del hilo, alarga el tornillo. Devuelve `true` si hizo algo.
   * `deltaY` es el de la rueda: negativo, hacia delante. Con `mayusculas` el instrumento puede quedarse la rueda
   * para otra cosa (las pinzas, abrir y cerrar las mandíbulas); si no la usa, devuelve `false` y la rueda acerca el modelo.
   */
  alRueda?: (deltaY: number, mayusculas: boolean) => boolean
  /**
   * El instrumento en la mano se maneja con la rueda. Mientras sea cierto la rueda ya no acerca el modelo
   * (con Ctrl, o con Mayúsculas, sí): acercar y abrir las tijeras con el mismo gesto es no poder hacer ninguna.
   */
  capturaLaRueda?: boolean
  /**
   * Con una clave, lo cortado y cosido sobrevive a recargar la página (D-171): se guarda en `sessionStorage`
   * —de esa pestaña, no de la cuenta— y se vuelve a hacer al abrir el modelo. Sin clave no se guarda nada.
   * Lo que la consola recuerda del recorrido (los pasos, el puntaje) ya sobrevivía; la herida no, y un
   * residente que recargaba en el paso de cerrar se encontraba con una piel sin cortar.
   */
  claveDeSesion?: string
  /**
   * Cambió lo que hay en el paciente (P-009, mejora de uso 10): lo cortado, lo puesto o lo colocado. Se avisa con el
   * puntero suelto —a media maniobra cada medio segundo sería un estado a medias— y no antes de devolver lo de la
   * sesión. La consola lo apila para «Deshacer».
   */
  alCambiarLaEscena?: (instantanea: InstantaneaDelLienzo) => void
  /**
   * Un clic derecho limpio sobre el lienzo —sin arrastre y sin una broca dentro— (P-009, mejora de uso 9): la consola
   * abre ahí el menú radial de los instrumentos. Las coordenadas son de la ventana.
   */
  alAbrirElMenu?: (x: number, y: number) => void
  /**
   * Un clic sobre algo puesto en el paciente —un separador, una pinza, la placa, un tornillo, una aguja, el clavo— (P-013,
   * pedido 7): la consola abre ahí su menú. Con el izquierdo en los modos en que el clic no es del implante (fijar y
   * perforar sí lo son), y con un clic derecho limpio siempre. Las coordenadas son de la ventana.
   */
  alPincharUnObjeto?: (objeto: ObjetoPuesto, x: number, y: number) => void
  /**
   * El cierre de un clic armado (P-013, pedido 16): con el modo de coser, el próximo clic sobre ese plano lo cierra entero con
   * ese hilo, sin hilo en la mano. `null` o ausente, se cose como siempre, puntada a puntada con el hilo de la mano.
   */
  cierreDeUnClic?: { plano: PlanoQueSeCierra; hilo: HiloDeSutura } | null
  /** Un plano quedó cerrado de un clic: la consola lo dice, desarma el cierre y apunta el insumo. */
  alCerrarElPlano?: (cierre: PlanoCerradoDeUnClic) => void
  /**
   * Lo que dice el lienzo al devolver lo que había puesto en el paciente. Por omisión, que se recuperó: es lo que pasa
   * al recargar la página. Pero el lienzo también se vuelve a montar para «Deshacer» y para «Repetir este paso»
   * (P-009), y ahí «Se recuperó lo que había puesto» se leía como si algo se hubiera perdido: la consola dice lo que
   * de verdad pasó.
   */
  avisoAlRecuperar?: string | null
  /**
   * En práctica (P-009): la línea de la broca dice cuánto hueso atravesaría. En evaluación la línea se ve igual, sin el
   * número: es lo que lee el medidor, y medir es parte del paso.
   */
  pistas?: boolean
  /**
   * La secuencia encadenada (D-430): en práctica y con «Poner el siguiente en la mano», la broca que llegó a la cortical opuesta
   * se retira sola al soltar el ratón —y el medidor pasa a la mano—, el clic del medidor o del tornillo que no cae en ningún
   * agujero va al que está en curso, y un segundo clic con el tornillo entrando lo asienta. «Brocar, medir, poner tornillo, pasar
   * a otro hoyo» eran siete gestos y cuatro no enseñaban nada: retirar a mano una broca que ya había terminado y apuntar dos
   * veces a un agujero de 3 mm que ya estaba elegido. En evaluación no: ahí retirar y apuntar son parte de lo que se mira.
   */
  encadenarLaFijacion?: boolean
  /**
   * Cómo se traza la incisión: en línea recta entre dos clics (inicio y final) o a mano alzada.
   * A mano alzada sale temblorosa; una incisión de abordaje es una recta.
   */
  trazo?: TipoDeTrazo
  /**
   * «Mover» mueve todo junto —piel, músculo y hueso a la vez— y no un trozo suelto. Con esto
   * apagado agarra el trozo de hueso que se toque (lo que hace falta para reducir una fractura).
   */
  moverTodo?: boolean
  /** Algo que decirle al residente desde el lienzo: lo que el electrobisturí hizo, si la piel quedó tensa… */
  alGesto?: (texto: string, tono: 'bien' | 'atencion' | 'grave') => void
  /** Cambió lo que hay de separadores colocados en la herida. */
  alSeparar?: (estado: EstadoDeLosSeparadores) => void
  /** Cambió lo que hay de pinzas sosteniendo la piel. */
  alPellizcar?: (estado: EstadoDeLosPellizcos) => void
  /** Cambió lo que hay de pinzas de reducción agarrando un trozo de hueso (P-003 E5). */
  alReducir?: (estado: EstadoDeLaReduccion) => void
  /**
   * El movimiento por ejes que eligió el menú (P-004 E7): con uno, el trozo elegido se mueve con las flechas del teclado y
   * arrastrando a lo largo de ese eje, y se dibuja **una sola línea** en vez de las siete asas. `null`: sin eje elegido.
   */
  movimientoPorEje?: { accion: AccionDeMovimiento; eje: EjeAnatomico } | null
  /** Las asas de siempre (tres flechas y cuatro aros) se ven aunque haya un menú de ejes: el interruptor «Asas libres». */
  asasLibres?: boolean
  /** Cambió el trozo elegido (el que se agarró con el ratón o con la pinza): su nombre, o `null` si se soltó. */
  alElegirPieza?: (nombre: string | null) => void
  /**
   * La broca puesta en el hoyo (P-004 E8): su lectura cada vez que cambia —no cada cuadro: se avisa a lo sumo cada 100 ms— o
   * `null` cuando ya no hay ninguna. Con una puesta, la consola ofrece «Apagar la broca» y «Retirar».
   */
  alCambiarLaBroca?: (estado: EstadoDeLaBroca | null) => void
  /**
   * El tornillo de placa que está entrando (pedido 13): cuánto lleva cada vez que se mueve, o `null` cuando asienta o se saca.
   * Con uno entrando, la consola ofrece «Atornillar hasta el final» y «Sacar el tornillo», y la rueda lo mete en vez de alargar.
   */
  alCambiarElTornillo?: (estado: EstadoDelTornilloQueEntra | null) => void
  /** El diámetro de tornillo que eligió el residente en la lista (P-004 E9); `null`: el del modelo. */
  diametroDeTornillo?: number | null
  /** La consola pidió marcar la trayectoria: los clics en «Fijar» y «Perforar» son la entrada y la salida, no una acción (P-004 E9). */
  marcandoLaTrayectoria?: boolean
  /** La trayectoria de dos clics cambió: esperando la salida, lista, o borrada (`null`). */
  alCambiarLaTrayectoria?: (estado: EstadoDeLaTrayectoria | null) => void
  /**
   * Se llama con el trazo completo cada vez que cambia, y con el plano que corta el instrumento que lo hizo (`null` si no
   * corta). Sin plano cuando el trazo se borra sin trazar otro —al pasar de paso, al reiniciar, con «Borrar trazo»—: la
   * consola lo distingue para que un trazo hondo no cambie lo que mide el paso de la incisión de piel (D-414).
   * `largoMm`, cuando viene, es lo que mide la incisión entera y no el trazo: una en T o en cruz suma sus pedazos, y la
   * guía es solo el principal (D-420).
   */
  alTrazar?: (puntos: Punto3[], plano?: PlanoDeCorte | null, largoMm?: number) => void
  /**
   * Se llama al soltar el fragmento, con su desplazamiento **respecto del
   * reposo**, en unidades del archivo y en grados.
   *
   * Son las mismas unidades que devuelve `estadoDelFragmento` y que acepta
   * `colocarFragmento`; decirlo en la firma importa porque antes aquí salía la
   * posición absoluta del nodo, que solo coincide con el desplazamiento cuando
   * la pieza sale de Blender centrada en el origen. Con una pierna entera, un
   * arrastre de 2 mm se anunciaría como 1.200 mm sin que nada lo delatara.
   */
  alMoverFragmento?: (posicion: Punto3, giros: Punto3) => void
  /** Se llama una vez, cuando el archivo termina de cargar. */
  alCargar?: () => void
  /** Se llama si el archivo no se puede abrir, con algo que se pueda leer. */
  alFallar?: (mensaje: string) => void
  /**
   * Se llama cuando el navegador le quita a la página el contexto de WebGL o se lo devuelve (P-004 E2). Sin esto el
   * lienzo quedaba en blanco para siempre y sin decir nada: la consola enseña el aviso y, si el contexto no vuelve
   * solo, el botón que monta el lienzo de nuevo.
   */
  alCambiarElContexto?: (estado: EstadoDelContexto) => void
  /** Cambió la mesa de modelado (P-005 E1): se puso o se quitó una placa, se apuntó un sitio o se dobló. `null` si ya no hay placa en la mesa. */
  alCambiarLaMesa?: (estado: EstadoDeLaMesa | null) => void
  /** Se moldeó o se quitó la plantilla de aluminio (P-017 E14): lo que copió del hueso. `null` si ya no hay plantilla en el hueso. */
  alCambiarLaPlantilla?: (estado: EstadoDeLaPlantilla | null) => void
  /** Se despegó periostio (P-005 E2): cuánto hueso quedó expuesto. `null` si se volvió a cubrir todo. */
  alCambiarElPeriostio?: (estado: EstadoDelPeriostio | null) => void
  /** Cambiaron las agujas de Kirschner puestas (P-005 E3): se clavó una o se quitaron. `null` si no queda ninguna. */
  alCambiarLosAlambres?: (estado: EstadoDeLosAlambres | null) => void
  /** Cambió el enclavado (P-005 E4): se marcó la entrada, avanzó la guía, se fresó. `null` si se quitó todo. */
  alCambiarElEnclavado?: (estado: EstadoDelEnclavado | null) => void
  /** Se montó o se quitó el limitador de torque del destornillador (P-005 E6): los N·m que admite ahora, o `null`. */
  alCambiarElLimitador?: (torqueNm: number | null) => void
  /** Cambió lo que hay de injerto puesto (P-005 E7): esponjoso y bloque, sin juzgar. `null` si se quitó todo. */
  alCambiarElInjerto?: (puesto: InjertoPuesto | null) => void
  /** Cómo está la reducción del foco ahora mismo: de ella depende que la guía pase (P-005 E4). */
  medidasDelFoco?: ReduccionDelFoco | null
  /** El calibre del clavo que se va a poner, si el caso lo trae en su bandeja: con él se juzga el fresado (P-005 E4). */
  clavoPrevistoMm?: number | null
  /**
   * El clavo previsto es un cefalomedular (P-017 E11): antes de tenerlo en la mano, el enclavado ya sabe que se abre el fémur con la
   * broca de 17 y no se fresa el canal, y la lista lo dice así.
   */
  clavoPrevistoCefalomedular?: boolean
  /**
   * El nombre del clavo previsto (P-017 E12): por su forma —la curva de Herzog del tibial, el arco del femoral, el desvío del
   * cefalomedular— van ya la guía y el canal fresado, antes de que el clavo entre.
   */
  clavoPrevistoNombre?: string | null
  /**
   * Los modelos del arco de inserción y del impactador, cuando están montados (P-017 E9): se dibujan en el extremo del clavo. Sin
   * ellos —un caso sin ese instrumental en la mesa— la cadena funciona igual y no se ve.
   */
  modeloDelArco?: string | null
  modeloDelImpactador?: string | null
  /**
   * El campo quirúrgico del caso (P-014): dónde está lo recortado en el cuerpo y cómo va su paño. Con él, al
   * paciente se le acuesta sobre el colchón y se le tapa dejando una ventana. Sin él —un modelo que no salió del
   * atlas, o un caso que apagó el paño— el simulador es el de siempre: la pieza sola.
   */
  campo?: CampoDelCaso | null
  /** El residente tiene puesto el paño. Se quita y se pone en «Capas»; el colchón y la sábana se quedan. */
  panoALaVista?: boolean
  /**
   * La piel y las fascias, translúcidas (D-469): se ve el tendón sobre el que se traza, como si se palpara. Solo cambia
   * cómo se pintan; el bisturí corta igual.
   */
  pielTranslucida?: boolean
  /** Cambió el campo: se montó, se retiró, se le dio la vuelta al paciente o se movió la ventana. */
  alCambiarElCampo?: (estado: EstadoDelCampo) => void
  /**
   * Se llama con el nombre del objeto pinchado, en modo «senalar».
   *
   * Es lo que permite que el autor de un caso elija las piezas pinchándolas en
   * el modelo en vez de copiar los nombres desde el esquema de Blender. Una
   * letra de diferencia no da error: deja una pieza que no se enciende.
   */
  alSenalar?: (nodo: string) => void
  /**
   * Se llama con lo que hay bajo el clic, en modo «info» (P-003 E9): el nodo y el `atlasId` que el exportador le dejó
   * en los `extras`. `null` si el clic cayó en el vacío. Un objeto de un modelo viejo —fundido por sistema— llega sin
   * `atlasId`: la consola lo dice, no lo adivina.
   */
  alInformar?: (golpe: { nodo: string; atlasId: string | null; etiqueta: string | null } | null) => void
  /**
   * El músculo sobre el que se trabaja (P-003 E10): con `cortar`, el bisturí profundo corta solo ese; con `separar`,
   * un clic con un separador en la mano lo **retrae** sin cortarlo. `null` es lo de siempre: la capa entera.
   */
  musculoObjetivo?: { nodo: string; accion: 'cortar' | 'separar' } | null
  /** Se llama cuando cambian las retracciones de músculo, con lo que hay puesto. */
  alRetraer?: (estado: EstadoDeLasRetracciones) => void
  mando?: Ref<MandoDelLienzo>
}) {
  const lienzo = useRef<HTMLDivElement>(null)

  /** Lo que el aspecto realista le puso a cada malla del modelo (D-225): sus materiales y el vello. */
  const aspecto = useRef(crearAspectoDelModelo())
  const taller = useRef<{
    render?: THREE.WebGLRenderer
    escena?: THREE.Scene
    camara?: THREE.PerspectiveCamera
    controles?: OrbitControls
    raiz?: THREE.Object3D
    fragmento?: THREE.Object3D
    /**
     * Dónde estaba el fragmento al cargar el archivo.
     *
     * El desplazamiento de un caso es **relativo** a eso, no absoluto. Antes se
     * escribía la posición tal cual, lo que solo funcionaba porque las piezas
     * de prueba salían de Blender centradas en el origen. Con un modelo de
     * verdad —una pierna entera, donde la tibia está donde le toca y no en el
     * cero— la primera pieza que se colocara aparecería teletransportada al
     * abrir el caso, sin ningún error que lo explicara.
     */
    origenDelFragmento?: { posicion: THREE.Vector3; rotacion: THREE.Euler }
    trazo?: THREE.Line
    puntosDelTrazo: Punto3[]
    materialesOriginales: Map<THREE.Mesh, THREE.Material | THREE.Material[]>
    /**
     * Con qué rol se pintó cada nodo la última vez.
     *
     * `aplicarPiezas` necesita saber qué ha cambiado, no solo qué hay: en el
     * taller la lista de piezas se recalcula en cada repintado y llega como
     * array nuevo, así que reasignar la visibilidad entera cada vez borraría el
     * «Solo esto» del autor en cuanto pulsara cualquier otra cosa.
     */
    rolesAplicados: Map<string, PiezaDelCaso['rol']>
    herramienta?: HerramientaCargada
    /** El destornillador en que va cargado el tornillo de la mano (P-017 E4, D-440): otro modelo, aparte del de la mano. */
    destornilladorDelTornillo?: HerramientaCargada
    /** El motor montado en la cola de la broca (P-017 E8): otro modelo, aparte del de la mano. */
    motorDeLaBroca?: HerramientaCargada
    /** Lo vuelve a poner en la cola de la broca al terminar de abrir su modelo. */
    reposarElMotor?: () => void
    /** El arco de inserción y el impactador montados en el clavo (P-017 E9): otros modelos, aparte del de la mano. */
    arcoEnElClavo?: HerramientaCargada
    impactadorEnElArco?: HerramientaCargada
    /** Los vuelve a poner en el extremo del clavo: al montarlos, al golpear, al abrir sus modelos. */
    reposarElArco?: () => void
    /**
     * Vuelve a medir y a juzgar el enclavado y se lo dice a la consola (P-017 E11): los mandos del PFNA —girar el clavo, mover la
     * aguja— lo necesitan, y vive dentro del efecto de los eventos.
     */
    avisarElEnclavado?: () => void
    /** Cuándo golpeó el martillo por última vez: un instante después sigue tocando la cabeza del impactador. */
    golpeDelMartillo?: number
    /** Lo vuelve a poner donde va —en la cabeza del tornillo que entra o del de la mano— al terminar de abrir su modelo. */
    reposarElDestornillador?: () => void
    /** La placa suelta que se dobla fuera del hueso (P-005 E1). */
    mesa?: MesaDeModelado
    /** La plantilla de aluminio moldeada en el hueso (P-017 E14). */
    plantilla?: PlantillaEnElHueso
    /** El periostio despegado (P-005 E2). */
    periostio?: PeriostioEnLaEscena
    /** Las agujas de Kirschner que se dejaron puestas (P-005 E3). */
    alambres?: AlambrePuesto[]
    /** El enclavado endomedular: entrada, guía y canal fresado (P-005 E4). */
    enclavado?: EnclavadoEnLaEscena
    /** Los N·m del limitador de torque montado en el destornillador, o `null` (P-005 E6). */
    limitadorNm?: number | null
    /** Los injertos óseos puestos (P-005 E7). */
    injerto?: InjertoEnLaEscena
    /** Cambia el renderizador conservando la escena (lo asigna el montaje). */
    recrearElRenderizador?: () => boolean
    /** El entorno de estudio que reflejan los instrumentos (el acero sin él se ve negro). */
    entorno?: THREE.Texture
    fantasma?: THREE.Object3D
    guias?: THREE.LineSegments
    /** Pone el instrumento sobre lo que hay en el centro de la vista, sin esperar al cursor. */
    herramientaAlCentro?: () => void
    pedirDibujo?: () => void
    /** Quien copia cada cuadro recién dibujado, con el ancho que pide: la grabación del editor (`escucharLosCuadros`). */
    oyentesDelCuadro?: Map<(lienzo: HTMLCanvasElement) => void, number>
    /** Dibuja con los píxeles que pide la grabación, o con los de siempre si es `null` (lo asigna el montaje). */
    nitidezParaGrabar?: (anchoDeseado: number | null) => void
    /** La normal de la superficie en cada punto del trazo: sin ella no hay hacia dónde cortar. */
    normalesDelTrazo: Punto3[]
    /** Las heridas abiertas, una por capa de partes blandas (D-167). */
    heridas: Map<PlanoDeCorte, HeridaEnCapa[]>
    /** La capa que cortó el último trazo, para que «Borrar trazo» sepa qué herida deshacer. */
    ultimaHerida?: PlanoDeCorte
    /** El caso trae fascia: la sutura cierra por planos y no todas las heridas a la vez (P-006, E11). */
    cierrePorPlanos?: boolean
    agujeros: THREE.Mesh[]
    /** Cuánto lleva girando la broca, en radianes. */
    giroDeLaBroca?: number
    /** Escribe en la etiqueta que flota sobre el lienzo (ángulo, apertura, profundidad). */
    decir?: (texto: string) => void
    /** La sutura que se está haciendo: los puntos y el hilo dibujado (D-169). */
    sutura?: SuturaEnEscena
    /** Los puntos que sangran de la incisión de la piel y las pinzas puestas en ellos (P-017 E15). */
    sangrado?: SangradoEnEscena
    /** Las pinzas que sostienen de reparo los cabos de un nudo, por la clave del nudo (P-017 E15). */
    reparos?: Map<number, InstrumentoColocado>
    /** Ya se avisó que se cose sobre puntos que sangran: se dice una vez por incisión, no en cada puntada. */
    avisoDelSangradoAlCerrar?: boolean
    /** El portaagujas montado en la aguja de la sutura de la mano (P-017 E15): otro modelo, colgado del de la sutura. */
    portaagujasDeLaAguja?: HerramientaCargada
    /** El drenaje de Redon puesto en el lecho (P-017 E16). */
    drenaje?: DrenajeEnEscena
    /** La punta del drenaje ya marcada en el lecho, a la espera del clic de la salida (P-017 E16). */
    puntaDelDrenaje?: { punto: THREE.Vector3; h: HeridaEnCapa }
    /** Los corchetes disparados, para contar los que le quedan a la corchetera (P-017 E16). */
    corchetesDisparados?: number
    /** Dónde está abultada la piel (P-013, pedidos 1 y 8): el hilo se apoya ahí en la piel de ahora. */
    cajaDeLaPielAbultada?: THREE.Box3 | null
    /** Cuánto estaban abiertas las heridas antes de que la sutura las cerrara, para poder devolverlas. */
    aperturaAntesDeCoser?: Map<HeridaEnCapa, { mas: number; menos: number; perfil?: HeridaEnCapa['perfil'] }>
    /** La placa y los tornillos puestos sobre el hueso (D-169). */
    implantes?: ImplantesEnEscena
    /** Dónde estaba cada trozo de hueso que el residente movió, para devolverlo a su sitio (D-171). */
    origenesDePiezas?: Map<THREE.Object3D, { posicion: THREE.Vector3; rotacion: THREE.Euler }>
    /** Dónde queda cada trozo reducido, como pose de su nodo (P-008 E5). El del fragmento es además su origen. */
    posesReducidas?: Map<THREE.Object3D, THREE.Matrix4>
    /** Los trozos que están yendo a su sitio en la reducción automática. */
    trayectosDeLaReduccion?: TrayectoDeUnTrozo[]
    /** Con qué posiciones reducidas y qué fragmento se calculó lo de arriba: si no cambian, no se rehace. */
    claveDeLaReduccion?: string
    /** Los cortes que hay hechos, en orden, para volver a hacerlos al recargar (D-171). */
    cortes?: CorteGuardado[]
    /** Los separadores colocados en la herida y cuál responde a la rueda. */
    separadores?: SeparadorEnEscena[]
    separadorActivo?: number | null
    siguienteSeparador?: number
    /** Los músculos retraídos con un separador, sin cortar (P-003 E10). */
    retracciones?: RetraccionDeMusculo[]
    retraccionActiva?: number
    siguienteRetraccion?: number
    /** Las pinzas de reducción puestas y la siguiente a numerar (P-003 E5). */
    pinzasDeReduccion?: PinzaDeReduccion[]
    siguientePinzaDeReduccion?: number
    /** El separador que se levantó con un clic y sigue al cursor hasta que otro clic lo deja (P-003 E3). */
    separadorEnLaMano?: EnLaMano<SeparadorEnEscena>
    /** Lo mismo para una pinza. */
    pinzaEnLaMano?: EnLaMano<PellizcoEnEscena>
    /** Las pinzas que sostienen un pliegue de piel. */
    pellizcos?: PellizcoEnEscena[]
    pellizcoActivo?: number | null
    siguientePellizco?: number
    /** La posición del paciente elegida con los botones, mientras la vista siga siendo esa. */
    posicion?: PosicionDelPaciente
    /** Cuántas veces se mandó la cámara a un encuadre: el movimiento de una orden anterior se para al ver otro número. */
    turnoDeLaCamara?: number
    /** El campo quirúrgico (P-014): el colchón, la sábana y el paño con su ventana. Vacío hasta que el modelo dice dónde está en el cuerpo. */
    campo?: CampoEnLaEscena
    /**
     * Cómo tiene que estar acostado el paciente. Lo deciden los botones de posición y la cámara de cada paso, y se
     * apunta aunque el campo no haya llegado todavía: cuando llega, se monta ya así.
     */
    decubito?: Decubito
    /**
     * Le da la vuelta al paciente sobre la camilla si hace falta para mirarlo desde `destino`, y lleva la cámara allí
     * mientras rueda. Devuelve `false` si no hay nada que girar: la cámara es entonces cosa de quien llama.
     */
    darLaVuelta?: (hasta: Decubito, destino: VistaDeLaCamara) => boolean
    /** Vuelve a mirar lo que el caso dice de su campo: lo monta, lo retira o le cambia el paño. */
    acostarAlPaciente?: () => void
    /**
     * La vertical de la sala si el paciente está acostado, o `null` si se le mira de pie: con ella el arrastre rodea la
     * mesa (`orbitarEnLaSala`) en vez de orbitar con `OrbitControls`. Va en el taller porque la pregunta también la
     * hace el efecto de los modos, que vive fuera del montaje.
     */
    verticalDeLaSala?: () => Vec3 | null
    /** La mesa de la arsenalera, la base de la camilla y el suelo (`mesaEnLaEscena.ts`). Cuelgan del colchón. */
    arsenalera?: MesaEnLaEscena
    /** Lleva la mesa de la arsenalera al sitio elegido, según cómo esté acostado el paciente y por dónde se opera. */
    colocarLaArsenalera?: (ms?: number) => void
    /** Si la calidad gráfica de ahora deja poner el recinto del pabellón (`calidadDelDibujo`). */
    recintoPermitido?: boolean
    /** El lienzo va a desmontarse para volver a un estado guardado (P-009): ya no guarda nada en la pestaña. */
    sinGuardar?: boolean
    /** Quita la placa de cristal y la línea de la broca (P-009): las vistas previas de antes de actuar. */
    esconderLasVistasPrevias?: () => void
    /** Esconde el instrumento de la mano, como al sacar el cursor del lienzo: lo usa el menú de lo puesto al levantar un separador (P-013). */
    esconderLaHerramienta?: () => void
    /** La disección roma en curso: los puntos donde se separó y la punta apoyada. */
    diseccion?: DiseccionActiva
    /** Corta la capa con el trazo que haya en `puntosDelTrazo`: lo expone el montaje para la disección roma. Devuelve la incisión. */
    aplicarElCorte?: (plano: PlanoDeCorte, opciones?: OpcionesDelCorte) => number | undefined
    /**
     * La trayectoria de un tornillo marcada con dos clics sobre el hueso (P-004 E9): de la entrada a la salida, dibujada como una
     * línea, con lo que se perforó y se midió por ella. La broca, el medidor y el tornillo la siguen.
     */
    trayectoriaDelTornillo?: {
      entrada: THREE.Vector3
      salida: THREE.Vector3
      haciaDentro: THREE.Vector3
      linea: THREE.Line
      estado: EstadoDelAgujero
      largoMm: number
      anguloConElEje: number
      /** Todo lo perforado por ella, por calibre y profundidad: la técnica de deslizamiento mira lo de cada fragmento (P-004 E10). */
      perforaciones: PerforacionDeLaTrayectoria[]
      /**
       * Ya recibió su tornillo (D-437). La línea se queda en la escena después de atornillar, así que su estado no basta para
       * decir en qué tiempo quedó la secuencia al volver a ella: perforada y medida es «atornillar» antes del tornillo y
       * «brocar el siguiente» después.
       */
      atornillada?: boolean
    }
    /** El primer clic de la trayectoria, a la espera del segundo. */
    puntoDeEntrada?: { punto: THREE.Vector3; marca: THREE.Mesh }
    /** Cuánto se corre la broca del centro de cada orificio oval, por su índice, en mm (P-004 E10). */
    desviaciones?: Map<number, number>
    /** La guía doble puesta en un óvalo, a la espera de la broca (P-017 E6, D-442). */
    guiaEnElAgujero?: GuiaEnElAgujero
    /** La camisa de protección puesta sobre el hueso, a la espera de la broca (P-017 E8). */
    camisaPuesta?: CamisaPuesta
    /** Cuánto se ha comprimido la fractura y con qué técnicas (P-004 E10). */
    compresion?: CompresionTotal
    /** Lleva la cámara a un orificio, o la devuelve a donde estaba (P-004 E10). */
    acercarseAlAgujero?: (indice: number | null) => void
    /** La marca del punto de brocado sobre la placa: la pone en ese orificio, o la quita con `null` (pedido 14). */
    marcarElPuntoDeBrocado?: (indice: number | null) => void
    /** Se soltó una pinza de reducción: en «Reducir», el trozo que ya no sostiene ninguna deja de estar elegido (pedido 15). */
    alSoltarLasPinzas?: () => void
    /**
     * Se borró la recta provisional de una línea que no se terminó: la consola deja de contar su largo (P-008 E1). Con
     * el plano del instrumento que la trazaba (D-414): la de un bisturí profundo nunca contó en el paso de la piel, y
     * borrarla no le quita al paso la medida de la incisión.
     */
    alBorrarElTrazo?: (plano: PlanoDeCorte | null) => void
    /** La vuelve a mirar tras perforar o quitar la placa: se va si su orificio ya no está por brocar. */
    repasarLaMarcaDeBrocado?: () => void
    /** Hacia qué sentido del eje de la placa está la fractura respecto de cada orificio; vacío si no se sabe dónde está (P-004 E10). */
    ladosDeLaFractura?: () => Record<number, 1 | -1>
    /** Numera los tornillos de trayectoria libre con enteros negativos. */
    siguienteTornilloLibre?: number
    borrarLaTrayectoria?: () => void
    /** El medidor está posado en un orificio perforado de la placa fijada: no sigue al cursor ni se esconde con él (P-004 E8). */
    medidorEnElOrificio?: boolean
    /** Retira la broca puesta: dibuja el agujero y anota el calibre (P-004 E8). */
    retirarLaBroca?: () => void
    /** Enciende o apaga la broca puesta, sin retirarla. */
    apagarLaBroca?: (encendida?: boolean) => void
    /** Mete (+) o saca (−) la broca puesta una muesca de la rueda. */
    moverLaBroca?: (sentido: 1 | -1, fino: boolean) => void
    /** Dónde está lo puesto en un agujero —broca, tornillo que entra, medidor—, para centrar en ello el arco; `null` si nada. */
    puntoDelInstrumentoPuesto?: () => THREE.Vector3 | null
    /** Mete (+) o saca (−) el tornillo que está entrando una muesca de la rueda (pedido 13); al llegar al largo, asienta. */
    moverElTornillo?: (sentido: 1 | -1, fino: boolean) => void
    /** Asienta de una vez el tornillo que está entrando: cuenta, se juzga y comprime. */
    terminarElTornillo?: () => void
    /** Lo que haría un clic justo encima de ese agujero de la placa con el instrumento de la mano (D-430). */
    fijarEnElAgujero?: (indice: number) => void
    /**
     * El último agujero de la placa que se perforó, mientras no tenga su tornillo: ahí cae el clic del medidor o del tornillo
     * que no da en ningún agujero, si la secuencia va encadenada (D-430).
     */
    agujeroDeLaSecuencia?: number | null
    /** Saca el tornillo que está entrando; el agujero sigue perforado y medido. */
    sacarElTornillo?: () => void
    /** Mueve el trozo elegido por un eje del paciente (P-004 E7): devuelve la lectura, o `null` si no hay trozo elegido. */
    moverPorEje?: (accion: AccionDeMovimiento, eje: EjeAnatomico, valor: number) => string | null
    /** El nombre del trozo elegido ahora, o `null`. */
    piezaElegida?: () => string | null
    /** El número de la próxima incisión y el de la última que se hizo (P-003 E4). */
    siguienteIncision?: number
    ultimaIncision?: number
    ultimoGesto?: GestoDeIncision
    /** La imagen del arco en C: el blanco de dibujo y su cámara. */
    fluoroscopia?: TallerDeFluoroscopia
    /** Cuántas veces se ha dibujado la escena: la fluoroscopia solo se rehace si cambió. */
    cuadro?: number
    /** Cuántas veces se ha disparado la fluoroscopia: da a cada toma su propio grano de ruido. */
    disparos?: number
    /** El primer clic de una línea recta, a la espera del segundo, y el plano que corta el instrumento que lo hizo. */
    inicioDeLaRecta?: { x: number; y: number; punto: Punto3; normal: Punto3; plano: PlanoDeCorte | null }
    /** El clic que marca dónde empieza la incisión recta, para dibujar su marca. */
    marcaDeInicio?: THREE.Mesh
  }>({
    puntosDelTrazo: [],
    materialesOriginales: new Map(),
    rolesAplicados: new Map(),
    normalesDelTrazo: [],
    heridas: new Map(),
    agujeros: [],
  })

  // Lo que leen los manejadores sin volver a montar la escena.
  const ultimas = useRef({
    modo,
    piezas,
    fluoroscopia,
    tejidoQueCede,
    giroLibre,
    alGirarLaVista,
    lugarDeLaMesa,
    puntoLibreDeLaMesa,
    conArsenalera,
    conPabellon,
    alPincharLaMesa,
    alMoverLaMesa,
    planoDelSeparador,
    separadoresEnPareja,
    acompanarAlBisturi,
    alDisecar,
    instrumento,
    ayudas,
    inclinacionDeBroca,
    milimetrosPorUnidad,
    ejeLargo,
    alTrazar,
    alMoverFragmento,
    alCargar,
    alSenalar,
    alInformar,
    alRetraer,
    musculoObjetivo,
    alFallar,
    alCambiarElContexto,
    alCambiarLaMesa,
    alCambiarLaPlantilla,
    alCambiarElPeriostio,
    alCambiarLosAlambres,
    alCambiarElEnclavado,
    alCambiarElLimitador,
    alCambiarElInjerto,
    medidasDelFoco,
    clavoPrevistoMm,
    clavoPrevistoCefalomedular,
    clavoPrevistoNombre,
    campo,
    panoALaVista,
    alCambiarElCampo,
    alCargarInstrumento,
    alHerir,
    alPerforar,
    alLesionar,
    alIncidir,
    alCoser,
    alFijar,
    largoDeTornillo,
    alRueda,
    capturaLaRueda,
    claveDeSesion,
    alCambiarLaEscena,
    alAbrirElMenu,
    alPincharUnObjeto,
    cierreDeUnClic,
    alCerrarElPlano,
    avisoAlRecuperar,
    pistas,
    encadenarLaFijacion,
    tipoDeTrazo,
    moverTodo,
    alGesto,
    alSeparar,
    alPellizcar,
    alReducir,
    movimientoPorEje,
    asasLibres,
    alElegirPieza,
    alCambiarLaBroca,
    alCambiarElTornillo,
    diametroDeTornillo,
    marcandoLaTrayectoria,
    alCambiarLaTrayectoria,
  })
  useEffect(() => {
    // Un caso con alguna pieza de fascia cierra por planos; uno sin ella, como siempre (P-006, E11).
    taller.current.cierrePorPlanos = piezas.some((p) => p.rol === 'fascia')
    ultimas.current = {
      modo,
      piezas,
      fluoroscopia,
      tejidoQueCede,
      giroLibre,
      alGirarLaVista,
      lugarDeLaMesa,
      puntoLibreDeLaMesa,
      conArsenalera,
      conPabellon,
      alPincharLaMesa,
      alMoverLaMesa,
      planoDelSeparador,
      separadoresEnPareja,
      acompanarAlBisturi,
      alDisecar,
      instrumento,
      ayudas,
      inclinacionDeBroca,
      milimetrosPorUnidad,
      ejeLargo,
      alTrazar,
      alMoverFragmento,
      alCargar,
      alSenalar,
      alInformar,
      alRetraer,
      musculoObjetivo,
      alFallar,
      alCambiarElContexto,
      alCambiarLaMesa,
      alCambiarLaPlantilla,
      alCambiarElPeriostio,
      alCambiarLosAlambres,
      alCambiarElEnclavado,
      alCambiarElLimitador,
      alCambiarElInjerto,
      medidasDelFoco,
      clavoPrevistoMm,
      clavoPrevistoCefalomedular,
      clavoPrevistoNombre,
      campo,
      panoALaVista,
      alCambiarElCampo,
      alCargarInstrumento,
      alHerir,
      alPerforar,
      alLesionar,
      alIncidir,
      alCoser,
      alFijar,
      largoDeTornillo,
      alRueda,
      capturaLaRueda,
      claveDeSesion,
      alCambiarLaEscena,
      alAbrirElMenu,
      alPincharUnObjeto,
      cierreDeUnClic,
      alCerrarElPlano,
      avisoAlRecuperar,
      pistas,
      encadenarLaFijacion,
      tipoDeTrazo,
      moverTodo,
      alGesto,
      alSeparar,
      alPellizcar,
      alReducir,
      movimientoPorEje,
      asasLibres,
      alElegirPieza,
      alCambiarLaBroca,
      alCambiarElTornillo,
      diametroDeTornillo,
      marcandoLaTrayectoria,
      alCambiarLaTrayectoria,
    }
  })

  // El campo del caso cambió —el autor movió la ventana, eligió otro color o apagó el paño—. Se compara por su
  // contenido y no por identidad: la consola arma el objeto en cada dibujo, y por identidad esto correría siempre.
  const claveDelCampo = campo ? JSON.stringify(campo) : ''
  useEffect(() => {
    taller.current.acostarAlPaciente?.()
  }, [claveDelCampo])
  useEffect(() => {
    taller.current.campo?.mostrarElPano(panoALaVista)
  }, [panoALaVista])
  useEffect(() => {
    if (translucirLaPiel(aspecto.current, pielTranslucida)) taller.current.pedirDibujo?.()
  }, [pielTranslucida])
  // Otro sitio para la mesa de la arsenalera, o el mismo «Libre» en otro punto. Va después de poner al día `ultimas`,
  // que es de donde lo lee quien la coloca.
  const claveDeLaMesa = `${lugarDeLaMesa}|${puntoLibreDeLaMesa?.x ?? ''}|${puntoLibreDeLaMesa?.z ?? ''}`
  useEffect(() => {
    taller.current.colocarLaArsenalera?.()
  }, [claveDeLaMesa])
  // Con o sin la arsenalera de pie. Al montar la escena se lee de `ultimas`; esto es para cuando se cambia después.
  useEffect(() => {
    taller.current.arsenalera?.ponerLaPersona(conArsenalera)
  }, [conArsenalera])
  // Con o sin el pabellón entero. La calidad manda sobre el gusto: tras perder el contexto gráfico dos veces no se pone.
  useEffect(() => {
    const t = taller.current
    t.arsenalera?.ponerElPabellon(conPabellon && t.recintoPermitido !== false)
  }, [conPabellon])

  // Solo en desarrollo: lo que las pruebas de extremo a extremo y las grabaciones del instrumental necesitan medir
  // desde fuera —dónde cae una pieza en pantalla, si un separador está sobre su labio— (`sondaDelLienzo`).
  useEffect(
    () =>
      instalarLaSonda(() => ({
        render: taller.current.render,
        camara: taller.current.camara,
        controles: taller.current.controles,
        pedirDibujo: taller.current.pedirDibujo,
        raiz: taller.current.raiz,
        heridas: taller.current.heridas,
        separadores: taller.current.separadores,
        implantes: taller.current.implantes,
        huesos: mallasDeHuesoVisibles(taller.current, ultimas.current.piezas),
        pieles: mallasConRol(taller.current, ultimas.current.piezas, ['piel']),
        sutura: taller.current.sutura,
        destornillador: taller.current.destornilladorDelTornillo?.raiz,
        guia: taller.current.guiaEnElAgujero,
        camisa: taller.current.camisaPuesta,
        motor: taller.current.motorDeLaBroca?.raiz,
        broca: taller.current.herramienta?.raiz,
        arco: taller.current.arcoEnElClavo?.raiz,
        impactador: taller.current.impactadorEnElArco?.raiz,
        extremoDelClavo: taller.current.enclavado
          ? (extremoDelClavo(taller.current.enclavado, ultimas.current.milimetrosPorUnidad || 1000) ?? undefined)
          : undefined,
        orificiosDelClavo: orificiosParaLaSonda(taller.current.enclavado, ultimas.current.milimetrosPorUnidad || 1000),
        cadera: () => caderaParaLaSonda(taller.current, ultimas.current.piezas, ultimas.current.ejeLargo, ultimas.current.milimetrosPorUnidad || 1000),
        desviaciones: taller.current.desviaciones,
        plantilla: taller.current.plantilla,
        mesa: taller.current.mesa,
        sangrado: taller.current.sangrado,
        nudos: taller.current.sutura?.nudos,
        reparos: taller.current.reparos,
        portaagujas: taller.current.portaagujasDeLaAguja?.raiz,
        drenaje: taller.current.drenaje,
        puntaDelDrenaje: taller.current.puntaDelDrenaje?.punto,
        milimetrosPorUnidad: ultimas.current.milimetrosPorUnidad,
      })),
    [],
  )

  useImperativeHandle(mando, () => ({
    mostrar: (nodos) => {
      const raiz = taller.current.raiz
      if (!raiz) return { ausentes: [], sinCoincidencias: false, porPapel: false }
      const existentes: string[] = []
      const delModelo: PiezaEnEdicion[] = []
      raiz.traverse((objeto) => {
        if (!(objeto as THREE.Mesh).isMesh || !objeto.name || esDeInterfazDelModelo(objeto)) return
        existentes.push(objeto.name)
        // El exportador del atlas deja el papel de cada objeto en `userData`.
        const propuesta = propuestaDelNodo(objeto.name, objeto.userData)
        if (propuesta) delModelo.push({ nodo: propuesta.nodo, rol: propuesta.rol })
      })
      // Se enseña lo declarado **que exista**; si no existe nada de lo declarado,
      // el modelo entero. Apagarlo todo por no encontrar los nombres era el
      // lienzo en negro de O-078.
      const reconciliado = reconciliarConElModelo(nodos, existentes)
      const { ausentes, sinCoincidencias } = reconciliado
      let visibles = reconciliado.nodos
      // El caso habla de otro archivo (D-169): antes de rendirse y enseñarlo todo,
      // se enseña lo que el modelo dice que es del mismo papel. Un paso que mostraba
      // la piel y el hueso sigue mostrando la piel y el hueso, se llamen como se
      // llamen. El nombre manda cuando casa; esto solo entra cuando no casa ninguno.
      let porPapel = false
      if (sinCoincidencias && nodos) {
        const rolesViejos = new Map<string, string>()
        for (const p of ultimas.current.piezas) {
          if (typeof p.nodo === 'string' && typeof p.rol === 'string') rolesViejos.set(p.nodo, p.rol)
        }
        const traducido = traducirMuestra(nodos, rolesViejos, delModelo, existentes)
        if (traducido.muestra.length > 0) {
          visibles = traducido.muestra
          porPapel = true
        }
      }
      aplicarVisibilidad(raiz, visibles)
      // El hilo está cosido a la piel: con la piel apagada no se queda flotando sobre el hueso.
      const sutura = taller.current.sutura
      if (sutura) {
        const nombresDePiel = new Set(ultimas.current.piezas.filter((p) => p.rol === 'piel').map((p) => p.nodo))
        let pielVisible = nombresDePiel.size === 0
        raiz.traverse((objeto) => {
          if ((objeto as THREE.Mesh).isMesh && objeto.visible && nombresDePiel.has(objeto.name)) pielVisible = true
        })
        sutura.grupo.visible = pielVisible
      }
      taller.current.pedirDibujo?.()
      return { ausentes, sinCoincidencias, porPapel }
    },

    hayFragmento: () => !!taller.current.fragmento,

    nodosVisibles: () => {
      const nombres: string[] = []
      taller.current.raiz?.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && o.name && o.visible && !esDeInterfazDelModelo(o)) nombres.push(o.name)
      })
      return nombres
    },

    ponerPosicion: (posicion) => {
      const t = taller.current
      t.posicion = posicion
      const pose = poseDeLaPosicion(posicion, ultimas.current.ejeLargo)
      const hasta = decubitoDeLaPosicion(posicion)
      t.decubito = hasta
      // Con colchón, «Prono» no es solo mirar por detrás: al paciente se le da la vuelta sobre la camilla (P-014 E4).
      const encuadre = encuadreDeLoVisible(t)
      if (encuadre && t.darLaVuelta?.(hasta, { centro: encuadre.centro.toArray() as Vec3, distancia: encuadre.distancia, ...pose })) return
      encuadrarVisible(t, pose)
    },

    rodarVista: (grados) => {
      const t = taller.current
      if (!t.camara || !t.controles) return
      // Rodar tumba la vista a mano: ya no es ninguna de las tres posiciones de los botones.
      t.posicion = undefined
      aplicarLaPose(t.camara, t.controles, rodarLaVista(poseActual(t.camara, t.controles), grados))
      t.pedirDibujo?.()
    },

    colocarFragmento: (posicion, giros) => {
      const { fragmento, origenDelFragmento: origen } = taller.current
      if (!fragmento || !origen) return
      const destino = posicionAbsoluta(origen.posicion, posicion)
      fragmento.position.set(destino.x, destino.y, destino.z)
      fragmento.rotation.set(
        origen.rotacion.x + radianes(giros.x),
        origen.rotacion.y + radianes(giros.y),
        origen.rotacion.z + radianes(giros.z),
      )
      taller.current.pedirDibujo?.()
    },

    girarFragmento: (giros) => {
      const { fragmento, origenDelFragmento: origen } = taller.current
      if (!fragmento || !origen) return
      fragmento.rotation.set(
        origen.rotacion.x + radianes(giros.x),
        origen.rotacion.y + radianes(giros.y),
        origen.rotacion.z + radianes(giros.z),
      )
      taller.current.pedirDibujo?.()
    },

    lecturaDelFragmento: () => {
      const t = taller.current
      const { fragmento: f, origenDelFragmento: origen, raiz } = t
      if (!f || !origen || !raiz) return null
      // El sitio de reposo como pose del nodo: el mismo que usan `colocarFragmento` y la reducción automática.
      const reposo = new THREE.Matrix4().compose(origen.posicion, new THREE.Quaternion().setFromEuler(origen.rotacion), f.scale)
      // Se mide en el origen del nodo, que es el foco cuando el archivo lo puso ahí (`focoEnElOrigen`, D-304) y, en un
      // modelo de antes, el centro del trozo (`pivoteEnSuCentro`): ahí medía la consola y ahí sigue midiendo.
      const desvio = desvioDelFragmento(raiz, f, reposo)
      const mm = ultimas.current.milimetrosPorUnidad || 1000
      const separacionMm: [number, number, number] = [desvio.separacion[0] * mm, desvio.separacion[1] * mm, desvio.separacion[2] * mm]
      const { ejes, ladoConocido } = ejesDelFragmento(f, ultimas.current.ejeLargo ?? 'y')
      return {
        lectura: lecturaDelDesvio({ giro: desvio.giro, separacionMm }, ejes, trozoQueSeMueve(t, ultimas.current.piezas, ejes.largo, mm)),
        angulacion: anguloDelGiro(desvio.giro),
        separacionMm: { x: separacionMm[0], y: separacionMm[1], z: separacionMm[2] },
        ladoConocido,
      }
    },

    estadoDelFragmento: () => {
      const { fragmento: f, origenDelFragmento: origen } = taller.current
      if (!f || !origen) return { posicion: { x: 0, y: 0, z: 0 }, giros: { x: 0, y: 0, z: 0 } }
      // Siempre la diferencia contra el sitio original: es lo que el caso
      // guarda y lo que la consola mide como «cuánto falta para reducir».
      return {
        posicion: desplazamientoDesde(origen.posicion, f.position),
        giros: {
          x: grados(f.rotation.x - origen.rotacion.x),
          y: grados(f.rotation.y - origen.rotacion.y),
          z: grados(f.rotation.z - origen.rotacion.z),
        },
      }
    },

    borrarTrazo: (deshacerCorte = false) => {
      cancelarLaRecta(taller.current)
      taller.current.puntosDelTrazo = []
      taller.current.normalesDelTrazo = []
      dibujarTrazo(taller.current)
      // La herida abierta por ese trazo se queda, a menos que se pida deshacerla:
      // al pasar de paso la consola borra el trazo (la medida vuelve a cero) y la
      // piel cortada tiene que seguir cortada en el paso siguiente.
      if (deshacerCorte) {
        // Se deshace la última incisión que se hizo (P-003 E4): con varias en la misma capa, las demás se quedan. Si el
        // último trazo cortó varios pedazos de una misma incisión, o alargó una, se deshace el gesto entero (D-420). Tras
        // recargar la sesión no hay gesto: se cierra la última, como antes.
        const t = taller.current
        const id = t.ultimaIncision
        const deshecho = deshacerElUltimoGesto(t)
        if (!deshecho && id !== undefined) cerrarLaIncision(t, id, { conSusSeparadores: false })
        if (deshecho || id !== undefined) {
          reaplicarSeparadores(t, ultimas.current)
          ultimas.current.alHerir?.(estadoDeLasHeridas(t, ultimas.current.milimetrosPorUnidad))
        }
      }
      ultimas.current.alTrazar?.([])
      taller.current.pedirDibujo?.()
    },

    cerrarHeridas: () => {
      cerrarTodasLasHeridas(taller.current)
      ultimas.current.alSeparar?.(estadoDeLosSeparadores(taller.current))
      ultimas.current.alHerir?.(null)
      taller.current.pedirDibujo?.()
    },

    soltarPinzaDeReduccion: (id) => soltarPinzasDeReduccion(taller.current, ultimas.current, id),

    resaltarNodo: (nodo) => resaltarUnNodo(taller.current, nodo),

    soltarRetracciones: () => soltarLasRetracciones(taller.current, ultimas.current),

    soltarRetraccion: (id) => soltarUnaRetraccion(taller.current, ultimas.current, id),

    moverPorEje: (accion, eje, valor) => taller.current.moverPorEje?.(accion, eje, valor) ?? null,

    borrarTrayectoriaDelTornillo: () => taller.current.borrarLaTrayectoria?.(),

    fijarDesviacionDelAgujero: (indice, mm) => {
      const t = taller.current
      // Elegido a mano, el punto ya no es el de la guía (D-442): se quita, y el agujero se perfora sin ella.
      if (t.guiaEnElAgujero?.indice === indice) quitarLaGuia(t)
      ;(t.desviaciones ??= new Map()).set(indice, mm)
      t.marcarElPuntoDeBrocado?.(indice)
      ultimas.current.alFijar?.(estadoDeLaFijacion(t))
    },

    marcarElPuntoDeBrocado: (indice) => taller.current.marcarElPuntoDeBrocado?.(indice),

    acercarseAlAgujero: (indice) => taller.current.acercarseAlAgujero?.(indice),

    retirarLaBroca: () => taller.current.retirarLaBroca?.(),

    apagarLaBroca: (encendida) => taller.current.apagarLaBroca?.(encendida),

    moverLaBroca: (sentido, fino = false) => taller.current.moverLaBroca?.(sentido, fino),

    moverElTornillo: (sentido, fino = false) => taller.current.moverElTornillo?.(sentido, fino),

    terminarElTornillo: () => taller.current.terminarElTornillo?.(),

    fijarEnElAgujero: (indice) => taller.current.fijarEnElAgujero?.(indice),

    sacarElTornillo: () => taller.current.sacarElTornillo?.(),

    piezaElegida: () => taller.current.piezaElegida?.() ?? null,

    elegirRetraccion: (id) => {
      taller.current.retraccionActiva = id
      ultimas.current.alRetraer?.(estadoDeLasRetracciones(taller.current))
    },

    invertirRetraccion: (id) => invertirLaRetraccion(taller.current, ultimas.current, id),

    correrRetraccion: (deltaMm) => correrLaRetraccion(taller.current, ultimas.current, deltaMm),

    cerrarIncision: (id) => {
      const t = taller.current
      // Una incisión en T o en cruz se cierra entera (D-420): el panel la muestra como una, con el número del grupo. Del
      // último pedazo al primero, para no rehacer lo que se va a cerrar.
      const grupos = unionesDe(t.cortes ?? [])
      const delGrupo = grupos.get(id) ?? id
      const pedazos = (t.cortes ?? []).filter((c) => c.id !== undefined && (grupos.get(c.id) ?? c.id) === delGrupo).map((c) => c.id!)
      for (const pedazo of (pedazos.length > 0 ? pedazos : [id]).reverse()) cerrarLaIncision(t, pedazo, { conSusSeparadores: false })
      reaplicarSeparadores(t, ultimas.current)
      avisarPellizcos(t, ultimas.current)
      ultimas.current.alHerir?.(estadoDeLasHeridas(t, ultimas.current.milimetrosPorUnidad))
      t.pedirDibujo?.()
    },

    abrirHeridas: (mm) => {
      // Con separadores colocados, la apertura es de ellos: esto abre el que responde a la rueda.
      if (taller.current.separadores?.length) {
        const activo = separadorActivo(taller.current)
        if (activo) cambiarApertura(taller.current, activo, mm, ultimas.current)
        return
      }
      const unidades = Math.max(0, mm) / (ultimas.current.milimetrosPorUnidad || 1000)
      for (const h of todasLasHeridas(taller.current)) abrirCapa(h, unidades / 2, unidades / 2)
      ultimas.current.alHerir?.(estadoDeLasHeridas(taller.current, ultimas.current.milimetrosPorUnidad))
      taller.current.pedirDibujo?.()
    },

    estadoDeLasHeridas: () => estadoDeLasHeridas(taller.current, ultimas.current.milimetrosPorUnidad),

    borrarAgujeros: () => {
      quitarAgujeros(taller.current)
      taller.current.pedirDibujo?.()
    },

    deshacerPuntada: () => {
      const s = taller.current.sutura
      if (!s || s.puntos.length === 0) return
      s.puntos.pop()
      if (s.puntos.length === 0) {
        s.tension = 0
        s.tensiones = {}
        s.planoActivo = undefined
      } else if (taller.current.cierrePorPlanos) {
        // El deslizador vuelve al plano de la puntada que queda.
        s.planoActivo = s.puntos[s.puntos.length - 1].plano ?? 'piel'
        s.tension = s.tensiones[s.planoActivo] ?? 0
      }
      refrescarSutura(taller.current, ultimas.current.milimetrosPorUnidad, ultimas.current.alCoser, null, ultimas.current.alHerir)
    },

    quitarSutura: () => {
      const t = taller.current
      if (!t.sutura) return
      t.sutura.puntos.length = 0
      t.sutura.tension = 0
      t.sutura.tensiones = {}
      t.sutura.planoActivo = undefined
      refrescarSutura(t, ultimas.current.milimetrosPorUnidad, ultimas.current.alCoser, null, ultimas.current.alHerir)
    },

    quitarElCierreDe: (plano) => {
      const t = taller.current
      const s = t.sutura
      if (!s) return
      s.puntos = t.cierrePorPlanos ? s.puntos.filter((p) => (p.plano ?? 'piel') !== plano) : []
      delete s.tensiones[plano]
      if (s.puntos.length === 0) {
        s.tension = 0
        s.tensiones = {}
        s.planoActivo = undefined
      } else if (t.cierrePorPlanos && s.planoActivo === plano) {
        s.planoActivo = s.puntos[s.puntos.length - 1].plano ?? 'piel'
        s.tension = s.tensiones[s.planoActivo] ?? 0
      }
      s.siguienteEsNueva = true
      refrescarSutura(t, ultimas.current.milimetrosPorUnidad, ultimas.current.alCoser, null, ultimas.current.alHerir)
    },

    nuevaLineaDeSutura: () => {
      const s = taller.current.sutura
      if (s) s.siguienteEsNueva = true
    },

    tensarSutura: (tension) => {
      const t = taller.current
      if (!t.sutura || t.sutura.puntos.length === 0) return
      t.sutura.tension = Math.min(1, Math.max(0, tension))
      // Con planos, se aprieta el hilo del plano en que se está cosiendo; el de los otros se queda como estaba.
      if (t.cierrePorPlanos) t.sutura.tensiones[t.sutura.planoActivo ?? 'piel'] = t.sutura.tension
      refrescarSutura(t, ultimas.current.milimetrosPorUnidad, ultimas.current.alCoser, null, ultimas.current.alHerir)
    },

    tensionDeLaSutura: () => taller.current.sutura?.tension ?? 0,

    restaurarPiezas: () => {
      const t = taller.current
      // Las pinzas de reducción son hijas de los trozos que se devuelven a su sitio: se sueltan con ellos (P-003 E5).
      soltarPinzasDeReduccion(t, ultimas.current)
      // Con los trozos otra vez separados, lo comprimido ya no vale (P-004 E10).
      t.compresion = undefined
      const fragmento = t.fragmento
      t.origenesDePiezas?.forEach((origen, pieza) => {
        // El fragmento del caso lo coloca la consola con el desplazamiento inicial del caso.
        if (fragmento && (pieza === fragmento || perteneceA(pieza, fragmento))) return
        pieza.position.copy(origen.posicion)
        pieza.rotation.copy(origen.rotacion)
      })
      t.pedirDibujo?.()
    },

    reduccionPorLasCaras: (ancla) => {
      const t = taller.current
      if (!t.raiz) return null
      // Los huesos que el caso declara; si no declara ninguno —el editor recién abrió el modelo—, los que el exportador
      // marcó como hueso. Los músculos no: el marco del «Recortar» del atlas los deja con tapas que no son de la fractura.
      const declarados = ultimas.current.piezas.filter((p) => p.rol === 'hueso' || p.rol === 'fragmento').map((p) => p.nodo)
      const nodos = declarados.length > 0 ? declarados : nodosDeHuesoDelArchivo(t.raiz)
      return reducirPorLasCarasDeCorte(trozosParaReducir(t.raiz, nodos), {
        milimetrosPorUnidad: ultimas.current.milimetrosPorUnidad || 1000,
        ancla,
      })
    },

    llevarPiezasALaReduccion: (fraccion, reducciones) => {
      const t = taller.current
      const raiz = t.raiz
      if (!raiz) return 0
      if (fraccion <= 0 || !t.trayectosDeLaReduccion) {
        // Como al devolver los trozos a su sitio: las pinzas se sueltan y lo comprimido ya no vale.
        soltarPinzasDeReduccion(t, ultimas.current)
        t.compresion = undefined
        const destinos = reducciones
          ? posesReducidasDe(raiz, Object.entries(reducciones))
          : (t.posesReducidas ?? new Map<THREE.Object3D, THREE.Matrix4>())
        const fragmento = t.fragmento
        const esDelFragmento = (o: THREE.Object3D) => !!fragmento && (o === fragmento || perteneceA(o, fragmento))
        const origenes = (t.origenesDePiezas ??= new Map())
        const trayectos: TrayectoDeUnTrozo[] = []
        destinos.forEach((hasta, objeto) => {
          // El fragmento lo lleva la consola, que mide mientras lo mueve; salvo para el editor, que aún no tiene el caso.
          if (esDelFragmento(objeto) && !reducciones) return
          // Se anota la pose de salida: «Reiniciar» devuelve el trozo ahí, como a uno movido con «Mover».
          if (!esDelFragmento(objeto) && !origenes.has(objeto)) {
            origenes.set(objeto, { posicion: objeto.position.clone(), rotacion: objeto.rotation.clone() })
          }
          trayectos.push(trayecto(objeto, hasta))
        })
        origenes.forEach((origen, objeto) => {
          if (destinos.has(objeto) || esDelFragmento(objeto)) return
          const hasta = new THREE.Matrix4().compose(origen.posicion, new THREE.Quaternion().setFromEuler(origen.rotacion), objeto.scale)
          trayectos.push(trayecto(objeto, hasta))
        })
        t.trayectosDeLaReduccion = trayectos
      }
      const trayectos = t.trayectosDeLaReduccion
      const k = Math.min(1, Math.max(0, fraccion))
      for (const tramo of trayectos) ponerPose(tramo.objeto, k >= 1 ? tramo.hasta : poseDelTrayecto(tramo, k))
      if (k >= 1) t.trayectosDeLaReduccion = undefined
      t.pedirDibujo?.()
      return trayectos.length
    },

    hayPosicionesReducidas: () => (taller.current.posesReducidas?.size ?? 0) > 0,

    desplazamientoDelArchivo: () => {
      const { fragmento: f, origenDelFragmento: origen, posesReducidas } = taller.current
      if (!f || !origen || !posesReducidas?.has(f)) return null
      const posicion = new THREE.Vector3()
      const cuaternion = new THREE.Quaternion()
      poseDelArchivo(f).decompose(posicion, cuaternion, new THREE.Vector3())
      const rotacion = new THREE.Euler().setFromQuaternion(cuaternion, f.rotation.order)
      // Cada ángulo entre −180° y 180°: a `colocarFragmento`, que suma ángulos de Euler, le da igual una vuelta de más,
      // pero la consola lee de aquí la angulación, y 350° no es una angulación.
      const giro = (a: number, b: number) => {
        const g = grados(a - b)
        return g > 180 ? g - 360 : g <= -180 ? g + 360 : g
      }
      return {
        posicion: desplazamientoDesde(origen.posicion, posicion),
        giros: { x: giro(rotacion.x, origen.rotacion.x), y: giro(rotacion.y, origen.rotacion.y), z: giro(rotacion.z, origen.rotacion.z) },
      }
    },

    anchoDelHuesoJuntoAlFoco: (direccion) => {
      const t = taller.current
      const mm = ultimas.current.milimetrosPorUnidad || 1000
      const eje = ultimas.current.ejeLargo ?? 'y'
      const i = eje === 'x' ? 0 : eje === 'z' ? 2 : 1
      const enfrente = huesoQueSeEnfrenta(t, ultimas.current.piezas, i, mm)
      if (!enfrente) return null
      // Las secciones, del lado del hueso que da al fragmento y desde 5 mm hacia dentro: el borde mismo de la fractura es
      // irregular (una espícula da un ancho de más). Hasta 20 mm en un trozo corto, que más allá llega a la metáfisis, y
      // hasta 40 en uno largo, para pasar la cuña de un trazo oblicuo (ver `seccionesDelHueso`).
      const centro = new THREE.Vector3()
      const haciaArriba = enfrente.cajaDelFragmento.getCenter(centro).getComponent(i) > enfrente.caja.getCenter(new THREE.Vector3()).getComponent(i)
      const extremo = haciaArriba ? enfrente.caja.max.getComponent(i) : enfrente.caja.min.getComponent(i)
      const hacia = haciaArriba ? -1 : 1
      const largoMm = (enfrente.caja.max.getComponent(i) - enfrente.caja.min.getComponent(i)) * mm
      const hastaMm = Math.min(40, Math.max(20, 0.3 * largoMm))
      const [a, b] = [extremo + (hacia * 5) / mm, extremo + (hacia * hastaMm) / mm]
      const ancho = anchoDeLasSecciones(seccionesEnElMundo(enfrente.malla, eje, Math.min(a, b), Math.max(a, b)), eje, direccion)
      return ancho === null ? null : ancho * mm
    },

    reduccionHechaAMano: (nodos) => {
      const raiz = taller.current.raiz
      const hechas: Record<string, TransformacionRigida> = {}
      if (!raiz) return hechas
      for (const nodo of nodos) {
        const objeto = raiz.getObjectByName(nodo)
        if (!objeto) continue
        const transformacion = transformacionDesdeElArchivo(raiz, objeto)
        if (!esCasiIdentidad(transformacion, ultimas.current.milimetrosPorUnidad || 1000)) hechas[nodo] = transformacion
      }
      return hechas
    },

    dejarComoEnElArchivo: () => {
      const t = taller.current
      soltarPinzasDeReduccion(t, ultimas.current)
      t.compresion = undefined
      t.trayectosDeLaReduccion = undefined
      t.origenesDePiezas?.forEach((origen, pieza) => {
        pieza.position.copy(origen.posicion)
        pieza.rotation.copy(origen.rotacion)
      })
      if (t.fragmento) ponerPose(t.fragmento, poseDelArchivo(t.fragmento))
      t.pedirDibujo?.()
    },

    abrirSeparador: (mm, id) => {
      const t = taller.current
      if (id !== undefined) t.separadorActivo = id
      const activo = separadorActivo(t)
      if (activo) cambiarApertura(t, activo, mm, ultimas.current)
    },

    moverSeparador: (deltaMm) => {
      const t = taller.current
      // Un músculo retraído (P-003 E10) responde a la rueda cuando no hay separadores puestos en una herida.
      if (!(t.separadores ?? []).length && (t.retracciones ?? []).length) {
        moverLaRetraccion(t, ultimas.current, deltaMm)
        return
      }
      const activo = separadorActivo(t)
      if (!activo) return
      // La rueda abre la pareja por igual (P-003 E3); la barra del panel, solo el elegido.
      const pareja = laPareja(
        (t.separadores ?? []).map((q) => q.datos),
        activo.datos,
      )
      if (pareja.length === 0) {
        cambiarApertura(t, activo, activo.datos.aperturaMm + deltaMm, ultimas.current)
        return
      }
      const ids = new Set([activo.datos.id, ...pareja.map((q) => q.id)])
      for (const q of t.separadores ?? []) {
        if (ids.has(q.datos.id)) q.datos.aperturaMm = limitarApertura(q.datos.aperturaMm + deltaMm, q.datos.maximoMm)
      }
      reaplicarSeparadores(t, ultimas.current)
      t.decir?.(`${activo.datos.nombre} ×2: abiertos ${activo.datos.aperturaMm} mm`)
    },

    elegirSeparador: (id) => {
      taller.current.separadorActivo = id
      ultimas.current.alSeparar?.(estadoDeLosSeparadores(taller.current))
    },

    quitarSeparador: (id) => quitarSeparadores(taller.current, ultimas.current, id),

    levantarPellizco: (deltaMm) => {
      const t = taller.current
      const lista = t.pellizcos ?? []
      if (lista.length === 0) return
      const u = ultimas.current
      // La pareja se levanta junta: una pinza a una altura y la otra a otra no es como se toma la piel.
      for (const p of lista) {
        p.datos.alturaMm = Math.min(ALTURA_MAXIMA_DEL_PELLIZCO_MM, Math.max(0, p.datos.alturaMm + deltaMm))
        posarPliegue(p, 1 / (u.milimetrosPorUnidad || 1000))
      }
      avisarPellizcos(t, u)
    },

    separarPinzas: (deltaMm) => separarLasPinzas(taller.current, ultimas.current, deltaMm),

    abrirMandibulas: (sentido) => abrirLasMandibulas(taller.current, ultimas.current, sentido),

    cambiarPlanoDelSeparador: (id, plano) => cambiarElPlanoDelSeparador(taller.current, ultimas.current, id, plano),

    abrirDiseccion: (fraccion) => abrirLaDiseccion(taller.current, ultimas.current, fraccion),

    elegirPellizco: (id) => {
      taller.current.pellizcoActivo = id
      avisarPellizcos(taller.current, ultimas.current)
    },

    soltarPellizco: (id) => soltarPellizcos(taller.current, ultimas.current, id),

    cancelarTrazo: () => cancelarLaRecta(taller.current),

    dibujarFluoroscopia: (destino, proyeccion, zoom, desplazamiento, lado, ajustes) => {
      const t = taller.current
      const ctx = contextoDeRadiografia(t)
      if (!t.render || !ctx) return false
      t.fluoroscopia ??= prepararFluoroscopia()
      return dibujarFluoroscopia(
        t.render,
        ctx,
        t.fluoroscopia,
        destino,
        { proyeccion, zoom, ejeLargo: ultimas.current.ejeLargo, desplazamiento, lado, ajustes },
        t.cuadro ?? 0,
        [t.trazo, t.guias, t.fantasma, t.marcaDeInicio, t.campo?.grupo],
      )
    },

    dispararFluoroscopia: (destino, proyeccion, zoom, desplazamiento, lado, ajustes) => {
      const t = taller.current
      const ctx = contextoDeRadiografia(t)
      if (!t.render || !ctx) return false
      t.fluoroscopia ??= prepararFluoroscopia()
      return dibujarFluoroscopia(
        t.render,
        ctx,
        t.fluoroscopia,
        destino,
        { proyeccion, zoom, ejeLargo: ultimas.current.ejeLargo, desplazamiento, lado, ajustes, forzar: true },
        // Un cuadro propio por disparo: el grano del ruido de cada toma es distinto, como en una imagen de verdad.
        (t.cuadro ?? 0) + (t.disparos = (t.disparos ?? 0) + 1),
        [t.trazo, t.guias, t.fantasma, t.marcaDeInicio, t.campo?.grupo],
      )
    },

    radiografiaPostoperatoria: (destino, proyeccion, zoom, ajustes, desplazamiento) => {
      const t = taller.current
      const ctx = contextoDeRadiografia(t)
      if (!t.render || !ctx) return false
      t.fluoroscopia ??= prepararFluoroscopia()
      // Una placa no es escopia: no pasa por `disparos` ni cuenta exposición. Se toma a la resolución más alta que ya sabe hacer el
      // taller, porque la lámina la amplía, y se vuelve a la de la pantalla al terminar para no dejar la fluoroscopia a otro tamaño.
      const hecha = dibujarFluoroscopia(
        t.render,
        ctx,
        t.fluoroscopia,
        destino,
        { proyeccion, zoom, ejeLargo: ultimas.current.ejeLargo, desplazamiento, lado: 768, ajustes, forzar: true },
        (t.cuadro ?? 0) + (t.disparos = (t.disparos ?? 0) + 1),
        [t.trazo, t.guias, t.fantasma, t.marcaDeInicio, t.campo?.grupo],
        'placa',
      )
      reiniciarLaFluoroscopia(t.fluoroscopia)
      return hecha
    },

    encuadrarElInstrumento: (proyeccion) => {
      const t = taller.current
      const punto = t.puntoDelInstrumentoPuesto?.()
      const ctx = contextoDeRadiografia(t)
      if (!punto || !ctx) return null
      const u = ultimas.current
      return encuadreHaciaElPunto(ctx, { proyeccion, ejeLargo: u.ejeLargo, milimetrosPorUnidad: u.milimetrosPorUnidad || 1000 }, punto)
    },

    revelarFluoroscopia: (destino, ajustes) => (taller.current.fluoroscopia ? revelarLaToma(taller.current.fluoroscopia, destino, ajustes) : false),

    reiniciarFluoroscopia: () => reiniciarLaFluoroscopia(taller.current.fluoroscopia),

    estadisticasDelDibujo: () => {
      const dibujo = taller.current.render
      const escena = taller.current.escena
      if (!dibujo || !escena) return null
      let objetos = 0
      escena.traverse(() => {
        objetos += 1
      })
      return {
        geometrias: dibujo.info.memory.geometries,
        texturas: dibujo.info.memory.textures,
        programas: dibujo.info.programs?.length ?? 0,
        objetos,
      }
    },

    perderElContexto: (volverEnMs) => {
      const extension = taller.current.render?.getContext().getExtension('WEBGL_lose_context')
      if (!extension) return false
      extension.loseContext()
      if (volverEnMs !== undefined) window.setTimeout(() => extension.restoreContext(), volverEnMs)
      return true
    },

    quitarImplantes: (conPlaca, dejandoLosAjenos = false) => {
      const imp = taller.current.implantes
      if (!imp) return
      // El que está entrando no está en la lista de los puestos (pedido 13): se saca aparte, o quedaría flotando sin placa.
      taller.current.sacarElTornillo?.()
      if (conPlaca) {
        // «Retirar la placa» y «Cambiarla» dejan el tornillo de tracción y los de trayectoria libre (D-478); «Reiniciar el caso», nada.
        if (dejandoLosAjenos) quitarLaPlacaYSusTornillos(imp)
        else quitarImplantes(imp)
        // Lo que se había elegido en los orificios de esa placa no vale para la siguiente (P-004 E10), y la guía se va con ella.
        taller.current.desviaciones?.clear()
        quitarLaGuia(taller.current)
        // La camisa puesta en un agujero de esa placa (P-017 E8) se va con ella, como la guía: quedaba apoyada en el aire.
        if (taller.current.camisaPuesta?.agujero !== undefined) quitarLaCamisa(taller.current)
      } else quitarTornillos(imp)
      taller.current.repasarLaMarcaDeBrocado?.()
      ultimas.current.alFijar?.(estadoDeLaFijacion(taller.current))
      taller.current.pedirDibujo?.()
    },

    quitarUnTornillo: (id) => {
      const t = taller.current
      const imp = t.implantes
      const puesto = imp?.tornillos.get(id)
      if (!imp || !puesto) return false
      const datos = puesto.datos
      quitarUnTornillo(imp, id)
      // El de bloqueo sale también de la cuenta del clavo: si no, el orificio seguiría «bloqueado» sin tornillo, y el
      // siguiente que se pusiera por él chocaría con «ya tiene su tornillo».
      const e = t.enclavado
      if (e && datos.deClavo) {
        e.bloqueos = e.bloqueos.filter((b) => b.tornilloId !== id)
        ultimas.current.alCambiarElEnclavado?.(estadoDelEnclavado(e, ultimas.current.medidasDelFoco ?? null, ultimas.current.clavoPrevistoMm ?? null))
      }
      const cual = datos.deClavo ? `de bloqueo de ${datos.deClavo}` : datos.libre ? 'de la trayectoria' : `del agujero ${datos.agujero + 1}`
      const texto = `Tornillo ${cual} retirado (${datos.largoMm} mm). El orificio sigue perforado y medido: puede poner otro.`
      t.decir?.(texto)
      ultimas.current.alFijar?.(estadoDeLaFijacion(t), {
        tipo: 'retirado',
        texto,
        atencion: false,
        ...(datos.deClavo ? {} : datos.libre ? { libre: true } : { agujero: datos.agujero }),
      })
      t.pedirDibujo?.()
      return true
    },

    levantarSeparador: (id) => {
      const t = taller.current
      const s = (t.separadores ?? []).find((q) => q.datos.id === id)
      if (!s || t.separadorEnLaMano || t.pinzaEnLaMano) return false
      levantarSeparador(t, ultimas.current, s)
      t.esconderLaHerramienta?.()
      t.pedirDibujo?.()
      return true
    },

    quitarUnaAguja: (numero) => {
      const t = taller.current
      const a = t.alambres?.[numero - 1]
      if (!t.alambres || !a) return false
      a.malla.removeFromParent()
      a.malla.geometry.dispose()
      ;(a.malla.material as THREE.Material).dispose()
      t.alambres.splice(numero - 1, 1)
      // Las que quedan se renumeran, como en la lista del panel: la aguja 3 de cuatro pasa a ser la 2 si se quita la 1.
      ultimas.current.alCambiarLosAlambres?.(t.alambres.length > 0 ? resumenDeLosAlambres(t.alambres) : null)
      t.decir?.(`Aguja ${numero} retirada.`)
      t.pedirDibujo?.()
      return true
    },

    ajustarLaPlaca: (ajuste) => {
      const placa = taller.current.implantes?.placa
      if (!placa || placa.fijada) return false
      const huesos = mallasDeHuesoVisibles(taller.current, ultimas.current.piezas)
      const hecho = ajustarPlaca(placa, huesos, ajuste)
      if (!hecho) {
        taller.current.decir?.('Ahí no hay hueso bajo la placa: devuélvala hacia donde estaba.')
        return false
      }
      // La placa en gancho (P-017 E17): cada ajuste cambia dónde queda la punta bajo el acromion, y de eso depende si el gancho
      // es el que va. Las demás placas siguen sin decir nada al moverse.
      const delGancho = medirElGancho(placa, huesos)?.juicio
      if (delGancho) taller.current.decir?.(delGancho.texto)
      ultimas.current.alFijar?.(estadoDeLaFijacion(taller.current))
      taller.current.pedirDibujo?.()
      return true
    },

    ponerLaPlacaEnLaMesa: () => {
      const t = taller.current
      const inst = ultimas.current.instrumento
      const h = t.herramienta
      if (!t.escena || !t.camara || !t.controles || !h || inst?.coloca?.tipo !== 'placa') return false
      if (t.mesa) soltarLaMesa(t.mesa)
      // Al costado del modelo, de cara a quien mira y con el largo hacia arriba de la pantalla: como una placa sobre la mesa de instrumentos.
      const haciaLaCamara = t.camara.position.clone().sub(t.controles.target).normalize()
      const arriba = new THREE.Vector3(0, 1, 0).applyQuaternion(t.camara.quaternion)
      const derecha = new THREE.Vector3(1, 0, 0).applyQuaternion(t.camara.quaternion)
      // Más cerca de la cámara que el paciente, para que se vea grande y se pueda trabajar: una placa de 110 mm a la distancia del paciente
      // eran 25 píxeles de alto. A un costado, para no tapar el modelo.
      const adelante = t.camara.getWorldDirection(new THREE.Vector3())
      const profundidad = Math.max(0.28, t.camara.position.distanceTo(t.controles.target) * 0.32)
      const mesa = crearMesa({
        escena: t.escena,
        plantilla: h.raiz,
        nombre: h.meta?.nombre ?? inst.nombre ?? 'Placa',
        instrumentoId: inst.id ?? null,
        agujerosMm: h.meta?.agujeros ?? [],
        posicion: t.camara.position.clone().addScaledVector(adelante, profundidad).addScaledVector(derecha, profundidad * 0.32),
        haciaLaCamara,
        arriba,
        contorno: SIN_CONTORNO,
      })
      if (!mesa) return false
      // La mesa no es del paciente: ni la fluoroscopia ni el encuadre la cuentan.
      mesa.grupo.userData.deInterfaz = true
      t.mesa = mesa
      // La plantilla moldeada se pone a su lado, para doblar la placa mirándola (P-017 E14).
      if (t.plantilla) ponerJuntoALaPlaca(t.plantilla, mesa)
      ultimas.current.alCambiarLaMesa?.(estadoDeLaMesaConLaPlantilla(mesa, t.plantilla))
      t.pedirDibujo?.()
      return true
    },

    quitarLaPlacaDeLaMesa: () => {
      const t = taller.current
      if (!t.mesa) return
      soltarLaMesa(t.mesa)
      t.mesa = undefined
      ultimas.current.alCambiarLaMesa?.(null)
      t.pedirDibujo?.()
    },

    doblarLaPlaca: (cambio) => {
      const t = taller.current
      const mesa = t.mesa
      if (!mesa) return 'Ponga primero una placa en la mesa de modelado: con una placa en la mano, «Llevar a la mesa de modelado».'
      if (mesa.sitioMm === null) return 'Apunte primero al sitio: un clic sobre la placa marca dónde se dobla.'
      const soloTorsion = (cambio.flexionGrados ?? 0) === 0
      const bajo = orificioBajoElDoblez(orificiosSMm(mesa), mesa.sitioMm, soloTorsion)
      const r = doblar(mesa.contorno, mesa.sitioMm, cambio)
      mesa.contorno = r.contorno
      aplicarElContorno(mesa)
      ultimas.current.alCambiarLaMesa?.(estadoDeLaMesaConLaPlantilla(mesa, t.plantilla))
      t.pedirDibujo?.()
      const avisos = [...r.avisos]
      if (bajo !== null && (r.aplicado.flexionGrados !== 0 || r.aplicado.torsionGrados !== 0)) {
        avisos.push(`Dobló sobre el orificio ${bajo + 1}: se deforma. Doble entre orificios.`)
      }
      return avisos.length > 0 ? avisos.join(' ') : null
    },

    deshacerElDoblez: () => {
      const mesa = taller.current.mesa
      if (!mesa) return
      mesa.contorno = deshacerLaUltima(mesa.contorno)
      aplicarElContorno(mesa)
      ultimas.current.alCambiarLaMesa?.(estadoDeLaMesaConLaPlantilla(mesa, taller.current.plantilla))
      taller.current.pedirDibujo?.()
    },

    girarLaPlacaDeLaMesa: ({ grados, voltear }) => {
      const t = taller.current
      const mesa = t.mesa
      if (!mesa || !t.camara) return
      mesa.grupo.updateMatrixWorld(true)
      // Se gira sobre su centro: el punto que está en el centro de la caja se queda donde está.
      const centro = mesa.grupo.localToWorld(mesa.centro.clone())
      const adelante = t.camara.getWorldDirection(new THREE.Vector3())
      const arriba = new THREE.Vector3(0, 1, 0).applyQuaternion(t.camara.quaternion)
      const q = voltear
        ? new THREE.Quaternion().setFromAxisAngle(arriba, Math.PI)
        : new THREE.Quaternion().setFromAxisAngle(adelante, radianes(grados ?? 0))
      mesa.grupo.quaternion.premultiply(q)
      mesa.grupo.updateMatrixWorld(true)
      const despues = mesa.grupo.localToWorld(mesa.centro.clone())
      mesa.grupo.position.add(centro.sub(despues))
      t.pedirDibujo?.()
    },

    estadoDeLaMesa: () => (taller.current.mesa ? estadoDeLaMesaConLaPlantilla(taller.current.mesa, taller.current.plantilla) : null),

    quitarLaPlantilla: () => {
      const t = taller.current
      if (!t.plantilla) return
      quitarLaPlantilla(t.plantilla)
      t.plantilla = undefined
      ultimas.current.alCambiarLaPlantilla?.(null)
      if (t.mesa) ultimas.current.alCambiarLaMesa?.(estadoDeLaMesaConLaPlantilla(t.mesa, undefined))
      t.pedirDibujo?.()
    },

    quitarLosAlambres: () => {
      const t = taller.current
      if (!t.alambres || t.alambres.length === 0) return
      for (const a of t.alambres) {
        a.malla.removeFromParent()
        a.malla.geometry.dispose()
        ;(a.malla.material as THREE.Material).dispose()
      }
      t.alambres = []
      ultimas.current.alCambiarLosAlambres?.(null)
      t.pedirDibujo?.()
    },

    recrearElRenderizador: () => taller.current.recrearElRenderizador?.() ?? false,

    quitarElInjerto: () => {
      const t = taller.current
      if (!t.injerto) return
      quitarInjerto(t.injerto)
      t.injerto = undefined
      ultimas.current.alCambiarElInjerto?.(null)
      t.pedirDibujo?.()
    },

    quitarElEnclavado: () => {
      const t = taller.current
      if (!t.enclavado) return
      soltarLosBloqueos(t)
      quitarTodoElEnclavado(t.enclavado)
      ultimas.current.alCambiarElEnclavado?.(null)
      t.pedirDibujo?.()
    },

    retirarElClavo: () => {
      const t = taller.current
      if (!t.enclavado?.clavo) return
      soltarLosBloqueos(t)
      quitarElClavo(t.enclavado)
      ultimas.current.alCambiarElEnclavado?.(estadoDelEnclavado(t.enclavado, ultimas.current.medidasDelFoco ?? null, ultimas.current.clavoPrevistoMm ?? null))
      t.reposarElArco?.()
      t.decir?.('Clavo retirado del canal.')
      t.pedirDibujo?.()
    },

    girarElClavo: (deltaGrados: number) => {
      const t = taller.current
      const e = t.enclavado
      if (!e?.clavo || !t.escena) return
      if (e.cefalica.guia) {
        t.decir?.('Con la aguja guía en el cuello el clavo ya no gira: retírela para cambiar la versión.')
        return
      }
      e.versionGrados = Math.max(-VERSION_MAXIMA_GRADOS, Math.min(VERSION_MAXIMA_GRADOS, e.versionGrados + deltaGrados))
      // Los orificios brocados se quedan en el hueso; el clavo girado ya no los tiene detrás.
      if (e.orificios.size > 0) e.orificios.clear()
      colocarElClavo(t.escena, e, e.clavo, e.clavo.avanceMm, ultimas.current.milimetrosPorUnidad)
      t.avisarElEnclavado?.()
      const linea = e.cefalica.estado?.linea
      t.decir?.(
        `Clavo girado a ${e.versionGrados > 0 ? '+' : ''}${e.versionGrados}° con el mango.${linea ? ` La línea de la hoja pasa ${String(Math.abs(Math.round(linea.delanteMm * 10) / 10)).replace('.', ',')} mm ${linea.delanteMm >= 0 ? 'por delante' : 'por detrás'} del centro de la cabeza en la axial.` : ''}`,
      )
      t.pedirDibujo?.()
    },

    retrocederLaGuiaCefalica: (mm: number | null) => {
      const t = taller.current
      const c = t.enclavado?.cefalica
      if (!c?.guia) return
      if (c.hoja && !c.hoja.bloqueada) {
        t.decir?.('La hoja está puesta sin bloquear: bloquéela antes de retirar la aguja, o saldría con ella.')
        return
      }
      if (c.corticalAbierta && !c.hoja && mm !== null) {
        t.decir?.('Con la cortical abierta la aguja ya no se cambia: es la guía de la broca, de la fresa y de la hoja.')
        return
      }
      if (mm === null || c.guia.avanceMm - mm <= 0) {
        c.guia.malla.removeFromParent()
        c.guia = null
        c.medida = null
        if (c.hoja) c.guiaRetirada = true
        t.decir?.(c.hoja ? 'Aguja guía retirada: la hoja queda bloqueada en la cabeza.' : 'Aguja guía retirada del cuello.')
      } else {
        c.guia.avanceMm -= mm
        c.medida = null
        t.decir?.(`Aguja guía retrocedida ${mm} mm.`)
      }
      t.avisarElEnclavado?.()
      t.pedirDibujo?.()
    },

    retirarLaGuiaDelEnclavado: () => {
      const t = taller.current
      if (!t.enclavado?.guia) return
      soltarLosBloqueos(t)
      retirarLaGuia(t.enclavado)
      ultimas.current.alCambiarElEnclavado?.(estadoDelEnclavado(t.enclavado, ultimas.current.medidasDelFoco ?? null, ultimas.current.clavoPrevistoMm ?? null))
      t.decir?.('Guía retirada: el canal vuelve a estar sin fresar.')
      t.pedirDibujo?.()
    },

    volverACubrirElPeriostio: () => {
      const t = taller.current
      if (!t.periostio) return
      volverACubrir(t.periostio)
      ultimas.current.alCambiarElPeriostio?.(null)
      t.pedirDibujo?.()
    },

    estadoDelPeriostio: () => {
      const p = taller.current.periostio
      return p && p.huellas.length > 0 ? estadoDelPeriostio(p, ultimas.current.instrumento?.eleva?.anchoMm ?? 0) : null
    },

    fijarLaPlaca: (fijar) => {
      const placa = taller.current.implantes?.placa
      if (!placa) return
      placa.fijada = fijar
      // ¿Se despegó el periostio donde va la placa? (P-005 E2). Es un consejo y no una traba: se dice y se sigue.
      let consejoDelPeriostio: string | null = null
      if (fijar) {
        const mm = ultimas.current.milimetrosPorUnidad
        const periostio = taller.current.periostio
        const centros = placa.agujerosMm.map((_, i) => {
          const c = posicionDelAgujero(placa, i, 'abajo')
          return { x: c.x * mm, y: c.y * mm, z: c.z * mm }
        })
        const sin = agujerosSobrePeriostio(periostio?.huellas ?? [], centros)
        consejoDelPeriostio = juicioDeLaExposicion({
          areaMm2: periostio ? estadoDelPeriostio(periostio, 0).areaMm2 : 0,
          huellas: periostio?.huellas.length ?? 0,
          agujerosTotal: centros.length,
          agujerosSinExponer: sin,
        }).aviso
      }
      // Con la placa en gancho, al fijarla se dice otra vez cómo quedó el gancho (P-017 E17): después ya no se mueve, y lo que
      // quede alto o bajo es lo que se verá en la placa de control.
      const delGancho = fijar ? medirElGancho(placa, mallasDeHuesoVisibles(taller.current, ultimas.current.piezas))?.juicio : undefined
      const delGanchoTexto = delGancho ? ` ${delGancho.texto}` : ''
      taller.current.decir?.(
        fijar
          ? `Placa fijada. Ahora se perfora por cada agujero, se mide y se atornilla.${consejoDelPeriostio ? ` ${consejoDelPeriostio}` : ''}${delGanchoTexto}`
          : 'Placa suelta: se puede ajustar otra vez. Lo perforado en sus agujeros se conserva.',
      )
      ultimas.current.alFijar?.(estadoDeLaFijacion(taller.current), {
        tipo: 'placa',
        texto: fijar
          ? `${placa.nombre} fijada.${consejoDelPeriostio ? ` ${consejoDelPeriostio}` : ''}${delGanchoTexto}`
          : `${placa.nombre} suelta para ajustarla.`,
        atencion: !!consejoDelPeriostio || delGancho?.juicio === 'atencion',
      })
      taller.current.pedirDibujo?.()
    },

    estadoDeLaFijacion: () => estadoDeLaFijacion(taller.current),

    // Encuadrar conserva la posición del paciente que se eligió con los botones; con el giro libre o a la
    // medida, vuelve a la vista de siempre.
    encuadrar: () => {
      const t = taller.current
      encuadrarVisible(t, poseDeEncuadre(t, ultimas.current.ejeLargo))
    },

    // Todas las heridas de todas las capas: las profundas están debajo de la de la piel, así que la caja es casi la
    // misma, y con la piel ya cerrada queda la del músculo. Los puntos del trazo están en el mundo (`heridas.ts`).
    encuadrarLaHerida: () => {
      const t = taller.current
      const { camara, controles } = t
      if (!camara || !controles) return false
      const puntos: [number, number, number][] = []
      const normales: [number, number, number][] = []
      for (const lista of t.heridas.values()) {
        for (const h of lista) {
          for (const p of h.trazo.puntos) puntos.push([p.x, p.y, p.z])
          for (const n of h.trazo.normales) normales.push([n.x, n.y, n.z])
        }
      }
      const encuadre = encuadreDeLaHerida(
        puntos,
        normales,
        poseActual(camara, controles),
        { fovGrados: camara.fov, aspecto: camara.aspect },
        1 / (ultimas.current.milimetrosPorUnidad || 1000),
      )
      if (!encuadre) return false
      llevarLaCamaraAlEncuadre(t, encuadre)
      return true
    },

    encuadreActual: () => {
      const { camara, controles } = taller.current
      if (!camara || !controles) return null
      const pose = poseActual(camara, controles)
      return {
        direccion: pose.direccion,
        arriba: pose.arriba,
        centro: controles.target.toArray() as [number, number, number],
        distancia: camara.position.distanceTo(controles.target),
      }
    },

    marcoDelPano: (zona) => {
      const { render, camara, campo } = taller.current
      if (!render || !camara || !campo?.elPanoSeVe()) return null
      const caja = render.domElement.getBoundingClientRect()
      if (caja.width < 1 || caja.height < 1) return null
      const enPantalla = (x: number, y: number): (PuntoDelMarco & { altura: number }) | null => {
        const punto = campo.sobreElLecho(x, y)
        if (!punto) return null
        const altura = punto.z
        const p = punto.project(camara)
        // Detrás de la cámara la proyección sale reflejada y con la profundidad fuera de rango: ese punto no se dibuja.
        if (!(p.z > -1 && p.z < 1)) return null
        return { x: ((p.x + 1) / 2) * caja.width, y: ((1 - p.y) / 2) * caja.height, altura }
      }
      const asas = asasDelMarco(zona)
      return {
        caja: { izquierda: caja.left, arriba: caja.top, ancho: caja.width, alto: caja.height },
        contorno: contornoDeLaVentana(zona).map(([x, y]) => enPantalla(x, y)),
        asas: {
          xMin: enPantalla(...asas.xMin),
          xMax: enPantalla(...asas.xMax),
          yMin: enPantalla(...asas.yMin),
          yMax: enPantalla(...asas.yMax),
          centro: enPantalla(...asas.centro),
        },
      }
    },

    puntoDelCuerpo: (clienteX, clienteY, altura) => {
      const { render, camara, campo } = taller.current
      if (!render || !camara || !campo) return null
      const caja = render.domElement.getBoundingClientRect()
      if (caja.width < 1 || caja.height < 1) return null
      const rayo = new THREE.Raycaster()
      rayo.setFromCamera(new THREE.Vector2(((clienteX - caja.left) / caja.width) * 2 - 1, 1 - ((clienteY - caja.top) / caja.height) * 2), camara)
      const cruce = cruceConElPlano(rayo.ray.origin.toArray(), rayo.ray.direction.toArray(), altura)
      if (!cruce) return null
      // El campo cuelga de la escena sin girar: del punto de la escena al del cuerpo solo hay su corrimiento.
      const origen = campo.grupo.position
      return [cruce[0] - origen.x, cruce[1] - origen.y]
    },

    probarLaZonaDelPano: (zona) => {
      const { campo } = taller.current
      const delCaso = ultimas.current.campo
      if (!campo?.decubito() || !delCaso) return
      campo.ponerElPano(zona ? { ...delCaso.pano, zona } : delCaso.pano)
    },

    limitesDelPano: () => taller.current.campo?.limites() ?? null,

    escucharLosCuadros: (oyente, anchoDeseado) => {
      const t = taller.current
      const oyentes = (t.oyentesDelCuadro ??= new Map())
      oyentes.set(oyente, anchoDeseado ?? 0)
      t.nitidezParaGrabar?.(Math.max(...oyentes.values()) || null)
      t.pedirDibujo?.()
      return () => {
        oyentes.delete(oyente)
        // Solo si es el lienzo de ahora: el de antes de volver a montarse ya no dibuja, y su nitidez no es la de este.
        if (taller.current.oyentesDelCuadro === oyentes) {
          taller.current.nitidezParaGrabar?.(Math.max(0, ...oyentes.values()) || null)
        }
      }
    },

    sigueEscuchando: (oyente) => !!taller.current.oyentesDelCuadro?.has(oyente),

    irAlEncuadre: (encuadre, posicion, ms) => {
      const t = taller.current
      t.posicion = posicion ?? undefined
      // Cómo tiene que estar acostado para mirarlo desde ahí (P-014 E4). Manda de qué lado queda la cámara y no la
      // posición que declara el paso: un paso guardado con «Supino» y la vista llevada después a la espalda —orbitar
      // no borra la posición— dejaría el colchón entre la cámara y el paciente.
      const hasta = decubitoDeLaVista(encuadre.direccion, posicion ? decubitoDeLaPosicion(posicion) : (t.decubito ?? 'supino'))
      t.decubito = hasta
      if (t.darLaVuelta?.(hasta, encuadre)) return
      llevarLaCamaraAlEncuadre(t, encuadre, ms)
    },

    instantanea: () => {
      const t = taller.current
      let colocado = ''
      try {
        colocado = serializarLoColocado(t)
      } catch (error) {
        console.error('[simulador] no se pudo leer lo colocado:', error)
      }
      return { sesion: serializarSesion(t), colocado }
    },

    prepararLaVuelta: (instantanea) => {
      // Desde aquí este lienzo no guarda nada: lo siguiente es desmontarlo, y el último guardado —el del desmontaje—
      // pisaría lo que se deja para el lienzo nuevo.
      taller.current.sinGuardar = true
      const clave = ultimas.current.claveDeSesion
      if (!clave) return
      try {
        if (instantanea.sesion) sessionStorage.setItem(clave, instantanea.sesion)
        else sessionStorage.removeItem(clave)
        if (instantanea.colocado) sessionStorage.setItem(`${clave}:colocado`, instantanea.colocado)
        else sessionStorage.removeItem(`${clave}:colocado`)
      } catch {
        // Sin almacenamiento el lienzo nuevo empieza vacío: es lo único que se puede hacer.
      }
    },

    nodosDelModelo: () => {
      const nombres: string[] = []
      taller.current.raiz?.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && o.name && !esDeInterfazDelModelo(o)) nombres.push(o.name)
      })
      return nombres
    },

    datosDeLosNodos: () => (taller.current.raiz ? datosDeLosNodos(taller.current.raiz) : []),
  }))

  // ------------------------------------------------------------- montaje
  useEffect(() => {
    const contenedor = lienzo.current
    if (!contenedor) return
    // El aspecto que suelta el desmontaje es el de este montaje: la referencia no cambia, pero así se lee sin dudas.
    const aspectoDelMontaje = aspecto.current

    let vivo = true
    instalarElIndiceDeRayos()
    // Cuánto detalle pedir: el de siempre, y menos si el navegador ya le quitó el contexto a esta página (`calidadDelDibujo`). Con
    // `high-performance` se prefiere la tarjeta dedicada, que tiene más memoria que la integrada.
    const calidad = calidadDelDibujo(perdidasDeContexto)
    // El renderizador es lo único que se pierde con el contexto gráfico; la escena y todo lo puesto en ella viven en la memoria normal. Por eso es una variable:
    // si el navegador no devuelve el contexto, `reemplazarElRenderizador` pone otro y sigue con la misma escena, sin perder nada de lo hecho.
    let render = new THREE.WebGLRenderer({ antialias: calidad.suavizado, alpha: true, powerPreference: 'high-performance' })
    prepararElRenderizador(render, calidad)
    render.setPixelRatio(razonDePixeles(devicePixelRatio, contenedor.clientWidth, contenedor.clientHeight, calidad.razonMaxima))
    render.setSize(contenedor.clientWidth, contenedor.clientHeight)
    // Los manejadores de puntero cuelgan de esta superficie y no del lienzo, que cambia si hay que reemplazar el renderizador.
    const superficie = document.createElement('div')
    superficie.style.cssText = 'position:absolute;inset:0'
    contenedor.appendChild(superficie)
    superficie.appendChild(render.domElement)

    const escena = new THREE.Scene()
    const camara = new THREE.PerspectiveCamera(
      42,
      contenedor.clientWidth / Math.max(1, contenedor.clientHeight),
      0.01,
      100,
    )
    camara.position.set(0.4, 0.3, 1.2)

    const controles = new OrbitControls(camara, render.domElement)
    controles.enableDamping = true
    controles.dampingFactor = 0.08
    controles.target.set(0, 0, 0)
    controles.update()
    // Después de crear los controles y no antes: `OrbitControls` escribe su
    // propio `touch-action: none` al conectarse y pisaría el de aquí.
    render.domElement.style.touchAction = gestoTactil(ultimas.current.modo)

    // La luz del pabellón (D-226): la lámpara con su sombra, la satélite y la frontal. Se coloca sobre el modelo al cargarlo.
    const pabellon = montarElPabellon(escena, calidad)

    let sucio = true
    /** La tarjeta está haciendo los efectos de lo recién llegado: dibujar ahora sería esperarla (ver `compilarAntesDeDibujar`). */
    let compilando = false
    /** El hoyo que deja el instrumento en la piel (D-489). Con la prueba apagada nadie lo apoya, y no hace nada. */
    const tejido = crearTejidoEnLaEscena()
    const pedirDibujo = () => {
      sucio = true
    }
    /** La vista cambió y la escena no: se dibuja otra vez, pero la sombra de la lámpara, que cuelga del techo, es la misma. */
    let camaraMovida = false
    const alMoverLaCamara = () => {
      camaraMovida = true
    }
    controles.addEventListener('change', alMoverLaCamara)
    // El motor lleva la empuñadura hacia abajo en la pantalla (P-017 E8): al girar la cámara con la broca puesta, sin esto quedaba
    // apuntando a quien mira y del motor solo se veía la cabeza.
    // Lo mismo el mango del martillo sobre el impactador (P-017 E9).
    const reorientarElMotor = () => {
      taller.current.reposarElMotor?.()
      taller.current.reposarElArco?.()
      // Estos sí se mueven con la cámara, y su sombra con ellos.
      if (taller.current.motorDeLaBroca?.raiz.visible || taller.current.arcoEnElClavo?.raiz.visible) pedirDibujo()
    }
    controles.addEventListener('change', reorientarElMotor)

    // El contexto de WebGL (P-004 E2). El navegador puede quitárselo a la página —memoria de la tarjeta, cambio de
    // gráfica— y three.js, sin `preventDefault`, no lo deja volver: el lienzo quedaba en blanco para siempre. Con él, el
    // navegador lo devuelve solo y three.js vuelve a subir lo que haga falta en el siguiente dibujo; si no vuelve, la
    // consola ofrece montar el lienzo de nuevo (`controlDelContexto.ts`).
    let estadoDelContexto: EstadoDelContexto = CONTEXTO_VIVO
    const decirElContexto = (nuevo: EstadoDelContexto) => {
      estadoDelContexto = nuevo
      ultimas.current.alCambiarElContexto?.(nuevo)
    }
    // La tarjeta se lee una vez, con el contexto vivo: perdido, ya no se puede preguntar.
    const nombreDeLaTarjeta = (() => {
      try {
        const gl = render.getContext()
        const extension = gl.getExtension('WEBGL_debug_renderer_info')
        return extension ? String(gl.getParameter(extension.UNMASKED_RENDERER_WEBGL)) : 'desconocida'
      } catch {
        return 'desconocida'
      }
    })()
    /** Deja constancia de lo que había cuando se perdió el contexto (`diagnosticoDelLienzo.ts`): sin ella, la causa son sospechas. */
    const anotarLaPerdida = () => {
      try {
        let objetos = 0
        let vertices = 0
        escena.traverse((o) => {
          objetos += 1
          const posicion = (o as THREE.Mesh).isMesh ? (o as THREE.Mesh).geometry.getAttribute('position') : undefined
          if (posicion) vertices += posicion.count
        })
        const memoria = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory
        const tt = taller.current
        const registro: RegistroDeUnaPerdida = {
          cuando: new Date().toISOString(),
          tarjeta: nombreDeLaTarjeta,
          pixeles: { ancho: render.domElement.width, alto: render.domElement.height, razon: render.getPixelRatio() },
          geometrias: render.info.memory.geometries,
          texturas: render.info.memory.textures,
          programas: render.info.programs?.length ?? 0,
          objetos,
          verticesM: Math.round(vertices / 1e5) / 10,
          memoriaJsMb: memoria ? Math.round(memoria.usedJSHeapSize / 1048576) : null,
          carga: {
            tornillos: tt.implantes?.tornillos.size ?? 0,
            trozosDeInjerto: tt.injerto?.cuenta ?? 0,
            huellasDePeriostio: tt.periostio?.huellas.length ?? 0,
            clavo: !!tt.enclavado?.clavo,
            placa: !!tt.implantes?.placa,
          },
          perdidasEnEsteEquipo: perdidasDeContexto,
          pestana: document.visibilityState === 'visible' ? 'visible' : 'oculta',
        }
        guardarDiagnostico(registro)
        console.warn('[simulador] se perdió el contexto gráfico:', registro, causaProbable(registro))
      } catch {
        // el diagnóstico nunca debe impedir recuperar la vista
      }
    }
    // Se asigna más abajo, cuando existen el bucle y lo que depende del renderizador.
    let reemplazarElRenderizador: () => boolean = () => false
    let relojDelReemplazo = 0
    const alPerderElContexto = (evento: Event) => {
      evento.preventDefault()
      perdidasDeContexto += 1
      guardarLasPerdidas(perdidasDeContexto)
      anotarLaPerdida()
      decirElContexto(alPerderse(estadoDelContexto, performance.now()))
      // Unos segundos para que el navegador lo devuelva solo; si no, otro renderizador con la misma escena: lo hecho no se pierde.
      window.clearTimeout(relojDelReemplazo)
      relojDelReemplazo = window.setTimeout(() => {
        if (vivo && estadoDelContexto.fase === 'perdido') reemplazarElRenderizador()
      }, ESPERA_ANTES_DE_REEMPLAZAR_EL_RENDERIZADOR_MS)
    }
    const alRecuperarElContexto = () => {
      decirElContexto(alRestaurarse(estadoDelContexto, performance.now()))
      // La imagen de la fluoroscopia y su toma eran del contexto de antes: se hacen olvidar para que la próxima se repita.
      reiniciarLaFluoroscopia(taller.current.fluoroscopia)
      rehacerLaSala(render)
      sucio = true
    }
    const escucharElContexto = (lienzoNuevo: HTMLCanvasElement) => {
      lienzoNuevo.addEventListener('webglcontextlost', alPerderElContexto)
      lienzoNuevo.addEventListener('webglcontextrestored', alRecuperarElContexto)
    }
    escucharElContexto(render.domElement)

    // La sala del pabellón que reflejan el instrumental y las placas (ver `aplicarEntorno`) y, flojita, todo lo demás.
    let pmrem = new THREE.PMREMGenerator(render)
    let entorno = crearEntornoDePabellon(pmrem)
    ponerLaSala(escena, entorno)
    // La oclusión ambiental, solo con la calidad entera: tras perder el contexto una vez se deja de calcular (`calidadDelDibujo`).
    let oclusion: Oclusion | null = calidad.oclusion ? crearOclusion(escena, camara) : null
    oclusion?.tamano(render.domElement.width, render.domElement.height)
    /**
     * La sala de reflejos es una textura de la tarjeta: con el contexto se pierde, tanto si el navegador lo devuelve como si hay que poner otro renderizador.
     * Se vuelve a dibujar con `r` y se les pone a los materiales que llevaban la de antes (instrumentos, placa, tornillos).
     */
    const rehacerLaSala = (r: THREE.WebGLRenderer) => {
      const entornoViejo = entorno
      pmrem = new THREE.PMREMGenerator(r)
      entorno = crearEntornoDePabellon(pmrem)
      ponerLaSala(escena, entorno)
      taller.current.entorno = entorno
      taller.current.arsenalera?.ponerElEntorno(entorno)
      escena.traverse((o) => {
        const m = o as THREE.Mesh
        if (!m.isMesh) return
        for (const material of Array.isArray(m.material) ? m.material : [m.material]) {
          const conReflejo = material as THREE.MeshStandardMaterial
          if (conReflejo.envMap === entornoViejo) {
            conReflejo.envMap = entorno
            conReflejo.needsUpdate = true
          }
        }
      })
    }

    taller.current = {
      ...taller.current,
      entorno,
      render,
      escena,
      camara,
      controles,
      pedirDibujo,
      puntosDelTrazo: [],
      materialesOriginales: new Map(),
      rolesAplicados: new Map(),
      normalesDelTrazo: [],
      heridas: new Map(),
      agujeros: [],
    }

    // La etiqueta que flota sobre el lienzo: ángulo de la broca, apertura de la
    // herida, profundidad. Es un elemento propio y se escribe directamente, sin
    // pasar por el estado de React: cambia en cada movimiento del puntero y
    // repintar la consola entera por eso es lo que ya se evitó con el trazo.
    const lectura = document.createElement('div')
    lectura.className = 'consola-lienzo-lectura'
    lectura.hidden = true
    contenedor.appendChild(lectura)
    taller.current.decir = (texto) => {
      lectura.textContent = texto
      lectura.hidden = texto === ''
    }

    // --- carga del modelo ---------------------------------------------------
    // --- la sesión: lo cortado y cosido sobrevive a recargar -------------------------------------------
    const claveActual = () => ultimas.current.claveDeSesion
    let ultimoGuardado = ''
    const guardarSesion = () => {
      const clave = claveActual()
      if (!clave || taller.current.sinGuardar) return
      const texto = serializarSesion(taller.current)
      if (texto === ultimoGuardado) return
      ultimoGuardado = texto
      try {
        if (texto) sessionStorage.setItem(clave, texto)
        else sessionStorage.removeItem(clave)
      } catch {
        // Sin almacenamiento (navegación privada, cuota): el caso sigue funcionando, solo no se recuerda.
      }
    }
    const restaurarSesion = () => {
      const clave = claveActual()
      if (!clave) return
      let guardado: SesionGuardada | null = null
      try {
        const crudo = sessionStorage.getItem(clave)
        guardado = crudo ? (JSON.parse(crudo) as SesionGuardada) : null
      } catch {
        guardado = null
      }
      if (!guardado || (guardado.v !== 1 && guardado.v !== 2 && guardado.v !== 3)) return
      const t = taller.current
      const mmPorUnidad = ultimas.current.milimetrosPorUnidad || 1000
      // Los cortes, en el mismo orden en que se hicieron: así la lista de heridas queda igual que estaba.
      for (const corte of guardado.cortes ?? []) {
        t.puntosDelTrazo = corte.puntos.map(([x, y, z]) => ({ x, y, z }))
        t.normalesDelTrazo = corte.normales.map(([x, y, z]) => ({ x, y, z }))
        aplicarElCorte(corte.plano, { desdeLaSesion: true, id: corte.id, quemado: corte.quemado, nace: corte.nace })
      }
      t.puntosDelTrazo = []
      t.normalesDelTrazo = []
      dibujarTrazo(t)
      const heridas = todasLasHeridas(t)
      heridas.forEach((h, i) => {
        const a = guardado!.apertura?.[i]
        if (a) abrirCapa(h, a.mas, a.menos)
      })
      if (guardado.aperturaAntesDeCoser && heridas.length > 0) {
        t.aperturaAntesDeCoser = new Map()
        guardado.aperturaAntesDeCoser.forEach((a, i) => {
          if (a && heridas[i]) t.aperturaAntesDeCoser!.set(heridas[i], { mas: a.mas, menos: a.menos })
        })
      }
      // Separadores, pinzas, pinzas de reducción y músculos retraídos (sesión v3): lo que se había puesto sobre la herida.
      restaurarLoPuesto(t, ultimas.current, guardado)
      if (heridas.length > 0) ultimas.current.alHerir?.(estadoDeLasHeridas(t, mmPorUnidad))
      const hilo = guardado.sutura
      if (hilo && t.escena && hilo.puntos.length > 0) {
        const sutura = crearSutura(t.escena, hilo.hilo)
        sutura.tension = hilo.tension
        sutura.tensiones = hilo.tensiones ?? {}
        sutura.puntos = hilo.puntos.map((q) => ({
          punto: q.base,
          base: q.base,
          normal: q.normal,
          lado: q.lado,
          nuevaLinea: q.nuevaLinea,
          plano: q.plano,
          hilo: q.hilo,
          asistida: q.asistida,
          // La pinza del reparo no se guarda: vuelve con los cabos largos y libres, para tomarlos otra vez o cortarlos.
          cabos: q.cabos === 'reparo' ? 'largo' : q.cabos,
          ref:
            q.ref && heridas[q.ref.herida]
              ? { ...q.ref, malla: heridas[q.ref.herida].malla.uuid }
              : undefined,
        }))
        // El plano en que se cosía no se guarda: es el de la última puntada, como al deshacer una. Sin esto la sesión volvía
        // con el de la piel, y la tensión guardada —la de la fascia recién cerrada— se juzgaba contra una piel sin puntadas:
        // al recargar salía «Ninguna puntada cruza la herida» sobre una fascia bien cerrada (P-013, pedido 16).
        if (t.cierrePorPlanos) {
          sutura.planoActivo = sutura.puntos[sutura.puntos.length - 1].plano ?? 'piel'
          sutura.tension = sutura.tensiones[sutura.planoActivo] ?? sutura.tension
        }
        t.sutura = sutura
        refrescarSutura(t, mmPorUnidad, ultimas.current.alCoser, null, ultimas.current.alHerir)
      }
      t.pedirDibujo?.()
    }
    // Cada medio segundo se mira si algo cambió; es más barato y más seguro que acordarse de guardar en cada
    // sitio que corta, abre, cose o tira del hilo.
    // Lo colocado sobre el hueso (placa, tornillos, clavo, injertos…) se guarda aparte, con la misma clave y el mismo ritmo (`sesionDeLoColocado.ts`). Mientras se restaura no se
    // guarda: la escena todavía está a medias y lo guardado se pisaría con menos de lo que había.
    const claveDeLoColocado = () => {
      const clave = claveActual()
      return clave ? `${clave}:colocado` : null
    }
    let ultimoColocado = ''
    let restaurandoLoColocado = false
    const guardarLoColocado = () => {
      const clave = claveDeLoColocado()
      if (!clave || restaurandoLoColocado) return
      if (taller.current.sinGuardar) return
      let texto = ''
      try {
        texto = serializarLoColocado(taller.current)
      } catch (error) {
        console.error('[simulador] no se pudo guardar lo colocado:', error)
        return
      }
      if (texto === ultimoColocado) return
      ultimoColocado = texto
      try {
        if (texto) sessionStorage.setItem(clave, texto)
        else sessionStorage.removeItem(clave)
      } catch {
        // Sin almacenamiento o sin cuota: se sigue sin guardar, la escena no se ve afectada.
      }
    }
    // Lo que hay en el paciente cambió (P-009): se le dice a la consola, que lo apila para «Deshacer». Con el puntero
    // suelto y con la escena ya devuelta: lo que hay mientras se arrastra o mientras se restaura es un estado a medias.
    let escenaLista = false
    let punteroAbajo = false
    let ultimaEscena: string | null = null
    const alBajarElPuntero = (evento: PointerEvent) => {
      punteroAbajo = true
      // Con el botón derecho se gira la vista: ahí no hay nadie apretando la piel.
      if (evento.button === 0) tejido.apretar(true)
    }
    const alSoltarElPuntero = () => {
      punteroAbajo = false
      tejido.apretar(false)
    }
    superficie.addEventListener('pointerdown', alBajarElPuntero, true)
    window.addEventListener('pointerup', alSoltarElPuntero, true)
    window.addEventListener('pointercancel', alSoltarElPuntero, true)
    const avisarDeLaEscena = () => {
      const avisar = ultimas.current.alCambiarLaEscena
      if (!avisar || !escenaLista || punteroAbajo || restaurandoLoColocado || taller.current.sinGuardar) return
      const escena = `${ultimoGuardado}\u0000${ultimoColocado}`
      if (escena === ultimaEscena) return
      ultimaEscena = escena
      avisar({ sesion: ultimoGuardado, colocado: ultimoColocado })
    }
    const reloj = window.setInterval(() => {
      guardarSesion()
      guardarLoColocado()
      avisarDeLaEscena()
    }, 600)

    /** Después de restaurar, la consola se entera de lo que volvió: su panel no sabe nada de lo que pasó antes de recargar. */
    const avisarLoRestaurado = () => {
      const tt = taller.current
      const u = ultimas.current
      const f = tt.fragmento
      const origen = tt.origenDelFragmento
      if (f && origen) {
        // La consola recalcula desplazamiento, angulación y diástasis con el fragmento donde quedó.
        u.alMoverFragmento?.(desplazamientoDesde(origen.posicion, f.position), {
          x: grados(f.rotation.x - origen.rotacion.x),
          y: grados(f.rotation.y - origen.rotacion.y),
          z: grados(f.rotation.z - origen.rotacion.z),
        })
      }
      u.alFijar?.(estadoDeLaFijacion(tt))
      if (tt.alambres && tt.alambres.length > 0) u.alCambiarLosAlambres?.(resumenDeLosAlambres(tt.alambres))
      if (tt.periostio && tt.periostio.huellas.length > 0) u.alCambiarElPeriostio?.(estadoDelPeriostio(tt.periostio, 0))
      if (tt.enclavado) {
        u.alCambiarElEnclavado?.(estadoDelEnclavado(tt.enclavado, u.medidasDelFoco ?? null, u.clavoPrevistoMm ?? null))
        tt.reposarElArco?.()
      }
      u.alCambiarElInjerto?.(lecturaDelInjerto())
      u.alCambiarElLimitador?.(tt.limitadorNm ?? null)
      const tray = tt.trayectoriaDelTornillo
      if (tray) {
        u.alCambiarLaTrayectoria?.({
          fase: 'lista',
          largoMm: tray.largoMm,
          anguloConElEje: tray.anguloConElEje,
          etapa: siguienteDeLaSecuencia(tray.estado, !!tray.atornillada),
        })
      }
      // Lo de P-018 U6: la plantilla vuelve al panel; la guía, a marcar su agujero; y con el drenaje se vuelve a medir el cierre, que
      // deja sin contar la franja junto al tubo y se midió al reponer la sutura, cuando el drenaje todavía no estaba.
      if (tt.plantilla) u.alCambiarLaPlantilla?.(estadoDeLaPlantilla(tt.plantilla))
      if (tt.guiaEnElAgujero) tt.marcarElPuntoDeBrocado?.(tt.guiaEnElAgujero.indice)
      if (tt.drenaje && tt.sutura) refrescarSutura(tt, u.milimetrosPorUnidad || 1000, u.alCoser, null, u.alHerir)
      tt.decir?.(u.avisoAlRecuperar ?? 'Se recuperó lo que había puesto en el paciente.')
      tt.pedirDibujo?.()
    }
    const restaurarLoGuardado = async () => {
      const clave = claveDeLoColocado()
      if (!clave) return
      let texto: string | null = null
      try {
        texto = sessionStorage.getItem(clave)
      } catch {
        texto = null
      }
      if (!texto) return
      ultimoColocado = texto
      restaurandoLoColocado = true
      try {
        const hubo = await restaurarLoColocado(texto, {
          t: taller.current,
          milimetrosPorUnidad: ultimas.current.milimetrosPorUnidad || 1000,
          ejeLargo: ultimas.current.ejeLargo,
          huesos: () => mallasDeHueso(),
          vivo: () => vivo,
        })
        if (hubo && vivo) avisarLoRestaurado()
      } catch (error) {
        console.error('[simulador] no se pudo restaurar lo colocado:', error)
      } finally {
        restaurandoLoColocado = false
      }
    }

    /**
     * Con los decodificadores de compresión puestos.
     *
     * Sin ellos, un `.glb` exportado con «Comprimir» desde Blender —que es lo
     * que la guía del traumatólogo le pide hacer en cuanto el archivo pasa de
     * unos pocos MB, y lo que hace falta para que una pierna entera quepa bajo
     * el techo de 20 MB— no se abre. Y no se abre **en silencio**: el lienzo se
     * queda vacío, la cámara encuadra la nada y no hay ningún mensaje.
     *
     * El decodificador se sirve desde la propia plataforma y no desde un CDN:
     * atarlo a que el hospital deje salir a otro dominio convierte un cortafuegos
     * en un modelo que no carga. La ruta pasa por `ruta()` porque se escribe a
     * mano, y bajo un prefijo saldría sin él.
     */
    const draco = new DRACOLoader()
    draco.setDecoderPath(ruta('/draco/'))

    const cargador = new GLTFLoader()
    cargador.setDRACOLoader(draco)
    cargador.setMeshoptDecoder(MeshoptDecoder)

    // --- el campo quirúrgico (P-014) -----------------------------------------------------------------
    // El colchón, la sábana y el paño. Nace vacío: no hay nada que pedir hasta que el modelo diga dónde está en el
    // cuerpo, y un modelo que no salió del atlas no lo dice nunca.
    const campo = crearElCampo({
      escena,
      cargador,
      // Con la calidad más baja —la de un equipo que ya perdió el contexto gráfico dos veces— la tela va lisa: sus
      // mapas son decenas de megabytes de tarjeta, y la memoria es justo lo que a ese equipo le falta.
      conTexturas: calidad.sombras,
      sombras: calidad.sombras,
      anisotropia: render.capabilities.getMaxAnisotropy(),
      pedirDibujo,
      alFallar: (motivo) => {
        console.warn('[simulador] el campo quirúrgico no se pudo montar:', motivo)
        ultimas.current.alGesto?.('No se pudo cargar el colchón y el paño: el caso sigue sin ellos.', 'atencion')
      },
    })
    taller.current.campo = campo
    /** La caja del modelo recién cargado: sobre ella cuelga la lámpara. */
    let cajaDelModelo: THREE.Box3 | null = null

    // --- la sala alrededor de la camilla: la mesa de la arsenalera, la base de la camilla y el suelo -----------------
    const arsenalera = crearLaMesaEnLaEscena({
      cargador,
      sombras: calidad.sombras,
      pedirDibujo,
      alFallar: (motivo) => console.warn('[simulador] la mesa de la arsenalera no se pudo montar:', motivo),
    })
    arsenalera.ponerElEntorno(entorno)
    arsenalera.ponerLaPersona(ultimas.current.conArsenalera !== false)
    taller.current.recintoPermitido = calidad.recinto
    arsenalera.ponerElPabellon(calidad.recinto && ultimas.current.conPabellon !== false)
    taller.current.arsenalera = arsenalera
    /** El giro del último sitio fijo: «Libre» arrastra la mesa sin girarla. */
    let giroDelUltimoSitio: number | undefined
    /**
     * La mesa, a su sitio. Solo hay mesa con camilla: sin colchón no hay suelo ni sala, y una mesa de pabellón junto a
     * un hueso suelto en el aire no tiene a qué estar al lado.
     */
    const colocarLaArsenaleraDeAhora = (ms?: number) => {
      const decubito = campo.decubito()
      const colchon = campo.colchon()
      if (!decubito || !colchon) return
      arsenalera.montar(colchon)
      // A la altura de lo que se opera: el centro de lo que se ve del modelo, a lo largo del colchón.
      colchon.updateWorldMatrix(true, false)
      const zona = cajaDelModelo && !cajaDelModelo.isEmpty() ? colchon.worldToLocal(cajaDelModelo.getCenter(new THREE.Vector3())).z : 0.5
      const u = ultimas.current
      // «Libre» sin un punto guardado deja la mesa donde está: elegirlo es decir «ahora la muevo yo», no mandarla a otro sitio.
      const ahora = arsenalera.colocacion()
      const libre = u.puntoLibreDeLaMesa ?? (ahora ? { x: ahora.x, z: ahora.z } : null)
      const sitio = colocarLaMesa(u.lugarDeLaMesa, { decubito, zDeLaZona: zona, libre, giroAnterior: giroDelUltimoSitio })
      if (u.lugarDeLaMesa !== 'libre') giroDelUltimoSitio = sitio.giro
      arsenalera.colocar(sitio, ms)
      const color = COLORES_DEL_PANO.find((c) => c.valor === u.campo?.pano.color) ?? COLORES_DEL_PANO[0]
      arsenalera.colorDeLaFunda(color.tela)
    }
    taller.current.colocarLaArsenalera = colocarLaArsenaleraDeAhora
    /** Lo que el lienzo corrió el modelo para centrarlo: con el centro que dice el archivo, da dónde cae el cuerpo en la escena. */
    let corridoAlCentrar: THREE.Vector3 | null = null
    /**
     * La lámpara, donde toca. Con el paciente acostado cuelga sobre la camilla y no «hacia +Y», que era hacia su
     * cabeza: boca abajo quedaba detrás del colchón, y con las sombras encendidas el paciente entero a oscuras.
     */
    const iluminar = () => {
      if (!cajaDelModelo) return
      const arriba = campo.arriba()
      const cabeza = campo.cabeza()
      pabellon.colocar(cajaDelModelo, arriba && cabeza ? { arriba, cabeza } : undefined)
    }
    const avisarDelCampo = () => {
      const decubito = campo.decubito()
      ultimas.current.alCambiarElCampo?.({ hay: decubito !== null, decubito, zona: campo.zona(), zonaAutomatica: campo.zonaAutomatica() })
    }
    /**
     * Lo que **envuelve** lo recortado en vez de ser parte de ello: la piel y las fascias. Es la misma pregunta que
     * se hace el exportador para centrar el archivo (`esEnvoltura`, en `exportarAtlas.ts`), con los mismos datos, que
     * viajan en los `extras` de cada nodo: la caja de lo que queda es la que él centró, y de ella sale la ventana.
     */
    const envuelve = (o: THREE.Object3D): boolean => {
      const rol = (o.userData.rol as string | undefined) ?? taller.current.rolesAplicados.get(o.name)
      const sistema = o.userData.sistema as unknown
      return rol === 'piel' || rol === 'fascia' || (typeof sistema === 'string' && esSistemaDeFascia(sistema))
    }
    const acostarAlPaciente = () => {
      const raiz = taller.current.raiz
      if (!raiz || !corridoAlCentrar) return
      const u = ultimas.current
      const delCaso = u.campo
      // El archivo manda sobre la nota: lo dice con todos sus decimales y no depende de que nadie haya tocado el texto.
      const enElCuerpo = delCaso && !delCaso.pano.apagado ? (centroDesdeElArchivo(raiz.userData) ?? delCaso.centroEnElCuerpo) : null
      // El colchón está hecho a la medida del cuerpo del atlas: en metros, de pie sobre el eje Y. Un modelo en otra
      // unidad o con otro eje largo no es ese cuerpo, y acostarlo sería ponerle un colchón del tamaño de un edificio.
      const esDelAtlas = u.ejeLargo === 'y' && Math.abs((u.milimetrosPorUnidad || 1000) - 1000) < 1
      if (!delCaso || !enElCuerpo || !esDelAtlas || !cabeEnElCuerpo(enElCuerpo)) {
        if (campo.decubito()) {
          campo.retirar()
          iluminar()
        }
        // Se avisa también cuando no había campo que retirar. La pestaña «Paño» del editor espera esta noticia para
        // saber si el modelo lo lleva, y con uno que no salió del atlas no llegaba nunca: se quedaba en «Cargando
        // el modelo…» con el modelo delante.
        avisarDelCampo()
        return
      }
      if (campo.decubito()) {
        // Ya está acostado: lo que cambió es el paño —el autor movió la ventana o eligió otro color—.
        campo.ponerElPano(delCaso.pano)
        // La funda de la mesa es del mismo juego que el paño.
        colocarLaArsenaleraDeAhora()
        avisarDelCampo()
        return
      }
      const delCuerpoALaEscena = new THREE.Vector3(...enElCuerpo).add(corridoAlCentrar).negate()
      raiz.updateMatrixWorld(true)
      const deLoRecortado = new THREE.Box3()
      raiz.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && !esDeInterfazDelModelo(o) && !envuelve(o)) deLoRecortado.expandByObject(o)
      })
      void campo.acostar({ delCuerpoALaEscena, caja: deLoRecortado, decubito: taller.current.decubito ?? 'supino', pano: delCaso.pano }).then(async (acostado) => {
        if (!vivo) return
        if (!acostado) {
          // No se pudo montar —faltó un archivo— o se pidió otra cosa mientras llegaba. Quien espera tiene que saberlo.
          avisarDelCampo()
          return
        }
        // Mientras llegaba pudo cambiar todo: el caso apagó el paño, el residente lo quitó, o el paso pide al paciente
        // boca abajo. Se mira otra vez lo de ahora, no lo de cuando se pidió.
        const ahora = ultimas.current.campo
        if (!ahora || ahora.pano.apagado) {
          campo.retirar()
          return
        }
        campo.ponerElPano(ahora.pano)
        campo.mostrarElPano(ultimas.current.panoALaVista)
        const querido = taller.current.decubito ?? 'supino'
        if (querido !== campo.decubito() && (await campo.preparar(querido)) && vivo) campo.ponerElDecubito(querido)
        if (!vivo) return
        iluminar()
        // Con el paciente ya en la camilla, la mesa aparece en su sitio, sin deslizarse desde ninguna parte.
        colocarLaArsenaleraDeAhora(0)
        avisarDelCampo()
        pedirDibujo()
        // El otro decúbito se trae con calma, para que la primera vuelta no tenga que esperarlo. Con calma son quince
        // segundos (D-486): a los dos y medio competía por la conexión y por el procesador justo cuando se empieza a mirar
        // al paciente, y casi nadie le da la vuelta en el primer minuto.
        window.setTimeout(() => {
          if (vivo && campo.decubito()) void campo.preparar(campo.decubito() === 'supino' ? 'prono' : 'supino')
        }, ESPERA_DEL_OTRO_DECUBITO_MS)
      })
    }
    taller.current.acostarAlPaciente = acostarAlPaciente

    /** Lo más que se aleja de su eje de giro lo que se ve del modelo: lo que el colchón tiene que dejar pasar cuando rueda. */
    const radioDeGiro = (pivote: THREE.Vector3, eje: THREE.Vector3): number => {
      const raiz = taller.current.raiz
      if (!raiz) return 0
      const caja = new THREE.Box3()
      raiz.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && o.visible && !esDeInterfazDelModelo(o)) caja.expandByObject(o)
      })
      if (caja.isEmpty()) return 0
      const esquina = new THREE.Vector3()
      let radio = 0
      for (let k = 0; k < 8; k++) {
        esquina.set(k & 1 ? caja.max.x : caja.min.x, k & 2 ? caja.max.y : caja.min.y, k & 4 ? caja.max.z : caja.min.z).sub(pivote)
        radio = Math.max(radio, esquina.addScaledVector(eje, -esquina.dot(eje)).length())
      }
      return radio
    }
    /** La vuelta que se está dando: a qué decúbito va. Otra orden de la cámara la da por terminada. */
    let vuelta: { hasta: Decubito; controlesActivos: boolean } | null = null
    const terminarLaVuelta = () => {
      if (!vuelta) return
      const { hasta, controlesActivos } = vuelta
      vuelta = null
      campo.ponerElDecubito(hasta)
      if (controlesActivos) controles.enabled = true
      iluminar()
      // Boca abajo, la derecha del paciente está al otro lado del colchón: la arsenalera lleva la mesa adonde se le pidió.
      colocarLaArsenaleraDeAhora()
      avisarDelCampo()
      pedirDibujo()
    }
    /**
     * Le da la vuelta al paciente sobre la camilla (P-014 E4).
     *
     * En el simulador se mueve la vista y no el modelo (`posicionDelPaciente.ts`): «Prono» lleva la cámara al otro
     * lado. Con un colchón eso solo ya no vale —quedaría entre la cámara y el paciente—, así que el colchón da la
     * misma media vuelta que la cámara, alrededor del eje largo del paciente. En la pantalla el colchón no se mueve
     * y el que rueda es el paciente: lo que se ve en un pabellón. Lo que hay puesto sobre él —separadores, placa,
     * hilo— no se entera, porque el modelo sigue sin moverse.
     */
    taller.current.darLaVuelta = (hasta, destino) => {
      // Una vuelta a medias se da por hecha antes de mirar nada: lo que sigue parte de dónde iba a quedar.
      terminarLaVuelta()
      const desde = campo.decubito()
      if (!desde || desde === hasta) return false
      const t = taller.current
      const turno = (t.turnoDeLaCamara ?? 0) + 1
      t.turnoDeLaCamara = turno
      const estaVuelta = { hasta, controlesActivos: controles.enabled }
      vuelta = estaVuelta
      // Mientras rueda no se orbita: el arrastre y la vuelta se pelearían por la cámara.
      controles.enabled = false
      const llegada = new THREE.Vector3(...destino.centro)
      void campo.preparar(hasta).then((listo) => {
        if (!vivo || vuelta !== estaVuelta) return
        if (t.turnoDeLaCamara !== turno || !listo) {
          // Otra orden se llevó la cámara, o el otro decúbito no llegó: el colchón va a su sitio sin más.
          terminarLaVuelta()
          if (t.turnoDeLaCamara === turno) ponerLaPose(camara, controles, llegada, destino.distancia, destino)
          return
        }
        const salida: VistaDeLaCamara = {
          centro: controles.target.toArray() as Vec3,
          ...poseActual(camara, controles),
          distancia: camara.position.distanceTo(controles.target),
        }
        const eje = ejesDelPaciente(ultimas.current.ejeLargo).hueso
        const ejeEnLaEscena = new THREE.Vector3(...eje)
        const despeje = despejeParaGirar(radioDeGiro(llegada, ejeEnLaEscena), campo.alturaSobreElColchon(llegada) ?? 0)
        // Boca abajo se rueda hacia un lado y boca arriba se vuelve por el mismo: nadie da la vuelta entera.
        const sentido = hasta === 'prono' ? 1 : -1
        const direccion = new THREE.Vector3()
        const inicio = performance.now()
        const cuadro = (ahora: number) => {
          if (!vivo || vuelta !== estaVuelta) return
          if (t.turnoDeLaCamara !== turno) {
            terminarLaVuelta()
            return
          }
          const k = Math.min(1, (ahora - inicio) / DURACION_DE_LA_VUELTA_MS)
          if (k >= 1) {
            terminarLaVuelta()
            ponerLaPose(camara, controles, llegada, destino.distancia, destino)
            pedirDibujo()
            return
          }
          campo.enLaVuelta(k, hasta, llegada, ejeEnLaEscena, despeje, sentido)
          const vista = camaraAlDarLaVuelta(k, salida, destino, destino.centro, eje, sentido)
          controles.target.set(...vista.centro)
          camara.up.set(...vista.arriba)
          camara.position.copy(controles.target).addScaledVector(direccion.set(...vista.direccion), vista.distancia)
          camara.lookAt(controles.target)
          sincronizarElArriba(controles, camara)
          // La lámpara es del pabellón y no del paciente: se queda sobre la camilla mientras él rueda.
          iluminar()
          pedirDibujo()
          requestAnimationFrame(cuadro)
        }
        requestAnimationFrame(cuadro)
      })
      return true
    }

    /**
     * Compila los efectos de lo recién llegado sin parar la página (D-486). Al dibujar algo por primera vez three le pide a la
     * tarjeta el efecto ya hecho, y se queda esperándolo: con la piel, el músculo y el hueso eran décimas de segundo, o
     * segundos en un equipo lento, con todo congelado. Aquí se encargan todos a la vez, la tarjeta los hace en paralelo y
     * mientras tanto no se dibuja. El tope es por si alguno no contesta: más vale una pausa que un lienzo vacío.
     */
    const compilarAntesDeDibujar = (que: THREE.Object3D) => {
      compilando = true
      const seguir = () => {
        compilando = false
        pedirDibujo()
      }
      const tope = new Promise((listo) => setTimeout(listo, TOPE_DE_LA_COMPILACION_MS))
      Promise.race([render.compileAsync(que, camara, escena), tope]).then(seguir, seguir)
    }

    cargarElArchivo(
      cargador,
      url,
      (gltf) => {
        if (!vivo) return
        const raiz = gltf.scene

        // Se centra y se normaliza el tamaño, igual que hace el visor de las
        // fichas: una malla segmentada viene con las coordenadas del estudio y
        // en la unidad que tuviera el escáner.
        const caja = new THREE.Box3().setFromObject(raiz)
        const centro = caja.getCenter(new THREE.Vector3())
        raiz.position.sub(centro)
        corridoAlCentrar = centro.clone()

        escena.add(raiz)
        taller.current.raiz = raiz
        // Antes de buscar nada por nombre: si el modelo se exportó de nuevo o el cargador saneó los nombres, las piezas del caso se reconocen igual.
        renombrarSegunElCaso(raiz, ultimas.current.piezas)
        // Y antes de mover nada: las posiciones reducidas del caso se guardan contra la pose del archivo (P-008 E5).
        registrarPosesDelArchivo(raiz)
        taller.current.fragmento = buscarFragmento(raiz, ultimas.current.piezas)
        const f = taller.current.fragmento
        taller.current.origenDelFragmento = f
          ? { posicion: f.position.clone(), rotacion: f.rotation.clone() }
          : undefined
        aplicarPosicionesReducidas(taller.current, ultimas.current.piezas)
        aplicarPiezas(taller.current, ultimas.current.piezas)
        // Antes de devolver lo de la sesión: las heridas y el vello se rehacen sobre la piel ya vestida.
        const milimetros = ultimas.current.milimetrosPorUnidad || 1000
        vestirElModelo(aspecto.current, raiz, (nombre) => taller.current.rolesAplicados.get(nombre), milimetros)
        cajaDelModelo = new THREE.Box3().setFromObject(raiz)
        iluminar()
        // El colchón y el paño llegan después, cuando llegan: el modelo se puede mirar y operar mientras tanto.
        acostarAlPaciente()
        oclusion?.escala(milimetros)
        sincronizarAyudas(taller.current, ultimas.current.fluoroscopia, ultimas.current.ayudas)

        // El encuadre va DESPUÉS de avisar, y el orden no es un detalle. Quien
        // escucha es la consola, que en ese momento apaga las capas que no
        // tocan y desplaza el fragmento. Encuadrando antes, la cámara apuntaba
        // al centro de la piel y del hueso sin desplazar, es decir a un sitio
        // donde ya no había nada: el modelo se veía, pero el cursor no
        // encontraba superficie porque el rayo pasaba de largo.
        ultimas.current.alCargar?.()
        // Las piezas que el caso no declara las pone el modelo (D-176): la consola las suma al leer sus nodos en `alCargar`,
        // pero eso es estado de React y llega en el pintado siguiente, después de estas líneas. En un caso sin piezas
        // declaradas, lo guardado en la pestaña se restauraba con la lista vacía: el corte no encontraba piel, la herida no
        // volvía, y con ella tampoco el drenaje ni lo que se cosió encima (P-018 U6). Se suman aquí, como lo hará la
        // consola, y su pintado las vuelve a poner iguales. Solo si hay sesión que restaurar.
        if (claveActual()) {
          const conLasDelModelo = piezasConLasDelModelo(ultimas.current.piezas, datosDeLosNodos(raiz))
          if (conLasDelModelo.length !== ultimas.current.piezas.length) {
            ultimas.current = { ...ultimas.current, piezas: conLasDelModelo }
            taller.current.cierrePorPlanos = conLasDelModelo.some((p) => p.rol === 'fascia')
            // Y se visten ahora, no en el efecto de las piezas del pintado siguiente: la piel solo se puede marcar por la
            // cara de dentro mientras no tenga cortes (`marcarLaCaraDeDentro`), y `restaurarSesion` los devuelve en la
            // línea de abajo. Vestida después, la piel recargada no sabía cuál era su cara de dentro y no se abultaba sobre
            // la placa: «Seguir donde lo dejó», «Deshacer» y «Repetir este paso» la dejaban plana (P-019 E1).
            aplicarPiezas(taller.current, conLasDelModelo)
            vestirElModelo(aspecto.current, raiz, (nombre) => taller.current.rolesAplicados.get(nombre), milimetros)
          }
        }
        // Después de avisar a la consola, que en `alCargar` se pone a cero: lo recuperado de la sesión se avisa
        // a continuación y es lo que se queda.
        restaurarSesion()
        // Lo colocado sobre el hueso vuelve después de lo cortado: la placa se asienta sobre el hueso ya en su sitio.
        void restaurarLoGuardado().finally(() => {
          escenaLista = true
        })
        // Con la pose de la posición que la consola acaba de pedir en `alCargar`, si pidió alguna. Antes se abría
        // siempre de frente: un caso cuyo primer paso declara «Prono» quedaba con el botón marcado y la vista de pie,
        // y con colchón eso es mirar al paciente a través de él.
        encuadrarVisible(taller.current, poseDeEncuadre(taller.current, ultimas.current.ejeLargo))
        sucio = true
        compilarAntesDeDibujar(raiz)
        encargarElIndice(raiz)
      },
      (error) => {
        // Un fallo de carga tiene que verse. El comentario que había aquí decía
        // que «el componente de arriba ya avisa», y era falso: arriba solo se
        // avisa cuando el caso no declara ningún modelo. Si el archivo existe y
        // no se puede leer —comprimido sin decodificador, cortado a medias, un
        // permiso— el residente veía un lienzo vacío y nada más.
        if (!vivo) return
        const detalle = error instanceof Error ? error.message : String(error)
        ultimas.current.alFallar?.(
          `No se pudo abrir el modelo. ${detalle || 'El archivo no se pudo leer.'}`,
        )
      },
    )

    // --- interacción --------------------------------------------------------
    const rayo = new THREE.Raycaster()
    const puntero = new THREE.Vector2()
    let arrastrando = false
    /** El trozo de hueso que se arrastra en modo Mover. */
    let piezaAgarrada: THREE.Object3D | null = null
    let planoDeArrastre: THREE.Plane | null = null
    /** «Mover todo junto»: el arrastre desplaza el modelo entero (la cámara se lleva la vista), no un trozo. */
    let moviendoTodo = false
    /** El clic de la línea recta, a la espera de saber si fue un clic o un arrastre. */
    let clicDeRecta: { x: number; y: number; punto: Punto3; normal: Punto3 } | null = null
    /** El clic con que se coloca un separador, a la espera de saber si fue un clic o un arrastre. */
    let clicDeSeparador: {
      x: number
      y: number
      punto: THREE.Vector3
      normal: THREE.Vector3
      info: { lado: 1 | -1; direccion: THREE.Vector3; cerca: number; t: number }
      plano: PlanoDelSeparador
      /** La herida de la que salió `info`: la pareja necesita su otro labio. */
      herida: HeridaEnCapa
    } | null = null
    /** El clic que apoya la punta de la tijera en disección roma, a la espera de saber si fue un clic o un arrastre. */
    let clicDeDiseccion: { x: number; y: number; golpe: THREE.Intersection; normal: THREE.Vector3 } | null = null
    /** La pinza que se está levantando con el arrastre vertical. */
    let levantando: { id: number; y0: number; altura0: number; movido: boolean } | null = null
    let ultimaBusquedaDeSeparador = 0
    /** El clic con que se agarra un trozo con la pinza de reducción, a la espera de saber si fue un clic o un arrastre. */
    let clicParaLaPinza: { x: number; y: number; golpe: THREE.Intersection; pieza: THREE.Object3D } | null = null
    const puntoAuxiliar = new THREE.Vector3()
    const inicioDeArrastre = new THREE.Vector3()
    const posicionAlEmpezar = new THREE.Vector3()

    // --- las asas del trozo elegido (D-174) ------------------------------------------------------------
    // Arrastrar el hueso lo traslada en el plano de la pantalla y nada más; para corregir una angulación hacen
    // falta los tres giros, y para llevarlo hacia dentro o hacia fuera de la imagen, un movimiento a lo largo de
    // cada eje. Son las asas del taller del atlas: flechas para mover, aros para girar, y el aro blanco que gira
    // sobre la línea de visión. Aparecen sobre el trozo que se agarró, solo en «Mover» y «Un trozo».
    const manipulador = crearGizmo()
    // Es interfaz, no anatomía: la fluoroscopia lo esconde mientras dibuja y no absorbe rayos.
    manipulador.grupo.userData.deInterfaz = true
    escena.add(manipulador.grupo)
    let elegida: THREE.Object3D | null = null
    // Lo que agarraría el clic, teñido mientras el cursor pasa por encima (P-013, pedido 6), y el margen del clic que
    // agarró: hasta salir de él, el trozo no se mueve.
    let tinteDelAgarre: THREE.Mesh | null = null
    let margenDelAgarre: { x: number; y: number; superado: boolean } | null = null
    let ultimaBusquedaDelAgarre = 0
    /** Cambia el trozo elegido y avisa a la consola solo cuando de verdad cambió (el menú de movimiento lo necesita). */
    const elegirLaPieza = (pieza: THREE.Object3D | null) => {
      if (elegida === pieza) return
      elegida = pieza
      ultimas.current.alElegirPieza?.(pieza ? pieza.name || 'trozo' : null)
    }
    taller.current.piezaElegida = () => (elegida ? elegida.name || 'trozo' : null)
    // En «Reducir» el trozo elegido es el de la pinza: soltarla —con un clic, o porque la reducción automática suelta todas— lo
    // deja sin elegir. Antes seguía elegido, y la línea del eje y el menú de movimiento quedaban sobre un hueso que nadie agarraba.
    taller.current.alSoltarLasPinzas = () => {
      if (ultimas.current.modo !== 'reducir' || !elegida) return
      if ((taller.current.pinzasDeReduccion ?? []).some((p) => p.pieza === elegida)) return
      elegirLaPieza(null)
      gizmoAlDia()
      pedirDibujo()
    }
    taller.current.alBorrarElTrazo = (plano) => ultimas.current.alTrazar?.([], plano)
    /**
     * La línea del eje elegido en el menú de movimiento (P-004 E7): una sola, en vez de las siete asas. Es interfaz, como
     * ellas: no se pincha ni la ve la fluoroscopia.
     */
    const lineaDelEje = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1, 0, 0), new THREE.Vector3(1, 0, 0)]),
      new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true }),
    )
    lineaDelEje.renderOrder = 999
    lineaDelEje.visible = false
    lineaDelEje.raycast = () => {}
    lineaDelEje.userData.deInterfaz = true
    escena.add(lineaDelEje)

    /**
     * Las puntas de cada incisión, mientras se tiene en la mano algo que corta (P-013, pedido 15: «necesito poder extender
     * incisiones que me hayan quedado cortas»). Alargar ya existía —un trazo que empieza a menos de 5 mm de una punta une su
     * incisión (D-181)—, pero nada decía dónde estaban esas puntas ni que se podía. Interfaz, como la línea del eje: no se
     * pincha ni la ve la fluoroscopia, y sin prueba de profundidad, como el trazo, para que no la tape el relieve.
     */
    const puntasDeLasIncisiones = new THREE.Group()
    puntasDeLasIncisiones.userData.deInterfaz = true
    escena.add(puntasDeLasIncisiones)
    const geometriaDeLaPunta = new THREE.SphereGeometry(1, 12, 8)
    const materialDeLaPunta = new THREE.MeshBasicMaterial({ color: 0xf6c344, depthTest: false, transparent: true, opacity: 0.9 })
    let claveDeLasPuntas = ''
    /** Cada punta con lo que marca: dónde se trazó y qué extremo (0 o 1) de qué incisión es. */
    let sitiosDeLasPuntas: { punta: THREE.Mesh; trazada: THREE.Vector3; incision?: number; plano: PlanoDeCorte; extremo: 0 | 1 }[] = []
    /** Pone las puntas al día con los cortes y el instrumento de la mano; dice si cambió algo que haya que dibujar. */
    const puntasAlDia = (): boolean => {
      const plano = ultimas.current.instrumento?.planoDeCorte
      // El bisturí de piel alarga las de la piel; los profundos, las de debajo.
      const cortes = plano ? (taller.current.cortes ?? []).filter((c) => (c.plano === 'piel') === (plano === 'piel')) : []
      const clave = cortes.map((c) => `${c.id}:${c.plano}:${c.puntos.length}:${c.nace?.length ?? 0}`).join('|')
      let cambio = false
      if (clave !== claveDeLasPuntas) {
        claveDeLasPuntas = clave
        puntasDeLasIncisiones.clear()
        sitiosDeLasPuntas = []
        const radio = 1.6 / (ultimas.current.milimetrosPorUnidad || 1000)
        // La esquina de una T no es una punta (D-420): no se alarga desde ahí, y la bola amarilla invitaría a hacerlo.
        const libres = puntasLibresDe(taller.current.cortes ?? [], EXTREMO_QUE_DA_A_LA_OTRA_MM / (ultimas.current.milimetrosPorUnidad || 1000))
        for (const c of cortes) {
          for (const extremo of [0, 1] as const) {
            const p = c.puntos[extremo === 0 ? 0 : c.puntos.length - 1]
            if (!p) continue
            const libre = c.id === undefined ? undefined : libres.get(c.id)
            if (libre && !(extremo === 0 ? libre.inicio : libre.final)) continue
            const punta = new THREE.Mesh(geometriaDeLaPunta, materialDeLaPunta)
            punta.position.set(p[0], p[1], p[2])
            punta.scale.setScalar(radio)
            punta.renderOrder = 999
            punta.raycast = () => {}
            punta.userData.deInterfaz = true
            puntasDeLasIncisiones.add(punta)
            sitiosDeLasPuntas.push({ punta, trazada: punta.position.clone(), incision: c.id, plano: c.plano, extremo })
          }
        }
        cambio = true
      }
      // Y van con la piel. La punta de una rama que nace en el borde de otra incisión (D-415) se trazó en su línea; con esa
      // otra abierta por los Farabeuf, el borde se fue 14 mm hacia fuera con la rama, y el punto se quedaba flotando en
      // medio de la herida. Se corre lo que se ha corrido el extremo de su herida: sin nada abierto alrededor, no se mueve.
      const minimo = 0.1 / (ultimas.current.milimetrosPorUnidad || 1000)
      for (const s of sitiosDeLasPuntas) {
        const h = (taller.current.heridas.get(s.plano) ?? []).find((x) => x.incision === s.incision)
        const mas = h && labioEnLaPosicion(h, 1, s.extremo)
        const menos = h && labioEnLaPosicion(h, -1, s.extremo)
        if (!mas || !menos) continue
        const ahora = s.trazada.clone().add(mas.ahora.add(menos.ahora).sub(mas.reposo).sub(menos.reposo).multiplyScalar(0.5))
        if (ahora.distanceTo(s.punta.position) < minimo) continue
        s.punta.position.copy(ahora)
        cambio = true
      }
      return cambio
    }
    /** Los arrastres con un eje elegido: desde dónde empezó y cómo estaba el trozo. */
    let arrastreEnEje: {
      x: number
      y: number
      pivote: THREE.Vector3
      inicial: THREE.Matrix4
      inversaDelPadre: THREE.Matrix4
    } | null = null
    let asaAgarrada: {
      asa: AsaDelGizmo
      x: number
      y: number
      pivote: THREE.Vector3
      inicial: THREE.Matrix4
      inversaDelPadre: THREE.Matrix4
    } | null = null
    /** El clic en el vacío, a la espera de saber si fue un clic (suelta el trozo) o el arrastre de la órbita. */
    let clicEnElVacio: { x: number; y: number } | null = null

    /** Pone las asas sobre el trozo elegido, con el tamaño que las hace agarrables, o las esconde. */
    const gizmoAlDia = () => {
      const u = ultimas.current
      if (u.modo !== 'mover' && u.modo !== 'reducir') elegirLaPieza(null)
      const raiz = taller.current.raiz
      const pieza = elegida
      const hay = !!pieza && !!raiz && (u.modo === 'reducir' || !u.moverTodo) && pieza.visible && perteneceA(pieza, raiz)
      // Las siete asas, solo con «Asas libres» (pedido 15). Hasta D-199 salían también mientras no se elegía un eje, que es justo
      // al agarrar el trozo: lo primero que se veía era «el sistema de ejes» con el que Cristóbal se manejaba mal, encima del menú
      // que lo reemplaza. Ahora al agarrar se ve el menú; elegido el eje, su línea.
      manipulador.grupo.visible = hay && !!u.asasLibres
      lineaDelEje.visible = hay && !!u.movimientoPorEje
      if (!hay || !pieza) return
      pieza.updateMatrixWorld(true)
      const donde = pieza.localToWorld(centroLocalDe(pieza))
      manipulador.grupo.position.copy(donde)
      // Un poco menos que el sexto del alto del lienzo: en el editor de casos el lienzo es angosto.
      manipulador.grupo.scale.setScalar(escalaDelGizmo(camara, donde) * 0.8)
      manipulador.mirarA(camara)
      const eje = u.movimientoPorEje
      if (eje) {
        const fisico = ejeFisicoDelMovimiento(eje.accion, eje.eje)
        const v = vectorDelEje(fisico, u.ejeLargo)
        const largo = escalaDelGizmo(camara, donde) * 1.1
        lineaDelEje.position.copy(donde)
        lineaDelEje.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(v[0], v[1], v[2]))
        lineaDelEje.scale.setScalar(largo)
        // Los colores del taller del atlas: X rojo, Y verde, Z azul.
        const letra = letraDelEje(fisico, u.ejeLargo)
        ;(lineaDelEje.material as THREE.LineBasicMaterial).color.set(letra === 'x' ? 0xe5484d : letra === 'y' ? 0x3fb950 : 0x4c8dff)
      }
    }

    taller.current.retirarLaBroca = () => {
      if (perforando) terminarPerforacion()
    }
    taller.current.apagarLaBroca = (encendida) => {
      if (!perforando) return
      perforando.encendida = encendida ?? !perforando.encendida
      if (!perforando.encendida) perforando.avanzando = false
      taller.current.decir?.(perforando.encendida ? 'Broca encendida.' : 'Broca apagada: se queda en el hoyo. Retírela cuando termine.')
      posarBroca(null)
      avisarDeLaBroca(true)
    }
    taller.current.moverLaBroca = (sentido, fino) => {
      if (!perforando) return
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      perforando.profundidad = profundidadTrasLaRueda(perforando.profundidad / unidadesPorMm, perforando.maxima / unidadesPorMm, sentido, fino) * unidadesPorMm
      posarBroca(null)
      avisarDeLaBroca(true)
    }
    /**
     * A dónde mira el arco al «Centrar en la broca» (pedidos 3 y 13): la mitad del recorrido por el hueso —de la entrada a la
     * cortical opuesta, o hasta la punta si ya se pasó—, que es donde se lee cuánto falta. Del tornillo que entra, la mitad de
     * su recorrido final; del medidor, su punta, que es la que toca la cortical opuesta.
     */
    taller.current.puntoDelInstrumentoPuesto = () => {
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      if (perforando) return perforando.entrada.clone().addScaledVector(perforando.dirEntra, Math.max(perforando.profundidad, perforando.salidaPorLaOpuesta) / 2)
      if (atornillando) return atornillando.asentado.clone().addScaledVector(atornillando.salida, (atornillando.entrada.datos.largoMm / 2) * unidadesPorMm)
      const herramienta = taller.current.herramienta
      if (taller.current.medidorEnElOrificio && herramienta?.raiz.visible) return herramienta.raiz.getWorldPosition(new THREE.Vector3())
      // En el PFNA (P-017 E11) lo que se mira es la cabeza: ahí se juzgan la aguja y la hoja, en la AP y en la axial. Sin
      // centrarla, el arco encuadra el fémur entero y la cabeza sale del tamaño de una uña, donde no se leen 5 mm.
      const enclavado = taller.current.enclavado
      if (enclavado?.cefalica.estado && enclavado.cadera?.medida) return enclavado.cadera.medida.cabeza.centro.clone()
      return null
    }

    /**
     * Mueve el trozo elegido por un eje del paciente, desde donde está ahora (P-004 E7). Es lo que llaman las flechas del
     * teclado: cada pulsación es un paso, y la cuenta parte de la matriz de ahora porque no hay un «agarre» que la fije.
     */
    taller.current.moverPorEje = (accion, eje, valor) => {
      const pieza = elegida
      const raiz = taller.current.raiz
      if (!pieza || !raiz || !perteneceA(pieza, raiz)) return null
      const u = ultimas.current
      const t = taller.current
      const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
      // Sostenido por la Weber cerrada o por una aguja que cruza el foco (P-017 E13): no se mueve, y la lectura dice por qué.
      const motivo = porQueNoSeMueveLaPieza(t, u, pieza)
      if (motivo) {
        t.decir?.(motivo)
        return motivo
      }
      const bola = u.modo === 'reducir' ? empujeDeLaBola(pieza) : null
      if (bola && accion !== 'trasladar') {
        const texto = 'La pinza de bola empuja: no angula ni rota el trozo. Para girarlo, use otra pinza.'
        t.decir?.(texto)
        return texto
      }
      const origenes = (t.origenesDePiezas ??= new Map())
      if (!origenes.has(pieza)) origenes.set(pieza, { posicion: pieza.position.clone(), rotacion: pieza.rotation.clone() })
      if (bola) {
        // La bola solo empuja hacia dentro del hueso: de lo pedido por el eje queda esa parte, y se mueve el trozo por ella.
        const v = vectorDelEje(ejeFisicoDelMovimiento(accion, eje), u.ejeLargo)
        const e = empujarConLaBola([v[0] * valor, v[1] * valor, v[2] * valor], bola)
        if (Math.hypot(...e.movimientoMm) < 0.05) {
          const texto = 'La pinza de bola solo empuja hacia dentro del hueso: en esa dirección tiraría de él. Pruebe el sentido contrario, o cambie de pinza.'
          t.decir?.(texto)
          return texto
        }
        pieza.position.add(new THREE.Vector3(...e.movimientoMm).multiplyScalar(unidadesPorMm))
      } else moverPiezaPorEje(pieza, accion, eje, valor, u.ejeLargo, unidadesPorMm)
      const f = t.fragmento
      const origen = t.origenDelFragmento
      // Mover otro trozo no cambia lo que el caso mide: solo el fragmento declarado alimenta las medidas.
      if (f && origen && (pieza === f || perteneceA(pieza, f))) {
        u.alMoverFragmento?.(desplazamientoDesde(origen.posicion, f.position), {
          x: grados(f.rotation.x - origen.rotacion.x),
          y: grados(f.rotation.y - origen.rotacion.y),
          z: grados(f.rotation.z - origen.rotacion.z),
        })
      }
      const lectura = lecturaDelMovimiento(accion, eje, valor)
      t.decir?.(lectura)
      pedirDibujo()
      return lectura
    }

    /** El asa bajo el puntero, si la hay. `rayo` tiene que venir ya apuntado. */
    const asaBajoElRayo = (): AsaDelGizmo | null => {
      if (!manipulador.grupo.visible) return null
      manipulador.grupo.updateMatrixWorld(true)
      const toques = rayo
        .intersectObjects(manipulador.asas, false)
        .map((toque) => toque.object.userData.asa as AsaDelGizmo)
      // Si el rayo cruza una flecha y un aro, gana la flecha: de frente, el aro de Y se ve de canto justo sobre
      // la flecha de X y su asa, más gorda, la tapaba entera (la misma regla del taller del atlas).
      return toques.find((asa) => asa.modo === 'mover') ?? toques[0] ?? null
    }

    /** Lleva el trozo adonde lo pide el asa agarrada, medido siempre desde donde estaba al agarrarla. */
    const moverConLaAsa = (evento: PointerEvent) => {
      const a = asaAgarrada
      const pieza = elegida
      if (!a || !pieza) return
      const caja = render.domElement.getBoundingClientRect()
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const eje = a.asa.eje === 'vista' ? null : a.asa.eje
      let traslacion = new THREE.Vector3()
      let giro = new THREE.Quaternion()
      let lectura: string
      if (a.asa.modo === 'mover') {
        traslacion = desplazamientoDelArrastre(camara, a.pivote, evento.clientX - a.x, evento.clientY - a.y, Math.max(1, caja.height), eje)
        lectura = `Mover · eje ${(eje ?? 'x').toUpperCase()} · ${(traslacion.length() / unidadesPorMm).toFixed(1).replace('.', ',')} mm`
      } else {
        const enPantalla = a.pivote.clone().project(camara)
        const cx = ((enPantalla.x + 1) / 2) * caja.width
        const cy = ((1 - enPantalla.y) / 2) * caja.height
        let angulo = barridoEnPantalla(cx, cy, a.x - caja.left, a.y - caja.top, evento.clientX - caja.left, evento.clientY - caja.top)
        // Con Ctrl el giro salta de cinco en cinco grados, como en el taller del atlas.
        if (evento.ctrlKey || evento.metaKey) angulo = ajustarAlSalto(angulo)
        giro = giroDelArrastre(camara, a.pivote, angulo, eje)
        const grados = ((((angulo * 180) / Math.PI) % 360) + 540) % 360 - 180
        lectura = `Girar · ${eje ? `eje ${eje.toUpperCase()}` : 'sobre la línea de visión'} · ${Math.round(grados)}°`
      }
      const { posicion, rotacion } = colocarEnElMundo(a.inicial, a.inversaDelPadre, a.pivote, traslacion, giro)
      pieza.position.copy(posicion)
      pieza.quaternion.copy(rotacion)
      taller.current.decir?.(lectura)
      pedirDibujo()
    }

    /** Lo que tapó algún rayo del cursor desde que se movió por última vez: de aquí sale el aviso al pinchar (P-014 E5). */
    let tapadoEnEsteGesto: QueTapa | null = null
    const aCoordenadas = (evento: PointerEvent) => {
      const caja = render.domElement.getBoundingClientRect()
      puntero.set(
        ((evento.clientX - caja.left) / caja.width) * 2 - 1,
        -((evento.clientY - caja.top) / caja.height) * 2 + 1,
      )
      rayo.setFromCamera(puntero, camara)
      tapadoEnEsteGesto = null
    }

    /**
     * Lo que el campo quirúrgico deja tocar (P-014 E5): un golpe del rayo del cursor, o nada si entre la cámara y él
     * están el paño o el colchón. Lo que no se ve no se toca. Por aquí pasan los cuatro rayos con que el cursor
     * busca el modelo —la superficie, una capa, el hueso, el trozo que se agarra—, y por eso vale para el bisturí,
     * la broca, los separadores y todo lo demás sin que cada herramienta tenga que saber que hay un paño.
     *
     * Solo hace falta preguntar por el primer golpe de cada rayo: lo que tapa al más cercano tapa a los de detrás.
     */
    const sinTapar = <G extends THREE.Intersection>(golpe: G | null | undefined): G | null => {
      if (!golpe) return null
      const que = campo.queTapa(rayo.ray, golpe.distance)
      if (que) {
        tapadoEnEsteGesto = que
        return null
      }
      // La mesa de la arsenalera también tapa, pero sin aviso: pincharla es pedir un instrumento, y eso ya se ve.
      const aLaMesa = arsenalera.distancia(rayo.ray)
      if (aLaMesa !== null && aLaMesa < golpe.distance) return null
      return golpe
    }

    /** Primer punto de la superficie visible bajo el cursor. */
    const superficieBajoElCursor = (): THREE.Intersection | null => {
      const raiz = taller.current.raiz
      if (!raiz) return null
      // El filtro de visibilidad es imprescindible y no es redundante: three
      // devuelve también los cruces con mallas ocultas, de modo que sin él se
      // trazaría sobre la piel apagada creyendo trazar sobre el hueso.
      const golpes = rayo.intersectObject(raiz, true).filter((g) => g.object.visible)
      // Con un músculo elegido para cortar (P-003 E10) la incisión se apoya en **ese** músculo aunque otros lo tapen:
      // el rayo pasa de largo por lo que hay encima, como la hoja que va a ese plano. Si apunta a otra cosa, se queda
      // con la primera superficie y el corte avisa de que no atraviesa el músculo elegido.
      const elegido = ultimas.current.musculoObjetivo
      if (elegido?.accion === 'cortar' && ultimas.current.modo === 'trazar') {
        const delMusculo = golpes.find((g) => g.object.name === elegido.nodo)
        if (delMusculo) return sinTapar(delMusculo)
      }
      return sinTapar(golpes[0])
    }

    /** La normal de la superficie en un golpe, vuelta hacia quien mira. */
    const normalDelGolpe = (golpe: THREE.Intersection): THREE.Vector3 => {
      const normal = golpe.face
        ? golpe.face.normal.clone().transformDirection(golpe.object.matrixWorld)
        : new THREE.Vector3(0, 0, 1)
      // La normal de una malla abierta puede apuntar al lado contrario: se
      // toma la que mira hacia quien mira.
      if (normal.dot(rayo.ray.direction) > 0) normal.negate()
      return normal
    }

    /**
     * Las mallas que la broca puede perforar: el hueso y el fragmento, y solo los
     * visibles. La piel y el músculo se atraviesan —la broca va con su camisa de
     * protección— y no se perforan.
     */
    const mallasDeHueso = (): THREE.Mesh[] => mallasDeHuesoVisibles(taller.current, ultimas.current.piezas)
    /**
     * Primer punto de la superficie visible, bajo el cursor, de las piezas con alguno de estos papeles: la piel, o el
     * músculo. Los separadores se apoyan en un plano —el que se elige—, y para apoyarlos en el músculo el rayo tiene
     * que pasar de largo por la piel, que es justo lo que `superficieBajoElCursor` (la primera superficie) no hace.
     */
    const golpeEnLaCapa = (roles: readonly string[]): THREE.Intersection | null =>
      sinTapar(rayo.intersectObjects(mallasConRol(taller.current, ultimas.current.piezas, roles), false).find((g) => g.object.visible))
    const huesoBajoElCursor = (): THREE.Intersection | null =>
      sinTapar(rayo.intersectObjects(mallasDeHueso(), false).find((g) => g.object.visible))
    /**
     * El trozo que agarran «Mover» y la pinza de reducción (P-013, pedido 6): lo decide `trozoQueSeAgarra` con lo que tocan
     * el rayo del cursor y ocho rayos a su alrededor. `huesoBajoElCursor`, el primer hueso del rayo, sigue siendo el de la
     * broca, la placa y el medidor: ahí se quiere el hueso al que se apunta, no el trozo de al lado.
     */
    const trozoBajoElCursor = (): THREE.Intersection | null => {
      const huesos = mallasDeHueso()
      const centro = rayo.intersectObjects(huesos, false).filter((g) => g.object.visible)
      if (centro.length === 0 || !sinTapar(centro[0])) return null
      const t = taller.current
      const mmPorUnidad = ultimas.current.milimetrosPorUnidad || 1000
      const rolDe = new Map(ultimas.current.piezas.map((p) => [p.nodo, p.rol]))
      const esDelFoco = (o: THREE.Object3D) => o === t.fragmento || !!t.posesReducidas?.has(o) || rolDe.get(o.name) === 'fragmento'
      const caja = render.domElement.getBoundingClientRect()
      const delCursor = puntero.clone()
      const alrededor: THREE.Intersection[] = []
      for (const [dx, dy] of desviosAlrededor()) {
        rayo.setFromCamera(new THREE.Vector2(delCursor.x + (dx / Math.max(1, caja.width)) * 2, delCursor.y - (dy / Math.max(1, caja.height)) * 2), camara)
        const golpe = rayo.intersectObjects(huesos, false).find((g) => g.object.visible)
        // Cada rayo de alrededor pregunta por su cuenta: el cursor puede estar en el borde de la ventana.
        if (golpe && !campo.queTapa(rayo.ray, golpe.distance)) alrededor.push(golpe)
      }
      // El rayo vuelve a ser el del cursor: lo que venga después (la pinza, el plano del arrastre) lo usa.
      rayo.setFromCamera(delCursor, camara)
      const aGolpe = (g: THREE.Intersection) => ({ pieza: g.object as THREE.Object3D, distanciaMm: g.distance * mmPorUnidad })
      const pieza = trozoQueSeAgarra(centro.map(aGolpe), alrededor.map(aGolpe), { elegida, esDelFoco })
      return centro.find((g) => g.object === pieza) ?? alrededor.find((g) => g.object === pieza) ?? centro[0]
    }
    /** Tiñe lo que agarraría el clic, o nada con `null`; devuelve si cambió algo. */
    const resaltarLoQueSeAgarra = (pieza: THREE.Object3D | null): boolean => {
      if (tinteDelAgarre && tinteDelAgarre.parent === pieza) return false
      if (!tinteDelAgarre && !pieza) return false
      if (tinteDelAgarre) {
        tinteDelAgarre.removeFromParent()
        ;(tinteDelAgarre.material as THREE.Material).dispose()
        tinteDelAgarre = null
      }
      const malla = pieza as THREE.Mesh | null
      if (malla?.isMesh) tinteDelAgarre = tinteDeAgarre(malla)
      pedirDibujo()
      return true
    }

    // --- la broca: gira, avanza y deja un túnel --------------------------------
    interface Perforacion {
      /** El agujero de la placa por el que se perfora, si la broca se centró en uno (P-003 E6). */
      agujero?: number
      /** Va por la trayectoria de dos clics y no por un agujero de placa ni por la normal del hueso (P-004 E9). */
      libre?: boolean
      /** Cuánto se corrió del centro del orificio oval, con signo y en mm (P-004 E10). */
      desviacionMm?: number
      /**
       * En un agujero con rosca, a cuántos grados de su eje entra la broca (P-017 E7): 0 por la guía roscada, y a pulso los de la
       * mirada, con un tope. Sin dato en un agujero sin rosca, donde no importa.
       */
      anguloEnLaRosca?: number
      /** Entra por la guía roscada enroscada en ese agujero (P-017 E7). */
      conGuiaRoscada?: boolean
      /** Entra por la camisa de protección puesta (P-017 E8). */
      porLaCamisa?: boolean
      /** Entre el hueso y fuera hay piel sin abrir: es percutánea (P-017 E8). */
      cruzaLaPiel?: boolean
      /** Sin el motor: avanza a un cuarto (P-017 E8). */
      aMano?: boolean
      /**
       * Va por un orificio del clavo (P-017 E10): cuál, si la broca lo acierta, cuánto se corrió de su centro, si la guía el arco, y a
       * cuántos mm de la entrada choca con el clavo la que no lo acierta.
       */
      orificio?: { id: string; punteria: Punteria; pasa: boolean; corrimientoMm: number; guiado: boolean; aviso: string | null; alClavoMm: number }
      entrada: THREE.Vector3
      /** Hacia dónde entra la broca, unitario. */
      dirEntra: THREE.Vector3
      /** Hacia dónde sale el mango (lo contrario). */
      salida: THREE.Vector3
      anguloConElEje: number
      /** Lo que lleva avanzado, en unidades del mundo. */
      profundidad: number
      /** Hasta dónde puede avanzar: la cortical opuesta más lo que se podría pasar. */
      maxima: number
      /** A qué profundidad sale por la cortical opuesta. */
      salidaPorLaOpuesta: number
      /**
       * La broca que perfora, tal como era al engancharla (P-004 E8): retirarla puede ocurrir después de cambiar de instrumento
       * —cambiar de instrumento con una puesta la retira—, y el calibre que se anota es el de esta, no el de la que ahora se
       * lleva en la mano.
       */
      config: { diametroMm: number; avanceMmPorSegundo: number; alambre?: boolean; talla?: TallaDelAgujero; calibrada?: boolean }
      /** El botón del ratón está pulsado: solo entonces avanza por el tiempo. Soltarlo no retira la broca. */
      avanzando: boolean
      /** Gira: apagarla la detiene sin retirarla. */
      encendida: boolean
    }
    let perforando: Perforacion | null = null
    /**
     * El tornillo de placa que está entrando (pedido 13): el clic lo deja en la entrada del agujero y la rueda lo mete. Mientras
     * entra no está en `implantes.tornillos` —no cuenta, no se guarda en la sesión ni se juzga—; entra al asentar la cabeza.
     */
    interface TornilloQueEntra {
      agujero: number
      /** Lo que irá a `implantes.tornillos` al asentar: el modelo ya clonado, escalado y con su juicio. */
      entrada: TornilloEnEscena
      /** Dónde queda el modelo con la cabeza apoyada en la placa (la punta es su origen). */
      asentado: THREE.Vector3
      /** El giro del modelo asentado; al meterlo gira sobre `salida` lo que manda el paso de la rosca. */
      giroAsentado: THREE.Quaternion
      /** La normal de la placa: hacia fuera del hueso, por donde asoma lo que falta por meter. */
      salida: THREE.Vector3
      metidoMm: number
      /** Lo que se dice al asentar y que ya se sabía al pinchar: el aviso de la broca equivocada para el diámetro elegido. */
      calibre: string | null
      /** Si al asentar comprime: un orificio oval con un tornillo que no es bloqueado (P-004 E10). */
      oval: boolean
      desviacionMm: number
      /** Si el bloqueado se traba en la rosca del agujero (D-441); `null` si no es un bloqueado de placa. Se sabe al pinchar. */
      traba: TrabaDelBloqueado | null
    }
    let atornillando: TornilloQueEntra | null = null
    let ultimoAvisoDeLaBroca = 0
    /** Cuenta qué se le avisa a la consola de la broca puesta: la lectura y si gira. Se pide con `forzar` en un cambio de verdad. */
    const avisarDeLaBroca = (forzar = false) => {
      const p = perforando
      const aviso = ultimas.current.alCambiarLaBroca
      if (!aviso) return
      const ahora = performance.now()
      if (!forzar && ahora - ultimoAvisoDeLaBroca < 100) return
      ultimoAvisoDeLaBroca = ahora
      if (!p) {
        aviso(null)
        return
      }
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      aviso({
        lectura: lecturaDeLaBroca(p.profundidad / unidadesPorMm, p.salidaPorLaOpuesta / unidadesPorMm),
        encendida: p.encendida,
        diametroMm: p.config.diametroMm,
        agujero: p.agujero !== undefined ? p.agujero + 1 : undefined,
        ...(p.config.talla ? { talla: p.config.talla } : {}),
      })
    }
    let ultimoCuadro = performance.now()

    /**
     * Parte con el trazo la capa que corta el instrumento (D-167).
     *
     * Se hace al soltar, con el trazo entero: cortar mientras se arrastra
     * rehacería la geometría en cada muestra. Reemplaza la herida anterior de la
     * misma capa; las de otras capas se quedan (la piel sigue cortada cuando se
     * corta el plano de abajo).
     */
    const cortarConElTrazo = () => {
      const u = ultimas.current
      const plano = u.instrumento?.planoDeCorte
      if (!plano) return
      const t = taller.current
      // El electrobisturí corta según su potencia y su modo: con poca no corta, en coagulación solo sella y
      // con demasiada carboniza el borde. Lo dice `juicioDeLaPotencia`, y la consola lo anota.
      let quemado = false
      const electro = u.instrumento?.electro
      if (electro) {
        const j = juicioDeLaPotencia(electro.modo, electro.potenciaW)
        u.alGesto?.(j.texto, j.atencion ? 'atencion' : 'bien')
        if (!j.corta) {
          // No cortó: el trazo no queda como una incisión que no existe.
          t.puntosDelTrazo = []
          t.normalesDelTrazo = []
          dibujarTrazo(t)
          u.alTrazar?.([], plano)
          pedirDibujo()
          return
        }
        quemado = j.quema
      }
      // Los instrumentos profundos cortan el músculo, pero la fascia está en medio: el primer trazo profundo abre la
      // fascia y el segundo llega al músculo (P-006, E10). Sin fascia visible en el campo se corta el músculo como siempre.
      // Con la fascia ya abierta, al músculo solo por donde lo está (D-421): el trazo que va por fascia entera —la barra
      // de una T, el brazo de una L— la corta a ella, como en la piel.
      const fasciaAbierta = (t.heridas?.get('fascia')?.length ?? 0) > 0
      // Con el trazo sin el bulto de la piel, como lo medirá el corte: sobre el tobillo, el repaso de la vertical quedaba
      // 20 mm por encima de la incisión de la fascia, no se reconocía, y la fascia se cortaba otra vez en vez del músculo.
      // Y llevado a la fascia por el rayo con que se pinchó (`enLaFascia`): sobre el trozo de tibia que asoma por ella
      // abierta, el repaso iba 6 a 10 mm por encima de su línea, y tampoco se reconocía.
      const repasaLaFascia = (() => {
        if (plano !== 'musculo' || !fasciaAbierta || t.puntosDelTrazo.length < 3) return undefined
        const { puntos, normales } = enLaFascia(
          mallasConRol(t, u.piezas, ['fascia']),
          t.puntosDelTrazo.map((q): Punto => [q.x, q.y, q.z]),
          t.normalesDelTrazo.map((q): Punto => [q.x, q.y, q.z]),
        )
        return decidirEnSuCapa('fascia', puntos, normales).tipo === 'repaso'
      })()
      const { plano: planoQueSeCorta, redirigido } = planoQueCorta(plano, {
        hayFascia: mallasConRol(t, u.piezas, ['fascia']).length > 0,
        fasciaAbierta,
        repasaLaFascia,
      })
      // Profundizar sin la piel tomada con pinzas: es lo que se avisa, no lo que se impide.
      if (planoQueSeCorta !== 'piel' && (t.heridas?.get('piel')?.length ?? 0) > 0) {
        const aviso = adviertePorLaTension(tensionDeLaPiel((t.pellizcos ?? []).map((q) => q.datos)))
        if (aviso) u.alGesto?.(aviso, 'atencion')
      }
      aplicarElCorte(planoQueSeCorta, { quemado })
      if (redirigido && (t.heridas?.get('fascia')?.length ?? 0) > 0) u.alGesto?.(AVISO_DE_LA_FASCIA, 'bien')
    }

    /** Quien pidió al sistema menos movimiento ve la herida ya abierta, sin el rato en que se abre. */
    const sinMovimiento = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

    /**
     * Cuánto cruza el trazo las fibras de un músculo (P-015): de 0, a lo largo de ellas, a 1, a través. Las fibras se
     * toman por el eje largo de la pieza, el mismo con que se le dibuja el estriado (`aspectoDelPaciente.ts`): es lo
     * que el atlas sabe de ellas, y vale para un vientre fusiforme, un tendón o un vaso, que son casi todo lo que hay
     * en una pierna. En un músculo en abanico no vale, y se retrae como uno cortado a medias.
     */
    const cuantoCruzaElTrazo = (malla: THREE.Mesh, trazoEnElMundo: THREE.Vector3): number => {
      const posicion = malla.geometry.getAttribute('position')
      if (!posicion) return 0
      malla.updateWorldMatrix(true, false)
      const enLaMalla = trazoEnElMundo.clone().transformDirection(malla.matrixWorld.clone().invert())
      return cuantoCruzaLasFibras([enLaMalla.x, enLaMalla.y, enLaMalla.z], ejePrincipal(flotantesDe(posicion)))
    }

    /**
     * Cuánto cruza el trazo las líneas de tensión de la piel (D-422), de 0 a 1: a lo largo del miembro, si la piel es la
     * de uno (`cuantoCruzaLaTension`). Se mide en la malla más grande que se corta, una sola vez por trazo: la piel y su
     * fascia superficial se retraen lo mismo, y así el labio de una queda bajo el de la otra.
     */
    const cuantoCruzaLaPiel = (mallas: readonly THREE.Mesh[], trazoEnElMundo: THREE.Vector3): number => {
      let mayor: THREE.Mesh | undefined
      for (const m of mallas) {
        const n = m.geometry.getAttribute('position')?.count ?? 0
        if (n > 0 && (!mayor || n > mayor.geometry.getAttribute('position').count)) mayor = m
      }
      if (!mayor) return 0
      mayor.updateWorldMatrix(true, false)
      const enLaMalla = trazoEnElMundo.clone().transformDirection(mayor.matrixWorld.clone().invert())
      const posiciones = flotantesDe(mayor.geometry.getAttribute('position'))
      const eje = ejePrincipal(posiciones)
      return cuantoCruzaLaTension([enLaMalla.x, enLaMalla.y, enLaMalla.z], eje, alargamiento(posiciones, eje))
    }

    /**
     * Abre las heridas recién hechas en un tercio de segundo, de los labios juntos a lo que cada una se retrae (P-015).
     * Los separadores y las pinzas que haya se posan en cada cuadro: están apoyados en un labio que se mueve.
     */
    const retraerAlCortar = (heridas: HeridaEnCapa[]) => {
      // El reloj empieza en el primer cuadro y no al acabar el corte: el primero con la malla nueva tarda en dibujarse
      // —normales, abultamiento, sombras—, y contado desde antes, en el caso 4 la piel aparecía ya abierta al 85 %. Con
      // `performance.now()` y no con la hora que trae el cuadro: esa es la del principio del fotograma, que empezó antes
      // de que el corte acabara, y con ella la piel aparecía abierta del todo.
      let inicio = -1
      const cuadro = () => {
        const t = taller.current
        const ahora = performance.now()
        if (inicio < 0) inicio = ahora
        const k = Math.min(1, (ahora - inicio) / DURACION_DE_LA_RETRACCION_MS)
        asentarHeridas(heridas, avanceDeLaRetraccion(k))
        const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
        for (const s of t.separadores ?? []) posarSeparador(s, unidadesPorMm, t.heridas)
        if (k < 1) {
          pedirDibujo()
          requestAnimationFrame(cuadro)
          return
        }
        // Al final, lo de siempre: las puntadas, el panel y la sesión se enteran de cuánto quedó abierta.
        reaplicarSeparadores(t, ultimas.current)
      }
      requestAnimationFrame(cuadro)
    }

    /**
     * El trazo sin el bulto de la piel (D-421): cada punto que cae en piel abultada va a donde estaba esa piel sin abultar.
     *
     * De la piel aunque se corte la fascia, que no se abulta: el trazo profundo de punta a punta de la incisión se pincha
     * en la piel cerrada de las puntas, y sobre el tobillo quedaba 20 mm por encima de ella. Sin bajarlo, la vertical de la
     * fascia salía de 45 mm bajo una de piel de 80, y la transversal ya no le llegaba a la punta para hacer la L.
     */
    const bajarDelBulto = (mallas: THREE.Mesh[], puntos: Punto[], normales: Punto[]): { puntos: Punto[]; normales: Punto[] } => {
      const t = taller.current
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const pieles = mallasConRol(t, ultimas.current.piezas, ['piel'])
      const conBulto = [...new Set([...mallas, ...pieles])].map(conSuBulto).filter((m): m is MallaConReposo => m !== null)
      if (conBulto.length === 0) return { puntos, normales }
      const bajados = llevarAlReposo(puntos, normales, conBulto, 0.1 * unidadesPorMm, 0.05 * unidadesPorMm)
      return { puntos: puntos.map((p, i) => bajados[i]?.punto ?? p), normales: normales.map((n, i) => bajados[i]?.normal ?? n) }
    }

    /**
     * El trazo del bisturí de piel en la piel (D-421): lo pinchado sobre el hueso que asoma por ella va, por el mismo rayo de
     * la cámara, a la piel que hay debajo (`bajoLoQueLaTapa`), y después todo baja del bulto como siempre. Sin esto, la
     * mitad de la barra de una T dibujada sobre el trozo de tibia del caso 3 no cortaba nada.
     */
    const enLaPiel = (mallas: THREE.Mesh[], puntos: Punto[], normales: Punto[]): { puntos: Punto[]; normales: Punto[] } => {
      const t = taller.current
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const pieles = [...new Set([...mallas, ...mallasConRol(t, ultimas.current.piezas, ['piel'])])]
        .map(talComoSeVe)
        .filter((m): m is MallaConReposo => m !== null)
      if (pieles.length > 0) {
        camara.updateMatrixWorld()
        const ojo = camara.getWorldPosition(new THREE.Vector3())
        const debajo = bajoLoQueLaTapa(puntos, [ojo.x, ojo.y, ojo.z], pieles, PIEL_BAJO_LO_QUE_ASOMA_MM * unidadesPorMm, 0.5 * unidadesPorMm)
        if (debajo.some((d) => d !== null)) {
          puntos = puntos.map((p, i) => debajo[i]?.punto ?? p)
          normales = normales.map((n, i) => debajo[i]?.normal ?? n)
        }
      }
      return bajarDelBulto(mallas, puntos, normales)
    }

    /**
     * El trazo del bisturí profundo en la fascia (D-421): cada punto, por el rayo de la cámara con que se pinchó, hasta la
     * fascia cerrada (`porElRayoHastaLaCapa`); el que no da en ella, bajado del bulto de la piel como el de la piel.
     *
     * Es el trazo con que el bisturí profundo decide y corta, sea la fascia o el músculo de debajo: el repaso, el cruce y la
     * incisión guardada quedan todos en su línea. Antes cada uno iba sobre lo que se viera, el hueso que asoma o el fondo
     * de una herida, y la fascia de la vertical quedaba guardada sobre el hueso, 8 mm fuera de ella. Sin fascia visible (un
     * caso viejo, o la capa apagada) no hay dónde llevarlo y es lo de siempre.
     */
    const enLaFascia = (mallas: THREE.Mesh[], puntos: Punto[], normales: Punto[]): { puntos: Punto[]; normales: Punto[] } => {
      const t = taller.current
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const bajados = bajarDelBulto(mallas, puntos, normales)
      const fascias = mallasConRol(t, ultimas.current.piezas, ['fascia']).map(cerradaDe).filter((m): m is MallaConReposo => m !== null)
      if (fascias.length === 0) return bajados
      camara.updateMatrixWorld()
      const ojo = camara.getWorldPosition(new THREE.Vector3())
      const llevados = porElRayoHastaLaCapa(puntos, [ojo.x, ojo.y, ojo.z], fascias, PROFUNDIDAD_DEL_CORTE_HONDO_MM * unidadesPorMm)
      return {
        puntos: puntos.map((p, i) => llevados[i]?.punto ?? bajados.puntos[i] ?? p),
        normales: normales.map((n, i) => llevados[i]?.normal ?? bajados.normales[i] ?? n),
      }
    }

    /**
     * Qué es un trazo para las incisiones de su capa: las repasa, alarga una, la cruza u otra nueva (D-410, D-415, D-420).
     * Los puntos van ya sin el bulto de la piel. Lo pregunta el corte y, antes que él, el bisturí profundo, para saber si
     * va por la fascia ya abierta o por fascia entera (D-421).
     */
    const decidirEnSuCapa = (plano: PlanoDeCorte, puntosDelCorte: Punto[], normalesDelCorte: Punto[]) => {
      const t = taller.current
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      // Lo abierta que está una incisión: lo que más se abre, o a `s` de su inicio, de labio a labio tal como están
      // ahora (D-415). Junto a la punta casi no se abre, aunque los Farabeuf del medio la tengan a 35 mm.
      const largoDelCorte = new Map((t.cortes ?? []).map((c) => [c.id, largoDelTrazo(c.puntos.map(([x, y, z]) => ({ x, y, z })), 1)]))
      const abiertaMm = (incision: number, s?: number) => {
        const suyas = (t.heridas.get(plano) ?? []).filter((h) => h.incision === incision)
        const maxima = Math.max(0, ...suyas.map(aberturaDe)) / unidadesPorMm
        const largo = largoDelCorte.get(incision) ?? 0
        if (s === undefined || largo <= 0) return maxima
        let hueco = -1
        for (const h of suyas) {
          const mas = labioEnLaPosicion(h, 1, s / largo)
          const menos = labioEnLaPosicion(h, -1, s / largo)
          if (mas && menos) hueco = Math.max(hueco, mas.ahora.distanceTo(menos.ahora))
        }
        return hueco < 0 ? maxima : hueco / unidadesPorMm
      }
      // La punta que da a otra incisión de la misma no es una punta (D-420): es la esquina de la T, y ni se alarga ni se
      // acorta en un cruce. Alargarla la separaría de la otra.
      const libres = puntasLibresDe(t.cortes ?? [], EXTREMO_QUE_DA_A_LA_OTRA_MM * unidadesPorMm)
      return decidirElTrazo(
        (t.cortes ?? []).map((c) => ({ id: c.id ?? -1, capa: c.plano, puntos: c.puntos, normales: c.normales, libres: libres.get(c.id ?? -1) })),
        plano,
        { puntos: puntosDelCorte, normales: normalesDelCorte },
        {
          umbral: UMBRAL_PARA_ALARGAR_MM * unidadesPorMm,
          mm: unidadesPorMm,
          corredor: (incision, s) => corredorDelRepasoMm(abiertaMm(incision, s)) * unidadesPorMm,
        },
      )
    }

    /**
     * Corta la capa `plano` con el trazo que hay en `puntosDelTrazo`. Es lo que hace el bisturí al soltar, lo
     * que repite la sesión guardada al recargar —en ese caso (`desdeLaSesion`) se corta aunque la capa esté
     * apagada ahora mismo, porque cuando se cortó estaba encendida— y lo que deja la disección roma como herida.
     */
    const aplicarElCorte = (plano: PlanoDeCorte, opciones: OpcionesDelCorte = {}): number | undefined => {
      const {
        desdeLaSesion = false,
        quemado = false,
        esRehacer = false,
        deDiseccion = false,
        id: idPedido,
        reemplaza,
        esRama = false,
        nace: naceDado,
      } = opciones
      const t = taller.current
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const trazo = t.puntosDelTrazo
      if (trazo.length < 3) return undefined
      let largo = 0
      for (let i = 1; i < trazo.length; i++) {
        largo += Math.hypot(trazo[i].x - trazo[i - 1].x, trazo[i].y - trazo[i - 1].y, trazo[i].z - trazo[i - 1].z)
      }
      const aviso = (texto: string) =>
        ultimas.current.alHerir?.({
          ...(estadoDeLasHeridas(t, ultimas.current.milimetrosPorUnidad) ?? { capas: [], largoMm: 0, aperturaMm: 0, incisiones: [] }),
          aviso: texto,
        })
      if (largo < 5 * unidadesPorMm) {
        if (!esRama) aviso('La incisión es demasiado corta para abrir la herida: trace al menos 5 mm.')
        return undefined
      }
      // Las piezas del plano, que para el muscular son también sus vasos y sus nervios (P-012 E6): el bisturí profundo
      // los alcanza como alcanza el músculo, y por eso cortarlos se puede. La disección roma, no: aparta lo que encuentra
      // en vez de partirlo, y el vaso se queda cruzando la herida, que es como se lo ve en pabellón.
      const nombres = new Set(
        ultimas.current.piezas
          .filter((p) => planoDelRol(p.rol) === plano && !(deDiseccion && esEstructuraNoble(p.rol)))
          .map((p) => p.nodo),
      )
      // Con un músculo elegido para cortar (P-003 E10) el bisturí profundo corta solo ese y no toda la capa.
      const elegido = ultimas.current.musculoObjetivo
      if (plano === 'musculo' && elegido?.accion === 'cortar' && nombres.has(elegido.nodo)) {
        nombres.clear()
        nombres.add(elegido.nodo)
      }
      const mallas: THREE.Mesh[] = []
      t.raiz?.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.isMesh && (desdeLaSesion || m.visible) && nombres.has(m.name)) mallas.push(m)
      })
      if (mallas.length === 0) {
        // Dos causas distintas con dos arreglos distintos (D-176). Antes las dos decían «encienda la capa», y en una
        // cirugía sin ninguna pieza de piel la consola mandaba a encender una capa que ya estaba encendida.
        const capa = plano === 'piel' ? 'piel' : plano === 'fascia' ? 'fascia' : 'músculo'
        aviso(
          nombres.size === 0
            ? `Ninguna pieza de este modelo es ${capa}: márquela en «Piezas» del editor del caso (o «Rellenar desde el modelo»).`
            : plano === 'piel'
              ? 'No hay piel visible que cortar: encienda la capa «Piel».'
              : plano === 'fascia'
                ? 'No hay fascia visible que cortar: encienda la capa «Fascia».'
                : 'No hay músculo visible que cortar: encienda la capa «Músculo».',
        )
        return undefined
      }

      // ¿Es otra incisión o alarga una? (P-003 E4). Antes un trazo nuevo cerraba la herida de su capa: un segundo
      // abordaje en la piel borraba el primero. Ahora las incisiones se suman, y un trazo que arranca o termina a
      // menos de 5 mm del extremo de una de su capa la **alarga** (abrir en dos tiempos). Al recargar la sesión,
      // rehacer o hacer la herida de una disección no se pregunta: cada una ya sabe cuál es.
      let id = idPedido ?? reemplaza
      let puntosDelCorte: Punto[] = trazo.map((q) => [q.x, q.y, q.z])
      let normalesDelCorte: Punto[] = t.normalesDelTrazo.map((q) => [q.x, q.y, q.z])
      let alargada = false
      // Un trazo que va por encima de una incisión de su capa la repasa (D-410): no corta nada nuevo donde va encima,
      // lo que sale por una punta la alarga y lo que sale por un lado es otra. Antes era otra incisión tendida sobre la
      // primera, o una que iba y volvía sobre sí misma, y con los separadores la piel quedaba en pedazos.
      let recortado = false
      // Un trazo que cruza una incisión (D-415): no corta encima de la herida, y lo que sale de ella a cada lado nace en su
      // línea. Se corta primero el pedazo principal y después cada rama. Junto a una punta, lo principal es la incisión
      // acortada hasta el cruce, y antes que ella se corta la barra, el trazo nuevo entero, que es en lo que nace.
      // Todos son una sola incisión con la que cruzaron (D-420): cada pedazo guarda en cuál nace (`nace`), al cortarse deja
      // aparte lo de enfrente de ella y se abre en su labio, y el panel, el paso y deshacer los tratan juntos.
      let ramas: PedazoDeIncision[] = []
      let enElCruce = false
      // El trazo salió en ángulo de una punta: nace en ella, en L, en vez de alargarla quebrada (D-420).
      let enCodo = false
      let tramoQueQueda: readonly [number, number] | undefined
      let nacePrincipal: readonly Nacimiento[] | undefined
      let barra: PedazoDeIncision | undefined
      // Un trazo de verdad, que se decide aquí; lo demás —la sesión, rehacer, la disección, las ramas— ya sabe qué es.
      const deUnTrazo = id === undefined && !desdeLaSesion && !esRehacer && !deDiseccion && !esRama
      // El trazo se pinchó en la malla de ahora, y se corta en la de reposo (D-416): cada punto que cae sobre algo movido
      // —una herida abierta, lo que apartan los Farabeuf— va al tejido que se tenía debajo. Se decide antes con el trazo
      // tal como se ve, que es con lo que están medidos el repaso y el cruce, y se lleva después lo que se va a cortar.
      // Las ramas y la barra, también aquí: cuando se corten, la malla ya habrá cambiado con lo principal.
      let alReposo: ((p: Punto, n: Punto) => { p: Punto; n: Punto }) | null = null
      // Antes que nada, el trazo baja del bulto de la piel (D-421): lo que se ve está hinchado sobre el trozo desplazado o
      // la placa, y las incisiones de antes, el repaso y el cruce se miden sin él.
      // El del bisturí profundo, además, en la fascia (`enLaFascia`). Salvo con un músculo elegido: ese trazo se pinchó en él a
      // través de lo que lo tapa (P-003 E10), y subirlo a la fascia sería apartarlo de lo que se eligió.
      const conMusculoElegido = plano === 'musculo' && ultimas.current.musculoObjetivo?.accion === 'cortar'
      if (deUnTrazo) {
        ;({ puntos: puntosDelCorte, normales: normalesDelCorte } =
          plano === 'piel'
            ? enLaPiel(mallas, puntosDelCorte, normalesDelCorte)
            : conMusculoElegido
              ? bajarDelBulto(mallas, puntosDelCorte, normalesDelCorte)
              : enLaFascia(mallas, puntosDelCorte, normalesDelCorte))
      }
      if (deUnTrazo) {
        const conReposo = mallas.map(conSuReposo).filter((m): m is MallaConReposo => m !== null)
        if (conReposo.length > 0) {
          const llevados = llevarAlReposo(puntosDelCorte, normalesDelCorte, conReposo, 0.1 * unidadesPorMm, 0.05 * unidadesPorMm)
          if (llevados.some((l) => l !== null)) alReposo = porElTrazo(puntosDelCorte, llevados, normalesDelCorte, 1e-3 * unidadesPorMm)
        }
      }
      if (deUnTrazo) {
        const decision = decidirEnSuCapa(plano, puntosDelCorte, normalesDelCorte)
        if (decision.tipo === 'repaso') {
          // Nada que cortar: la guía vuelve a ser la incisión que se repasó, que es lo que mide el paso, y se dice por qué
          // no pasó nada. Un trazo de más no es una incisión de más.
          const repasada = (t.cortes ?? []).find((c) => c.id === decision.id)
          if (repasada) {
            t.puntosDelTrazo = repasada.puntos.map(([x, y, z]) => ({ x, y, z }))
            t.normalesDelTrazo = repasada.normales.map(([x, y, z]) => ({ x, y, z }))
            dibujarTrazo(t)
            ultimas.current.alTrazar?.([...t.puntosDelTrazo], plano)
          }
          if (t.trazo) t.trazo.visible = false
          ultimas.current.alGesto?.(AVISO_DEL_REPASO[plano], 'atencion')
          pedirDibujo()
          return undefined
        }
        ramas = decision.ramas ?? []
        if (decision.tipo === 'alarga') {
          id = decision.id
          puntosDelCorte = [...decision.unida.puntos]
          normalesDelCorte = [...decision.unida.normales]
          nacePrincipal = decision.unida.nace
          alargada = true
          enElCruce = decision.enElCruce === true
          enCodo = decision.codo === true
          tramoQueQueda = decision.tramo
          barra = decision.barra
        } else {
          nacePrincipal = decision.trazo.nace
          if (decision.trazo.puntos !== puntosDelCorte) {
            // Lo que se salió por un lado de una incisión repasada: solo eso es la incisión nueva.
            puntosDelCorte = [...decision.trazo.puntos]
            normalesDelCorte = [...decision.trazo.normales]
            recortado = true
          }
        }
      }
      if (alReposo) {
        const llevar = alReposo
        const aReposo = (tr: PedazoDeIncision): PedazoDeIncision => {
          const llevados = tr.puntos.map((p, i) => llevar(p, tr.normales[i] ?? [0, 0, 1]))
          return { ...tr, puntos: llevados.map((l) => l.p), normales: llevados.map((l) => l.n) }
        }
        const principal = aReposo({ puntos: puntosDelCorte, normales: normalesDelCorte })
        puntosDelCorte = [...principal.puntos]
        normalesDelCorte = [...principal.normales]
        ramas = ramas.map(aReposo)
        if (barra) barra = aReposo(barra)
      }
      // Cada pedazo que nace en otra incisión pasa su línea un milímetro (D-420), ya en reposo: así su grieta llega al
      // labio de la otra y la esquina se abre. Lo que viene de la sesión o se rehace ya se guardó así.
      if (deUnTrazo) {
        const pasa = PASADO_DE_LA_LINEA_MM * unidadesPorMm
        const principal = cruzarLaLinea({ puntos: puntosDelCorte, normales: normalesDelCorte, nace: nacePrincipal ? [...nacePrincipal] : undefined }, pasa)
        puntosDelCorte = [...principal.puntos]
        normalesDelCorte = [...principal.normales]
        ramas = ramas.map((r) => cruzarLaLinea(r, pasa))
        if (barra) barra = cruzarLaLinea(barra, pasa)
      }
      const previo = id !== undefined ? (t.cortes ?? []).find((c) => c.id === id) : undefined
      // Lo que ya estaba cortado antes de este trazo, mirado antes de cerrar la incisión que se alarga: alargarla la
      // cierra y la corta otra vez entera, y el vaso que partió la primera mitad no es otra lesión (P-012 E6).
      const yaCortadas = new Set([...(t.heridas?.values() ?? [])].flat().map((h) => h.malla.name))
      if (id === undefined) id = t.siguienteIncision = (t.siguienteIncision ?? 0) + 1
      else t.siguienteIncision = Math.max(t.siguienteIncision ?? 0, id)
      // Lo que nace en la incisión que se rehace tiene que ir después de ella en la malla (D-420): se deja aparte lo de
      // enfrente de ella, y eso solo se sabe con ella cortada. Se cierra antes, y se vuelve a cortar al final.
      const descendientes = previo ? lasQueNacenEn(t.cortes ?? [], id) : []
      for (const d of [...descendientes].reverse()) if (d.id !== undefined) cerrarLaIncision(t, d.id, { conSusSeparadores: true })
      // La incisión de antes que se alarga o se reemplaza se cierra para hacerla de nuevo: sus separadores y sus
      // pinzas se quedan, son suyos.
      if (previo) cerrarLaIncision(t, id, { conSusSeparadores: true })
      // Acortada en un cruce (D-415): lo puesto a lo largo de ella se queda en el mismo sitio de la piel. Su posición es una
      // fracción del largo, y sin esto un Farabeuf a un cuarto de la incisión saltaba 5 mm hacia la punta que se cerró.
      if (tramoQueQueda) {
        const [desde, hasta] = tramoQueQueda
        reubicarLoPuesto(t, plano, id, (p) => Math.min(1, Math.max(0, (p - desde) / Math.max(1e-9, hasta - desde))))
      }
      // Las incisiones de antes en que nace un pedazo, por su número: la barra todavía no lo tiene, y la que se cerró ya no
      // está (un trazo que cruza dos veces la misma incisión, junto a su punta).
      const naceGuardado = (nace: readonly Nacimiento[] | undefined, idDeLaBarra?: number): NaceGuardado[] => {
        const hay = new Set((t.cortes ?? []).map((c) => c.id))
        return (nace ?? []).flatMap((n) => {
          const incision = n.en === 'barra' ? idDeLaBarra : n.en
          return incision !== undefined && hay.has(incision) ? [{ incision, punto: [n.punto[0], n.punto[1], n.punto[2]] as P3 }] : []
        })
      }
      // Otro pedazo del mismo gesto, con su propio trazo: la barra o una rama.
      const cortarPedazo = (pedazo: PedazoDeIncision, idDeLaBarra?: number): number | undefined => {
        const guia = { puntos: t.puntosDelTrazo, normales: t.normalesDelTrazo }
        t.puntosDelTrazo = pedazo.puntos.map(([x, y, z]) => ({ x, y, z }))
        t.normalesDelTrazo = pedazo.normales.map(([x, y, z]) => ({ x, y, z }))
        const nace = naceGuardado(pedazo.nace, idDeLaBarra)
        const hecho = aplicarElCorte(plano, { quemado, esRama: true, ...(nace.length > 0 ? { nace } : {}) })
        t.puntosDelTrazo = guia.puntos
        t.normalesDelTrazo = guia.normales
        return hecho
      }
      // La barra de la T junto a una punta va antes que la incisión acortada, que nace en ella: se corta ya, con la
      // incisión de antes cerrada. Cortada con ella abierta, pasaría por encima de su herida.
      const idDeLaBarra = barra ? cortarPedazo(barra) : undefined
      const naceDelCorte: NaceGuardado[] = deUnTrazo
        ? [...naceGuardado((previo?.nace ?? []).map((n) => ({ en: n.incision, punto: n.punto }))), ...naceGuardado(nacePrincipal, idDeLaBarra)]
        : naceGuardado((naceDado ?? previo?.nace ?? []).map((n) => ({ en: n.incision, punto: n.punto })))

      const puntos = puntosDelCorte.map((p) => new THREE.Vector3(p[0], p[1], p[2]))
      const normales = normalesDelCorte.map((n) => new THREE.Vector3(n[0], n[1], n[2]))
      // Lo que mide la incisión entera, que es lo que decide cuánto se abre sola (P-015): al alargarla, la unida.
      let largoDelCorteMm = 0
      for (let i = 1; i < puntos.length; i++) largoDelCorteMm += puntos[i].distanceTo(puntos[i - 1]) / unidadesPorMm
      const deExtremoAExtremo = puntos[puntos.length - 1].clone().sub(puntos[0])
      const cruzaLaPiel = plano === 'piel' ? cuantoCruzaLaPiel(mallas, deExtremoAExtremo) : 0
      // Un plano hondo se aparta paralelo a la piel cortada que tiene encima, no por su propia tangente (P-015): la
      // hoja de un separador lleva la pared entera, y sobre la cresta de la tibia la fascia, a 30° de la piel, subía
      // por encima de ella al abrirse.
      const pieles = plano === 'piel' ? [] : (t.heridas?.get('piel') ?? [])
      const normalesDeEncima = pieles.length > 0 ? puntos.map((p) => normalDeLaPielEncima(pieles, p, unidadesPorMm)) : undefined
      // De qué lado de cada incisión en que nace está el pedazo (D-420): su punto del medio, lejos de las dos puntas. Una
      // punta está en la línea de la otra, o la pasa un milímetro, y no dice de qué lado queda.
      const naceDe =
        naceDelCorte.length > 0
          ? naceDelCorte.map((n) => ({ incision: n.incision, punto: deP3(n.punto), lado: puntoDelMedio(puntos) }))
          : undefined
      // Lo profundo se corta hasta el hueso que tiene debajo, y no más (P-018 U3, O-098). La piel no: su corte es de 14 mm,
      // y en su plano no hay nada detrás del hueso que partir.
      const honduras =
        plano === 'piel'
          ? undefined
          : hondurasHastaElHueso(t, ultimas.current.piezas, puntos, normales, PROFUNDIDAD_DEL_CORTE_HONDO_MM * unidadesPorMm, unidadesPorMm)
      const parametrosDe = (malla: THREE.Mesh) => ({
        // La piel es fina; la fascia y los planos profundos empiezan bajo ella y bajo la grasa.
        profundidad: (plano === 'piel' ? 14 : PROFUNDIDAD_DEL_CORTE_HONDO_MM) * unidadesPorMm,
        profundidades: honduras,
        alcance: 30 * unidadesPorMm,
        // La piel arrastra más lejos que lo de debajo: la aparta un Farabeuf (D-421).
        arrastre: plano === 'piel' ? ARRASTRE_DE_LA_PIEL_MM * unidadesPorMm : undefined,
        unidadesPorMm,
        incision: id,
        // La piel tiene grosor: dermis y grasa entre sus dos caras (D-331), y el corte levanta la pared que se ve al
        // abrir (D-333). La fascia superficial, que se corta con ella, es una lámina y no la encuentra.
        pared: plano === 'piel' ? GROSOR_MAXIMO_DE_LA_PIEL_MM * unidadesPorMm : undefined,
        // El tejido cortado se aparta solo (P-015): cada plano lo suyo, el músculo según el trazo vaya a lo largo de sus
        // fibras o las cruce, y la piel según cruce sus líneas de tensión (D-422). Las mallas que se cortan juntas en un
        // plano —la piel y su fascia superficial— se retraen lo mismo, y así el labio de una queda bajo el de la otra.
        retraccion:
          retraccionDelLabioMm(plano, largoDelCorteMm, plano === 'musculo' ? cuantoCruzaElTrazo(malla, deExtremoAExtremo) : cruzaLaPiel) *
          unidadesPorMm,
        // Y la malla se afina alrededor del corte, para que lo que se aparta se doble en curva y no en facetas.
        afinar: ARISTA_JUNTO_AL_CORTE_MM * unidadesPorMm,
        normalesDeEncima,
        // Lo de debajo de la piel no deja líneas rojas en el fondo de la herida (D-411).
        hondo: plano !== 'piel',
        naceDe,
        // Y la piel que un separador aprieta detrás del labio se arruga, menos si el corte cruza sus líneas (D-423).
        cruzaLaTension: plano === 'piel' ? cruzaLaPiel : undefined,
      })
      const hechas: HeridaEnCapa[] = []
      for (const malla of mallas) {
        // Se corta la piel sin abultar: con el bulto dentro, la herida se cerraría abultada (`abultamientoEnLaEscena.ts`).
        quitarElAbultamiento(malla)
        const herida = cortarCapa(malla, puntos, normales, parametrosDe(malla))
        if (herida) hechas.push(herida)
      }
      if (hechas.length === 0) {
        // Si se reemplazaba una incisión y el trazo nuevo no cortó nada, se rehace la que había: la incisión buena
        // no se pierde por un clic de más.
        if (previo && !esRehacer) {
          if (tramoQueQueda) {
            const [desde, hasta] = tramoQueQueda
            reubicarLoPuesto(t, plano, id, (p) => desde + p * (hasta - desde))
          }
          t.puntosDelTrazo = previo.puntos.map(([x, y, z]) => ({ x, y, z }))
          t.normalesDelTrazo = previo.normales.map(([x, y, z]) => ({ x, y, z }))
          aplicarElCorte(plano, { desdeLaSesion: true, esRehacer: true, deDiseccion, id, quemado: previo.quemado, ...(previo.nace ? { nace: previo.nace } : {}) })
        }
        // Y lo que nacía en ella vuelve a nacer en ella (D-420).
        volverACortar(t, descendientes)
        // Lo que se rehace calla: quien lo pidió ya dijo lo suyo.
        if (!esRama && !esRehacer) aviso('El trazo no atraviesa ninguna malla de esa capa.')
        return undefined
      }
      // Un músculo retraído que se corta conserva el sitio en que se lo veía (P-004 E5): la malla nueva parte de esas
      // posiciones, y la retracción de antes —con las originales de la malla vieja— ya no podría deshacerse.
      const cortadosRetraidos = (t.retracciones ?? []).filter((r) => hechas.some((h) => h.malla === r.malla))
      if (cortadosRetraidos.length > 0) {
        t.retracciones = (t.retracciones ?? []).filter((r) => !cortadosRetraidos.includes(r))
        // La hoja que apartaba entero lo que se cortó (D-466) vuelve a su ventana: lo que sostenía ya no es una pieza.
        devolverAlPlanoDeAntes(t, cortadosRetraidos.map((r) => r.id))
        ultimas.current.alRetraer?.(estadoDeLasRetracciones(t))
      }
      // Un borde quemado se ve: más oscuro, casi negro.
      if (quemado) {
        for (const h of hechas) {
          h.quemado = true
          ;(h.cinta.material as THREE.MeshBasicMaterial).color.set(0x2a1d16)
          refrescarBordes(h)
        }
      }
      t.heridas.set(plano, [...(t.heridas.get(plano) ?? []), ...hechas])
      t.ultimaHerida = plano
      t.ultimaIncision = id
      // La piel recién cortada sangra (P-017 E15): unos puntos a lo largo de la incisión, que hay que detener antes de cerrar. Solo
      // con un trazo de verdad, como las lesiones de abajo: lo que rehace la sesión, alargar la misma incisión o volver a cortarla
      // no la hace sangrar otra vez (`sangrarEnLaIncision` no suma a una incisión que ya tiene los suyos).
      // Apagado por ahora (D-453): `LA_PIEL_SANGRA`.
      if (LA_PIEL_SANGRA && plano === 'piel' && !desdeLaSesion && !esRehacer && !deDiseccion && t.escena) {
        t.sangrado ??= crearSangrado(t.escena)
        const nuevos = sangrarEnLaIncision(t.sangrado, hechas[0], largoDelCorteMm, !!ultimas.current.instrumento?.electro)
        if (nuevos.length > 0) {
          posarElSangrado(t.sangrado, t.heridas.get('piel') ?? [], unidadesPorMm)
          t.avisoDelSangradoAlCerrar = false
          const texto = textoAlSangrar(nuevos)
          if (texto) ultimas.current.alGesto?.(texto, 'atencion')
        }
      }
      // Un vaso o un nervio que el trazo de ahora partió es una complicación (P-012 E6). Solo con un trazo de verdad: lo
      // que rehace la sesión o una incisión ya se contó cuando pasó.
      if (!desdeLaSesion && !esRehacer && !deDiseccion) {
        // Antes que las lesiones: si la incisión es de más, el registro lo dice antes que lo que partió.
        // Un trazo que cruza una incisión o nace en ella es la misma incisión (D-420): se cuenta con el número del grupo, que
        // es el de la primera, y no es una incisión de más. D-415 contaba la primera rama de la T junto a una punta como
        // otra, y la T de un solo gesto salía «incisión de más». Las ramas y la barra son el mismo gesto: no cuentan aparte.
        if (deUnTrazo && (!previo || enElCruce)) {
          const delGrupo = unionesDe([...(t.cortes ?? []), { id, nace: naceDelCorte }]).get(id) ?? id
          ultimas.current.alIncidir?.({ id: delGrupo, capa: plano })
        }
        for (const herida of hechas) {
          if (yaCortadas.has(herida.malla.name)) continue
          const pieza = ultimas.current.piezas.find((p) => p.nodo === herida.malla.name)
          if (!pieza || !esEstructuraNoble(pieza.rol)) continue
          ultimas.current.alLesionar?.({ rol: pieza.rol, nombre: pieza.etiqueta?.trim() || pieza.nodo, como: 'corte' })
        }
      }
      // Un corte nuevo cambia la piel por debajo de las puntadas de antes: se quitan, y con ellas lo que
      // habían cerrado. Sin esto la sutura vieja seguía diciendo «cerrada al 100 %» sobre una herida abierta.
      t.aperturaAntesDeCoser = undefined
      if (t.sutura && t.sutura.puntos.length > 0) {
        t.sutura.puntos.length = 0
        t.sutura.tension = 0
        t.sutura.tensiones = {}
        t.sutura.planoActivo = undefined
        refrescarSutura(t, ultimas.current.milimetrosPorUnidad, ultimas.current.alCoser, null, ultimas.current.alHerir)
      }
      t.cortes = [
        ...(t.cortes ?? []),
        {
          id,
          plano,
          puntos: puntosDelCorte.map((p) => [p[0], p[1], p[2]]),
          normales: normalesDelCorte.map((n) => [n[0], n[1], n[2]]),
          quemado,
          ...(naceDelCorte.length > 0 ? { nace: naceDelCorte } : {}),
        },
      ]
      // Las pinzas puestas antes de que hubiera herida (donde «irá la incisión») son de la primera de la piel.
      if (plano === 'piel') for (const q of t.pellizcos ?? []) if (q.datos.incision === undefined) q.datos.incision = id
      // Los puntos de una disección roma anterior en este plano ya no valen: la herida es otra.
      if (!deDiseccion && t.diseccion?.capa === plano) {
        t.diseccion.nodos = []
        t.diseccion.posiciones = []
        t.diseccion.incision = undefined
      }
      actualizarLaProfundidad(t)
      // La herida de un trazo de ahora no nace abierta: se abre detrás de la hoja (P-015). Va antes de reaplicar los
      // separadores, que ya la dibujan: así el primer cuadro es el de los labios todavía juntos. Lo que rehace la sesión
      // o una incisión ya se abrió en su día, y aparece como quedó.
      const seAbreAhora = !desdeLaSesion && !esRehacer && !sinMovimiento()
      if (seAbreAhora) for (const h of hechas) h.asentada = 0
      // La herida nueva se abre con lo que le toca —separadores, pinzas y la disección en curso, capa por capa—,
      // y no como la primera que hubiera: la del músculo no se abre con lo que abre la de la piel.
      reaplicarSeparadores(t, ultimas.current)
      if (seAbreAhora) retraerAlCortar(hechas)
      // «Acompañar el bisturí» (P-003 E3): la pareja de pinzas y la de separadores más cercanas a la punta se corren
      // tras ella. Solo con un corte hecho por el residente: ni al recargar la sesión ni al rehacer ni la disección.
      if (ultimas.current.acompanarAlBisturi && !desdeLaSesion && !esRehacer && !deDiseccion && !esRama) acompanarAlCorte(t, ultimas.current, plano, id)
      // Las ramas del cruce (D-415), cada una con su trazo: así se guardan en la sesión y se recargan una por una, en orden,
      // después de aquello en que nacen. Con ello son una sola incisión (D-420).
      const idsDeLasRamas = ramas.map((rama) => cortarPedazo(rama, idDeLaBarra)).filter((x): x is number => x !== undefined)
      // Lo que nacía en la incisión que se rehízo vuelve a nacer en la de ahora.
      volverACortar(t, descendientes)
      if (!esRama) t.ultimaIncision = id
      const estado = estadoDeLasHeridas(t, ultimas.current.milimetrosPorUnidad)
      if (deUnTrazo) {
        const delGrupo = unionesDe(t.cortes ?? []).get(id) ?? id
        const fila = estado?.incisiones.find((r) => r.id === delGrupo)
        const enPedazos = (fila?.tramosMm?.length ?? 0) > 1
        const medida = fila ? medidaDeLaIncision(fila) : ''
        // Alargar una incisión (P-013, pedido 15: «necesito poder extender incisiones que me hayan quedado cortas»): lo
        // que mide el paso es la incisión entera, y no el pedazo que se acaba de añadir. Antes el trazo nuevo, solo, salía
        // «corta» y se castigaba justo lo que había que hacer. La consola recibe la unida como si fuera el trazo.
        // Lo mismo con lo que queda de un trazo que repasó una incisión y se salió por un lado (D-410): mide lo que se cortó.
        // Y con una T o una cruz (D-420), lo que mide la incisión entera, que es la suma de sus pedazos: la guía es lo
        // principal, pero lo que se mide va aparte, porque no hay una raya que mida eso.
        if (alargada || recortado || enPedazos) {
          t.puntosDelTrazo = puntosDelCorte.map(([x, y, z]) => ({ x, y, z }))
          t.normalesDelTrazo = normalesDelCorte.map(([x, y, z]) => ({ x, y, z }))
          dibujarTrazo(t)
          ultimas.current.alTrazar?.([...t.puntosDelTrazo], plano, fila?.largoMm)
        }
        if (enElCruce) {
          ultimas.current.alGesto?.(
            `El trazo cruzó la incisión cerca de su punta: el pedacito de punta del otro lado se cerró, y las dos quedan unidas en una sola incisión en T, de ${medida}.`,
            'bien',
          )
        } else if (enCodo) {
          ultimas.current.alGesto?.(
            `El trazo sale en ángulo de la punta de la incisión: no la alarga quebrada, nace en ella. Es una sola incisión, en L, de ${medida}.`,
            'bien',
          )
        } else if (alargada) {
          ultimas.current.alGesto?.(
            enPedazos ? `Incisión alargada: ahora mide ${medida}, con lo que nace en ella.` : `Incisión alargada: ahora mide ${medida} de punta a punta.`,
            'bien',
          )
        } else if (ramas.length > 0) {
          ultimas.current.alGesto?.(
            `El trazo cruza una incisión: encima de la herida no corta nada, y lo que sale a cada lado nace en ella. Es una sola incisión, de ${medida}.`,
            'bien',
          )
        } else if (enPedazos) {
          ultimas.current.alGesto?.(`El trazo nace en una incisión: con ella es una sola, de ${medida}.`, 'bien')
        }
        // Deshacer deshace el gesto entero (D-420): todos sus pedazos y, si alargó o acortó una incisión, la deja como
        // estaba. D-415 deshacía solo la última rama.
        t.ultimoGesto = {
          piezas: [idDeLaBarra, id, ...idsDeLasRamas].filter((x): x is number => x !== undefined),
          ...(previo ? { antes: previo } : {}),
          ...(tramoQueQueda ? { tramo: tramoQueQueda } : {}),
        }
      } else if (!esRama && !desdeLaSesion && !esRehacer) {
        // La herida de una disección: deshacer la cierra, como siempre.
        t.ultimoGesto = undefined
      }
      // La línea roja era la guía; con la herida abierta flotaría en el aire.
      if (t.trazo) t.trazo.visible = false
      ultimas.current.alHerir?.(estado)
      pedirDibujo()
      return id
    }
    taller.current.aplicarElCorte = aplicarElCorte

    /**
     * El agujero de la placa **fijada** sobre el que apunta el cursor, o `null`: con la placa fijada, la broca sobre un
     * agujero se centra en su eje (P-003 E6). Sin placa, o sin fijar, o lejos de todos, se perfora donde se apunte.
     */
    const agujeroParaLaBroca = (golpe: THREE.Intersection): number | null => {
      const placa = taller.current.implantes?.placa
      if (!placa?.fijada) return null
      const sobre = rayo.intersectObject(placa.grupo, true)[0]?.point ?? golpe.point
      return agujeroBajoElPunto(placa, sobre, 7)
    }

    /**
     * Por dónde entra la broca en un agujero con rosca (P-017 E7): por la guía roscada enroscada en él, por el eje; sin ella, a pulso,
     * por donde se mira —la mano sigue a la vista—, torcida del eje los grados que hay entre la mirada y él, hasta el tope de la
     * escena. Antes entraba siempre por el eje, con guía o sin ella, y perforar a pulso no costaba nada. `null` en un agujero sin rosca,
     * en la parte oval de un combinado, y para lo que no es una broca: el avellanador y el machuelo tallan, y la aguja no se bloquea.
     */
    const inclinacionEnLaRosca = (
      placa: NonNullable<ImplantesEnEscena['placa']>,
      agujero: number,
    ): { salida: THREE.Vector3; anguloGrados: number; conGuia: boolean } | null => {
      const config = ultimas.current.instrumento?.perfora
      if (!config || config.talla || config.alambre) return null
      const rosca = roscaDelAgujero(placa, agujero)
      if (rosca === 'liso' || (rosca === 'combinado' && parteDelCombinadoEnLaPlaca(placa, agujero) === 'oval')) return null
      const normal = placa.normal.clone().normalize()
      const guia = taller.current.guiaEnElAgujero
      if (guia?.indice === agujero && guia.extremo === 'roscada') return { salida: normal, anguloGrados: 0, conGuia: true }
      // El rayo va de la cámara al punto donde se apunta: es la mirada, hacia dentro.
      const mirada = rayo.ray.direction.clone().normalize()
      const haciaDentro = normal.clone().negate()
      const angulo = anguloSinGuia(mirada.dot(haciaDentro))
      const deLado = mirada.clone().addScaledVector(haciaDentro, -mirada.dot(haciaDentro))
      if (angulo < 0.05 || deLado.lengthSq() < 1e-12) return { salida: normal, anguloGrados: 0, conGuia: false }
      deLado.normalize()
      const r = radianes(angulo)
      const entra = haciaDentro.multiplyScalar(Math.cos(r)).addScaledVector(deLado, Math.sin(r)).normalize()
      return { salida: entra.negate(), anguloGrados: Math.round(angulo * 10) / 10, conGuia: false }
    }

    /**
     * Cuánta piel sin abrir hay entre el punto de entrada en el hueso y fuera, por donde vendría la broca (P-017 E8), en mm: de la
     * piel al hueso. `null` si no hay: la herida está abierta ahí, o el caso no trae piel. El rayo va de fuera hacia el hueso, para
     * dar en la cara de fuera de la piel, y cuenta también la piel apagada en la consola: apagarla deja verla, no la quita. La herida
     * abierta sí la quita, porque sus labios se apartaron.
     */
    const pielHastaElHueso = (entrada: THREE.Vector3, salida: THREE.Vector3): number | null => {
      // No `mallasConRol`, que deja fuera lo apagado: con la piel apagada para ver el hueso, la broca la atravesaría sin aviso.
      const raiz = taller.current.raiz
      if (!raiz) return null
      const esPiel = new Set(ultimas.current.piezas.filter((p) => p.rol === 'piel').map((p) => p.nodo))
      const pieles: THREE.Mesh[] = []
      raiz.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.isMesh && esPiel.has(m.name) && !esDeInterfazDelModelo(m)) pieles.push(m)
      })
      if (pieles.length === 0) return null
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const lejos = 300 * unidadesPorMm
      const desde = entrada.clone().addScaledVector(salida, lejos)
      const r = new THREE.Raycaster(desde, salida.clone().negate(), 0, lejos - 0.5 * unidadesPorMm)
      const golpe = r.intersectObjects(pieles, false)[0]
      return golpe ? (lejos - golpe.distance) / unidadesPorMm : null
    }

    /**
     * La broca que entra por la camisa puesta (P-017 E8): en un agujero de placa, el del agujero donde se puso la camisa; fuera de la
     * placa, si apunta a menos de 8 mm de donde apoya, entra por ella, por su eje, que es el que se eligió al ponerla. Lo que no es
     * una broca —el avellanador, el machuelo, la aguja— no pasa por la camisa.
     */
    const porLaCamisa = <
      T extends { agujero?: number; orificio?: { id: string }; entrada: THREE.Vector3; dirEntra: THREE.Vector3; salida: THREE.Vector3; anguloConElEje: number },
    >(
      t: T,
    ): T & { porLaCamisa?: boolean } => {
      const c = taller.current.camisaPuesta
      const config = ultimas.current.instrumento?.perfora
      if (!c || !config || config.talla || config.alambre) return t
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      if (t.agujero !== undefined) return c.agujero === t.agujero ? { ...t, porLaCamisa: true } : t
      // En un orificio del clavo (P-017 E10), la camisa puesta sobre ese orificio: la broca sigue su línea, que es la misma.
      if (t.orificio) return c.orificio === t.orificio.id ? { ...t, porLaCamisa: true } : t
      if (c.agujero !== undefined || t.entrada.distanceTo(c.entrada) > 8 * unidadesPorMm) return t
      return { ...t, entrada: c.entrada.clone(), dirEntra: c.dirEntra.clone(), salida: c.salida.clone(), anguloConElEje: c.anguloConElEje, porLaCamisa: true }
    }

    /**
     * Pone la camisa donde se apunta (P-017 E8): una incisión punzante y el trocar, que baja romo por la camisa hasta el hueso y se
     * retira. Va por donde iría la broca —el eje del agujero de la placa, o la normal del hueso con la inclinación elegida—, con la
     * boca dentada en el hueso. Solo a través de la piel cerrada: en abierto no hay tejido que apartar.
     */
    const ponerLaCamisa = () => {
      const t = taller.current
      const golpe = huesoBajoElCursor()
      const avisar = (texto: string, atencion: boolean) => {
        t.decir?.(texto)
        ultimas.current.alFijar?.(estadoDeLaFijacion(t), { tipo: 'aviso', texto, atencion })
      }
      if (!golpe) {
        avisar(avisoAlPonerLaCamisa({ sobreElHueso: false, cruzaLaPiel: false })!, false)
        return
      }
      const tr = trayectoriaDeBroca(golpe)
      const tejidoMm = pielHastaElHueso(tr.entrada, tr.salida)
      const aviso = avisoAlPonerLaCamisa({ sobreElHueso: true, cruzaLaPiel: tejidoMm !== null })
      if (aviso) {
        avisar(aviso, false)
        return
      }
      quitarLaCamisa(t)
      let modelo: THREE.Object3D | null = null
      const herramienta = t.herramienta
      if (herramienta && t.escena) {
        modelo = clonarConRecursos(herramienta.raiz, true)
        modelo.visible = true
        // El trocar ya salió: se esconde, y queda la camisa con su camisa de broca, por donde entra la broca.
        modelo.traverse((o) => {
          o.raycast = () => {}
          if (/^trocar|collarin_trocar/.test(o.name)) o.visible = false
        })
        // El modelo va con la boca dentada en el origen y el largo a +Y (`fijacion2.py`): la boca en el hueso, el largo hacia fuera.
        modelo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tr.salida)
        modelo.position.copy(tr.entrada)
        modelo.name = 'camisa-puesta'
        t.escena.add(modelo)
        modelo.updateMatrixWorld(true)
      }
      t.camisaPuesta = {
        url: ultimas.current.instrumento?.url,
        entrada: tr.entrada.clone(),
        dirEntra: tr.dirEntra.clone(),
        salida: tr.salida.clone(),
        anguloConElEje: tr.anguloConElEje,
        ...(tr.agujero !== undefined ? { agujero: tr.agujero } : {}),
        ...(tr.orificio ? { orificio: tr.orificio.id } : {}),
        tejidoMm,
        modelo,
      }
      const texto = textoDeLaCamisaPuesta(tejidoMm)
      t.decir?.(texto)
      ultimas.current.alFijar?.(estadoDeLaFijacion(t), { tipo: 'guia', texto, atencion: false })
      t.pedirDibujo?.()
    }

    /**
     * El orificio del clavo a cuya altura se apunta (P-005 E6): donde el rayo del cursor pasa más cerca del eje del clavo. Así se apunta
     * como se mira en la fluoroscopia, al orificio y no a la superficie del hueso, que por la perspectiva cae unos milímetros más arriba
     * o más abajo. `lejos` si el más cercano queda a más de 25 mm; `null` sin clavo. Desde P-017 E10 lo usan también la broca, la camisa
     * y el medidor, y no solo el perno.
     */
    const orificioDelClavoBajoElRayo = (
      golpe: THREE.Intersection,
    ): { o: OrificioDelClavo; s: number; desviacionMm: number; lejos: boolean } | 'sin-orificios' | null => {
      const e = taller.current.enclavado
      if (!e?.clavo || !e.entrada) return null
      const mm = ultimas.current.milimetrosPorUnidad || 1000
      const canal = e.entrada.canal
      const rd = rayo.ray.direction
      const ld = canal.direccion
      const w0 = rayo.ray.origin.clone().sub(canal.origen)
      const cosenoEntreEjes = rd.dot(ld)
      const denominador = 1 - cosenoEntreEjes * cosenoEntreEjes
      const porLaRecta =
        (denominador > 1e-6 ? (ld.dot(w0) - cosenoEntreEjes * rd.dot(w0)) / denominador : golpe.point.clone().sub(canal.origen).dot(ld)) * mm
      // Lo medido por la recta del canal, llevado a lo largo del clavo curvo (P-017 E12), que es como se cuentan sus orificios.
      const alLargoDelClic = alLargoDelTrayecto(e, porLaRecta)
      let mejor: { o: OrificioDelClavo; s: number } | null = null
      for (const o of e.clavo.orificios) {
        const s = posicionDelOrificioMm(e.clavo, o)
        if (!mejor || Math.abs(alLargoDelClic - s) < Math.abs(alLargoDelClic - mejor.s)) mejor = { o, s }
      }
      if (!mejor) return 'sin-orificios'
      const desviacionMm = alLargoDelClic - mejor.s
      return { ...mejor, desviacionMm, lejos: Math.abs(desviacionMm) > 25 }
    }

    /**
     * La línea por la que se bloquea un orificio del clavo: de lado a lado del hueso por la altura del orificio, corrida `corrimientoMm`
     * a lo largo del clavo, entrando por el lado del brazo del arco (`canal.transversal`) si por ahí hay hueso. La entrada es donde la
     * línea toca la cortical cercana, y `alEjeMm`, lo que hay de ahí al eje del clavo. `null` si la línea no cruza el hueso.
     */
    const lineaDelOrificio = (s: number, corrimientoMm: number): { entrada: THREE.Vector3; haciaDentro: THREE.Vector3; alEjeMm: number } | null => {
      const e = taller.current.enclavado
      if (!e?.entrada) return null
      const mm = ultimas.current.milimetrosPorUnidad || 1000
      const unidades = 1 / mm
      const canal = e.entrada.canal
      // En el clavo curvo (P-017 E12), por el punto del clavo y perpendicular a él ahí: el orificio cruza el clavo, no la recta del canal.
      const donde = enElTrayecto(e, s + corrimientoMm, mm)!
      const centro = donde.punto
      const huesosDelClavo = [e.entrada.proximal, e.entrada.distal].filter((x): x is THREE.Object3D => !!x)
      for (const h of huesosDelClavo) h.updateMatrixWorld(true)
      // Por fuera primero en un cefalomedular (P-017 E11): el bloqueo distal del PFNA entra por la camisa del brazo, del lado lateral.
      const deLado = (e.clavo && llevaHoja(e.clavo.nombre) ? lateralDelClavo(e) : null) ?? transversalDelClavo(e) ?? canal.transversal
      const primero = deLado.clone().addScaledVector(donde.tangente, -deLado.dot(donde.tangente)).normalize()
      for (const signo of [1, -1]) {
        const lado = primero.clone().multiplyScalar(signo)
        const origen = centro.clone().addScaledVector(lado, 120 * unidades)
        const golpeDelRayo = new THREE.Raycaster(origen, lado.clone().negate(), 0, 400 * unidades).intersectObjects(huesosDelClavo, true)[0]
        if (golpeDelRayo) return { entrada: golpeDelRayo.point.clone(), haciaDentro: lado.clone().negate(), alEjeMm: golpeDelRayo.point.distanceTo(centro) * mm }
      }
      return null
    }

    /** Cómo entraría la broca por este golpe, con la inclinación que eligió quien la usa. */
    const trayectoriaDeBroca = (
      golpe: THREE.Intersection,
    ): Omit<Perforacion, 'profundidad' | 'maxima' | 'salidaPorLaOpuesta' | 'config' | 'avanzando' | 'encendida'> => {
      const placa = taller.current.implantes?.placa
      const agujero = agujeroParaLaBroca(golpe)
      // Con una trayectoria de dos clics (P-004 E9) y sin un agujero de placa bajo el cursor, la broca va por la línea marcada: entra
      // por la entrada, hacia la salida, y no por la normal del hueso donde se apunte.
      const libre = taller.current.trayectoriaDelTornillo
      if (libre && agujero === null) {
        const eje = VECTOR_DEL_EJE[ultimas.current.ejeLargo]
        return {
          libre: true,
          entrada: libre.entrada.clone(),
          dirEntra: libre.haciaDentro.clone(),
          salida: libre.haciaDentro.clone().negate(),
          anguloConElEje: grados(Math.acos(Math.min(1, Math.abs(libre.haciaDentro.dot(eje))))),
        }
      }
      if (placa && agujero !== null) {
        // Por el eje del agujero: perpendicular a la placa, entrando por la cortical cercana.
        const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
        const eje = VECTOR_DEL_EJE[ultimas.current.ejeLargo]
        const salida = placa.normal.clone()
        const medida = medirBajoElAgujero(placa, agujero, mallasDeHueso())
        const entrada = posicionDelAgujero(placa, agujero, 'abajo').addScaledVector(salida, -(medida?.distanciaAlHuesoMm ?? 0) * unidadesPorMm)
        // En un orificio oval la broca entra donde se eligió, corrida del centro a lo largo de la placa (P-004 E10).
        const desviacionMm = formaDelAgujero(placa, agujero) === 'redondo' ? 0 : (taller.current.desviaciones?.get(agujero) ?? 0)
        if (desviacionMm !== 0) entrada.addScaledVector(ejeDeLaPlaca(placa), desviacionMm * unidadesPorMm)
        // En la rosca (P-017 E7), la broca va por la guía roscada o, a pulso, por donde se mira: se tuerce desde la entrada.
        const enLaRosca = inclinacionEnLaRosca(placa, agujero)
        if (enLaRosca) salida.copy(enLaRosca.salida)
        return {
          agujero,
          desviacionMm,
          ...(enLaRosca ? { anguloEnLaRosca: enLaRosca.anguloGrados, ...(enLaRosca.conGuia ? { conGuiaRoscada: true } : {}) } : {}),
          entrada,
          dirEntra: salida.clone().negate(),
          salida,
          anguloConElEje: grados(Math.acos(Math.min(1, Math.abs(salida.clone().negate().dot(eje))))),
        }
      }
      // A la altura de un orificio del clavo (P-017 E10), la broca va por la línea del orificio, de lado a lado: es la del perno. Con el
      // arco, por su camisa, al centro; a pulso, corrida lo que se apartó el clic, y la que se aparta demasiado choca con el clavo.
      const enElClavo = orificioDelClavoBajoElRayo(golpe)
      const enclavado = taller.current.enclavado
      if (enElClavo && enElClavo !== 'sin-orificios' && !enElClavo.lejos && enclavado?.clavo) {
        // El brazo del PFNA corto guía también el distal (P-017 E11): su camisa verde va al agujero oblongo.
        const guiado = (enElClavo.o.zona === 'proximal' || llevaHoja(enclavado.clavo.nombre)) && enclavado.arcoMontado
        const broca = punteriaDeLaBroca({ desviacionMm: enElClavo.desviacionMm, guiadoPorElArco: guiado, orificio: enElClavo.o.id })
        const corrimientoMm = broca.punteria === 'acierta' ? 0 : enElClavo.desviacionMm
        const linea = lineaDelOrificio(enElClavo.s, corrimientoMm)
        if (linea) {
          const eje = VECTOR_DEL_EJE[ultimas.current.ejeLargo]
          return {
            orificio: {
              id: enElClavo.o.id,
              punteria: broca.punteria,
              pasa: broca.pasa,
              corrimientoMm,
              guiado,
              aviso: broca.aviso,
              alClavoMm: Math.max(0, linea.alEjeMm - enclavado.clavo.diametroMm / 2),
            },
            entrada: linea.entrada,
            dirEntra: linea.haciaDentro.clone(),
            salida: linea.haciaDentro.clone().negate(),
            anguloConElEje: grados(Math.acos(Math.min(1, Math.abs(linea.haciaDentro.dot(eje))))),
          }
        }
      }
      const normal = normalDelGolpe(golpe)
      const eje = VECTOR_DEL_EJE[ultimas.current.ejeLargo]
      // El eje del hueso proyectado sobre la cortical: el sentido «a lo largo» de
      // la inclinación. Y el «a lo ancho», perpendicular a los dos.
      let a = eje.clone().sub(normal.clone().multiplyScalar(eje.dot(normal)))
      if (a.lengthSq() < 1e-8) a = new THREE.Vector3(1, 0, 0).sub(normal.clone().multiplyScalar(normal.x))
      a.normalize()
      const b = new THREE.Vector3().crossVectors(normal, a).normalize()
      const { longitudinal, transversal } = ultimas.current.inclinacionDeBroca ?? { longitudinal: 0, transversal: 0 }
      const salida = normal
        .clone()
        .addScaledVector(a, Math.tan(radianes(longitudinal)))
        .addScaledVector(b, Math.tan(radianes(transversal)))
        .normalize()
      const dirEntra = salida.clone().negate()
      return {
        entrada: golpe.point.clone(),
        dirEntra,
        salida,
        anguloConElEje: grados(Math.acos(Math.min(1, Math.abs(dirEntra.dot(eje))))),
      }
    }

    /** Pone la broca sobre el hueso (o la esconde) y escribe qué ángulo lleva. */
    // --- las vistas previas: lo que haría el clic, antes de hacerlo (P-009, mejora de uso 8) ----------------------
    // La placa se apoyaba y la broca entraba sin saber antes dónde: se corregía después, quitando la placa o retirando la
    // broca, y en evaluación el intento ya contaba. Ahora, con el instrumento en la mano, se ve antes: la placa de
    // cristal asentada donde quedaría y la línea discontinua por donde iría la broca, de la entrada a la cortical
    // opuesta. Son de interfaz —ni se pinchan ni salen en la fluoroscopia— y se van al cambiar de modo o de
    // instrumento. Cada una se recalcula como mucho veinte veces por segundo: asentar la placa como un sólido y cruzar la
    // broca con el hueso recorren mallas de cientos de miles de triángulos.
    let placaPrevia: ImplantesEnEscena | null = null
    let ultimaPlacaPrevia = 0
    let lineaDeLaBroca: THREE.Line | null = null
    let ultimaLineaDeLaBroca = 0
    let huesoQueAtravesaria: number | null = null
    const esconderLaPlacaPrevia = () => {
      if (!placaPrevia) return
      quitarImplantes(placaPrevia)
      placaPrevia = null
    }
    const esconderLaLineaDeLaBroca = () => {
      huesoQueAtravesaria = null
      if (!lineaDeLaBroca) return
      lineaDeLaBroca.removeFromParent()
      lineaDeLaBroca.geometry.dispose()
      ;(lineaDeLaBroca.material as THREE.Material).dispose()
      lineaDeLaBroca = null
    }
    taller.current.esconderLasVistasPrevias = () => {
      if (!placaPrevia && !lineaDeLaBroca) return
      esconderLaPlacaPrevia()
      esconderLaLineaDeLaBroca()
      pedirDibujo()
    }
    /** La placa de la mano, de cristal y asentada sobre el hueso bajo el cursor. `false` si no hay dónde: se ve la de la mano. */
    const vistaPreviaDeLaPlaca = (): boolean => {
      const t = taller.current
      const inst = ultimas.current.instrumento
      const herramienta = t.herramienta
      if (!t.escena || !herramienta || !inst || inst.coloca?.tipo !== 'placa' || t.implantes?.placa) {
        esconderLaPlacaPrevia()
        return false
      }
      const ahora = performance.now()
      if (ahora - ultimaPlacaPrevia < 50) return !!placaPrevia?.placa?.grupo.visible
      ultimaPlacaPrevia = ahora
      const golpe = huesoBajoElCursor()
      const previa = placaPrevia?.placa
      if (!golpe) {
        if (previa) previa.grupo.visible = false
        return false
      }
      const huesos = mallasDeHueso()
      // Sobre la plantilla, la de cristal se ve donde irá de verdad: donde estuvo la plantilla (P-017 E14).
      const dondeLaPlantilla = t.plantilla ? dondeEstuvoLaPlantilla(t.plantilla, golpe.point) : null
      if (previa) {
        // Donde no se puede asentar, se esconde: dejarla donde estaba diría que la placa iría a otro sitio.
        previa.grupo.visible = reanclarPlaca(previa, huesos, dondeLaPlantilla?.punto ?? golpe.point, dondeLaPlantilla?.normal ?? normalDelGolpe(golpe), 0)
        return previa.grupo.visible
      }
      const imp = crearImplantes()
      const eje = new THREE.Vector3(
        ...(ultimas.current.ejeLargo === 'x' ? [1, 0, 0] : ultimas.current.ejeLargo === 'z' ? [0, 0, 1] : [0, 1, 0]),
      )
      const placa = colocarPlaca({
        escena: t.escena,
        plantilla: herramienta.raiz,
        nombre: herramienta.meta?.nombre ?? 'Placa',
        agujerosMm: herramienta.meta?.agujeros ?? [],
        orificios: inst.orificios ?? null,
        punto: dondeLaPlantilla?.punto ?? golpe.point,
        normal: dondeLaPlantilla?.normal ?? normalDelGolpe(golpe),
        ejeDelHueso: dondeLaPlantilla?.ejeDelHueso ?? eje,
        milimetrosPorUnidad: ultimas.current.milimetrosPorUnidad || 1000,
        huesos,
        implantes: imp,
        contorno: t.mesa && t.mesa.instrumentoId && t.mesa.instrumentoId === inst.id ? t.mesa.contorno : undefined,
        meta: herramienta.meta,
      })
      if (!placa) return false
      // Un material para todas sus mallas, que `quitarImplantes` suelta con ellas; los clonados de la plantilla se
      // sueltan aquí, que ya no los usa nadie.
      const vidrio = new THREE.MeshStandardMaterial({
        color: 0x8fd3ff,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        metalness: 0.1,
        roughness: 0.25,
      })
      placa.grupo.traverse((o) => {
        o.userData.deInterfaz = true
        o.raycast = () => {}
        const m = o as THREE.Mesh
        if (!m.isMesh) return
        for (const material of Array.isArray(m.material) ? m.material : [m.material]) material.dispose()
        m.material = vidrio
        m.renderOrder = 998
      })
      placaPrevia = imp
      return true
    }
    /** La línea por donde iría la broca, de la entrada a la cortical opuesta; devuelve cuánto hueso atravesaría, en mm. */
    const vistaPreviaDeLaBroca = (entrada: THREE.Vector3, direccion: THREE.Vector3): number | null => {
      const escena = taller.current.escena
      if (!escena) return null
      const ahora = performance.now()
      if (ahora - ultimaLineaDeLaBroca < 50) return huesoQueAtravesaria
      ultimaLineaDeLaBroca = ahora
      const mmPorUnidad = ultimas.current.milimetrosPorUnidad || 1000
      const unidadesPorMm = 1 / mmPorUnidad
      // Con la misma cuenta que la broca al empezar a perforar, para que la línea acabe donde la broca va a parar.
      const medida = medirAlLoLargoDeUnaLinea(entrada, direccion, mmPorUnidad, mallasDeHueso())
      if (!medida) {
        esconderLaLineaDeLaBroca()
        return null
      }
      const largo = (medida.distanciaAlHuesoMm + medida.espesorMm) * unidadesPorMm
      if (!lineaDeLaBroca) {
        // Encima de todo (`depthTest` apagado): la línea es lo que va por dentro del hueso, y el hueso la taparía.
        lineaDeLaBroca = new THREE.Line(
          new THREE.BufferGeometry(),
          new THREE.LineDashedMaterial({
            color: 0xffd166,
            dashSize: 2 * unidadesPorMm,
            gapSize: 1.5 * unidadesPorMm,
            depthTest: false,
            transparent: true,
          }),
        )
        lineaDeLaBroca.renderOrder = 999
        lineaDeLaBroca.frustumCulled = false
        lineaDeLaBroca.userData.deInterfaz = true
        lineaDeLaBroca.raycast = () => {}
        escena.add(lineaDeLaBroca)
      }
      lineaDeLaBroca.geometry.setFromPoints([entrada, entrada.clone().addScaledVector(direccion, largo)])
      lineaDeLaBroca.computeLineDistances()
      huesoQueAtravesaria = medida.espesorMm
      return huesoQueAtravesaria
    }

    /**
     * Gira `giro` sobre `eje` hasta que `deLado`, en el marco del modelo, quede en el plano de la pantalla y perpendicular al eje: así lo
     * que sale de lado —la empuñadura del motor (P-017 E8), el mango del martillo (E9)— se ve de perfil. De sus dos sentidos, el que
     * baja, y con el eje vertical en la imagen, el de la derecha. La primera versión del motor lo mandaba «hacia abajo en la pantalla»,
     * y con la broca vertical en la imagen —la vista de lado, la más usada para ver cuánto entra— ese abajo es casi el eje: lo que
     * quedaba apuntaba a quien mira, y del motor solo se veía la cabeza. Si el eje mira a la cámara ese plano no existe, y vale el
     * abajo de la pantalla.
     */
    const deLadoEnLaPantalla = (giro: THREE.Quaternion, eje: THREE.Vector3, deLado: THREE.Vector3): THREE.Quaternion => {
      const actual = deLado.clone().applyQuaternion(giro)
      const vista = new THREE.Vector3(0, 0, -1).applyQuaternion(camara.quaternion)
      const abajo = new THREE.Vector3(0, -1, 0).applyQuaternion(camara.quaternion)
      const hacia = new THREE.Vector3().crossVectors(vista, eje)
      if (hacia.lengthSq() > 0.09) {
        hacia.normalize()
        const baja = hacia.dot(abajo)
        const derecha = new THREE.Vector3(1, 0, 0).applyQuaternion(camara.quaternion)
        if (baja < -0.05 || (Math.abs(baja) <= 0.05 && hacia.dot(derecha) < 0)) hacia.negate()
      } else {
        hacia.copy(abajo).addScaledVector(eje, -abajo.dot(eje))
      }
      if (hacia.lengthSq() < 1e-8) return giro
      hacia.normalize()
      const angulo = Math.atan2(new THREE.Vector3().crossVectors(actual, hacia).dot(eje), actual.dot(hacia))
      return giro.premultiply(new THREE.Quaternion().setFromAxisAngle(eje, angulo))
    }

    /**
     * El motor montado en la cola de la broca (P-017 E8): sigue a la broca, sin girar con ella, con el vástago metido en su acople y la
     * empuñadura hacia abajo en la pantalla, como la lleva la mano. Se esconde con la broca, a mano y con lo que talla.
     */
    const reposarElMotor = () => {
      const t = taller.current
      const motor = t.motorDeLaBroca
      if (!motor) return
      const broca = t.herramienta
      const config = ultimas.current.instrumento?.perfora
      const montado = ultimas.current.instrumento?.motor?.montado !== false
      const visible = !!broca?.raiz.visible && montado && vaEnElMotor(perforando ? perforando.config : config)
      if (!visible || !broca) {
        if (motor.raiz.visible) {
          motor.raiz.visible = false
          pedirDibujo()
        }
        return
      }
      const raiz = broca.raiz
      // El largo de la broca, en su propio marco: el origen es la punta y la cola está en +Y.
      const q = raiz.quaternion.clone()
      const p = raiz.position.clone()
      raiz.quaternion.identity()
      raiz.position.set(0, 0, 0)
      raiz.updateMatrixWorld(true)
      const largo = new THREE.Box3().setFromObject(raiz).max.y
      raiz.quaternion.copy(q)
      raiz.position.copy(p)
      raiz.updateMatrixWorld(true)
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const salida = new THREE.Vector3(0, 1, 0).applyQuaternion(q).normalize()
      motor.raiz.position.copy(p).addScaledVector(salida, Math.max(0, largo - VASTAGO_EN_EL_ACOPLE_MM * unidadesPorMm))
      // El modelo tiene el acople en el origen, el cuerpo a +Y y la empuñadura a -X (`fijacion2.py`): se gira sobre la broca hasta
      // que la empuñadura se vea de perfil.
      const alinear = deLadoEnLaPantalla(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), salida), salida, new THREE.Vector3(-1, 0, 0))
      motor.raiz.quaternion.copy(alinear)
      motor.raiz.visible = true
      pedirDibujo()
    }
    taller.current.reposarElMotor = reposarElMotor

    /**
     * El martillo en la mano con el impactador puesto (P-017 E9): se queda sobre la cabeza del impactador, con una cara de nailon hacia
     * ella, a 25 mm, y al golpear la toca un instante. Siguiendo al cursor no se veía qué se golpeaba: cualquier clic en el lienzo era
     * un golpe al clavo. El mango sale de lado, de perfil, como la empuñadura del motor. Devuelve si lo posó.
     */
    const reposarElMartillo = (): boolean => {
      const t = taller.current
      const martillo = t.herramienta
      const impactador = t.impactadorEnElArco
      if (!martillo || ultimas.current.modo !== 'enclavar' || ultimas.current.instrumento?.enclava?.funcion !== 'martillo' || !impactador?.raiz.visible)
        return false
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const fuera = new THREE.Vector3(0, 1, 0).applyQuaternion(impactador.raiz.quaternion).normalize()
      const tocando = performance.now() - (t.golpeDelMartillo ?? -Infinity) < MARTILLO_EN_LA_CABEZA_MS
      // El modelo tiene el centro de la cabeza en el origen, las caras a ±X y el mango a +Y (`martillo` en `doblado_y_clavo.py`).
      martillo.raiz.position
        .copy(impactador.raiz.position)
        .addScaledVector(fuera, (LARGO_DEL_IMPACTADOR_MM + CARA_DEL_MARTILLO_MM + (tocando ? 0 : 25)) * unidadesPorMm)
      const contraLaCabeza = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), fuera.clone().negate())
      martillo.raiz.quaternion.copy(deLadoEnLaPantalla(contraLaCabeza, fuera, new THREE.Vector3(0, 1, 0)))
      martillo.raiz.visible = true
      pedirDibujo()
      return true
    }

    /**
     * El arco montado en el clavo y el impactador enroscado en él (P-017 E9). Hasta E9 el arco era una bandera, montado o no, y no se
     * veía. Van en el extremo proximal del clavo, en su eje y hacia fuera, con el brazo hacia el lado de los tornillos de bloqueo; sin
     * clavo no hay dónde ponerlos y no se ven, aunque el arco cuente como montado.
     */
    const reposarElArco = () => {
      const t = taller.current
      const arco = t.arcoEnElClavo
      const impactador = t.impactadorEnElArco
      const e = t.enclavado
      const extremo = e ? extremoDelClavo(e, ultimas.current.milimetrosPorUnidad || 1000) : null
      const verArco = !!extremo && !!e?.arcoMontado
      const verImpactador = verArco && !!e?.impactadorMontado
      if (!extremo || !e?.entrada || !verArco) {
        for (const h of [arco, impactador]) {
          if (h?.raiz.visible) {
            h.raiz.visible = false
            pedirDibujo()
          }
        }
        return
      }
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const giro = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), extremo.fuera)
      // El brazo del arco (+X del modelo) hacia el lado por donde entran los tornillos de bloqueo proximales.
      const brazo = new THREE.Vector3(1, 0, 0).applyQuaternion(giro)
      // El del PFNA (P-017 E11), hacia fuera: su camisa de la hoja y la distal salen de ese lado. Y con el giro del clavo.
      const haciaElBrazo = (e.clavo && llevaHoja(e.clavo.nombre) ? lateralDelClavo(e) : null) ?? transversalDelClavo(e) ?? e.entrada.canal.transversal
      const lado = haciaElBrazo.clone().addScaledVector(extremo.fuera, -haciaElBrazo.dot(extremo.fuera))
      if (lado.lengthSq() > 1e-8) {
        lado.normalize()
        const angulo = Math.atan2(new THREE.Vector3().crossVectors(brazo, lado).dot(extremo.fuera), brazo.dot(lado))
        giro.premultiply(new THREE.Quaternion().setFromAxisAngle(extremo.fuera, angulo))
      }
      if (arco) {
        arco.raiz.position.copy(extremo.punto)
        arco.raiz.quaternion.copy(giro)
        arco.raiz.visible = true
      }
      if (impactador) {
        impactador.raiz.position.copy(extremo.punto).addScaledVector(extremo.fuera, IMPACTADOR_EN_EL_ARCO_MM * unidadesPorMm)
        impactador.raiz.quaternion.copy(giro)
        impactador.raiz.visible = verImpactador
      }
      reposarElMartillo()
      pedirDibujo()
    }
    taller.current.reposarElArco = reposarElArco

    const posarBroca = (golpe: THREE.Intersection | null) => {
      const herramienta = taller.current.herramienta
      const config = ultimas.current.instrumento?.perfora
      // Sin el modelo de la broca se perfora igual y se lee igual (D-176): lo que no hay es broca que mover.
      if (!config) return
      if (!golpe && !perforando) {
        esconderLaLineaDeLaBroca()
        if (herramienta?.raiz.visible) {
          herramienta.raiz.visible = false
          pedirDibujo()
        }
        reposarElMotor()
        taller.current.decir?.('')
        return
      }
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const t = perforando ?? porLaCamisa(trayectoriaDeBroca(golpe!))
      // La línea, solo antes de entrar: con la broca dentro, lo que se ve es la broca. El avellanador y el machuelo van por un
      // agujero hecho (D-435): la línea diría por dónde perforar, y ellos no perforan.
      let atravesaria: number | null = null
      // Con uno puesto, manda el que entró, aunque en la mano se lleve ya otro (P-004 E8).
      const talla = perforando ? perforando.config.talla : config.talla
      const diametroDeLaTalla = perforando ? perforando.config.diametroMm : config.diametroMm
      if (perforando || talla) esconderLaLineaDeLaBroca()
      else atravesaria = vistaPreviaDeLaBroca(t.entrada, t.dirEntra)
      const profundidad = perforando?.profundidad ?? 0
      const giro = taller.current.giroDeLaBroca ?? 0
      if (herramienta) {
        herramienta.raiz.quaternion
          .setFromUnitVectors(new THREE.Vector3(0, 1, 0), t.salida)
          .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), giro))
        // La punta en la entrada; al avanzar, se hunde por su propio eje.
        herramienta.raiz.position.copy(t.entrada).addScaledVector(t.dirEntra, profundidad)
        herramienta.raiz.visible = true
      }
      reposarElMotor()
      // Pasar de largo la cortical opuesta es el error clásico de quien aprende: la broca sigue y lo que hay detrás son
      // partes blandas. Se dice mientras ocurre (`textoDeLaBroca`).
      if (talla) {
        // El avellanador y el machuelo (D-435): por el agujero que se apunta, y lo que se lee es el asiento o la rosca.
        const donde = t.agujero !== undefined ? ` · agujero ${t.agujero + 1} de la placa` : t.libre ? ' · por la trayectoria' : ''
        const nombre = `${nombreDeLaTalla(talla, diametroDeLaTalla)}${donde}`
        taller.current.decir?.(
          perforando
            ? `${nombre} · ${
                talla === 'avellanado'
                  ? textoDelAvellanado(profundidad / unidadesPorMm)
                  : textoDeLaBroca(lecturaDeLaBroca(profundidad / unidadesPorMm, perforando.salidaPorLaOpuesta / unidadesPorMm), { encendida: perforando.encendida, ayudaDeAprendizaje: true })
              }`
            : `${nombre} · ${t.agujero !== undefined || t.libre ? 'mantenga pulsado para entrar por el agujero' : 'apunte a un agujero perforado: este instrumento no perfora'}`,
        )
        pedirDibujo()
        return
      }
      const enElOrificio = t.orificio ? ` · orificio ${t.orificio.id} del clavo${t.orificio.guiado ? `, por el ${guiaDelClavo(taller.current.enclavado?.clavo)}` : ', a pulso'}` : ''
      const base = `Broca Ø ${String(config.diametroMm).replace('.', ',')} mm${t.agujero !== undefined ? ` · agujero ${t.agujero + 1} de la placa` : ''}${enElOrificio} · ${Math.round(t.anguloConElEje)}° con el eje del hueso`
      // La que no acierta el orificio (P-017 E10) llega al clavo y se queda: se dice mientras se empuja, que es cuando se siente el metal.
      // Antes de llegar no se sabe, como en el quirófano: lo que avisa es la fluoroscopia, no la broca.
      const enElClavo = !!perforando?.orificio && !perforando.orificio.pasa && profundidad >= perforando.maxima - 0.05 * unidadesPorMm
      taller.current.decir?.(
        perforando
          ? `${base} · ${
              enElClavo
                ? `${(profundidad / unidadesPorMm).toFixed(1).replace('.', ',')} mm · topa con metal: es el clavo, y la broca no avanza. Retírela y apunte al orificio.`
                : textoDeLaBroca(lecturaDeLaBroca(profundidad / unidadesPorMm, perforando.salidaPorLaOpuesta / unidadesPorMm), {
                    encendida: perforando.encendida,
                    ayudaDeAprendizaje: !!ultimas.current.ayudas?.objetivo,
                  })
            }`
          : `${base}${atravesaria !== null && ultimas.current.pistas ? ` · atravesaría ${Math.round(atravesaria)} mm de hueso` : ''} · mantenga pulsado para perforar`,
      )
      pedirDibujo()
    }

    /**
     * Corre la placa si la broca va a morder por uno de sus agujeros sin que nada la sujete —ni la Verbrugge ni un tornillo de la
     * placa— (P-017 E13, `corrimientoDeLaPlacaAlPerforar`), y lo anota. Devuelve cuánto se movió el agujero, en el mundo, o `null`.
     */
    const correrLaPlacaSiNoEstaSujeta = (agujero: number): THREE.Vector3 | null => {
      const t = taller.current
      const u = ultimas.current
      const placa = t.implantes?.placa
      if (!placa) return null
      const tornillosEnLaPlaca = [...(t.implantes?.tornillos.values() ?? [])].filter((x) => !x.datos.libre && !x.datos.deClavo && x.datos.agujero >= 0).length
      const r = corrimientoDeLaPlacaAlPerforar({
        sujetaConVerbrugge: (t.pinzasDeReduccion ?? []).some((q) => q.sujetaLaPlaca),
        tornillosEnLaPlaca,
        yaSeCorrio: !!placa.seCorrioAlPerforar,
      })
      if (r.mm <= 0 || !r.texto) return null
      const antes = posicionDelAgujero(placa, agujero, 'abajo')
      placa.seCorrioAlPerforar = true
      if (!ajustarPlaca(placa, mallasDeHuesoVisibles(t, u.piezas), { ...placa.ajuste, largoMm: placa.ajuste.largoMm + r.mm })) return null
      u.alFijar?.(estadoDeLaFijacion(t))
      u.alGesto?.(r.texto, 'atencion')
      pedirDibujo()
      return posicionDelAgujero(placa, agujero, 'abajo').sub(antes)
    }

    const empezarPerforacion = (golpe: THREE.Intersection) => {
      // Con una broca ya puesta, el clic la sigue metiendo por donde iba (P-004 E8): empezar otro hoyo es retirar esta primero,
      // y un clic distraído a un lado no tiene que tirar a la basura el hoyo que se estaba midiendo con el rayo.
      if (perforando) {
        perforando.avanzando = true
        ultimoCuadro = performance.now()
        if (!perforando.encendida) taller.current.decir?.('La broca está apagada: enciéndala («Encender la broca» o Espacio) para seguir.')
        return
      }
      const config = ultimas.current.instrumento?.perfora
      if (!config) return
      let t = porLaCamisa(trayectoriaDeBroca(golpe))
      // La broca que muerde la cortical por un agujero de una placa que nada sujeta la corre (P-017 E13): la placa va con ella, y la
      // broca entra por el agujero ya corrido. Solo la broca: el avellanador y el machuelo entran por un agujero hecho, y la aguja de
      // Kirschner no se pasa por la placa.
      if (!config.talla && !config.alambre && t.agujero !== undefined) {
        const corrido = correrLaPlacaSiNoEstaSujeta(t.agujero)
        if (corrido) t = porLaCamisa(trayectoriaDeBroca({ ...golpe, point: golpe.point.clone().add(corrido) }))
      }
      const mmPorUnidad = ultimas.current.milimetrosPorUnidad || 1000
      const unidadesPorMm = 1 / mmPorUnidad
      // El avellanador y el machuelo (D-435) solo entran por un agujero hecho: el de la placa que se apunta o la trayectoria
      // perforada. Un agujero hecho a pulso, fuera de una y de otra, no queda anotado en ningún lado y no hay qué tallar.
      if (config.talla) {
        const placa = taller.current.implantes?.placa
        const estado =
          t.agujero !== undefined ? placa?.agujeros.get(t.agujero) : t.libre ? taller.current.trayectoriaDelTornillo?.estado : undefined
        if (t.agujero === undefined && !t.libre) {
          taller.current.decir?.(
            `${nombreDeLaTalla(config.talla, config.diametroMm)}: no perfora, talla un agujero hecho. Apunte a un agujero perforado de la placa, o marque la trayectoria del tornillo («Marcar la trayectoria») y perfórela.`,
          )
          return
        }
        const juicio = juzgarAntesDeTallar({ talla: config.talla, diametroMm: config.diametroMm, estado, enPlaca: t.agujero !== undefined })
        if (!juicio.puede) {
          const texto = juicio.aviso ?? 'Este instrumento no entra en ese agujero.'
          taller.current.decir?.(texto)
          ultimas.current.alFijar?.(estadoDeLaFijacion(taller.current), {
            tipo: 'aviso',
            texto,
            atencion: true,
            ...(t.agujero !== undefined ? { agujero: t.agujero } : { libre: true }),
          })
          return
        }
      }
      // Por la guía doble puesta en ese óvalo (D-442) pasa solo la broca de su calibre: la más gruesa no entra, y la más fina entra
      // pero baila, y el punto queda donde cae.
      const guia = taller.current.guiaEnElAgujero
      if (!config.talla && !config.alambre && guia && t.agujero === guia.indice) {
        const enLaGuia = avisoDeLaBrocaEnLaGuia(config.diametroMm, guia.calibreMm)
        if (enLaGuia) {
          taller.current.decir?.(enLaGuia.aviso)
          ultimas.current.alFijar?.(estadoDeLaFijacion(taller.current), { tipo: 'aviso', texto: enLaGuia.aviso, atencion: true })
          if (!enLaGuia.entra) return
        }
      }
      // Hasta dónde se puede ir: la salida por la cortical opuesta en la dirección de la broca, medida como la mide el
      // medidor. Una pierna entera son tres capas de tejido; solo cuenta el hueso. Antes era la última superficie de hueso
      // de la línea, que con el peroné detrás de la tibia era la cara de fuera del peroné (P-009,
      // `salidaPorLaCorticalOpuesta`).
      const medida = medirAlLoLargoDeUnaLinea(t.entrada, t.dirEntra, mmPorUnidad, mallasDeHueso())
      const salidaPorLaOpuesta = (medida ? medida.distanciaAlHuesoMm + medida.espesorMm : 8) * unidadesPorMm
      // El avellanador baja hasta su hombro y no más (D-435): su tope es el asiento, contado desde donde empieza el hueso.
      const hastaElHombro = ((medida?.distanciaAlHuesoMm ?? 0) + PROFUNDIDAD_DEL_LECHO_MM) * unidadesPorMm
      // Las partes blandas y el motor (P-017 E8). Por la piel cerrada sin camisa ni guía roscada, la broca enrolla lo que toca: se
      // dice al entrar, que es cuando pasa. La aguja y lo que talla no avisan. A mano, sin el motor, avanza a un cuarto.
      const cruzaLaPiel = !config.talla && !config.alambre && pielHastaElHueso(t.entrada, t.salida) !== null
      // Por el arco (P-017 E10), la broca va por su camisa, que llega al hueso por una incisión punzante: protege como la camisa suelta.
      const proteccion: Proteccion = t.porLaCamisa || t.orificio?.guiado ? 'camisa' : t.conGuiaRoscada ? 'guia-roscada' : null
      const sinCamisa = avisoDeLasPartesBlandas({ cruzaLaPiel, proteccion, alambre: !!config.alambre })
      if (sinCamisa) ultimas.current.alGesto?.(sinCamisa, 'atencion')
      const aMano = vaEnElMotor(config) && ultimas.current.instrumento?.motor?.montado === false
      perforando = {
        ...t,
        ...(cruzaLaPiel ? { cruzaLaPiel: true } : {}),
        ...(aMano ? { aMano: true } : {}),
        profundidad: 0,
        // Se puede pasar de largo: es un error que un residente comete y que
        // conviene que vea y que se le diga.
        // La que no acierta el orificio del clavo (P-017 E10) llega al clavo y no pasa: es macizo por encima y por debajo del orificio.
        maxima:
          config.talla === 'avellanado'
            ? hastaElHombro
            : t.orificio && !t.orificio.pasa
              ? Math.min(t.orificio.alClavoMm * unidadesPorMm, salidaPorLaOpuesta)
              : salidaPorLaOpuesta + MARGEN_PARA_PASARSE_MM * unidadesPorMm,
        salidaPorLaOpuesta,
        config: {
          diametroMm: config.diametroMm,
          avanceMmPorSegundo: avanceDeLaBroca(config.avanceMmPorSegundo, !aMano),
          alambre: config.alambre,
          talla: config.talla,
          // La de 4,2 de los clavos lleva grabado el largo del perno (P-017 E10): contra una camisa, se lee sin el medidor.
          ...(esBrocaCalibrada(ultimas.current.instrumento?.nombre) ? { calibrada: true } : {}),
        },
        avanzando: true,
        encendida: true,
      }
      esconderLaLineaDeLaBroca()
      taller.current.giroDeLaBroca = taller.current.giroDeLaBroca ?? 0
      ultimoCuadro = performance.now()
      avisarDeLaBroca(true)
      pedirDibujo()
    }

    /**
     * Los vasos y los nervios que la broca o la aguja atravesaron al pasarse de la cortical opuesta (P-012 E6), uno por
     * estructura. Solo si se pasó más de lo que se tolera: lo tolerado no le cuesta nada a la nota, y no puede costarle
     * aquí lo que allí no cuesta.
     */
    const avisarDeLoQueAtraviesa = (p: Perforacion, radio: number, unidadesPorMm: number) => {
      const sePaso = Math.max(0, p.profundidad - p.salidaPorLaOpuesta)
      if (sePaso / unidadesPorMm <= PASARSE_DE_LA_CORTICAL_MM) return
      const salida = p.entrada.clone().addScaledVector(p.dirEntra, p.salidaPorLaOpuesta)
      for (const pieza of nobleQueAtraviesa(taller.current, ultimas.current.piezas, salida, p.dirEntra, sePaso, radio)) {
        ultimas.current.alLesionar?.({ rol: pieza.rol, nombre: pieza.etiqueta?.trim() || pieza.nodo, como: 'perforacion' })
      }
    }

    /** La entrada en mm y la dirección de una perforación, para `PerforacionHecha` (D-330). */
    const trayectoriaDeLaBroca = (p: Perforacion, unidadesPorMm: number): Pick<PerforacionHecha, 'entradaMm' | 'direccion'> => ({
      entradaMm: [p.entrada.x / unidadesPorMm, p.entrada.y / unidadesPorMm, p.entrada.z / unidadesPorMm],
      direccion: [p.dirEntra.x, p.dirEntra.y, p.dirEntra.z],
    })

    /**
     * Lo que deja el avellanador o el machuelo al retirarlo (D-435): el mismo agujero, con su asiento o su rosca anotados. Hasta
     * D-435 pasaban por el final de la broca y el agujero quedaba anotado con 6,0 o 3,5 mm y sin medida.
     */
    const tallarElAgujero = (p: Perforacion, talla: TallaDelAgujero, diametroMm: number, unidadesPorMm: number) => {
      const t = taller.current
      const placa = t.implantes?.placa
      const libre = t.trayectoriaDelTornillo
      const anterior = p.agujero !== undefined ? placa?.agujeros.get(p.agujero) : p.libre ? libre?.estado : undefined
      if (!anterior) {
        posarBroca(null)
        return
      }
      const resultado = estadoTrasTallar({
        talla,
        diametroMm,
        estado: anterior,
        profundidadMm: p.profundidad / unidadesPorMm,
        salidaPorLaOpuestaMm: p.salidaPorLaOpuesta / unidadesPorMm,
      })
      if (p.agujero !== undefined && placa) placa.agujeros.set(p.agujero, resultado.estado)
      else if (p.libre && libre) libre.estado = resultado.estado
      // El asiento se ve: un cono oscuro de la cabeza en la boca del agujero, más ancho que el túnel. Va con los agujeros, para que
      // «Quitar agujeros» se lo lleve con ellos.
      if (talla === 'avellanado' && resultado.estado.avellanado && !anterior.avellanado && t.escena) {
        const asiento = new THREE.Mesh(
          new THREE.CylinderGeometry((diametroMm / 2) * unidadesPorMm, 1.75 * unidadesPorMm, PROFUNDIDAD_DEL_LECHO_MM * unidadesPorMm, 24, 1, false),
          new THREE.MeshBasicMaterial({ color: 0x2a1410, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
        )
        // El cilindro crece hacia +Y: con +Y hacia fuera del hueso, la boca ancha queda en la superficie.
        asiento.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.salida)
        asiento.position.copy(p.entrada).addScaledVector(p.dirEntra, (PROFUNDIDAD_DEL_LECHO_MM / 2 - 0.05) * unidadesPorMm)
        asiento.raycast = () => {}
        asiento.userData.agujero = true
        asiento.name = 'asiento-avellanado'
        t.escena.add(asiento)
        t.agujeros.push(asiento)
      }
      t.decir?.(resultado.texto)
      ultimas.current.alFijar?.(estadoDeLaFijacion(t), {
        tipo: 'agujero',
        texto: resultado.texto,
        atencion: resultado.atencion,
        ...(p.agujero !== undefined ? { agujero: p.agujero } : { libre: true }),
      })
      pedirDibujo()
    }

    const terminarPerforacion = () => {
      const p = perforando
      perforando = null
      avisarDeLaBroca(true)
      const config = p?.config
      const escenaActual = taller.current.escena
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      if (!p || !config || !escenaActual || p.profundidad < 0.3 * unidadesPorMm) {
        posarBroca(null)
        return
      }
      const radio = (config.diametroMm / 2) * unidadesPorMm
      if (config.talla) {
        tallarElAgujero(p, config.talla, config.diametroMm, unidadesPorMm)
        return
      }
      // La camisa sale con la broca que pasó por ella (P-017 E8), como la guía: la sostenía una mano.
      if (p.porLaCamisa) quitarLaCamisa(taller.current)
      const comoSePerforo: Pick<PerforacionHecha, 'aMano' | 'libre' | 'partesBlandas'> = {
        ...(p.aMano ? { aMano: true } : {}),
        ...(p.libre ? { libre: true } : {}),
        ...(p.cruzaLaPiel
          ? { partesBlandas: { cruzaLaPiel: true, proteccion: p.porLaCamisa || p.orificio?.guiado ? 'camisa' : p.conGuiaRoscada ? 'guia-roscada' : null } }
          : {}),
      }
      // El agujero se dibuja solo hasta donde hay hueso: la salida por la cortical opuesta. Si la broca se pasó de
      // largo, lo de más es aire (o partes blandas) y el cilindro negro asomaba por el otro lado del hueso, flotando
      // en mitad de la imagen. El exceso no se dibuja, pero sigue contando: `sePaso` y el aviso de la lectura salen
      // de la profundidad real de la broca, no de lo que se ve.
      if (config.alambre) {
        // Una aguja de Kirschner (P-005 E3) no deja un túnel vacío: se queda el alambre, asomando por la entrada. Es metal en la escena, no
        // de interfaz, así que la fluoroscopia lo ve; no se puede pinchar para no estorbar a lo que se haga detrás.
        const largoTotal = LARGO_DEL_ALAMBRE_MM * unidadesPorMm
        const alambre = new THREE.Mesh(
          new THREE.CylinderGeometry(radio, radio, largoTotal, 10, 1, false),
          new THREE.MeshStandardMaterial({ color: 0xcfd3d8, metalness: 0.85, roughness: 0.3 }),
        )
        alambre.position.copy(p.entrada).addScaledVector(p.dirEntra, p.profundidad - largoTotal / 2)
        alambre.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.dirEntra)
        alambre.raycast = () => {}
        alambre.name = 'alambre-de-kirschner'
        escenaActual.add(alambre)
        const puestos = (taller.current.alambres ??= [])
        puestos.push({ malla: alambre, profundidadMm: p.profundidad / unidadesPorMm, salidaPorLaOpuestaMm: p.salidaPorLaOpuesta / unidadesPorMm })
        // Un tope: más agujas no enseñan nada y cuestan geometría; la más vieja se va.
        if (puestos.length > MAXIMO_DE_ALAMBRES) {
          const viejo = puestos.shift()!
          viejo.malla.removeFromParent()
          viejo.malla.geometry.dispose()
          ;(viejo.malla.material as THREE.Material).dispose()
        }
        const juicio = juzgarElAlambre(puestos[puestos.length - 1])
        avisarDeLoQueAtraviesa(p, radio, unidadesPorMm)
        ultimas.current.alCambiarLosAlambres?.(resumenDeLosAlambres(puestos))
        // Si atraviesa dos trozos, cruza el foco y los fija mientras esté puesta (P-017 E13): se dice, porque es lo que la hace servir.
        const cruza = alambreCruzaElFoco(trozosQueAtraviesa(taller.current, ultimas.current, puestos[puestos.length - 1]).map((o) => o.uuid))
        taller.current.decir?.(
          (juicio.aviso ?? `Aguja de Kirschner puesta: ${puestos[puestos.length - 1].profundidadMm.toFixed(0)} mm, bicortical.`) +
            (cruza ? ' Cruza el foco: sostiene la reducción mientras esté puesta, sin comprimir.' : ''),
        )
        ultimas.current.alPerforar?.({
          diametroMm: config.diametroMm,
          profundidadMm: p.profundidad / unidadesPorMm,
          anguloConElEje: p.anguloConElEje,
          bicortical: juicio.bicortical,
          sePasoMm: juicio.sePasoMm,
          ...trayectoriaDeLaBroca(p, unidadesPorMm),
          ...comoSePerforo,
        })
        pedirDibujo()
        return
      }
      const largoDelAgujero = largoVisibleDelAgujero(p.profundidad, p.salidaPorLaOpuesta)
      const agujero = new THREE.Mesh(
        new THREE.CylinderGeometry(radio, radio, largoDelAgujero, 16, 1, false),
        new THREE.MeshBasicMaterial({ color: 0x120909 }),
      )
      // Va en la escena y no dentro del modelo: `mostrar()` apaga las mallas que
      // no están en la lista, y un agujero sin nombre desaparecería con cada
      // cambio de capa.
      agujero.position.copy(p.entrada).addScaledVector(p.dirEntra, largoDelAgujero / 2)
      agujero.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.dirEntra)
      agujero.raycast = () => {}
      agujero.userData.agujero = true
      escenaActual.add(agujero)
      taller.current.agujeros.push(agujero)
      // Un tope: cien agujeros no enseñan nada y cuestan geometría.
      if (taller.current.agujeros.length > 40) {
        const viejo = taller.current.agujeros.shift()!
        viejo.removeFromParent()
        viejo.geometry.dispose()
        ;(viejo.material as THREE.Material).dispose()
      }
      const sePaso = Math.max(0, p.profundidad - p.salidaPorLaOpuesta)
      avisarDeLoQueAtraviesa(p, radio, unidadesPorMm)
      // Perforado por la trayectoria de dos clics (P-004 E9): se anota en ella lo mismo que en un agujero de placa, y volver a
      // perforarla borra lo medido, porque el hoyo es otro.
      const porLaTrayectoria = taller.current.trayectoriaDelTornillo
      if (p.libre && porLaTrayectoria) {
        const bicortical = p.profundidad >= p.salidaPorLaOpuesta - 0.5 * unidadesPorMm
        const perforado = { diametroMm: config.diametroMm, profundidadMm: p.profundidad / unidadesPorMm, bicortical }
        porLaTrayectoria.estado = {
          perforado,
          medido: null,
          // El asiento de la cortical cercana sigue ahí aunque se vuelva a brocar por dentro (D-435); la rosca, no.
          ...(porLaTrayectoria.estado.avellanado ? { avellanado: true } : {}),
        }
        // Cada perforación queda anotada con su calibre y su profundidad: la técnica de la broca de deslizamiento mira lo que se hizo en
        // cada fragmento (P-004 E10).
        porLaTrayectoria.perforaciones.push({ diametroMm: config.diametroMm, profundidadMm: p.profundidad / unidadesPorMm })
        // La trayectoria ya recibe cualquier clic del medidor o del tornillo: el agujero en curso de la placa deja de serlo.
        taller.current.agujeroDeLaSecuencia = null
        const sigue = loQueSigueTrasPerforar(perforado)
        ultimas.current.alFijar?.(estadoDeLaFijacion(taller.current), {
          tipo: 'agujero',
          texto: `Trayectoria perforada con Ø ${String(config.diametroMm).replace('.', ',')} mm (${bicortical ? 'bicortical' : 'solo la cortical cercana'}). ${sigue.texto}`,
          atencion: sigue.atencion,
          libre: true,
        })
      }
      // Perforado por un agujero de la placa: queda anotado (diámetro, largo, bicortical); volver a perforarlo borra lo
      // que se había medido, porque el orificio es otro (P-003 E6).
      const placaDelAgujero = taller.current.implantes?.placa
      if (placaDelAgujero && p.agujero !== undefined) {
        const bicortical = p.profundidad >= p.salidaPorLaOpuesta - 0.5 * unidadesPorMm
        const perforado = { diametroMm: config.diametroMm, profundidadMm: p.profundidad / unidadesPorMm, bicortical }
        // Cómo se perforó el óvalo de una DCP (D-442): por qué extremo de la guía, o sin ella. La guía sale con la broca: la sostenía
        // una mano, y para medir y atornillar no hace falta. En otro agujero tampoco sigue puesta, porque la mano que la sostenía es
        // la misma.
        const guiaPuesta = taller.current.guiaEnElAgujero
        const conGuia: ComoSePerforoElOval | null =
          formaDelAgujero(placaDelAgujero, p.agujero) === 'oval' && llevaGuiaDoble(placaDelAgujero.nombre)
            ? guiaPuesta?.indice === p.agujero && guiaPuesta.extremo !== 'roscada'
              ? guiaPuesta.extremo
              : 'libre'
            : null
        quitarLaGuia(taller.current)
        // En la rosca (P-017 E7): a cuántos grados de su eje, si fue por la guía roscada y, si se torció, hacia dónde va el túnel en
        // el marco de la placa, que es por donde entrará el tornillo que no se trabe.
        const enLaRosca = p.anguloEnLaRosca
        let tunel: [number, number, number] | null = null
        if (enLaRosca !== undefined && enLaRosca > 0) {
          const n = placaDelAgujero.normal.clone().normalize()
          const largo = ejeDeLaPlaca(placaDelAgujero)
          const ancho = new THREE.Vector3().crossVectors(n, largo).normalize()
          const r4 = (x: number) => Math.round(x * 10000) / 10000
          tunel = [r4(p.salida.dot(largo)), r4(p.salida.dot(ancho)), r4(p.salida.dot(n))]
        }
        placaDelAgujero.agujeros.set(p.agujero, {
          perforado,
          medido: null,
          ...(p.desviacionMm ? { desviacionMm: p.desviacionMm } : {}),
          ...(conGuia ? { guia: conGuia } : {}),
          ...(enLaRosca !== undefined ? { anguloGrados: enLaRosca } : {}),
          ...(p.conGuiaRoscada ? { conGuiaRoscada: true } : {}),
          ...(tunel ? { tunel } : {}),
        })
        // El punto ya no está por brocar: la marca de la placa se va si era la de este orificio (pedido 14).
        taller.current.repasarLaMarcaDeBrocado?.()
        taller.current.agujeroDeLaSecuencia = p.agujero
        const sigue = loQueSigueTrasPerforar(perforado)
        const sinGuia = conGuia === 'libre' ? avisoSinGuia(p.agujero + 1) : null
        // El ángulo se dice con la broca del bloqueado o por la guía: un cortical con su broca de 2,5 en la rosca no se traba, y
        // avisarle del ángulo sería ruido.
        const brocaDelBloqueado = guiaRoscadaDeLaPlaca(placaDelAgujero.nombre)
        const deLaRosca =
          enLaRosca !== undefined
            ? textoDeLaPerforacionEnRosca({
                anguloGrados: enLaRosca,
                conGuia: !!p.conGuiaRoscada,
                deBloqueado: brocaDelBloqueado !== null && Math.abs(brocaDelBloqueado - config.diametroMm) < 0.05,
              })
            : null
        ultimas.current.alFijar?.(estadoDeLaFijacion(taller.current), {
          tipo: 'agujero',
          texto:
            `Agujero ${p.agujero + 1} perforado con Ø ${String(config.diametroMm).replace('.', ',')} mm (${bicortical ? 'bicortical' : 'solo la cortical cercana'}). ${sigue.texto}` +
            (sinGuia ? ` ${sinGuia}` : '') +
            (deLaRosca ? ` ${deLaRosca.texto}` : ''),
          atencion: sigue.atencion || !!sinGuia || !!deLaRosca?.atencion,
          agujero: p.agujero,
        })
      }
      // Brocado por un orificio del clavo (P-017 E10): queda anotado como un agujero de placa, con la puntería de la broca, que es la
      // del perno. Con la broca calibrada y una camisa —la del arco, o la de protección—, el largo se lee en la broca y no hace falta
      // el medidor. Volver a brocarlo borra lo medido, porque el túnel es otro.
      const enclavadoDelOrificio = taller.current.enclavado
      if (p.orificio && enclavadoDelOrificio) {
        const o = p.orificio
        const bicortical = o.pasa && p.profundidad >= p.salidaPorLaOpuesta - 0.5 * unidadesPorMm
        const profundidadMm = p.profundidad / unidadesPorMm
        const lectura = lecturaDeLaBrocaCalibrada({ calibrada: !!config.calibrada, conCamisa: o.guiado || !!p.porLaCamisa, bicortical, profundidadMm })
        const estado: EstadoDelOrificio = {
          perforado: { diametroMm: config.diametroMm, profundidadMm, bicortical },
          medido: lectura ? { espesorMm: lectura.espesorMm, sugeridoMm: lectura.sugeridoMm } : null,
          punteria: o.punteria,
          corrimientoMm: o.corrimientoMm,
          ...(o.guiado ? { guiadoPorElArco: true } : {}),
          ...(lectura ? { leidoEnLaBroca: true } : {}),
        }
        enclavadoDelOrificio.orificios.set(o.id, estado)
        // La lista de los orificios de la consola sale del estado del enclavado, no de la fijación.
        avisarElEnclavado()
        const como = o.guiado ? `por la camisa del ${guiaDelClavo(enclavadoDelOrificio.clavo)}` : p.porLaCamisa ? 'a pulso, por la camisa' : 'a pulso'
        const f = (n: number) => String(n).replace('.', ',')
        const hecho = !o.pasa ? '' : bicortical ? ' las dos corticales, a través del clavo.' : ' solo la cortical cercana: el perno atraviesa las dos.'
        const sigue = !o.pasa
          ? ''
          : lectura
            ? ` En la escala de la broca, contra la camisa: ${Math.round(lectura.espesorMm)} mm. Pida un perno de ${lectura.sugeridoMm} mm.${lectura.aviso ? ` ${lectura.aviso}` : ''}`
            : bicortical
              ? ' Ahora se mide con el medidor.'
              : ''
        ultimas.current.alFijar?.(estadoDeLaFijacion(taller.current), {
          tipo: 'agujero',
          texto: `Orificio ${o.id} del clavo brocado con Ø ${f(config.diametroMm)} mm, ${como}:${hecho}${o.aviso ? ` ${o.aviso}` : ''}${sigue}`,
          atencion: !!o.aviso || !bicortical || !!lectura?.aviso,
          orificio: o.id,
          ...(lectura ? { largoSugeridoMm: lectura.sugeridoMm } : {}),
        })
      }
      ultimas.current.alPerforar?.({
        diametroMm: config.diametroMm,
        profundidadMm: p.profundidad / unidadesPorMm,
        anguloConElEje: p.anguloConElEje,
        bicortical: p.profundidad >= p.salidaPorLaOpuesta - 0.5 * unidadesPorMm,
        sePasoMm: sePaso / unidadesPorMm,
        ...trayectoriaDeLaBroca(p, unidadesPorMm),
        ...comoSePerforo,
      })
      taller.current.decir?.('')
      pedirDibujo()
    }

    /**
     * Con la secuencia encadenada (D-430), la broca que ya llegó a la cortical opuesta —o se pasó— sale sola al soltar, por el
     * botón que sea: el izquierdo que la empuja o el derecho que la mete a muescas. Devuelve si la retiró.
     */
    const retirarSiLlegoAlFondo = (): boolean => {
      if (!perforando || !ultimas.current.encadenarLaFijacion || perforando.config.alambre) return false
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      // El avellanador llega a su hombro mucho antes de la cortical opuesta (D-435): sale al tocarlo.
      if (perforando.config.talla === 'avellanado') {
        if (perforando.profundidad < perforando.maxima - 0.05 * unidadesPorMm) return false
        terminarPerforacion()
        return true
      }
      if (lecturaDeLaBroca(perforando.profundidad / unidadesPorMm, perforando.salidaPorLaOpuesta / unidadesPorMm).posicion === 'entrando') return false
      terminarPerforacion()
      return true
    }

    /** Qué golpe usa el instrumento para posarse: el hueso si perfora, cualquier superficie si no. */
    const golpeParaLaHerramienta = () =>
      ultimas.current.modo === 'perforar' && ultimas.current.instrumento?.perfora
        ? huesoBajoElCursor()
        : superficieBajoElCursor()

    /**
     * Pone el instrumento donde apunta el rayo: la punta en la superficie, el
     * mango hacia fuera y algo inclinado hacia arriba de la pantalla, que es
     * como se agarra. Sin golpe se esconde: un instrumento flotando sobre el
     * fondo no dice nada, y tapar el modelo con él tampoco.
     */
    /**
     * Hasta dónde llega un tornillo por su cabeza, a lo largo de `eje` y desde `desde`, en unidades de la escena: la proyección
     * más lejana de las cajas de sus mallas. La cabeza del modelo va encima de su largo (`implantes.py`: de `largo` a `largo +
     * cabeza_h`) y su alto cambia con la escala del largo, así que se mide en vez de suponerse. Vale para el tornillo de la mano y
     * para el que entra, porque el eje de los dos es el +Y de su modelo y las cajas van en ese mismo marco.
     */
    const alcanceDeLaCabeza = (grupo: THREE.Object3D, eje: THREE.Vector3, desde: THREE.Vector3): number => {
      grupo.updateMatrixWorld(true)
      let maximo = 0
      const esquina = new THREE.Vector3()
      grupo.traverse((o) => {
        const malla = o as THREE.Mesh
        if (!malla.isMesh || !malla.geometry) return
        if (!malla.geometry.boundingBox) malla.geometry.computeBoundingBox()
        const caja = malla.geometry.boundingBox!
        for (let k = 0; k < 8; k++) {
          esquina
            .set(k & 1 ? caja.max.x : caja.min.x, k & 2 ? caja.max.y : caja.min.y, k & 4 ? caja.max.z : caja.min.z)
            .applyMatrix4(malla.matrixWorld)
          maximo = Math.max(maximo, esquina.sub(desde).dot(eje))
        }
      })
      return maximo
    }
    /**
     * El destornillador en que va cargado el tornillo (D-440), con la punta metida en el hueco de la cabeza, a lo largo de `eje` y
     * girado `giroRad` sobre él: el mismo giro que el tornillo, porque es el que lo hace girar. El hueco del modelo tiene 0,35 mm
     * (`implantes.py`); con más, la punta asoma por debajo de la cabeza.
     */
    const posarElDestornillador = (cabeza: THREE.Vector3, eje: THREE.Vector3, giroRad: number) => {
      const d = taller.current.destornilladorDelTornillo
      if (!d) return
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      d.raiz.position.copy(cabeza).addScaledVector(eje, -0.35 * unidadesPorMm)
      d.raiz.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), eje).premultiply(new THREE.Quaternion().setFromAxisAngle(eje, giroRad))
      d.raiz.visible = true
      d.raiz.updateMatrixWorld(true)
    }
    const esconderElDestornillador = () => {
      const d = taller.current.destornilladorDelTornillo
      if (!d?.raiz.visible) return
      d.raiz.visible = false
      pedirDibujo()
    }
    /** El de la mano, detrás de la cabeza del tornillo que sigue al cursor: así se lleva un tornillo al agujero. */
    const destornilladorTrasElTornilloDeLaMano = () => {
      const h = taller.current.herramienta
      if (!h?.raiz.visible || ultimas.current.instrumento?.coloca?.tipo !== 'tornillo' || !taller.current.destornilladorDelTornillo) return
      const eje = new THREE.Vector3(0, 1, 0).applyQuaternion(h.raiz.quaternion)
      posarElDestornillador(h.raiz.position.clone().addScaledVector(eje, alcanceDeLaCabeza(h.raiz, eje, h.raiz.position)), eje, 0)
    }

    const posarHerramienta = (golpe: THREE.Intersection | null, avance?: THREE.Vector3) => {
      const herramienta = taller.current.herramienta
      tejido.apoyar(null)
      if (!herramienta) return
      if (ultimas.current.modo === 'perforar' && ultimas.current.instrumento?.perfora) {
        posarBroca(golpe)
        return
      }
      // El martillo con el impactador puesto (P-017 E9) se queda sobre su cabeza, que es lo único que golpea.
      if (reposarElMartillo()) return
      // Una sola placa (P-004 E6, pedido 2): con una puesta, la que se lleva en la mano no se pinta ni sigue al cursor. Antes
      // salía otra con cada movimiento del ratón y tapaba la posición de la que importaba; la que se mueve es la puesta.
      // Lo mismo con un tornillo entrando (pedido 13): el que importa es el del agujero, no otro pegado al cursor.
      if (
        (ultimas.current.instrumento?.coloca?.tipo === 'placa' && taller.current.implantes?.placa) ||
        (ultimas.current.instrumento?.coloca?.tipo === 'tornillo' && atornillando)
      ) {
        esconderLaPlacaPrevia()
        if (herramienta.raiz.visible) {
          herramienta.raiz.visible = false
          pedirDibujo()
        }
        return
      }
      // Con la placa en la mano y hueso debajo, lo que se ve es la de cristal asentada donde quedaría (P-009): la de la
      // mano, ladeada junto al cursor, no dice dónde va a ir.
      if (ultimas.current.modo === 'fijar' && ultimas.current.instrumento?.coloca?.tipo === 'placa' && vistaPreviaDeLaPlaca()) {
        if (herramienta.raiz.visible) herramienta.raiz.visible = false
        pedirDibujo()
        return
      }
      if (!golpe) {
        taller.current.medidorEnElOrificio = false
        esconderElDestornillador()
        if (herramienta.raiz.visible) {
          herramienta.raiz.visible = false
          pedirDibujo()
        }
        return
      }
      // El medidor sobre un agujero perforado de la placa fijada **entra en el orificio** (P-003 E6): se posa en su eje
      // con la punta en la cortical opuesta, en vez de seguir al cursor por la superficie.
      const placaMedida = taller.current.implantes?.placa
      if (ultimas.current.modo === 'fijar' && ultimas.current.instrumento?.mide && placaMedida?.fijada) {
        const agujero = agujeroBajoElPunto(placaMedida, golpe.point, 7)
        const medida = agujero !== null && placaMedida.agujeros.get(agujero)?.perforado ? medirBajoElAgujero(placaMedida, agujero, mallasDeHueso()) : null
        if (agujero !== null && medida) {
          const u = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
          const n = placaMedida.normal
          herramienta.raiz.position
            .copy(posicionDelAgujero(placaMedida, agujero, 'abajo'))
            .addScaledVector(n, -(medida.distanciaAlHuesoMm + medida.espesorMm) * u)
          herramienta.raiz.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n)
          herramienta.raiz.visible = true
          // Se queda en el orificio aunque el cursor se vaya a pulsar «Disparar» (P-004 E8, pedido 13): el medidor, como la
          // broca, se usa para saber qué tan hondo estás.
          taller.current.medidorEnElOrificio = true
          taller.current.decir?.(`Medidor en el agujero ${agujero + 1}: hueso de ${medida.espesorMm.toFixed(0)} mm. Haga clic para anotar la medida.`)
          pedirDibujo()
          return
        }
      }
      // Fuera de un orificio, el medidor vuelve a seguir al cursor.
      taller.current.medidorEnElOrificio = false
      const normal = normalDelGolpe(golpe)
      const arriba = new THREE.Vector3(0, 1, 0).applyQuaternion(camara.quaternion)
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const cortando = !!ultimas.current.instrumento?.corta && !!avance && avance.lengthSq() > 0
      // Cortando, el mango se echa hacia atrás (contra el avance) y la hoja se
      // hunde 1,5 mm; sin avance, se posa como cualquier otro.
      const direccion = cortando
        ? normal.clone().multiplyScalar(0.55).addScaledVector(avance!.clone().normalize(), -0.85).normalize()
        : normal.clone().multiplyScalar(0.85).addScaledVector(arriba, 0.65).normalize()
      herramienta.raiz.position
        .copy(golpe.point)
        .addScaledVector(normal, unidadesPorMm * (cortando ? -1.5 : 0.4))
      herramienta.raiz.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direccion)
      herramienta.raiz.visible = true
      const sobreQue = ultimas.current.tejidoQueCede ? aspecto.current.vestidos.get(golpe.object as THREE.Mesh)?.aspecto : undefined
      if (sobreQue && sobreQue !== 'hueso' && sobreQue !== 'ojo') {
        tejido.apoyar({
          punto: golpe.point,
          normal,
          grosorMm: grosorHastaElHueso(golpe.point, normal, mallasDeHueso(), unidadesPorMm),
          corta: !!ultimas.current.instrumento?.corta,
          instrumento: herramienta.raiz,
          unidadesPorMm,
        })
      }
      destornilladorTrasElTornilloDeLaMano()
      pedirDibujo()
    }
    taller.current.herramientaAlCentro = () => {
      // Del centro hacia fuera: en una fractura el centro de la vista cae
      // justo en el hueco entre los fragmentos, y un solo rayo no encuentra
      // nada. El instrumento tiene que aparecer al cogerlo, no cuando el
      // cursor pase por casualidad sobre el hueso.
      const sondas: [number, number][] = [
        [0, 0], [0.08, 0.1], [-0.08, 0.1], [0.08, -0.1], [-0.08, -0.1],
        [0, 0.3], [0, -0.3], [0.2, 0], [-0.2, 0], [0.15, 0.3], [-0.15, -0.3],
      ]
      for (const [x, y] of sondas) {
        rayo.setFromCamera(new THREE.Vector2(x, y), camara)
        const golpe = golpeParaLaHerramienta()
        if (golpe) {
          posarHerramienta(golpe)
          return
        }
      }
      posarHerramienta(null)
    }
    let ultimoSeguimiento = 0
    const seguirConLaHerramienta = (evento: PointerEvent) => {
      if (!taller.current.herramienta) return
      // La punta de la tijera apoyada en el tejido se queda ahí mientras se abren las ramas con la rueda.
      if (ultimas.current.modo === 'disecar' && taller.current.diseccion?.apoyada) return
      // Unos treinta cuadros por segundo bastan, y cada cruce de rayos recorre
      // el modelo entero: en un hueso con cientos de miles de triángulos, uno
      // por cada evento del ratón es lo que calienta el portátil.
      const ahora = performance.now()
      if (ahora - ultimoSeguimiento < 33) return
      ultimoSeguimiento = ahora
      aCoordenadas(evento)
      posarHerramienta(golpeParaLaHerramienta())
    }
    taller.current.esconderLaHerramienta = () => esconderHerramienta()
    const esconderHerramienta = () => {
      tejido.apoyar(null)
      // Las vistas previas se van con el cursor (P-009): fuera del lienzo no hay dónde caería nada.
      if (!perforando) taller.current.esconderLasVistasPrevias?.()
      // El de un tornillo que está entrando se queda en su cabeza (D-440): es el que lo mete, como la broca en su hoyo.
      if (!atornillando) esconderElDestornillador()
      const herramienta = taller.current.herramienta
      if (!herramienta?.raiz.visible) return
      // Lo que está puesto en un hoyo no sigue al cursor ni se esconde con él (P-004 E8, pedidos 3 y 13): el rayo muchas veces
      // se usa para saber qué tan profundo vas, y para pedirlo hay que salir del lienzo a pulsar «Disparar».
      if (perforando || taller.current.medidorEnElOrificio) return
      herramienta.raiz.visible = false
      pedirDibujo()
    }

    // --- la línea recta -----------------------------------------------------------------------------
    /** Lleva un punto de pantalla (en píxeles de la ventana) a un rayo de la cámara. */
    const apuntarA = (x: number, y: number) => {
      const caja = render.domElement.getBoundingClientRect()
      puntero.set(((x - caja.left) / caja.width) * 2 - 1, -((y - caja.top) / caja.height) * 2 + 1)
      rayo.setFromCamera(puntero, camara)
    }

    /**
     * La recta entre dos puntos de pantalla, llevada a la superficie: cada punto intermedio se proyecta con un
     * rayo de la cámara, de modo que la línea se pega a la piel aunque esté curva y, vista desde donde se
     * trazó, es exactamente recta. Devuelve si pudo trazarla.
     */
    const trazarLaRecta = (a: { x: number; y: number }, b: { x: number; y: number }, cortar: boolean): boolean => {
      const t = taller.current
      if (!esRectaValida(a, b)) {
        // Solo al cortar (D-176). La vista previa pasa por aquí con el ratón aún pegado al inicio, en los primeros
        // píxeles de cada arrastre, y el aviso se quedaba escrito encima de una incisión que sí se había hecho.
        if (cortar) t.decir?.('Los dos puntos están muy juntos: marque el inicio y el final de la incisión más separados.')
        return false
      }
      const largoPx = Math.hypot(b.x - a.x, b.y - a.y)
      // Más puntos al cortar que en la vista previa (cada rayo recorre el modelo entero); nunca más de 120.
      const separacion = Math.max(cortar ? 5 : Math.max(5, largoPx / 14), largoPx / 120)
      const muestras = muestrasEntre(a, b, separacion)
      const puntos: Punto3[] = []
      const normales: Punto3[] = []
      let fallos = 0
      for (const m of muestras) {
        apuntarA(m.x, m.y)
        const golpe = superficieBajoElCursor()
        if (!golpe) {
          fallos++
          continue
        }
        puntos.push({ x: golpe.point.x, y: golpe.point.y, z: golpe.point.z })
        const n = normalDelGolpe(golpe)
        normales.push({ x: n.x, y: n.y, z: n.z })
      }
      if (puntos.length < 3 || fallos > muestras.length / 2) {
        if (cortar) t.decir?.('La recta sale del modelo: marque los dos puntos sobre la piel.')
        return false
      }
      t.puntosDelTrazo = puntos
      t.normalesDelTrazo = normales
      dibujarTrazo(t)
      ultimas.current.alTrazar?.([...puntos], ultimas.current.instrumento?.planoDeCorte ?? null)
      pedirDibujo()
      if (cortar) {
        // Lo que quedara escrito del gesto anterior («Inicio marcado…») ya no vale: la recta está hecha.
        t.decir?.('')
        cortarConElTrazo()
      }
      return true
    }

    /** Dibuja la recta provisional del inicio al cursor, sin cortar, a unos quince cuadros por segundo. */
    let ultimaVistaPrevia = 0
    const vistaPreviaDeLaRecta = (evento: PointerEvent, desde: { x: number; y: number }) => {
      const ahora = performance.now()
      if (ahora - ultimaVistaPrevia < 66) return
      ultimaVistaPrevia = ahora
      trazarLaRecta(desde, { x: evento.clientX, y: evento.clientY }, false)
    }

    /** La marca roja del inicio de la incisión, mientras se espera el segundo clic. */
    const marcarElInicio = (punto: Punto3) => {
      const t = taller.current
      // Solo se quita la marca anterior: `cancelarLaRecta` también olvida el inicio, que quien llama acaba de anotar.
      if (t.marcaDeInicio) {
        t.marcaDeInicio.removeFromParent()
        t.marcaDeInicio.geometry.dispose()
        ;(t.marcaDeInicio.material as THREE.Material).dispose()
        t.marcaDeInicio = undefined
      }
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const marca = new THREE.Mesh(
        new THREE.SphereGeometry(1.8 * unidadesPorMm, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0xff5a4a, depthTest: false }),
      )
      marca.position.set(punto.x, punto.y, punto.z)
      marca.renderOrder = 1000
      marca.raycast = () => {}
      marca.userData.deInterfaz = true
      escena.add(marca)
      t.marcaDeInicio = marca
      pedirDibujo()
    }

    /** Un gesto de línea recta terminó: o fue un arrastre de inicio a fin, o fue un clic. */
    const terminarLaRecta = (evento: PointerEvent | undefined) => {
      const t = taller.current
      const clic = clicDeRecta
      clicDeRecta = null
      // Salir del lienzo con el botón pulsado cancela el gesto en vez de cortar por donde se soltó.
      if (!clic || !evento || evento.type !== 'pointerup') return
      const movio = Math.hypot(evento.clientX - clic.x, evento.clientY - clic.y)
      if (movio >= 6) {
        // De inicio a fin arrastrando: vale como las dos marcas a la vez.
        cancelarLaRecta(t)
        trazarLaRecta({ x: clic.x, y: clic.y }, { x: evento.clientX, y: evento.clientY }, true)
        return
      }
      if (!t.inicioDeLaRecta) {
        t.inicioDeLaRecta = { x: clic.x, y: clic.y, punto: clic.punto, normal: clic.normal, plano: ultimas.current.instrumento?.planoDeCorte ?? null }
        // Un trazo anterior ya no vale: este es otro.
        t.puntosDelTrazo = []
        t.normalesDelTrazo = []
        dibujarTrazo(t)
        ultimas.current.alTrazar?.([], ultimas.current.instrumento?.planoDeCorte ?? null)
        marcarElInicio(clic.punto)
        t.decir?.('Inicio marcado. Haga clic donde termina la incisión (Esc cancela).')
        return
      }
      const inicio = t.inicioDeLaRecta
      cancelarLaRecta(t)
      trazarLaRecta({ x: inicio.x, y: inicio.y }, { x: evento.clientX, y: evento.clientY }, true)
    }

    // --- separadores colocados ----------------------------------------------------------------------
    /**
     * A cuántos píxeles del cursor queda un instrumento colocado, medido sobre la recta que va de su punta a su
     * extremo más lejano; `null` si está a más de `margenPx`. Un Farabeuf es una chapa fina: de canto, el rayo
     * del cursor pasa de largo aunque el cursor esté encima, y levantarlo (P-003 E3) sería cuestión de puntería.
     */
    const distanciaEnPantalla = (grupo: THREE.Object3D, margenPx: number): number | null => {
      const caja = new THREE.Box3().setFromObject(grupo)
      if (caja.isEmpty()) return null
      const punta = grupo.position
      let lejos = punta.clone()
      let mayor = -1
      for (const x of [caja.min.x, caja.max.x]) {
        for (const y of [caja.min.y, caja.max.y]) {
          for (const z of [caja.min.z, caja.max.z]) {
            const d = punta.distanceToSquared(new THREE.Vector3(x, y, z))
            if (d > mayor) {
              mayor = d
              lejos = new THREE.Vector3(x, y, z)
            }
          }
        }
      }
      const caja2d = render.domElement.getBoundingClientRect()
      const aPixeles = (v: THREE.Vector3) => {
        const p = v.clone().project(camara)
        return new THREE.Vector2(((p.x + 1) / 2) * caja2d.width, ((1 - p.y) / 2) * caja2d.height)
      }
      const a = aPixeles(punta)
      const b = aPixeles(lejos)
      const c = new THREE.Vector2(((puntero.x + 1) / 2) * caja2d.width, ((1 - puntero.y) / 2) * caja2d.height)
      const ab = b.clone().sub(a)
      const k = ab.lengthSq() === 0 ? 0 : Math.min(1, Math.max(0, c.clone().sub(a).dot(ab) / ab.lengthSq()))
      const d = a.clone().addScaledVector(ab, k).distanceTo(c)
      return d <= margenPx ? d : null
    }

    /** El separador ya colocado que está bajo el cursor, si lo hay. */
    /**
     * Lo puesto en el paciente que el rayo del cursor toca primero, si está a la vista (P-013, pedido 7). Solo el golpe
     * directo: el separador de canto, que el rayo no toca, se elige por cercanía en `separadorBajoElCursor`, y aquí esa
     * cercanía haría que un clic junto a la herida abriera un menú en vez de coser o cortar.
     */
    const objetoPuestoBajoElCursor = (): ObjetoPuesto | null => {
      const t = taller.current
      const candidatos: { grupo: THREE.Object3D; objeto: () => ObjetoPuesto }[] = []
      for (const s of t.separadores ?? []) {
        if (s.datos.tipo !== 'roma') candidatos.push({ grupo: s.instrumento.grupo, objeto: () => objetoDelSeparador(s) })
      }
      for (const p of t.pellizcos ?? []) {
        candidatos.push({ grupo: p.instrumento.grupo, objeto: () => ({ tipo: 'pinza-de-piel', id: p.datos.id, alturaMm: p.datos.alturaMm }) })
      }
      for (const q of t.pinzasDeReduccion ?? []) candidatos.push({ grupo: q.instrumento.grupo, objeto: () => objetoDeLaPinzaDeReduccion(q) })
      const imp = t.implantes
      for (const [id, x] of imp?.tornillos ?? []) candidatos.push({ grupo: x.grupo, objeto: () => objetoDelTornillo(id, x.datos) })
      const placa = imp?.placa
      if (imp && placa) {
        candidatos.push({
          grupo: placa.grupo,
          objeto: () => ({ tipo: 'placa', nombre: placa.nombre, fijada: placa.fijada, agujeros: placa.agujerosMm.length, tornillos: imp.tornillos.size }),
        })
      }
      const agujas = t.alambres ?? []
      agujas.forEach((a, i) => candidatos.push({ grupo: a.malla, objeto: () => ({ tipo: 'aguja', numero: i + 1, total: agujas.length }) }))
      const clavo = t.enclavado?.clavo
      if (clavo) candidatos.push({ grupo: clavo.malla, objeto: () => ({ tipo: 'clavo', nombre: clavo.nombre }) })
      if (candidatos.length === 0) return null
      let mejor: { distancia: number; objeto: () => ObjetoPuesto } | null = null
      for (const c of candidatos) {
        const golpe = rayo.intersectObject(c.grupo, true).find((g) => g.object.visible)
        if (golpe && (!mejor || golpe.distance < mejor.distancia)) mejor = { distancia: golpe.distance, objeto: c.objeto }
      }
      if (!mejor) return null
      // Tapado por el paciente no se pincha: con la piel cerrada encima, la placa no está a la vista. Las pinzas de reducción
      // cuelgan del hueso que agarran, dentro del modelo, y no cuentan como paciente.
      const grupos = candidatos.map((c) => c.grupo)
      const delPaciente = t.raiz
        ? rayo
            .intersectObject(t.raiz, true)
            .find((g) => g.object.visible && !esDeInterfazDelModelo(g.object) && !grupos.some((grupo) => perteneceA(g.object, grupo)))
        : undefined
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      if (delPaciente && delPaciente.distance < mejor.distancia - 1.5 * unidadesPorMm) return null
      return mejor.objeto()
    }

    /**
     * El separador puesto bajo el cursor. `conCercania` añade el que pasa a menos de 14 px aunque el rayo no lo toque; el
     * Hohmann no la usa (D-432): se apoya en el hueso del fondo de la herida, que es justo donde están las hojas de los
     * Farabeuf, y cada clic para ponerlo abría el menú del Farabeuf de al lado.
     */
    const separadorBajoElCursor = (conCercania = true): SeparadorEnEscena | null => {
      const lista = taller.current.separadores ?? []
      if (lista.length === 0) return null
      const golpes = rayo.intersectObjects(
        lista.map((q) => q.instrumento.grupo),
        true,
      )
      for (const g of golpes) {
        const dueno = lista.find((q) => {
          let o: THREE.Object3D | null = g.object
          while (o) {
            if (o === q.instrumento.grupo) return true
            o = o.parent
          }
          return false
        })
        if (dueno) return dueno
      }
      // De canto el rayo no toca la chapa: se elige el que pasa más cerca del cursor en pantalla.
      if (!conCercania) return null
      let cercano: SeparadorEnEscena | null = null
      let mejor = Infinity
      for (const q of lista) {
        const d = distanciaEnPantalla(q.instrumento.grupo, 14)
        if (d !== null && d < mejor) {
          mejor = d
          cercano = q
        }
      }
      return cercano
    }

    /**
     * Pone un separador en un sitio de la herida. La inclinación del mango sale del lado que sostiene
     * (`direccionDelMango`), no de hacia dónde mire la cámara: con la cámara, todos se acostaban hacia el mismo
     * sitio de la pantalla y se cruzaban sobre la herida (P-003 E3). `direccion` es la del labio «más», sin signo.
     */
    const ponerUnSeparador = (
      sitio: { punto: THREE.Vector3; normal: THREE.Vector3; direccion: THREE.Vector3; posicion: number },
      lado: 1 | -1 | 0,
      plano: PlanoDelSeparador,
      incision?: number,
    ): SeparadorEnEscena | null => {
      const t = taller.current
      const u = ultimas.current
      const inst = u.instrumento
      const separa = inst?.separa
      if (!inst || !separa || !t.escena) return null
      const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
      const lista = (t.separadores ??= [])
      const id = (t.siguienteSeparador = (t.siguienteSeparador ?? 0) + 1)
      const datos: SeparadorColocado = {
        id,
        instrumentoId: inst.id ?? '',
        nombre: inst.nombre ?? 'Separador',
        tipo: tipoDelSeparador(separa),
        plano,
        lado,
        posicion: sitio.posicion,
        // El tope de un autoestático es lo que abre la herida entera, y cada labio se aparta la mitad: con el tope
        // entero por labio, el Weitlaner de 65 mm abría 130 (P-008 E2).
        maximoMm: separa.autoestatico ? separa.maximoMm / 2 : separa.maximoMm,
        aperturaMm: 0,
        incision,
        anchoMm: separa.anchoMm,
        brazoMm: separa.brazoMm,
      }
      const m = direccionDelMango([sitio.normal.x, sitio.normal.y, sitio.normal.z], [sitio.direccion.x, sitio.direccion.y, sitio.direccion.z], lado)
      const nuevo: SeparadorEnEscena = {
        datos,
        url: inst.url,
        ajustes: inst.ajustes,
        punto: sitio.punto.clone(),
        normal: sitio.normal.clone(),
        // Hacia donde se aleja el labio que sostiene, con el signo de su lado (un autoestático no se desplaza).
        direccion: sitio.direccion.clone().multiplyScalar(lado === 0 ? 1 : lado),
        mango: new THREE.Vector3(m[0], m[1], m[2]),
        // El sitio de este plano queda guardado: bajarlo al músculo y volver a subirlo lo deja donde estaba.
        sitios:
          plano === 'hueso'
            ? {}
            : { [plano]: { punto: sitio.punto.clone(), normal: sitio.normal.clone(), direccion: sitio.direccion.clone(), posicion: sitio.posicion } },
        instrumento: colocarInstrumento(t.escena, inst.url, inst.ajustes, t.entorno ?? null, 1000 / (u.milimetrosPorUnidad || 1000), () => {
          posarSeparador(nuevo, unidadesPorMm, t.heridas)
          pedirDibujo()
        }),
      }
      lista.push(nuevo)
      t.separadorActivo = id
      return nuevo
    }

    /** Pone el separador en el sitio de la herida donde se hizo clic; en pareja, también el del borde de enfrente. La apertura la da luego la rueda, o la barra. */
    const colocarSeparador = (c: NonNullable<typeof clicDeSeparador>) => {
      const t = taller.current
      const u = ultimas.current
      const inst = u.instrumento
      const separa = inst?.separa
      if (!inst || !separa || !t.escena) return
      const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
      const lista = (t.separadores ??= [])
      const tipo = tipoDelSeparador(separa)
      const lado = ladoAlColocar(tipo, c.info.lado)
      const posicion = c.info.t
      // Uno igual y muy cerca: se elige ese en lugar de poner un segundo encima. En la misma herida: `posicion` es la
      // fracción de la suya, y la mitad de un brazo de L caía «aquí» junto a la mitad de la vertical, a 80 mm, y no se
      // podía separar (D-421). Uno sin herida guardada viene de antes de que se guardara, y cuenta en todas.
      const cercanos = lista.filter(
        (q) =>
          q.datos.instrumentoId === (inst.id ?? '') &&
          q.datos.plano === c.plano &&
          (q.datos.incision === undefined || q.datos.incision === c.herida.incision) &&
          Math.abs(q.datos.posicion - posicion) < 0.08,
      )
      const igual = cercanos.find((q) => q.datos.lado === lado)
      if (igual) {
        t.separadorActivo = igual.datos.id
        u.alSeparar?.(estadoDeLosSeparadores(t))
        t.decir?.(`${igual.datos.nombre}: ya hay uno aquí. Ábralo arrastrando con el botón derecho hacia arriba.`)
        return
      }
      // En pareja (los de mano, de a dos como las pinzas): un clic pone uno por borde, a la misma altura. Con uno ya
      // puesto aquí, el clic completa la pareja con el que falta.
      const enPareja = u.separadoresEnPareja !== false && tipo === 'mano' && c.plano !== 'hueso'
      const lados: (1 | -1 | 0)[] = enPareja ? ladosParaLaPareja(cercanos.map((q) => q.datos.lado)) : [lado]
      if (!lados.includes(lado)) lados.push(lado)
      if (!caben(lista.length, lados.length)) {
        t.decir?.(
          lados.length > 1
            ? `Entre los dos no caben: el máximo son ${MAXIMO_DE_SEPARADORES} separadores. Quite alguno o desactive «En pareja».`
            : `Son ${MAXIMO_DE_SEPARADORES} separadores: es el máximo que cabe. Quite alguno.`,
        )
        return
      }
      // El del clic va donde se apuntó; el de enfrente, en el borde opuesto de la misma posición: el reflejo del
      // primero respecto de la línea de la herida, llevado a la superficie del plano.
      const linea = sitioEnLaHerida(c.herida, posicion, 1)
      const hechos: SeparadorEnEscena[] = []
      for (const l of lados) {
        if (l === lado) {
          const s = ponerUnSeparador({ punto: c.punto, normal: c.normal, direccion: c.info.direccion, posicion }, l, c.plano, c.herida.incision)
          if (s) hechos.push(s)
          continue
        }
        if (!linea) continue
        // A qué distancia de la línea cayó el clic, con signo; el de enfrente se pone a la misma del otro lado.
        const desvio = c.punto.clone().sub(linea.punto).dot(linea.direccion)
        const lejos = Math.max(Math.abs(desvio), 3 * unidadesPorMm) * -Math.sign(desvio || c.info.lado)
        const q = linea.punto.clone().addScaledVector(linea.direccion, lejos)
        const sobre = proyectarEnLaCapa(q, linea.normal, c.plano === 'hueso' ? 'piel' : c.plano, c.herida.malla)
        const s = ponerUnSeparador({ punto: sobre.punto, normal: sobre.normal, direccion: linea.direccion, posicion: linea.t }, l, c.plano, c.herida.incision)
        if (s) hechos.push(s)
      }
      if (hechos.length === 0) return
      reaplicarSeparadores(t, u)
      const musculo = c.plano === 'hueso' ? apartarLoQueCubreElHueso(t, u, hechos[0]) : null
      if (musculo) {
        t.decir?.(
          `${hechos[0].datos.nombre} apoyado en el hueso: su punta rodea el borde y aparta ${musculo.replace(/_/g, ' ')}. Arrastrando con el botón derecho hacia arriba, el mango bascula y lo aparta más.`,
        )
        pedirDibujo()
        return
      }
      t.decir?.(
        hechos.length > 1
          ? `${hechos[0].datos.nombre} ×2 colocados ${enElPlano(c.plano)}, uno por borde. Ábralos arrastrando con el botón derecho hacia arriba (con Mayúsculas, solo el que está bajo el cursor).`
          : `${hechos[0].datos.nombre} colocado ${enElPlano(c.plano)}. Ábralo arrastrando con el botón derecho hacia arriba (o con la barra del panel).`,
      )
      pedirDibujo()
    }

    /**
     * Deja el separador que se llevaba en el borde de la herida más cercano al clic. Conserva su apertura; el lado
     * lo decide el borde en que se hizo clic (un Farabeuf puede pasar de un borde al de enfrente), y el plano es el
     * suyo.
     */
    const dejarElSeparador = (c: NonNullable<typeof clicDeSeparador>) => {
      const t = taller.current
      const u = ultimas.current
      const mano = t.separadorEnLaMano
      if (!mano) return
      const s = mano.objeto
      const lado = ladoAlColocar(s.datos.tipo, c.info.lado)
      s.punto = c.punto.clone()
      s.normal = c.normal.clone()
      s.direccion = c.info.direccion.clone().multiplyScalar(lado === 0 ? 1 : lado)
      const m = direccionDelMango([c.normal.x, c.normal.y, c.normal.z], [c.info.direccion.x, c.info.direccion.y, c.info.direccion.z], lado)
      s.mango = new THREE.Vector3(m[0], m[1], m[2])
      s.datos.lado = lado
      s.datos.posicion = c.info.t
      s.datos.incision = c.herida.incision
      s.datos.aperturaMm = mano.previo.datos.aperturaMm
      // Los sitios de otros planos eran del lugar de antes: solo vale el de aquí.
      s.sitios =
        s.datos.plano === 'hueso'
          ? {}
          : { [s.datos.plano]: { punto: c.punto.clone(), normal: c.normal.clone(), direccion: c.info.direccion.clone(), posicion: c.info.t } }
      t.separadorEnLaMano = undefined
      t.separadorActivo = s.datos.id
      atenuarInstrumento(s.instrumento.grupo, false)
      reaplicarSeparadores(t, u)
      const musculo = s.datos.plano === 'hueso' ? apartarLoQueCubreElHueso(t, u, s) : null
      t.decir?.(`${s.datos.nombre} reubicado, abierto ${s.datos.aperturaMm} mm${musculo ? `; aparta ${musculo.replace(/_/g, ' ')}` : ''}.`)
      pedirDibujo()
    }

    // --- la pinza de reducción: agarra y mueve (P-003 E5) -------------------------------------------
    /** La pinza de reducción puesta que está bajo el cursor, si la hay. */
    const pinzaDeReduccionBajoElCursor = (): PinzaDeReduccion | null => {
      const lista = taller.current.pinzasDeReduccion ?? []
      if (lista.length === 0) return null
      const golpes = rayo.intersectObjects(
        lista.map((q) => q.instrumento.grupo),
        true,
      )
      for (const g of golpes) {
        const dueno = lista.find((q) => perteneceA(g.object, q.instrumento.grupo))
        if (dueno) return dueno
      }
      let cercana: PinzaDeReduccion | null = null
      let mejor = Infinity
      for (const q of lista) {
        const d = distanciaEnPantalla(q.instrumento.grupo, 14)
        if (d !== null && d < mejor) {
          mejor = d
          cercana = q
        }
      }
      return cercana
    }

    /**
     * Deja la pinza de reducción agarrando el trozo de hueso: queda en el punto tocado, con el mango hacia fuera por
     * la normal del hueso, **como hija del trozo** (`attach` conserva su posición en el mundo). Así lo acompaña sin
     * código propio al moverlo con las asas o al girarlo con un aro. Sin hueso expuesto se avisa, no se impide.
     */
    const tomarConLaPinza = (golpe: THREE.Intersection, pieza: THREE.Object3D) => {
      const t = taller.current
      const u = ultimas.current
      const inst = u.instrumento
      if (!inst?.reduce || !t.escena) return
      const lista = (t.pinzasDeReduccion ??= [])
      const tipo = inst.reduce.tipo
      // La Weber con una punta ya clavada (P-017 E13): el clic en otro trozo clava la otra y la cierra a través del foco. Con la misma
      // pinza en la mano, que es la que se está poniendo; otra Weber abierta de otro modelo no cuenta.
      const abierta = tipo === 'puntas' ? lista.find((q) => q.tipo === 'puntas' && !q.cerrada && q.url === inst.url) : undefined
      if (abierta) {
        if (abierta.pieza === pieza) {
          t.decir?.('Esa punta ya está en este trozo: la otra va en el otro trozo, al otro lado del foco, para cerrar la pinza a través de él.')
          return
        }
        cerrarLaWeberSobre(abierta, golpe, pieza)
        return
      }
      if (lista.some((q) => q.pieza === pieza || q.cerrada?.otra === pieza)) {
        t.decir?.('Este trozo ya tiene una pinza. Muévalo con el menú Trasladar · Angular · Rotar; un clic en la pinza abre su menú, con «Soltar la pinza».')
        return
      }
      if (lista.length >= MAXIMO_DE_PINZAS_DE_REDUCCION) {
        t.decir?.(`Ya hay ${MAXIMO_DE_PINZAS_DE_REDUCCION} pinzas puestas: una la lleva quien opera y la otra el ayudante. Suelte una (un clic en ella abre su menú).`)
        return
      }
      const normal = normalDelGolpe(golpe)
      const colocado = colocarInstrumento(t.escena, inst.url, inst.ajustes, t.entorno ?? null, 1000 / (u.milimetrosPorUnidad || 1000))
      posarEn(colocado.grupo, golpe.point, normal)
      pieza.attach(colocado.grupo)
      pieza.updateMatrixWorld(true)
      const id = (t.siguientePinzaDeReduccion = (t.siguientePinzaDeReduccion ?? 0) + 1)
      const nombre = inst.nombre ?? 'Pinza de reducción'
      lista.push({
        id,
        nombre,
        pieza,
        instrumento: colocado,
        url: inst.url,
        ajustes: inst.ajustes,
        tipo,
        apoyo: pieza.worldToLocal(golpe.point.clone()),
        normal: normal.clone().transformDirection(pieza.matrixWorld.clone().invert()),
        agarre: new Map([[pieza, { posicion: pieza.position.clone(), giro: pieza.quaternion.clone() }]]),
      })
      u.alReducir?.(estadoDeLaReduccion(t))
      // Sin un abordaje que llegue al hueso, la pinza se pone igual pero se dice: en una cirugía de verdad no se llega.
      const hayAbordaje = (t.heridas.get('musculo')?.length ?? 0) > 0 || (t.heridas.get('piel')?.length ?? 0) > 0
      if (!hayAbordaje) u.alGesto?.('La pinza toma el hueso sin que haya un abordaje hasta él: primero se corta y se separan los planos.', 'atencion')
      t.decir?.(
        tipo === 'puntas'
          ? `${nombre}: una punta clavada en este trozo. Haga clic en el otro trozo, al otro lado del foco y perpendicular al trazo, para clavar la otra y cerrarla. Mientras está abierta, este trozo se puede mover con el menú o arrastrándolo.`
          : tipo === 'bola'
            ? `${nombre} apoyada en el trozo: arrástrelo o use Trasladar para empujarlo. La bola solo empuja hacia dentro del hueso; no tira ni gira.`
            : `${nombre} agarrando el trozo. Muévalo con el menú Trasladar · Angular · Rotar, o arrastrándolo; un clic en la pinza abre su menú, con «Soltar la pinza».`,
      )
      pedirDibujo()
    }

    /** El fragmento del caso: el que mide la consola. */
    const esElFragmento = (o: THREE.Object3D) => !!taller.current.fragmento && o === taller.current.fragmento

    /** La consola mide de nuevo el fragmento, donde quedó. */
    const avisarDelFragmento = () => {
      const t = taller.current
      const f = t.fragmento
      const origen = t.origenDelFragmento
      if (!f || !origen) return
      ultimas.current.alMoverFragmento?.(desplazamientoDesde(origen.posicion, f.position), {
        x: grados(f.rotation.x - origen.rotacion.x),
        y: grados(f.rotation.y - origen.rotacion.y),
        z: grados(f.rotation.z - origen.rotacion.z),
      })
    }

    /**
     * Cierra la Weber que tenía una punta en `q.pieza` clavando la otra en `golpe`, sobre `otra` (P-017 E13). El trozo que se mueve
     * es el que tiene sitio reducido —el fragmento del caso, si es uno de los dos—: la pinza le quita lo que lo aparta de la otra punta
     * a lo largo de su línea (`cerrarLaWeber`), y lo demás lo deja. Después se abre lo justo para que las puntas lleguen a los dos
     * puntos y se gira entre ellos, con el mango hacia fuera.
     */
    const cerrarLaWeberSobre = (q: PinzaDeReduccion, golpe: THREE.Intersection, otra: THREE.Object3D) => {
      const t = taller.current
      const u = ultimas.current
      const mm = u.milimetrosPorUnidad || 1000
      q.pieza.updateMatrixWorld(true)
      const a = q.pieza.localToWorld((q.apoyo ?? new THREE.Vector3()).clone())
      const b = golpe.point.clone()
      const normalEnA = (q.normal ?? new THREE.Vector3(0, 1, 0)).clone().transformDirection(q.pieza.matrixWorld)
      const normalEnB = normalDelGolpe(golpe)
      const agarre = (q.agarre ??= new Map())
      if (!agarre.has(otra)) agarre.set(otra, { posicion: otra.position.clone(), giro: otra.quaternion.clone() })
      const movido = [q.pieza, otra].find(esElFragmento) ?? [otra, q.pieza].find((p) => sitioReducidoDe(t, p) !== null) ?? null
      const sitio = movido ? sitioReducidoDe(t, movido) : null
      let texto = 'La Weber cerrada: sostiene los dos trozos donde están.'
      if (movido && sitio && movido.parent) {
        const padre = movido.parent
        padre.updateMatrixWorld(true)
        const actual = padre.localToWorld(movido.position.clone())
        const reducido = padre.localToWorld(sitio.clone())
        const residuo = actual.clone().sub(reducido).multiplyScalar(mm)
        // La pinza tira del trozo que se mueve hacia la punta clavada en el otro.
        const enElMovido = movido === q.pieza ? a : b
        const hacia = (movido === q.pieza ? b : a).clone().sub(enElMovido)
        const cierre = cerrarLaWeber([residuo.x, residuo.y, residuo.z], [hacia.x, hacia.y, hacia.z])
        const nuevo = reducido.clone().add(new THREE.Vector3(...cierre.residuoMm).divideScalar(mm))
        enElMovido.add(nuevo.clone().sub(actual))
        movido.position.copy(padre.worldToLocal(nuevo))
        movido.updateMatrixWorld(true)
        texto = cierre.texto
        if (esElFragmento(movido)) avisarDelFragmento()
      }
      const h = q.instrumento.herramienta
      const puntas = puntasDe(h)
      let apertura = 0
      if (h && puntas) {
        const abierta = abrirHasta(h, q.ajustes ?? null, a.distanceTo(b))
        apertura = abierta?.grados ?? 0
        // El mango sale hacia donde miran las dos caras; con las puntas en caras opuestas no miran a ningún lado, y va hacia quien opera.
        let fuera = normalEnA.clone().add(normalEnB)
        if (fuera.lengthSq() < 0.25) fuera = camara.position.clone().sub(a.clone().add(b).multiplyScalar(0.5))
        posarEntrePuntas(q.instrumento.grupo, puntas, a, b, fuera.normalize())
        if (abierta && !abierta.alcanza) texto += ' Los dos puntos están más separados de lo que abre la pinza: queda abierta del todo.'
      }
      otra.updateMatrixWorld(true)
      q.cerrada = { otra, apoyoEnLaOtra: otra.worldToLocal(b.clone()) }
      q.apertura = apertura
      u.alReducir?.(estadoDeLaReduccion(t))
      t.decir?.(texto)
      pedirDibujo()
    }

    /**
     * La Verbrugge sobre la placa (P-017 E13): un clic en la placa con la Verbrugge en la mano la cierra contra el hueso —el gancho
     * por la cortical de enfrente, la mandíbula recta sobre la placa—. Cuelga del trozo bajo la placa, para que se guarde con la
     * sesión como las demás. Devuelve si el clic era para ella: sin placa bajo el cursor, el clic agarra un trozo como siempre.
     */
    const sujetarLaPlacaBajoElCursor = (): boolean => {
      const t = taller.current
      const u = ultimas.current
      const inst = u.instrumento
      const placa = t.implantes?.placa
      if (!inst?.reduce || inst.reduce.tipo !== 'garra' || !placa || !t.escena) return false
      const golpe = rayo.intersectObject(placa.grupo, true)[0]
      if (!golpe) return false
      const lista = (t.pinzasDeReduccion ??= [])
      if (lista.some((q) => q.sujetaLaPlaca)) {
        t.decir?.('La placa ya está sujeta con la Verbrugge. Un clic en ella abre su menú, con «Soltar la pinza».')
        return true
      }
      if (lista.length >= MAXIMO_DE_PINZAS_DE_REDUCCION) {
        t.decir?.(`Ya hay ${MAXIMO_DE_PINZAS_DE_REDUCCION} pinzas puestas: una la lleva quien opera y la otra el ayudante. Suelte una (un clic en ella abre su menú).`)
        return true
      }
      const mm = u.milimetrosPorUnidad || 1000
      const n = placa.normal.clone().normalize()
      const huesos = mallasDeHuesoVisibles(t, u.piezas)
      // El trozo bajo la placa, y la cortical de enfrente: por donde entra el gancho.
      const cerca = new THREE.Raycaster(golpe.point.clone().addScaledVector(n, 2 / mm), n.clone().negate(), 0, 60 / mm).intersectObjects(huesos, false)[0]
      if (!cerca) {
        t.decir?.('Bajo ese punto de la placa no hay hueso donde cerrar la pinza.')
        return true
      }
      const lejos = new THREE.Raycaster(cerca.point.clone().addScaledVector(n, -80 / mm), n, 0, 80 / mm)
        .intersectObject(cerca.object, false)
        .find((g) => g.point.distanceTo(cerca.point) * mm > 2)
      const enfrente = lejos?.point ?? cerca.point.clone().addScaledVector(n, -20 / mm)
      const sobreLaPlaca = golpe.point.clone()
      const pieza = cerca.object
      const colocado = colocarInstrumento(t.escena, inst.url, inst.ajustes, t.entorno ?? null, 1000 / mm, (h) => {
        // Al cargar, se abre lo que mide el hueso con su placa y se pone con las puntas en las dos caras: el mango, de lado, hacia
        // quien opera, como se pone para no tapar los agujeros.
        const puntas = puntasDe(h)
        if (!puntas) return
        const abierta = abrirHasta(h, inst.ajustes, enfrente.distanceTo(sobreLaPlaca))
        const q = lista.find((x) => x.instrumento === colocado)
        if (q && abierta) q.apertura = abierta.grados
        posarEntrePuntas(colocado.grupo, puntas, enfrente, sobreLaPlaca, camara.position.clone().sub(sobreLaPlaca))
        pedirDibujo()
      })
      posarEn(colocado.grupo, sobreLaPlaca, n)
      pieza.attach(colocado.grupo)
      const id = (t.siguientePinzaDeReduccion = (t.siguientePinzaDeReduccion ?? 0) + 1)
      lista.push({ id, nombre: inst.nombre ?? 'Pinza de Verbrugge', pieza, instrumento: colocado, url: inst.url, ajustes: inst.ajustes, tipo: 'garra', sujetaLaPlaca: true })
      u.alReducir?.(estadoDeLaReduccion(t))
      t.decir?.('Verbrugge cerrada sobre la placa: la sujeta contra el hueso, y al perforar el primer agujero no se correrá.')
      pedirDibujo()
      return true
    }

    /**
     * Hacia dónde empuja la pinza de bola puesta en este trozo, en el mundo: hacia dentro del hueso por donde apoya. `null` si no hay
     * una bola en él (P-017 E13).
     */
    const empujeDeLaBola = (pieza: THREE.Object3D): V3 | null => {
      const q = (taller.current.pinzasDeReduccion ?? []).find((x) => x.tipo === 'bola' && x.pieza === pieza && x.normal)
      if (!q?.normal) return null
      q.pieza.updateMatrixWorld(true)
      const n = q.normal.clone().transformDirection(q.pieza.matrixWorld).negate()
      return [n.x, n.y, n.z]
    }

    /**
     * Mientras un separador o una pinza está «en la mano» (P-003 E3, respuesta 3 del dueño: «que cuando se haga
     * clic se suelte y se pueda reubicar»), sigue al cursor sobre el borde de la herida más cercano, atenuado, sin
     * abrir nada; el clic siguiente lo deja. Es una vista previa barata: no rehace la herida en cada movimiento.
     */
    const llevarLoQueSeLevanto = (evento: PointerEvent) => {
      const t = taller.current
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const sep = t.separadorEnLaMano
      if (sep) {
        aCoordenadas(evento)
        const s = sep.objeto
        const plano = s.datos.plano
        const capas: CapaDeLaHerida[] = plano === 'hueso' ? [...PLANOS_BLANDOS] : [plano]
        const heridas = capas.flatMap((c) => t.heridas.get(c) ?? [])
        const golpe = plano === 'hueso' ? huesoBajoElCursor() : golpeEnLaCapa([plano])
        if (!golpe || heridas.length === 0) return
        let elegido: NonNullable<ReturnType<typeof ladoDeLaHerida>> | null = null
        for (const h of heridas) {
          const info = ladoDeLaHerida(h, golpe.point)
          if (info && (!elegido || info.cerca < elegido.cerca)) elegido = info
        }
        if (!elegido) return
        const n = normalDelGolpe(golpe)
        const lado = ladoAlColocar(s.datos.tipo, elegido.lado)
        const m = direccionDelMango([n.x, n.y, n.z], [elegido.direccion.x, elegido.direccion.y, elegido.direccion.z], lado)
        posarEn(s.instrumento.grupo, golpe.point.clone().addScaledVector(n, 0.4 * unidadesPorMm), new THREE.Vector3(m[0], m[1], m[2]))
        pedirDibujo()
        return
      }
      const pin = t.pinzaEnLaMano
      if (pin) {
        aCoordenadas(evento)
        const golpe = golpeEnLaCapa(['piel'])
        if (!golpe) return
        const p = pin.objeto
        const n = normalDelGolpe(golpe)
        const eje = ejeLateralEn(golpe, n)
        const sobre = proyectarEnLaPiel(golpe.point, n, golpe.object)
        const lado = p.datos.lado === 0 ? 1 : p.datos.lado
        p.punto = sobre.punto
        p.normal = sobre.normal
        p.direccion = eje.direccion.clone().multiplyScalar(lado)
        p.mango = sobre.normal.clone().multiplyScalar(0.6).addScaledVector(p.direccion, 0.7).normalize()
        posarPliegue(p, unidadesPorMm)
        pedirDibujo()
      }
    }

    /** Deja la pinza que se llevaba en el borde de la herida más cercano al clic, con el agarre que tenía. */
    const dejarLaPinza = (golpe: THREE.Intersection) => {
      const t = taller.current
      const u = ultimas.current
      const pin = t.pinzaEnLaMano
      if (!pin) return
      const p = pin.objeto
      const n = normalDelGolpe(golpe)
      const eje = ejeLateralEn(golpe, n)
      const sobre = proyectarEnLaPiel(golpe.point, n, golpe.object)
      let lado: 1 | -1 = p.datos.lado === 0 ? 1 : p.datos.lado
      let mejor: (NonNullable<ReturnType<typeof ladoDeLaHerida>> & { incision: number }) | null = null
      for (const h of t.heridas.get('piel') ?? []) {
        const info = ladoDeLaHerida(h, golpe.point)
        if (info && (!mejor || info.cerca < mejor.cerca)) mejor = { ...info, incision: h.incision }
      }
      // Con herida, la pinza toma el borde en que se hizo clic; sin ella, conserva el que tenía.
      if (eje.conHerida && mejor) {
        lado = mejor.lado
        p.datos.incision = mejor.incision
      }
      p.punto = sobre.punto
      p.normal = sobre.normal
      p.direccion = eje.direccion.clone().multiplyScalar(lado)
      p.mango = sobre.normal.clone().multiplyScalar(0.6).addScaledVector(p.direccion, 0.7).normalize()
      p.datos.lado = lado
      p.datos.posicion = eje.t
      p.datos.agarre = pin.previo.datos.agarre
      t.pinzaEnLaMano = undefined
      t.pellizcoActivo = p.datos.id
      atenuarInstrumento(p.instrumento.grupo, false)
      reaplicarSeparadores(t, u)
      avisarPellizcos(t, u)
      t.decir?.('Pinza reubicada.')
    }

    /**
     * Apoya la punta cerrada de la tijera en el tejido (disección roma). El plano que se diseca es el de la pieza
     * tocada: la piel o el músculo. Se queda ahí, con la punta metida unos milímetros, mientras se abren las ramas.
     */
    const apoyarLaPunta = (golpe: THREE.Intersection, normal: THREE.Vector3) => {
      const t = taller.current
      const u = ultimas.current
      const roma = u.instrumento?.roma
      if (!roma) return
      const capa = capaBlandaDelRol(u.piezas.find((p) => p.nodo === golpe.object.name)?.rol)
      if (!capa) {
        t.decir?.('La disección roma es de partes blandas: apoye la punta en la piel o en el músculo, no en el hueso.')
        return
      }
      const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
      let d = t.diseccion
      // Cambiar de plano empieza otra disección: los puntos de la anterior eran de otra herida.
      if (!d || d.capa !== capa) {
        d = t.diseccion = { capa, nodos: [], fraccion: 0, aperturas: 0, posicion: 0.5, maximoMm: roma.maximoMm, posiciones: [] }
      }
      d.maximoMm = roma.maximoMm
      d.fraccion = 0
      // Una disección nunca borra una herida que no hizo ella: si el plano ya está cortado con el bisturí, las
      // ramas lo abren donde se apoya la punta y la incisión se queda como estaba.
      const hayHerida = (t.heridas.get(capa)?.length ?? 0) > 0
      const esSuya = d.nodos.length > 0
      d.apoyada = { punto: golpe.point.clone(), normal: normal.clone(), separo: false, sobreHerida: hayHerida && !esSuya }
      posarHerramienta(golpe)
      const herramienta = t.herramienta
      if (herramienta) herramienta.raiz.position.addScaledVector(normal, -2 * unidadesPorMm)
      t.decir?.(
        capa === 'piel'
          ? 'Punta apoyada en la piel. La piel se incide con bisturí; la disección roma es de los planos de debajo.'
          : capa === 'fascia'
            ? 'Punta apoyada en la fascia. Abra las ramas arrastrando con el botón derecho hacia arriba: la fascia se separa del músculo por tensión.'
            : 'Punta apoyada en el músculo. Abra las ramas arrastrando con el botón derecho hacia arriba.',
      )
      u.alDisecar?.({ capa, aperturas: d.aperturas, apoyada: true, evento: 'apoyo' })
      // Con la punta nueva, lo que se había separado en el apoyo anterior vuelve a cerrarse.
      reaplicarSeparadores(t, u)
      pedirDibujo()
    }

    const alSubirParaDisecar = (evento: PointerEvent) => {
      const clic = clicDeDiseccion
      clicDeDiseccion = null
      if (!clic) return
      if (Math.hypot(evento.clientX - clic.x, evento.clientY - clic.y) > 6) return
      apoyarLaPunta(clic.golpe, clic.normal)
    }

    const alSubirParaSeparar = (evento: PointerEvent) => {
      const clic = clicDeSeparador
      clicDeSeparador = null
      if (!clic) return
      if (Math.hypot(evento.clientX - clic.x, evento.clientY - clic.y) > 6) return
      // Con uno en la mano, el clic lo deja; si no, coloca uno nuevo.
      if (taller.current.separadorEnLaMano) dejarElSeparador(clic)
      else colocarSeparador(clic)
    }

    // --- pinzas ---------------------------------------------------------------------------------------
    const pellizcoBajoElCursor = (): PellizcoEnEscena | null => {
      const lista = taller.current.pellizcos ?? []
      if (lista.length === 0) return null
      const golpes = rayo.intersectObjects(
        lista.flatMap((q) => [q.pliegue, q.instrumento.grupo]),
        true,
      )
      for (const g of golpes) {
        const dueno = lista.find((q) => {
          let o: THREE.Object3D | null = g.object
          while (o) {
            if (o === q.pliegue || o === q.instrumento.grupo) return true
            o = o.parent
          }
          return false
        })
        if (dueno) return dueno
      }
      // Las mandíbulas de canto no las toca el rayo: la pinza que pasa más cerca del cursor en pantalla (P-003 E3).
      let cercana: PellizcoEnEscena | null = null
      let mejor = Infinity
      for (const q of lista) {
        const d = distanciaEnPantalla(q.instrumento.grupo, 14)
        if (d !== null && d < mejor) {
          mejor = d
          cercana = q
        }
      }
      return cercana
    }

    /** El color de la piel que se pellizca, para que el pliegue no destaque como un parche de otro color. */
    const colorDeLaPiel = (objeto: THREE.Object3D): THREE.Color => {
      const malla = objeto as THREE.Mesh
      const original = taller.current.materialesOriginales.get(malla) ?? malla.material
      const material = Array.isArray(original) ? original[0] : original
      const color = (material as THREE.MeshStandardMaterial | undefined)?.color
      return color ? color.clone() : new THREE.Color(0xd9b8a3)
    }

    /** Hacia dónde se aleja cada borde de la piel en el punto tocado, y en qué lugar de la herida cae. */
    const ejeLateralEn = (golpe: THREE.Intersection, n: THREE.Vector3) => {
      const t = taller.current
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const tangente = (v: THREE.Vector3) => v.clone().sub(n.clone().multiplyScalar(v.dot(n)))
      // Con la herida abierta, el eje es el que la herida usa para separar sus labios.
      let mejor: (NonNullable<ReturnType<typeof ladoDeLaHerida>> & { incision: number }) | null = null
      for (const h of t.heridas.get('piel') ?? []) {
        const info = ladoDeLaHerida(h, golpe.point)
        if (info && (!mejor || info.cerca < mejor.cerca)) mejor = { ...info, incision: h.incision }
      }
      if (mejor && mejor.cerca <= 40 * unidadesPorMm) {
        const d = tangente(mejor.direccion)
        if (d.lengthSq() > 1e-10) return { direccion: d.normalize(), t: mejor.t, conHerida: true, incision: mejor.incision }
      }
      // Sin herida todavía, la pareja se pone a los dos lados de la incisión que se va a hacer: la que está
      // trazada, si hay trazo, o si no, de lado a lado de la pantalla.
      const trazo = t.puntosDelTrazo
      if (trazo.length >= 2) {
        let cerca = Infinity
        let along: THREE.Vector3 | null = null
        for (let i = 1; i < trazo.length; i++) {
          const a = new THREE.Vector3(trazo[i - 1].x, trazo[i - 1].y, trazo[i - 1].z)
          const b = new THREE.Vector3(trazo[i].x, trazo[i].y, trazo[i].z)
          const segmento = b.clone().sub(a)
          const k = segmento.lengthSq() === 0 ? 0 : Math.min(1, Math.max(0, golpe.point.clone().sub(a).dot(segmento) / segmento.lengthSq()))
          const distancia = a.clone().addScaledVector(segmento, k).distanceTo(golpe.point)
          if (distancia < cerca) {
            cerca = distancia
            along = segmento
          }
        }
        const lateral = along ? new THREE.Vector3().crossVectors(n, along) : null
        if (lateral && lateral.lengthSq() > 1e-12) return { direccion: lateral.normalize(), t: 0.5, conHerida: false, incision: undefined }
      }
      const derecha = tangente(new THREE.Vector3(1, 0, 0).applyQuaternion(camara.quaternion))
      if (derecha.lengthSq() < 1e-10) derecha.set(1, 0, 0)
      return { direccion: derecha.normalize(), t: 0.5, conHerida: false, incision: undefined }
    }

    /** Lleva un punto a la superficie de una capa (la piel, la fascia, el músculo), bajando por la normal: no se apoya en el aire. */
    const proyectarEnLaCapa = (q: THREE.Vector3, n: THREE.Vector3, capa: PlanoBlando, respaldo: THREE.Object3D) => {
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const mallas = mallasConRol(taller.current, ultimas.current.piezas, [capa])
      const lanzado = new THREE.Raycaster(q.clone().addScaledVector(n, 10 * unidadesPorMm), n.clone().negate(), 0, 30 * unidadesPorMm)
      const g = lanzado.intersectObjects(mallas, false)[0]
      if (!g) return { punto: q.clone(), normal: n.clone(), objeto: respaldo }
      const normal = g.face ? g.face.normal.clone().transformDirection(g.object.matrixWorld) : n.clone()
      if (normal.dot(n) < 0) normal.negate()
      return { punto: g.point.clone(), normal, objeto: g.object as THREE.Object3D }
    }
    const proyectarEnLaPiel = (q: THREE.Vector3, n: THREE.Vector3, respaldo: THREE.Object3D) =>
      proyectarEnLaCapa(q, n, 'piel', respaldo)

    /** Una pinza tomando la piel en ese punto, en su borde, con el mango abierto hacia fuera. */
    const crearPellizcoEn = (
      objetoDePiel: THREE.Object3D,
      punto: THREE.Vector3,
      n: THREE.Vector3,
      lado: 1 | -1,
      direccionLateral: THREE.Vector3,
      posicion: number,
      incision?: number,
    ) => {
      const t = taller.current
      const u = ultimas.current
      const inst = u.instrumento
      const pellizca = inst?.pellizca
      if (!inst || !pellizca || !t.escena) return null
      const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
      const lista = (t.pellizcos ??= [])
      const id = (t.siguientePellizco = (t.siguientePellizco ?? 0) + 1)
      // Hacia fuera de la herida, con el signo de su lado: por ahí tira al separarse, y hacia ahí se abre el mango,
      // de modo que las dos pinzas quedan enfrentadas, una frente a la otra.
      const direccion = direccionLateral.clone().multiplyScalar(lado)
      const mango = n.clone().multiplyScalar(0.6).addScaledVector(direccion, 0.7).normalize()
      const pliegue = crearPliegue(colorDeLaPiel(objetoDePiel))
      escena.add(pliegue)
      const nuevo: PellizcoEnEscena = {
        datos: {
          id,
          conDientes: pellizca.conDientes,
          lado,
          alturaMm: ALTURA_INICIAL_DEL_PELLIZCO_MM,
          posicion,
          separacionMm: 0,
          agarre: 1,
          incision,
        },
        url: inst.url,
        ajustes: inst.ajustes,
        pliegue,
        punto: punto.clone(),
        normal: n.clone(),
        mango,
        direccion,
        instrumento: colocarInstrumento(t.escena, inst.url, inst.ajustes, t.entorno ?? null, 1000 / (u.milimetrosPorUnidad || 1000), () => {
          posarPliegue(nuevo, unidadesPorMm)
          pedirDibujo()
        }),
      }
      lista.push(nuevo)
      t.pellizcoActivo = id
      posarPliegue(nuevo, unidadesPorMm)
      return nuevo
    }

    /**
     * Pone **la pareja** de pinzas, una frente a la otra, a los dos lados de la incisión (petición de Cristóbal:
     * «seleccionar Adson ×2 y que se asuma que van una frente a la otra»). Con una ya puesta, completa la pareja
     * con la del lado contrario.
     */
    const crearParDePinzas = (golpe: THREE.Intersection, soloLado: 1 | -1 | null) => {
      const t = taller.current
      const u = ultimas.current
      const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
      const n = normalDelGolpe(golpe)
      const eje = ejeLateralEn(golpe, n)
      // Pegadas al borde si ya hay herida; si no, a un lado y otro de donde irá la incisión.
      const separacion = (eje.conHerida ? 4 : 12) * unidadesPorMm
      const lados: (1 | -1)[] = soloLado ? [soloLado] : [1, -1]
      for (const lado of lados) {
        const q = golpe.point.clone().addScaledVector(eje.direccion, lado * separacion)
        const sobre = proyectarEnLaPiel(q, n, golpe.object)
        crearPellizcoEn(sobre.objeto, sobre.punto, sobre.normal, lado, eje.direccion, eje.t, eje.incision)
      }
      // La tensión que ya hubiera (de una pareja anterior que se soltó) no se arrastra: nacen cerradas y sin separar.
      reaplicarSeparadores(t, u)
      avisarPellizcos(t, u)
      t.decir?.('Pinzas puestas, una frente a la otra. Arrastrar con el botón derecho las separa o las junta; con Mayúsculas abre o cierra las mandíbulas.')
      // La sin dientes en la piel la sostiene, pero apretando: aplasta el borde (P-017 E15). Se dice, y se deja hacer.
      const aviso = avisoDeLaPinzaEnLaPiel(!!u.instrumento?.pellizca?.conDientes)
      if (aviso) {
        t.decir?.(aviso)
        u.alGesto?.(aviso, 'atencion')
      }
    }

    // --- la mesa de modelado (P-005 E1) -----------------------------------------------------------------
    // Un clic sobre la placa apunta al sitio donde actuará el alicate o la grifa; arrastrarla la mueve sobre el plano de la pantalla, como se
    // empuja una placa sobre la mesa. Fuera de la placa el arrastre sigue siendo el de la cámara.
    let sobreLaMesa: { x: number; y: number; plano: THREE.Plane; ultimo: THREE.Vector3; punto: THREE.Vector3; movido: boolean } | null = null
    const avisarLaMesa = () => {
      const mesa = taller.current.mesa
      ultimas.current.alCambiarLaMesa?.(mesa ? estadoDeLaMesaConLaPlantilla(mesa, taller.current.plantilla) : null)
    }
    const alBajarEnLaMesa = (evento: PointerEvent) => {
      const mesa = taller.current.mesa
      if (ultimas.current.modo !== 'modelar' || evento.button !== 0 || !mesa) return
      aCoordenadas(evento)
      mesa.grupo.updateMatrixWorld(true)
      const golpe = rayo.intersectObject(mesa.grupo, true).find((g) => g.object.visible && (g.object as THREE.Mesh).isMesh)
      if (!golpe) return
      controles.enabled = false
      const normal = camara.getWorldDirection(new THREE.Vector3()).negate()
      sobreLaMesa = {
        x: evento.clientX,
        y: evento.clientY,
        plano: new THREE.Plane().setFromNormalAndCoplanarPoint(normal, golpe.point),
        ultimo: golpe.point.clone(),
        punto: golpe.point.clone(),
        movido: false,
      }
      try {
        render.domElement.setPointerCapture(evento.pointerId)
      } catch {
        // sin captura
      }
    }
    const alMoverEnLaMesa = (evento: PointerEvent) => {
      const mesa = taller.current.mesa
      if (!sobreLaMesa || !mesa) return
      if (!sobreLaMesa.movido && Math.hypot(evento.clientX - sobreLaMesa.x, evento.clientY - sobreLaMesa.y) < 4) return
      sobreLaMesa.movido = true
      aCoordenadas(evento)
      const aqui = new THREE.Vector3()
      if (!rayo.ray.intersectPlane(sobreLaMesa.plano, aqui)) return
      mesa.grupo.position.add(aqui.clone().sub(sobreLaMesa.ultimo))
      sobreLaMesa.ultimo.copy(aqui)
      pedirDibujo()
    }
    const alSoltarEnLaMesa = (evento: PointerEvent) => {
      const gesto = sobreLaMesa
      sobreLaMesa = null
      if (!gesto) return
      controles.enabled = true
      try {
        render.domElement.releasePointerCapture(evento.pointerId)
      } catch {
        // ya estaba suelto
      }
      const mesa = taller.current.mesa
      if (!mesa || gesto.movido) return
      ponerLaMarca(mesa, sitioDeUnPunto(mesa, gesto.punto))
      avisarLaMesa()
      pedirDibujo()
    }
    superficie.addEventListener('pointerdown', alBajarEnLaMesa)
    superficie.addEventListener('pointermove', alMoverEnLaMesa)
    superficie.addEventListener('pointerup', alSoltarEnLaMesa)

    // --- la plantilla de aluminio (P-017 E14) ------------------------------------------------------------------------
    // Con la plantilla en la mano, un clic sobre el hueso la aprieta ahí y copia su contorno. Al soltar y sin haber arrastrado, como en la
    // mesa: en el modo de modelar el arrastre gira la cámara para mirar la mesa, y moldear al empezar cada giro la dejaría donde no se quería.
    let clicConLaPlantilla: { x: number; y: number } | null = null
    const conLaPlantillaEnLaMano = () => ultimas.current.modo === 'modelar' && ultimas.current.instrumento?.modela === 'plantilla'
    const alBajarConLaPlantilla = (evento: PointerEvent) => {
      clicConLaPlantilla = evento.button === 0 && conLaPlantillaEnLaMano() ? { x: evento.clientX, y: evento.clientY } : null
    }
    const alSoltarConLaPlantilla = (evento: PointerEvent) => {
      const clic = clicConLaPlantilla
      clicConLaPlantilla = null
      if (!clic || !conLaPlantillaEnLaMano() || Math.hypot(evento.clientX - clic.x, evento.clientY - clic.y) >= 4) return
      const t = taller.current
      const herramienta = t.herramienta
      if (!t.escena || !herramienta) return
      aCoordenadas(evento)
      // Sobre la mesa de modelado el clic es de la mesa (apunta un sitio de la placa), no del hueso que queda detrás.
      if (t.mesa) {
        t.mesa.grupo.updateMatrixWorld(true)
        if (rayo.intersectObject(t.mesa.grupo, true).some((g) => g.object.visible && (g.object as THREE.Mesh).isMesh)) return
      }
      const golpe = huesoBajoElCursor()
      if (!golpe) {
        t.decir?.('Apunte al hueso, donde irá la placa: la plantilla se aprieta contra él y copia su forma.')
        return
      }
      const nueva = moldearLaPlantilla({
        escena: t.escena,
        modelo: herramienta.raiz,
        nombre: herramienta.meta?.nombre ?? 'Plantilla',
        agujerosMm: herramienta.meta?.agujeros ?? [],
        meta: herramienta.meta,
        punto: golpe.point,
        normal: normalDelGolpe(golpe),
        ejeDelHueso: new THREE.Vector3(
          ...(ultimas.current.ejeLargo === 'x' ? [1, 0, 0] : ultimas.current.ejeLargo === 'z' ? [0, 0, 1] : [0, 1, 0]),
        ),
        milimetrosPorUnidad: ultimas.current.milimetrosPorUnidad || 1000,
        huesos: mallasDeHueso(),
      })
      if (!nueva) {
        t.decir?.('Ahí la plantilla no tiene dónde apoyarse: apunte a la cara del hueso donde irá la placa.')
        return
      }
      // Una sola plantilla: la de antes se endereza y se vuelve a moldear donde se pide.
      if (t.plantilla) quitarLaPlantilla(t.plantilla)
      // Con dónde se apretó y con qué modelo, para volver a moldearla igual al recargar la página (P-018 U6).
      const url = ultimas.current.instrumento?.url
      if (url) nueva.apretada = { url, punto: golpe.point.clone(), normal: normalDelGolpe(golpe) }
      t.plantilla = nueva
      if (t.mesa) {
        ponerJuntoALaPlaca(nueva, t.mesa)
        avisarLaMesa()
      }
      const estado = estadoDeLaPlantilla(nueva)
      ultimas.current.alCambiarLaPlantilla?.(estado)
      const holgura = String(estado.holguraMediaMm).replace('.', ',')
      t.decir?.(
        `La plantilla copió el hueso: ${estado.texto}. Toca el ${estado.contactoPct} % de su cara, a ${holgura} mm de media. ` +
          (t.mesa
            ? 'Está junto a la placa de la mesa de modelado: dóblela con el alicate y la grifa hasta que calce.'
            : 'Lleve una placa a la mesa de modelado: la plantilla se pone a su lado.'),
      )
      pedirDibujo()
    }
    superficie.addEventListener('pointerdown', alBajarConLaPlantilla)
    superficie.addEventListener('pointerup', alSoltarConLaPlantilla)

    // --- arrastrar la placa puesta (P-008 E4) --------------------------------------------------------------------
    // Con la placa apoyada y sin fijar, en modo Fijar: pulsar sobre ella y arrastrar la lleva por el hueso a donde apunte
    // el cursor, también a la otra cara; mientras se arrastra, la rueda la gira sobre su normal (Mayúsculas, de a 1°).
    // Antes solo se corría con las cifras del panel y dentro de un rango medido desde donde se apoyó, y el dueño pidió
    // poder dejarla «como se quiere, en cualquier posición». Fuera de la placa, el arrastre sigue siendo el de la cámara;
    // y un clic sobre ella ya no la vuelve a apoyar en el sitio del clic, que era lo que hacía antes sin querer.
    let arrastreDeLaPlaca: { x: number; y: number; xDelGiro: number; desfase: THREE.Vector3; giro: number; movido: boolean; ultimo: number } | null = null
    const alBajarSobreLaPlaca = (evento: PointerEvent) => {
      const placa = taller.current.implantes?.placa
      if (ultimas.current.modo !== 'fijar' || evento.button !== 0 || !placa || placa.fijada || ultimas.current.marcandoLaTrayectoria) return
      aCoordenadas(evento)
      placa.grupo.updateMatrixWorld(true)
      const enLaPlaca = rayo.intersectObject(placa.grupo, true).find((g) => g.object.visible && (g.object as THREE.Mesh).isMesh)
      // Pinchar en un agujero también es agarrar la placa: el rayo pasa por el hueco y da en el hueso, y en una placa de
      // agujeros impares el centro es justo un agujero.
      const hueso = huesoBajoElCursor()
      if (!enLaPlaca && !(hueso && agujeroBajoElPunto(placa, hueso.point, 6) !== null)) return
      // Lo que hay del punto agarrado al punto de apoyo: así la placa no salta a centrarse en el cursor al empezar a moverla.
      const agarrado = hueso?.point ?? enLaPlaca!.point
      arrastreDeLaPlaca = { x: evento.clientX, y: evento.clientY, xDelGiro: evento.clientX, desfase: apoyoDeLaPlaca(placa).sub(agarrado), giro: placa.ajuste.giroGrados, movido: false, ultimo: 0 }
      controles.enabled = false
      // Los demás que escuchan el clic (coser, fijar con clic) no lo ven: el gesto es de la placa.
      evento.stopImmediatePropagation()
      try {
        render.domElement.setPointerCapture(evento.pointerId)
      } catch {
        // sin captura
      }
    }
    const llevarLaPlaca = () => {
      const a = arrastreDeLaPlaca
      const placa = taller.current.implantes?.placa
      if (!a || !placa) return
      const golpe = huesoBajoElCursor()
      if (!golpe) return
      if (reanclarPlaca(placa, mallasDeHueso(), golpe.point.clone().add(a.desfase), normalDelGolpe(golpe), a.giro)) pedirDibujo()
    }
    const alMoverLaPlaca = (evento: PointerEvent) => {
      const a = arrastreDeLaPlaca
      if (!a) return
      if (!a.movido && Math.hypot(evento.clientX - a.x, evento.clientY - a.y) < 4) return
      a.movido = true
      // Como el instrumento que sigue al cursor: unos treinta por segundo, que cada asiento lanza cuatro rayos al hueso.
      const ahora = performance.now()
      if (ahora - a.ultimo < 33) return
      a.ultimo = ahora
      // Con Mayúsculas el arrastre la gira sobre su apoyo en vez de llevarla (P-009): era la rueda, que ahora solo
      // acerca. Un grado cada cuatro píxeles a lo ancho; al soltar Mayúsculas se sigue llevando desde donde quedó.
      if (evento.shiftKey) {
        const placa = taller.current.implantes?.placa
        const grados = Math.trunc((evento.clientX - a.xDelGiro) / 4)
        if (!placa || grados === 0) return
        a.xDelGiro += grados * 4
        a.giro = giroEnvuelto(a.giro + grados)
        if (ajustarPlaca(placa, mallasDeHueso(), { ...placa.ajuste, giroGrados: a.giro })) pedirDibujo()
        return
      }
      a.xDelGiro = evento.clientX
      aCoordenadas(evento)
      llevarLaPlaca()
    }
    const alSoltarLaPlaca = (evento: PointerEvent) => {
      const a = arrastreDeLaPlaca
      arrastreDeLaPlaca = null
      if (!a) return
      controles.enabled = true
      try {
        render.domElement.releasePointerCapture(evento.pointerId)
      } catch {
        // ya estaba suelto
      }
      const placa = taller.current.implantes?.placa
      if (!placa) return
      const delAsiento = avisoDeLaPlacaPuesta(placa, ultimas.current.piezas, ultimas.current.medidasDelFoco)
      const delGancho = a.movido ? medirElGancho(placa, mallasDeHueso())?.juicio : undefined
      taller.current.decir?.(
        a.movido
          ? `Placa en su nuevo sitio${placa.ajuste.giroGrados ? `, girada ${Math.abs(placa.ajuste.giroGrados)}°` : ''}${!delAsiento && placa.separadaDelHuesoMm > 1.5 ? `: queda a ${placa.separadaDelHuesoMm.toFixed(1).replace('.', ',')} mm del hueso` : ''}.${delAsiento?.texto ? ` ${delAsiento.texto}` : ''}${delGancho ? ` ${delGancho.texto}` : ''} Cuando esté donde va, pulse «Fijar la placa».`
          : 'Arrastre la placa para llevarla por el hueso; con Mayúsculas, el arrastre la gira.',
      )
      ultimas.current.alFijar?.(estadoDeLaFijacion(taller.current))
      pedirDibujo()
    }
    superficie.addEventListener('pointerdown', alBajarSobreLaPlaca)
    superficie.addEventListener('pointermove', alMoverLaPlaca)
    superficie.addEventListener('pointerup', alSoltarLaPlaca)
    superficie.addEventListener('pointercancel', alSoltarLaPlaca)

    // --- despegar el periostio (P-005 E2) ---------------------------------------------------------------
    // Con el Freer o un periostótomo en la mano, mantener pulsado y arrastrar sobre el hueso deja una franja expuesta del ancho de la hoja.
    let elevando = false
    // Lo que ya se dijo o se apartó en esta pasada (D-433): el aviso de «tapa el hueso» sale una vez por pasada y no en cada
    // cuadro del arrastre, y un tejido pegado se despega una vez y no se vuelve a retraer en cada milímetro.
    let tapadoEnLaPasada = false
    const despegadosEnLaPasada = new Set<string>()
    const sembrarBajoElPuntero = () => {
      const u = ultimas.current
      const eleva = u.instrumento?.eleva
      if (!eleva) return
      const golpe = huesoBajoElCursor()
      // Lo que se ve primero por el puntero: si no es el hueso, está encima de él. Antes se pintaba la franja ámbar en el hueso
      // a través de lo que hubiera delante, piel incluida (`queHaceLaHoja`).
      const primero = golpe ? superficieBajoElCursor() : null
      const mmPorUnidad = u.milimetrosPorUnidad || 1000
      const delante = primero && primero.object !== golpe?.object ? primero : null
      const pieza = delante ? u.piezas.find((p) => p.nodo === delante.object.name) : undefined
      const decision = queHaceLaHoja({
        distanciaAlHuesoMm: golpe ? golpe.distance * mmPorUnidad : null,
        distanciaALaSuperficieMm: delante ? delante.distance * mmPorUnidad : null,
        rolDeLaSuperficie: delante ? (pieza?.rol ?? null) : 'hueso',
      })
      if (decision.accion === 'sin-hueso' || !golpe) return
      if (decision.accion === 'despegar' && delante) {
        if (despegadosEnLaPasada.has(delante.object.name)) return
        despegadosEnLaPasada.add(delante.object.name)
        retraerElMusculo(
          taller.current,
          u,
          { malla: delante.object as THREE.Mesh, punto: delante.point.clone(), normal: normalDelGolpe(delante) },
          { nombre: u.instrumento?.nombre ?? 'Periostótomo', maximoMm: TEJIDO_QUE_APARTA_EL_PERIOSTOTOMO_MM },
        )
        taller.current.decir?.(
          `${pieza?.etiqueta?.trim() || delante.object.name.replace(/_/g, ' ')}: despegado del hueso y apartado. Siga raspando sobre el hueso que quedó a la vista para despegar el periostio.`,
        )
        return
      }
      if (decision.accion === 'tapado' && delante) {
        if (!tapadoEnLaPasada) taller.current.decir?.(textoDeLoQueTapa(pieza?.etiqueta?.trim() || delante.object.name.replace(/_/g, ' '), decision.espesorMm, pieza?.rol ?? null))
        tapadoEnLaPasada = true
        return
      }
      taller.current.periostio ??= crearPeriostio(taller.current.escena!)
      sembrarHuella(taller.current.periostio, golpe.point, normalDelGolpe(golpe), eleva.anchoMm / 2, u.milimetrosPorUnidad)
    }
    const avisarElPeriostio = () => {
      const p = taller.current.periostio
      ultimas.current.alCambiarElPeriostio?.(p && p.huellas.length > 0 ? estadoDelPeriostio(p, ultimas.current.instrumento?.eleva?.anchoMm ?? 0) : null)
    }
    const alBajarParaElevar = (evento: PointerEvent) => {
      if (ultimas.current.modo !== 'elevar' || evento.button !== 0 || !ultimas.current.instrumento?.eleva) return
      aCoordenadas(evento)
      if (!huesoBajoElCursor()) {
        taller.current.decir?.('Apunte al hueso: el periostótomo despega el periostio de la cortical, dentro de la herida.')
        return
      }
      tapadoEnLaPasada = false
      despegadosEnLaPasada.clear()
      elevando = true
      controles.enabled = false
      try {
        render.domElement.setPointerCapture(evento.pointerId)
      } catch {
        // sin captura
      }
      sembrarBajoElPuntero()
      pedirDibujo()
    }
    const alMoverParaElevar = (evento: PointerEvent) => {
      if (!elevando) return
      aCoordenadas(evento)
      sembrarBajoElPuntero()
      pedirDibujo()
    }
    const alSoltarParaElevar = (evento: PointerEvent) => {
      if (!elevando) return
      elevando = false
      controles.enabled = true
      try {
        render.domElement.releasePointerCapture(evento.pointerId)
      } catch {
        // ya estaba suelto
      }
      if (taller.current.periostio) terminarLaPasada(taller.current.periostio)
      avisarElPeriostio()
    }
    superficie.addEventListener('pointerdown', alBajarParaElevar)
    superficie.addEventListener('pointermove', alMoverParaElevar)
    superficie.addEventListener('pointerup', alSoltarParaElevar)

    // --- enclavado endomedular (P-005 E4) ----------------------------------------------------------------
    // Cada herramienta hace su paso: el punzón marca la entrada con un clic, la guía de punta de oliva y la fresa se empujan **manteniendo pulsado**, el
    // dedo reductor se pone o se quita con un clic y el tubo de intercambio cambia la guía por la lisa. Las reglas —si la entrada es buena, cuándo se
    // atasca la guía, cuánto hay que fresar— están en `src/lib/enclavado.ts`; aquí se mide sobre el hueso y se dibuja.
    const AVANCE_DE_LA_GUIA_MM_POR_SEGUNDO = 45
    const AVANCE_DE_LA_FRESA_MM_POR_SEGUNDO = 30
    const medidasDelFocoAhora = () => ultimas.current.medidasDelFoco ?? null
    const avisarElEnclavado = () => {
      const t = taller.current
      const e = t.enclavado
      // Si se movió el fragmento desde que se marcó la entrada, el canal y el foco están en otro sitio: se mide otra vez y se vuelve a dibujar.
      if (e?.entrada && t.escena && remedirElCanal(e, ultimas.current.ejeLargo, ultimas.current.milimetrosPorUnidad)) {
        const mm = ultimas.current.milimetrosPorUnidad
        if (e.guia) colocarLaGuia(t.escena, e, Math.min(e.guia.avanceMm, e.entrada.canal.largoDelCanalMm), mm)
        if (e.clavo) colocarElClavo(t.escena, e, e.clavo, e.clavo.avanceMm, mm)
        const hecho = Math.max(0, ...e.cabezasMm)
        if (e.canal && hecho > 0 && e.guia) ponerElCanal(t.escena, e, hecho, e.guia.avanceMm, mm)
      }
      if (e) {
        e.cefalomedularPrevisto = !!ultimas.current.clavoPrevistoCefalomedular
        // La guía y el canal fresado van por la curva del clavo previsto (P-017 E12): con otro clavo en la bandeja, por otra.
        const previsto = ultimas.current.clavoPrevistoNombre ?? null
        if (e.nombreDelClavoPrevisto !== previsto) {
          e.nombreDelClavoPrevisto = previsto
          const mm = ultimas.current.milimetrosPorUnidad
          if (e.guia && t.escena && e.entrada) colocarLaGuia(t.escena, e, e.guia.avanceMm, mm)
          const hecho = Math.max(0, ...e.cabezasMm)
          if (e.canal && hecho > 0 && e.guia && t.escena) ponerElCanal(t.escena, e, hecho, e.guia.avanceMm, mm)
        }
        // Lo del cuello (P-017 E11): la línea de la hoja sigue al clavo y a su giro, y la guía y la hoja, a la línea.
        actualizarLaCefalica(t.escena, e, mallasDeHuesoVisibles(t, ultimas.current.piezas), ultimas.current.ejeLargo, ultimas.current.milimetrosPorUnidad)
      }
      ultimas.current.alCambiarElEnclavado?.(e ? estadoDelEnclavado(e, medidasDelFocoAhora(), ultimas.current.clavoPrevistoMm ?? null) : null)
      reposarElArco()
    }
    taller.current.avisarElEnclavado = avisarElEnclavado
    let enclavando: { funcion: 'guia' | 'fresa' | 'guiaCefalica'; cabezaMm: number; avanceMm: number; ultimo: number; intervalo: number; avisado: boolean } | null = null
    const cajaDe = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o)
    const marcarLaEntrada = (golpe: THREE.Intersection) => {
      const t = taller.current
      const escena = t.escena
      if (!escena) return
      const mm = ultimas.current.milimetrosPorUnidad
      const eje = ultimas.current.ejeLargo
      const hueso = new THREE.Vector3(...ejesDelPaciente(eje).hueso)
      const pieza = golpe.object as THREE.Mesh
      // En el fémur (P-017 E11), la entrada se mide por el eje de la diáfisis y se juzga en la punta del trocánter mayor. El camino de
      // la tibia la rechazaba si se pinchaba el trozo de la diáfisis, y en una trocantérea la punta del trocánter puede quedar en él.
      if (esFemur(pieza)) {
        const enElFemur = medirLaEntradaEnElFemur({
          punto: golpe.point.clone(),
          pieza,
          huesos: mallasDeHuesoVisibles(t, ultimas.current.piezas),
          eje,
          milimetrosPorUnidad: mm,
          istmoMm: istmoDelHueso(pieza),
        })
        if (enElFemur) {
          if (t.enclavado?.clavo) {
            t.decir?.('Con el clavo puesto no se cambia la entrada: retírelo antes.')
            return
          }
          const e = (t.enclavado ??= crearEnclavado())
          soltarLosBloqueos(t)
          retirarLaGuia(e)
          // Una entrada nueva deja sin valor lo abierto desde la anterior.
          e.apertura?.removeFromParent()
          e.apertura = null
          e.cadera = undefined
          const juicio = ponerLaEntrada(
            escena,
            e,
            golpe.point,
            normalDelGolpe(golpe),
            enElFemur.canal,
            mm,
            { proximal: enElFemur.proximal, distal: enElFemur.distal, ejeDelCanal: enElFemur.ejeDelCanal },
            enElFemur.juicio,
          )
          t.decir?.(
            juicio.buena && !juicio.aviso
              ? 'Entrada en la punta del trocánter mayor y en línea con el canal en la lateral. Ahora se abre el fémur con la broca canulada de 17, por su camisa.'
              : (juicio.aviso ?? ''),
          )
          avisarElEnclavado()
          t.pedirDibujo?.()
          return
        }
      }
      const fragmento = t.fragmento
      const esElFragmento = !!fragmento && (pieza === fragmento || perteneceA(pieza, fragmento))
      let otra: THREE.Object3D | null = null
      if (fragmento && !esElFragmento) otra = fragmento
      else if (esElFragmento) {
        // El punzón cayó en el fragmento del caso: el otro trozo es el hueso fijo más cercano a él.
        const centro = cajaDe(pieza).getCenter(new THREE.Vector3())
        let mejor = Infinity
        for (const h of huesoFijo(t, ultimas.current.piezas)) {
          const d = cajaDe(h).getCenter(new THREE.Vector3()).distanceTo(centro)
          if (d < mejor) {
            mejor = d
            otra = h
          }
        }
      }
      const cajaA = cajaDe(pieza)
      const cajaB = otra ? cajaDe(otra) : null
      if (cajaB && !cajaA.clone().expandByScalar(30 / mm).intersectsBox(cajaB)) {
        t.decir?.('El punzón marca el hueso de la fractura: apunte al fragmento proximal del hueso que se va a enclavar.')
        return
      }
      if (cajaB && cajaB.getCenter(new THREE.Vector3()).dot(hueso) > cajaA.getCenter(new THREE.Vector3()).dot(hueso)) {
        t.decir?.('La entrada va en el fragmento proximal (el de arriba, hacia la cabeza del paciente): el clavo entra por el extremo proximal y baja.')
        return
      }
      const e = (t.enclavado ??= crearEnclavado())
      const canal = medirElCanal({ entrada: golpe.point.clone(), cajaProximal: cajaA, cajaDistal: cajaB, eje, milimetrosPorUnidad: mm, istmoMm: istmoDelHueso(pieza) })
      // Una entrada nueva invalida lo que dependía de la anterior: la guía y el fresado se rehacen.
      soltarLosBloqueos(t)
      retirarLaGuia(e)
      const juicio = ponerLaEntrada(escena, e, golpe.point, normalDelGolpe(golpe), canal, mm, { proximal: pieza, distal: otra })
      t.decir?.(juicio.aviso ?? 'Entrada marcada: en el extremo proximal y en línea con el canal. Ahora se pasa la guía de punta de oliva.')
      avisarElEnclavado()
      t.pedirDibujo?.()
    }
    /**
     * La broca canulada de 17 (P-017 E11, pág. 17): abre el trocánter sobre la aguja de la entrada, por su camisa, hasta el tope. Sin
     * eso el cefalomedular no entra: su extremo proximal es de 16,5 mm.
     */
    const abrirConLaBrocaDe17 = (e: EnclavadoEnLaEscena) => {
      const t = taller.current
      if (!t.escena) return
      if (!e.entrada) t.decir?.('Marque antes la entrada con la aguja guía de 3,2 en la punta del trocánter mayor: la broca corre sobre ella.')
      else if (!e.entrada.juicio.buena) t.decir?.(`La entrada no sirve: ${e.entrada.juicio.aviso ?? ''} Corríjala antes de abrir.`)
      else if (e.clavo) t.decir?.('El fémur ya está abierto y el clavo, puesto.')
      else if (e.apertura) t.decir?.('El fémur ya está abierto: se introduce el clavo.')
      else {
        abrirElFemur(t.escena, e, ultimas.current.milimetrosPorUnidad)
        t.decir?.('Fémur abierto con la broca canulada de 17, por su camisa de 20/17 hasta el tope: 80 mm de la región trocantérea. Se retira la aguja y se introduce el clavo con la mano.')
        avisarElEnclavado()
        t.pedirDibujo?.()
      }
    }
    /**
     * Lo del cuello que se hace de un clic (P-017 E11, págs. 24 a 27): medir la aguja, abrir la cortical con la broca de 11, fresar con
     * la camisa en la medida y meter la hoja, que con otro clic se bloquea. Cada uno pide el anterior, en el orden de la técnica.
     */
    const pasoDelCuello = (e: EnclavadoEnLaEscena, que: 'medidorCefalico' | 'abrirCortical' | 'fresaCefalica' | 'hoja', largoHojaMm: number | undefined) => {
      const t = taller.current
      const c = e.cefalica
      const f = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')
      const decir = (texto: string) => {
        avisarElEnclavado()
        t.decir?.(texto)
        t.pedirDibujo?.()
      }
      if (!e.clavo || !llevaHoja(e.clavo.nombre)) {
        t.decir?.('Esto es del PFNA: falta su clavo en el canal, con el brazo de puntería montado.')
        return
      }
      if (que === 'medidorCefalico') {
        if (!c.guia || c.guia.avanceMm <= 0) t.decir?.('Falta la aguja guía en la cabeza: el medidor se apoya en la camisa, sobre ella.')
        else if (c.hoja) t.decir?.('La hoja ya está puesta: lo que había que medir ya se midió.')
        else {
          c.medida = { lecturaMm: Math.round(c.guia.avanceMm) }
          avisarElEnclavado()
          const m = c.estado?.medida
          const g = c.estado?.guia
          decir(
            [
              `El medidor lee ${f(c.medida.lecturaMm)} mm de aguja en el hueso: es el largo de la hoja con su punta a ras de la de la aguja.`,
              m?.aconsejadoMm ? `Con la punta de la aguja a ${f(g?.aLaArticulacionMm ?? 0)} mm de la articulación, la hoja aconsejada es la de ${m.aconsejadoMm} mm.` : null,
              g?.articulacion.aviso ?? null,
            ]
              .filter(Boolean)
              .join(' '),
          )
        }
        return
      }
      if (que === 'abrirCortical') {
        if (!c.medida) t.decir?.('Antes de abrir la cortical se mide el largo con el medidor sobre la aguja (pág. 24 de la técnica).')
        else if (c.corticalAbierta) t.decir?.('La cortical lateral ya está abierta.')
        else {
          c.corticalAbierta = true
          decir('Cortical lateral abierta con la broca canulada de 11 sobre la aguja, hasta su tope en la camisa. Ahora la fresa, con su camisa en la medida.')
        }
        return
      }
      if (que === 'fresaCefalica') {
        if (!c.corticalAbierta) t.decir?.('Primero la broca de 11: la fresa entra solo después de abrir la cortical lateral (pág. 25).')
        else if (!c.medida) t.decir?.('Falta la medida: la camisa de fijación de la fresa se pone en el largo leído.')
        else if (c.fresadoMm !== null) t.decir?.(`El túnel ya está fresado hasta ${f(c.fresadoMm)} mm.`)
        else {
          c.fresadoMm = c.medida.lecturaMm
          decir(`Túnel fresado sobre la aguja hasta ${f(c.fresadoMm)} mm, con la camisa de fijación en la medida y hasta el tope. Se monta la hoja en el insertador.`)
        }
        return
      }
      // La hoja: el primer clic la mete por la aguja, desbloqueada; el segundo la bloquea girando el insertador en sentido horario.
      if (c.hoja) {
        if (c.hoja.bloqueada) t.decir?.('La hoja ya está bloqueada. Se retira el insertador y, después, la aguja guía.')
        else {
          c.hoja.bloqueada = true
          decir('Hoja bloqueada: el insertador girado en sentido horario hasta el tope (pág. 27). Se retira el insertador y, con la aguja en la mano, la aguja guía.')
        }
        return
      }
      if (!c.guia) t.decir?.('La hoja entra por la aguja guía: póngala antes por el brazo.')
      else if (c.fresadoMm === null) t.decir?.('Falta el túnel de la hoja: la broca de 11 y, después, la fresa con su camisa en la medida.')
      else {
        const largo = largoHojaMm ?? c.estado?.medida?.aconsejadoMm ?? c.medida?.lecturaMm ?? 100
        c.hoja = { largoMm: largo, bloqueada: false, malla: crearLaHoja() }
        avisarElEnclavado()
        const h = c.estado?.hoja
        decir(
          [
            `Hoja de ${largo} mm insertada por la aguja, desbloqueada, con golpes suaves hasta el tope.`,
            h ? `TAD ${f(h.distancia.tadMm)} mm, a ${f(h.aLaArticulacionMm ?? 0)} mm de la articulación.` : null,
            h?.juicio.aviso ?? null,
            h?.largo?.aviso ?? null,
            'Un clic más la bloquea.',
          ]
            .filter(Boolean)
            .join(' '),
        )
      }
    }
    const detenerElEnclavado = (completo: boolean) => {
      const t = taller.current
      const h = enclavando
      if (!h) return
      window.clearInterval(h.intervalo)
      enclavando = null
      controles.enabled = true
      const e = t.enclavado
      if (e && h.funcion === 'fresa' && !completo && t.escena) {
        // La fresa se retiró antes de llegar al fondo: esa pasada no cuenta y el canal vuelve a lo que ya estaba fresado.
        const hecho = Math.max(0, ...e.cabezasMm)
        if (hecho > 0 && e.guia) ponerElCanal(t.escena, e, hecho, e.guia.avanceMm, ultimas.current.milimetrosPorUnidad)
        else if (e.canal) {
          e.canal.removeFromParent()
          e.canal = null
        }
        t.decir?.('La fresa se retiró antes de llegar al extremo de la guía: esa pasada no cuenta.')
      }
      avisarElEnclavado()
      if (e && h.funcion === 'guiaCefalica') {
        const g = e.cefalica.estado?.guia
        const f = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')
        if (g) {
          t.decir?.(
            [
              `Aguja a ${f(g.avanceMm)} mm de la cortical lateral: TAD ${f(g.distancia.tadMm)} mm (AP ${f(g.distancia.apMm)} + axial ${f(g.distancia.axialMm)}), ${g.zonaAp} en la AP y ${g.zonaAxial} en la axial.`,
              g.articulacion.aviso ?? g.juicio.aviso,
            ]
              .filter(Boolean)
              .join(' '),
          )
        }
      }
      t.pedirDibujo?.()
    }
    const empujarEnclavado = () => {
      const t = taller.current
      const h = enclavando
      const e = t.enclavado
      const escena = t.escena
      if (!h || !e?.entrada || !escena) return
      const mm = ultimas.current.milimetrosPorUnidad
      const ahora = performance.now()
      const dt = Math.min(0.1, (ahora - h.ultimo) / 1000)
      h.ultimo = ahora
      if (h.funcion === 'guiaCefalica') {
        // La aguja de 3,2 por la camisa del brazo (P-017 E11): va por la línea de la hoja, desde la cortical lateral, y no se para en la
        // cabeza: se puede pasar a la articulación, que es el error que se enseña.
        const c = e.cefalica
        c.guia ??= { avanceMm: 0, malla: crearLaGuiaCefalica() }
        c.guia.avanceMm = Math.min(GUIA_CEFALICA_MAXIMA_MM, c.guia.avanceMm + AVANCE_DE_LA_GUIA_CEFALICA_MM_POR_SEGUNDO * dt)
        c.medida = null
        avisarElEnclavado()
        t.pedirDibujo?.()
        if (c.guia.avanceMm >= GUIA_CEFALICA_MAXIMA_MM) detenerElEnclavado(true)
        return
      }
      if (h.funcion === 'guia') {
        const antes = e.guia?.avanceMm ?? 0
        const maximo = avanceMaximo(e, medidasDelFocoAhora())
        const nuevo = Math.min(maximo, antes + AVANCE_DE_LA_GUIA_MM_POR_SEGUNDO * dt)
        colocarLaGuia(escena, e, nuevo, mm)
        const paso = juicioDelPasoDeLaGuia(e, medidasDelFocoAhora())
        const atascada = !paso.pasa && e.entrada.canal.distanciaAlFocoMm !== null && nuevo >= maximo - 0.01
        if (e.guia) {
          e.guia.atascada = atascada
          e.guia.aviso = atascada ? paso.aviso : null
        }
        if (atascada && !h.avisado) {
          h.avisado = true
          t.decir?.(paso.aviso ?? 'La guía se atasca en el foco.')
        }
        if (!atascada) h.avisado = false
        if (nuevo >= maximo - 0.01 && !atascada) {
          t.decir?.('La punta de la guía llegó a la epífisis distal, a unos 10 mm de la articulación. Se puede fresar.')
          detenerElEnclavado(true)
          return
        }
      } else if (e.guia) {
        h.avanceMm = Math.min(e.guia.avanceMm, h.avanceMm + AVANCE_DE_LA_FRESA_MM_POR_SEGUNDO * dt)
        ponerElCanal(escena, e, Math.max(h.cabezaMm, ...e.cabezasMm), h.avanceMm, mm)
        if (h.avanceMm >= e.guia.avanceMm - 1) {
          e.cabezasMm.push(h.cabezaMm)
          const f = estadoDelEnclavado(e, medidasDelFocoAhora(), ultimas.current.clavoPrevistoMm ?? null).fresado
          t.decir?.(f.aviso ?? `Fresado con cabeza de ${String(h.cabezaMm).replace('.', ',')} mm.`)
          detenerElEnclavado(true)
          return
        }
      }
      avisarElEnclavado()
      t.pedirDibujo?.()
    }
    const alBajarParaEnclavar = (evento: PointerEvent) => {
      const que = ultimas.current.instrumento?.enclava
      if (ultimas.current.modo !== 'enclavar' || evento.button !== 0 || !que) return
      aCoordenadas(evento)
      const t = taller.current
      // La aguja de 3,2 sin clavo (P-017 E11) es la que marca la entrada del PFNA: hace lo del punzón, en el fémur.
      if (que.funcion === 'entrada' || (que.funcion === 'guiaCefalica' && !t.enclavado?.clavo)) {
        const golpe = huesoBajoElCursor()
        if (!golpe) {
          t.decir?.(
            que.funcion === 'entrada'
              ? 'Apunte al hueso: el punzón marca la entrada sobre el hueso visible, en el extremo proximal.'
              : 'Apunte al hueso: sin clavo, la aguja de 3,2 marca la entrada en la punta del trocánter mayor.',
          )
          return
        }
        marcarLaEntrada(golpe)
        return
      }
      const e = (t.enclavado ??= crearEnclavado())
      if (que.funcion === 'apertura') {
        abrirConLaBrocaDe17(e)
        return
      }
      if (que.funcion === 'medidorCefalico' || que.funcion === 'abrirCortical' || que.funcion === 'fresaCefalica' || que.funcion === 'hoja') {
        pasoDelCuello(e, que.funcion, que.largoHojaMm)
        return
      }
      if (que.funcion === 'dedo') {
        // Entra al canal por la entrada, como la guía (P-017 E13). Antes se ponía sin ella y decía «puesto en el canal» sobre un hueso
        // cerrado: se vio en el navegador, con la entrada marcada en el trozo equivocado y el dedo puesto igual.
        if (!e.dedoPuesto && !e.entrada) {
          t.decir?.('Falta la entrada: el dedo reductor entra al canal por ella. Márquela antes con el punzón en el extremo proximal.')
          return
        }
        e.dedoPuesto = !e.dedoPuesto
        // El dedo se ve en el canal y en la fluoroscopia (P-017 E13): es metal en la escena, como la guía.
        const inst = ultimas.current.instrumento
        if (e.dedoPuesto && inst?.url && t.escena && e.entrada) {
          const mm = ultimas.current.milimetrosPorUnidad || 1000
          const colocado = colocarInstrumento(t.escena, inst.url, inst.ajustes, t.entorno ?? null, 1000 / mm)
          colocarElDedo(e, colocado.grupo, mm)
          e.dedoModelo = { url: inst.url, ajustes: inst.ajustes ?? null }
        } else if (!e.dedoPuesto) quitarElDedo(e)
        t.decir?.(
          e.dedoPuesto
            ? 'Dedo reductor puesto en el canal: empuja el fragmento distal hacia la línea y deja pasar la guía con un poco más de desalineación.'
            : 'Dedo reductor retirado.',
        )
        avisarElEnclavado()
        return
      }
      if (que.funcion === 'tubo') {
        const estado = estadoDelEnclavado(e, medidasDelFocoAhora(), ultimas.current.clavoPrevistoMm ?? null)
        if (!estado.guia?.llegaAlFondo) {
          t.decir?.('Falta la guía de punta de oliva pasada hasta el extremo distal: el tubo de intercambio corre sobre ella.')
        } else if (e.cabezasMm.length === 0) {
          t.decir?.('Falta fresar: la guía se cambia por la lisa después del fresado, para pasar el clavo.')
        } else if (e.guiaCambiada) {
          t.decir?.('La guía ya está cambiada por la lisa.')
        } else {
          cambiarLaGuia(e)
          t.decir?.('Guía cambiada: con el tubo de intercambio se retiró la de punta de oliva y quedó la lisa. El canal está listo para el clavo.')
          avisarElEnclavado()
          t.pedirDibujo?.()
        }
        return
      }
      if (que.funcion === 'arco') {
        e.arcoMontado = !e.arcoMontado
        // El impactador va enroscado en el arco (P-017 E9): sale con él.
        const conImpactador = !e.arcoMontado && e.impactadorMontado
        if (!e.arcoMontado) e.impactadorMontado = false
        // El brazo del PFNA no lleva impactador ni tornillos proximales: guía la hoja y el perno distal, y se golpea en su
        // escudo. Decirle «impactador» a quien lo monta lo manda a buscar una pieza que esta caja no trae.
        const conHoja = !!e.clavo && llevaHoja(e.clavo.nombre)
        if (conHoja) {
          t.decir?.(
            e.arcoMontado
              ? 'Brazo de puntería montado en el clavo: guía la aguja y la hoja hacia el cuello y el perno distal, y su escudo recibe los golpes suaves del martillo.'
              : 'Brazo de puntería retirado del clavo.',
          )
        } else {
          t.decir?.(
            e.arcoMontado
              ? 'Arco de inserción montado en el clavo: guía los tornillos de bloqueo proximales y recibe el impactador.'
              : conImpactador
                ? 'Arco de inserción retirado del clavo, con el impactador enroscado en él.'
                : 'Arco de inserción retirado del clavo.',
          )
        }
        avisarElEnclavado()
        return
      }
      // El impactador (P-017 E9) no golpea: se enrosca en el arco, y lo golpea el martillo.
      if (que.funcion === 'impactador') {
        const puesto = ponerElImpactador({ arcoMontado: e.arcoMontado, impactadorMontado: e.impactadorMontado })
        e.impactadorMontado = puesto.montado
        t.decir?.(puesto.texto)
        if (puesto.aviso) ultimas.current.alGesto?.(puesto.texto, 'atencion')
        avisarElEnclavado()
        return
      }
      if (que.funcion === 'clavo') {
        const escena = t.escena
        if (!escena || !que.diametroMm || !que.largoMm) {
          t.decir?.('No se leen las medidas del clavo en su nombre («Clavo tibial 9 × 330 mm»): no se puede introducir.')
          return
        }
        if (e.clavo) {
          t.decir?.('Ya hay un clavo en el canal: retírelo («Retirar el clavo») para poner otro.')
          return
        }
        const medidas = { diametroMm: que.diametroMm, largoMm: que.largoMm, nombre: ultimas.current.instrumento?.nombre ?? '' }
        // El cefalomedular (P-017 E11) entra por el fémur abierto con la broca de 17, sin guía ni fresado: lo que falta se pide con el
        // que se tiene en la mano, aunque la bandeja diera otro por previsto.
        const cefalo = esClavoCefalomedular(medidas.nombre)
        // El fresado se juzga contra el clavo que se tiene en la mano, no contra el que la bandeja daba por previsto.
        const faltan = loQueFaltaParaElClavo({ ...estadoDelEnclavado(e, medidasDelFocoAhora(), medidas.diametroMm), cefalomedular: cefalo })
        if (faltan.length > 0) {
          t.decir?.(`Antes del clavo falta: ${faltan.join(', ')}.`)
          return
        }
        // El del cefalomedular, contra el istmo del fémur abierto: si no cabe, la técnica pide uno más fino o fresar 1 mm más que él.
        const calibre = juzgarElCalibreDelClavo(medidas.diametroMm, cefalo ? luzDelCanalMm(e, true) : Math.max(0, ...e.cabezasMm))
        if (!calibre.entra) {
          t.decir?.(calibre.aviso ?? 'El clavo no entra en el canal.')
          return
        }
        if (cefalo) {
          colocarElClavo(escena, e, medidas, medidas.largoMm - FALTA_TRAS_LA_MANO_MM, ultimas.current.milimetrosPorUnidad)
          t.decir?.(
            `Clavo ${medidas.diametroMm} × ${medidas.largoMm} mm introducido con la mano hasta que no entra más: le faltan unos ${FALTA_TRAS_LA_MANO_MM} mm. Con el brazo de puntería montado, se asienta con golpes suaves en su escudo hasta que la línea de la hoja quede en la mitad inferior del cuello.${calibre.aviso ? ` ${calibre.aviso}` : ''}`,
          )
          avisarElEnclavado()
          t.pedirDibujo?.()
          return
        }
        colocarElClavo(escena, e, medidas, ENTRADA_A_MANO_MM, ultimas.current.milimetrosPorUnidad)
        const largo = juzgarElLargoDelClavo(medidas.largoMm, e.entrada?.canal.largoDelCanalMm ?? 0)
        t.decir?.(
          `Clavo ${medidas.diametroMm} × ${medidas.largoMm} mm introducido ${ENTRADA_A_MANO_MM} mm con la mano. Se sigue a golpes de martillo sobre el impactador, enroscado en el arco.${calibre.aviso ? ` ${calibre.aviso}` : ''}${largo.aviso ? ` ${largo.aviso}` : ''}`,
        )
        avisarElEnclavado()
        t.pedirDibujo?.()
        return
      }
      if (que.funcion === 'martillo') {
        const escena = t.escena
        if (!escena || !e.clavo || !e.entrada) {
          t.decir?.('Primero se introduce el clavo en el canal: el golpe lo asienta.')
          return
        }
        const cefalo = esClavoCefalomedular(e.clavo.nombre)
        if (cefalo && e.cefalica.guia) {
          t.decir?.('Con la aguja guía en el cuello no se golpea el clavo: se doblaría. Retírela para cambiar la altura.')
          return
        }
        // Solo sobre la cabeza del impactador (P-017 E9): ni el clavo ni el arco se golpean. Se anota, que es un error de quien aprende.
        // El brazo del PFNA (P-017 E11) trae su escudo, y los golpes suaves van ahí.
        const golpe = golpearConElMartillo({ arcoMontado: e.arcoMontado, impactadorMontado: e.impactadorMontado, conEscudo: cefalo })
        if (!golpe.golpea) {
          e.clavo.avisoDelGolpe = golpe.aviso
          t.decir?.(golpe.aviso ?? 'No se puede golpear así.')
          if (golpe.aviso) ultimas.current.alGesto?.(golpe.aviso, 'atencion')
          avisarElEnclavado()
          return
        }
        const holgura = luzDelCanalMm(e, cefalo) - e.clavo.diametroMm
        const paso = cefalo ? Math.min(GOLPE_SUAVE_MM, avancePorGolpeMm(holgura)) : avancePorGolpeMm(holgura)
        if (paso === 0) {
          t.decir?.('El clavo no avanza: el canal quedó justo del calibre del clavo. Retírelo y fresar más.')
          return
        }
        const canal = e.entrada.canal.largoDelCanalMm
        const nuevo = Math.min(canal, e.clavo.avanceMm + paso)
        // El clavo que avanza deja atrás lo brocado en sus orificios (P-017 E10): el túnel queda en el hueso, y el orificio ya no detrás.
        const sinTunel = nuevo !== e.clavo.avanceMm && e.orificios.size > 0
        if (sinTunel) e.orificios.clear()
        e.clavo.golpes += 1
        e.clavo.avisoDelGolpe = golpe.aviso
        t.golpeDelMartillo = performance.now()
        colocarElClavo(escena, e, e.clavo, nuevo, ultimas.current.milimetrosPorUnidad)
        const asiento = juzgarElAsiento({ avanceMm: nuevo, largoMm: e.clavo.largoMm, largoDelCanalMm: canal })
        if (cefalo) {
          // En el PFNA la altura la manda la hoja (pág. 18): el clavo se hunde hasta que su línea cruce la mitad inferior del cuello.
          avisarElEnclavado()
          const altura = e.cefalica.estado?.linea?.altura
          t.decir?.(
            [
              altura ? (altura.aviso ?? 'Altura correcta: la línea de la hoja cruza la mitad inferior del cuello. Se pasa a la aguja guía por el brazo.') : asiento.aviso,
              asiento.asiento === 'pasado' ? asiento.aviso : null,
              golpe.aviso,
              sinTunel ? 'El clavo se movió: los orificios ya brocados no quedan detrás de su túnel, y hay que volver a brocarlos.' : null,
            ]
              .filter(Boolean)
              .join(' '),
          )
          window.setTimeout(() => reposarElMartillo(), MARTILLO_EN_LA_CABEZA_MS + 20)
          t.pedirDibujo?.()
          return
        }
        t.decir?.(
          [
            asiento.aviso ?? 'Clavo bien asentado: a ras de la entrada, con la punta en la metáfisis.',
            golpe.aviso,
            sinTunel ? 'El clavo se movió: los orificios ya brocados no quedan detrás de su túnel, y hay que volver a brocarlos.' : null,
          ]
            .filter(Boolean)
            .join(' '),
        )
        // El arco y el impactador bajan con el clavo, y el martillo queda un instante en la cabeza.
        avisarElEnclavado()
        window.setTimeout(() => reposarElMartillo(), MARTILLO_EN_LA_CABEZA_MS + 20)
        t.pedirDibujo?.()
        return
      }
      if (que.funcion === 'guiaCefalica') {
        const c = e.cefalica
        const falta = !e.clavo
          ? null
          : !llevaHoja(e.clavo.nombre)
            ? 'Este clavo no lleva hoja: la aguja de 3,2 al cuello es del PFNA.'
            : !e.arcoMontado
              ? 'La aguja va al cuello por la camisa del brazo de puntería: móntelo antes en el clavo.'
              : c.hoja
                ? c.hoja.bloqueada
                  ? null
                  : 'La hoja está puesta sin bloquear: bloquéela con el insertador antes de tocar la aguja.'
                : c.corticalAbierta
                  ? 'Con la cortical abierta la aguja ya no se mueve: es la guía de la broca, de la fresa y de la hoja.'
                  : null
        if (falta) {
          t.decir?.(falta)
          return
        }
        if (c.hoja?.bloqueada) {
          // Con la hoja bloqueada, el clic con la aguja en la mano la retira (pág. 27).
          if (c.guia) {
            c.guia.malla.removeFromParent()
            c.guia = null
            c.guiaRetirada = true
            t.decir?.('Aguja guía retirada: la hoja queda bloqueada en la cabeza. Falta el bloqueo distal.')
            avisarElEnclavado()
            t.pedirDibujo?.()
          } else t.decir?.('La aguja ya está retirada.')
          return
        }
        controles.enabled = false
        try {
          render.domElement.setPointerCapture(evento.pointerId)
        } catch {
          // sin captura
        }
        enclavando = { funcion: 'guiaCefalica', cabezaMm: 0, avanceMm: 0, ultimo: performance.now(), intervalo: window.setInterval(empujarEnclavado, 16), avisado: false }
        return
      }
      // La guía y la fresa se empujan manteniendo pulsado.
      if (!e.entrada) {
        t.decir?.('Marque antes el punto de entrada con el punzón iniciador.')
        return
      }
      if (!e.entrada.juicio.buena) {
        t.decir?.(`La entrada no sirve: ${e.entrada.juicio.aviso ?? ''} Corríjala con el punzón (un clic en otro punto).`)
        return
      }
      let cabezaMm = 0
      if (que.funcion === 'guia') {
        if (e.guiaCambiada) {
          t.decir?.('La guía ya se cambió por la lisa: para pasar otra de punta de oliva hay que retirar la guía («Retirar la guía») y empezar de nuevo.')
          return
        }
      } else {
        const estado = estadoDelEnclavado(e, medidasDelFocoAhora(), ultimas.current.clavoPrevistoMm ?? null)
        if (!estado.guia?.llegaAlFondo) {
          t.decir?.('Pase antes la guía hasta el extremo distal: la fresa canulada corre sobre ella.')
          return
        }
        const elegida = que.cabezaMm ?? siguienteCabeza(e.cabezasMm)
        if (elegida === null || elegida === undefined) {
          t.decir?.('No quedan cabezas más grandes en el juego.')
          return
        }
        if (e.cabezasMm.some((c) => c >= elegida)) {
          t.decir?.(`La cabeza de ${String(elegida).replace('.', ',')} mm ya pasó: elija una mayor.`)
          return
        }
        cabezaMm = elegida
      }
      controles.enabled = false
      try {
        render.domElement.setPointerCapture(evento.pointerId)
      } catch {
        // sin captura
      }
      enclavando = { funcion: que.funcion, cabezaMm, avanceMm: 0, ultimo: performance.now(), intervalo: window.setInterval(empujarEnclavado, 16), avisado: false }
    }
    const alSoltarParaEnclavar = (evento: PointerEvent) => {
      if (!enclavando) return
      try {
        render.domElement.releasePointerCapture(evento.pointerId)
      } catch {
        // ya estaba suelto
      }
      detenerElEnclavado(false)
    }
    superficie.addEventListener('pointerdown', alBajarParaEnclavar)
    superficie.addEventListener('pointerup', alSoltarParaEnclavar)
    superficie.addEventListener('pointercancel', alSoltarParaEnclavar)

    /**
     * El nudo bajo el cursor, por su sitio en la pantalla (P-017 E15): el nudo mismo, el medio del cabo o su punta, a menos de 16
     * px. Devuelve la clave del nudo, que es la de su puntada en la sutura.
     */
    const nudoBajoElCursor = (x: number, y: number, ancho: number, alto: number): number | null => {
      const nudos = taller.current.sutura?.nudos
      if (!nudos) return null
      let mejor: { clave: number; d: number } | null = null
      for (const [clave, n] of nudos) {
        for (const q of [n.donde, n.donde.clone().lerp(n.fin, 0.5), n.fin]) {
          const v = q.clone().project(camara)
          if (v.z > 1) continue
          const d = Math.hypot(((v.x + 1) / 2) * ancho - x, ((1 - v.y) / 2) * alto - y)
          if (d <= 16 && (!mejor || d < mejor.d)) mejor = { clave, d }
        }
      }
      return mejor?.clave ?? null
    }

    /** Pone la pinza del reparo en los cabos de ese nudo: la posa `posarLosReparos`, que la sigue cuando el hilo se rehace. */
    const ponerElReparo = (clave: number, url: string) => {
      const t = taller.current
      if (!t.escena) return
      t.reparos ??= new Map()
      const antes = t.reparos.get(clave)
      if (antes) soltarInstrumento(antes)
      const puesta = colocarInstrumento(t.escena, url, null, t.entorno ?? null, 1000 / (ultimas.current.milimetrosPorUnidad || 1000), () => {
        sinRayoNiRadiografia(puesta.grupo)
        t.pedirDibujo?.()
      })
      sinRayoNiRadiografia(puesta.grupo)
      t.reparos.set(clave, puesta)
    }

    /**
     * Lo que se hace con un clic sobre las partes blandas (P-017 E15), antes que lo demás del modo:
     * - el electrobisturí, una pinza de disección o una hemostática sobre un punto que sangra;
     * - una tijera sobre un nudo, que corta sus cabos, o la hemostática, que los toma de reparo.
     *
     * Devuelve si el clic fue para eso. Los puntos y los nudos se eligen por su sitio en la pantalla y no por el rayo: una gota de
     * milímetro y medio no se acierta, y el rayo se iría a la piel de detrás. La pinza de disección mira más cerca (12 px), porque
     * junto a la herida también se pone la pareja que sostiene la piel.
     */
    const clicEnLasPartesBlandas = (evento: PointerEvent): boolean => {
      const t = taller.current
      const u = ultimas.current
      const v = u.instrumento
      if (!v || !t.escena) return false
      const caja = render.domElement.getBoundingClientRect()
      const x = evento.clientX - caja.left
      const y = evento.clientY - caja.top
      const mm = u.milimetrosPorUnidad || 1000
      const decir = (texto: string, juicio: 'bien' | 'atencion' | 'info') => {
        t.decir?.(texto)
        u.alGesto?.(texto, juicio === 'atencion' ? 'atencion' : 'bien')
      }
      const accion: AccionSobreElPunto | null = v.electro
        ? { tipo: 'electrobisturi', modo: v.electro.modo === 'coagulacion' ? 'coag' : 'corte' }
        : v.hemostatica
          ? { tipo: 'hemostatica', pinza: v.hemostatica }
          : v.pellizca
            ? { tipo: 'pinza-de-diseccion', conDientes: v.pellizca.conDientes }
            : null
      const s = t.sangrado
      if (accion && s && s.puntos.length > 0) {
        const punto = puntoQueSangraEn(s, camara, caja.width, caja.height, x, y, v.pellizca ? 12 : 18)
        if (punto) {
          // Lo que queda puesto es el mismo instrumento de la mano: la pinza que tomó el punto, el mosquito o el Kelly que lo pinzó.
          const pinza = v.url && !v.electro ? { url: v.url, escena: t.escena, entorno: t.entorno ?? null, escala: 1000 / mm, alCargar: () => t.pedirDibujo?.() } : null
          const r = actuarEnElPunto(s, punto.id, accion, pinza, 1 / mm)
          if (r) {
            decir(r.texto, r.juicio)
            t.pedirDibujo?.()
            return true
          }
        }
      }
      if ((v.tijeraDelHilo || v.hemostatica) && t.sutura) {
        const clave = nudoBajoElCursor(x, y, caja.width, caja.height)
        const p = clave === null ? undefined : t.sutura.puntos[clave]
        if (clave !== null && p) {
          const hilo = p.hilo ?? t.sutura.hilo
          const estado: EstadoDelCabo = p.cabos ?? 'cortado'
          const r = v.tijeraDelHilo ? cortarLosCabos(estado, hilo, v.tijeraDelHilo) : alternarElReparo(estado, v.hemostatica ?? 'kelly')
          p.cabos = r.estado
          if (r.estado === 'reparo' && estado !== 'reparo' && v.url) ponerElReparo(clave, v.url)
          // Primero el hilo, que se rehace con los cabos nuevos y dice la puntada; después lo que pasó con los cabos, que es lo que vale.
          refrescarSutura(t, u.milimetrosPorUnidad, u.alCoser, null, u.alHerir)
          decir(r.texto, r.juicio)
          return true
        }
      }
      return false
    }

    /** Coser sobre puntos que sangran deja un hematoma debajo (P-017 E15): se dice una vez por incisión, al dar la primera puntada. */
    const avisarDelSangradoAlCerrar = () => {
      const t = taller.current
      if (t.avisoDelSangradoAlCerrar || !t.sangrado) return
      const texto = avisoAlCerrarSobreElSangrado(t.sangrado.puntos)
      if (!texto) return
      t.avisoDelSangradoAlCerrar = true
      ultimas.current.alGesto?.(texto, 'atencion')
    }

    const alBajar = (evento: PointerEvent) => {
      // Solo el botón principal corta, coloca o pincha. Aquí entraba cualquier botón, y el derecho maneja ahora el
      // instrumento o abre el menú (P-009): un arrastre para abrir el separador no puede ponerlo también.
      if (evento.button !== 0) return
      const { modo: modoActual } = ultimas.current
      if (modoActual === 'orbitar' || modoActual === 'modelar' || modoActual === 'elevar' || modoActual === 'enclavar') return

      aCoordenadas(evento)
      clicEnElVacio = null

      if (modoActual === 'info') {
        // Como señalar, no modifica nada: dice qué hay bajo el clic y la consola abre su ficha. El primer golpe visible
        // es lo que el residente ve; una pieza apagada no se pincha.
        const golpe = superficieBajoElCursor()
        const objeto = golpe?.object
        const datos = objeto?.userData ?? {}
        ultimas.current.alInformar?.(
          objeto?.name
            ? {
                nodo: objeto.name,
                atlasId: typeof datos.atlasId === 'string' ? datos.atlasId : null,
                etiqueta: typeof datos.etiqueta === 'string' ? datos.etiqueta : null,
              }
            : null,
        )
        return
      }

      if (modoActual === 'senalar') {
        // Señalar no arrastra ni modifica nada: solo dice qué hay debajo. Se
        // deja la órbita encendida para poder girar el modelo y seguir
        // pinchando sin cambiar de modo.
        const golpe = superficieBajoElCursor()
        if (golpe?.object.name) ultimas.current.alSenalar?.(golpe.object.name)
        return
      }

      // Con el electrobisturí sobre un punto que sangra, o con una tijera sobre un nudo, el clic es para eso y no empieza un trazo
      // (P-017 E15).
      if (modoActual === 'trazar' && clicEnLasPartesBlandas(evento)) return

      if (modoActual === 'trazar') {
        const golpe = superficieBajoElCursor()
        if (!golpe) return
        if (ultimas.current.tipoDeTrazo === 'recto') {
          // Línea recta: se decide al soltar si fue un clic (marca el inicio o el final) o un arrastre de
          // inicio a fin. Mientras tanto se bloquea la órbita, como al dibujar a mano.
          const n = normalDelGolpe(golpe)
          clicDeRecta = {
            x: evento.clientX,
            y: evento.clientY,
            punto: { x: golpe.point.x, y: golpe.point.y, z: golpe.point.z },
            normal: { x: n.x, y: n.y, z: n.z },
          }
          controles.enabled = false
          arrastrando = true
          return
        }
        controles.enabled = false
        arrastrando = true
        taller.current.puntosDelTrazo = [
          { x: golpe.point.x, y: golpe.point.y, z: golpe.point.z },
        ]
        const n0 = normalDelGolpe(golpe)
        taller.current.normalesDelTrazo = [{ x: n0.x, y: n0.y, z: n0.z }]
        dibujarTrazo(taller.current)
        // Empezar un trazo borra el anterior del modelo, así que hay que
        // decirlo aquí mismo, igual que hace `borrarTrazo`. Si no, un clic
        // suelto en modo Trazar quita la línea roja y deja al panel midiendo
        // una incisión que ya no está dibujada: «Aplicar paso» la juzga y el
        // residente no tiene manera de ver contra qué.
        ultimas.current.alTrazar?.([], ultimas.current.instrumento?.planoDeCorte ?? null)
        pedirDibujo()
        return
      }

      if (modoActual === 'separar') {
        const t = taller.current
        const enLaMano = t.separadorEnLaMano
        const separa = ultimas.current.instrumento?.separa
        // Con un separador en la mano se puede dejar aunque se haya cambiado de instrumento: lo que se deja es el suyo.
        if (!separa && !enLaMano) return
        // Pinchar un separador ya puesto lo levanta (P-003 E3, respuesta 3 del dueño): sigue al cursor y el clic
        // siguiente lo deja donde se apunte. La rueda no necesita elegirlo: actúa sobre el que está bajo el cursor.
        // Desde P-013 (pedido 14) abre su menú, donde «Mover en este mismo plano» lo levanta: el clic directo lo intercepta
        // `alBajarSobreUnObjeto`, y esto atiende al que cae junto a la hoja, que de canto el rayo no toca.
        if (!enLaMano) {
          const puesto = separadorBajoElCursor(!separa?.apoyoEnHueso)
          if (puesto && ultimas.current.alPincharUnObjeto) {
            ultimas.current.alPincharUnObjeto(objetoDelSeparador(puesto), evento.clientX, evento.clientY)
            clicDeSeparador = null
            return
          }
          if (puesto) {
            levantarSeparador(t, ultimas.current, puesto)
            esconderHerramienta()
            clicDeSeparador = null
            return
          }
        }
        // El plano en que se apoya (petición de Cristóbal): el que se eligió en el panel; el Hohmann, el hueso. El
        // separador que se lleva en la mano conserva el suyo.
        let plano: PlanoDelSeparador = enLaMano
          ? enLaMano.objeto.datos.plano
          : separa!.apoyoEnHueso
            ? 'hueso'
            : ultimas.current.planoDelSeparador === 'musculo'
              ? 'musculo'
              : 'piel'
        // El plano sale de lo que se pincha (P-004 E5, pedidos 8 y 10): lo que se ve bajo el cursor y la herida más
        // cercana de cada plano. Un clic sobre un músculo lejos de todo labio lo retrae de una vez —sin abrir la ficha ni
        // elegir objetivo—, y el siguiente clic en otro músculo deja el anterior retraído. El selector del panel, con
        // «Piel» o «Músculo», sigue forzando el plano. Un separador que ya se lleva en la mano conserva el suyo.
        if (!enLaMano && !separa!.apoyoEnHueso) {
          const unidadesPorMmDelClic = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
          const primero = superficieBajoElCursor()
          const rolDelGolpe = primero ? (ultimas.current.piezas.find((p) => p.nodo === primero.object.name)?.rol ?? null) : null
          const candidatos: CandidatoDeHerida[] = (['musculo', 'fascia', 'piel'] as const).map((p) => {
            const lasHeridas = t.heridas.get(p) ?? []
            const sobreLaCapa = lasHeridas.length > 0 ? golpeEnLaCapa([p]) : null
            if (!sobreLaCapa) return { plano: p, cercaMm: null }
            let mejor: number | null = null
            for (const h of lasHeridas) {
              const info = ladoDeLaHerida(h, sobreLaCapa.point)
              if (info && (mejor === null || info.cerca < mejor)) mejor = info.cerca
            }
            return { plano: p, cercaMm: mejor === null ? null : mejor / unidadesPorMmDelClic }
          })
          // Un píxel, en milímetros, a la distancia del golpe: con la pierna entera a la vista el labio es una raya fina.
          const milimetrosPorPixel = primero
            ? (camara.position.distanceTo(primero.point) * 2 * Math.tan(THREE.MathUtils.degToRad(camara.fov / 2))) /
              Math.max(1, render.domElement.clientHeight) /
              unidadesPorMmDelClic
            : 0
          const decision = decidirElClicDelSeparador({
            rolDelGolpe,
            candidatos,
            planoForzado: ultimas.current.planoDelSeparador,
            puedeSepararMusculos: true,
            limiteDelLabioMm: PIXELES_DEL_LABIO * milimetrosPorPixel,
          })
          if (decision.accion === 'separar-musculo' && primero) {
            retraerElMusculo(
              t,
              ultimas.current,
              { malla: primero.object as THREE.Mesh, punto: primero.point.clone(), normal: normalDelGolpe(primero) },
              { nombre: ultimas.current.instrumento?.nombre ?? 'Separador', maximoMm: separa!.maximoMm },
            )
            return
          }
          if (decision.accion === 'nada') {
            t.decir?.(avisoDelClicSinEfecto(decision.motivo, todasLasHeridas(t).length > 0, true))
            return
          }
          if (decision.accion === 'colocar') plano = decision.plano
        }
        const capas: CapaDeLaHerida[] = plano === 'hueso' ? [...PLANOS_BLANDOS] : [plano]
        const heridas = capas.flatMap((c) => t.heridas.get(c) ?? [])
        if (heridas.length === 0) {
          t.decir?.(
            todasLasHeridas(t).length === 0
              ? 'No hay herida que separar: corte primero con un bisturí, en modo Trazar.'
              : plano === 'musculo'
                ? 'Todavía no hay herida en el músculo: ábrala con el bisturí profundo o con la disección roma.'
                : 'No hay herida en la piel: elija «Músculo» para separar el plano de abajo.',
          )
          return
        }
        // El Hohmann se apoya en el borde del hueso: se pincha el hueso. Los demás, la superficie de su plano.
        const golpe = plano === 'hueso' ? huesoBajoElCursor() : golpeEnLaCapa([plano])
        if (!golpe) {
          t.decir?.(
            plano === 'hueso'
              ? 'Apunte al borde del hueso: el Hohmann se apoya en el hueso.'
              : plano === 'musculo'
                ? 'Apunte al músculo, por donde se abrió: con la piel abierta se ve debajo.'
                : 'Acerque el separador a la piel, junto a la herida.',
          )
          return
        }
        const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
        // El borde más cercano de las heridas de ese plano es el que se agarra.
        let elegido: NonNullable<ReturnType<typeof ladoDeLaHerida>> | null = null
        let heridaElegida: HeridaEnCapa | null = null
        for (const h of heridas) {
          const info = ladoDeLaHerida(h, golpe.point)
          if (info && (!elegido || info.cerca < elegido.cerca)) {
            elegido = info
            heridaElegida = h
          }
        }
        if (!elegido || !heridaElegida || (plano !== 'hueso' && elegido.cerca > 30 * unidadesPorMm)) {
          t.decir?.(enLaMano ? 'Acerque el separador al borde de la herida y haga clic para dejarlo (Esc lo devuelve).' : 'Acerque el separador al borde de la herida y haga clic para colocarlo.')
          return
        }
        if (plano === 'hueso') {
          // El Hohmann va en el hueso que asoma por el abordaje (D-432). Se aceptaba cualquier punto de cualquier hueso —el
          // peroné del otro lado, la tibia a diez centímetros— y se colgaba de la herida más cercana, abriéndola desde lejos.
          let deLado = Infinity
          for (const h of heridas) deLado = Math.min(deLado, deLadoDeLaHerida(h, golpe.point, unidadesPorMm)?.deLadoMm ?? Infinity)
          if (deLado > LIMITE_PARA_COLOCAR_MM) {
            t.decir?.(
              Number.isFinite(deLado)
                ? `Ese punto del hueso queda a ${Math.round(deLado)} mm del abordaje: el Hohmann se apoya en el hueso que se ve por la herida, junto al labio que quiere apartar.`
                : 'El Hohmann se apoya en el hueso que se ve por la herida, junto al labio que quiere apartar.',
            )
            return
          }
          // El labio que aparta es el del lado del trazo en que cae el hueso pinchado. `ladoDeLaHerida` lo mide contra el
          // vértice de labio más cercano, y con la herida abierta los labios ya se han ido hacia fuera: el hueso del fondo
          // queda **dentro** de los dos, del lado de dentro del más cercano, y el Hohmann abría el labio de enfrente.
          const linea = sitioEnLaHerida(heridaElegida, elegido.t, 1)
          if (linea) elegido = { ...elegido, lado: golpe.point.clone().sub(linea.punto).dot(linea.direccion) >= 0 ? 1 : -1, direccion: linea.direccion.clone() }
        }
        // Un clic coloca (o deja); el gesto se resuelve al soltar (`alSubirParaSeparar`).
        clicDeSeparador = {
          x: evento.clientX,
          y: evento.clientY,
          punto: golpe.point.clone(),
          normal: normalDelGolpe(golpe),
          info: elegido,
          plano,
          herida: heridaElegida,
        }
        return
      }

      if (modoActual === 'disecar') {
        if (!ultimas.current.instrumento?.roma) return
        const golpe = superficieBajoElCursor()
        if (!golpe) {
          taller.current.decir?.('Apunte al tejido: la punta se apoya en la piel o en el músculo.')
          return
        }
        // Un clic apoya la punta; se resuelve al soltar (`alSubirParaDisecar`).
        clicDeDiseccion = { x: evento.clientX, y: evento.clientY, golpe, normal: normalDelGolpe(golpe) }
        return
      }

      if (modoActual === 'pinzar') {
        // La hemostática no pellizca la piel: pinza un punto que sangra o toma de reparo los cabos de un nudo (P-017 E15).
        if (ultimas.current.instrumento?.hemostatica) {
          if (!clicEnLasPartesBlandas(evento)) {
            taller.current.decir?.('Apunte a un punto que sangra, para pinzarlo, o al nudo de un hilo con los cabos largos, para tomarlo de reparo.')
          }
          return
        }
        if (!ultimas.current.instrumento?.pellizca) return
        const t = taller.current
        const u = ultimas.current
        // Con una pinza en la mano, el clic la deja en el borde que se apunta (P-003 E3).
        if (t.pinzaEnLaMano) {
          const destino = golpeEnLaCapa(['piel'])
          if (!destino) {
            t.decir?.('Apunte a la piel junto a la herida para dejar la pinza (Esc la devuelve).')
            return
          }
          dejarLaPinza(destino)
          return
        }
        // Pinchar una pinza que ya sostiene la piel la elige, y arrastrar arriba o abajo cambia cuánto levanta; un
        // clic sin arrastre la levanta para reubicarla (P-003 E3, se resuelve al soltar).
        const puesta = pellizcoBajoElCursor()
        if (puesta) {
          t.pellizcoActivo = puesta.datos.id
          levantando = { id: puesta.datos.id, y0: evento.clientY, altura0: puesta.datos.alturaMm, movido: false }
          controles.enabled = false
          arrastrando = true
          avisarPellizcos(t, u)
          return
        }
        // Sobre un punto que sangra, la pinza de disección lo toma para coagularlo por ella (P-017 E15), y no pone la pareja.
        if (clicEnLasPartesBlandas(evento)) return
        // Las pinzas toman la piel: el rayo pasa de largo por lo demás.
        const golpe = golpeEnLaCapa(['piel'])
        if (!golpe) {
          t.decir?.('Apunte a la piel junto a la herida, o donde irá la incisión: las pinzas toman la piel.')
          return
        }
        const lista = t.pellizcos ?? []
        if (lista.length >= MAXIMO_DE_PELLIZCOS) {
          t.decir?.('Ya está la pareja de pinzas: una la sostiene quien opera y la otra el ayudante. Suéltelas para volver a ponerlas.')
          return
        }
        // Un clic pone la pareja; con una sola puesta (la otra se soltó), el clic completa la del lado contrario.
        crearParDePinzas(golpe, lista.length === 1 ? (lista[0].datos.lado >= 0 ? -1 : 1) : null)
        return
      }

      if (modoActual === 'perforar') {
        // Con «Marcar la trayectoria» encendido el clic es la entrada o la salida, no empezar a perforar (P-004 E9).
        if (ultimas.current.marcandoLaTrayectoria) {
          marcarPuntoDeLaTrayectoria()
          return
        }
        // La camisa (P-017 E8) se pone en el hueso con un clic, antes que la broca.
        if (ultimas.current.instrumento?.camisa) {
          ponerLaCamisa()
          return
        }
        // Sin exigir el modelo de la broca (D-176): perforar es de la broca, no de su dibujo.
        if (!ultimas.current.instrumento?.perfora) return
        const golpe = huesoBajoElCursor()
        if (!golpe) {
          taller.current.decir?.('Apunte al hueso: la broca solo perfora el hueso visible.')
          return
        }
        controles.enabled = false
        arrastrando = true
        empezarPerforacion(golpe)
        return
      }

      // Un asa del trozo elegido gana a todo lo demás: está dibujada encima de la escena, y si el hueso de debajo
      // se agarrara en su lugar, tocar una flecha arrastraría el trozo sobre la pantalla.
      if (muevePorTrozo(modoActual, ultimas.current.moverTodo) && elegida) {
        const asa = asaBajoElRayo()
        if (asa) {
          // Lo que sostiene la Weber cerrada o una aguja que cruza el foco no se mueve (P-017 E13): se dice por qué, y el clic se queda aquí.
          const motivo = porQueNoSeMueveLaPieza(taller.current, ultimas.current, elegida)
          if (motivo) {
            taller.current.decir?.(motivo)
            return
          }
          elegida.updateMatrixWorld(true)
          const t = taller.current
          const origenes = (t.origenesDePiezas ??= new Map())
          if (!origenes.has(elegida)) origenes.set(elegida, { posicion: elegida.position.clone(), rotacion: elegida.rotation.clone() })
          asaAgarrada = {
            asa,
            x: evento.clientX,
            y: evento.clientY,
            pivote: elegida.localToWorld(centroLocalDe(elegida)),
            inicial: elegida.matrixWorld.clone(),
            inversaDelPadre: elegida.parent ? elegida.parent.matrixWorld.clone().invert() : new THREE.Matrix4(),
          }
          controles.enabled = false
          arrastrando = true
          // El arrastre sigue aunque el cursor se pase sobre otra cosa; sin captura, `pointerleave` lo soltaba.
          try {
            render.domElement.setPointerCapture(evento.pointerId)
          } catch {
            // Un puntero que ya no existe (eventos sintéticos) no impide mover.
          }
          return
        }
      }

      if (modoActual === 'mover' && ultimas.current.moverTodo) {
        // «Todo junto»: piel, músculo y hueso se mueven a la vez, como un solo bloque. Se hace llevando la vista
        // con el arrastre (la cámara y su punto de mira se desplazan lo que se arrastra), y no tocando cada
        // pieza: el modelo, los separadores, las pinzas, el hilo y la placa —que no son del modelo— se quedan
        // todos juntos en su sitio, que es lo que se perdía al mover los sistemas por separado.
        const golpe = superficieBajoElCursor()
        if (!golpe) {
          taller.current.decir?.('Apunte al modelo para moverlo.')
          return
        }
        moviendoTodo = true
        controles.enabled = false
        arrastrando = true
        const normal = camara.getWorldDirection(new THREE.Vector3()).negate()
        planoDeArrastre = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, golpe.point)
        rayo.ray.intersectPlane(planoDeArrastre, inicioDeArrastre)
        return
      }

      if (modoActual === 'reducir') {
        // Un clic en una pinza de reducción puesta abre su menú, con «Soltar la pinza» (P-013, pedido 7); hasta entonces la
        // soltaba directamente (P-003 E5), y sin la consola delante lo sigue haciendo. El trozo queda donde está.
        let puesta = pinzaDeReduccionBajoElCursor()
        // Con la Weber en la mano y una punta ya clavada (P-017 E13), el clic en el otro trozo es para clavar la segunda y cerrarla. La
        // pinza abierta está junto al foco, justo donde se apunta, y si su menú ganara al hueso no habría cómo cerrarla: se vio así en
        // el navegador, con el segundo clic abriendo «Retirar». Sobre su propio trozo, o fuera del hueso, el clic sigue abriendo su menú.
        if (puesta && ultimas.current.instrumento?.reduce?.tipo === 'puntas' && puesta.tipo === 'puntas' && !puesta.cerrada) {
          const hueso = trozoBajoElCursor()
          resaltarLoQueSeAgarra(null)
          if (hueso && hueso.object !== puesta.pieza) puesta = null
        }
        if (puesta && ultimas.current.alPincharUnObjeto) {
          ultimas.current.alPincharUnObjeto(objetoDeLaPinzaDeReduccion(puesta), evento.clientX, evento.clientY)
          clicParaLaPinza = null
          return
        }
        if (puesta) {
          soltarPinzasDeReduccion(taller.current, ultimas.current, puesta.id)
          clicParaLaPinza = null
          return
        }
      }

      if (modoActual === 'mover' || modoActual === 'reducir') {
        // Se agarra **cualquier trozo de hueso** que el rayo toque, no solo el fragmento que el caso mide
        // (D-171). Con la tibia partida en cuatro trozos, el residente quiere poder empujar el que sea; y
        // agarrar solo uno hacía que los demás «no se pudieran mover» sin decir por qué. Se busca entre los
        // huesos y no entre todas las superficies: con la piel o el músculo delante, el rayo antes agarraba
        // la piel y no pasaba nada.
        // Desde P-013 (pedido 6) prefiere el trozo del foco y el que se estaba moviendo: ver `agarrarElTrozo.ts`.
        // Con la Verbrugge en la mano, un clic en la placa la sujeta contra el hueso (P-017 E13), en vez de agarrar el trozo de debajo.
        if (modoActual === 'reducir' && sujetarLaPlacaBajoElCursor()) {
          clicParaLaPinza = null
          return
        }
        const golpe = trozoBajoElCursor()
        resaltarLoQueSeAgarra(null)
        if (!golpe) {
          // Un clic sin arrastre en el vacío suelta el trozo elegido (`alSubirParaSoltarElTrozo`); arrastrando es la
          // órbita de siempre, y el trozo sigue con sus asas para verlo desde otro lado.
          clicEnElVacio = { x: evento.clientX, y: evento.clientY }
          if (!elegida) taller.current.decir?.('Apunte a un trozo de hueso para moverlo: Mover solo agarra el hueso visible.')
          return
        }
        const pieza = golpe.object
        // Cambiar de trozo mueve las asas sin cambiar si se ven: el lienzo solo dibuja cuando se le pide.
        if (elegida !== pieza) pedirDibujo()
        elegirLaPieza(pieza)
        const t = taller.current
        const origenes = (t.origenesDePiezas ??= new Map())
        if (!origenes.has(pieza)) origenes.set(pieza, { posicion: pieza.position.clone(), rotacion: pieza.rotation.clone() })
        piezaAgarrada = pieza
        margenDelAgarre = { x: evento.clientX, y: evento.clientY, superado: false }
        // Con la pinza de reducción, un clic sin arrastre deja la pinza agarrando este trozo (se resuelve al soltar).
        clicParaLaPinza = modoActual === 'reducir' ? { x: evento.clientX, y: evento.clientY, golpe, pieza } : null
        controles.enabled = false
        arrastrando = true
        // Se arrastra sobre el plano perpendicular a la cámara que pasa por el
        // punto agarrado: es lo que hace que el hueso siga al cursor sin
        // hundirse ni salir disparado hacia el fondo.
        const normal = camara.getWorldDirection(new THREE.Vector3()).negate()
        planoDeArrastre = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, golpe.point)
        rayo.ray.intersectPlane(planoDeArrastre, inicioDeArrastre)
        posicionAlEmpezar.copy(pieza.position)
        // Con un eje elegido en el menú de movimiento el arrastre va por ese eje y no por el plano de la pantalla (P-004 E7).
        if (ultimas.current.movimientoPorEje) {
          pieza.updateMatrixWorld(true)
          arrastreEnEje = {
            x: evento.clientX,
            y: evento.clientY,
            pivote: pieza.localToWorld(centroLocalDe(pieza)),
            inicial: pieza.matrixWorld.clone(),
            inversaDelPadre: pieza.parent ? pieza.parent.matrixWorld.clone().invert() : new THREE.Matrix4(),
          }
        } else {
          arrastreEnEje = null
        }
      }
    }

    /**
     * Dónde se pulsó en modo Coser: una puntada es un **clic**, no un arrastre. El
     * arrastre sigue siendo de la órbita, así que se puede girar el modelo para
     * coser el otro lado sin cambiar de modo.
     */
    let clicDeSutura: { x: number; y: number } | null = null
    const alBajarParaCoser = (evento: PointerEvent) => {
      const modoActual = ultimas.current.modo
      clicDeSutura = modoActual === 'coser' || modoActual === 'fijar' ? { x: evento.clientX, y: evento.clientY } : null
    }

    // --- la compresión de la fractura (P-004 E10) ----------------------------------------------------
    // Las cuentas están en `src/lib/compresion.ts`, legibles, para que Cristóbal las corrija sin tocar esto. Aquí se miden las cosas de la
    // escena —dónde está la fractura, qué fragmento se mueve— y se aplica lo que esas cuentas deciden.
    const indiceDelEjeLargo = () => (ultimas.current.ejeLargo === 'x' ? 0 : ultimas.current.ejeLargo === 'z' ? 2 : 1)

    /**
     * Dónde está la fractura: el punto, sobre el eje del hueso, a medio camino entre los extremos enfrentados del fragmento del caso y del
     * resto del hueso visible. `null` si el caso no tiene fragmento o no hay otro hueso: sin saber dónde está, no se sabe de qué lado
     * queda ni a qué distancia.
     *
     * El resto es el de su mismo hueso (D-442) cuando el fragmento lleva nombre de trozo («Tibia_derecha_1_fragmento_distal», que
     * `huesoDelNodo` lee como «Tibia_derecha»). Antes eran todos los huesos visibles, y en una pierna el peroné entero entraba en la
     * caja: su punta de abajo pasaba por el extremo enfrentado, y la fractura de la tibia quedaba en medio del fragmento distal. En
     * la pierna de prueba, la guía de carga del agujero 2 corría la broca hacia el foco en vez de alejarla. Con otros nombres no se
     * sabe qué piezas son del mismo hueso, y quedan todas, como antes.
     */
    const posicionDeLaFractura = (): THREE.Vector3 | null => {
      const f = taller.current.fragmento
      if (!f) return null
      const hueso = huesoDelNodo(f.name)
      const porTrozos = hueso !== f.name
      const resto = new THREE.Box3()
      for (const h of mallasDeHueso()) {
        if (h === f || perteneceA(h, f)) continue
        if (porTrozos && huesoDelNodo(h.name) !== hueso) continue
        resto.expandByObject(h)
      }
      const caja = new THREE.Box3().setFromObject(f)
      if (resto.isEmpty() || caja.isEmpty()) return null
      const i = indiceDelEjeLargo()
      const centroDelFragmento = caja.getCenter(new THREE.Vector3())
      const centroDelResto = resto.getCenter(new THREE.Vector3())
      const mitad =
        centroDelFragmento.getComponent(i) < centroDelResto.getComponent(i)
          ? (caja.max.getComponent(i) + resto.min.getComponent(i)) / 2
          : (caja.min.getComponent(i) + resto.max.getComponent(i)) / 2
      return centroDelFragmento.setComponent(i, mitad)
    }

    /** Hacia qué sentido del eje de la placa está la fractura respecto de un orificio, o `null` si no se sabe dónde está. */
    const ladoDeLaFracturaEnElAgujero = (placa: NonNullable<ImplantesEnEscena['placa']>, agujero: number): 1 | -1 | null => {
      const fractura = posicionDeLaFractura()
      if (!fractura) return null
      const eje = ejeDeLaPlaca(placa)
      return ladoDeLaFractura(posicionDelAgujero(placa, agujero, 'abajo').dot(eje), fractura.dot(eje))
    }

    /**
     * Si un bloqueado se traba en el agujero donde pincha (D-441), o `null` si no es un bloqueado de placa. En un combinado, la
     * parte roscada mira al medio de la placa (guía de la LCP de Synthes): el medio, el de sus combinados, a lo largo del mismo
     * eje por el que se corre la broca; y la parte, la de la desviación con que se perforó.
     */
    const parteDelCombinadoEnLaPlaca = (placa: NonNullable<ImplantesEnEscena['placa']>, agujero: number): ParteDelCombinado => {
      const eje = ejeDeLaPlaca(placa)
      const mmPorUnidad = ultimas.current.milimetrosPorUnidad || 1000
      const alLargo = (i: number) => posicionDelAgujero(placa, i, 'abajo').dot(eje) * mmPorUnidad
      const combinados = placa.agujerosMm.map((_, i) => i).filter((i) => formaDelAgujero(placa, i) === 'combi').map(alLargo)
      const medio = (Math.min(...combinados) + Math.max(...combinados)) / 2
      return parteDelCombinado(taller.current.desviaciones?.get(agujero) ?? 0, ladoDelMedio(alLargo(agujero), medio), semilargoDelOval(placa))
    }
    const trabaDelBloqueado = (placa: NonNullable<ImplantesEnEscena['placa']>, agujero: number, datos: TornilloPuesto): TrabaDelBloqueado | null => {
      if (!datos.bloqueado) return null
      const rosca = roscaDelAgujero(placa, agujero)
      const parte = rosca === 'combinado' ? parteDelCombinadoEnLaPlaca(placa, agujero) : undefined
      // Y a cuántos grados del eje de la rosca se perforó (P-017 E7): torcido más de 5°, la cabeza cruza la rosca.
      return seTraba({ bloqueado: datos.bloqueado, deClavo: !!datos.deClavo }, { rosca, parte, anguloGrados: placa.agujeros.get(agujero)?.anguloGrados })
    }
    taller.current.ladosDeLaFractura = () => {
      const placa = taller.current.implantes?.placa
      const lados: Record<number, 1 | -1> = {}
      if (!placa) return lados
      placa.agujerosMm.forEach((_, i) => {
        const lado = ladoDeLaFracturaEnElAgujero(placa, i)
        if (lado !== null) lados[i] = lado
      })
      return lados
    }

    /**
     * A qué distancia de la entrada cruza la fractura una trayectoria, en mm; `null` si no la cruza o no se sabe dónde está.
     *
     * Primero por la geometría (D-436): dónde pasa la línea de un trozo del hueso al otro. Antes solo se suponía un trazo
     * transversal a la altura de `posicionDeLaFractura`, y fallaba dos veces en la pierna recortada de P-017: esa altura sale de
     * las cajas del fragmento y de todo el resto del hueso visible —el peroné y el pie incluidos— y caía 10 cm por debajo del
     * foco; y una trayectoria a más de 84° del eje «corría paralela al trazo», cuando en un trazo oblicuo es justo la del
     * tornillo de compresión. El tornillo cruzaba el foco sin bloquearlo ni juzgar si comprimía.
     */
    const distanciaALaFracturaPorLaTrayectoria = (libre: NonNullable<Taller['trayectoriaDelTornillo']>): number | null => {
      const medida = medirAlLoLargoDeUnaLinea(libre.entrada, libre.haciaDentro, ultimas.current.milimetrosPorUnidad || 1000, mallasDeHueso())
      if (medida?.trazoMm !== undefined) return medida.trazoMm
      // Entra por un trozo con nombre de trozo y no pasa a otro: no cruza el trazo. Con otros nombres no se sabe qué piezas son
      // del mismo hueso, y queda la suposición de antes.
      if (medida?.entraPorUnTrozo) return null
      const fractura = posicionDeLaFractura()
      if (!fractura) return null
      const i = indiceDelEjeLargo()
      const avance = libre.haciaDentro.getComponent(i)
      // Una trayectoria casi perpendicular al eje del hueso no cruza la fractura: corre paralela a ella.
      if (Math.abs(avance) < 0.1) return null
      const s = (fractura.getComponent(i) - libre.entrada.getComponent(i)) / avance
      if (s <= 0) return null
      return s / (1 / (ultimas.current.milimetrosPorUnidad || 1000))
    }

    /**
     * Desliza el fragmento hacia donde estaba reducido, hasta `mm`, sin pasarse de lo que hay separado. Devuelve cuánto bajó la diástasis. El
     * fragmento se mueve en vez de «cambiar la medida»: la compresión se ve en la imagen y la miden las mismas cuentas de siempre.
     */
    const comprimirElFragmento = (mm: number): number => {
      const t = taller.current
      const u = ultimas.current
      const f = t.fragmento
      const origen = t.origenDelFragmento
      if (!f || !origen) return 0
      const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
      const d = desplazamientoDesde(origen.posicion, f.position)
      const alLargo = (u.ejeLargo === 'x' ? d.x : u.ejeLargo === 'z' ? d.z : d.y) / unidadesPorMm
      const aplicable = compresionAplicable(mm, Math.abs(alLargo))
      if (aplicable <= 0) return 0
      // Hacia donde estaba (el sitio reducido): el signo contrario al de la separación.
      moverPiezaPorEje(f, 'trasladar', 'axial', -Math.sign(alLargo) * aplicable, u.ejeLargo, unidadesPorMm)
      u.alMoverFragmento?.(desplazamientoDesde(origen.posicion, f.position), {
        x: grados(f.rotation.x - origen.rotacion.x),
        y: grados(f.rotation.y - origen.rotacion.y),
        z: grados(f.rotation.z - origen.rotacion.z),
      })
      t.pedirDibujo?.()
      return aplicable
    }

    /** Aplica lo que decidió una de las cuentas de `compresion.ts` y devuelve el texto que se le dice a quien opera. */
    const aplicarLaCompresion = (resultado: ResultadoDeCompresion): string => {
      if (resultado.mm <= 0 || !resultado.tecnica) return resultado.texto
      const aplicado = comprimirElFragmento(resultado.mm)
      if (aplicado <= 0) return `${resultado.texto} No hay separación que comprimir: la diástasis ya está en cero.`
      const t = taller.current
      t.compresion = sumarCompresion(t.compresion ?? { mm: 0, tecnicas: [] }, { ...resultado, mm: aplicado })
      return `${resultado.texto} La diástasis bajó ${aplicado.toFixed(1).replace('.', ',')} mm.`
    }

    /**
     * La marca del punto de brocado sobre la placa (pedido 14: «al hacer clic se marca el punto que uno va a brocar»). El esquema
     * del panel lo marcaba solo en 2D: al volver la vista al hueso no quedaba nada que dijera por dónde iba a entrar la broca, y
     * la broca sigue al cursor hasta el centro del orificio antes de correrse. Es un disco del color de la zona (el mismo del
     * esquema) apoyado en la boca del orificio. Hay una sola, la del orificio que se está eligiendo, y se va al perforarlo. Es de
     * interfaz: la fluoroscopia no la ve, y no se puede pinchar.
     */
    let marcaDeBrocado: { malla: THREE.Mesh; indice: number } | null = null
    const quitarLaMarcaDeBrocado = () => {
      if (!marcaDeBrocado) return
      marcaDeBrocado.malla.removeFromParent()
      marcaDeBrocado.malla.geometry.dispose()
      ;(marcaDeBrocado.malla.material as THREE.Material).dispose()
      marcaDeBrocado = null
      pedirDibujo()
    }
    taller.current.marcarElPuntoDeBrocado = (indice) => {
      const t = taller.current
      const placa = t.implantes?.placa
      if (
        indice === null ||
        !placa?.fijada ||
        !t.escena ||
        formaDelAgujero(placa, indice) === 'redondo' ||
        indice < 0 ||
        indice >= placa.agujerosMm.length ||
        placa.agujeros.get(indice)?.perforado
      ) {
        quitarLaMarcaDeBrocado()
        return
      }
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const mm = t.desviaciones?.get(indice) ?? 0
      const lado = ladoDeLaFracturaEnElAgujero(placa, indice)
      const zona = lado === null ? 'centro' : zonaDelOval(mm, lado, semilargoDelOval(placa))
      if (!marcaDeBrocado) {
        const malla = new THREE.Mesh(
          new THREE.CircleGeometry(1, 24),
          // Sin escribir profundidad y adelantado: la boca del orificio está a ras de la cara de la placa, y con la prueba de
          // profundidad a secas el disco parpadeaba contra ella.
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }),
        )
        malla.name = 'marca-del-punto-de-brocado'
        malla.userData.deInterfaz = true
        malla.raycast = () => {}
        malla.renderOrder = 5
        t.escena.add(malla)
        marcaDeBrocado = { malla, indice }
      }
      marcaDeBrocado.indice = indice
      const malla = marcaDeBrocado.malla
      ;(malla.material as THREE.MeshBasicMaterial).color.set(COLOR_DE_LA_ZONA[zona])
      // Del ancho de una broca de 2,5 mm con algo de borde: lo que se ve es dónde entra, no un círculo que tape el orificio.
      malla.scale.setScalar(1.6 * unidadesPorMm)
      malla.position
        .copy(posicionDelAgujero(placa, indice, 'arriba'))
        .addScaledVector(ejeDeLaPlaca(placa), mm * unidadesPorMm)
        .addScaledVector(placa.normal, 0.3 * unidadesPorMm)
      malla.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), placa.normal.clone().normalize())
      malla.updateMatrixWorld(true)
      pedirDibujo()
    }
    /** Tras perforar o quitar la placa, la marca se va si su orificio ya no está por brocar. */
    taller.current.repasarLaMarcaDeBrocado = () => {
      if (marcaDeBrocado) taller.current.marcarElPuntoDeBrocado?.(marcaDeBrocado.indice)
    }

    /** La vista de trabajo (P-004 E10, pedido 14): lleva la cámara al orificio, con vuelta atrás. */
    let vistaGuardada: { posicion: THREE.Vector3; objetivo: THREE.Vector3 } | null = null
    const llevarLaCamara = (posicion: THREE.Vector3, objetivo: THREE.Vector3) => {
      const p0 = camara.position.clone()
      const o0 = controles.target.clone()
      const inicio = performance.now()
      const paso = (ahora: number) => {
        const k = Math.min(1, (ahora - inicio) / 350)
        const suave = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
        camara.position.lerpVectors(p0, posicion, suave)
        controles.target.lerpVectors(o0, objetivo, suave)
        controles.update()
        pedirDibujo()
        if (k < 1) requestAnimationFrame(paso)
      }
      requestAnimationFrame(paso)
    }
    taller.current.acercarseAlAgujero = (indice) => {
      const t = taller.current
      if (indice === null) {
        if (vistaGuardada) llevarLaCamara(vistaGuardada.posicion, vistaGuardada.objetivo)
        vistaGuardada = null
        return
      }
      const placa = t.implantes?.placa
      if (!placa || indice < 0 || indice >= placa.agujerosMm.length) return
      const centro = posicionDelAgujero(placa, indice, 'arriba')
      if (!vistaGuardada) vistaGuardada = { posicion: camara.position.clone(), objetivo: controles.target.clone() }
      // Se acerca por donde miraba: a unos 80 mm del orificio, en la misma dirección.
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const direccion = camara.position.clone().sub(controles.target).normalize()
      llevarLaCamara(centro.clone().addScaledVector(direccion, 80 * unidadesPorMm), centro)
    }

    // --- la trayectoria de un tornillo con dos clics (P-004 E9) -------------------------------------
    // «Para un tornillo, elegir la trayectoria con un clic al inicio y otro al final (una línea, como la incisión automática), y
    // ahí ofrecer la broca, luego el medidor, luego el tornillo.» El primer clic sobre el hueso es la entrada; el segundo, la salida.
    // La línea queda dibujada y la broca, el medidor y el tornillo la siguen; con un agujero de placa bajo el cursor mandan los de la
    // placa, como siempre.
    const borrarLaTrayectoria = () => {
      const t = taller.current
      const tray = t.trayectoriaDelTornillo
      if (tray) {
        tray.linea.removeFromParent()
        tray.linea.geometry.dispose()
        ;(tray.linea.material as THREE.Material).dispose()
      }
      const entrada = t.puntoDeEntrada
      if (entrada) {
        entrada.marca.removeFromParent()
        entrada.marca.geometry.dispose()
        ;(entrada.marca.material as THREE.Material).dispose()
      }
      const habia = !!tray || !!entrada
      t.trayectoriaDelTornillo = undefined
      t.puntoDeEntrada = undefined
      if (habia) {
        ultimas.current.alCambiarLaTrayectoria?.(null)
        ultimas.current.alFijar?.(estadoDeLaFijacion(t))
        t.pedirDibujo?.()
      }
    }
    taller.current.borrarLaTrayectoria = borrarLaTrayectoria

    const marcarPuntoDeLaTrayectoria = () => {
      const t = taller.current
      const u = ultimas.current
      const golpe = huesoBajoElCursor()
      if (!golpe) {
        t.decir?.('Apunte al hueso: la trayectoria entra y sale por la cortical.')
        return
      }
      const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
      // Marcar de nuevo con una trayectoria ya hecha la empieza otra vez.
      if (t.trayectoriaDelTornillo) borrarLaTrayectoria()
      if (!t.puntoDeEntrada) {
        const marca = new THREE.Mesh(
          new THREE.SphereGeometry(1.2 * unidadesPorMm, 12, 8),
          new THREE.MeshBasicMaterial({ color: 0xffd34d, depthTest: false, transparent: true }),
        )
        marca.position.copy(golpe.point)
        marca.renderOrder = 998
        marca.raycast = () => {}
        marca.userData.deInterfaz = true
        escena.add(marca)
        t.puntoDeEntrada = { punto: golpe.point.clone(), marca }
        u.alCambiarLaTrayectoria?.({ fase: 'salida' })
        t.decir?.('Entrada marcada. Haga clic donde sale el tornillo.')
        t.pedirDibujo?.()
        return
      }
      const entrada = t.puntoDeEntrada.punto
      const salida = golpe.point.clone()
      const largo = entrada.distanceTo(salida)
      if (largo < 3 * unidadesPorMm) {
        t.decir?.('La salida está pegada a la entrada: marque otro punto, más lejos, donde sale el tornillo.')
        return
      }
      const haciaDentro = salida.clone().sub(entrada).normalize()
      const linea = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([entrada, salida]),
        new THREE.LineBasicMaterial({ color: 0xffd34d, depthTest: false, transparent: true }),
      )
      linea.renderOrder = 998
      linea.raycast = () => {}
      linea.userData.deInterfaz = true
      escena.add(linea)
      t.puntoDeEntrada.marca.removeFromParent()
      t.puntoDeEntrada.marca.geometry.dispose()
      ;(t.puntoDeEntrada.marca.material as THREE.Material).dispose()
      t.puntoDeEntrada = undefined
      const anguloConElEje = grados(Math.acos(Math.min(1, Math.abs(haciaDentro.dot(VECTOR_DEL_EJE[u.ejeLargo])))))
      const largoMm = largo / unidadesPorMm
      t.trayectoriaDelTornillo = { entrada, salida, haciaDentro, linea, estado: { perforado: null, medido: null }, largoMm, anguloConElEje, perforaciones: [] }
      u.alCambiarLaTrayectoria?.({ fase: 'lista', largoMm, anguloConElEje })
      u.alFijar?.(estadoDeLaFijacion(t))
      u.alGesto?.(
        `Trayectoria marcada: ${largoMm.toFixed(0)} mm, ${Math.round(anguloConElEje)}° con el eje del hueso. Ahora la broca, el medidor y el tornillo la siguen.`,
        'bien',
      )
      t.decir?.('')
      t.pedirDibujo?.()
    }

    /** El medidor y el tornillo sobre la trayectoria de dos clics, con el mismo orden que en un agujero de placa: perforar, medir, atornillar. */
    const fijarEnLaTrayectoria = (libre: NonNullable<Taller['trayectoriaDelTornillo']>) => {
      const t = taller.current
      const u = ultimas.current
      const inst = u.instrumento
      const herramienta = t.herramienta
      if (!inst || !t.escena) return
      const imp = (t.implantes ??= crearImplantes())
      const mmPorUnidad = u.milimetrosPorUnidad || 1000
      const huesos = mallasDeHueso()
      const decirYAvisar = (suceso: SucesoDeFijacion) => {
        t.decir?.(suceso.texto)
        u.alFijar?.(estadoDeLaFijacion(t), suceso)
        t.pedirDibujo?.()
      }
      const falta = (paso: 'medir' | 'atornillar') => {
        const f = loQueFaltaPara(paso, libre.estado)
        if (!f) return false
        t.decir?.(
          f === 'perforar'
            ? 'La trayectoria todavía no está perforada: se broca, se mide y después se atornilla.'
            : 'Falta medir la trayectoria: el tornillo se pide del largo que dice el medidor.',
        )
        return true
      }
      if (inst.mide) {
        if (falta('medir')) return
        const medida = medirAlLoLargoDeUnaLinea(libre.entrada, libre.haciaDentro, mmPorUnidad, huesos)
        if (!medida) {
          t.decir?.('Por esa trayectoria no hay hueso que medir.')
          return
        }
        // La serie la da la broca con que se perforó (D-301): el medidor entra antes de que se elija el tornillo.
        const serie = serieDelSistema(libre.estado.perforado?.diametroMm)
        // Avellanado, el medidor apoya en el fondo del asiento, donde va a quedar la cabeza (D-435): el tornillo es más corto.
        const espesor = espesorDesdeElAsiento(medida.espesorMm, libre.estado.avellanado)
        const sugerido = largoSugerido(espesor, medida.distanciaAlHuesoMm, serie)
        const noAlcanza = avisoDelLargo(espesor, medida.distanciaAlHuesoMm, serie)
        // Con lo demás del agujero (el asiento y la rosca): antes se rehacía con lo perforado y lo medido, y se perdía.
        libre.estado = { ...libre.estado, medido: { espesorMm: espesor, sugeridoMm: sugerido } }
        decirYAvisar({
          tipo: 'medida',
          texto: `Trayectoria: hueso de ${espesor.toFixed(0)} mm${libre.estado.avellanado ? ' desde el fondo del asiento' : ''}. Pida un tornillo de ${sugerido} mm.${noAlcanza ? ` ${noAlcanza}` : ''}`,
          atencion: !!noAlcanza,
          largoSugeridoMm: sugerido,
          libre: true,
        })
        return
      }
      if (inst.coloca?.tipo === 'tornillo' && herramienta) {
        if (inst.coloca.soloConClavo) {
          t.decir?.('Este tornillo es de bloqueo de clavo: va por los orificios del clavo (un clic junto al orificio), no por una trayectoria.')
          return
        }
        if (falta('atornillar')) return
        if (faltaElDestornillador()) return
        const diametro = u.diametroDeTornillo ?? inst.coloca.diametroMm
        // La clase dice qué broca lleva (D-300): el bloqueado de 3,5 va con 2,8 y el cortical, con 2,5.
        const clase = claseDelTornillo(inst.coloca, inst.tornillo?.tipo)
        const calibre = avisoDeCalibre(libre.estado.perforado!.diametroMm, diametro, clase)
        const id = (t.siguienteTornilloLibre = (t.siguienteTornilloLibre ?? 0) + 1) * -1
        const puesto = colocarTornilloEnLinea({
          escena: t.escena,
          plantilla: herramienta.raiz,
          id,
          entrada: libre.entrada,
          haciaDentro: libre.haciaDentro,
          largoMm: u.largoDeTornillo,
          diametroMm: diametro,
          diametroDelModeloMm: inst.coloca.diametroMm,
          largoDelModeloMm: inst.coloca.largoDelModeloMm,
          bloqueado: inst.coloca.bloqueado,
          milimetrosPorUnidad: mmPorUnidad,
          huesos,
          implantes: imp,
          url: inst.url,
          // Avellanada, la cabeza baja al fondo del asiento (D-435), que es desde donde se midió.
          asientoMm: libre.estado.avellanado ? PROFUNDIDAD_DEL_LECHO_MM : 0,
        })
        if (!puesto) {
          t.decir?.('Por esa trayectoria no hay hueso donde atornillar.')
          return
        }
        const delAsiento = notaDelTornilloLibre({ bloqueado: inst.coloca.bloqueado, estado: libre.estado })
        // Si la trayectoria cruza la fractura, el tornillo de tracción puede comprimir de dos formas (P-004 E10): con la broca de
        // deslizamiento —el cercano grande, el lejano de núcleo— o con la rosca parcial toda en el lejano.
        let compresion = ''
        // Cruzar la fractura bloquea el foco aunque el tornillo no comprima, el bloqueado incluido (D-308): se marca
        // antes de avisar, porque con el aviso la consola mide la reducción que el tornillo acaba de congelar.
        const cruzaHasta = distanciaALaFracturaPorLaTrayectoria(libre)
        if (cruzaHasta !== null && cruzaHasta < puesto.largoMm) puesto.cruzaLaFractura = true
        libre.atornillada = true
        const distancia = inst.coloca.bloqueado ? null : cruzaHasta
        if (distancia !== null && distancia < puesto.largoMm) {
          const roscaParcial = inst.tornillo?.roscaMm
          const resultado =
            typeof roscaParcial === 'number'
              ? resultadoDeLaRoscaParcial({ roscaMm: roscaParcial, largoMm: puesto.largoMm, distanciaALaFracturaMm: distancia })
              : resultadoDelDeslizamiento({ ...calibresPorFragmento(libre.perforaciones, distancia), diametroExteriorMm: diametro, clase })
          compresion = aplicarLaCompresion(resultado)
        }
        // Por la trayectoria entra de una vez, como antes, pero con el destornillador que le calza y apretado (D-440).
        const apriete = apretarAlMeter(puesto)
        decirYAvisar({
          tipo: 'tornillo',
          texto:
            `Tornillo de ${puesto.largoMm} mm por la trayectoria: ` +
            (puesto.bicortical ? 'bicortical.' : 'solo la cortical cercana.') +
            (puesto.aviso && puesto.bicortical ? ` ${puesto.aviso}` : '') +
            (calibre ? ` ${calibre}` : '') +
            (compresion ? ` ${compresion}` : '') +
            (delAsiento ? ` ${delAsiento}` : '') +
            (apriete ? ` ${apriete.texto}` : ''),
          atencion: !!puesto.aviso || !!calibre || !!apriete?.atencion,
          libre: true,
        })
      }
    }

    // --- tornillos de bloqueo por el clavo y apriete con destornillador (P-005 E6) ------------------------------
    // El tornillo de bloqueo se pone por el **orificio del clavo** más cercano al clic, a lo largo del clavo: guiado por el arco si es proximal y está montado, a
    // pulso si no (y entonces se juzga la puntería). El destornillador aprieta el tornillo al que se apunta, y el limitador de torque se monta en él con un clic.
    // Las reglas están en `src/lib/bloqueoDelClavo.ts`.
    const ponerElTornilloDeBloqueo = () => {
      const t = taller.current
      const u = ultimas.current
      const inst = u.instrumento
      const herramienta = t.herramienta
      const e = t.enclavado
      if (!t.escena || !inst?.coloca || inst.coloca.tipo !== 'tornillo' || !herramienta) return
      if (!e?.clavo || !e.entrada) {
        t.decir?.('Este tornillo es de bloqueo de clavo: primero se introduce el clavo en el canal (punzón, guía, fresa, tubo y clavo).')
        return
      }
      const golpe = huesoBajoElCursor()
      if (!golpe) {
        t.decir?.('Apunte al hueso, a la altura del orificio del clavo por donde va el tornillo.')
        return
      }
      const mm = u.milimetrosPorUnidad || 1000
      const imp = (t.implantes ??= crearImplantes())
      const bajo = orificioDelClavoBajoElRayo(golpe)
      if (bajo === 'sin-orificios') {
        t.decir?.('Este clavo no trae orificios de bloqueo: el cefalomedular se bloquea con su tornillo cefálico.')
        return
      }
      if (!bajo || bajo.lejos) {
        t.decir?.('Ahí no hay ningún orificio del clavo: apunte a la altura de uno de los orificios oscuros.')
        return
      }
      const { o, s } = bajo
      if (e.bloqueos.some((b) => b.orificio === o.id)) {
        t.decir?.(`El orificio ${o.id} ya tiene su tornillo.`)
        return
      }
      // Lo brocado y medido en el orificio (P-017 E10): sin su túnel ni su largo no entra, como el tornillo de un agujero de placa.
      // Hasta E10 entraba con un clic, con el largo que hubiera en el panel, y la puntería se juzgaba aquí, por el clic del perno.
      const tunel = e.orificios.get(o.id)
      const perno = juicioDelPerno({ estado: tunel, orificio: o.id, diametroMm: u.diametroDeTornillo ?? inst.coloca.diametroMm })
      if (!perno.puede || !tunel) {
        t.decir?.(perno.texto ?? textoDeLoQueFaltaEnElOrificio('perforar', o.id, 'atornillar'))
        return
      }
      if (faltaElDestornillador()) return
      // La puntería la decidió la broca: el perno entra por donde ella pasó.
      const guiado = !!tunel.guiadoPorElArco
      const corrimientoMm = tunel.corrimientoMm ?? 0
      const juicio = juzgarLaPunteria({ desviacionMm: corrimientoMm, guiadoPorElArco: guiado, orificio: o.id })
      const huesosDelClavo = [e.entrada.proximal, e.entrada.distal].filter((x): x is THREE.Object3D => !!x)
      const linea = lineaDelOrificio(s, corrimientoMm)
      if (!linea) {
        t.decir?.(`El orificio ${o.id} no cae sobre el hueso: el clavo no llega hasta ahí.`)
        return
      }
      const { entrada, haciaDentro } = linea
      const id = (t.siguienteTornilloLibre = (t.siguienteTornilloLibre ?? 0) + 1) * -1
      const puesto = colocarTornilloEnLinea({
        escena: t.escena,
        plantilla: herramienta.raiz,
        id,
        entrada,
        haciaDentro,
        largoMm: u.largoDeTornillo,
        diametroMm: u.diametroDeTornillo ?? inst.coloca.diametroMm,
        diametroDelModeloMm: inst.coloca.diametroMm,
        largoDelModeloMm: inst.coloca.largoDelModeloMm,
        bloqueado: true,
        milimetrosPorUnidad: mm,
        huesos: huesosDelClavo,
        implantes: imp,
        url: inst.url,
      })
      if (!puesto) {
        t.decir?.('Por ahí no hay hueso donde atornillar.')
        return
      }
      puesto.deClavo = o.id
      puesto.punteria = juicio.punteria
      e.bloqueos.push({ orificio: o.id, zona: o.zona, tornilloId: id, punteria: juicio.punteria, bloquea: juicio.bloquea })
      // Después de `deClavo`: el perno no lleva limitador, y el juicio lo sabe por ahí (D-440).
      const apriete = apretarAlMeter(puesto)
      const texto =
        `Tornillo de bloqueo en ${o.id}${o.dinamico ? ' (orificio dinámico)' : ''}, ${guiado ? `guiado por el ${guiaDelClavo(e.clavo)}` : 'a pulso'}: ` +
        (puesto.bicortical ? 'bicortical.' : 'solo la cortical cercana: pida uno más largo con el medidor.') +
        (puesto.aviso && puesto.bicortical ? ` ${puesto.aviso}` : '') +
        (juicio.aviso ? ` ${juicio.aviso}` : '') +
        (perno.calibre ? ` ${perno.calibre}` : '') +
        (apriete ? ` ${apriete.texto}` : '')
      t.decir?.(texto)
      u.alFijar?.(estadoDeLaFijacion(t), {
        tipo: 'tornillo',
        texto,
        atencion: !!juicio.aviso || !!puesto.aviso || !!perno.calibre || !!apriete?.atencion,
        orificio: o.id,
      })
      avisarElEnclavado()
      t.pedirDibujo?.()
    }

    /**
     * El medidor en un orificio del clavo brocado (P-017 E10): mide de la cortical cercana a la lejana por la línea del túnel, que es
     * por donde va el perno, y pide el largo de la serie de los pernos. Devuelve si el clic era suyo: a la altura de un orificio, aunque
     * falte brocarlo, porque eso también se le dice.
     */
    const medirElOrificioDelClavo = (): boolean => {
      const t = taller.current
      const u = ultimas.current
      const e = t.enclavado
      const golpe = huesoBajoElCursor()
      if (!e?.clavo || !golpe) return false
      const bajo = orificioDelClavoBajoElRayo(golpe)
      if (!bajo || bajo === 'sin-orificios' || bajo.lejos) return false
      const { o, s } = bajo
      const tunel = e.orificios.get(o.id)
      const falta = loQueFaltaPara('medir', tunel)
      if (falta || !tunel) {
        t.decir?.(textoDeLoQueFaltaEnElOrificio(falta ?? 'perforar', o.id, 'medir'))
        return true
      }
      // El medidor engancha en la cortical lejana: sin túnel que llegue a ella no hay qué medir.
      if (tunel.punteria === 'falla' || !tunel.perforado?.bicortical) {
        t.decir?.(
          tunel.punteria === 'falla'
            ? `En ${o.id} la broca chocó con el clavo: no hay túnel hasta la cortical lejana, donde engancha el medidor. Vuelva a brocar, apuntando al orificio.`
            : `El orificio ${o.id} está brocado solo en la cortical cercana: el medidor engancha en la lejana. Termine de brocar.`,
        )
        return true
      }
      const mm = u.milimetrosPorUnidad || 1000
      const linea = lineaDelOrificio(s, tunel.corrimientoMm ?? 0)
      const medida = linea ? medirAlLoLargoDeUnaLinea(linea.entrada, linea.haciaDentro, mm, mallasDeHueso()) : null
      if (!medida) {
        t.decir?.(`Por el orificio ${o.id} no hay hueso que medir.`)
        return true
      }
      const serie = SERIES_DE_LARGOS.pernoDeClavo
      const sugerido = largoSugerido(medida.espesorMm, medida.distanciaAlHuesoMm, serie)
      const noAlcanza = avisoDelLargo(medida.espesorMm, medida.distanciaAlHuesoMm, serie)
      e.orificios.set(o.id, { ...tunel, medido: { espesorMm: medida.espesorMm, sugeridoMm: sugerido }, leidoEnLaBroca: undefined })
      avisarElEnclavado()
      const texto = `Orificio ${o.id} del clavo: hueso de ${medida.espesorMm.toFixed(0)} mm de cortical a cortical. Pida un perno de ${sugerido} mm.${noAlcanza ? ` ${noAlcanza}` : ''}`
      t.decir?.(texto)
      u.alFijar?.(estadoDeLaFijacion(t), { tipo: 'medida', texto, atencion: !!noAlcanza, largoSugeridoMm: sugerido, orificio: o.id })
      t.pedirDibujo?.()
      return true
    }

    /**
     * El apriete del tornillo que se acaba de meter (P-017 E4, D-440): con el destornillador en que entró y, en un bloqueado de
     * placa, con el limitador montado a mano o, si no hay ninguno, con el de su torque que trae la mesa. Es el mismo juicio que el
     * clic de `apretarConClic`, sin el clic: el último giro de meter un tornillo es apretarlo, y antes quedaba «sin apretar» hasta
     * que se cogía el destornillador y se volvía a apuntar a él. `null` sin el dato (el taller de piezas): entra como antes.
     */
    const apretarAlMeter = (datos: TornilloEnEscena['datos']): { texto: string; atencion: boolean } | null => {
      const d = ultimas.current.instrumento?.destornillador
      if (!d?.calza) return null
      const juicio = juzgarElApriete({
        tornillo: { bloqueado: datos.bloqueado, diametroMm: datos.diametroMm, deClavo: !!datos.deClavo },
        destornillador: destornilladorDelNombre(d.nombre),
        limitadorNm: taller.current.limitadorNm ?? d.limitadorNm,
      })
      datos.apriete = { apretado: juicio.apretado, texto: juicio.texto, aviso: juicio.aviso }
      return {
        texto: juicio.apretado ? `Apretado ${juicio.texto}.${juicio.aviso ? ` ${juicio.aviso}` : ''}` : (juicio.aviso ?? 'No se pudo apretar.'),
        atencion: !juicio.apretado || !!juicio.aviso,
      }
    }
    /**
     * Sin un destornillador que le calce, el tornillo no entra (D-440): se dice cuál falta y la consola lo anota en ámbar. `false`
     * si hay con qué meterlo, o si no hay dato (el taller de piezas).
     */
    const faltaElDestornillador = (): boolean => {
      const d = ultimas.current.instrumento?.destornillador
      if (!d || d.calza) return false
      taller.current.decir?.(d.aviso)
      ultimas.current.alFijar?.(estadoDeLaFijacion(taller.current), { tipo: 'aviso', texto: d.aviso, atencion: true })
      return true
    }

    const apretarConClic = () => {
      const t = taller.current
      const u = ultimas.current
      const a = u.instrumento?.atornilla
      if (!a) return
      if (a.tipo === 'limitador') {
        if (a.torqueNm === null) {
          t.decir?.('No se lee en el nombre de este limitador cuántos N·m admite («Limitador de torque 1,5 N·m»).')
          return
        }
        t.limitadorNm = t.limitadorNm === a.torqueNm ? null : a.torqueNm
        u.alCambiarElLimitador?.(t.limitadorNm)
        t.decir?.(t.limitadorNm ? `Limitador de ${String(t.limitadorNm).replace('.', ',')} N·m montado en el destornillador.` : 'Limitador de torque retirado del destornillador.')
        return
      }
      const imp = t.implantes
      if (!imp || imp.tornillos.size === 0) {
        t.decir?.('No hay tornillos puestos que apretar: primero se coloca el tornillo.')
        return
      }
      const golpe = rayo.intersectObjects([...imp.tornillos.values()].map((x) => x.grupo), true)[0]
      const puesto = golpe ? [...imp.tornillos.values()].find((x) => perteneceA(golpe.object, x.grupo)) : undefined
      if (!puesto) {
        t.decir?.('Apunte a un tornillo puesto: el destornillador aprieta el tornillo al que se apunta.')
        return
      }
      const datos = puesto.datos
      // El bloqueado sin trabar (D-441) no se aprieta con el limitador: no hay rosca donde salte. Se dice, y no se anota apriete.
      if (datos.trabado === false) {
        const texto = avisoAlApretarSinTrabar(datos.agujero + 1, datos.cruzadoGrados)
        t.decir?.(texto)
        u.alFijar?.(estadoDeLaFijacion(t), { tipo: 'aviso', texto, atencion: true, libre: !!datos.libre })
        return
      }
      const juicio = juzgarElApriete({
        tornillo: { bloqueado: datos.bloqueado, diametroMm: datos.diametroMm, deClavo: !!datos.deClavo },
        destornillador: destornilladorDelNombre(u.instrumento?.nombre ?? ''),
        limitadorNm: t.limitadorNm ?? null,
      })
      datos.apriete = { apretado: juicio.apretado, texto: juicio.texto, aviso: juicio.aviso }
      const cual = datos.deClavo ? `de bloqueo en ${datos.deClavo}` : datos.libre ? 'de la trayectoria' : `del agujero ${datos.agujero + 1}`
      const texto = juicio.apretado ? `Tornillo ${cual} apretado ${juicio.texto}.${juicio.aviso ? ` ${juicio.aviso}` : ''}` : (juicio.aviso ?? 'No se pudo apretar.')
      t.decir?.(texto)
      u.alFijar?.(estadoDeLaFijacion(t), { tipo: 'aviso', texto, atencion: !juicio.apretado || !!juicio.aviso, libre: !!datos.libre })
      t.pedirDibujo?.()
    }

    // --- injertos óseos (P-005 E7) ------------------------------------------------------------------------------
    // El esponjoso se deposita por puñados donde falta hueso, junto al foco; el bloque tricortical ocupa el hueco entre los fragmentos. Se juzga contra el defecto de
    // ahora (la diástasis), que cambia al reducir: por eso el lienzo reporta lo puesto y la consola lo juzga. Las reglas están en `src/lib/injertoOseo.ts`.
    const anchoDelHuesoEnElFocoMm = () => {
      const f = taller.current.fragmento
      if (!f) return 30
      const tamano = new THREE.Box3().setFromObject(f).getSize(new THREE.Vector3())
      const otros = [0, 1, 2].filter((k) => k !== indiceDelEjeLargo()).map((k) => tamano.getComponent(k))
      // El fragmento trae la epífisis y es más ancho que la diáfisis donde se injerta: se acota a lo que mide un hueso largo de adulto.
      return Math.min(32, Math.min(...otros) * (ultimas.current.milimetrosPorUnidad || 1000))
    }
    const lecturaDelInjerto = (): InjertoPuesto | null => {
      const t = taller.current
      const inj = t.injerto
      if (!inj || (inj.esponjosoCc === 0 && !inj.bloque)) return null
      const imp = t.implantes
      const hayFijacion = !!(imp?.placa?.fijada || (imp?.tornillos.size ?? 0) > 0 || t.enclavado?.clavo)
      return { esponjosoCc: inj.esponjosoCc, bloqueLargoMm: inj.bloque?.largoMm ?? null, anchoDelHuesoMm: anchoDelHuesoEnElFocoMm(), sinFijacion: !hayFijacion }
    }
    /**
     * Dónde está el foco, para alojar un injerto: a medio camino, sobre el eje, entre el fragmento del caso y el trozo de hueso que **se le enfrenta**. Ese trozo es el hueso
     * fijo cuya huella (en los otros dos ejes) más se parece a la del fragmento y que está pegado a él a lo largo del eje —no la fíbula, que va al lado, ni el fémur, que
     * está lejos—. `posicionDeLaFractura` toma todo el resto del hueso visible y en una pierna entera cae lejos del foco.
     */
    const focoEntreLosFragmentos = (): THREE.Vector3 | null => {
      const i = indiceDelEjeLargo()
      const enfrente = huesoQueSeEnfrenta(taller.current, ultimas.current.piezas, i, ultimas.current.milimetrosPorUnidad || 1000)
      if (!enfrente) return null
      const { caja: otra, cajaDelFragmento: cajaF } = enfrente
      const centro = cajaF.getCenter(new THREE.Vector3())
      const frente = otra.getCenter(new THREE.Vector3())
      const mitad =
        centro.getComponent(i) < frente.getComponent(i)
          ? (cajaF.max.getComponent(i) + otra.min.getComponent(i)) / 2
          : (cajaF.min.getComponent(i) + otra.max.getComponent(i)) / 2
      return centro.setComponent(i, mitad)
    }
    const injertarConClic = () => {
      const t = taller.current
      const u = ultimas.current
      const que = u.instrumento?.injerta
      if (!que || !t.escena) return
      const golpe = huesoBajoElCursor()
      if (!golpe) {
        t.decir?.('Apunte al hueso, junto al foco: el injerto va donde falta hueso.')
        return
      }
      const fractura = focoEntreLosFragmentos()
      if (!fractura) {
        t.decir?.('Este caso no tiene un foco de fractura donde alojar el injerto.')
        return
      }
      const mm = u.milimetrosPorUnidad || 1000
      const defectoMm = u.medidasDelFoco?.diastasisMm ?? 0
      const alLejos = Math.abs(golpe.point.getComponent(indiceDelEjeLargo()) - fractura.getComponent(indiceDelEjeLargo())) * mm
      if (alLejos > CERCA_DEL_FOCO_MM + defectoMm / 2) {
        t.decir?.(`Eso queda a ${Math.round(alLejos)} mm del foco: el injerto va en el defecto entre los fragmentos, no lejos de él.`)
        return
      }
      const inj = (t.injerto ??= crearInjerto(t.escena))
      if (que.tipo === 'esponjoso') {
        if (!depositarPunado(inj, golpe.point, normalDelGolpe(golpe), mm)) {
          t.decir?.('Ya no cabe más injerto en la escena: es mucho más de lo que cabe en cualquier defecto.')
          return
        }
        inj.esponjosoCc += VOLUMEN_POR_PUNADO_CC
      } else {
        const eje = new THREE.Vector3(...ejesDelPaciente(u.ejeLargo).hueso)
        const largo = que.largoBloqueMm ?? largoDeBloqueParaElDefecto(defectoMm)
        colocarBloque(t.escena, inj, fractura, eje, largo, mm)
      }
      const puesto = lecturaDelInjerto()
      u.alCambiarElInjerto?.(puesto)
      const juicio = puesto ? juzgarElInjerto(puesto, defectoMm) : null
      const texto =
        que.tipo === 'esponjoso'
          ? `Injerto esponjoso: ${inj.esponjosoCc} cc puestos.${juicio?.relleno.aviso ? ` ${juicio.relleno.aviso}` : ' El defecto está bien relleno.'}`
          : `Bloque tricortical de ${inj.bloque?.largoMm} mm en el defecto.${juicio?.bloque?.aviso ? ` ${juicio.bloque.aviso}` : ' Encaja.'}${juicio?.bloque?.sinFijacion ? ' Falta fijarlo: un bloque estructural sin placa ni clavo se mueve.' : ''}`
      t.decir?.(texto)
      t.pedirDibujo?.()
    }

    /**
     * Un clic en modo Fijar: la placa se apoya en el hueso, el tornillo se pone en
     * el agujero que apunta el cursor, el medidor lee el hueso que hay debajo.
     * Igual que coser, es un clic y no un arrastre: el arrastre sigue siendo de la
     * órbita.
     */
    /**
     * Lo que hace el clic con un instrumento de fijar. `agujeroForzado` es el agujero de la placa que eligió un botón de la
     * secuencia (D-430): se usa tal cual, sin mirar dónde está el puntero.
     */
    const fijarConClic = (agujeroForzado?: number) => {
      const t = taller.current
      const inst = ultimas.current.instrumento
      const herramienta = t.herramienta
      if (!t.escena || !t.raiz || !inst) return
      if (!t.implantes) t.implantes = crearImplantes()
      const imp = t.implantes
      const mmPorUnidad = ultimas.current.milimetrosPorUnidad || 1000
      const decirYAvisar = (suceso: SucesoDeFijacion) => {
        t.decir?.(suceso.texto)
        ultimas.current.alFijar?.(estadoDeLaFijacion(t), suceso)
        t.pedirDibujo?.()
      }
      const huesos = mallasDeHueso()

      if (inst.injerta) {
        injertarConClic()
        return
      }

      // El destornillador y el limitador aprietan lo ya puesto; el tornillo de bloqueo va por los orificios del clavo (P-005 E6).
      if (inst.atornilla) {
        apretarConClic()
        return
      }
      if (inst.coloca?.tipo === 'tornillo' && inst.coloca.soloConClavo && herramienta) {
        ponerElTornilloDeBloqueo()
        return
      }
      // El medidor en un orificio del clavo (P-017 E10), sin placa ni trayectoria que manden: a la altura de un orificio, es suyo.
      if (inst.mide && !imp.placa && !t.trayectoriaDelTornillo && medirElOrificioDelClavo()) return

      // La placa y el tornillo se clonan del modelo que está en la mano; el medidor no necesita el suyo.
      if (inst.coloca && !herramienta) {
        t.decir?.('El modelo del implante todavía se está abriendo: espere un momento.')
        return
      }
      if (inst.coloca?.tipo === 'placa' && herramienta) {
        if (imp.placa?.fijada) {
          t.decir?.('La placa está fijada: quítela («Quitar la placa») para poner otra.')
          return
        }
        const golpe = huesoBajoElCursor()
        if (!golpe) {
          t.decir?.('Apunte al hueso: la placa se apoya sobre el hueso visible.')
          return
        }
        const eje = new THREE.Vector3(
          ...(ultimas.current.ejeLargo === 'x' ? [1, 0, 0] : ultimas.current.ejeLargo === 'z' ? [0, 0, 1] : [0, 1, 0]),
        )
        // Sobre la plantilla moldeada (P-017 E14), la placa va donde estuvo ella y con su mismo eje: su centro cae donde el de la plantilla,
        // y lo que la mesa comparó, puente a puente desde el centro de las dos, vale en el hueso.
        const dondeLaPlantilla = t.plantilla ? dondeEstuvoLaPlantilla(t.plantilla, golpe.point) : null
        const placa = colocarPlaca({
          escena: t.escena,
          plantilla: herramienta.raiz,
          nombre: herramienta.meta?.nombre ?? 'Placa',
          agujerosMm: herramienta.meta?.agujeros ?? [],
          orificios: inst.orificios ?? null,
          punto: dondeLaPlantilla?.punto ?? golpe.point,
          normal: dondeLaPlantilla?.normal ?? normalDelGolpe(golpe),
          ejeDelHueso: dondeLaPlantilla?.ejeDelHueso ?? eje,
          milimetrosPorUnidad: mmPorUnidad,
          huesos,
          implantes: imp,
          // Si la placa en la mano es la que se dobló en la mesa, se apoya con su forma (P-005 E1).
          contorno: t.mesa && t.mesa.instrumentoId && t.mesa.instrumentoId === inst.id ? t.mesa.contorno : undefined,
          url: inst.url,
          meta: herramienta.meta,
        })
        if (!placa) {
          decirYAvisar({
            tipo: 'aviso',
            texto:
              'Este modelo de placa no trae la posición de sus agujeros. Un editor puede escribir cuántos orificios tiene en su instrumento (Taller anatómico → Instrumental) o volver a cargar el modelo desde el catálogo.',
            atencion: true,
          })
          return
        }
        // Lo que mide el hueso visible, en milímetros: de ahí salen los rangos del ajuste y no de un tope fijo.
        const cajaDelHueso = new THREE.Box3()
        for (const h of huesos) cajaDelHueso.expandByObject(h)
        const tamanoDelHueso = cajaDelHueso.getSize(new THREE.Vector3())
        const indiceDelEje = ultimas.current.ejeLargo === 'x' ? 0 : ultimas.current.ejeLargo === 'z' ? 2 : 1
        const aMm = ultimas.current.milimetrosPorUnidad || 1000
        const anchoDelHueso = Math.max(...[0, 1, 2].filter((i) => i !== indiceDelEje).map((i) => tamanoDelHueso.getComponent(i))) * aMm
        placa.rangos = rangosDeLaPlaca({
          largoDelHuesoMm: cajaDelHueso.isEmpty() ? 0 : tamanoDelHueso.getComponent(indiceDelEje) * aMm,
          anchoDelHuesoMm: cajaDelHueso.isEmpty() ? 0 : anchoDelHueso,
          largoDeLaPlacaMm: placa.largoMm,
        })
        // A qué sentido anatómico lleva el signo + de «de lado a lado»: el lateral del ajuste es normal × eje del hueso.
        const lateralDelAjuste = new THREE.Vector3().crossVectors(placa.anclaje.normal, placa.anclaje.ejeDelHueso)
        placa.sentidoDelLado = sentidoSobreElEje(
          [lateralDelAjuste.x, lateralDelAjuste.y, lateralDelAjuste.z],
          ejesDelPaciente(ultimas.current.ejeLargo).frente,
        )
        const separada = placa.separadaDelHuesoMm
        // La de la mano se esconde ya y no en el próximo movimiento del ratón: si no, se queda cruzada sobre la que se apoyó
        // hasta que se mueve el cursor (P-008 E4; `posarHerramienta` ya no la vuelve a enseñar con una puesta).
        if (herramienta.raiz.visible) herramienta.raiz.visible = false
        esconderLaPlacaPrevia()
        // La placa de la mesa ya está en el hueso: sale de la mesa.
        if (placa.contorno && t.mesa) {
          soltarLaMesa(t.mesa)
          t.mesa = undefined
          ultimas.current.alCambiarLaMesa?.(null)
        }
        // Y la plantilla sale del hueso cuando la placa va donde estaba: ya hizo su trabajo, y quedaría debajo de la placa.
        if (dondeLaPlantilla && t.plantilla) {
          quitarLaPlantilla(t.plantilla)
          t.plantilla = undefined
          ultimas.current.alCambiarLaPlantilla?.(null)
        }
        // Cuánto toca, cuando hay con qué compararlo: la placa doblada en la mesa, o la que va donde se moldeó la plantilla. Es lo que dice si
        // el doblado sirvió (P-017 E14): una placa que calza con la plantilla toca casi entera; la recta, solo por sus puntos altos.
        const contacto =
          (placa.contorno || dondeLaPlantilla) && placa.asiento
            ? ` Toca el ${placa.asiento.contactoPct} % de su cara, a ${String(placa.asiento.holguraMediaMm).replace('.', ',')} mm de media${dondeLaPlantilla ? ', donde estuvo la plantilla' : ''}.`
            : ''
        // Asentada como un sólido (P-009), lo que importa es sobre qué fragmentos queda y si apoya en los dos; la
        // separación bajo un agujero solo se dice si no se pudo asentar.
        const delAsiento = avisoDeLaPlacaPuesta(placa, ultimas.current.piezas, ultimas.current.medidasDelFoco)
        // La placa en gancho (P-017 E17): si su punta queda bajo el acromion y a cuánto, que es lo que dice si el gancho es el que va.
        const delGancho = medirElGancho(placa, huesos)?.juicio
        decirYAvisar({
          tipo: 'placa',
          texto:
            `${placa.nombre} apoyada${placa.contorno ? ` con la forma que se le dio (${placa.contorno.texto.toLowerCase()})` : ''}: ${placa.agujerosMm.length} agujeros${placa.agujerosDelModelo ? '' : ' (repartidos a partes iguales)'}.` +
            contacto +
            (delAsiento?.texto ? ` ${delAsiento.texto}` : '') +
            (!delAsiento && separada > 1.5 ? ` Queda a ${separada.toFixed(1).replace('.', ',')} mm del hueso: apóyela donde el hueso sea más recto.` : '') +
            (delGancho ? ` ${delGancho.texto}` : '') +
            ' Muévala hacia proximal o distal, anterior o posterior, o angúlela, y pulse «Fijar la placa».' +
            (placa.avisoDeOrificios ? ` ${placa.avisoDeOrificios}` : ''),
          atencion:
            !!delAsiento?.atencion || (!delAsiento && separada > 1.5) || !!placa.avisoDeOrificios || delGancho?.juicio === 'atencion',
        })
        return
      }

      // Con un tornillo entrando, el clic no pone otro (pedido 13): ese se termina o se saca antes, como la broca puesta. Con la
      // secuencia encadenada (D-430), ese segundo clic es el que lo termina: el tornillo ya está elegido, medido y en su agujero.
      if (inst.coloca?.tipo === 'tornillo' && atornillando && ultimas.current.encadenarLaFijacion) {
        asentarElTornillo()
        return
      }
      if (inst.coloca?.tipo === 'tornillo' && atornillando) {
        t.decir?.(
          `El tornillo del agujero ${atornillando.agujero + 1} está entrando: métalo arrastrando con el botón derecho hacia arriba o pulse «Atornillar hasta el final»; «Sacar el tornillo» lo quita.`,
        )
        return
      }

      // Un tornillo o el medidor: un agujero de la placa bajo el cursor o, sin él, la trayectoria de dos clics (P-004 E9).
      const placa = imp.placa
      let agujero: number | null = agujeroForzado ?? null
      if (placa && agujero === null) {
        const golpesDePlaca = rayo.intersectObject(placa.grupo, true)
        const sobreLaPlaca = golpesDePlaca[0]?.point ?? huesoBajoElCursor()?.point
        agujero = sobreLaPlaca ? agujeroBajoElPunto(placa, sobreLaPlaca, 7) : null
      }
      // Encadenada (D-430): el clic que no cae en ningún agujero va al que está en curso, si en él toca lo que hace el instrumento
      // de la mano. Se vuelve a mirar qué falta porque el índice puede haber quedado viejo —otra placa, un agujero borrado—, y
      // entonces el clic dice «apunte a un agujero», como siempre, en vez de medir lo que no se perforó.
      if (agujero === null && agujeroForzado === undefined && placa?.fijada && ultimas.current.encadenarLaFijacion && (inst.mide || inst.coloca?.tipo === 'tornillo')) {
        const enCurso = t.agujeroDeLaSecuencia
        if (enCurso != null && !loQueFaltaPara(inst.mide ? 'medir' : 'atornillar', placa.agujeros.get(enCurso))) agujero = enCurso
      }
      const libre = t.trayectoriaDelTornillo
      if (agujero === null && libre && (inst.mide || inst.coloca?.tipo === 'tornillo')) {
        fijarEnLaTrayectoria(libre)
        return
      }
      if (!placa) {
        t.decir?.('Coloque primero una placa sobre el hueso, o marque la trayectoria del tornillo con dos clics («Marcar la trayectoria»).')
        return
      }
      if (agujero === null) {
        t.decir?.('Apunte a un agujero de la placa.')
        return
      }
      if (inst.guiaDeBroca) {
        // La guía doble (D-442) va en un óvalo de la placa fijada, antes que la broca; la de carga, con su flecha hacia la fractura.
        // Los avisos van sin agujero: con él, la secuencia encadenada tomaría ese agujero como el que sigue y pondría la broca en la
        // mano por un clic que no hizo nada.
        const { extremo, calibreMm } = inst.guiaDeBroca
        const lado = ladoDeLaFracturaEnElAgujero(placa, agujero)
        const aviso = avisoAlPonerLaGuia({
          fijada: !!placa.fijada,
          forma: formaDelAgujero(placa, agujero),
          perforado: !!placa.agujeros.get(agujero)?.perforado,
          extremo,
          ladoDeLaFractura: lado,
          agujero: agujero + 1,
        })
        if (aviso) {
          decirYAvisar({ tipo: 'aviso', texto: aviso, atencion: true })
          return
        }
        quitarLaGuia(t)
        ;(t.desviaciones ??= new Map()).set(agujero, desviacionDeLaGuia(extremo, lado ?? 1))
        let modelo: THREE.Object3D | null = null
        if (herramienta) {
          modelo = clonarConRecursos(herramienta.raiz, true)
          modelo.position.set(0, 0, 0)
          modelo.quaternion.identity()
          modelo.updateMatrixWorld(true)
          // El largo del modelo en unidades de la escena: el extremo de carga está en la otra punta.
          const largo = new THREE.Box3().setFromObject(modelo).max.y
          const normal = placa.normal.clone().normalize()
          // El modelo va con el extremo neutro en el origen, el largo a +Y y el orificio del de carga corrido 1 mm a +X (`fijacion.py`).
          // Neutra: el origen en la boca del óvalo y el largo hacia fuera. De carga: dada vuelta, con el extremo dorado abajo y el +X
          // lejos de la fractura, que es hacia donde corre la broca; así su flecha, que apunta a −X, queda mirando al foco.
          const y = extremo === 'neutro' ? normal : normal.clone().negate()
          const x = ejeDeLaPlaca(placa).clone().multiplyScalar(extremo === 'neutro' ? 1 : -(lado ?? 1))
          x.addScaledVector(y, -x.dot(y)).normalize()
          modelo.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)))
          modelo.position.copy(posicionDelAgujero(placa, agujero, 'arriba'))
          if (extremo === 'carga') modelo.position.addScaledVector(normal, largo)
          // No se pincha: el clic que sigue es el de la broca en ese agujero, y la guía lo taparía.
          modelo.traverse((o) => {
            o.raycast = () => {}
          })
          modelo.name = 'guia-de-broca-puesta'
          t.escena.add(modelo)
          modelo.updateMatrixWorld(true)
        }
        t.guiaEnElAgujero = { indice: agujero, extremo, calibreMm, modelo, url: inst.url }
        t.marcarElPuntoDeBrocado?.(agujero)
        decirYAvisar({ tipo: 'guia', texto: textoDeLaGuiaPuesta(extremo, agujero + 1), atencion: false, agujero, ...(calibreMm ? { brocaMm: calibreMm } : {}) })
        return
      }
      if (inst.guiaRoscada) {
        // La guía roscada (P-017 E7) se enrosca en un agujero con rosca de la placa fijada, antes que la broca. Los avisos van sin
        // agujero, como los de la guía doble: con él, la secuencia encadenada pondría la broca en la mano por un clic que no hizo nada.
        const { calibreMm } = inst.guiaRoscada
        const rosca = roscaDelAgujero(placa, agujero)
        const aviso = avisoAlPonerLaGuiaRoscada({
          fijada: !!placa.fijada,
          nombreDeLaPlaca: placa.nombre,
          rosca,
          perforado: !!placa.agujeros.get(agujero)?.perforado,
          calibreMm,
          agujero: agujero + 1,
        })
        if (aviso) {
          decirYAvisar({ tipo: 'aviso', texto: aviso, atencion: true })
          return
        }
        quitarLaGuia(t)
        // En un combinado se enrosca en la parte roscada, que es donde la broca entra sin desviación: si se había elegido un punto
        // corrido hacia la parte oval, se olvida.
        if (rosca === 'combinado') t.desviaciones?.delete(agujero)
        let modelo: THREE.Object3D | null = null
        if (herramienta) {
          modelo = clonarConRecursos(herramienta.raiz, true)
          modelo.position.set(0, 0, 0)
          modelo.quaternion.identity()
          modelo.updateMatrixWorld(true)
          // El modelo va con la punta roscada en el origen y el largo a +Y (`fijacion.py`): el origen en la cara de abajo de la
          // placa, porque la rosca la toma entera, y el largo hacia fuera por la normal.
          const normal = placa.normal.clone().normalize()
          const x = ejeDeLaPlaca(placa).clone()
          x.addScaledVector(normal, -x.dot(normal)).normalize()
          modelo.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, normal, new THREE.Vector3().crossVectors(x, normal)))
          modelo.position.copy(posicionDelAgujero(placa, agujero, 'abajo'))
          // No se pincha: el clic que sigue es el de la broca en ese agujero, y la guía lo taparía.
          modelo.traverse((o) => {
            o.raycast = () => {}
          })
          modelo.name = 'guia-roscada-puesta'
          t.escena.add(modelo)
          modelo.updateMatrixWorld(true)
        }
        t.guiaEnElAgujero = { indice: agujero, extremo: 'roscada', calibreMm, modelo, url: inst.url }
        t.marcarElPuntoDeBrocado?.(agujero)
        decirYAvisar({
          tipo: 'guia',
          texto: textoDeLaGuiaRoscadaPuesta(agujero + 1, rosca === 'combinado' ? 'roscada' : null),
          atencion: false,
          agujero,
          ...(calibreMm ? { brocaMm: calibreMm } : {}),
        })
        return
      }
      if (inst.mide) {
        // El orden real (P-003 E6): el medidor entra en el orificio que hizo la broca.
        if (!placa.fijada) {
          t.decir?.('Fije primero la placa (botón «Fijar la placa»): se perfora y se mide por sus agujeros.')
          return
        }
        const falta = loQueFaltaPara('medir', placa.agujeros.get(agujero))
        if (falta) {
          t.decir?.(textoDeLoQueFalta(falta, agujero, 'medir'))
          return
        }
        const medida = medirBajoElAgujero(placa, agujero, huesos)
        if (!medida) {
          t.decir?.('Bajo ese agujero no hay hueso que medir.')
          return
        }
        // El grosor en ese agujero (D-426): en una placa con la cabeza subida, el alto de la caja pedía tornillos 3 mm largos.
        const antesDelHueso = grosorEnElAgujero(placa, agujero) + medida.distanciaAlHuesoMm
        // La serie la da la broca con que se perforó el agujero (D-301): el medidor entra antes de que se elija el tornillo.
        const serie = serieDelSistema(placa.agujeros.get(agujero)?.perforado?.diametroMm)
        const sugerido = largoSugerido(medida.espesorMm, antesDelHueso, serie)
        const noAlcanza = avisoDelLargo(medida.espesorMm, antesDelHueso, serie)
        // Con lo demás del agujero —la desviación del óvalo, la rosca del machuelo—: antes se rehacía con lo perforado y lo medido.
        placa.agujeros.set(agujero, { ...placa.agujeros.get(agujero)!, medido: { espesorMm: medida.espesorMm, sugeridoMm: sugerido } })
        decirYAvisar({
          tipo: 'medida',
          texto: `Agujero ${agujero + 1}: hueso de ${medida.espesorMm.toFixed(0)} mm${
            antesDelHueso >= 1 ? ` y ${antesDelHueso.toFixed(0)} mm de placa y holgura` : ''
          }. Pida un tornillo de ${sugerido} mm.${noAlcanza ? ` ${noAlcanza}` : ''}`,
          atencion: !!noAlcanza,
          largoSugeridoMm: sugerido,
          agujero,
        })
        return
      }
      if (inst.coloca?.tipo === 'tornillo' && herramienta) {
        if (inst.coloca.soloConClavo) {
          t.decir?.('Este tornillo es de bloqueo de clavo: va por los orificios del clavo. Para una placa use el cortical, el de esponjosa o el bloqueado LCP.')
          return
        }
        // El orden real (P-003 E6): placa fijada, agujero perforado y medido.
        if (!placa.fijada) {
          t.decir?.('Fije primero la placa (botón «Fijar la placa»): el tornillo va en un agujero perforado y medido.')
          return
        }
        const falta = loQueFaltaPara('atornillar', placa.agujeros.get(agujero))
        if (falta) {
          t.decir?.(textoDeLoQueFalta(falta, agujero, 'atornillar'))
          return
        }
        // Después de lo que falta en el agujero y no antes: en el orden de la técnica, primero se perfora y se mide.
        if (faltaElDestornillador()) return
        // El diámetro que eligió el residente en la lista (P-004 E9), o el del modelo.
        const diametro = ultimas.current.diametroDeTornillo ?? inst.coloca.diametroMm
        const calibre = avisoDeCalibre(placa.agujeros.get(agujero)!.perforado!.diametroMm, diametro, claseDelTornillo(inst.coloca, inst.tornillo?.tipo))
        const habia = imp.tornillos.get(agujero)?.datos
        const puesto = colocarTornillo({
          escena: t.escena,
          plantilla: herramienta.raiz,
          placa,
          agujero,
          largoMm: ultimas.current.largoDeTornillo,
          diametroMm: diametro,
          diametroDelModeloMm: inst.coloca.diametroMm,
          largoDelModeloMm: inst.coloca.largoDelModeloMm,
          bloqueado: inst.coloca.bloqueado,
          huesos,
          implantes: imp,
          url: inst.url,
        })
        if (!puesto) {
          t.decir?.('Bajo ese agujero no hay hueso donde atornillar.')
          return
        }
        // Puesto ya está, medido y juzgado; lo que cambia (pedido 13) es que se queda en la entrada del agujero y entra con la
        // rueda, y solo al asentar la cabeza va a `implantes.tornillos`, cuenta y comprime: la compresión del óvalo es la cabeza
        // apretando contra su rampa, que no ocurre con el tornillo a medias.
        const entrada = imp.tornillos.get(agujero)!
        imp.tornillos.delete(agujero)
        // Un clic con un tornillo en la mano sobre un agujero que ya tenía el suyo lo cambia (P-013, pedido 5): el de antes ya
        // salió de la escena y de la lista, y la consola lo sabe ahora y no cuando asiente el nuevo —si este se saca a medias,
        // el panel seguiría contando el viejo—. Sin suceso: la secuencia no tiene que cambiar lo que hay en la mano.
        if (habia) ultimas.current.alFijar?.(estadoDeLaFijacion(t))
        const oval = !puesto.bloqueado && formaDelAgujero(placa, agujero) !== 'redondo'
        const traba = trabaDelBloqueado(placa, agujero, puesto)
        // El bloqueado que no se traba (D-441) no tiene rosca que lo centre: entra por el túnel, donde se perforó, como un cortical.
        const corrido = oval || (traba?.trabado === false && formaDelAgujero(placa, agujero) !== 'redondo')
        const desviacionMm = corrido ? (t.desviaciones?.get(agujero) ?? 0) : 0
        // El que no se traba —un cortical, o un bloqueado que no encontró rosca o la cruzó— entra por el túnel de la broca: si se
        // perforó torcido (P-017 E7), torcido como él, girando sobre la cabeza. El que se traba lo endereza la rosca.
        let salidaDelTornillo = placa.normal.clone().normalize()
        const tunel = placa.agujeros.get(agujero)?.tunel
        if (tunel && (!puesto.bloqueado || traba?.trabado === false)) {
          const largo = ejeDeLaPlaca(placa)
          const ancho = new THREE.Vector3().crossVectors(salidaDelTornillo, largo).normalize()
          const porElTunel = largo.clone().multiplyScalar(tunel[0]).addScaledVector(ancho, tunel[1]).addScaledVector(salidaDelTornillo, tunel[2]).normalize()
          const giro = new THREE.Quaternion().setFromUnitVectors(salidaDelTornillo, porElTunel)
          const cabeza = posicionDelAgujero(placa, agujero, 'arriba')
          entrada.grupo.position.sub(cabeza).applyQuaternion(giro).add(cabeza)
          entrada.grupo.quaternion.premultiply(giro)
          entrada.grupo.updateMatrixWorld(true)
          salidaDelTornillo = porElTunel
        }
        // La cabeza del tornillo queda donde se brocó, no en el centro del óvalo (P-004 E10).
        if (desviacionMm !== 0) entrada.grupo.position.addScaledVector(ejeDeLaPlaca(placa), desviacionMm / mmPorUnidad)
        atornillando = {
          agujero,
          entrada,
          asentado: entrada.grupo.position.clone(),
          giroAsentado: entrada.grupo.quaternion.clone(),
          salida: salidaDelTornillo,
          metidoMm: 0,
          calibre,
          oval,
          desviacionMm,
          traba,
        }
        posarElTornilloQueEntra()
        const conQue = inst.destornillador?.calza ? ` Va en la punta del ${inst.destornillador.nombre.replace(/^Destornillador/, 'destornillador')}, y al asentar la cabeza queda apretado.` : ''
        t.decir?.(
          `${textoDelTornilloQueEntra({ largoMm: puesto.largoMm, metidoMm: 0, agujero: agujero + 1 })}.${conQue} Métalo arrastrando con el botón derecho hacia arriba (Mayúsculas afina): se queda donde va mientras pide el disparo.`,
        )
      }
    }

    /** Pone el tornillo que entra donde va: lo que falta por meter asoma por la normal de la placa, girado lo que manda la rosca. */
    const posarElTornilloQueEntra = () => {
      const a = atornillando
      if (!a) return
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const grupo = a.entrada.grupo
      grupo.position.copy(a.asentado).addScaledVector(a.salida, (a.entrada.datos.largoMm - a.metidoMm) * unidadesPorMm)
      // El giro se cuenta desde el asentado hacia atrás: así, al asentar, el modelo queda exactamente como lo dejó `colocarTornillo`.
      const vueltas = giroDelTornilloRad(a.metidoMm - a.entrada.datos.largoMm, a.entrada.datos.diametroMm)
      grupo.quaternion.copy(a.giroAsentado).premultiply(new THREE.Quaternion().setFromAxisAngle(a.salida, vueltas))
      grupo.updateMatrixWorld(true)
      // El destornillador sigue a la cabeza y gira lo mismo que ella (D-440): es él quien lo mete.
      posarElDestornillador(grupo.position.clone().addScaledVector(a.salida, alcanceDeLaCabeza(grupo, a.salida, grupo.position)), a.salida, vueltas)
      ultimas.current.alCambiarElTornillo?.({ agujero: a.agujero + 1, largoMm: a.entrada.datos.largoMm, metidoMm: a.metidoMm })
      taller.current.pedirDibujo?.()
    }

    /** Asienta la cabeza: el tornillo pasa a contar, se juzga en voz alta y, en un orificio oval, comprime (P-004 E10). */
    const asentarElTornillo = () => {
      const a = atornillando
      const t = taller.current
      const placa = t.implantes?.placa
      if (!a || !t.implantes || !placa) return
      a.metidoMm = a.entrada.datos.largoMm
      a.entrada.grupo.position.copy(a.asentado)
      a.entrada.grupo.quaternion.copy(a.giroAsentado)
      a.entrada.grupo.updateMatrixWorld(true)
      atornillando = null
      esconderElDestornillador()
      ultimas.current.alCambiarElTornillo?.(null)
      t.implantes.tornillos.set(a.agujero, a.entrada)
      if (t.agujeroDeLaSecuencia === a.agujero) t.agujeroDeLaSecuencia = null
      const puesto = a.entrada.datos
      let compresion = ''
      let cargaQueNoComprime = false
      if (a.oval) {
        const lado = ladoDeLaFracturaEnElAgujero(placa, a.agujero)
        if (lado !== null) {
          // Lo que comprime depende también de la guía con que se perforó y de si en el mismo fragmento —el mismo lado de la
          // fractura— ya hay apretado uno que comprimió (D-442): su cabeza sujeta la placa, y el segundo no la corre.
          const yaComprimieron = [...t.implantes.tornillos.values()].filter(
            (x) => x.datos.carga && x.datos.agujero !== a.agujero && x.datos.agujero >= 0 && ladoDeLaFracturaEnElAgujero(placa, x.datos.agujero) === lado,
          ).length
          const resultado = juzgarLaCarga({
            resultado: resultadoDelOval(a.desviacionMm, lado, semilargoDelOval(placa)),
            guia: placa.agujeros.get(a.agujero)?.guia ?? null,
            yaComprimieronEnElFragmento: yaComprimieron,
          })
          if (resultado.mm > 0 && resultado.tecnica) puesto.carga = true
          cargaQueNoComprime = !!resultado.atencion
          compresion = aplicarLaCompresion(resultado)
        }
      }
      const rosca = notaDeLaRosca(placa.agujeros.get(a.agujero))
      if (a.traba) puesto.trabado = a.traba.trabado
      if (a.traba?.cruzadoGrados) puesto.cruzadoGrados = a.traba.cruzadoGrados
      // Sin trabar no hay apriete que juzgar: el limitador salta cuando la cabeza se traba en la rosca, y aquí no hay rosca. Decir
      // «apretado con el limitador» después de «la cabeza queda suelta» era contradecirse en la misma línea.
      const apriete = a.traba?.trabado === false ? null : apretarAlMeter(puesto)
      const suceso: SucesoDeFijacion = {
        tipo: 'tornillo',
        texto:
          `Tornillo de ${puesto.largoMm} mm en el agujero ${a.agujero + 1}: ` +
          (puesto.bicortical ? 'bicortical.' : 'solo la cortical cercana.') +
          (puesto.aviso && puesto.bicortical ? ` ${puesto.aviso}` : '') +
          (a.calibre ? ` ${a.calibre}` : '') +
          (compresion ? ` ${compresion}` : '') +
          (rosca ? ` ${rosca}` : '') +
          (a.traba ? ` ${a.traba.texto}` : '') +
          (apriete ? ` ${apriete.texto}` : ''),
        atencion: !!puesto.aviso || !!a.calibre || !!apriete?.atencion || a.traba?.trabado === false || cargaQueNoComprime,
        agujero: a.agujero,
      }
      t.decir?.(suceso.texto)
      ultimas.current.alFijar?.(estadoDeLaFijacion(t), suceso)
      t.pedirDibujo?.()
    }

    taller.current.moverElTornillo = (sentido, fino) => {
      const a = atornillando
      if (!a) return
      a.metidoMm = metidoTrasLaRueda(a.metidoMm, a.entrada.datos.largoMm, sentido, fino)
      if (estaAsentado(a.metidoMm, a.entrada.datos.largoMm)) {
        asentarElTornillo()
        return
      }
      posarElTornilloQueEntra()
      taller.current.decir?.(textoDelTornilloQueEntra({ largoMm: a.entrada.datos.largoMm, metidoMm: a.metidoMm, agujero: a.agujero + 1 }))
    }
    taller.current.terminarElTornillo = () => asentarElTornillo()
    taller.current.fijarEnElAgujero = (indice) => fijarConClic(indice)
    taller.current.reposarElDestornillador = () => {
      if (atornillando) posarElTornilloQueEntra()
      else destornilladorTrasElTornilloDeLaMano()
      taller.current.pedirDibujo?.()
    }
    taller.current.sacarElTornillo = () => {
      const a = atornillando
      if (!a) return
      atornillando = null
      // Sale con el tornillo; el de la mano vuelve a llevarlo al seguir el cursor.
      esconderElDestornillador()
      soltarGrupo(a.entrada.grupo)
      ultimas.current.alCambiarElTornillo?.(null)
      taller.current.decir?.(`Tornillo sacado del agujero ${a.agujero + 1}: el agujero sigue perforado y medido.`)
      taller.current.pedirDibujo?.()
    }

    /**
     * El clic con el cierre armado (P-013, pedido 16): sobre el plano que se pidió, lo cierra entero. Sobre otro se dice cuál
     * es cuál, que es justo lo que se aprende al cerrar por planos; el músculo de debajo de la fascia abierta vale como la
     * fascia, porque cerrarla lo cierra a él también (`HERIDAS_QUE_CIERRA`).
     */
    const cerrarConElClic = (armado: { plano: PlanoQueSeCierra; hilo: HiloDeSutura }) => {
      const t = taller.current
      const u = ultimas.current
      const avisar = (texto: string) => {
        t.decir?.(texto)
        u.alGesto?.(texto, 'atencion')
      }
      const golpe = superficieBajoElCursor()
      if (!golpe) {
        avisar(`Pique sobre ${EL_PLANO[armado.plano]}: ahí no hay nada que cerrar.`)
        return
      }
      const tocado = planoDeLaPuntada(u.piezas.find((p) => p.nodo === golpe.object.name)?.rol)
      const vale = !t.cierrePorPlanos || tocado === armado.plano || (armado.plano === 'fascia' && tocado === 'musculo')
      if (!vale) {
        avisar(
          armado.plano === 'fascia'
            ? 'Eso es la piel. La fascia se ve al fondo de la herida abierta: pique ahí.'
            : 'Eso es la fascia: la piel es el borde de arriba de la herida. Pique sobre la piel.',
        )
        return
      }
      const hecho = cerrarElPlanoDeUnClic(t, armado.plano, armado.hilo, u.milimetrosPorUnidad)
      if (!hecho) {
        avisar(`${EL_PLANO[armado.plano][0].toUpperCase()}${EL_PLANO[armado.plano].slice(1)} no tiene herida que cerrar.`)
        return
      }
      const texto =
        textoDelCierre(armado.plano, armado.hilo, vaDeADos(armado.hilo) ? hecho.puntadas / 2 : hecho.puntadas, hecho.heridas) +
        // El cierre asistido cose como quien opera: deja libre el drenaje donde cruza el labio (P-017 E16).
        (hecho.corridas > 0 ? ' Las puntadas junto al drenaje se corrieron a un lado del tubo, para no tomarlo.' : '')
      // Antes que `refrescarSutura`: si este plano era el último abierto, de ahí sale «Herida cerrada por planos: …», y en el
      // registro tiene que quedar encima de lo que cerró este clic, no debajo.
      u.alCerrarElPlano?.({ plano: armado.plano, hilo: armado.hilo, puntadas: hecho.puntadas, heridas: hecho.heridas, texto })
      refrescarSutura(t, u.milimetrosPorUnidad, u.alCoser, null, u.alHerir)
      // La lectura de `refrescarSutura` es la de quien cose a mano, puntada a puntada («Puntada 5 en fascia · 11 mm de la
      // anterior · …»): de un cierre hecho de una vez lo que vale es lo que quedó cerrado.
      t.decir?.(texto)
      avisarDelSangradoAlCerrar()
    }

    const alSubirParaCoser = (evento: PointerEvent) => {
      const clic = clicDeSutura
      clicDeSutura = null
      if (!clic) return
      if (Math.hypot(evento.clientX - clic.x, evento.clientY - clic.y) > 5) return
      if (ultimas.current.modo === 'fijar') {
        aCoordenadas(evento)
        // Con «Marcar la trayectoria» encendido el clic es la entrada o la salida, no un tornillo (P-004 E9).
        if (ultimas.current.marcandoLaTrayectoria) marcarPuntoDeLaTrayectoria()
        else fijarConClic()
        return
      }
      const armado = ultimas.current.cierreDeUnClic
      if (ultimas.current.modo === 'coser' && armado) {
        aCoordenadas(evento)
        cerrarConElClic(armado)
        return
      }
      // La tijera de hilos y el portaagujas sin hilo van en «Coser» (P-017 E15): la tijera corta los cabos del nudo que se pica, y el
      // portaagujas solo dice qué le falta.
      const enLaMano = ultimas.current.instrumento
      if (ultimas.current.modo === 'coser' && enLaMano && !enLaMano.sutura) {
        if (enLaMano.tijeraDelHilo) {
          if (!clicEnLasPartesBlandas(evento)) taller.current.decir?.('Pique sobre un nudo, o sobre sus cabos: la tijera los corta.')
          return
        }
        if (enLaMano.montaLaAguja) {
          taller.current.decir?.('El portaagujas no cose solo: coja el hilo, que la aguja llega montada en él.')
          return
        }
        // El extractor saca el corchete que se pica, y el drenaje se pone con dos clics (P-017 E16).
        if (enLaMano.quitaCorchetes) {
          quitarElCorcheteBajoElCursor(evento)
          return
        }
        if (enLaMano.drena) {
          aCoordenadas(evento)
          ponerElDrenaje()
          return
        }
      }
      const hilo = ultimas.current.instrumento?.sutura
      if (ultimas.current.modo !== 'coser' || !hilo) return
      // Sin portaagujas en la mesa no se cose (P-017 E15): la aguja no se empuja con los dedos. Los corchetes no llevan aguja.
      if (ultimas.current.instrumento?.portaagujas === null && hilo.tipo !== 'corchete') {
        const texto = avisoSinPortaagujas()
        taller.current.decir?.(texto)
        ultimas.current.alGesto?.(texto, 'atencion')
        return
      }
      aCoordenadas(evento)
      const golpe = superficieBajoElCursor()
      if (!golpe) {
        taller.current.decir?.('Pique sobre la piel o el tejido: ahí no hay nada que coser.')
        return
      }
      const t = taller.current
      if (!t.escena || !t.raiz) return
      if (!t.sutura) t.sutura = crearSutura(t.escena, hilo)
      const sutura = t.sutura
      // Cada puntada lleva su hilo (P-013, pedido 16): `sutura.hilo` ya no se cambia, porque repintaba con el último todo lo
      // cosido antes. Un hilo distinto del de la puntada anterior empieza otra línea.
      const anterior = sutura.puntos[sutura.puntos.length - 1]
      const otroHilo = !!anterior && claveDelHilo(anterior.hilo ?? sutura.hilo) !== claveDelHilo(hilo)
      // El plano de la puntada es el de la pieza que se tocó. En un caso con fascia cada hilo va a su plano: una puntada de
      // Vicryl sobre la piel, o de nailon sobre la fascia, se avisa y no cuenta (Cristóbal: «el vicryl debe ir a la fascia»).
      const plano = planoDeLaPuntada(ultimas.current.piezas.find((p) => p.nodo === golpe.object.name)?.rol)
      if (t.cierrePorPlanos) {
        const juicioDelPlano = juicioDelHiloEnElPlano(hilo, plano)
        if (!juicioDelPlano.acepta) {
          const texto = juicioDelPlano.texto ?? 'Esa puntada no va en ese plano.'
          t.decir?.(texto)
          ultimas.current.alGesto?.(texto, 'atencion')
          return
        }
      }
      if (sutura.puntos.length >= MAXIMO_DE_PUNTADAS) {
        t.decir?.(`Son ${MAXIMO_DE_PUNTADAS} puntadas: es el máximo de una sutura. Quite alguna o empiece otra.`)
        return
      }
      if (hilo.tipo === 'corchete') {
        dispararUnCorchete(golpe, hilo)
        return
      }
      const normal = normalDelGolpe(golpe)
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const nuevoPunto: PuntoDeSutura = {
        punto: [golpe.point.x, golpe.point.y, golpe.point.z],
        base: [golpe.point.x, golpe.point.y, golpe.point.z],
        normal: [normal.x, normal.y, normal.z],
        lado: ladoDelPunto(t, golpe.point, unidadesPorMm, t.cierrePorPlanos ? plano : undefined),
        // Cambiar de plano abre una línea nueva: el hilo de la fascia no se tiende hasta la piel.
        nuevaLinea:
          sutura.puntos.length === 0 ||
          !!sutura.siguienteEsNueva ||
          otroHilo ||
          (!!t.cierrePorPlanos && (sutura.puntos[sutura.puntos.length - 1].plano ?? 'piel') !== plano),
        plano,
        hilo,
        // Los cabos del nudo quedan largos hasta que una tijera los corta (P-017 E15).
        cabos: 'largo',
      }
      nuevoPunto.ref = seguirAlLabio(t, golpe, unidadesPorMm)
      sutura.puntos.push(nuevoPunto)
      sutura.siguienteEsNueva = false
      // El deslizador pasa al plano en que se acaba de coser, con la tensión que ese plano llevaba.
      if (t.cierrePorPlanos && sutura.planoActivo !== plano) {
        sutura.planoActivo = plano
        sutura.tension = sutura.tensiones[plano] ?? 0
      }
      refrescarSutura(t, ultimas.current.milimetrosPorUnidad, ultimas.current.alCoser, 'ultima', ultimas.current.alHerir)
      avisarDelSangradoAlCerrar()
      avisarSiPescaElDrenaje(sutura.puntos.length - 1)
    }

    /**
     * Un disparo de la corchetera (P-017 E16): un corchete a caballo de la herida donde se picó, con una punta en cada labio a
     * la misma altura —como los del cierre de un clic, y con su misma mordida—. El corchete aprieta lo que agarra: los labios
     * quedan afrontados ahí, sin el deslizador de la tensión de quien cose con hilo.
     */
    const dispararUnCorchete = (golpe: THREE.Intersection, hilo: HiloDeSutura) => {
      const t = taller.current
      const u = ultimas.current
      const sutura = t.sutura
      if (!sutura) return
      const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
      const ref = seguirAlLabio(t, golpe, unidadesPorMm)
      const candidatas = todasLasHeridas(t).filter((h) => h.incision === ref?.incision && (!t.cierrePorPlanos || (t.heridas?.get('piel') ?? []).includes(h)))
      // En la piel, la de verdad: la que tiene cara de dentro, como en el cierre de un clic.
      const h = candidatas.find((x) => !!x.malla.geometry.getAttribute(ATRIBUTO_DE_LA_CARA_DE_DENTRO)) ?? candidatas[0]
      const enT = ref?.t
      if (!ref || !h || enT === undefined) {
        const texto = 'Pique sobre la herida de la piel: el corchete va a caballo de sus dos labios.'
        t.decir?.(texto)
        u.alGesto?.(texto, 'atencion')
        return
      }
      const mas = puntadaSobreElLabio(h, enT, 1, MORDIDA_DEL_CIERRE_MM.piel, unidadesPorMm)
      const menos = puntadaSobreElLabio(h, enT, -1, MORDIDA_DEL_CIERRE_MM.piel, unidadesPorMm)
      if (!mas || !menos) {
        t.decir?.('Ahí la herida no tiene labios que juntar: pique más adentro de ella.')
        return
      }
      const largoMm = h.largo / unidadesPorMm
      let alMasCercanoMm: number | null = null
      for (const i of corchetesDeLaSutura(sutura.puntos, sutura.hilo)) {
        const r = sutura.puntos[i].ref
        if (!r || r.incision !== h.incision || r.t === undefined) continue
        const d = Math.abs(r.t - enT) * largoMm
        if (alMasCercanoMm === null || d < alMasCercanoMm) alMasCercanoMm = d
      }
      const plano: PlanoBlando = 'piel'
      sutura.puntos.push({ ...mas, nuevaLinea: true, plano, hilo }, { ...menos, nuevaLinea: false, plano, hilo })
      sutura.siguienteEsNueva = true
      sutura.tension = TENSION_DE_CIERRE
      if (t.cierrePorPlanos) {
        sutura.planoActivo = plano
        sutura.tensiones[plano] = TENSION_DE_CIERRE
      }
      t.corchetesDisparados = (t.corchetesDisparados ?? 0) + 1
      refrescarSutura(t, u.milimetrosPorUnidad, u.alCoser, null, u.alHerir)
      const juicio = juicioDelCorchete({ alMasCercanoMm, evertidos: u.instrumento?.everteLaPiel !== false, disparados: t.corchetesDisparados })
      t.decir?.(juicio.texto)
      u.alGesto?.(juicio.texto, juicio.juicio)
      avisarDelSangradoAlCerrar()
      avisarSiPescaElDrenaje(sutura.puntos.length - 2)
    }

    /** Si alguna de las puntadas desde `desde` toma el drenaje donde cruza el labio, se dice (P-017 E16). */
    const avisarSiPescaElDrenaje = (desde: number) => {
      const t = taller.current
      const d = t.drenaje
      const s = t.sutura
      if (!d || !s) return
      const pescan = puntadasQuePescan(
        s.puntos.map((p) =>
          p.ref && p.ref.incision !== undefined && p.ref.t !== undefined ? { incision: p.ref.incision, t: p.ref.t, lado: p.ref.lado } : null,
        ),
        d.cruces,
      )
      if (!pescan.some((i) => i >= desde)) return
      const texto = avisoDelDrenajePescado()
      t.decir?.(texto)
      ultimas.current.alGesto?.(texto, 'atencion')
    }

    /** El extractor saca el corchete que hay bajo el cursor (P-017 E16): sus dos puntas fuera, y la herida se abre ahí. */
    const quitarElCorcheteBajoElCursor = (evento: PointerEvent) => {
      const t = taller.current
      const u = ultimas.current
      const s = t.sutura
      const caja = render.domElement.getBoundingClientRect()
      const x = evento.clientX - caja.left
      const y = evento.clientY - caja.top
      let mejor: { i: number; d: number } | null = null
      for (const i of s ? corchetesDeLaSutura(s.puntos, s.hilo) : []) {
        const a = new THREE.Vector3(...s!.puntos[i].punto)
        const b = new THREE.Vector3(...s!.puntos[i + 1].punto)
        for (const q of [a.clone().lerp(b, 0.5), a, b]) {
          const v = q.project(camara)
          if (v.z > 1) continue
          const d = Math.hypot(((v.x + 1) / 2) * caja.width - x, ((1 - v.y) / 2) * caja.height - y)
          if (d <= 18 && (!mejor || d < mejor.d)) mejor = { i, d }
        }
      }
      if (!s || !mejor) {
        // Los puntos de hilo de la piel, que son los que se ven: los de la fascia quedan debajo y no se confunden con un corchete.
        const texto = avisoDelExtractor(!!s && s.puntos.some((p) => (p.hilo ?? s.hilo).tipo !== 'corchete' && (p.plano ?? 'piel') === 'piel'))
        t.decir?.(texto)
        u.alGesto?.(texto, 'atencion')
        return
      }
      // El hueco que deja: entre los corchetes de al lado en esa misma herida, a lo largo de ella.
      const quitado = s.puntos[mejor.i].ref
      const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
      const herida = quitado?.incision !== undefined ? todasLasHeridas(t).find((h) => h.incision === quitado.incision) : undefined
      s.puntos = sinElCorchete(s.puntos, mejor.i)
      s.siguienteEsNueva = true
      refrescarSutura(t, u.milimetrosPorUnidad, u.alCoser, null, u.alHerir)
      let huecoMm: number | null = null
      const enT = quitado?.t
      if (quitado && enT !== undefined && herida) {
        const enLaMisma = corchetesDeLaSutura(s.puntos, s.hilo)
          .map((i) => s.puntos[i].ref)
          .flatMap((r) => (r && r.incision === quitado.incision && r.t !== undefined ? [r.t] : []))
        const antes = Math.max(...enLaMisma.filter((x) => x <= enT))
        const despues = Math.min(...enLaMisma.filter((x) => x >= enT))
        if (Number.isFinite(antes) && Number.isFinite(despues)) huecoMm = ((despues - antes) * herida.largo) / unidadesPorMm
      }
      const texto = textoAlQuitarElCorchete(corchetesDeLaSutura(s.puntos, s.hilo).length, huecoMm)
      t.decir?.(texto)
      u.alGesto?.(texto, huecoMm !== null && huecoMm > SEPARACION_DE_LOS_CORCHETES_MM.max ? 'atencion' : 'bien')
      pedirDibujo()
    }

    /**
     * El drenaje de Redon, con dos clics (P-017 E16): el primero, en el lecho de la herida, pone la punta; el segundo, en la
     * piel de un lado, es la contraabertura por donde sale el trocar. Lo que se acepta y lo que se recorta lo dice la regla
     * (`juicioDelDrenaje`); si no se acepta, la punta queda marcada y se pica otra salida.
     */
    const ponerElDrenaje = () => {
      const t = taller.current
      const u = ultimas.current
      const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
      const avisar = (texto: string, juicio: 'bien' | 'atencion' = 'atencion') => {
        t.decir?.(texto)
        u.alGesto?.(texto, juicio)
      }
      const golpe = superficieBajoElCursor()
      if (!golpe || !t.escena) {
        avisar(avisoDeLaPuntaDelDrenaje())
        return
      }
      const deLaPiel = t.cierrePorPlanos ? (t.heridas?.get('piel') ?? []) : todasLasHeridas(t)
      if (deLaPiel.length === 0) {
        avisar('Primero la incisión: el drenaje va en el lecho de una herida abierta.')
        return
      }
      const plano = planoDelRol(u.piezas.find((p) => p.nodo === golpe.object.name)?.rol)
      const enLaPiel = plano === 'piel' || deLaPiel.some((h) => h.malla === golpe.object)
      const pendiente = t.puntaDelDrenaje
      if (!pendiente) {
        // La punta: en el lecho, bajo la fascia. Ni sobre la piel ni sobre la fascia que todavía la tapa.
        if (enLaPiel || plano === 'fascia') {
          avisar(avisoDeLaPuntaDelDrenaje())
          return
        }
        let mejor: { h: HeridaEnCapa; cerca: number; t: number } | null = null
        for (const h of deLaPiel) {
          const info = ladoDeLaHerida(h, golpe.point)
          if (info && (!mejor || info.cerca < mejor.cerca)) mejor = { h, cerca: info.cerca, t: info.t }
        }
        if (!mejor || mejor.cerca > 40 * unidadesPorMm || mejor.t < 0.03 || mejor.t > 0.97) {
          avisar(avisoDeLaPuntaDelDrenaje())
          return
        }
        const n = normalDelGolpe(golpe)
        t.puntaDelDrenaje = { punto: golpe.point.clone().addScaledVector(n, RADIO_DEL_DRENAJE_MM * unidadesPorMm), h: mejor.h }
        t.decir?.('Punta del drenaje en el lecho. Ahora pique en la piel, a un lado de la incisión y a 1 cm o más de ella: por ahí sale el trocar.')
        return
      }
      const h = pendiente.h
      const info = ladoDeLaHerida(h, golpe.point)
      if (!info) {
        avisar('Pique en la piel junto a la herida: por ahí sale el trocar.')
        return
      }
      const s = t.sutura
      const cosido = (p: PlanoBlando) => !!s && s.puntos.some((q) => (q.plano ?? 'piel') === p)
      const planoYaCerrado: PlanoDelDrenaje | null = !s || s.puntos.length === 0 ? null : !t.cierrePorPlanos ? 'piel' : cosido('fascia') ? 'fascia' : cosido('piel') ? 'piel' : null
      const normal = normalDelGolpe(golpe)
      const borde = labioEnLaPosicion(h, info.lado, info.t)?.ahora ?? sitioEnLaHerida(h, info.t, info.lado)?.punto ?? golpe.point.clone()
      const cruce = cruceBajoElLabio(borde, normal, unidadesPorMm)
      const camino = caminoBajoLaPiel(pendiente.punto, cruce, golpe.point.clone(), normal, unidadesPorMm)
      const salidaALaLineaMm = info.cerca / unidadesPorMm
      const juicio = juicioDelDrenaje({ planoYaCerrado, salidaALaLineaMm, salidaEnLaHerida: !enLaPiel, dentroMm: camino.dentroMm })
      if (!juicio.acepta) {
        avisar(juicio.texto)
        return
      }
      // Dónde cruza el labio de cada plano que atraviesa: la fascia (si el caso la tiene) y la piel.
      const planos: PlanoDelDrenaje[] = t.cierrePorPlanos ? ['fascia', 'piel'] : ['piel']
      const cruces: CruceDelDrenaje[] = []
      for (const p of planos) {
        const lista = t.cierrePorPlanos ? (t.heridas?.get(p) ?? []) : todasLasHeridas(t)
        let mejor: { h: HeridaEnCapa; info: NonNullable<ReturnType<typeof ladoDeLaHerida>> } | null = null
        for (const x of lista) {
          const i = ladoDeLaHerida(x, golpe.point)
          if (i && (!mejor || i.cerca < mejor.info.cerca)) mejor = { h: x, info: i }
        }
        if (mejor) cruces.push({ plano: p, incision: mejor.h.incision, t: mejor.info.t, lado: mejor.info.lado, largoMm: mejor.h.largo / unidadesPorMm })
      }
      if (t.drenaje) quitarElDrenaje(t.drenaje)
      t.drenaje = colocarElDrenaje(
        t.escena,
        camino,
        { perforadoDentroMm: juicio.perforadoDentroMm, recorteMm: juicio.recorteMm, salidaALaLineaMm, cruces },
        normal,
        golpe.point.clone().sub(borde),
        unidadesPorMm,
      )
      t.puntaDelDrenaje = undefined
      avisar(juicio.texto, 'bien')
      pedirDibujo()
    }

    // El arrastre con el botón derecho en curso (P-009): se declara aquí porque `alMover` lo mira.
    let arrastreDerecho: {
      x: number
      y: number
      yDeLaMuesca: number
      id: number
      movido: boolean
      delInstrumento: boolean
      /** Dónde se pidió el menú contextual con el botón aún abajo: lo que es (clic o arrastre) se sabe al soltar. */
      menu?: { x: number; y: number }
    } | null = null
    let elDerechoArrastro = false
    const alMover = (evento: PointerEvent) => {
      // Mientras el derecho maneja el instrumento, el cursor sube y baja para abrir o meter: el separador sobre el que se
      // empezó sigue siendo el activo y lo de la mano no se mueve.
      if (arrastreDerecho?.delInstrumento) return
      if (!arrastrando) {
        // Lo que se levantó con un clic (separador o pinza) sigue al cursor, y el instrumento de la mano se aparta.
        if (taller.current.separadorEnLaMano || taller.current.pinzaEnLaMano) {
          llevarLoQueSeLevanto(evento)
          return
        }
        // La rueda actúa sobre el separador que está bajo el cursor (P-003 E3): sin elegirlo con un clic, que desde P-013 abre su menú.
        if (ultimas.current.modo === 'separar' && (taller.current.separadores?.length ?? 0) > 0) {
          const ahora = performance.now()
          if (ahora - ultimaBusquedaDeSeparador > 66) {
            ultimaBusquedaDeSeparador = ahora
            aCoordenadas(evento)
            const bajo = separadorBajoElCursor()
            if (bajo && taller.current.separadorActivo !== bajo.datos.id) {
              taller.current.separadorActivo = bajo.datos.id
              ultimas.current.alSeparar?.(estadoDeLosSeparadores(taller.current))
            }
          }
        }
        // En «Mover» por trozos y con la pinza de reducción, lo que agarraría el clic se tiñe (P-013, pedido 6): antes se
        // sabía qué se había agarrado cuando ya se movía.
        if (muevePorTrozo(ultimas.current.modo, ultimas.current.moverTodo)) {
          const ahora = performance.now()
          if (ahora - ultimaBusquedaDelAgarre > 66) {
            ultimaBusquedaDelAgarre = ahora
            aCoordenadas(evento)
            resaltarLoQueSeAgarra(trozoBajoElCursor()?.object ?? null)
          }
        } else resaltarLoQueSeAgarra(null)
        // Con el inicio de una recta ya marcado, la recta provisional sigue al cursor.
        const inicio = taller.current.inicioDeLaRecta
        if (inicio && ultimas.current.modo === 'trazar') vistaPreviaDeLaRecta(evento, inicio)
        // Sin arrastre, el instrumento solo acompaña al cursor.
        seguirConLaHerramienta(evento)
        return
      }
      const { modo: modoActual } = ultimas.current
      aCoordenadas(evento)

      if (asaAgarrada) {
        moverConLaAsa(evento)
        return
      }

      if (modoActual === 'trazar' && ultimas.current.tipoDeTrazo === 'recto') {
        const desde = clicDeRecta ? { x: clicDeRecta.x, y: clicDeRecta.y } : taller.current.inicioDeLaRecta
        if (desde && Math.hypot(evento.clientX - desde.x, evento.clientY - desde.y) >= 6) vistaPreviaDeLaRecta(evento, desde)
        return
      }

      if (modoActual === 'pinzar' && levantando) {
        const t = taller.current
        const p = (t.pellizcos ?? []).find((q) => q.datos.id === levantando!.id)
        if (!p) return
        // Arrastrar hacia arriba levanta la piel: 0,12 mm por píxel, o sea unos 12 mm cada 100 px.
        if (Math.abs(levantando.y0 - evento.clientY) >= 4) levantando.movido = true
        const altura = levantando.altura0 + (levantando.y0 - evento.clientY) * 0.12
        p.datos.alturaMm = Math.min(ALTURA_MAXIMA_DEL_PELLIZCO_MM, Math.max(0, altura))
        posarPliegue(p, 1 / (ultimas.current.milimetrosPorUnidad || 1000))
        t.decir?.(`Pinza: piel levantada ${p.datos.alturaMm.toFixed(0)} mm`)
        pedirDibujo()
        return
      }

      if (modoActual === 'mover' && moviendoTodo && planoDeArrastre) {
        if (!rayo.ray.intersectPlane(planoDeArrastre, puntoAuxiliar)) return
        const delta = puntoAuxiliar.clone().sub(inicioDeArrastre)
        camara.position.sub(delta)
        controles.target.sub(delta)
        controles.update()
        pedirDibujo()
        return
      }

      if (modoActual === 'trazar') {
        const golpe = superficieBajoElCursor()
        if (!golpe) return
        const puntos = taller.current.puntosDelTrazo
        const ultimo = puntos[puntos.length - 1]
        // Se ignoran los puntos casi pegados: sin esto, un temblor de la mano
        // añade cien puntos por centímetro y la longitud medida se infla.
        if (ultimo && distancia(ultimo, golpe.point) < 0.002) return
        puntos.push({ x: golpe.point.x, y: golpe.point.y, z: golpe.point.z })
        const n = normalDelGolpe(golpe)
        taller.current.normalesDelTrazo.push({ x: n.x, y: n.y, z: n.z })
        dibujarTrazo(taller.current)
        ultimas.current.alTrazar?.([...puntos], ultimas.current.instrumento?.planoDeCorte ?? null)
        // La punta del instrumento va dibujando la incisión.
        posarHerramienta(golpe, ultimo ? new THREE.Vector3(golpe.point.x - ultimo.x, golpe.point.y - ultimo.y, golpe.point.z - ultimo.z) : undefined)
        pedirDibujo()
        return
      }

      // La broca no sigue al cursor mientras perfora: va por la trayectoria que
      // tenía al empezar, y mover el ratón con el botón pulsado no la desvía.
      if (modoActual === 'perforar') return

      if ((modoActual === 'mover' || modoActual === 'reducir') && piezaAgarrada && margenDelAgarre && !margenDelAgarre.superado) {
        if (!superaElMargen(evento.clientX - margenDelAgarre.x, evento.clientY - margenDelAgarre.y)) return
        margenDelAgarre.superado = true
        // Sostenido por la Weber cerrada o por una aguja que cruza el foco (P-017 E13): el arrastre no lo mueve, y se dice por qué.
        const motivo = porQueNoSeMueveLaPieza(taller.current, ultimas.current, piezaAgarrada)
        if (motivo) {
          taller.current.decir?.(motivo)
          piezaAgarrada = null
          arrastreEnEje = null
          clicParaLaPinza = null
          return
        }
        if (arrastreEnEje) {
          arrastreEnEje.x = evento.clientX
          arrastreEnEje.y = evento.clientY
        }
        if (planoDeArrastre) rayo.ray.intersectPlane(planoDeArrastre, inicioDeArrastre)
      }

      if ((modoActual === 'mover' || modoActual === 'reducir') && arrastreEnEje && piezaAgarrada) {
        const menu = ultimas.current.movimientoPorEje
        if (!menu) return
        const a = arrastreEnEje
        const caja = render.domElement.getBoundingClientRect()
        const fisico = ejeFisicoDelMovimiento(menu.accion, menu.eje)
        const letra = letraDelEje(fisico, ultimas.current.ejeLargo)
        let traslacion = new THREE.Vector3()
        let giro = new THREE.Quaternion()
        let valor: number
        const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
        const v = vectorDelEje(fisico, ultimas.current.ejeLargo)
        const eje = new THREE.Vector3(v[0], v[1], v[2])
        const bola = modoActual === 'reducir' ? empujeDeLaBola(piezaAgarrada) : null
        if (bola && menu.accion !== 'trasladar') {
          taller.current.decir?.('La pinza de bola empuja: no angula ni rota el trozo. Para girarlo, use otra pinza.')
          return
        }
        if (menu.accion === 'trasladar') {
          // Mayúsculas afina: la quinta parte, para llevarlo a una cifra sin acercar la vista.
          traslacion = desplazamientoDelArrastre(camara, a.pivote, evento.clientX - a.x, evento.clientY - a.y, Math.max(1, caja.height), letra)
          if (evento.shiftKey) traslacion.multiplyScalar(0.2)
          if (bola) {
            const e = empujarConLaBola([traslacion.x / unidadesPorMm, traslacion.y / unidadesPorMm, traslacion.z / unidadesPorMm], bola)
            traslacion.set(...e.movimientoMm).multiplyScalar(unidadesPorMm)
          }
          valor = traslacion.dot(eje) / unidadesPorMm
        } else {
          valor = gradosDelArrastre(evento.clientX - a.x, evento.shiftKey)
          giro = new THREE.Quaternion().setFromAxisAngle(eje, radianes(valor))
        }
        const { posicion, rotacion } = colocarEnElMundo(a.inicial, a.inversaDelPadre, a.pivote, traslacion, giro)
        piezaAgarrada.position.copy(posicion)
        piezaAgarrada.quaternion.copy(rotacion)
        taller.current.decir?.(lecturaDelMovimiento(menu.accion, menu.eje, valor))
        pedirDibujo()
        return
      }

      if ((modoActual === 'mover' || modoActual === 'reducir') && planoDeArrastre && piezaAgarrada) {
        if (!rayo.ray.intersectPlane(planoDeArrastre, puntoAuxiliar)) return
        const pedido = puntoAuxiliar.clone().sub(inicioDeArrastre)
        // Con la pinza de bola (P-017 E13), de lo que se arrastra queda solo lo que empuja hacia dentro del hueso.
        const bola = modoActual === 'reducir' ? empujeDeLaBola(piezaAgarrada) : null
        if (bola) {
          const mmPorUnidad = ultimas.current.milimetrosPorUnidad || 1000
          const e = empujarConLaBola([pedido.x * mmPorUnidad, pedido.y * mmPorUnidad, pedido.z * mmPorUnidad], bola)
          pedido.set(...e.movimientoMm).divideScalar(mmPorUnidad)
        }
        piezaAgarrada.position.copy(posicionAlEmpezar).add(pedido)
        pedirDibujo()
      }
    }

    const alSubir = (evento?: PointerEvent) => {
      if (!arrastrando) return
      arrastrando = false
      planoDeArrastre = null
      moviendoTodo = false
      controles.enabled = true

      const modoAlSoltar = ultimas.current.modo
      if (modoAlSoltar === 'trazar') {
        if (ultimas.current.tipoDeTrazo === 'recto') terminarLaRecta(evento)
        else cortarConElTrazo()
      }
      if (modoAlSoltar === 'pinzar' && levantando) {
        const t = taller.current
        const hecho = levantando
        levantando = null
        const p = (t.pellizcos ?? []).find((q) => q.datos.id === hecho.id)
        if (p && !hecho.movido) {
          // Un clic sin arrastre levanta la pinza para reubicarla (P-003 E3).
          levantarPinza(t, ultimas.current, p)
          esconderHerramienta()
        } else if (p && p.datos.alturaMm < 1.5) {
          // Una pinza que se baja hasta la piel suelta el pliegue: es la forma de quitarla con el ratón.
          soltarPellizcos(t, ultimas.current, hecho.id)
          t.decir?.('')
        } else {
          avisarPellizcos(t, ultimas.current)
          t.decir?.('')
        }
      }
      // Soltar el ratón detiene el avance pero **no** retira la broca (P-004 E8): se queda en el hoyo hasta «Retirar». Con la
      // secuencia encadenada (D-430), la que ya llegó a la cortical opuesta —o se pasó— sí sale: ese hoyo está terminado y lo
      // que sigue es medirlo, que no llegaba hasta retirarla a mano. La que va a medias se queda, que es cuando se suelta para
      // pedir un disparo; y la aguja de Kirschner también, porque se queda puesta y no se mide.
      if (perforando) {
        perforando.avanzando = false
        if (!retirarSiLlegoAlFondo()) avisarDeLaBroca(true)
      }

      const f = taller.current.fragmento
      const origen = taller.current.origenDelFragmento
      // Se avisa del desplazamiento, no de la posición: es lo que devuelve
      // `estadoDelFragmento` y lo que espera `colocarFragmento`, y así el dato
      // del fragmento sale por un solo camino. Sin origen no hay contra qué
      // medir y no se avisa: inventar un cero aquí es lo que hacía que un caso
      // saliera ya reducido.
      // Lo que se tocó: el trozo agarrado con el ratón o el que se movió con un asa. Los dos avisan igual.
      if (clicParaLaPinza) {
        const clic = clicParaLaPinza
        clicParaLaPinza = null
        if (evento && Math.hypot(evento.clientX - clic.x, evento.clientY - clic.y) < 5) tomarConLaPinza(clic.golpe, clic.pieza)
      }
      const tocada = piezaAgarrada ?? (asaAgarrada ? elegida : null)
      const eraElFragmento = !!f && !!tocada && (tocada === f || perteneceA(tocada, f))
      piezaAgarrada = null
      arrastreEnEje = null
      if (asaAgarrada) {
        asaAgarrada = null
        taller.current.decir?.('')
        try {
          if (evento && render.domElement.hasPointerCapture(evento.pointerId)) render.domElement.releasePointerCapture(evento.pointerId)
        } catch {
          // La captura ya se había soltado.
        }
      }
      // Mover otro trozo no cambia lo que el caso mide: solo el fragmento declarado alimenta las medidas.
      if ((ultimas.current.modo === 'mover' || ultimas.current.modo === 'reducir') && f && origen && eraElFragmento) {
        ultimas.current.alMoverFragmento?.(desplazamientoDesde(origen.posicion, f.position), {
          x: grados(f.rotation.x - origen.rotacion.x),
          y: grados(f.rotation.y - origen.rotacion.y),
          z: grados(f.rotation.z - origen.rotacion.z),
        })
      }
    }

    /**
     * La rueda. Con un instrumento que se maneja con ella, la rueda es del instrumento; con Ctrl o Mayúsculas
     * (y el pellizco del trackpad, que el navegador manda como rueda con Ctrl) acerca el modelo a mano, porque
     * `OrbitControls` tiene el zoom apagado mientras el instrumento la usa.
     */
    // --- el arrastre con el botón derecho: lo que antes hacía la rueda (P-009, mejora de uso 7) -----------------
    // La rueda acerca siempre. Antes, con un instrumento que la usaba, la rueda abría el separador o metía la broca y
    // acercar pedía Ctrl: el mismo gesto hacía dos cosas según lo que hubiera en la mano, y el residente que quería mirar
    // de cerca abría la herida sin querer. Ahora lo del instrumento se hace arrastrando con el botón derecho —hacia
    // arriba, lo que era la rueda hacia delante: abre, mete, alarga—, una muesca cada diez píxeles, con las mismas
    // Mayúsculas de antes. Un clic derecho sin arrastre sigue siendo un clic: retira la broca, o abre el menú de los
    // instrumentos en la consola. Mientras el instrumento lo usa, el derecho no desplaza la vista (`enablePan`).
    const PIXELES_POR_MUESCA = 10
    const alBajarConElDerecho = (evento: PointerEvent) => {
      if (evento.button !== 2) return
      elDerechoArrastro = false
      const u = ultimas.current
      arrastreDerecho = {
        x: evento.clientX,
        y: evento.clientY,
        yDeLaMuesca: evento.clientY,
        id: evento.pointerId,
        movido: false,
        delInstrumento: Boolean(u.capturaLaRueda && u.alRueda),
      }
    }
    const alMoverConElDerecho = (evento: PointerEvent) => {
      const a = arrastreDerecho
      if (!a || evento.pointerId !== a.id) return
      // Cuatro píxeles separan un clic de un arrastre: también cuando el derecho desplaza la vista, que soltado tras
      // desplazarla no tiene que abrir el menú.
      if (!a.movido && Math.hypot(evento.clientX - a.x, evento.clientY - a.y) > 4) a.movido = true
      const alRueda = ultimas.current.alRueda
      if (!a.delInstrumento || !alRueda) return
      const muescas = Math.trunc((evento.clientY - a.yDeLaMuesca) / PIXELES_POR_MUESCA)
      if (muescas === 0) return
      a.yDeLaMuesca += muescas * PIXELES_POR_MUESCA
      const delta = Math.sign(muescas) * 100
      // Con Mayúsculas, lo fino del instrumento si lo tiene (las mandíbulas, la quinta parte de la broca); si no, lo de
      // siempre. Con la rueda, unas Mayúsculas que el instrumento no usaba acercaban la vista; aquí no hay nada que
      // acercar, y un arrastre que no hiciera nada parecería roto.
      for (let i = 0; i < Math.abs(muescas); i++) {
        if (!(evento.shiftKey && alRueda(delta, true))) alRueda(delta, false)
      }
    }
    const alSoltarConElDerecho = (evento: PointerEvent) => {
      const a = arrastreDerecho
      if (!a || evento.pointerId !== a.id) return
      arrastreDerecho = null
      elDerechoArrastro = a.movido
      if (a.delInstrumento && a.movido) retirarSiLlegoAlFondo()
      // El menú contextual llegó al pulsar (macOS, Linux): era un clic si no hubo arrastre, y se atiende ahora.
      if (a.menu && !a.movido) clicDerechoLimpio(a.menu.x, a.menu.y)
    }
    superficie.addEventListener('pointerdown', alBajarConElDerecho)
    superficie.addEventListener('pointermove', alMoverConElDerecho)
    superficie.addEventListener('pointerup', alSoltarConElDerecho)
    superficie.addEventListener('pointercancel', alSoltarConElDerecho)

    // --- el giro libre y la órbita de la sala -----------------------------------------------------------
    // `OrbitControls` orbita con el «arriba» fijo, y por eso el miembro no se podía acostar. Con el giro libre
    // el arrastre gira la cámara alrededor del modelo con los ejes de la pantalla (`girarLaVista`) y no tiene
    // polos. Se hace aparte y no tocando los controles: ellos siguen haciendo el zoom y los demás gestos.
    //
    // Con el paciente acostado, el arrastre de siempre tampoco es de los controles: rodea la mesa
    // (`orbitarEnLaSala`). Su polo era el lado del paciente, y desde el lado es justo desde donde se opera.
    /**
     * La vertical de la sala, si el paciente está acostado. Con camilla es la normal del colchón, que sigue a la
     * vuelta del paciente; sin ella, la de «Supino» o «Prono». «De pie» pedido con su botón conserva el orbitar de
     * siempre, alrededor del hueso: es la vista anatómica, y se pide para eso.
     */
    const verticalDeLaSala = (): Vec3 | null => {
      const posicion = taller.current.posicion
      if (posicion === 'de-pie') return null
      const delColchon = campo.arriba()
      if (delColchon) return delColchon.toArray() as Vec3
      return posicion ? verticalDeLaPosicion(posicion, ultimas.current.ejeLargo) : null
    }
    taller.current.verticalDeLaSala = verticalDeLaSala
    let girando: { x: number; y: number; id: number; sala: Vec3 | null } | null = null
    // Antes que `OrbitControls`, que decide al bajar si ese arrastre gira (`enableRotate`), y en la fase de captura,
    // que es la única que llega antes que él: está colgado del lienzo, dentro de esta superficie. Se pregunta en cada
    // gesto porque lo que lo decide —el colchón que llega, el botón de posición— no avisa al efecto de los modos.
    const alBajarAntesQueLosControles = () => {
      controles.enableRotate = rotanLosControles(ultimas.current.modo, ultimas.current.giroLibre, verticalDeLaSala())
    }
    superficie.addEventListener('pointerdown', alBajarAntesQueLosControles, { capture: true })
    const alBajarParaGirar = (evento: PointerEvent) => {
      const u = ultimas.current
      if (evento.button !== 0 || !arrastreGiraLaVista(u.modo)) return
      // Un segundo dedo es el pellizco de los controles, que acercan y desplazan: el giro del primero se acaba ahí.
      // Antes el segundo tomaba el relevo y pellizcar giraba la vista a la vez.
      if (girando) {
        girando = null
        return
      }
      const sala = u.giroLibre ? null : verticalDeLaSala()
      // Mientras el paciente rueda (`darLaVuelta`) los controles están apagados y la cámara es de la vuelta.
      if (!u.giroLibre && (!sala || !controles.enabled)) return
      girando = { x: evento.clientX, y: evento.clientY, id: evento.pointerId, sala }
      // Seguir al puntero aunque salga del lienzo; si el navegador no lo deja (puntero ya soltado), el giro sigue igual.
      try {
        render.domElement.setPointerCapture(evento.pointerId)
      } catch {
        // sin captura
      }
    }
    const alMoverParaGirar = (evento: PointerEvent) => {
      if (!girando || evento.pointerId !== girando.id) return
      const dx = evento.clientX - girando.x
      const dy = evento.clientY - girando.y
      girando = { ...girando, x: evento.clientX, y: evento.clientY }
      if (dx === 0 && dy === 0) return
      if (girando.sala) {
        // Rodear la mesa no cambia la posición del paciente, como no la cambiaba orbitar: el botón sigue marcado.
        const minima = campo.decubito() ? ELEVACION_MINIMA_CON_CAMILLA : ELEVACION_MINIMA_SIN_CAMILLA
        aplicarLaPose(camara, controles, orbitarEnLaSala(poseActual(camara, controles), girando.sala, dx, dy, minima))
        pedirDibujo()
        return
      }
      aplicarLaPose(camara, controles, girarLaVista(poseActual(camara, controles), dx, dy))
      taller.current.posicion = undefined
      ultimas.current.alGirarLaVista?.()
      pedirDibujo()
    }
    const alSoltarParaGirar = (evento: PointerEvent) => {
      if (!girando || evento.pointerId !== girando.id) return
      girando = null
      try {
        render.domElement.releasePointerCapture(evento.pointerId)
      } catch {
        // ya estaba suelto
      }
    }
    superficie.addEventListener('pointerdown', alBajarParaGirar)
    superficie.addEventListener('pointermove', alMoverParaGirar)
    superficie.addEventListener('pointerup', alSoltarParaGirar)
    superficie.addEventListener('pointercancel', alSoltarParaGirar)

    // --- la mesa de la arsenalera: pincharla pide un instrumento, y en «Libre» se arrastra ----------------------------
    const rayoDeLaArsenalera = new THREE.Raycaster()
    const punteroDeLaArsenalera = new THREE.Vector2()
    /** El rayo del cursor hasta la mesa, si la toca antes que al paciente; `null` si no la toca o algo del modelo la tapa. */
    const rayoALaArsenalera = (evento: PointerEvent): THREE.Ray | null => {
      if (!arsenalera.lista()) return null
      const caja = render.domElement.getBoundingClientRect()
      punteroDeLaArsenalera.set(((evento.clientX - caja.left) / caja.width) * 2 - 1, -((evento.clientY - caja.top) / caja.height) * 2 + 1)
      rayoDeLaArsenalera.setFromCamera(punteroDeLaArsenalera, camara)
      const distancia = arsenalera.distancia(rayoDeLaArsenalera.ray)
      if (distancia === null) return null
      // Lo de delante manda: con la pierna entre la cámara y la mesa, el clic es para la pierna.
      const raiz = taller.current.raiz
      const delModelo = raiz
        ? rayoDeLaArsenalera.intersectObject(raiz, true).find((g) => g.object.visible && !esDeInterfazDelModelo(g.object))
        : undefined
      return delModelo && delModelo.distance < distancia ? null : rayoDeLaArsenalera.ray
    }
    /**
     * Lo que pasa desde que se pulsó sobre la mesa. En los sitios fijos no se adueña del gesto —arrastrar desde ella
     * sigue girando la vista, que es lo que espera quien arrastra—, y solo un clic sin moverse pide el instrumento. En
     * «Libre» sí: arrastrarla la lleva por el suelo, y para girar la vista se arrastra desde otra parte.
     */
    let sobreLaArsenalera: {
      x: number
      y: number
      id: number
      libre: boolean
      movida: boolean
      agarre: { x: number; z: number } | null
      altura?: number
    } | null = null
    const alBajarSobreLaArsenalera = (evento: PointerEvent) => {
      if (evento.button !== 0 || sobreLaArsenalera) return
      const rayoDeAhora = rayoALaArsenalera(evento)
      if (!rayoDeAhora) return
      const libre = ultimas.current.lugarDeLaMesa === 'libre'
      let agarre: { x: number; z: number } | null = null
      let altura: number | undefined
      if (libre) {
        // Se agarra por donde se pinchó, y a su altura: la mesa no salta a ponerse con su centro bajo el cursor, y lo
        // pinchado sigue bajo él mientras se arrastra.
        altura = arsenalera.alturaDelToque(rayoDeAhora) ?? undefined
        const agarrado = arsenalera.enElPlano(rayoDeAhora, altura)
        const sitio = arsenalera.colocacion()
        agarre = agarrado && sitio ? { x: sitio.x - agarrado.x, z: sitio.z - agarrado.z } : null
        // En la fase de captura y antes que nadie: ni los controles ni las herramientas se enteran de este gesto.
        evento.stopPropagation()
        try {
          superficie.setPointerCapture(evento.pointerId)
        } catch {
          // sin captura, el arrastre sigue mientras el cursor esté sobre el lienzo
        }
      }
      sobreLaArsenalera = { x: evento.clientX, y: evento.clientY, id: evento.pointerId, libre, movida: false, agarre, altura }
    }
    let puntoArrastrado: { x: number; z: number } | null = null
    let cursorAntesDeLaArsenalera: string | null = null
    const alMoverSobreLaArsenalera = (evento: PointerEvent) => {
      const s = sobreLaArsenalera
      if (!s) {
        // Sin pulsar, el cursor dice que la mesa se puede pinchar. Solo si nadie más está cambiando el cursor.
        if (evento.buttons !== 0) return
        const encima = !!rayoALaArsenalera(evento)
        const estilo = render.domElement.style
        if (encima && cursorAntesDeLaArsenalera === null) {
          cursorAntesDeLaArsenalera = estilo.cursor
          estilo.cursor = 'pointer'
        } else if (!encima && cursorAntesDeLaArsenalera !== null) {
          if (estilo.cursor === 'pointer') estilo.cursor = cursorAntesDeLaArsenalera
          cursorAntesDeLaArsenalera = null
        }
        return
      }
      if (evento.pointerId !== s.id) return
      if (Math.hypot(evento.clientX - s.x, evento.clientY - s.y) > MARGEN_PARA_ARRASTRAR_PX) s.movida = true
      if (!s.libre || !s.movida) return
      // Con la captura del puntero en la superficie, el evento ya no baja al lienzo: llega a ella misma, y ahí
      // `stopPropagation` no frena a sus otros oyentes. Los de las herramientas no tienen nada que hacer con este gesto.
      evento.stopImmediatePropagation()
      const caja = render.domElement.getBoundingClientRect()
      punteroDeLaArsenalera.set(((evento.clientX - caja.left) / caja.width) * 2 - 1, -((evento.clientY - caja.top) / caja.height) * 2 + 1)
      rayoDeLaArsenalera.setFromCamera(punteroDeLaArsenalera, camara)
      const bajoElCursor = arsenalera.enElPlano(rayoDeLaArsenalera.ray, s.altura)
      if (!bajoElCursor || !s.agarre) return
      puntoArrastrado = { x: bajoElCursor.x + s.agarre.x, z: bajoElCursor.z + s.agarre.z }
      const decubito = campo.decubito() ?? 'supino'
      arsenalera.colocar(colocarLaMesa('libre', { decubito, zDeLaZona: 0, libre: puntoArrastrado, giroAnterior: giroDelUltimoSitio }), 0)
    }
    const alSoltarSobreLaArsenalera = (evento: PointerEvent) => {
      const s = sobreLaArsenalera
      if (!s || evento.pointerId !== s.id) return
      sobreLaArsenalera = null
      if (s.libre) {
        evento.stopImmediatePropagation()
        try {
          superficie.releasePointerCapture(evento.pointerId)
        } catch {
          // ya estaba suelto
        }
      }
      if (evento.type === 'pointercancel') return
      if (!s.movida) {
        ultimas.current.alPincharLaMesa?.()
        return
      }
      if (s.libre && puntoArrastrado) {
        ultimas.current.alMoverLaMesa?.(puntoArrastrado)
        puntoArrastrado = null
      }
    }
    superficie.addEventListener('pointerdown', alBajarSobreLaArsenalera, { capture: true })
    superficie.addEventListener('pointermove', alMoverSobreLaArsenalera, { capture: true })
    superficie.addEventListener('pointerup', alSoltarSobreLaArsenalera, { capture: true })
    superficie.addEventListener('pointercancel', alSoltarSobreLaArsenalera, { capture: true })

    superficie.addEventListener('pointerdown', alBajar)
    superficie.addEventListener('pointerdown', alBajarParaCoser)
    /**
     * Quien pincha algo tapado tiene que saber por qué no pasó nada (P-014 E5). Va el último de los que escuchan el
     * clic: para entonces cada herramienta ya lanzó sus rayos, y si alguno dio con el paño o con el colchón quedó
     * apuntado en `tapadoEnEsteGesto`. Orbitando no se dice nada: ahí el clic no iba a tocar el modelo.
     */
    let relojDeLoTapado = 0
    const alBajarSobreLoTapado = (evento: PointerEvent) => {
      if (evento.button !== 0 || !tapadoEnEsteGesto || ultimas.current.modo === 'orbitar') return
      const texto = avisoDeLoTapado(tapadoEnEsteGesto)
      taller.current.decir?.(texto)
      window.clearTimeout(relojDeLoTapado)
      // Se quita solo, y solo si sigue siendo este: otra lectura que haya llegado después no es suya para borrarla.
      relojDeLoTapado = window.setTimeout(() => {
        if (vivo && lectura.textContent === texto) taller.current.decir?.('')
      }, 3200)
    }
    superficie.addEventListener('pointerdown', alBajarSobreLoTapado)
    superficie.addEventListener('pointerup', alSubirParaCoser)
    superficie.addEventListener('pointerup', alSubirParaSeparar)
    superficie.addEventListener('pointerup', alSubirParaDisecar)
    const alSubirParaSoltarElTrozo = (evento: PointerEvent) => {
      const clic = clicEnElVacio
      clicEnElVacio = null
      if (clic && elegida && Math.hypot(evento.clientX - clic.x, evento.clientY - clic.y) < 5) {
        elegirLaPieza(null)
        gizmoAlDia()
        pedirDibujo()
      }
    }
    superficie.addEventListener('pointerup', alSubirParaSoltarElTrozo)
    // Esc deshace una línea recta que se empezó y no se terminó.
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && taller.current.inicioDeLaRecta) {
        cancelarLaRecta(taller.current)
        pedirDibujo()
      }
      // Esc devuelve a su sitio lo que se levantó con un clic y todavía no se dejó (P-003 E3).
      if (e.key === 'Escape' && (taller.current.separadorEnLaMano || taller.current.pinzaEnLaMano)) {
        devolverLoQueSeLevanto(taller.current, ultimas.current)
      }
    }
    window.addEventListener('keydown', alTeclear)
    superficie.addEventListener('pointermove', alMover)
    superficie.addEventListener('pointerup', alSubir)
    superficie.addEventListener('pointerleave', alSubir)
    superficie.addEventListener('pointerleave', esconderHerramienta)
    const sinTinteDelAgarre = () => resaltarLoQueSeAgarra(null)
    superficie.addEventListener('pointerleave', sinTinteDelAgarre)
    // El botón derecho retira la broca puesta (P-004 E8): es el gesto de sacarla, junto a «Retirar» y Esc.
    const clicDerechoLimpio = (x: number, y: number) => {
      if (perforando) {
        terminarPerforacion()
        return
      }
      // Sobre algo puesto en el paciente, su menú (P-013, pedido 7); en cualquier otro sitio, los instrumentos (P-009,
      // mejora de uso 9).
      if (ultimas.current.alPincharUnObjeto && !taller.current.separadorEnLaMano && !taller.current.pinzaEnLaMano) {
        aCoordenadas({ clientX: x, clientY: y } as PointerEvent)
        const puesto = objetoPuestoBajoElCursor()
        if (puesto) {
          ultimas.current.alPincharUnObjeto(puesto, x, y)
          return
        }
      }
      ultimas.current.alAbrirElMenu?.(x, y)
    }

    // --- el menú de lo puesto en el paciente (P-013, pedidos 7 y 14) ----------------------------------------------
    // Un clic con el izquierdo sobre algo puesto abre su menú en la consola, en vez de lo que el modo haría con ese clic:
    // agarrar el hueso de debajo, empezar un trazo, levantar el separador. Se decide en la fase de captura de la superficie,
    // antes que los demás manejadores y que `OrbitControls`, y solo si lo puesto está a la vista: tapado por la piel no se
    // pincha. Fijar y perforar quedan fuera, porque ahí el clic sobre la placa elige su agujero; y en «Pinzar» las pinzas de
    // piel siguen levantándose con un clic y tensándose con el arrastre (su menú está en el clic derecho y en «En uso»).
    // En «Mirar» el arrastre que empieza sobre la placa sigue girando la vista: allí solo cuenta el clic sin arrastre. Cuándo se
    // abre y cuándo no lo decide `elIzquierdoAbreElMenu` (`menuDelObjeto.ts`); en «Coser», con el cierre armado o con un
    // instrumento en la mano, el clic es del cierre y no abre el menú de la placa que haya debajo (P-019 E2).
    let clicSobreUnObjeto: { x: number; y: number; id: number; objeto: ObjetoPuesto } | null = null
    const alBajarSobreUnObjeto = (evento: PointerEvent) => {
      clicSobreUnObjeto = null
      if (evento.button !== 0 || !ultimas.current.alPincharUnObjeto) return
      const t = taller.current
      if (t.separadorEnLaMano || t.pinzaEnLaMano) return
      const modo = ultimas.current.modo
      if (!elIzquierdoAbreElMenu(modo, { cierreArmado: !!ultimas.current.cierreDeUnClic, instrumentoEnLaMano: !!ultimas.current.instrumento })) return
      aCoordenadas(evento)
      const objeto = objetoPuestoBajoElCursor()
      if (!objeto || (modo === 'pinzar' && objeto.tipo === 'pinza-de-piel')) return
      // Con la Verbrugge en la mano, el clic en la placa es para sujetarla contra el hueso (P-017 E13): si ganara el menú, la pinza
      // no tendría dónde cerrarse. Se vio en el navegador: el clic abría «Retirar la placa». Sin la Verbrugge, su menú como siempre.
      if (modo === 'reducir' && objeto.tipo === 'placa' && ultimas.current.instrumento?.reduce?.tipo === 'garra') return
      clicSobreUnObjeto = { x: evento.clientX, y: evento.clientY, id: evento.pointerId, objeto }
      if (modo !== 'orbitar') evento.stopImmediatePropagation()
    }
    const alSoltarSobreUnObjeto = (evento: PointerEvent) => {
      const c = clicSobreUnObjeto
      clicSobreUnObjeto = null
      if (!c || evento.pointerId !== c.id) return
      if (superaElMargen(evento.clientX - c.x, evento.clientY - c.y, MARGEN_PARA_ARRASTRAR_PX)) return
      ultimas.current.alPincharUnObjeto?.(c.objeto, evento.clientX, evento.clientY)
    }
    superficie.addEventListener('pointerdown', alBajarSobreUnObjeto, true)
    window.addEventListener('pointerup', alSoltarSobreUnObjeto, true)
    const alClicDerecho = (evento: MouseEvent) => {
      evento.preventDefault()
      // En Windows el menú contextual sale al soltar, y para entonces ya se sabe si hubo arrastre. En macOS y en Linux
      // sale al pulsar, con el arrastre aún por empezar: abrir ahí el menú taparía el lienzo justo cuando se iba a abrir
      // el separador. Se apunta y lo decide `alSoltarConElDerecho`.
      if (arrastreDerecho) {
        arrastreDerecho.menu = { x: evento.clientX, y: evento.clientY }
        return
      }
      // Tras un arrastre con el derecho —meter la broca, abrir el separador, desplazar la vista— soltar no es un clic.
      if (elDerechoArrastro) {
        elDerechoArrastro = false
        return
      }
      clicDerechoLimpio(evento.clientX, evento.clientY)
    }
    superficie.addEventListener('contextmenu', alClicDerecho)

    // --- acercar como se mira (P-012 E5) ----------------------------------------------------------------------------
    // La rueda acerca hacia lo que hay bajo el cursor y no hacia el centro de la vista (`acercarComoSeMira.ts`). Va en la
    // fase de captura de la superficie, antes de que la rueda llegue al lienzo: `OrbitControls` la escucha ahí y acercaría
    // también, a su manera. Su zoom no se apaga, porque es el mismo que atiende el pellizco de dos dedos en una tableta.
    let focoDeLaRueda: { x: number; y: number; cuando: number; punto: THREE.Vector3 | null } | null = null
    const alRodar = (evento: WheelEvent) => {
      evento.preventDefault()
      evento.stopPropagation()
      const muescas = muescasDeLaRueda(evento)
      if (muescas === 0) return
      // El punto bajo el cursor se busca una vez por gesto: la homotecia lo deja quieto en la pantalla, así que mientras
      // el cursor no se mueve sigue siendo el mismo, y cada rayo recorre el modelo entero. Un gesto nuevo lo busca de
      // nuevo, porque entre medias la vista pudo moverse sola (el encuadre de un paso).
      const ahora = performance.now()
      const f = focoDeLaRueda
      if (!f || ahora - f.cuando > 250 || Math.hypot(evento.clientX - f.x, evento.clientY - f.y) > 2) {
        apuntarA(evento.clientX, evento.clientY)
        const golpe = superficieBajoElCursor()
        focoDeLaRueda = { x: evento.clientX, y: evento.clientY, cuando: ahora, punto: golpe ? golpe.point.clone() : null }
      } else {
        f.cuando = ahora
      }
      const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
      const vista = acercarHacia(
        { camara: camara.position.toArray(), mirado: controles.target.toArray() },
        (focoDeLaRueda?.punto ?? controles.target).toArray(),
        muescas,
        { minimo: MAS_CERCA_MM * unidadesPorMm, maximo: MAS_LEJOS_MM * unidadesPorMm },
      )
      if (!vista) return
      // Acercar a mano para el movimiento de cámara que estuviera en curso: el último gesto manda.
      taller.current.turnoDeLaCamara = (taller.current.turnoDeLaCamara ?? 0) + 1
      camara.position.fromArray(vista.camara)
      controles.target.fromArray(vista.mirado)
      controles.update()
      pedirDibujo()
    }
    superficie.addEventListener('wheel', alRodar, { capture: true, passive: false })

    // El doble clic centra la vista donde se pulsa (P-012 E5), sin acercar: después la vista gira alrededor de ese punto.
    // Solo mirando («Mirar») o leyendo fichas, donde un clic no hace nada en el paciente: con el bisturí o la broca, los
    // dos clics del doble clic ya habrían marcado o perforado antes de que llegara.
    const alDobleClic = (evento: MouseEvent) => {
      const modo = ultimas.current.modo
      if (modo !== 'orbitar' && modo !== 'info') return
      apuntarA(evento.clientX, evento.clientY)
      const golpe = superficieBajoElCursor()
      if (!golpe) return
      evento.preventDefault()
      const pose = poseActual(camara, controles)
      llevarLaCamaraAlEncuadre(
        taller.current,
        { ...pose, centro: golpe.point.toArray(), distancia: camara.position.distanceTo(controles.target) },
        300,
      )
    }
    superficie.addEventListener('dblclick', alDobleClic)

    const ritmo = crearRitmoDelDibujo()
    /** La resolución con todo el detalle, y por cuánto va multiplicada ahora (ver `ritmoDelDibujo.ts`). */
    let razonPlena = render.getPixelRatio()
    let factorDeLaRazon = 1
    const ponerElFactor = (factor: number) => {
      if (factor === factorDeLaRazon) return
      factorDeLaRazon = factor
      // Solo el lienzo: la oclusión se calcula aparte, a su tamaño, y rehacer sus texturas costaría más que lo que se gana.
      render.setPixelRatio(razonPlena * factor)
    }

    const observador = new ResizeObserver(() => {
      if (!contenedor.clientWidth) return
      ponerElFactor(1)
      ritmo.reiniciar()
      camara.aspect = contenedor.clientWidth / Math.max(1, contenedor.clientHeight)
      camara.updateProjectionMatrix()
      render.setSize(contenedor.clientWidth, contenedor.clientHeight)
      oclusion?.tamano(render.domElement.width, render.domElement.height)
      sucio = true
    })
    observador.observe(contenedor)

    // La nitidez de la grabación del editor (P-013, pedido 11; ver `razonParaGrabar`). La pide `escucharLosCuadros`.
    taller.current.nitidezParaGrabar = (anchoDeseado) => {
      const ancho = contenedor.clientWidth
      const alto = contenedor.clientHeight
      if (!ancho || !alto) return
      const { razonMaxima } = calidadDelDibujo(perdidasDeContexto)
      const razon = anchoDeseado
        ? razonParaGrabar(devicePixelRatio, ancho, alto, razonMaxima, anchoDeseado)
        : razonDePixeles(devicePixelRatio, ancho, alto, razonMaxima)
      ponerElFactor(1)
      if (Math.abs(render.getPixelRatio() - razon) < 0.01) return
      razonPlena = razon
      render.setPixelRatio(razon)
      render.setSize(ancho, alto)
      oclusion?.tamano(render.domElement.width, render.domElement.height)
      sucio = true
    }

    // El bucle no muere por una excepción (P-004 E2). three.js agenda el cuadro siguiente **después** de llamar a esta
    // función: si ella lanza, nadie lo agenda y el dibujo se para para siempre; el lienzo se queda con el último cuadro
    // y se queda en blanco en cuanto algo lo redimensiona (abrir el panel de la fluoroscopia). Cada etapa va en su
    // propio `try`, para que un fallo de las asas no impida dibujar el hueso, y se avisa **una vez** por etapa.
    const fallos = crearLimitadorDeFallos()
    const sinCaerse = (etapa: string, hacer: () => void) => {
      try {
        hacer()
      } catch (error) {
        sucio = false
        if (fallos.registrar(etapa)) {
          console.error(`[simulador] fallo al dibujar (${etapa}):`, error)
          taller.current.decir?.(`Falló una parte del dibujo («${etapa}»): la vista sigue. Si algo no se ve bien, pulse «Encuadrar».`)
        }
      }
    }
    // La piel que se hincha sobre lo que la empuja (P-013, pedidos 1 y 8): ver `abultamientoEnLaEscena.ts`.
    const abultamiento = crearAbultamientoDeLaPiel()
    const dondeEstabaCadaHueso = new WeakMap<THREE.Object3D, THREE.Matrix4>()
    /**
     * Lo que empuja la piel: la placa y los tornillos puestos, y los trozos de hueso que pueden estar fuera de su sitio —el
     * fragmento, los que el caso trae con posición reducida y cualquiera que se haya movido desde que se lo vio por primera
     * vez—. El hueso quieto ya viene cubierto por el modelo; mirarlo en cada cuadro costaría lo que cuesta la tibia entera.
     */
    const loQueEmpujaLaPiel = (): THREE.Mesh[] => {
      const t = taller.current
      const mallas: THREE.Mesh[] = []
      const deGrupo = (g: THREE.Object3D) =>
        g.traverse((o) => {
          const m = o as THREE.Mesh
          if (m.isMesh && m.visible && !m.userData.deInterfaz) mallas.push(m)
        })
      if (t.implantes?.placa) deGrupo(t.implantes.placa.grupo)
      for (const x of t.implantes?.tornillos.values() ?? []) deGrupo(x.grupo)
      const rolDe = new Map(ultimas.current.piezas.map((p) => [p.nodo, p.rol]))
      for (const m of mallasDeHueso()) {
        m.updateWorldMatrix(true, false)
        const antes = dondeEstabaCadaHueso.get(m)
        if (!antes) dondeEstabaCadaHueso.set(m, m.matrixWorld.clone())
        const delFoco = m === t.fragmento || !!t.posesReducidas?.has(m) || rolDe.get(m.name) === 'fragmento'
        if (delFoco || (antes && !antes.equals(m.matrixWorld))) mallas.push(m)
      }
      return mallas
    }
    const bucle = () => {
      const ahora = performance.now()
      ritmo.cuadro(ahora)
      if (perforando && perforando.avanzando && perforando.encendida) {
        // Con la config de la broca al engancharla, no la del instrumento que se lleve ahora (P-004 E8).
        const config = perforando.config
        const dt = (ahora - ultimoCuadro) / 1000
        const unidadesPorMm = 1 / (ultimas.current.milimetrosPorUnidad || 1000)
        taller.current.giroDeLaBroca = (taller.current.giroDeLaBroca ?? 0) + Math.min(0.05, dt) * 32
        perforando.profundidad =
          profundidadTrasUnCuadro(perforando.profundidad / unidadesPorMm, perforando.maxima / unidadesPorMm, config.avanceMmPorSegundo, dt) * unidadesPorMm
        posarBroca(null)
        avisarDeLaBroca()
        sucio = true
      }
      ultimoCuadro = ahora
      // Sin contexto no hay nada que dibujar, y llamar a `render` con él perdido solo llena la consola de avisos.
      if (render.getContext().isContextLost()) return
      if (compilando) return
      // Que las asas aparezcan o desaparezcan al cambiar de modo o de submodo también pide un dibujo.
      const habiaAsas = manipulador.grupo.visible
      const habiaLinea = lineaDelEje.visible
      sinCaerse('asas', gizmoAlDia)
      if (manipulador.grupo.visible !== habiaAsas || lineaDelEje.visible !== habiaLinea) sucio = true
      sinCaerse('puntas', () => {
        if (puntasAlDia()) sucio = true
      })
      let movio = false
      sinCaerse('controles', () => {
        movio = controles.update()
      })
      // La piel que se hunde o vuelve se dibuja sin rehacer la sombra de la lámpara, que no se entera de un hoyo de milímetros.
      sinCaerse('tejido', () => {
        if (tejido.avanzar(ahora)) camaraMovida = true
      })
      if (!sucio && !movio && !camaraMovida && !ritmo.faltaNitidez(ahora)) return
      const enReposo = !sucio && !movio && !camaraMovida
      const soloCamara = !sucio
      sucio = false
      camaraMovida = false
      // Quien graba copia el lienzo tal como está: esos cuadros van siempre enteros.
      const detalle = enReposo || taller.current.oyentesDelCuadro?.size ? DETALLES[0] : ritmo.detalle(ahora, soloCamara)
      if (enReposo) ritmo.quieto()
      ponerElFactor(detalle.factor)
      // La cámara pudo moverse en la línea de arriba: las asas se recolocan y se reescalan para medir lo mismo.
      sinCaerse('asas', gizmoAlDia)
      // Los ejes de la guía se recolocan en cada dibujo: el fragmento se mueve
      // con el ratón y la guía tiene que seguirlo.
      if (taller.current.guias) {
        sinCaerse('guías', () => actualizarGuias(taller.current, ultimas.current.ejeLargo, ultimas.current.piezas))
      }
      // La piel se pone al día con lo que la empuja antes de dibujarla; si cambió, el hilo vuelve a apoyarse en ella.
      sinCaerse('piel', () => {
        const mm = ultimas.current.milimetrosPorUnidad || 1000
        const t = taller.current
        const pieles = mallasConRol(t, ultimas.current.piezas, ['piel'])
        const cambio = abultamiento.alDia(pieles, loQueEmpujaLaPiel(), mm)
        t.cajaDeLaPielAbultada = abultamiento.caja
        // El paño se ciñe al cuerpo del atlas, y la piel abultada ya no lo es: se le cuenta cada vez que cambia (P-014).
        if (cambio) t.campo?.seguirLaPiel(pieles, abultamiento.caja)
        if (cambio && t.sutura && t.sutura.puntos.length > 0 && t.raiz) {
          reconstruirHilo(t.sutura, mallasVisibles(t.raiz), 1 / mm, abultamiento.caja, new Set(pieles))
        }
        // Los separadores se posaron con la piel recién compuesta, sin el bulto: sobre un trozo de hueso que la alza, el
        // labio sube y la piel de fuera también, y el mango quedaba debajo (D-423). Se vuelven a posar sobre la de ahora.
        if (cambio) for (const s of t.separadores ?? []) posarSeparador(s, 1 / mm, t.heridas)
        // Los puntos que sangran siguen a los labios (P-017 E15): un separador que abre, una sutura que cierra. Es poco: una cuenta
        // por punto, sin rayos.
        if (t.sangrado && t.sangrado.puntos.length > 0) posarElSangrado(t.sangrado, t.heridas?.get('piel') ?? [], 1 / mm)
        if (cambio) posarLosReparos(t)
      })
      sinCaerse('vello', () => velloAlDia(aspecto.current, taller.current.heridas.values()))
      // La oclusión, en su propio `try`: si falla, la imagen se dibuja igual, sin ella.
      if (detalle.oclusion) sinCaerse('oclusión', () => oclusion?.calcular(render))
      sinCaerse('imagen', () => {
        pabellon.seguirLaCamara(camara)
        // Lo que cuelga del techo (cialíticas, brazos con monitores) se aparta si se interpone entre el ojo y lo que se mira.
        taller.current.arsenalera?.despejarLaVista(camara.position, controles.target)
        // La sombra de la lámpara se rehace aquí y solo aquí (ver `prepararElRenderizador`), y no cuando lo único que cambió es
        // desde dónde se mira: era una pasada entera de la escena en cada cuadro de un giro, para dejarla igual (D-488).
        if (!soloCamara) render.shadowMap.needsUpdate = true
        render.render(escena, camara)
        taller.current.cuadro = (taller.current.cuadro ?? 0) + 1
      })
      if (detalle.oclusion) sinCaerse('oclusión', () => oclusion?.aplicar(render))
      // La grabación del editor copia el cuadro aquí: con la oclusión ya puesta y antes de que el navegador lo enseñe y
      // lo borre (ver `escucharLosCuadros`).
      const oyentes = taller.current.oyentesDelCuadro
      if (oyentes?.size) {
        sinCaerse('grabación', () => {
          for (const oyente of oyentes.keys()) oyente(render.domElement)
        })
      }
    }
    render.setAnimationLoop(bucle)

    /**
     * Cambia el renderizador por otro **conservando la escena**: el modelo, el instrumental, la placa, los tornillos, el clavo, los injertos, las heridas y la cámara siguen
     * donde estaban, porque son objetos de three.js en la memoria normal y no del contexto gráfico que se perdió. Solo se rehace lo que sí era de la tarjeta: el renderizador
     * (con menos detalle, por si la causa era la memoria), el estudio que reflejan los instrumentos y lo de la fluoroscopia. Devuelve `false` si el navegador no da otro contexto.
     */
    reemplazarElRenderizador = () => {
      if (!vivo) return false
      window.clearTimeout(relojDelReemplazo)
      const viejo = render
      const lienzoViejo = viejo.domElement
      let nuevo: THREE.WebGLRenderer
      try {
        const calidadNueva = calidadDelDibujo(perdidasDeContexto)
        nuevo = new THREE.WebGLRenderer({ antialias: calidadNueva.suavizado, alpha: true, powerPreference: 'high-performance' })
        if (nuevo.getContext().isContextLost()) {
          nuevo.dispose()
          return false
        }
        prepararElRenderizador(nuevo, calidadNueva)
        // La oclusión era de la tarjeta de antes, y con el contexto perdido una vez ya no se calcula (`calidadDelDibujo`).
        oclusion?.liberar()
        oclusion = calidadNueva.oclusion ? crearOclusion(escena, camara) : null
        // El decorado es lo primero que sobra: con la calidad más baja se quita el recinto y vuelve el suelo difuminado.
        taller.current.recintoPermitido = calidadNueva.recinto
        if (!calidadNueva.recinto) taller.current.arsenalera?.ponerElPabellon(false)
        razonPlena = razonDePixeles(devicePixelRatio, contenedor.clientWidth, contenedor.clientHeight, calidadNueva.razonMaxima)
        factorDeLaRazon = 1
        nuevo.setPixelRatio(razonPlena)
        nuevo.setSize(contenedor.clientWidth, contenedor.clientHeight)
      } catch (error) {
        console.error('[simulador] no se pudo crear otro renderizador:', error)
        return false
      }
      viejo.setAnimationLoop(null)
      lienzoViejo.removeEventListener('webglcontextlost', alPerderElContexto)
      lienzoViejo.removeEventListener('webglcontextrestored', alRecuperarElContexto)
      nuevo.domElement.style.cursor = lienzoViejo.style.cursor
      superficie.appendChild(nuevo.domElement)
      lienzoViejo.remove()
      render = nuevo
      taller.current.render = nuevo
      // Los controles se vuelven a conectar al lienzo nuevo, con la cámara y el punto de mira donde estaban.
      controles.disconnect()
      controles.connect(nuevo.domElement)
      nuevo.domElement.style.touchAction = lienzoViejo.style.touchAction
      escucharElContexto(nuevo.domElement)
      rehacerLaSala(nuevo)
      oclusion?.tamano(nuevo.domElement.width, nuevo.domElement.height)
      oclusion?.escala(ultimas.current.milimetrosPorUnidad || 1000)
      reiniciarLaFluoroscopia(taller.current.fluoroscopia)
      try {
        viejo.dispose()
      } catch {
        // el contexto de antes ya no existe: no hay nada que soltar
      }
      sucio = true
      nuevo.setAnimationLoop(bucle)
      decirElContexto({ fase: 'recuperado', en: performance.now() })
      return true
    }
    taller.current.recrearElRenderizador = () => reemplazarElRenderizador()

    return () => {
      vivo = false
      window.clearTimeout(relojDelReemplazo)
      render.setAnimationLoop(null)
      tejido.soltarlo()
      observador.disconnect()
      controles.removeEventListener('change', alMoverLaCamara)
      controles.removeEventListener('change', reorientarElMotor)
      window.clearInterval(reloj)
      guardarSesion()
      guardarLoColocado()
      superficie.removeEventListener('pointerdown', alBajarConElDerecho)
      superficie.removeEventListener('pointermove', alMoverConElDerecho)
      superficie.removeEventListener('pointerup', alSoltarConElDerecho)
      superficie.removeEventListener('pointercancel', alSoltarConElDerecho)
      superficie.removeEventListener('pointerdown', alBajarElPuntero, true)
      window.removeEventListener('pointerup', alSoltarElPuntero, true)
      window.removeEventListener('pointercancel', alSoltarElPuntero, true)
      taller.current.esconderLasVistasPrevias?.()
      superficie.removeEventListener('pointerdown', alBajarAntesQueLosControles, { capture: true })
      superficie.removeEventListener('pointerdown', alBajarSobreLaArsenalera, { capture: true })
      superficie.removeEventListener('pointermove', alMoverSobreLaArsenalera, { capture: true })
      superficie.removeEventListener('pointerup', alSoltarSobreLaArsenalera, { capture: true })
      superficie.removeEventListener('pointercancel', alSoltarSobreLaArsenalera, { capture: true })
      superficie.removeEventListener('pointerdown', alBajarParaGirar)
      superficie.removeEventListener('pointermove', alMoverParaGirar)
      superficie.removeEventListener('pointerup', alSoltarParaGirar)
      superficie.removeEventListener('pointercancel', alSoltarParaGirar)
      superficie.removeEventListener('pointerdown', alBajar)
      superficie.removeEventListener('pointerdown', alBajarParaCoser)
      superficie.removeEventListener('pointerdown', alBajarSobreLoTapado)
      window.clearTimeout(relojDeLoTapado)
      superficie.removeEventListener('pointerup', alSubirParaCoser)
      superficie.removeEventListener('pointerup', alSubirParaSeparar)
      superficie.removeEventListener('pointerup', alSubirParaDisecar)
      superficie.removeEventListener('pointerup', alSubirParaSoltarElTrozo)
      window.removeEventListener('keydown', alTeclear)
      // Antes de `forceContextLoss`, más abajo: perder el contexto a propósito al desmontar no es un fallo que avisar.
      render.domElement.removeEventListener('webglcontextlost', alPerderElContexto)
      render.domElement.removeEventListener('webglcontextrestored', alRecuperarElContexto)
      superficie.removeEventListener('pointerdown', alBajarParaElevar)
      superficie.removeEventListener('pointermove', alMoverParaElevar)
      superficie.removeEventListener('pointerup', alSoltarParaElevar)
      superficie.removeEventListener('pointerdown', alBajarParaEnclavar)
      superficie.removeEventListener('pointerup', alSoltarParaEnclavar)
      superficie.removeEventListener('pointercancel', alSoltarParaEnclavar)
      if (enclavando) window.clearInterval(enclavando.intervalo)
      if (taller.current.injerto) {
        quitarInjerto(taller.current.injerto)
        taller.current.injerto = undefined
      }
      if (taller.current.enclavado) {
        quitarTodoElEnclavado(taller.current.enclavado)
        taller.current.enclavado = undefined
      }
      if (taller.current.periostio) {
        soltarElPeriostio(taller.current.periostio)
        taller.current.periostio = undefined
      }
      for (const a of taller.current.alambres ?? []) {
        a.malla.removeFromParent()
        a.malla.geometry.dispose()
        ;(a.malla.material as THREE.Material).dispose()
      }
      taller.current.alambres = []
      superficie.removeEventListener('pointerdown', alBajarEnLaMesa)
      superficie.removeEventListener('pointermove', alMoverEnLaMesa)
      superficie.removeEventListener('pointerup', alSoltarEnLaMesa)
      superficie.removeEventListener('pointerdown', alBajarConLaPlantilla)
      superficie.removeEventListener('pointerup', alSoltarConLaPlantilla)
      if (taller.current.plantilla) {
        quitarLaPlantilla(taller.current.plantilla)
        taller.current.plantilla = undefined
      }
      superficie.removeEventListener('pointerdown', alBajarSobreLaPlaca)
      superficie.removeEventListener('pointermove', alMoverLaPlaca)
      superficie.removeEventListener('pointerup', alSoltarLaPlaca)
      superficie.removeEventListener('pointercancel', alSoltarLaPlaca)
      if (taller.current.mesa) {
        soltarLaMesa(taller.current.mesa)
        taller.current.mesa = undefined
      }
      superficie.removeEventListener('pointermove', alMover)
      superficie.removeEventListener('pointerup', alSubir)
      superficie.removeEventListener('pointerleave', alSubir)
      superficie.removeEventListener('pointerleave', esconderHerramienta)
      superficie.removeEventListener('pointerleave', sinTinteDelAgarre)
      superficie.removeEventListener('pointerdown', alBajarSobreUnObjeto, true)
      window.removeEventListener('pointerup', alSoltarSobreUnObjeto, true)
      superficie.removeEventListener('contextmenu', alClicDerecho)
      superficie.removeEventListener('wheel', alRodar, { capture: true })
      superficie.removeEventListener('dblclick', alDobleClic)
      controles.dispose()
      // El decodificador Draco es lo único que se crea aquí y no cuelga de la
      // escena, así que `liberar` no lo alcanza: cada instancia levanta su
      // propio hilo con el WASM dentro, y solo `dispose()` lo termina y revoca
      // el `blob:` de su fuente. Sin esta línea, un residente que recorre ocho
      // casos deja ocho hilos vivos hasta que cierre la pestaña.
      draco.dispose()
      // Los materiales de la fluoroscopia se ponen y se quitan dentro de cada dibujo, así que a las mallas nunca
      // se les queda el de la radiografía: aquí solo se suelta lo que la imagen reservó.
      soltarFluoroscopia(taller.current.fluoroscopia)
      for (const q of taller.current.separadores ?? []) soltarSeparador(q)
      for (const q of taller.current.pellizcos ?? []) soltarPellizco(q)
      for (const q of taller.current.pinzasDeReduccion ?? []) soltarInstrumento(q.instrumento)
      cancelarLaRecta(taller.current)
      sincronizarAyudas(taller.current, false, undefined)
      // Las heridas devuelven su geometría original a la malla antes de soltar:
      // `liberar` suelta la que la malla tenga puesta, y la otra quedaría colgando.
      cerrarTodasLasHeridas(taller.current)
      quitarAgujeros(taller.current)
      if (taller.current.sutura) soltarSutura(taller.current.sutura)
      if (taller.current.sangrado) quitarElSangrado(taller.current.sangrado)
      if (taller.current.drenaje) quitarElDrenaje(taller.current.drenaje)
      for (const q of taller.current.reparos?.values() ?? []) soltarInstrumento(q)
      taller.current.reparos?.clear()
      if (taller.current.implantes) quitarImplantes(taller.current.implantes)
      lectura.remove()
      manipulador.liberar()
      // El aspecto antes de `liberar`: devuelve a cada malla su material del archivo y suelta el vello y lo propio.
      soltarElAspecto(aspectoDelMontaje)
      oclusion?.liberar()
      pabellon.liberar()
      // La sala cuelga del colchón: se suelta antes que él, o se iría con el campo sin soltar su instrumental.
      arsenalera.liberar()
      taller.current.arsenalera = undefined
      taller.current.colocarLaArsenalera = undefined
      // El campo suelta lo suyo —sus dos telas por decúbito, sus mapas— y sale de la escena antes de que `liberar` la recorra.
      campo.liberar()
      // Liberar a mano: aquí hay decenas de megabytes en la tarjeta y pasear
      // por la plataforma acabaría tirando la pestaña.
      liberar(escena)
      // El contexto de WebGL sobrevive a `dispose()` —que solo suelta las
      // estructuras internas del render— y a quitar el lienzo del documento.
      // Se pierde a propósito para que la tarjeta recupere la memoria al
      // cambiar de caso y no cuando el navegador se decida. Va después de
      // `liberar`, porque el borrado de texturas necesita el contexto vivo.
      escena.environment = null
      entorno.dispose()
      pmrem.dispose()
      render.forceContextLoss()
      render.dispose()
      render.domElement.remove()
      superficie.remove()
      taller.current = {
        puntosDelTrazo: [],
        materialesOriginales: new Map(),
        rolesAplicados: new Map(),
        normalesDelTrazo: [],
        heridas: new Map(),
        agujeros: [],
      }
    }
    // Se monta una vez por modelo. Lo demás se aplica sin rehacer la escena.
  }, [url])

  // ----------------------------------------------------- cambios de estado
  useEffect(() => {
    if (!taller.current.raiz) return
    const anterior = taller.current.fragmento
    const fragmento = buscarFragmento(taller.current.raiz, piezas)
    taller.current.fragmento = fragmento

    // El sitio de reposo se vuelve a leer **aquí**, y no solo al cargar el
    // archivo. En un caso ya escrito daba igual, porque las piezas llegan con
    // el modelo. En el taller no: el traumatólogo abre el modelo y señala las
    // piezas después, así que al cargar todavía no había ningún fragmento y el
    // origen se quedaba sin fijar. Con el origen sin fijar, `estadoDelFragmento`
    // devuelve ceros y «Capturar desplazamiento» guardaba seis ceros diciendo
    // «Desplazamiento capturado»: el caso salía ya reducido y el paso de
    // reducción se aprobaba sin tocar nada.
    if (fragmento && fragmento !== anterior) {
      taller.current.origenDelFragmento = {
        posicion: fragmento.position.clone(),
        rotacion: fragmento.rotation.clone(),
      }
    }
    if (!fragmento) taller.current.origenDelFragmento = undefined
    // Con una posición reducida guardada, el sitio de reposo del fragmento es ese y no el del archivo (P-008 E5).
    const otroOrigen = aplicarPosicionesReducidas(taller.current, piezas)
    // El objetivo de los rayos X es copia del fragmento de antes, en su sitio de reposo: si cambió cualquiera de los
    // dos, se rehace en el efecto de las ayudas, que va justo detrás de este.
    if (fragmento !== anterior || otroOrigen) sincronizarAyudas(taller.current, false, undefined)

    aplicarPiezas(taller.current, piezas)
    // Una pieza que cambia de papel cambia de aspecto: el taller deja marcar la piel como hueso, y al revés.
    vestirElModelo(aspecto.current, taller.current.raiz, (nombre) => taller.current.rolesAplicados.get(nombre), ultimas.current.milimetrosPorUnidad || 1000)
    taller.current.pedirDibujo?.()
  }, [piezas])

  // Las ayudas de aprendizaje de los rayos X: se ponen y se quitan con ellos.
  // Va después del efecto de las piezas, que es el que fija el fragmento y su
  // sitio de reposo, y de lo que dependen las dos.
  const verObjetivo = !!ayudas?.objetivo
  const verEjes = !!ayudas?.ejes
  useEffect(() => {
    if (!taller.current.raiz) return
    sincronizarAyudas(taller.current, fluoroscopia, { objetivo: verObjetivo, ejes: verEjes })
    taller.current.pedirDibujo?.()
  }, [fluoroscopia, verObjetivo, verEjes, piezas])

  // ------------------------------------------------- el instrumento elegido
  /**
   * Carga el instrumento y lo pone en la escena.
   *
   * Se rehace al cambiar de instrumento y **también al cambiar de modelo del
   * caso**: el montaje de arriba tira la escena entera cuando cambia `url`, y
   * con ella al instrumento, que habría que volver a poner.
   *
   * Un instrumento a la vez, y solo el elegido: trece modelos cargando a la vez
   * dejarían la consola inservible en el equipo de referencia del residente.
   */
  const urlDelInstrumento = instrumento?.url ?? null
  const idDelInstrumento = instrumento?.id
  // Cambiar de instrumento con una broca puesta la retira, con el calibre de la que era (P-004 E8). Es la limpieza del efecto y no
  // su cuerpo: corre justo cuando cambia el instrumento, y al desmontar no hay nada que retirar.
  useEffect(() => {
    const taller_ = taller
    return () => {
      taller_.current.retirarLaBroca?.()
      taller_.current.esconderLasVistasPrevias?.()
    }
  }, [idDelInstrumento])
  useEffect(() => {
    const escena = taller.current.escena
    if (!urlDelInstrumento || !escena) return
    let vivo = true
    let cargado: HerramientaCargada | undefined
    // Una placa recta a medida (P-008 E3) llega en el acto, sin archivo que bajar: `cargado` queda puesto antes de salir.
    cargarModeloDelInstrumento(
      urlDelInstrumento,
      (modelo) => {
        if (!vivo) return
        const h = prepararHerramienta(modelo)
        // El instrumento viene en metros y el caso en las unidades de su
        // archivo: una unidad mide `milimetrosPorUnidad` mm, y un metro son mil.
        h.raiz.scale.setScalar(1000 / (ultimas.current.milimetrosPorUnidad || 1000))
        h.raiz.visible = false
        escena.add(h.raiz)
        taller.current.herramienta = h
        taller.current.medidorEnElOrificio = false
        cargado = h
        const v = ultimas.current.instrumento
        aplicarPose(h, v?.ajustes ?? null, v?.articulaciones ?? {})
        aplicarColores(h, v?.ajustes ?? null)
        aplicarEntorno(h, taller.current.entorno ?? null)
        ultimas.current.alCargarInstrumento?.(h.meta?.articulaciones ?? [])
        // Aparece al elegirlo, sin esperar a que el cursor pase por encima.
        taller.current.herramientaAlCentro?.()
        // Con un hilo en la mano, la aguja se monta en el portaagujas si ya abrió (P-017 E15).
        montarElPortaagujasEnLaMano(taller.current, !!v?.sutura)
        taller.current.pedirDibujo?.()
      },
      () => {
        if (!vivo) return
        ultimas.current.alCargarInstrumento?.(null, 'No se pudo abrir el modelo de este instrumento.')
      },
    )
    return () => {
      vivo = false
      if (cargado) {
        liberarHerramienta(cargado)
        if (taller.current.herramienta === cargado) taller.current.herramienta = undefined
      }
      taller.current.pedirDibujo?.()
    }
  }, [urlDelInstrumento, url])

  /**
   * El destornillador en que va cargado el tornillo de la mano (P-017 E4, D-440). Es otro modelo, aparte del de la mano: la mano
   * lleva el tornillo, y el destornillador lo sostiene por la cabeza. Se abre al coger el tornillo y se suelta al dejarlo, o al
   * elegir otro diámetro que pida otro destornillador. Mientras abre, el tornillo ya se puede poner: entra sin dibujo de
   * destornillador, pero con el apriete juzgado igual, que es lo que cuenta.
   */
  const urlDelDestornillador = instrumento?.destornillador?.calza ? instrumento.destornillador.url : null
  useEffect(() => {
    const escena = taller.current.escena
    if (!urlDelDestornillador || !escena) return
    let vivo = true
    let cargado: HerramientaCargada | undefined
    cargarModeloDelInstrumento(
      urlDelDestornillador,
      (modelo) => {
        if (!vivo) return
        const h = prepararHerramienta(modelo)
        h.raiz.scale.setScalar(1000 / (ultimas.current.milimetrosPorUnidad || 1000))
        h.raiz.visible = false
        aplicarEntorno(h, taller.current.entorno ?? null)
        escena.add(h.raiz)
        taller.current.destornilladorDelTornillo = h
        cargado = h
        // Si ya hay un tornillo entrando o en la mano, se le pone ya y no en el próximo movimiento del ratón.
        taller.current.reposarElDestornillador?.()
      },
      // Sin su modelo, el tornillo entra igual: lo que se pierde es el dibujo, no el juicio.
      () => {},
    )
    return () => {
      vivo = false
      if (cargado) {
        liberarHerramienta(cargado)
        if (taller.current.destornilladorDelTornillo === cargado) taller.current.destornilladorDelTornillo = undefined
      }
      taller.current.pedirDibujo?.()
    }
  }, [urlDelDestornillador, url])

  /**
   * El motor en que va montada la broca (P-017 E8): otro modelo, aparte del de la mano, como el destornillador del tornillo. Se abre
   * al coger una broca o una aguja con el motor montado y se suelta al dejarla, al desmontarlo o al coger lo que va a mano. Mientras
   * abre se perfora igual: lo que falta es el dibujo, no el avance.
   */
  const urlDelMotor = instrumento?.motor?.montado && vaEnElMotor(instrumento.perfora) ? instrumento.motor.url : null
  useEffect(() => {
    const escena = taller.current.escena
    if (!urlDelMotor || !escena) return
    let vivo = true
    let cargado: HerramientaCargada | undefined
    cargarModeloDelInstrumento(
      urlDelMotor,
      (modelo) => {
        if (!vivo) return
        const h = prepararHerramienta(modelo)
        h.raiz.scale.setScalar(1000 / (ultimas.current.milimetrosPorUnidad || 1000))
        h.raiz.visible = false
        h.raiz.traverse((o) => {
          o.raycast = () => {}
        })
        aplicarEntorno(h, taller.current.entorno ?? null)
        escena.add(h.raiz)
        taller.current.motorDeLaBroca = h
        cargado = h
        taller.current.reposarElMotor?.()
      },
      () => {},
    )
    return () => {
      vivo = false
      if (cargado) {
        liberarHerramienta(cargado)
        if (taller.current.motorDeLaBroca === cargado) taller.current.motorDeLaBroca = undefined
      }
      taller.current.pedirDibujo?.()
    }
  }, [urlDelMotor, url])

  /**
   * El portaagujas en que va montada la aguja de la sutura de la mano (P-017 E15): otro modelo, como el motor de la broca, que se
   * cuelga del de la sutura con las mandíbulas en la aguja (`montarElPortaagujas`). Se abre al coger un hilo con el portaagujas en
   * la mesa y se suelta al dejarlo. Sin su modelo se cose igual: lo que falta es el dibujo.
   */
  const urlDelPortaagujas = instrumento?.sutura && instrumento.portaagujas?.url ? instrumento.portaagujas.url : null
  useEffect(() => {
    const escena = taller.current.escena
    if (!urlDelPortaagujas || !escena) return
    let vivo = true
    let cargado: HerramientaCargada | undefined
    cargarModeloDelInstrumento(
      urlDelPortaagujas,
      (modelo) => {
        if (!vivo) return
        const h = prepararHerramienta(modelo)
        sinRayoNiRadiografia(h.raiz)
        aplicarEntorno(h, taller.current.entorno ?? null)
        taller.current.portaagujasDeLaAguja = h
        cargado = h
        montarElPortaagujasEnLaMano(taller.current, !!ultimas.current.instrumento?.sutura)
      },
      () => {},
    )
    return () => {
      vivo = false
      if (cargado) {
        liberarHerramienta(cargado)
        if (taller.current.portaagujasDeLaAguja === cargado) taller.current.portaagujasDeLaAguja = undefined
      }
      taller.current.pedirDibujo?.()
    }
  }, [urlDelPortaagujas, url])

  // El arco y el impactador montados en el clavo (P-017 E9): se abren cuando se montan y se cierran cuando se retiran.
  useEffect(() => cargarLoQueVaEnElClavo(taller, ultimas, modeloDelArco, 'arcoEnElClavo'), [modeloDelArco, url])
  useEffect(() => cargarLoQueVaEnElClavo(taller, ultimas, modeloDelImpactador, 'impactadorEnElArco'), [modeloDelImpactador, url])

  // Su pose cambia con lo que mande el administrador y con lo que mueva quien lo usa.
  const ajustesDelInstrumento = instrumento?.ajustes ?? null
  const articulacionesDelInstrumento = instrumento?.articulaciones
  useEffect(() => {
    const h = taller.current.herramienta
    if (!h) return
    aplicarPose(h, ajustesDelInstrumento, articulacionesDelInstrumento ?? {})
    aplicarColores(h, ajustesDelInstrumento)
    taller.current.pedirDibujo?.()
  }, [ajustesDelInstrumento, articulacionesDelInstrumento])

  useEffect(() => {
    const h = taller.current.herramienta
    if (!h) return
    h.raiz.scale.setScalar(1000 / (milimetrosPorUnidad || 1000))
    taller.current.pedirDibujo?.()
  }, [milimetrosPorUnidad])

  useEffect(() => {
    const controles = taller.current.controles
    if (!controles) return
    // En modo Trazar y Mover, la órbita estorba: cada arrastre giraría la
    // escena en vez de dibujar. Se apaga el giro y se deja el zoom.
    // Coser y Fijar son de **clic**, no de arrastre: el arrastre gira el modelo para coser el otro lado, como dice
    // la ayuda. Estaba apagado con el resto de modos y el residente no podía mirar la herida de frente (D-171).
    // Salir de la disección roma suelta la punta: lo que se había separado en ese apoyo vuelve a cerrarse.
    const diseccion = taller.current.diseccion
    if (modo !== 'disecar' && diseccion?.apoyada) {
      diseccion.apoyada = undefined
      diseccion.fraccion = 0
      reaplicarSeparadores(taller.current, ultimas.current)
      taller.current.decir?.('')
      ultimas.current.alDisecar?.({ capa: diseccion.capa, aperturas: diseccion.aperturas, apoyada: false, evento: 'cierre' })
    }
    // Con el giro libre el arrastre lo gira el propio lienzo (`girarLaVista`), no los controles, y con el paciente
    // acostado tampoco (`orbitarEnLaSala`). Se vuelve a preguntar al bajar cada gesto: lo de aquí es lo de este momento.
    controles.enableRotate = rotanLosControles(modo, giroLibre, taller.current.verticalDeLaSala?.() ?? null)
    // La rueda acerca siempre (P-009); el arrastre con el derecho es del instrumento cuando el instrumento lo usa.
    controles.enableZoom = true
    controles.enablePan = !capturaLaRueda
    taller.current.esconderLasVistasPrevias?.()
    // Cambiar de modo o de forma de trazar deja sin terminar la recta que se había empezado.
    cancelarLaRecta(taller.current)
    // Salir de «Perforar» con una broca puesta la retira (P-004 E8): no se deja un hoyo a medias sin querer.
    if (modo !== 'perforar') taller.current.retirarLaBroca?.()
    // `OrbitControls` pone `touch-action: none` al conectarse; esto lo
    // corrige después, en cada cambio de modo (ver `gestoTactil`).
    if (taller.current.render) taller.current.render.domElement.style.touchAction = gestoTactil(modo, giroLibre)
    if (taller.current.render) {
      taller.current.render.domElement.style.cursor =
        modo === 'orbitar'
          ? 'grab'
          : modo === 'trazar' || modo === 'perforar' || modo === 'coser' || modo === 'fijar' || modo === 'disecar'
            ? 'crosshair'
            : modo === 'separar' || modo === 'pinzar'
              ? 'pointer'
              : 'move'
    }
  }, [modo, capturaLaRueda, tipoDeTrazo, giroLibre])

  // Lo que se levantó con un clic se devuelve si se sale del modo en que se levantó: seguiría «en la mano» sin
  // manera de dejarlo.
  useEffect(() => {
    const t = taller.current
    if (modo !== 'separar' && t.separadorEnLaMano) devolverLoQueSeLevanto(t, ultimas.current)
    if (modo !== 'pinzar' && t.pinzaEnLaMano) devolverLoQueSeLevanto(t, ultimas.current)
  }, [modo])

  return <div className="consola-lienzo" ref={lienzo} />
}

// ------------------------------------------------------------------ auxiliares

/**
 * Qué gestos del dedo se queda el lienzo y cuáles devuelve a la página.
 *
 * Era `none` siempre: en el móvil la consola ocupa el ancho entero y el lienzo
 * casi media pantalla, así que el pulgar que bajaba por la página caía tarde o
 * temprano sobre el modelo y la página dejaba de desplazarse —el arrastre
 * giraba el hueso—. Al orbitar, el desplazamiento vertical vuelve a ser de la
 * página (`pan-y`): se gira arrastrando de lado y se acerca pellizcando, que
 * siguen llegando al lienzo. Al trazar, mover y señalar el lienzo necesita el
 * arrastre entero, en cualquier dirección, y se lo queda (`none`); ahí el modo
 * lo ha pedido quien lo eligió, y la página se mueve fuera del modelo.
 */
/** Los modos en que arrastrar sobre el lienzo gira la vista: los de mirar, y coser y fijar, que son de clic (D-171). */
function arrastreGiraLaVista(modo: Modo): boolean {
  return modo === 'orbitar' || modo === 'coser' || modo === 'fijar'
}

/**
 * Si el arrastre lo gira `OrbitControls`. No con el giro libre ni con el paciente acostado: esos los gira el propio
 * lienzo, y con los dos a la vez cada arrastre giraría dos veces.
 */
export function rotanLosControles(modo: Modo, giroLibre: boolean, verticalDeLaSala: Vec3 | null): boolean {
  return arrastreGiraLaVista(modo) && !giroLibre && !verticalDeLaSala
}

export function gestoTactil(modo: Modo, giroLibre = false): 'pan-y' | 'none' {
  // Con el giro libre el arrastre vertical gira al paciente: la página no puede quedarse con él.
  return modo === 'orbitar' && !giroLibre ? 'pan-y' : 'none'
}
//
// `aplicarPiezas` y `liberarMaterial` salen del módulo a propósito, aunque solo
// se usen aquí dentro: son las dos piezas de este archivo que pueden estar mal
// sin que nada lo diga —una deja una malla invisible para siempre, la otra deja
// la memoria de vídeo ocupada— y son las dos que no necesitan navegador para
// probarse. Las ejercita `tests/unit/lienzoQuirurgico.test.ts`.

export type Taller = {
  render?: THREE.WebGLRenderer
  posicion?: PosicionDelPaciente
  campo?: CampoEnLaEscena
  decubito?: Decubito
  diseccion?: DiseccionActiva
  aplicarElCorte?: (plano: PlanoDeCorte, opciones?: OpcionesDelCorte) => number | undefined
  /** Cuánto se corre la broca de cada orificio oval y lo comprimido hasta ahora (P-004 E10). */
  desviaciones?: Map<number, number>
  compresion?: CompresionTotal
  ladosDeLaFractura?: () => Record<number, 1 | -1>
  /** La trayectoria de un tornillo marcada con dos clics (P-004 E9). */
  trayectoriaDelTornillo?: {
    entrada: THREE.Vector3
    salida: THREE.Vector3
    haciaDentro: THREE.Vector3
    linea: THREE.Line
    estado: EstadoDelAgujero
    largoMm: number
    anguloConElEje: number
    perforaciones: PerforacionDeLaTrayectoria[]
    atornillada?: boolean
  }
  siguienteIncision?: number
  ultimaIncision?: number
  /** El último trazo, para deshacerlo entero (D-420). */
  ultimoGesto?: GestoDeIncision
  separadores?: SeparadorEnEscena[]
  separadorActivo?: number | null
  siguienteSeparador?: number
  separadorEnLaMano?: EnLaMano<SeparadorEnEscena>
  pinzaEnLaMano?: EnLaMano<PellizcoEnEscena>
  entorno?: THREE.Texture
  retracciones?: RetraccionDeMusculo[]
  /** La retracción que atiende la rueda: la última que se puso o la que se eligió en la lista (P-004 E5). */
  retraccionActiva?: number
  siguienteRetraccion?: number
  pinzasDeReduccion?: PinzaDeReduccion[]
  siguientePinzaDeReduccion?: number
  pellizcos?: PellizcoEnEscena[]
  pellizcoActivo?: number | null
  siguientePellizco?: number
  fluoroscopia?: TallerDeFluoroscopia
  cuadro?: number
  disparos?: number
  inicioDeLaRecta?: { x: number; y: number; punto: Punto3; normal: Punto3; plano: PlanoDeCorte | null }
  marcaDeInicio?: THREE.Mesh
  escena?: THREE.Scene
  camara?: THREE.PerspectiveCamera
  controles?: OrbitControls
  raiz?: THREE.Object3D
  fragmento?: THREE.Object3D
  /** Dónde estaba el fragmento al cargar: contra eso se mide y ahí es donde debe quedar. */
  origenDelFragmento?: { posicion: THREE.Vector3; rotacion: THREE.Euler }
  trazo?: THREE.Line
  puntosDelTrazo: Punto3[]
  materialesOriginales: Map<THREE.Mesh, THREE.Material | THREE.Material[]>
  rolesAplicados: Map<string, PiezaDelCaso['rol']>
  /** El instrumento que está en escena, si hay uno elegido y ya cargó. */
  herramienta?: HerramientaCargada
  /** El destornillador en que va cargado el tornillo de la mano (P-017 E4, D-440). */
  destornilladorDelTornillo?: HerramientaCargada
  /** Lo vuelve a poner donde va al terminar de abrir su modelo. */
  reposarElDestornillador?: () => void
  /** La placa suelta que se dobla fuera del hueso (P-005 E1). */
  mesa?: MesaDeModelado
  /** La plantilla de aluminio moldeada en el hueso (P-017 E14). */
  plantilla?: PlantillaEnElHueso
  /** La guía de broca puesta en un agujero de la placa, y la camisa puesta en el hueso (P-017 E6 a E8). */
  guiaEnElAgujero?: GuiaEnElAgujero
  camisaPuesta?: CamisaPuesta
  /** El periostio despegado (P-005 E2). */
  periostio?: PeriostioEnLaEscena
  /** Las agujas de Kirschner que se dejaron puestas (P-005 E3). */
  alambres?: AlambrePuesto[]
  /** El enclavado endomedular (P-005 E4). */
  enclavado?: EnclavadoEnLaEscena
  /** Los N·m del limitador de torque montado en el destornillador, o `null` (P-005 E6). */
  limitadorNm?: number | null
  /** Los injertos óseos puestos (P-005 E7). */
  injerto?: InjertoEnLaEscena
  /** Cambia el renderizador conservando la escena (lo asigna el montaje). */
  recrearElRenderizador?: () => boolean
  /** La silueta del fragmento en su sitio correcto (ayuda de los rayos X). */
  fantasma?: THREE.Object3D
  /** Los dos ejes de la guía de angulación (ayuda de los rayos X). */
  guias?: THREE.LineSegments
  pedirDibujo?: () => void
  normalesDelTrazo?: Punto3[]
  heridas?: Map<PlanoDeCorte, HeridaEnCapa[]>
  ultimaHerida?: PlanoDeCorte
  cierrePorPlanos?: boolean
  agujeros?: THREE.Mesh[]
  sutura?: SuturaEnEscena
  /** Lo de las partes blandas de P-017 E15: los puntos que sangran, los reparos y el portaagujas de la aguja. */
  sangrado?: SangradoEnEscena
  reparos?: Map<number, InstrumentoColocado>
  avisoDelSangradoAlCerrar?: boolean
  portaagujasDeLaAguja?: HerramientaCargada
  /** El cierre de P-017 E16: el drenaje puesto, su punta a la espera de la salida y los corchetes disparados. */
  drenaje?: DrenajeEnEscena
  puntaDelDrenaje?: { punto: THREE.Vector3; h: HeridaEnCapa }
  corchetesDisparados?: number
  cajaDeLaPielAbultada?: THREE.Box3 | null
  aperturaAntesDeCoser?: Map<HeridaEnCapa, { mas: number; menos: number; perfil?: HeridaEnCapa['perfil'] }>
  implantes?: ImplantesEnEscena
  origenesDePiezas?: Map<THREE.Object3D, { posicion: THREE.Vector3; rotacion: THREE.Euler }>
  posesReducidas?: Map<THREE.Object3D, THREE.Matrix4>
  trayectosDeLaReduccion?: TrayectoDeUnTrozo[]
  claveDeLaReduccion?: string
  cortes?: CorteGuardado[]
  /** Escribe en la etiqueta que flota sobre el lienzo. */
  decir?: (texto: string) => void
  /** Deja sin elegir el trozo que ya no sostiene ninguna pinza (pedido 15); lo asigna el montaje. */
  alSoltarLasPinzas?: () => void
  /** Avisa a la consola de que la recta provisional se borró (P-008 E1), con su plano (D-414); lo asigna el montaje. */
  alBorrarElTrazo?: (plano: PlanoDeCorte | null) => void
}

/**
 * Un separador o una pinza que se levantó con un clic (P-003 E3, respuesta 3 del dueño): sigue al cursor hasta que
 * otro clic lo deja. `previo` guarda cómo estaba, para que Escape lo devuelva a su sitio sin perder nada.
 */
export interface EnLaMano<T extends { datos: object }> {
  objeto: T
  previo: { punto: THREE.Vector3; normal: THREE.Vector3; direccion: THREE.Vector3; mango: THREE.Vector3; datos: T['datos'] }
}

const distancia = (a: Punto3, b: THREE.Vector3) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)

/** Un separador puesto, como lo ve el menú de lo puesto (P-013, pedido 14). */
function objetoDelSeparador(s: SeparadorEnEscena): ObjetoPuesto {
  return {
    tipo: 'separador',
    id: s.datos.id,
    nombre: s.datos.nombre,
    plano: s.datos.plano,
    palanca: s.datos.tipo === 'palanca',
    aperturaMm: s.datos.aperturaMm,
    maximoMm: s.datos.maximoMm,
    instrumentoId: s.datos.instrumentoId,
  }
}

/** Un tornillo puesto, como lo ve el menú de lo puesto. */
function objetoDelTornillo(id: number, d: TornilloPuesto): ObjetoPuesto {
  return {
    tipo: 'tornillo',
    id,
    agujero: d.libre || d.deClavo ? null : d.agujero,
    libre: !!d.libre,
    deClavo: d.deClavo ?? null,
    largoMm: d.largoMm,
    diametroMm: d.diametroMm,
    bloqueado: d.bloqueado,
  }
}

/** Una pinza de reducción puesta, como la ve el menú de lo puesto. */
function objetoDeLaPinzaDeReduccion(q: PinzaDeReduccion): ObjetoPuesto {
  return { tipo: 'pinza-de-reduccion', id: q.id, nombre: q.nombre, pieza: q.pieza.name }
}

const perteneceA = (objeto: THREE.Object3D, ancestro: THREE.Object3D): boolean => {
  let actual: THREE.Object3D | null = objeto
  while (actual) {
    if (actual === ancestro) return true
    actual = actual.parent
  }
  return false
}

/** Un músculo apartado por un separador, sin cortar (P-003 E10). Todo en el espacio local de la malla. */
export interface RetraccionDeMusculo {
  id: number
  nodo: string
  nombre: string
  malla: THREE.Mesh
  /** Las posiciones de antes de retraer: la cuenta parte siempre de ellas, para que cerrar devuelva lo que había. */
  original: Float32Array
  apoyo: THREE.Vector3
  direccion: THREE.Vector3
  aperturaMm: number
  maximoMm: number
  /**
   * Hasta dónde acompaña el músculo al apoyo, el sigma de la campana en milímetros. Sin él, `RADIO_DE_RETRACCION_MM`, que
   * es para apartar un vientre muscular. Un tendón apartado entero por una hoja (D-466) lleva uno más corto: con el de un
   * vientre, el recto femoral corrido 30 mm en la rodilla asomaba por fuera de la piel del costado.
   */
  radioMm?: number
}

/** La trayectoria de dos clics de un tornillo (P-004 E9): esperando la salida, o lista con su largo y su ángulo con el eje del hueso. */
export interface EstadoDeLaTrayectoria {
  fase: 'salida' | 'lista'
  largoMm?: number
  anguloConElEje?: number
  /**
   * Solo al restaurar una trayectoria guardada (D-437): en qué tiempo de brocar · medir · atornillar quedó. Al marcarla
   * no hace falta, porque la secuencia empieza en «brocar» y la llevan los sucesos de la fijación.
   */
  etapa?: EtapaDeFijacion
}

/** La broca puesta en el hoyo (P-004 E8): lo que la consola enseña mientras se pide el disparo. */
export interface EstadoDeLaBroca {
  lectura: LecturaDeLaBroca
  /** Si gira: apagarla la detiene sin retirarla. */
  encendida: boolean
  /** El diámetro, para decir de qué broca se habla. */
  diametroMm: number
  /** El agujero de la placa por el que va, si va por uno (1 en adelante). */
  agujero?: number
  /** No es una broca: es el avellanador o el machuelo, que tallan el agujero puesto (D-435). */
  talla?: TallaDelAgujero
}

/** El tornillo de placa que está entrando (pedido 13): lo que la consola enseña mientras se pide el disparo. */
export interface EstadoDelTornilloQueEntra {
  /** El agujero de la placa, contado desde 1. */
  agujero: number
  largoMm: number
  /** Lo que ya entró; la cabeza asienta cuando llega al largo. */
  metidoMm: number
}

export interface EstadoDeLasRetracciones {
  lista: { id: number; nodo: string; nombre: string; aperturaMm: number; maximoMm: number; activa: boolean }[]
}

/** La retracción que atiende la rueda: la elegida si sigue puesta y, si no, la última. */
export const retraccionActivaDe = (t: { retracciones?: RetraccionDeMusculo[]; retraccionActiva?: number }): RetraccionDeMusculo | undefined => {
  const lista = t.retracciones ?? []
  return lista.find((r) => r.id === t.retraccionActiva) ?? lista[lista.length - 1]
}

/** Cuántos píxeles de la pantalla cuenta como «sobre el labio» de una herida al hacer clic con un separador. */
const PIXELES_DEL_LABIO = 12

export const estadoDeLasRetracciones = (t: { retracciones?: RetraccionDeMusculo[]; retraccionActiva?: number }): EstadoDeLasRetracciones => {
  const activa = retraccionActivaDe(t)
  return {
    lista: (t.retracciones ?? []).map((r) => ({
      id: r.id,
      nodo: r.nodo,
      nombre: r.nombre,
      aperturaMm: r.aperturaMm,
      maximoMm: r.maximoMm,
      activa: r === activa,
    })),
  }
}

/**
 * Pone las posiciones de la malla como las deja la retracción (`retraerVertices`), a partir de las originales. Si la malla
 * ya no es la de antes —un corte la partió y tiene otros vértices— la retracción se da por perdida y devuelve `false`:
 * aplicar posiciones de otra geometría la deformaría sin sentido.
 */
export function aplicarUnaRetraccion(r: RetraccionDeMusculo, unidadesPorMm: number): boolean {
  const atributo = r.malla.geometry.getAttribute('position') as THREE.BufferAttribute | undefined
  if (!atributo || atributo.array.length !== r.original.length) return false
  retraerVertices(
    r.original,
    atributo.array as unknown as { [i: number]: number; length: number },
    [r.apoyo.x, r.apoyo.y, r.apoyo.z],
    [r.direccion.x, r.direccion.y, r.direccion.z],
    r.aperturaMm * unidadesPorMm,
    (r.radioMm ?? RADIO_DE_RETRACCION_MM) * unidadesPorMm,
  )
  atributo.needsUpdate = true
  // Sin esto el músculo se ilumina como si no se hubiera movido y la cámara lo recorta por la caja de antes.
  rehacerLasMedidas(r.malla.geometry)
  return true
}

/**
 * Apoya un separador en el borde de un músculo y lo retrae sin cortarlo (P-003 E10). Con una retracción ya puesta en ese
 * músculo la reemplaza: dos separadores en el mismo músculo se sumarían a ciegas. Tira hacia fuera de su centro, en el
 * sentido perpendicular al eje del hueso y a la superficie, que es hacia donde se aparta el borde de un músculo en un
 * abordaje.
 */
function retraerElMusculo(
  t: Taller,
  u: LoUltimo,
  golpe: { malla: THREE.Mesh; punto: THREE.Vector3; normal: THREE.Vector3 },
  /**
   * Con qué se retrae. `aperturaMm` es la de una hoja que ya estaba abierta y baja a apartarlo (D-466): empezar en los 10 mm
   * de siempre cerraría de golpe lo que la hoja sostenía. `callado` deja el aviso a quien llama, que sabe decir más.
   */
  instrumento: { nombre: string; maximoMm: number; aperturaMm?: number; radioMm?: number; callado?: boolean },
  /** Hacia dónde se aparta, si lo dice quien retrae (el Hohmann, hacia el labio que sostiene); si no, fuera del centro del músculo. */
  haciaDonde?: THREE.Vector3,
): RetraccionDeMusculo {
  const { malla } = golpe
  const atributo = malla.geometry.getAttribute('position') as THREE.BufferAttribute
  const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
  const previa = (t.retracciones ?? []).find((r) => r.malla === malla)
  // Una retracción anterior de una malla que un corte rehízo trae las posiciones de la geometría vieja: no sirve de partida.
  const original = previa && previa.original.length === atributo.array.length ? previa.original : Float32Array.from(atributo.array as ArrayLike<number>)
  const eje = new THREE.Vector3(u.ejeLargo === 'x' ? 1 : 0, u.ejeLargo === 'y' ? 1 : 0, u.ejeLargo === 'z' ? 1 : 0)
  const lateral = new THREE.Vector3().crossVectors(eje, golpe.normal)
  if (lateral.lengthSq() < 1e-8) lateral.set(1, 0, 0)
  lateral.normalize()
  const centro = new THREE.Box3().setFromObject(malla).getCenter(new THREE.Vector3())
  const pedido = haciaDonde ? haciaDonde.clone().addScaledVector(golpe.normal, -haciaDonde.dot(golpe.normal)) : null
  if (pedido && pedido.lengthSq() > 1e-8) lateral.copy(pedido.normalize())
  else if (golpe.punto.clone().sub(centro).dot(lateral) < 0) lateral.negate()
  const aLocal = new THREE.Matrix4().copy(malla.matrixWorld).invert()
  const nueva: RetraccionDeMusculo = {
    id: previa?.id ?? (t.siguienteRetraccion = (t.siguienteRetraccion ?? 0) + 1),
    nodo: malla.name,
    nombre: instrumento.nombre,
    malla,
    original,
    apoyo: malla.worldToLocal(golpe.punto.clone()),
    direccion: lateral.transformDirection(aLocal).normalize(),
    aperturaMm: Math.min(instrumento.aperturaMm ?? 10, instrumento.maximoMm),
    maximoMm: instrumento.maximoMm,
    ...(instrumento.radioMm !== undefined ? { radioMm: instrumento.radioMm } : {}),
  }
  t.retracciones = [...(t.retracciones ?? []).filter((r) => r !== previa), nueva]
  // La rueda sigue al último músculo pinchado (pincho–ruedita–pincho otra estructura–ruedita, pedido 10).
  t.retraccionActiva = nueva.id
  aplicarUnaRetraccion(nueva, unidadesPorMm)
  if (!instrumento.callado) {
    t.decir?.(`${nueva.nombre} apoyado en ${nueva.nodo.replace(/_/g, ' ')}: se retrae sin cortarlo (${nueva.aperturaMm} mm). Arrastrando con el botón derecho, hacia arriba lo abre y hacia abajo lo cierra.`)
  }
  u.alRetraer?.(estadoDeLasRetracciones(t))
  t.pedirDibujo?.()
  return nueva
}

/**
 * El Hohmann aparta lo que cubre el hueso donde se apoya (D-432): su punta pasa por debajo del músculo, pegada al hueso, y el
 * mango hace palanca sobre el borde. Abría solo las heridas, como un Farabeuf, y un músculo entero sobre el hueso —el tibial
 * anterior junto a la cresta— se quedaba donde estaba, con la pala metida dentro. Se busca el músculo que hay justo encima del
 * punto del hueso y se retrae hacia el labio que sostiene, como un clic del separador sobre él. Si ese músculo está abierto
 * ahí, ya lo aparta su herida: retraerlo además lo apartaría dos veces. Devuelve el nodo apartado, o `null`.
 */
function apartarLoQueCubreElHueso(t: Taller, u: LoUltimo, s: SeparadorEnEscena): string | null {
  const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
  const n = s.normal.clone().normalize()
  const origen = s.punto.clone().addScaledVector(n, 0.5 * unidadesPorMm)
  const golpe = new THREE.Raycaster(origen, n, 0, HONDURA_QUE_APARTA_EL_HOHMANN_MM * unidadesPorMm).intersectObjects(mallasConRol(t, u.piezas, ['musculo']), false)[0]
  if (!golpe) return null
  const abierto = (t.heridas?.get('musculo') ?? []).some((h) => {
    const bajo = deLadoDeLaHerida(h, golpe.point, unidadesPorMm)
    return bajo !== null && bajo.deLadoMm < MUSCULO_ABIERTO_JUNTO_AL_HOHMANN_MM
  })
  if (abierto) return null
  retraerElMusculo(t, u, { malla: golpe.object as THREE.Mesh, punto: golpe.point.clone(), normal: n }, { nombre: s.datos.nombre, maximoMm: s.datos.maximoMm }, s.direccion)
  return golpe.object.name
}

/** Cuánto aparta el periostótomo el tejido que despega del hueso: lo que mide su hoja, más o menos. */
const TEJIDO_QUE_APARTA_EL_PERIOSTOTOMO_MM = 8

/** Hasta dónde, por encima del hueso, se busca el músculo que el Hohmann aparta: lo que mide su pala. */
const HONDURA_QUE_APARTA_EL_HOHMANN_MM = 25
/** Un músculo con su herida a menos de esto del punto ya lo abre la herida, y el Hohmann no lo retrae además. */
const MUSCULO_ABIERTO_JUNTO_AL_HOHMANN_MM = 15

/** Abre o cierra la retracción activa (la última, o la que se eligió en la lista), dentro del tope de su separador. */
function moverLaRetraccion(t: Taller, u: LoUltimo, deltaMm: number) {
  const r = retraccionActivaDe(t)
  if (!r) return
  r.aperturaMm = Math.min(r.maximoMm, Math.max(0, r.aperturaMm + deltaMm))
  if (!aplicarUnaRetraccion(r, 1 / (u.milimetrosPorUnidad || 1000))) t.retracciones = (t.retracciones ?? []).filter((q) => q !== r)
  t.decir?.(`${r.nombre}: ${r.nodo.replace(/_/g, ' ')} retraído ${Math.round(r.aperturaMm)} mm${r.aperturaMm >= r.maximoMm ? ' · tope del separador' : ''}`)
  u.alRetraer?.(estadoDeLasRetracciones(t))
  t.pedirDibujo?.()
}

/**
 * Cambia el lado hacia el que se aparta el músculo (pedido 10: «que se desplace hacia delante o hacia atrás»). El apoyo
 * queda donde se pinchó; la cuenta parte de las posiciones originales, así que alternar no acumula nada.
 */
function invertirLaRetraccion(t: Taller, u: LoUltimo, id?: number) {
  const r = id === undefined ? retraccionActivaDe(t) : (t.retracciones ?? []).find((q) => q.id === id)
  if (!r) return
  // Lo que aparta una hoja (D-466) va hacia el labio que ella sostiene: darlo vuelta lo metería bajo la hoja de enfrente.
  const hoja = (t.separadores ?? []).find((s) => s.datos.aparta?.retraccion === r.id)
  if (hoja) {
    t.decir?.(`${hoja.datos.nombre}: aparta ${r.nodo.replace(/_/g, ' ')} hacia su lado. Para correrlo hacia el otro, suéltelo y baje la hoja de enfrente.`)
    return
  }
  const d = invertirLaDireccion([r.direccion.x, r.direccion.y, r.direccion.z])
  r.direccion.set(d[0], d[1], d[2])
  t.retraccionActiva = r.id
  if (!aplicarUnaRetraccion(r, 1 / (u.milimetrosPorUnidad || 1000))) t.retracciones = (t.retracciones ?? []).filter((q) => q !== r)
  t.decir?.(`${r.nombre}: ${r.nodo.replace(/_/g, ' ')} se aparta hacia el otro lado.`)
  u.alRetraer?.(estadoDeLasRetracciones(t))
  t.pedirDibujo?.()
}

/** Corre la zona que se retrae a lo largo del músculo (el eje del hueso), sin volver a pinchar. */
function correrLaRetraccion(t: Taller, u: LoUltimo, deltaMm: number) {
  const r = retraccionActivaDe(t)
  if (!r) return
  const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
  // El eje del hueso en el espacio local de la malla: la escala o el giro del nodo no deben torcer el sentido del corrimiento.
  const aLocal = new THREE.Matrix4().copy(r.malla.matrixWorld).invert()
  const eje = new THREE.Vector3(u.ejeLargo === 'x' ? 1 : 0, u.ejeLargo === 'y' ? 1 : 0, u.ejeLargo === 'z' ? 1 : 0)
    .transformDirection(aLocal)
    .normalize()
  const escalaLocal = new THREE.Vector3().setFromMatrixScale(aLocal).x || 1
  const nuevo = correrElApoyo([r.apoyo.x, r.apoyo.y, r.apoyo.z], [eje.x, eje.y, eje.z], deltaMm * unidadesPorMm * escalaLocal)
  r.apoyo.set(nuevo[0], nuevo[1], nuevo[2])
  if (!aplicarUnaRetraccion(r, unidadesPorMm)) t.retracciones = (t.retracciones ?? []).filter((q) => q !== r)
  t.decir?.(`${r.nombre}: la zona retraída de ${r.nodo.replace(/_/g, ' ')} se corrió ${deltaMm > 0 ? 'hacia proximal' : 'hacia distal'}.`)
  u.alRetraer?.(estadoDeLasRetracciones(t))
  t.pedirDibujo?.()
}

/** Devuelve un solo músculo retraído a su sitio. */
function soltarUnaRetraccion(t: Taller, u: LoUltimo, id: number) {
  const r = (t.retracciones ?? []).find((q) => q.id === id)
  if (!r) return
  const atributo = r.malla.geometry.getAttribute('position') as THREE.BufferAttribute | undefined
  if (atributo && atributo.array.length === r.original.length) {
    ;(atributo.array as Float32Array).set(r.original)
    atributo.needsUpdate = true
    rehacerLasMedidas(r.malla.geometry)
  }
  t.retracciones = (t.retracciones ?? []).filter((q) => q !== r)
  // Soltar desde la lista lo que apartaba una hoja (D-466) la devuelve a sostener su ventana, la fascia o la piel.
  if (devolverAlPlanoDeAntes(t, [id])) reaplicarSeparadores(t, u)
  u.alRetraer?.(estadoDeLasRetracciones(t))
  t.pedirDibujo?.()
}

/** Devuelve cada músculo retraído a su sitio y olvida las retracciones. */
function soltarLasRetracciones(t: Taller, u?: LoUltimo) {
  // Y las hojas que los apartaban enteros vuelven a su ventana (D-466); a posarlas, quien tenga con qué.
  const devueltas = devolverAlPlanoDeAntes(t, (t.retracciones ?? []).map((r) => r.id))
  if (devueltas && u) reaplicarSeparadores(t, u)
  for (const r of t.retracciones ?? []) {
    const atributo = r.malla.geometry.getAttribute('position') as THREE.BufferAttribute | undefined
    if (!atributo || atributo.array.length !== r.original.length) continue
    ;(atributo.array as Float32Array).set(r.original)
    atributo.needsUpdate = true
    rehacerLasMedidas(r.malla.geometry)
  }
  const habia = (t.retracciones ?? []).length > 0
  t.retracciones = []
  if (habia) {
    u?.alRetraer?.(estadoDeLasRetracciones(t))
    t.pedirDibujo?.()
  }
}

const NOMBRE_DEL_TINTE = 'tinte-de-info'
const NOMBRE_DEL_TINTE_DEL_AGARRE = 'tinte-del-agarre'

/**
 * El tinte de lo que agarraría el clic en «Mover» (P-013, pedido 6). Como el de «Seleccionar estructura», es una malla
 * hija con la misma geometría y no un cambio del material, que los huesos comparten; y no se pincha, para que el clic
 * caiga en la pieza. Naranja y más tenue que el azul de la ficha, para que los dos se distingan si coinciden.
 */
function tinteDeAgarre(malla: THREE.Mesh): THREE.Mesh {
  const tinte = new THREE.Mesh(
    malla.geometry,
    new THREE.MeshBasicMaterial({
      color: 0xf5a073,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  )
  tinte.name = NOMBRE_DEL_TINTE_DEL_AGARRE
  tinte.userData.deInterfaz = true
  tinte.raycast = () => {}
  malla.add(tinte)
  return tinte
}

/**
 * Pone un tinte translúcido sobre la malla de `nodo` y quita el anterior. Es otra malla hija con la misma geometría y
 * no un cambio del material de la pieza: los materiales los tocan la fluoroscopia, los colores por papel y la
 * visibilidad, y devolver el original después de todo eso era un camino a un color equivocado. Esta no se puede
 * pinchar (`raycast` vacío), para que el clic siguiente siga cayendo en la pieza y no en su tinte.
 */
export function resaltarUnNodo(taller: { raiz?: THREE.Object3D | null; pedirDibujo?: () => void }, nodo: string | null) {
  const raiz = taller.raiz
  if (!raiz) return
  const viejos: THREE.Object3D[] = []
  raiz.traverse((o) => {
    if (o.name === NOMBRE_DEL_TINTE) viejos.push(o)
  })
  for (const v of viejos) {
    v.parent?.remove(v)
    ;(v as THREE.Mesh).material instanceof THREE.Material && ((v as THREE.Mesh).material as THREE.Material).dispose()
  }
  if (nodo) {
    let destino: THREE.Mesh | null = null
    raiz.traverse((o) => {
      if (!destino && (o as THREE.Mesh).isMesh && o.name === nodo && o.visible && !esDeInterfazDelModelo(o)) destino = o as THREE.Mesh
    })
    const malla = destino as THREE.Mesh | null
    if (malla) {
      const tinte = new THREE.Mesh(
        malla.geometry,
        new THREE.MeshBasicMaterial({
          color: 0x2f7bff,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      )
      tinte.name = NOMBRE_DEL_TINTE
      tinte.userData.deInterfaz = true
      tinte.raycast = () => {}
      malla.add(tinte)
    }
  }
  taller.pedirDibujo?.()
}

/**
 * Enciende las mallas del modelo cuyo nombre está en `visibles` y apaga las demás; `null` las enciende todas.
 * No toca lo que no es una pieza (`esDeInterfazDelModelo`): la herida se ve o no según la malla que la lleva,
 * y su cinta decide sola cuándo apartarse (`actualizarCinta`).
 */
export function aplicarVisibilidad(raiz: THREE.Object3D, visibles: string[] | null) {
  raiz.traverse((objeto) => {
    if (!(objeto as THREE.Mesh).isMesh || esDeInterfazDelModelo(objeto)) return
    objeto.visible = visibles === null || visibles.includes(objeto.name)
  })
}

/** El nodo declarado como fragmento móvil, si el archivo lo trae. */
/**
 * Pone a los nodos del modelo el nombre que el caso les da, cuando el modelo los trae con otro parecido (ver `src/lib/emparejarNodos.ts`). Se hace una sola vez al cargar y así
 * todo lo que busca por nombre exacto —los roles, las capas, **el fragmento que se reduce**— sigue funcionando sin tocarlo. Sin esto, un modelo exportado de nuevo dejaba el caso sin
 * fragmento y la reducción automática decía que no había nada que reducir.
 */
function renombrarSegunElCaso(raiz: THREE.Object3D, piezas: PiezaDelCaso[]) {
  const mallas = new Map<string, THREE.Object3D>()
  const otros = new Map<string, THREE.Object3D>()
  raiz.traverse((o) => {
    if (!o.name) return
    const destino = (o as THREE.Mesh).isMesh ? mallas : otros
    if (!destino.has(o.name)) destino.set(o.name, o)
  })
  const nombresDelModelo = [...new Set([...mallas.keys(), ...otros.keys()])]
  const pares = emparejarNodos(nombresDelModelo, piezas.map((p) => p.nodo))
  for (const [delCaso, delModelo] of pares) {
    // La malla antes que el grupo que se llame igual: los roles se aplican a mallas.
    const nodo = mallas.get(delModelo) ?? otros.get(delModelo)
    if (nodo) nodo.name = delCaso
  }
  if (pares.size > 0) console.info(`[simulador] ${pares.size} pieza(s) del caso se reconocieron con otro nombre en el modelo:`, Object.fromEntries(pares))
}

function buscarFragmento(raiz: THREE.Object3D, piezas: PiezaDelCaso[]): THREE.Object3D | undefined {
  const nombre = piezas.find((p) => p.rol === 'fragmento')?.nodo
  // Sin pieza marcada, el modelo exportado del atlas ya dice cuál es el trozo que se mueve: el distal («..._fragmento_distal», el que se tracciona). Se usa ese antes que dejar
  // el caso sin nada que reducir; marcar la pieza en el Taller sigue siendo lo correcto y tiene prioridad.
  let porConvencion: THREE.Object3D | undefined
  if (!nombre) {
    raiz.traverse((o) => {
      if (!porConvencion && (o as THREE.Mesh).isMesh && /fragmento_distal/.test(normalizarNombreDeNodo(o.name))) porConvencion = o
    })
  }
  if (!nombre && !porConvencion) return undefined
  const fragmento = (nombre ? raiz.getObjectByName(nombre) : porConvencion) ?? undefined
  // El archivo del taller ya trae el origen en el foco (`focoEnElOrigen`, D-304): correrlo al centro del trozo era
  // deshacer lo que `pivoteEnElFoco` hizo a propósito, y girar el fragmento sobre su mitad corría la fractura de lado.
  if (fragmento && fragmento.userData.focoEnElOrigen !== true) pivoteEnSuCentro(fragmento)
  return fragmento
}

/**
 * Lleva el origen del fragmento al centro de su propia geometría, sin moverlo.
 *
 * El giro de la reducción se aplica sobre el origen del nodo. Si el archivo
 * trae cada pieza con el origen en el del cuerpo —lo normal en lo exportado
 * del atlas sin centrar—, ese origen queda a decenas de centímetros del hueso,
 * y los 12° de angulación del caso de la mano lanzaban el metacarpiano a
 * 17 cm, fuera de la mano: se veía un hueso suelto lejos y el residente no
 * tenía nada que reducir. Además el giro arrastraba el hueso y el panel de
 * medidas, que mide la posición del nodo, no se enteraba.
 *
 * Se hace aquí, al cargar, y no pidiendo modelos bien preparados: un archivo
 * mal centrado no da error en ningún sitio, solo un caso que no se puede jugar.
 * La posición y el giro de partida se leen después, así que `estadoDelFragmento`
 * sigue midiendo contra el sitio de verdad.
 */
function pivoteEnSuCentro(fragmento: THREE.Object3D) {
  // Una vez por nodo, marcado, y no «si el centro ya está cerca de cero»: el
  // efecto de las piezas vuelve a pasar por aquí en cada repintado del taller,
  // y en un modelo en milímetros lo que deja `translate` en float32 pasa de
  // cualquier margen absoluto. Cada pasada clonaba otra vez la geometría sin
  // soltar la anterior —memoria de la tarjeta que no vuelve— y corría el hueso
  // unas micras (O-076).
  if (fragmento.userData.pivoteCentrado) return
  fragmento.updateMatrixWorld(true)
  const inversa = fragmento.matrixWorld.clone().invert()
  const caja = new THREE.Box3()
  fragmento.traverse((objeto) => {
    const malla = objeto as THREE.Mesh
    if (!malla.isMesh) return
    malla.geometry.computeBoundingBox()
    if (!malla.geometry.boundingBox) return
    // Caja de cada malla en el espacio propio del fragmento.
    const relativa = malla.matrixWorld.clone().premultiply(inversa)
    caja.union(malla.geometry.boundingBox.clone().applyMatrix4(relativa))
  })
  if (caja.isEmpty()) return
  const centro = caja.getCenter(new THREE.Vector3())
  fragmento.userData.pivoteCentrado = true
  if (centro.lengthSq() === 0) return
  // La pose del archivo se corre igual: contra ella se guarda dónde va el trozo reducido (P-008 E5).
  correrElOrigenDelArchivo(fragmento, centro)

  // Lo de dentro retrocede lo mismo que avanza el nodo: el hueso no se mueve.
  const malla = fragmento as THREE.Mesh
  if (malla.isMesh) {
    malla.geometry = malla.geometry.clone()
    malla.geometry.translate(-centro.x, -centro.y, -centro.z)
  }
  for (const hijo of fragmento.children) hijo.position.sub(centro)
  fragmento.position.add(centro.clone().multiply(fragmento.scale).applyQuaternion(fragmento.quaternion))
  fragmento.updateMatrixWorld(true)
}

/**
 * Las posiciones reducidas del caso, puestas en la escena (P-008 E5): la pose de cada trozo reducido y, si el fragmento
 * tiene la suya, su sitio de reposo —contra él mide la consola y ahí lo deja la reducción automática—. Devuelve si el
 * sitio de reposo del fragmento cambió.
 *
 * Se rehace solo si cambian las posiciones guardadas o el fragmento: en el taller las piezas llegan como lista nueva en
 * cada repintado, y recalcular cada vez las poses de todos los trozos no cuesta mucho, pero tampoco sirve de nada.
 */
function aplicarPosicionesReducidas(t: Taller, piezas: PiezaDelCaso[]): boolean {
  if (!t.raiz) return false
  const conPosicion = piezas.flatMap((p) => (p.posicionReducida ? [[p.nodo, p.posicionReducida] as const] : []))
  // La del archivo, si la fila del fragmento no trae la suya (D-304). Hace falta aquí y no basta con que la consola la
  // pase a las piezas (`piezasConLasDelModelo`): la consola solo lee los nodos del archivo después de que cargue, y para
  // entonces el fragmento ya se colocó contra el reposo de antes.
  const f0 = t.fragmento
  const delArchivo = f0 && !conPosicion.some(([nodo]) => nodo === f0.name) ? transformacionValida(f0.userData.posicionReducida) : null
  if (f0 && delArchivo) conPosicion.push([f0.name, delArchivo] as const)
  // Por nodo, para que la misma posición llegada por los dos caminos dé la misma clave y no se rehaga.
  conPosicion.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  const clave = `${t.fragmento?.name ?? ''}|${JSON.stringify(conPosicion)}`
  if (clave === t.claveDeLaReduccion) return false
  const primeraVez = t.claveDeLaReduccion === undefined
  t.claveDeLaReduccion = clave
  t.posesReducidas = posesReducidasDe(t.raiz, conPosicion)
  const f = t.fragmento
  if (!f) return false
  const reducida = t.posesReducidas.get(f)
  // Sin posición reducida, el sitio de reposo es donde el fragmento está en el archivo. Al cargar ya lo puso la carga;
  // después hay que ponerlo, porque el editor pudo quitar la posición reducida o marcar otro trozo como fragmento.
  if (!reducida && primeraVez) return false
  const posicion = new THREE.Vector3()
  const cuaternion = new THREE.Quaternion()
  ;(reducida ?? poseDelArchivo(f)).decompose(posicion, cuaternion, new THREE.Vector3())
  t.origenDelFragmento = { posicion, rotacion: new THREE.Euler().setFromQuaternion(cuaternion, f.rotation.order) }
  return true
}

/**
 * Enciende y apaga según el rol declarado. Los implantes empiezan ocultos.
 *
 * Se aplican los **cambios** de rol y no el estado entero, que sería más corto
 * de escribir. Dos razones, y las dos se pagaron caras.
 *
 * Antes esto solo apagaba y nunca encendía: el autor que marcaba una pieza como
 * «implante» y se arrepentía la dejaba invisible para siempre. La fila seguía
 * bien puesta en la tabla, el nodo seguía en el archivo y no había ningún
 * aviso; la única salida era recargar y perder el formulario a medio llenar.
 *
 * Y asignar `visible` a todo en cada llamada tampoco vale, porque quien manda
 * sobre la visibilidad es `mostrar()` —las capas de la consola, el «Solo esto»
 * del taller— y aquí se entra en cada repintado: en el taller la lista de
 * piezas se recalcula en el cuerpo del componente y llega siempre como array
 * nuevo, así que aislar una pieza se desharía solo al pulsar lo siguiente.
 */
export function aplicarPiezas(taller: Taller, piezas: PiezaDelCaso[]) {
  const raiz = taller.raiz
  if (!raiz) return
  const porNombre = new Map(piezas.map((p) => [p.nodo, p]))
  raiz.traverse((objeto) => {
    if (!(objeto as THREE.Mesh).isMesh) return
    const rol = porNombre.get(objeto.name)?.rol
    const anterior = taller.rolesAplicados.get(objeto.name)
    if (rol === anterior) return
    if (rol) taller.rolesAplicados.set(objeto.name, rol)
    else taller.rolesAplicados.delete(objeto.name)
    if (rol === 'implante') objeto.visible = false
    else if (anterior === 'implante') objeto.visible = true
  })
}

// ------------------------------------------------- ayudas de los rayos X
/**
 * El vector de cada eje, para las proyecciones y la guía de angulación.
 *
 * `AP` y `lateral` son las dos vistas de un C-arm, perpendiculares entre sí y al
 * eje largo del hueso. Con el eje en Y —lo habitual— son mirar desde delante (+Z)
 * y desde un lado (+X).
 */
const VECTOR_DEL_EJE: Record<EjeLargo, THREE.Vector3> = {
  x: new THREE.Vector3(1, 0, 0),
  y: new THREE.Vector3(0, 1, 0),
  z: new THREE.Vector3(0, 0, 1),
}

/**
 * El trozo de hueso fijo que **se le enfrenta** al fragmento del caso: el de huella (en los dos ejes que no son el largo)
 * más parecida a la del fragmento y pegado a él a lo largo del eje —no la fíbula, que va al lado, ni el fémur, que está
 * lejos—. Con él se sitúa el foco del injerto y se mide el ancho del hueso del % del desplazamiento (Q-010).
 */
/**
 * Si el fragmento es el trozo distal o el proximal (D-303). La lectura clínica es siempre la del distal respecto del
 * proximal, y un proximal que se mueve se lee al revés: si se tomara por distal, su varo saldría como valgo.
 *
 * Lo dice el archivo del atlas (`trozo`). Si no, se mira de qué lado del hueso fijo que tiene enfrente cae a lo largo
 * del eje; sin hueso enfrente, distal, que es el convenio del exportador («…_fragmento_distal»).
 */
function trozoQueSeMueve(
  t: Taller,
  piezas: PiezaDelCaso[],
  largo: readonly [number, number, number],
  milimetrosPorUnidad: number,
): 'distal' | 'proximal' {
  const f = t.fragmento
  if (!f) return 'distal'
  const escrito = trozoDelFragmento(f)
  if (escrito) return escrito
  const i = [0, 1, 2].reduce((a, b) => (Math.abs(largo[b]) > Math.abs(largo[a]) ? b : a), 0)
  const enfrente = huesoQueSeEnfrenta(t, piezas, i, milimetrosPorUnidad)
  if (!enfrente) return 'distal'
  const delFragmento = enfrente.cajaDelFragmento.getCenter(new THREE.Vector3())
  const delHueso = enfrente.caja.getCenter(new THREE.Vector3())
  return delFragmento.sub(delHueso).dot(new THREE.Vector3(largo[0], largo[1], largo[2])) >= 0 ? 'distal' : 'proximal'
}

function huesoQueSeEnfrenta(
  taller: Taller,
  piezas: PiezaDelCaso[],
  eje: number,
  milimetrosPorUnidad: number,
): { malla: THREE.Mesh; caja: THREE.Box3; cajaDelFragmento: THREE.Box3 } | null {
  const f = taller.fragmento
  if (!f) return null
  const [j, k] = [0, 1, 2].filter((x) => x !== eje)
  const cajaF = new THREE.Box3().setFromObject(f)
  const solape = (a: THREE.Box3, b: THREE.Box3, e: number) => Math.max(0, Math.min(a.max.getComponent(e), b.max.getComponent(e)) - Math.max(a.min.getComponent(e), b.min.getComponent(e)))
  const area = (c: THREE.Box3) => (c.max.getComponent(j) - c.min.getComponent(j)) * (c.max.getComponent(k) - c.min.getComponent(k))
  let elegido: { malla: THREE.Mesh; caja: THREE.Box3 } | null = null
  let mejor = 0.2
  for (const h of huesoFijo(taller, piezas)) {
    const c = new THREE.Box3().setFromObject(h)
    const huecoAlLargo = Math.max(0, Math.max(c.min.getComponent(eje) - cajaF.max.getComponent(eje), cajaF.min.getComponent(eje) - c.max.getComponent(eje)))
    if (huecoAlLargo * milimetrosPorUnidad > 60) continue
    const parecido = (solape(cajaF, c, j) * solape(cajaF, c, k)) / Math.max(area(cajaF), area(c), 1e-9)
    if (parecido > mejor) {
      mejor = parecido
      elegido = { malla: h, caja: c }
    }
  }
  return elegido ? { ...elegido, cajaDelFragmento: cajaF } : null
}

/** Los vértices de cada malla en el mundo, mientras no se mueva: el ancho del foco se pide a cada arrastre del fragmento. */
const verticesEnElMundo = new WeakMap<THREE.Mesh, { firma: string; posiciones: Float32Array }>()

/**
 * Las secciones del hueso fijo junto al foco (`seccionesDelHueso`), guardadas: el % se recalcula con cada movimiento
 * del fragmento, y el hueso fijo no se mueve. Cortar todos sus triángulos en cada arrastre, en un hueso de cientos de
 * miles, es lo que se nota en la mano; con las secciones guardadas solo se proyectan unos cientos de puntos.
 */
const seccionesGuardadas = new WeakMap<THREE.Mesh, { clave: string; secciones: number[][] }>()
function seccionesEnElMundo(malla: THREE.Mesh, eje: EjeLargo, desde: number, hasta: number): number[][] {
  const posiciones = posicionesEnElMundo(malla)
  const clave = `${verticesEnElMundo.get(malla)?.firma}|${eje}|${desde}|${hasta}`
  const guardadas = seccionesGuardadas.get(malla)
  if (guardadas && guardadas.clave === clave) return guardadas.secciones
  const secciones = seccionesDelHueso(posiciones, malla.geometry.index?.array ?? null, eje, desde, hasta)
  seccionesGuardadas.set(malla, { clave, secciones })
  return secciones
}

function posicionesEnElMundo(malla: THREE.Mesh): Float32Array {
  malla.updateWorldMatrix(true, false)
  const firma = malla.matrixWorld.elements.join(',')
  const guardadas = verticesEnElMundo.get(malla)
  if (guardadas && guardadas.firma === firma) return guardadas.posiciones
  const atributo = malla.geometry.getAttribute('position')
  const posiciones = new Float32Array(atributo.count * 3)
  const v = new THREE.Vector3()
  for (let n = 0; n < atributo.count; n++) {
    v.fromBufferAttribute(atributo, n).applyMatrix4(malla.matrixWorld)
    posiciones[3 * n] = v.x
    posiciones[3 * n + 1] = v.y
    posiciones[3 * n + 2] = v.z
  }
  verticesEnElMundo.set(malla, { firma, posiciones })
  return posiciones
}

/** Las mallas visibles que no son del fragmento, y de ellas las que el caso llama hueso. */
function huesoFijo(taller: Taller, piezas: PiezaDelCaso[]): THREE.Mesh[] {
  const { raiz, fragmento } = taller
  if (!raiz) return []
  const rolDe = new Map(piezas.map((p) => [p.nodo, p.rol]))
  const candidatas: THREE.Mesh[] = []
  raiz.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || !m.visible) return
    if (fragmento && perteneceA(m, fragmento)) return
    candidatas.push(m)
  })
  const conRol = candidatas.filter((m) => rolDe.get(m.name) === 'hueso')
  return conRol.length > 0 ? conRol : candidatas
}

/**
 * Pone o quita las dos ayudas de aprendizaje de los rayos X.
 *
 * Se llama cuando cambia cualquiera de sus condiciones, y es idempotente: lo
 * que ya está bien puesto se deja y lo que sobra se quita.
 *
 * El objetivo es una **copia** del fragmento colocada en el sitio de reposo, o
 * sea donde debe quedar la reducción correcta, pintada de verde y translúcida.
 * Comparte la geometría con el fragmento real: por eso al quitarla solo se
 * sueltan sus materiales, y nunca su geometría.
 */
export function sincronizarAyudas(
  taller: Taller,
  encendidas: boolean,
  ayudas: AyudasDeEscopia | undefined,
) {
  const escena = taller.escena
  if (!escena) return

  const quererObjetivo =
    encendidas && !!ayudas?.objetivo && !!taller.fragmento && !!taller.origenDelFragmento
  if (!quererObjetivo && taller.fantasma) {
    escena.remove(taller.fantasma)
    taller.fantasma.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) (m.material as THREE.Material).dispose()
    })
    taller.fantasma = undefined
  }
  if (quererObjetivo && !taller.fantasma && taller.fragmento && taller.origenDelFragmento) {
    const original = taller.fragmento
    const origen = taller.origenDelFragmento
    const copia = original.clone(true)
    copia.position.copy(origen.posicion)
    copia.rotation.copy(origen.rotacion)
    copia.updateMatrix()
    const verde = new THREE.MeshBasicMaterial({
      color: 0x3ddc84,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    copia.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) {
        m.material = verde.clone()
        m.renderOrder = 5
        m.visible = true
      }
    })
    verde.dispose()
    // La copia cuelga de la escena y no del padre del fragmento, para que
    // `raiz.traverse` —que decide qué se ve, qué se señala y qué se mide— no la
    // encuentre. Se le pasa el mundo del padre a mano.
    original.parent?.updateMatrixWorld(true)
    const mundoDelPadre = original.parent ? original.parent.matrixWorld : new THREE.Matrix4()
    const grupo = new THREE.Group()
    grupo.matrixAutoUpdate = false
    grupo.matrix.copy(mundoDelPadre).multiply(copia.matrix)
    copia.matrixAutoUpdate = false
    copia.matrix.identity()
    grupo.add(copia)
    grupo.userData.auxiliar = true
    grupo.userData.deAyuda = true
    escena.add(grupo)
    taller.fantasma = grupo
  }

  const quererEjes = encendidas && !!ayudas?.ejes && !!taller.fragmento
  if (!quererEjes && taller.guias) {
    escena.remove(taller.guias)
    taller.guias.geometry.dispose()
    ;(taller.guias.material as THREE.Material).dispose()
    taller.guias = undefined
  }
  if (quererEjes && !taller.guias) {
    const geometria = new THREE.BufferGeometry()
    geometria.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3))
    // Verde el eje del hueso fijo, ámbar el del fragmento: la separación entre
    // los dos es la angulación que la consola mide.
    geometria.setAttribute(
      'color',
      new THREE.BufferAttribute(
        new Float32Array([0.24, 0.86, 0.52, 0.24, 0.86, 0.52, 1, 0.76, 0.2, 1, 0.76, 0.2]),
        3,
      ),
    )
    const material = new THREE.LineBasicMaterial({
      vertexColors: true,
      depthTest: false,
      transparent: true,
    })
    const lineas = new THREE.LineSegments(geometria, material)
    lineas.renderOrder = 998
    lineas.frustumCulled = false
    escena.add(lineas)
    taller.guias = lineas
  }
}

/**
 * Recoloca los dos ejes sobre el modelo. Es barato, y se llama en cada dibujo
 * mientras la guía esté encendida: el fragmento se mueve con el ratón.
 */
function actualizarGuias(taller: Taller, eje: EjeLargo, piezas: PiezaDelCaso[]) {
  const { guias, fragmento, origenDelFragmento: origen, raiz } = taller
  if (!guias || !fragmento || !origen || !raiz) return
  raiz.updateMatrixWorld(true)

  const caja = new THREE.Box3()
  for (const m of huesoFijo(taller, piezas)) caja.expandByObject(m)
  const cajaDelFragmento = new THREE.Box3().setFromObject(fragmento)
  if (caja.isEmpty()) caja.copy(cajaDelFragmento)
  if (caja.isEmpty()) return

  const eje0 = VECTOR_DEL_EJE[eje].clone()
  const centroFijo = caja.getCenter(new THREE.Vector3())
  const mitad = Math.max(...caja.getSize(new THREE.Vector3()).toArray()) * 0.6 || 0.1

  // La rotación del fragmento respecto de su sitio de reposo: es lo que se
  // movió, y lo único que inclina su eje.
  const reposo = new THREE.Quaternion().setFromEuler(origen.rotacion)
  const delta = fragmento.quaternion.clone().multiply(reposo.invert())
  const ejeDelFragmento = eje0.clone().applyQuaternion(delta).normalize()
  const centroDelFragmento = cajaDelFragmento.getCenter(new THREE.Vector3())

  const posiciones = guias.geometry.getAttribute('position') as THREE.BufferAttribute
  const poner = (i: number, v: THREE.Vector3) => posiciones.setXYZ(i, v.x, v.y, v.z)
  poner(0, centroFijo.clone().addScaledVector(eje0, -mitad))
  poner(1, centroFijo.clone().addScaledVector(eje0, mitad))
  poner(2, centroDelFragmento.clone().addScaledVector(ejeDelFragmento, -mitad * 0.55))
  poner(3, centroDelFragmento.clone().addScaledVector(ejeDelFragmento, mitad * 0.55))
  posiciones.needsUpdate = true
}

// ------------------------------------------------------------------ heridas

/** Todas las mallas cortadas, de todas las capas. */
function todasLasHeridas(taller: Taller): HeridaEnCapa[] {
  return [...(taller.heridas?.values() ?? [])].flat()
}

/** Lo que hay cortado y abierto, o `null` si no se ha cortado nada. */
export function estadoDeLasHeridas(taller: Taller, milimetrosPorUnidad: number): EstadoDeLasHeridas | null {
  const todas = todasLasHeridas(taller)
  if (todas.length === 0) return null
  const unidadesPorMm = 1 / (milimetrosPorUnidad || 1000)
  // Una incisión en T o en cruz es una sola (D-420): una fila, con el número del grupo, lo que mide cada trazo y la
  // suma. Cada pedazo mide lo que se ve de él: el milímetro que pasa la línea de la otra está dentro de su herida. Los
  // dos brazos de un trazo que cruzó otra se juntan en su tramo (`tramosDeLosTrazos`).
  const grupos = unionesDe(taller.cortes ?? [])
  const porGrupo = new Map<number, ResumenDeIncision & { pedazos: number[]; trozos: { largoMm: number; nace?: NaceGuardado[] }[] }>()
  for (const c of taller.cortes ?? []) {
    const suyas = todas.filter((h) => h.incision === c.id)
    if (suyas.length === 0 || c.id === undefined) continue
    const juntas = Math.max(...suyas.map((h) => (h.unida?.alInicio ? 1 : 0) + (h.unida?.alFinal ? 1 : 0)))
    const largoMm = Math.max(0, Math.max(...suyas.map((h) => h.largo)) / unidadesPorMm - juntas * PASADO_DE_LA_LINEA_MM)
    // El hueco entero: lo que la apartan y lo que se abre sola (P-015). El panel dice lo que se ve.
    const aperturaMm = Math.max(...suyas.map(aberturaDe)) / unidadesPorMm
    const delGrupo = grupos.get(c.id) ?? c.id
    const fila = porGrupo.get(delGrupo)
    if (fila) {
      fila.largoMm += largoMm
      fila.trozos.push({ largoMm, nace: c.nace })
      fila.pedazos.push(c.id)
      fila.aperturaMm = Math.max(fila.aperturaMm, aperturaMm)
    } else
      porGrupo.set(delGrupo, { id: delGrupo, capa: c.plano, largoMm, aperturaMm, pedazos: [c.id], trozos: [{ largoMm, nace: c.nace }] })
  }
  const cerca = EXTREMO_QUE_DA_A_LA_OTRA_MM * unidadesPorMm
  const incisiones: ResumenDeIncision[] = [...porGrupo.values()].map(({ pedazos, trozos, ...r }) => {
    if (pedazos.length < 2) return r
    const tramosMm = tramosDeLosTrazos(trozos, cerca)
    return tramosMm.length > 1 ? { ...r, tramosMm, pedazos } : { ...r, pedazos }
  })
  // La herida, en la cabecera del panel: la incisión más larga, con sus pedazos.
  const mayor = incisiones.reduce<ResumenDeIncision | undefined>((a, r) => (!a || r.largoMm > a.largoMm ? r : a), undefined)
  return {
    capas: [...(taller.heridas?.keys() ?? [])],
    largoMm: mayor?.largoMm ?? Math.max(...todas.map((h) => h.largo)) / unidadesPorMm,
    ...(mayor?.tramosMm ? { tramosMm: mayor.tramosMm } : {}),
    aperturaMm: Math.max(...todas.map(aberturaDe)) / unidadesPorMm,
    incisiones,
  }
}

// --------------------------------------------------------------- fijación

/** Lo que hay fijado: la placa y sus tornillos, o `null` si no hay placa. */
/**
 * Quita los tornillos de bloqueo que pasaban por el clavo: si el clavo se retira o se rehace el canal, ellos no tienen dónde estar. Va **antes** de quitar el clavo,
 * que olvida la cuenta de bloqueos.
 */
function soltarLosBloqueos(t: Taller) {
  const e = t.enclavado
  if (!e || !t.implantes || e.bloqueos.length === 0) return
  for (const b of e.bloqueos) quitarUnTornillo(t.implantes, b.tornilloId)
  e.bloqueos = []
}

/** El estado de la mesa de modelado con la placa comparada con la plantilla, si hay una moldeada en el hueso (P-017 E14). */
function estadoDeLaMesaConLaPlantilla(mesa: MesaDeModelado, plantilla: PlantillaEnElHueso | undefined): EstadoDeLaMesa {
  return { ...estadoDeLaMesa(mesa), conLaPlantilla: plantilla ? comparacionConLaPlaca(plantilla, mesa) : null }
}

/**
 * Lo que dice el asiento de la placa (P-009) con el nombre de cada trozo como lo ve quien opera: la etiqueta que le puso
 * el editor o, sin ella, su nodo; y con la lectura del foco que ve la consola. `null` si la placa no se pudo asentar
 * como un sólido (un modelo sin hueso alrededor).
 */
function avisoDeLaPlacaPuesta(
  placa: PlacaColocada,
  piezas: readonly PiezaDelCaso[],
  foco: ReduccionDelFoco | null | undefined,
): { texto: string; atencion: boolean } | null {
  if (!placa.asiento) return null
  const nombreDe = (nodo: string) => piezas.find((p) => p.nodo === nodo)?.etiqueta?.trim() || nodo.replace(/_/g, ' ')
  return avisoDelAsiento(placa.asiento, nombreDe, piezas.some((p) => p.rol === 'fragmento'), foco)
}

export function estadoDeLaFijacion(taller: Taller): EstadoDeLaFijacion | null {
  const imp = taller.implantes
  const tray = taller.trayectoriaDelTornillo
  // Sin placa pero con tornillos o con una trayectoria (P-004 E9) también hay fijación que contar, y con un orificio del clavo brocado
  // (P-017 E10).
  const orificios = taller.enclavado?.orificios
  if (!imp?.placa && !(imp && imp.tornillos.size > 0) && !tray && !orificios?.size) return null
  return {
    placa: imp?.placa
      ? {
          nombre: imp.placa.nombre,
          agujeros: imp.placa.agujerosMm.length,
          apoyada: imp.placa.separadaDelHuesoMm <= 1.5,
          separadaDelHuesoMm: imp.placa.separadaDelHuesoMm,
          fijada: imp.placa.fijada,
          ajuste: { ...imp.placa.ajuste },
          rangos: imp.placa.rangos,
          sentidoDelLado: imp.placa.sentidoDelLado,
          agujerosDelModelo: imp.placa.agujerosDelModelo,
          aviso: imp.placa.avisoDeOrificios,
          asiento: imp.placa.asiento ?? null,
          forma: formaDeLosAgujeros({ nombre: imp.placa.nombre }),
          // La de cada agujero, si el modelo la dice (D-426): el panel ofrece elegir dónde brocar solo en los que no son redondos.
          formas: imp.placa.formasDelModelo,
          semilargoDelOvalMm: semilargoDelOval(imp.placa),
          ladoDeLaFractura: taller.ladosDeLaFractura?.() ?? {},
          desviaciones: Object.fromEntries(taller.desviaciones ?? []),
        }
      : null,
    tornillos: [...(imp?.tornillos.values() ?? [])].map((t) => t.datos).sort((a, b) => a.agujero - b.agujero),
    agujeros: imp?.placa
      ? [...imp.placa.agujeros.entries()]
          .sort(([a], [b]) => a - b)
          .map(([indice, e]) => ({ indice, perforado: e.perforado, medido: e.medido }))
      : [],
    trayectoria: tray
      ? {
          largoMm: tray.largoMm,
          anguloConElEje: tray.anguloConElEje,
          perforado: tray.estado.perforado,
          medido: tray.estado.medido,
        }
      : null,
    compresion: taller.compresion && taller.compresion.mm > 0 ? { mm: taller.compresion.mm, tecnicas: [...taller.compresion.tecnicas] } : null,
    orificios: [...(orificios ?? [])].map(([id, o]) => ({ id, perforado: o.perforado, medido: o.medido })),
  }
}

// ------------------------------------------------------------------ sutura

/**
 * De qué lado de la herida cae un punto, o 0 si no hay herida a menos de 25 mm. Con `plano` (el cierre por planos) solo
 * cuenta la herida de ese plano: una puntada de fascia cae a un lado u otro de la herida de la fascia, no de la de la piel.
 */
function ladoDelPunto(taller: Taller, punto: THREE.Vector3, unidadesPorMm: number, plano?: PlanoBlando): 1 | -1 | 0 {
  let mejor: { lado: 1 | -1; cerca: number } | null = null
  const delPlano = plano ? (taller.heridas?.get(plano) ?? []) : []
  const heridas = delPlano.length > 0 ? delPlano : todasLasHeridas(taller)
  for (const h of heridas) {
    const info = ladoDeLaHerida(h, punto)
    if (info && (!mejor || info.cerca < mejor.cerca)) mejor = { lado: info.lado, cerca: info.cerca }
  }
  return mejor && mejor.cerca <= 25 * unidadesPorMm ? mejor.lado : 0
}

/**
 * Cuánto abre cada labio de una herida en un punto de su largo. Sin perfil es parejo; con él, es lo que
 * manden los separadores colocados. `t` ausente se toma por la mitad de la herida.
 */
/** Una aguja de Kirschner clavada y dejada puesta (P-005 E3): la malla del alambre y lo que se midió al clavarla. */
interface AlambrePuesto {
  malla: THREE.Mesh
  profundidadMm: number
  salidaPorLaOpuestaMm: number
}

function aperturaAqui(h: HeridaEnCapa, t: number | undefined): { mas: number; menos: number } {
  return h.perfil ? h.perfil(t ?? 0.5) : { mas: h.mas, menos: h.menos }
}

// ------------------------------------------------- separadores y pinzas colocados

type LoUltimo = {
  musculoObjetivo?: { nodo: string; accion: 'cortar' | 'separar' } | null
  alRetraer?: (estado: EstadoDeLasRetracciones) => void
  milimetrosPorUnidad: number
  piezas: PiezaDelCaso[]
  ejeLargo: EjeLargo
  alSeparar?: (estado: EstadoDeLosSeparadores) => void
  alPellizcar?: (estado: EstadoDeLosPellizcos) => void
  alHerir?: (estado: EstadoDeLasHeridas | null) => void
  alCoser?: (estado: EstadoDeLaSutura | null) => void
  alTrazar?: (puntos: Punto3[], plano?: PlanoDeCorte | null, largoMm?: number) => void
  alGesto?: (texto: string, tono: 'bien' | 'atencion' | 'grave') => void
  alDisecar?: (estado: EstadoDeLaDiseccion | null) => void
  alReducir?: (estado: EstadoDeLaReduccion) => void
  /** La consola vuelve a medir el fragmento: aquí, cuando soltar una pinza pierde la reducción (P-017 E13). */
  alMoverFragmento?: (posicion: Punto3, giros: Punto3) => void
  movimientoPorEje?: { accion: AccionDeMovimiento; eje: EjeAnatomico } | null
  asasLibres?: boolean
  alElegirPieza?: (nombre: string | null) => void
  alCambiarLaBroca?: (estado: EstadoDeLaBroca | null) => void
  alCambiarElTornillo?: (estado: EstadoDelTornilloQueEntra | null) => void
  diametroDeTornillo?: number | null
  marcandoLaTrayectoria?: boolean
  alCambiarLaTrayectoria?: (estado: EstadoDeLaTrayectoria | null) => void
}

/**
 * Las mallas que la broca puede perforar y la placa puede apoyarse en: el hueso y el fragmento, y solo los visibles.
 * La piel y el músculo se atraviesan —la broca va con su camisa de protección— y no se perforan. Sin roles
 * declarados no se sabe cuál es hueso: vale cualquier cosa que no sea piel, músculo o implante.
 */
function mallasDeHuesoVisibles(t: Taller, piezas: PiezaDelCaso[]): THREE.Mesh[] {
  const raiz = t.raiz
  if (!raiz) return []
  const rolDe = new Map(piezas.map((p) => [p.nodo, p.rol]))
  const todas: THREE.Mesh[] = []
  raiz.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh && m.visible) todas.push(m)
  })
  const conRol = todas.filter((m) => {
    const rol = rolDe.get(m.name)
    return rol === 'hueso' || rol === 'fragmento'
  })
  return conRol.length > 0
    ? conRol
    : todas.filter((m) => {
        const rol = rolDe.get(m.name)
        return rol !== 'piel' && rol !== 'fascia' && rol !== 'musculo' && rol !== 'implante' && !esEstructuraNoble(rol)
      })
}

/** Lo que el bisturí profundo se pasa de la cara del hueso: lo pegado al periostio se corta, lo de detrás no. */
const MAS_ALLA_DEL_HUESO_MM = 1

/** Cuántos rayos, como mucho, por trazo: la cara de un hueso cambia de hondura despacio, y cada rayo recorre la malla entera. */
const RAYOS_HASTA_EL_HUESO = 24

/**
 * Hasta dónde baja el corte hondo a lo largo del trazo (P-018 U3, O-098): en cada sitio, hasta el primer hueso o fragmento
 * que haya debajo, por la normal del trazo, y un milímetro más. Donde no hay hueso debajo, el tope de siempre.
 *
 * Solo con piezas que digan su papel. `mallasDeHuesoVisibles`, sin papeles, toma por hueso todo lo que no es blando, y aquí
 * eso podría parar el corte en cualquier cosa: sin papeles, el corte baja como antes. `undefined` si no hay nada que acotar.
 */
function hondurasHastaElHueso(
  t: Taller,
  piezas: PiezaDelCaso[],
  puntos: readonly THREE.Vector3[],
  normales: readonly THREE.Vector3[],
  tope: number,
  unidadesPorMm: number,
): { t: number; profundidad: number }[] | undefined {
  if (!t.raiz || puntos.length < 2 || normales.length !== puntos.length) return undefined
  const rolDe = new Map(piezas.map((p) => [p.nodo, p.rol]))
  const huesos: THREE.Mesh[] = []
  t.raiz.traverse((o) => {
    const m = o as THREE.Mesh
    const rol = rolDe.get(m.name)
    if (m.isMesh && m.visible && (rol === 'hueso' || rol === 'fragmento')) huesos.push(m)
  })
  if (huesos.length === 0) return undefined
  const acumulado = [0]
  for (let i = 1; i < puntos.length; i++) acumulado.push(acumulado[i - 1] + puntos[i].distanceTo(puntos[i - 1]))
  const largo = acumulado[acumulado.length - 1]
  if (!(largo > 0)) return undefined
  const cuantos = Math.min(puntos.length, RAYOS_HASTA_EL_HUESO)
  const rayo = new THREE.Raycaster()
  rayo.far = tope
  const salida: { t: number; profundidad: number }[] = []
  let acotado = false
  for (let k = 0; k < cuantos; k++) {
    const i = Math.round((k * (puntos.length - 1)) / (cuantos - 1))
    rayo.set(puntos[i], normales[i].clone().normalize().negate())
    const golpe = rayo.intersectObjects(huesos, false)[0]
    const hondura = golpe ? Math.min(tope, golpe.distance + MAS_ALLA_DEL_HUESO_MM * unidadesPorMm) : tope
    if (hondura < tope) acotado = true
    salida.push({ t: acumulado[i] / largo, profundidad: hondura })
  }
  return acotado ? salida : undefined
}

/** Las mallas visibles de las piezas con alguno de estos papeles (la piel, el músculo). */
function mallasConRol(t: Taller, piezas: PiezaDelCaso[], roles: readonly string[]): THREE.Mesh[] {
  const raiz = t.raiz
  if (!raiz) return []
  const rolDe = new Map<string, string>(piezas.map((p) => [p.nodo, p.rol]))
  const salida: THREE.Mesh[] = []
  raiz.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || !m.visible || esDeInterfazDelModelo(m)) return
    const rol = rolDe.get(m.name)
    // Pedir el plano muscular es pedir también sus vasos y sus nervios (P-012 E6): el separador se apoya en ellos y la
    // herida del plano los cubre, como antes de que tuvieran papel propio.
    if (rol && (roles.includes(rol) || (esEstructuraNoble(rol) && roles.includes('musculo')))) salida.push(m)
  })
  return salida
}

/** Una pieza de vaso o de nervio, con el papel ya estrechado para quien lo lea. */
type PiezaNoble = PiezaDelCaso & { rol: LesionDeEstructura['rol'] }
const esPiezaNoble = (p: PiezaDelCaso): p is PiezaNoble => esEstructuraNoble(p.rol)

/**
 * Las piezas de vaso o de nervio que atraviesa un tramo recto de un calibre dado (P-012 E6): el que la broca o la aguja
 * recorrieron más allá de la cortical opuesta.
 *
 * Cinco rayos —el eje y cuatro por el borde del calibre— y no uno: una broca de 3,2 mm que roza la arteria con el
 * borde la lesiona igual, y el rayo del eje pasaría de largo. Se miran **encendidas o no**: apagar la capa del músculo
 * no saca al nervio del paciente, y la broca que se pasa lo encuentra igual.
 */
function nobleQueAtraviesa(
  t: Taller,
  piezas: PiezaDelCaso[],
  desde: THREE.Vector3,
  direccion: THREE.Vector3,
  largo: number,
  radio: number,
): PiezaNoble[] {
  const raiz = t.raiz
  if (!raiz || largo <= 0) return []
  const nobles = new Map(piezas.filter(esPiezaNoble).map((p) => [p.nodo, p]))
  if (nobles.size === 0) return []
  const mallas: THREE.Mesh[] = []
  raiz.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh && nobles.has(m.name)) mallas.push(m)
  })
  if (mallas.length === 0) return []
  const eje = direccion.clone().normalize()
  const u = new THREE.Vector3().crossVectors(eje, Math.abs(eje.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize()
  const v = new THREE.Vector3().crossVectors(eje, u).normalize()
  const origenes = [
    desde.clone(),
    desde.clone().addScaledVector(u, radio),
    desde.clone().addScaledVector(u, -radio),
    desde.clone().addScaledVector(v, radio),
    desde.clone().addScaledVector(v, -radio),
  ]
  const tocadas = new Map<string, PiezaNoble>()
  for (const origen of origenes) {
    for (const g of new THREE.Raycaster(origen, eje, 0, largo).intersectObjects(mallas, false)) {
      const pieza = nobles.get(g.object.name)
      if (pieza) tocadas.set(pieza.nodo, pieza)
    }
  }
  return [...tocadas.values()]
}

const separadorActivo = (t: Taller): SeparadorEnEscena | undefined =>
  (t.separadores ?? []).find((s) => s.datos.id === t.separadorActivo) ?? (t.separadores ?? [])[(t.separadores ?? []).length - 1]

const pellizcoActivo = (t: Taller): PellizcoEnEscena | undefined =>
  (t.pellizcos ?? []).find((p) => p.datos.id === t.pellizcoActivo) ?? (t.pellizcos ?? [])[(t.pellizcos ?? []).length - 1]

function estadoDeLosSeparadores(t: Taller): EstadoDeLosSeparadores {
  const activo = separadorActivo(t)
  return { lista: (t.separadores ?? []).map((s) => ({ ...s.datos })), activo: activo?.datos.id ?? null }
}

function estadoDeLosPellizcos(t: Taller): EstadoDeLosPellizcos {
  const lista = (t.pellizcos ?? []).map((p) => ({ ...p.datos }))
  return { lista, activo: pellizcoActivo(t)?.datos.id ?? null, tension: tensionDeLaPiel(lista) }
}

function avisarPellizcos(t: Taller, u: LoUltimo) {
  t.pedirDibujo?.()
  u.alPellizcar?.(estadoDeLosPellizcos(t))
}

/**
 * Vuelve a abrir las heridas como mandan los separadores que hay, y a posar cada uno donde le toca. Se llama
 * al colocar, al abrir, al quitar: la herida es una función de los separadores, no una cuenta que se lleve aparte.
 */
function reaplicarSeparadores(t: Taller, u: LoUltimo) {
  const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
  if (moverLoQueApartan(t, unidadesPorMm)) u.alRetraer?.(estadoDeLasRetracciones(t))
  const pinzas = (t.pellizcos ?? []).map((p) => p.datos)
  const roma = separadorDeLaDiseccion(t.diseccion)
  // Un separador de la fascia o del músculo abre también la piel de encima, en el sitio que tiene sobre ella: se
  // mide desde donde se apoyó, contra el trazo de la herida de encima (`posicionBajoLaHerida`).
  const porId = new Map((t.separadores ?? []).map((s) => [s.datos.id, s]))
  aplicarSeparadoresALasHeridas(
    t.heridas ?? new Map(),
    [...(t.separadores ?? []).map((s) => s.datos), ...(roma ? [roma] : [])],
    pinzas,
    unidadesPorMm,
    (s, h) => {
      const enLaEscena = porId.get(s.id)
      if (!enLaEscena) return null
      const posicion = posicionBajoLaHerida(h, enLaEscena.punto, unidadesPorMm)
      if (posicion === null || s.lado === 0) return posicion
      // El labio de esta herida que va del mismo lado al que tira la hoja (D-431): cada incisión cuenta su «+» desde quien la
      // trazó, y el lado del separador es el de la suya, no el de esta.
      const mas = sitioEnLaHerida(h, posicion, 1)?.direccion
      return mas ? { posicion, lado: enLaEscena.direccion.dot(mas) >= 0 ? 1 : -1 } : posicion
    },
  )
  for (const s of t.separadores ?? []) posarSeparador(s, unidadesPorMm, t.heridas)
  // Las pinzas se mueven con lo que tiran: al separarse arrastran su trozo de piel, y con las mandíbulas
  // abiertas sueltan el pliegue.
  for (const p of t.pellizcos ?? []) posarPliegue(p, unidadesPorMm)
  // Si hay puntadas, la herida se vuelve a cerrar sobre la apertura nueva: se olvida la base de antes.
  if (t.sutura && t.sutura.puntos.length > 0) {
    t.aperturaAntesDeCoser = undefined
    refrescarSutura(t, u.milimetrosPorUnidad, u.alCoser, null, u.alHerir)
  }
  u.alHerir?.(estadoDeLasHeridas(t, u.milimetrosPorUnidad))
  u.alSeparar?.(estadoDeLosSeparadores(t))
  t.pedirDibujo?.()
}

function cambiarApertura(t: Taller, s: SeparadorEnEscena, mm: number, u: LoUltimo) {
  s.datos.aperturaMm = limitarApertura(mm, s.datos.maximoMm)
  t.separadorActivo = s.datos.id
  reaplicarSeparadores(t, u)
  t.decir?.(`${s.datos.nombre}: abierto ${s.datos.aperturaMm} mm${s.datos.aperturaMm >= s.datos.maximoMm ? ' · tope del separador' : ''}`)
}

/** Quita un separador, o todos. La herida se cierra en lo que ese separador abría. */
function quitarSeparadores(t: Taller, u: LoUltimo, id?: number) {
  const todos = t.separadores ?? []
  const quedan: SeparadorEnEscena[] = []
  const apartaban: number[] = []
  for (const s of todos) {
    if (id === undefined || s.datos.id === id) {
      soltarSeparador(s)
      if (s.datos.aparta) apartaban.push(s.datos.aparta.retraccion)
    } else quedan.push(s)
  }
  t.separadores = quedan
  if (t.separadorEnLaMano && !quedan.includes(t.separadorEnLaMano.objeto)) t.separadorEnLaMano = undefined
  if (!quedan.some((s) => s.datos.id === t.separadorActivo)) t.separadorActivo = quedan[quedan.length - 1]?.datos.id ?? null
  // Lo que una hoja quitada apartaba entero (D-466) vuelve a su sitio con ella: ya nada lo sostiene.
  for (const r of apartaban) soltarUnaRetraccion(t, u, r)
  reaplicarSeparadores(t, u)
}

function soltarPellizcos(t: Taller, u: LoUltimo, id?: number) {
  const quedan: PellizcoEnEscena[] = []
  for (const p of t.pellizcos ?? []) {
    if (id === undefined || p.datos.id === id) soltarPellizco(p)
    else quedan.push(p)
  }
  t.pellizcos = quedan
  if (t.pinzaEnLaMano && !quedan.includes(t.pinzaEnLaMano.objeto)) t.pinzaEnLaMano = undefined
  if (!quedan.some((p) => p.datos.id === t.pellizcoActivo)) t.pellizcoActivo = quedan[quedan.length - 1]?.datos.id ?? null
  // Sin la pinza, la piel ya no está tensa: la herida deja de abrirse con lo que ella tiraba.
  reaplicarSeparadores(t, u)
  avisarPellizcos(t, u)
}

/** Separa (o junta) las dos pinzas de la pareja: tiran de los bordes de la piel hacia fuera. */
function separarLasPinzas(t: Taller, u: LoUltimo, deltaMm: number) {
  const lista = t.pellizcos ?? []
  if (lista.length === 0) return
  const actual = Math.max(...lista.map((p) => p.datos.separacionMm))
  const nueva = limitarSeparacionDePinzas(actual + deltaMm)
  for (const p of lista) p.datos.separacionMm = nueva
  reaplicarSeparadores(t, u)
  t.decir?.(`Pinzas separadas ${nueva.toFixed(0)} mm cada una${nueva >= SEPARACION_MAXIMA_DE_PINZAS_MM ? ' · tope' : ''}`)
  avisarPellizcos(t, u)
}

/** Abre (`sentido` +1) o cierra (−1) las mandíbulas de las pinzas, una muesca: abiertas sueltan la piel. */
function abrirLasMandibulas(t: Taller, u: LoUltimo, sentido: number) {
  const lista = t.pellizcos ?? []
  if (lista.length === 0) return
  const nuevo = limitarAgarre(Math.min(...lista.map((p) => p.datos.agarre)) - sentido * PASO_DE_AGARRE)
  for (const p of lista) p.datos.agarre = nuevo
  reaplicarSeparadores(t, u)
  t.decir?.(
    nuevo < AGARRE_MINIMO_PARA_SOSTENER
      ? 'Mandíbulas abiertas: las pinzas sueltan la piel.'
      : `Mandíbulas cerradas al ${Math.round(nuevo * 100)} %`,
  )
  avisarPellizcos(t, u)
}

/**
 * La separación que hace la tijera en disección roma, como si fuera un separador: abre el plano que se disecó,
 * en el punto donde está apoyada la punta, mientras las ramas están abiertas, y nada más.
 */
function separadorDeLaDiseccion(d: DiseccionActiva | undefined): SeparadorColocado | null {
  if (!d?.apoyada?.separo || d.fraccion <= 0) return null
  return {
    id: -1,
    instrumentoId: '',
    nombre: 'Disección roma',
    tipo: 'roma',
    plano: d.capa,
    lado: 0,
    posicion: d.posicion,
    maximoMm: d.maximoMm,
    aperturaMm: aperturaPorLabioEnMm(d.fraccion, d.maximoMm),
    incision: d.incision,
  }
}

/** En qué lugar de la herida de la disección cae la punta apoyada: el del nodo más cercano. */
function posicionDelApoyo(d: DiseccionActiva): number {
  if (!d.apoyada || d.nodos.length === 0 || d.posiciones.length === 0) return 0.5
  let mejor = 0
  let cerca = Infinity
  d.nodos.forEach((n, i) => {
    const distancia = d.apoyada!.punto.distanceTo(new THREE.Vector3(...n.punto))
    if (distancia < cerca) {
      cerca = distancia
      mejor = i
    }
  })
  return d.posiciones[mejor] ?? 0.5
}

/**
 * Abre las ramas de la tijera en disección roma, de 0 a 1.
 *
 * La primera vez que se pasan de un umbral con la punta apoyada, ese punto entra en la herida del plano (la herida
 * es la línea que pasa por todos los puntos donde se separó) y el plano se abre ahí por tensión, sin cortar.
 * Con las ramas cerradas la herida sigue, pero con los labios juntos: lo disecado queda disecado.
 */
function abrirLaDiseccion(t: Taller, u: LoUltimo, fraccion: number) {
  const d = t.diseccion
  const f = Math.min(1, Math.max(0, fraccion))
  if (!d?.apoyada) {
    if (f > 0.05) t.decir?.('Primero apoye la punta en el tejido con un clic; después se abren las ramas.')
    return
  }
  d.fraccion = f
  const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
  if (separaElPlano(f) && !d.apoyada.separo && d.apoyada.sobreHerida) {
    // Sobre una herida que ya estaba: se abre por donde está la punta, y si la punta está lejos de ella no hay nada
    // que abrir. No se rehace la herida.
    let mejor: NonNullable<ReturnType<typeof ladoDeLaHerida>> | null = null
    let incisionCercana: number | undefined
    for (const h of t.heridas?.get(d.capa) ?? []) {
      const info = ladoDeLaHerida(h, d.apoyada.punto)
      if (info && (!mejor || info.cerca < mejor.cerca)) {
        mejor = info
        incisionCercana = h.incision
      }
    }
    if (!mejor || mejor.cerca > 30 * unidadesPorMm) {
      t.decir?.('La punta está lejos de la herida de este plano: apóyela dentro de la herida para abrirla por tensión.')
      return
    }
    d.apoyada.separo = true
    d.aperturas++
    d.posicion = mejor.t
    d.incision = incisionCercana
    u.alGesto?.(textoDeLaDiseccion(d.capa, d.aperturas), 'bien')
    u.alDisecar?.({ capa: d.capa, aperturas: d.aperturas, apoyada: true, evento: 'separo' })
  } else if (separaElPlano(f) && !d.apoyada.separo) {
    d.apoyada.separo = true
    const ultimo = d.nodos[d.nodos.length - 1]
    const nuevo: NodoDeDiseccion = {
      punto: [d.apoyada.punto.x, d.apoyada.punto.y, d.apoyada.punto.z],
      normal: [d.apoyada.normal.x, d.apoyada.normal.y, d.apoyada.normal.z],
    }
    // Abrir otra vez sin avanzar es abrir en el mismo sitio: no añade un punto a la línea.
    if (avanzo(ultimo?.punto, nuevo.punto, unidadesPorMm)) d.nodos.push(nuevo)
    d.aperturas++
    reconstruirLaDiseccion(t, u, d)
    u.alGesto?.(textoDeLaDiseccion(d.capa, d.aperturas), 'bien')
    u.alDisecar?.({ capa: d.capa, aperturas: d.aperturas, apoyada: true, evento: 'separo' })
  }
  if (!d.apoyada.sobreHerida) d.posicion = posicionDelApoyo(d)
  reaplicarSeparadores(t, u)
  if (d.apoyada.separo) t.decir?.(`Disección roma: ramas abiertas ${Math.round(f * d.maximoMm)} mm`)
}

/**
 * Rehace la herida del plano con la línea que pasa por los puntos donde se separó. Cada punto de la línea se
 * lleva a la superficie del plano (la piel o el músculo) bajando por la normal, para que la herida siga la
 * curva del miembro y no la cuerda entre dos apoyos. La herida se hace con el mismo corte que la incisión: sin
 * sangre ni puntuación, la diferencia es lo que se le dice a quien la hizo.
 */
function reconstruirLaDiseccion(t: Taller, u: LoUltimo, d: DiseccionActiva) {
  const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
  const eje = VECTOR_DEL_EJE[u.ejeLargo]
  const trazo = trazoDeLaDiseccion(d.nodos, [eje.x, eje.y, eje.z], unidadesPorMm)
  const mallas = mallasConRol(t, u.piezas, [d.capa])
  const lanzador = new THREE.Raycaster()
  const puntos: Punto3[] = []
  const normales: Punto3[] = []
  trazo.puntos.forEach((p, i) => {
    const n = new THREE.Vector3(...trazo.normales[i])
    lanzador.set(new THREE.Vector3(...p).addScaledVector(n, 8 * unidadesPorMm), n.clone().negate())
    lanzador.far = 20 * unidadesPorMm
    const g = lanzador.intersectObjects(mallas, false)[0]
    if (g) {
      const normal = g.face ? g.face.normal.clone().transformDirection(g.object.matrixWorld) : n.clone()
      if (normal.dot(n) < 0) normal.negate()
      puntos.push({ x: g.point.x, y: g.point.y, z: g.point.z })
      normales.push({ x: normal.x, y: normal.y, z: normal.z })
    } else {
      puntos.push({ x: p[0], y: p[1], z: p[2] })
      normales.push({ x: n.x, y: n.y, z: n.z })
    }
  })
  t.puntosDelTrazo = puntos
  t.normalesDelTrazo = normales
  d.posiciones = trazo.posiciones
  // La herida de la disección es una incisión propia que se rehace con cada punto nuevo: reemplaza a la suya, no se
  // suma a las demás (P-003 E4).
  d.incision = t.aplicarElCorte?.(d.capa, { deDiseccion: true, reemplaza: d.incision })
  // La disección no deja trazo de guía: la herida es lo que se ve. Y dice su plano: disecar el músculo en el paso de la
  // incisión no le quita al paso la medida de la piel (D-414).
  t.puntosDelTrazo = []
  t.normalesDelTrazo = []
  dibujarTrazo(t)
  u.alTrazar?.([], d.capa)
}

/**
 * Baja un separador ya puesto a otro plano, o lo sube (petición de Cristóbal): para separar el músculo se toma
 * uno que esté puesto en la piel y se apoya más profundo. La hoja se baja por la normal hasta la superficie del
 * músculo y queda en el lado de la herida que ya sostenía; el sitio de cada plano se recuerda.
 */
function cambiarElPlanoDelSeparador(t: Taller, u: LoUltimo, id: number, plano: CapaDeLaHerida) {
  const s = (t.separadores ?? []).find((q) => q.datos.id === id)
  if (!s) return
  if (s.datos.tipo === 'palanca') {
    t.decir?.('El Hohmann se apoya en el hueso: no cambia de plano.')
    return
  }
  if (s.datos.plano === plano) return
  const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
  // La hoja que aparta un tendón entero (D-466) lo suelta al subir —deja de estar debajo de él— y sube desde la ventana por
  // la que había bajado, que es donde quedó apoyada.
  if (s.datos.aparta) {
    const { retraccion, desde } = s.datos.aparta
    soltarUnaRetraccion(t, u, retraccion)
    if (s.datos.aparta) devolverAlPlanoDeAntes(t, [retraccion])
    if (desde === plano) {
      reaplicarSeparadores(t, u)
      t.decir?.(`${s.datos.nombre}: suelta lo que apartaba y vuelve a sostener la ${ETIQUETA_DEL_PLANO[desde]}.`)
      return
    }
  }
  const heridas = t.heridas?.get(plano) ?? []
  if (heridas.length === 0) {
    // Sin herida en el músculo, la hoja de mano aparta entero lo que tiene debajo (D-466); `bajarAlMusculo` dice lo de
    // siempre cuando no puede.
    if (plano === 'musculo') {
      apartarLoDeDebajo(t, u, s, false)
      return
    }
    t.decir?.(plano === 'fascia' ? 'Todavía no hay herida en la fascia: ábrala con el bisturí profundo.' : 'No hay herida en la piel.')
    return
  }
  let sitio: SitioDeSeparador | undefined = s.sitios[plano]
  if (!sitio) {
    // Hacia dentro si el plano nuevo es más profundo que el de ahora, o hacia fuera si es más superficial, por la
    // normal de donde está apoyado ahora (los planos van piel → fascia → músculo).
    const haciaDentro = PROFUNDIDAD_DEL_PLANO[plano] > PROFUNDIDAD_DEL_PLANO[s.datos.plano === 'hueso' ? 'musculo' : s.datos.plano]
    const hacia = s.normal.clone().multiplyScalar(haciaDentro ? -1 : 1)
    const origen = s.punto.clone().addScaledVector(s.normal, (haciaDentro ? 1 : -1) * unidadesPorMm)
    const g = new THREE.Raycaster(origen, hacia, 0, HONDURA_PARA_CAMBIAR_DE_PLANO_MM * unidadesPorMm).intersectObjects(mallasConRol(t, u.piezas, [plano]), false)[0]
    const punto = g ? g.point.clone() : s.punto.clone()
    let mejor: NonNullable<ReturnType<typeof ladoDeLaHerida>> | null = null
    let heridaMejor: HeridaEnCapa | null = null
    for (const h of heridas) {
      const info = ladoDeLaHerida(h, punto)
      if (info && (!mejor || info.cerca < mejor.cerca)) {
        mejor = info
        heridaMejor = h
      }
    }
    // La hoja se apoya en el **trazo** de la herida de ese plano, a la altura del que tenía, y no donde dio el rayo. El rayo
    // baja por la normal de la piel y, con el músculo ya abierto, da casi siempre en la pared de la herida: la hoja quedaba
    // metida en la pared, con la normal de la pared —de lado— y el mango tumbado. Es el «se va a la mierda y no se queda en
    // el mismo lugar solo que más profundo» del traumatólogo que lo probó (D-431). El trazo está en la superficie del
    // músculo, justo debajo de donde estaba la hoja en la piel, que es lo que pidió.
    const enElTrazo = heridaMejor && mejor && mejor.cerca <= 40 * unidadesPorMm ? sitioEnLaHerida(heridaMejor, mejor.t, 1) : null
    if (!enElTrazo) {
      if (plano === 'musculo') {
        apartarLoDeDebajo(t, u, s, true)
        return
      }
      t.decir?.(`Ahí no hay herida ${enElPlano(plano)}: el separador se queda donde está.`)
      return
    }
    const normal = enElTrazo.normal.clone()
    if (normal.dot(s.normal) < 0) normal.negate()
    sitio = { punto: enElTrazo.punto, normal, direccion: enElTrazo.direccion, posicion: enElTrazo.t }
    s.sitios[plano] = sitio
  }
  // El labio que sostiene es el mismo labio de verdad —el de la izquierda del paciente sigue siendo el de la izquierda—,
  // aunque cambie de incisión. El lado (±1) se cuenta contra la dirección «+» de cada incisión, que es la izquierda de
  // quien la trazó: la piel trazada de arriba abajo y el músculo de abajo arriba tienen el «+» al revés, y con el mismo
  // número la hoja saltaba al labio de enfrente (D-431). Se traduce por el sentido en que tira ahora.
  if (s.datos.lado !== 0) s.datos.lado = s.direccion.dot(sitio.direccion) >= 0 ? 1 : -1
  // El separador pasa a ser de la incisión del plano nuevo, la de la herida que tiene debajo. Se quedaba con la del
  // plano de donde venía: en el músculo, `labioDelSeparador` y `aplicarSeparadoresALasHeridas` buscan las heridas de
  // su incisión, la de la piel no tiene ninguna allí, y el Farabeuf bajado al músculo no sostenía músculo alguno
  // (P-015; viene de cuando P-003 E4 dio una incisión a cada capa). La piel de encima la abre ahora como prestado.
  // Se busca cada vez, también con el sitio guardado: la incisión de ese plano pudo rehacerse desde entonces.
  let incision: number | undefined
  let masCerca = Infinity
  for (const h of heridas) {
    const info = ladoDeLaHerida(h, sitio.punto)
    if (info && info.cerca < masCerca) {
      masCerca = info.cerca
      incision = h.incision
    }
  }
  if (incision !== undefined) s.datos.incision = incision
  s.datos.plano = plano
  apoyarSeparadorEn(s, sitio, s.datos.lado)
  const m = direccionDelMango([sitio.normal.x, sitio.normal.y, sitio.normal.z], [sitio.direccion.x, sitio.direccion.y, sitio.direccion.z], s.datos.lado)
  s.mango = new THREE.Vector3(m[0], m[1], m[2])
  reaplicarSeparadores(t, u)
  t.decir?.(`${s.datos.nombre}: apoyado ${enElPlano(plano)}.`)
}

/**
 * Lo primero que hay bajo la ventana que sostiene una hoja, mirando hacia dentro desde la línea de su herida a la altura de
 * la hoja (D-466). Desde la línea y no desde la hoja: la hoja está en el labio, ya apartado, y su rayo daría en la pared de
 * la herida o en el tejido sano del lado, no en lo que la herida deja a la vista.
 *
 * Los vasos y los nervios no cuentan: un Farabeuf no engancha un nervio para correr un tendón, y la broca que los toca tiene
 * su propia lesión (P-012 E6). La fascia solo cuenta mirando desde la piel, en un caso cuyo ciclo de planos la salta: desde
 * la fascia, la que se ve es la propia, ya abierta.
 */
function loQueHayBajoLaHoja(
  t: Taller,
  u: LoUltimo,
  s: SeparadorEnEscena,
  desde: 'piel' | 'fascia',
): { debajo: LoQueHayBajoLaHoja; malla?: THREE.Mesh; punto: THREE.Vector3; normal: THREE.Vector3 } | null {
  const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
  const labio = labioDelSeparador(s, t.heridas)
  const linea = labio ? sitioEnLaHerida(labio.herida, s.datos.posicion, 1) : null
  if (!linea) return null
  const n = linea.normal.clone().normalize()
  if (n.dot(s.normal) < 0) n.negate()
  const rolDe = new Map<string, string>(u.piezas.map((p) => [p.nodo, p.rol]))
  const roles = desde === 'piel' ? ['musculo', 'hueso', 'fragmento', 'fascia'] : ['musculo', 'hueso', 'fragmento']
  const mallas = mallasConRol(t, u.piezas, roles).filter((m) => !esEstructuraNoble(rolDe.get(m.name)))
  const origen = linea.punto.clone().addScaledVector(n, unidadesPorMm)
  const golpe = new THREE.Raycaster(origen, n.clone().negate(), 0, HONDURA_PARA_CAMBIAR_DE_PLANO_MM * unidadesPorMm).intersectObjects(mallas, false)[0]
  if (!golpe) return { debajo: 'nada', punto: linea.punto, normal: n }
  const rol = rolDe.get(golpe.object.name)
  const debajo: LoQueHayBajoLaHoja = rol === 'musculo' ? 'musculo' : rol === 'fascia' ? 'fascia-cerrada' : 'hueso'
  return { debajo, malla: golpe.object as THREE.Mesh, punto: golpe.point.clone(), normal: n }
}

/**
 * Hasta dónde acompaña el tendón a la hoja que lo aparta entero (D-466), el sigma de la campana en milímetros. Lo bastante
 * para que el ancho del tendón rotuliano —unos 30 mm, con el gancho en el medio— se corra casi entero, y no tanto como
 * para arrastrar lo que hay a cinco centímetros: con los 40 mm de un vientre (`RADIO_DE_RETRACCION_MM`), el recto femoral
 * asomaba por fuera de la piel del costado de la rodilla.
 */
const RADIO_DEL_TENDON_APARTADO_MM = 20

/**
 * Baja al músculo una hoja de mano que sostiene la piel o la fascia y no tiene herida del músculo debajo, y aparta entero lo
 * que encuentra (D-466): el tendón rotuliano tras abrir el peritenon, que no se divide sino que se corre hacia un lado. Lo
 * engancha donde lo deja ver la herida y tira hacia el labio que sostenía, con la apertura que ya tenía: es una retracción
 * (P-003 E10) enlazada a la hoja, que la abre y la cierra con ella (`moverLoQueApartan`).
 *
 * La hoja sigue siendo de la incisión de su ventana: su sitio, su posición y su número no cambian, y así sigue abriendo la
 * fascia y la piel como antes (`CAPAS_QUE_ABRE`). Lo único que cambia es el plano, y que cuelga hasta el borde del tendón y
 * no hasta el de la fascia (`colgarDeLaPiel`).
 */
function apartarLoDeDebajo(t: Taller, u: LoUltimo, s: SeparadorEnEscena, hayHeridasEnElMusculo: boolean) {
  const desde = s.datos.plano
  const ventana = desde === 'piel' || desde === 'fascia' ? desde : null
  const lo = ventana ? loQueHayBajoLaHoja(t, u, s, ventana) : null
  const malla = lo?.malla
  // Sin el número que el atlas pone a las piezas repetidas: en la cadera el nodo es «Cintilla_iliotibial_derecha_1».
  const nombre = malla
    ? (u.piezas.find((p) => p.nodo === malla.name)?.etiqueta || malla.name).replace(/_/g, ' ').replace(/\s+\d+$/, '')
    : undefined
  const entrada = {
    heridaBajoLaHoja: false,
    hayHeridasEnElMusculo,
    deMano: s.datos.tipo === 'mano',
    debajo: lo?.debajo ?? 'nada',
    loApartaOtro: !!malla && (t.separadores ?? []).some((q) => q !== s && q.apartado?.malla === malla),
    nombre,
  }
  const decision = bajarAlMusculo(entrada)
  if (decision.accion === 'quedarse') {
    t.decir?.(decision.aviso)
    return
  }
  if (!ventana || !lo || !malla) return
  // Se aparta de prueba con la hoja abierta del todo y se mira otra vez bajo la línea de la herida: si sigue la misma malla, es
  // más ancha de lo que la hoja corre (la cintilla iliotibial en la cadera) y apartarla no enseñaría nada. Con la retracción
  // de verdad y no con una cuenta aparte, para no repetir aquí la campana de `retraerVertices` con sus unidades locales.
  const antes = { retracciones: t.retracciones, activa: t.retraccionActiva, siguiente: t.siguienteRetraccion }
  const previa = (t.retracciones ?? []).find((q) => q.malla === malla)
  const r = retraerElMusculo(
    t,
    u,
    { malla, punto: lo.punto, normal: lo.normal },
    { nombre: s.datos.nombre, maximoMm: s.datos.maximoMm, aperturaMm: s.datos.maximoMm, radioMm: RADIO_DEL_TENDON_APARTADO_MM, callado: true },
    s.direccion,
  )
  if (loQueHayBajoLaHoja(t, u, s, ventana)?.malla === malla) {
    // Deshacerlo entero: la malla a como estaba (con la retracción que tuviera antes, si la tenía) y la lista sin la de prueba.
    const atributo = malla.geometry.getAttribute('position') as THREE.BufferAttribute
    ;(atributo.array as Float32Array).set(r.original)
    t.retracciones = antes.retracciones
    t.retraccionActiva = antes.activa
    t.siguienteRetraccion = antes.siguiente
    if (!previa || !aplicarUnaRetraccion(previa, 1 / (u.milimetrosPorUnidad || 1000))) {
      atributo.needsUpdate = true
      rehacerLasMedidas(malla.geometry)
    }
    u.alRetraer?.(estadoDeLasRetracciones(t))
    t.pedirDibujo?.()
    const ancho = bajarAlMusculo({ ...entrada, demasiadoAncho: true })
    if (ancho.accion === 'quedarse') t.decir?.(ancho.aviso)
    return
  }
  // Despeja: se deja en la apertura que la hoja ya tenía.
  r.aperturaMm = Math.min(r.maximoMm, Math.max(0, s.datos.aperturaMm))
  aplicarUnaRetraccion(r, 1 / (u.milimetrosPorUnidad || 1000))
  u.alRetraer?.(estadoDeLasRetracciones(t))
  s.datos.aparta = { retraccion: r.id, desde: ventana }
  s.datos.plano = 'musculo'
  s.apartado = r
  // Queda elegido: el aviso dice que arrastrando la hoja se abre más, y la rueda abre el elegido. Sin esto abría el último puesto,
  // que suele ser la hoja de enfrente, todavía en la fascia.
  t.separadorActivo = s.datos.id
  reaplicarSeparadores(t, u)
  t.decir?.(
    `${s.datos.nombre} bajado por la herida de la ${ETIQUETA_DEL_PLANO[ventana]}: aparta «${nombre}» de una pieza hacia su lado, sin cortar (${r.aperturaMm} mm). Arrastrando con el botón derecho hacia arriba la hoja se abre más; «A la piel» suelta lo apartado.`,
  )
}

/**
 * Lleva lo que apartan entero las hojas bajadas al músculo (D-466) a la apertura de cada una, y le da a cada hoja la
 * retracción que la suya enlaza, que es la que dice dónde queda el borde que sostiene. Se busca por su número cada vez: al
 * restaurar la sesión la retracción vuelve después que la hoja. Devuelve si algo se movió.
 */
function moverLoQueApartan(t: Taller, unidadesPorMm: number): boolean {
  let cambio = false
  for (const s of t.separadores ?? []) {
    const a = s.datos.aparta
    const r = a ? (t.retracciones ?? []).find((q) => q.id === a.retraccion) : undefined
    s.apartado = r
    if (!r) continue
    const apertura = Math.min(r.maximoMm, Math.max(0, s.datos.aperturaMm))
    if (apertura === r.aperturaMm) continue
    r.aperturaMm = apertura
    // Una malla que un corte rehízo ya no se deja retraer: de eso se ocupa el corte, que suelta la retracción y devuelve la
    // hoja a su ventana (`devolverAlPlanoDeAntes`).
    aplicarUnaRetraccion(r, unidadesPorMm)
    cambio = true
  }
  return cambio
}

/**
 * Devuelve al plano del que bajó cada hoja que apartaba alguna de estas retracciones, que ya no están (D-466): se soltó, se
 * cortó lo que apartaba o se cerró todo. La hoja nunca dejó la ventana por la que entraba —su sitio y su incisión son los de
 * ese plano—, así que basta con decirle que vuelve a él. Sin esto se quedaría «en el músculo» sin nada que sostener, posada
 * en el aire. Solo cambia los datos: quien llama vuelve a posarlas. Devuelve si devolvió alguna.
 */
function devolverAlPlanoDeAntes(t: Taller, retracciones: readonly number[]): boolean {
  let alguna = false
  for (const s of t.separadores ?? []) {
    const a = s.datos.aparta
    if (!a || !retracciones.includes(a.retraccion)) continue
    s.datos.plano = a.desde
    delete s.datos.aparta
    s.apartado = undefined
    alguna = true
  }
  return alguna
}

// ------------------------------------------------ levantar y dejar, y acompañar al bisturí (P-003 E3)

/**
 * Pone un instrumento translúcido (o lo devuelve a como estaba): la vista previa de lo que se lleva en la mano. Se
 * guarda lo anterior en el `userData` de cada material para devolverlo exacto, también si ya era transparente.
 */
function atenuarInstrumento(grupo: THREE.Object3D, atenuar: boolean) {
  grupo.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    for (const material of Array.isArray(m.material) ? m.material : [m.material]) {
      if (atenuar) {
        if (material.userData.antesDeAtenuar) continue
        material.userData.antesDeAtenuar = { transparent: material.transparent, opacity: material.opacity }
        material.transparent = true
        material.opacity = 0.5
      } else if (material.userData.antesDeAtenuar) {
        const antes = material.userData.antesDeAtenuar as { transparent: boolean; opacity: number }
        material.transparent = antes.transparent
        material.opacity = antes.opacity
        delete material.userData.antesDeAtenuar
      }
      material.needsUpdate = true
    }
  })
}

/**
 * Levanta un separador puesto: queda en la mano, atenuado, y la herida se cierra en lo que él abría (su apertura
 * se le devuelve al dejarlo). Con otra cosa ya en la mano no se levanta nada: de a una.
 */
function levantarSeparador(t: Taller, u: LoUltimo, s: SeparadorEnEscena) {
  if (t.separadorEnLaMano || t.pinzaEnLaMano) return
  // La hoja que aparta un tendón entero (D-466) lo suelta al levantarla y vuelve al plano del que bajó: en la mano se lleva
  // por los bordes de las heridas de su plano, y en el músculo no hay herida en la que dejarla.
  if (s.datos.aparta) soltarUnaRetraccion(t, u, s.datos.aparta.retraccion)
  t.separadorEnLaMano = {
    objeto: s,
    previo: { punto: s.punto.clone(), normal: s.normal.clone(), direccion: s.direccion.clone(), mango: s.mango.clone(), datos: { ...s.datos } },
  }
  t.separadorActivo = s.datos.id
  s.datos.aperturaMm = 0
  atenuarInstrumento(s.instrumento.grupo, true)
  reaplicarSeparadores(t, u)
  t.decir?.(`${s.datos.nombre} en la mano: haga clic junto al borde donde lo quiere dejar (Esc lo devuelve).`)
}

/** Levanta una pinza: suelta el pliegue (mandíbulas abiertas) y queda en la mano hasta que un clic la deja. */
function levantarPinza(t: Taller, u: LoUltimo, p: PellizcoEnEscena) {
  if (t.separadorEnLaMano || t.pinzaEnLaMano) return
  t.pinzaEnLaMano = {
    objeto: p,
    previo: { punto: p.punto.clone(), normal: p.normal.clone(), direccion: p.direccion.clone(), mango: p.mango.clone(), datos: { ...p.datos } },
  }
  t.pellizcoActivo = p.datos.id
  p.datos.agarre = 0
  atenuarInstrumento(p.instrumento.grupo, true)
  reaplicarSeparadores(t, u)
  avisarPellizcos(t, u)
  t.decir?.('Pinza en la mano: haga clic junto al borde donde la quiere dejar (Esc la devuelve).')
}

/** Escape (o salir del modo): lo que se levantó vuelve exactamente a donde estaba, con lo que tenía. */
function devolverLoQueSeLevanto(t: Taller, u: LoUltimo) {
  const sep = t.separadorEnLaMano
  if (sep) {
    const s = sep.objeto
    s.punto = sep.previo.punto
    s.normal = sep.previo.normal
    s.direccion = sep.previo.direccion
    s.mango = sep.previo.mango
    Object.assign(s.datos, sep.previo.datos)
    t.separadorEnLaMano = undefined
    atenuarInstrumento(s.instrumento.grupo, false)
    reaplicarSeparadores(t, u)
    t.decir?.(`${s.datos.nombre} devuelto a su sitio.`)
  }
  const pin = t.pinzaEnLaMano
  if (pin) {
    const p = pin.objeto
    p.punto = pin.previo.punto
    p.normal = pin.previo.normal
    p.direccion = pin.previo.direccion
    p.mango = pin.previo.mango
    Object.assign(p.datos, pin.previo.datos)
    t.pinzaEnLaMano = undefined
    atenuarInstrumento(p.instrumento.grupo, false)
    reaplicarSeparadores(t, u)
    avisarPellizcos(t, u)
    t.decir?.('Pinza devuelta a su sitio.')
  }
}

/**
 * «Acompañar el bisturí» (P-003 E3, respuesta 4 del dueño: pinzas **y** separadores). Al terminar un corte, la
 * pareja de separadores y la pareja de pinzas más cercanas a la punta se corren a lo largo de la herida nueva,
 * unos 15 mm por detrás de la punta, **sin cambiar de borde ni de apertura**.
 *
 * Se hace al terminar el corte y no mientras se traza porque la herida solo existe cuando el trazo se cierra: a
 * mano alzada o en recta, lo que hay durante el arrastre es la línea de guía. Con la incisión por tramos (E4), cada
 * tramo hace que la pareja avance tras él.
 */
function acompanarAlCorte(t: Taller, u: LoUltimo, capa: PlanoDeCorte, incision: number) {
  const herida = (t.heridas?.get(capa) ?? []).find((h) => h.incision === incision)
  if (!herida) return
  const unidadesPorMm = 1 / (u.milimetrosPorUnidad || 1000)
  const largoMm = herida.largo / unidadesPorMm
  const tObjetivo = posicionQueAcompana(1, largoMm, RETRASO_AL_ACOMPANAR_MM)
  const sitio = sitioEnLaHerida(herida, tObjetivo, 1)
  if (!sitio) return
  // Los de mano de esa capa que están más cerca de la punta, que se mueven juntos (una pareja comparte posición).
  const propios = (t.separadores ?? []).filter(
    (s) => s.datos.tipo !== 'roma' && s.datos.plano === capa && (s.datos.incision === undefined || s.datos.incision === incision),
  )
  const masAdelantado = propios.reduce((m, s) => Math.max(m, s.datos.posicion), -1)
  const grupo = propios.filter((s) => masAdelantado - s.datos.posicion < 0.08)
  for (const s of grupo) {
    const lado = s.datos.lado
    s.punto = sitio.punto.clone()
    s.normal = sitio.normal.clone()
    s.direccion = sitio.direccion.clone().multiplyScalar(lado === 0 ? 1 : lado)
    const m = direccionDelMango([sitio.normal.x, sitio.normal.y, sitio.normal.z], [sitio.direccion.x, sitio.direccion.y, sitio.direccion.z], lado)
    s.mango = new THREE.Vector3(m[0], m[1], m[2])
    s.datos.posicion = sitio.t
    s.sitios[capa] = { punto: sitio.punto.clone(), normal: sitio.normal.clone(), direccion: sitio.direccion.clone(), posicion: sitio.t }
  }
  // Las pinzas toman la piel: solo siguen a un corte de la piel.
  let pinzasMovidas = 0
  if (capa === 'piel') {
    for (const p of t.pellizcos ?? []) {
      if (p.datos.lado === 0 || (p.datos.incision !== undefined && p.datos.incision !== incision)) continue
      const mm = sitioEnLaHerida(herida, tObjetivo, p.datos.lado)
      if (!mm) continue
      // A los 4 mm del borde, como cuando se ponen sobre una herida ya abierta.
      p.punto = mm.punto.clone().addScaledVector(mm.direccion, 4 * unidadesPorMm)
      p.normal = mm.normal.clone()
      p.direccion = mm.direccion.clone()
      p.mango = mm.normal.clone().multiplyScalar(0.6).addScaledVector(mm.direccion, 0.7).normalize()
      p.datos.posicion = mm.t
      pinzasMovidas++
    }
  }
  if (grupo.length === 0 && pinzasMovidas === 0) return
  reaplicarSeparadores(t, u)
  t.decir?.('Las pinzas y los separadores acompañan al bisturí.')
}

// --------------------------------------------- pinza de reducción: agarra y mueve (P-003 E5)

/** ¿El arrastre de un clic mueve un trozo suelto, con asas? «Mover → Un trozo» y «Reducir» sí; «Todo junto», no. */
function muevePorTrozo(modo: Modo, moverTodo: boolean): boolean {
  return modo === 'reducir' || (modo === 'mover' && !moverTodo)
}

function estadoDeLaReduccion(t: Taller): EstadoDeLaReduccion {
  return {
    pinzas: (t.pinzasDeReduccion ?? []).map((p) => ({
      id: p.id,
      nombre: p.nombre,
      pieza: p.pieza.name,
      ...(p.tipo ? { tipo: p.tipo } : {}),
      ...(p.cerrada ? { cerrada: true } : {}),
      ...(p.sujetaLaPlaca ? { sujetaLaPlaca: true } : {}),
    })),
  }
}

/**
 * Suelta una pinza de reducción, o todas. Soltar todas es lo que hacen devolver los trozos a su sitio, la reducción automática y
 * dejarlo como en el archivo, que los mueven ellas: no hay reducción que perder. Soltar una sí puede perderla (P-017 E13,
 * `loQuePasaAlSoltar`); hasta entonces el trozo se quedaba siempre donde estaba.
 */
function soltarPinzasDeReduccion(t: Taller, u: LoUltimo, id?: number) {
  const quedan: PinzaDeReduccion[] = []
  const soltadas: PinzaDeReduccion[] = []
  for (const p of t.pinzasDeReduccion ?? []) {
    if (id === undefined || p.id === id) {
      soltarInstrumento(p.instrumento)
      soltadas.push(p)
    } else quedan.push(p)
  }
  const habia = (t.pinzasDeReduccion ?? []).length
  t.pinzasDeReduccion = quedan
  if (habia !== quedan.length) {
    const texto = id === undefined ? 'Pinza soltada.' : loQuePasaAlSoltar(t, u, soltadas, quedan)
    u.alReducir?.(estadoDeLaReduccion(t))
    t.decir?.(texto)
    t.alSoltarLasPinzas?.()
    t.pedirDibujo?.()
  }
}

/**
 * Al soltar una pinza (P-017 E13): cada trozo que sostenía y que se movió mientras lo tenía vuelve a donde estaba al agarrarlo, si
 * nada más lo sostiene —otra pinza en él, una aguja que cruce el foco por él, la fijación que ya bloquea el foco—. Es lo que pasa en el
 * pabellón: la reducción la sostiene la pinza hasta que algo la fija. Devuelve lo que se le dice a quien opera; la pérdida se anota.
 */
function loQuePasaAlSoltar(t: Taller, u: LoUltimo, soltadas: PinzaDeReduccion[], quedan: PinzaDeReduccion[]): string {
  const mm = u.milimetrosPorUnidad || 1000
  let texto = 'Pinza soltada.'
  let bloqueado: boolean | null = null
  for (const p of soltadas) {
    if (p.sujetaLaPlaca) {
      texto = 'Verbrugge retirada: la placa ya no está sujeta contra el hueso.'
      continue
    }
    for (const [trozo, antes] of p.agarre ?? []) {
      const seMovio = trozo.position.distanceTo(antes.posicion) * mm > 0.05 || trozo.quaternion.angleTo(antes.giro) > 1e-3
      if (!seMovio) continue
      bloqueado ??= focoBloqueado(estadoDeLaFijacion(t))
      const r = alSoltarLaPinza({
        otrasPinzasCerradas: quedan.filter((q) => q.pieza === trozo || q.cerrada?.otra === trozo).length,
        alambresQueCruzan: alambresQueLoCruzan(t, u, trozo),
        focoBloqueado: bloqueado,
      })
      texto = r.texto
      if (!r.sePierde) continue
      trozo.position.copy(antes.posicion)
      trozo.quaternion.copy(antes.giro)
      trozo.updateMatrixWorld(true)
      const origen = t.origenDelFragmento
      if (trozo === t.fragmento && origen) {
        u.alMoverFragmento?.(desplazamientoDesde(origen.posicion, trozo.position), {
          x: grados(trozo.rotation.x - origen.rotacion.x),
          y: grados(trozo.rotation.y - origen.rotacion.y),
          z: grados(trozo.rotation.z - origen.rotacion.z),
        })
      }
      u.alGesto?.(r.texto, 'atencion')
    }
  }
  return texto
}

/** Dónde va un trozo para quedar reducido, en el marco de su padre: el sitio del fragmento, o el de la reducción del caso. */
function sitioReducidoDe(t: Taller, pieza: THREE.Object3D): THREE.Vector3 | null {
  if (pieza === t.fragmento && t.origenDelFragmento) return t.origenDelFragmento.posicion.clone()
  const pose = t.posesReducidas?.get(pieza)
  return pose ? new THREE.Vector3().setFromMatrixPosition(pose) : null
}

/** Por qué un trozo no se deja mover (P-017 E13): lo sostiene una Weber cerrada, o una aguja que cruza el foco por él. */
function porQueNoSeMueveLaPieza(t: Taller, u: LoUltimo, pieza: THREE.Object3D): string | null {
  const weberCerrada = (t.pinzasDeReduccion ?? []).some((q) => !!q.cerrada && (q.pieza === pieza || q.cerrada.otra === pieza))
  return porQueNoSeMueve({ weberCerrada, alambresQueCruzan: weberCerrada ? 0 : alambresQueLoCruzan(t, u, pieza) })
}

/** Cuántas agujas puestas cruzan el foco pasando por este trozo. */
function alambresQueLoCruzan(t: Taller, u: LoUltimo, pieza: THREE.Object3D): number {
  let n = 0
  for (const a of t.alambres ?? []) {
    const trozos = trozosQueAtraviesa(t, u, a)
    if (trozos.includes(pieza) && alambreCruzaElFoco(trozos.map((o) => o.uuid))) n++
  }
  return n
}

/**
 * Los trozos de hueso que atraviesa una aguja puesta (P-017 E13). Se miran cuando hacen falta, con un rayo por la aguja de la entrada
 * a la punta, y no se guardan: así valen también para las agujas que vuelven al recargar la sesión, que no los traen. El rayo ve las
 * caras por donde la aguja entra en cada trozo —la cortical en uno, la cara de la fractura en el otro—, que es lo que hace falta.
 */
function trozosQueAtraviesa(t: Taller, u: LoUltimo, a: AlambrePuesto): THREE.Object3D[] {
  const mm = u.milimetrosPorUnidad || 1000
  const largo = (a.malla.geometry as THREE.CylinderGeometry).parameters?.height
  if (!largo) return []
  a.malla.updateMatrixWorld(true)
  const direccion = new THREE.Vector3(0, 1, 0).applyQuaternion(a.malla.getWorldQuaternion(new THREE.Quaternion())).normalize()
  const punta = a.malla.getWorldPosition(new THREE.Vector3()).addScaledVector(direccion, largo / 2)
  const hondo = a.profundidadMm / mm + 1 / mm
  const golpes = new THREE.Raycaster(punta.clone().addScaledVector(direccion, -hondo), direccion, 0, hondo).intersectObjects(
    mallasDeHuesoVisibles(t, u.piezas),
    false,
  )
  return [...new Set(golpes.map((g) => g.object))]
}

// ------------------------------------------------------------ incisiones (P-003 E4)

/**
 * Cierra todas las heridas de una incisión —de la última a la primera, para no rehacer lo que se va a cerrar— y la
 * saca de las listas. Con `conSusSeparadores: false` se llevan también sus separadores y sus pinzas (sin herida no
 * tienen dónde estar); con `true` se quedan, porque la incisión se va a volver a hacer con el mismo id (alargada o
 * reemplazada).
 *
 * Si cerrar una del medio obliga a rehacer otras de la misma malla y alguna ya no se deja cortar, esas heridas se
 * sueltan también de las listas: es lo único que se puede hacer con una herida que no existe.
 */
function cerrarLaIncision(t: Taller, id: number, opciones: { conSusSeparadores: boolean }) {
  const suyas = todasLasHeridas(t).filter((h) => h.incision === id)
  const perdidas = new Set<HeridaEnCapa>()
  for (const h of [...suyas].reverse()) for (const p of cerrarCapa(h)) perdidas.add(p)
  const heridas = t.heridas ?? new Map<PlanoDeCorte, HeridaEnCapa[]>()
  for (const [capa, lista] of [...heridas.entries()]) {
    const quedan = lista.filter((h) => h.incision !== id && !perdidas.has(h))
    if (quedan.length === 0) heridas.delete(capa)
    else heridas.set(capa, quedan)
  }
  t.cortes = (t.cortes ?? []).filter((c) => c.id !== id)
  // Cerrada de verdad —no para rehacerla—, el último gesto ya no se puede deshacer entero (D-420): faltan pedazos.
  if (!opciones.conSusSeparadores && (t.ultimoGesto?.piezas.includes(id) || t.ultimoGesto?.antes?.id === id)) t.ultimoGesto = undefined
  if (t.ultimaIncision === id) {
    t.ultimaIncision = t.cortes[t.cortes.length - 1]?.id
    t.ultimaHerida = t.cortes[t.cortes.length - 1]?.plano
  }
  if (!opciones.conSusSeparadores) {
    const quedanSep: SeparadorEnEscena[] = []
    for (const s of t.separadores ?? []) {
      if (s.datos.incision === id) soltarSeparador(s)
      else quedanSep.push(s)
    }
    t.separadores = quedanSep
    if (t.separadorEnLaMano && !quedanSep.includes(t.separadorEnLaMano.objeto)) t.separadorEnLaMano = undefined
    if (!quedanSep.some((s) => s.datos.id === t.separadorActivo)) t.separadorActivo = quedanSep[quedanSep.length - 1]?.datos.id ?? null
    const quedanPin: PellizcoEnEscena[] = []
    for (const p of t.pellizcos ?? []) {
      if (p.datos.incision === id) soltarPellizco(p)
      else quedanPin.push(p)
    }
    t.pellizcos = quedanPin
    if (t.pinzaEnLaMano && !quedanPin.includes(t.pinzaEnLaMano.objeto)) t.pinzaEnLaMano = undefined
    if (!quedanPin.some((p) => p.datos.id === t.pellizcoActivo)) t.pellizcoActivo = quedanPin[quedanPin.length - 1]?.datos.id ?? null
  }
  actualizarLaProfundidad(t)
}

/**
 * Las heridas de la piel dejan de ser «la incisión recién hecha» cuando hay una más profunda: el borde rojo pasa al
 * tono de la piel (P-003 E4, pedido de Cristóbal: «el trazo rojo de la incisión se queda al profundizar; tiene que
 * desaparecer»).
 */
function actualizarLaProfundidad(t: Taller) {
  const hayMusculo = (t.heridas?.get('musculo')?.length ?? 0) > 0
  const hayFascia = (t.heridas?.get('fascia')?.length ?? 0) > 0
  // La piel deja de ser lo último que se cortó con la fascia o con el músculo; la fascia, con el músculo (P-006).
  for (const [capa, hayProfunda] of [['piel', hayFascia || hayMusculo], ['fascia', hayMusculo]] as const) {
    for (const h of t.heridas?.get(capa) ?? []) {
      if (!!h.profundizada === hayProfunda) continue
      h.profundizada = hayProfunda
      refrescarBordes(h)
    }
  }
}

/** La escena tal como la necesita la radiografía. */
function contextoDeRadiografia(t: Taller): EscenaParaRadiografia | null {
  if (!t.escena) return null
  return { escena: t.escena, raiz: t.raiz, rolesAplicados: t.rolesAplicados, axialDeLaCadera: axialDeLaCadera(t.enclavado) }
}

/**
 * La cadera para la sonda (P-017 E11): la del enclavado si ya se midió, o medida ahora sobre el fémur visible. Dónde caen en pantalla
 * la punta del trocánter, el centro y el ápice de la cabeza, y lo que se juzgó del cuello. `null` sin fémur.
 */
function caderaParaLaSonda(t: Taller, piezas: PiezaDelCaso[], eje: 'x' | 'y' | 'z', mm: number) {
  const huesos = mallasDeHuesoVisibles(t, piezas)
  const femur = huesos.find((h) => esFemur(h))
  if (!femur) return null
  const medida = t.enclavado?.cadera?.medida ?? medirLaCadera(trozosDelHueso(huesos, femur), eje, mm)
  if (!medida) return null
  const c = t.enclavado?.cefalica
  return {
    puntaDelTrocanter: medida.puntaDelTrocanter.clone(),
    cabeza: medida.cabeza.centro.clone(),
    apice: medida.apice.clone(),
    radioMm: medida.cabeza.radioMm,
    cervicodiafisarioGrados: medida.cervicodiafisarioGrados,
    anteversionGrados: medida.anteversionGrados,
    estado: c?.estado ?? null,
    guia: c?.guia ? c.guia.malla.getWorldPosition(new THREE.Vector3()) : null,
    hoja: c?.hoja ? c.hoja.malla.children[0]?.getWorldPosition(new THREE.Vector3()) ?? null : null,
    versionGrados: t.enclavado?.versionGrados ?? 0,
    apertura: !!t.enclavado?.apertura,
  }
}

/** Deshace una línea recta empezada: la marca de inicio y el trazo de guía. */
function cancelarLaRecta(t: Taller) {
  if (t.marcaDeInicio) {
    t.marcaDeInicio.removeFromParent()
    t.marcaDeInicio.geometry.dispose()
    ;(t.marcaDeInicio.material as THREE.Material).dispose()
    t.marcaDeInicio = undefined
  }
  if (t.inicioDeLaRecta) {
    const { plano } = t.inicioDeLaRecta
    t.inicioDeLaRecta = undefined
    t.decir?.('')
    // La recta provisional que seguía al cursor se va con la marca (P-008 E1). Quedaba dibujada por encima de todo
    // —el trazo de guía no mira la profundidad— con Esc, al cambiar de modo o de instrumento: una línea sin incisión
    // debajo, y la consola contando su largo. Con el inicio marcado no hay otro trazo que perder: marcarlo lo vació.
    // Se dice de qué plano era (D-414): al terminar cada recta pasa por aquí, y sin plano la del bisturí profundo dejaba
    // en cero la medida de la incisión de piel, en el mismo paso que se quería que no la tocara.
    if (t.puntosDelTrazo.length > 0) {
      t.puntosDelTrazo = []
      t.normalesDelTrazo = []
      dibujarTrazo(t)
      t.alBorrarElTrazo?.(plano)
    }
  }
}

/** Un corte hecho con el bisturí, tal como se guarda para volver a hacerlo. */
export interface CorteGuardado {
  plano: PlanoDeCorte
  puntos: [number, number, number][]
  normales: [number, number, number][]
  /** El número de la incisión (P-003 E4). Las sesiones de antes no lo traen: se les da uno al recargar. */
  id?: number
  /** El borde quedó quemado por el electrobisturí. */
  quemado?: boolean
  /**
   * Las incisiones en cuya línea nace, y el punto de cada una en que la toca (D-420): el brazo de una T o de una cruz.
   * Van siempre antes que él en la lista, así que la sesión los rehace en orden. Las sesiones de antes no lo traen: sus
   * brazos se rehacen como se cortaron, a un milímetro de la otra.
   */
  nace?: NaceGuardado[]
}

/** Dónde nace un corte en otra incisión, tal como se guarda (`CorteGuardado.nace`). */
export interface NaceGuardado {
  incision: number
  punto: [number, number, number]
}

/**
 * Lo que hizo el último trazo, para deshacerlo entero (D-420): los cortes que añadió o cambió y, si acortó una incisión
 * en un cruce, cómo era antes y qué tramo de ella quedó.
 */
interface GestoDeIncision {
  piezas: number[]
  antes?: CorteGuardado
  tramo?: readonly [number, number]
}

type P3 = [number, number, number]
const aP3 = (v: THREE.Vector3): P3 => [v.x, v.y, v.z]
const deP3 = (p: P3) => new THREE.Vector3(p[0], p[1], p[2])

/** El punto de un trazo a mitad de su largo. */
function puntoDelMedio(puntos: readonly THREE.Vector3[]): THREE.Vector3 {
  let largo = 0
  for (let i = 1; i < puntos.length; i++) largo += puntos[i].distanceTo(puntos[i - 1])
  let falta = largo / 2
  for (let i = 1; i < puntos.length; i++) {
    const tramo = puntos[i].distanceTo(puntos[i - 1])
    if (tramo >= falta && tramo > 0) return puntos[i - 1].clone().lerp(puntos[i], falta / tramo)
    falta -= tramo
  }
  return puntos[puntos.length - 1]?.clone() ?? new THREE.Vector3()
}

/**
 * Corre lo puesto a lo largo de la incisión `id` —sus separadores y sus pinzas— a la posición que da `cambio`: su posición
 * es una fracción del largo, y una incisión que se acorta o vuelve a su largo la cambia (D-415, D-420).
 */
function reubicarLoPuesto(t: Taller, plano: PlanoDeCorte, id: number, cambio: (p: number) => number) {
  for (const s of t.separadores ?? []) {
    if (s.datos.incision !== id) continue
    s.datos.posicion = cambio(s.datos.posicion)
    const guardado = s.sitios[plano]
    if (guardado) guardado.posicion = cambio(guardado.posicion)
  }
  for (const q of t.pellizcos ?? []) if (q.datos.incision === id) q.datos.posicion = cambio(q.datos.posicion)
}

/**
 * Vuelve a cortar, en orden y como estaban, cortes que se cerraron para rehacer aquello en que nacen (D-420). Cada uno
 * nace en lo que de eso sigue abierto: si se deshizo, se corta entero.
 */
function volverACortar(t: Taller, cortes: readonly CorteGuardado[]) {
  if (cortes.length === 0) return
  const guia = { puntos: t.puntosDelTrazo, normales: t.normalesDelTrazo }
  for (const c of cortes) {
    const hay = new Set((t.cortes ?? []).map((x) => x.id))
    const nace = (c.nace ?? []).filter((n) => hay.has(n.incision))
    t.puntosDelTrazo = c.puntos.map(([x, y, z]) => ({ x, y, z }))
    t.normalesDelTrazo = c.normales.map(([x, y, z]) => ({ x, y, z }))
    t.aplicarElCorte?.(c.plano, { desdeLaSesion: true, esRehacer: true, id: c.id, quemado: c.quemado, ...(nace.length > 0 ? { nace } : {}) })
  }
  t.puntosDelTrazo = guia.puntos
  t.normalesDelTrazo = guia.normales
}

/**
 * Deshace el último trazo entero (D-420): cierra todos los pedazos que cortó y, si alargó o acortó una incisión, la vuelve
 * a dejar como estaba, con lo puesto en ella en su sitio. Lo que nacía en ella y se volvió a cortar al final del gesto se
 * cierra antes y se corta otra vez después. Devuelve `false` si no hay gesto que deshacer.
 */
function deshacerElUltimoGesto(t: Taller): boolean {
  const gesto = t.ultimoGesto
  t.ultimoGesto = undefined
  if (!gesto) return false
  const cortes = t.cortes ?? []
  const piezas = new Set(gesto.piezas)
  const antes = gesto.antes
  const despues = cortes.filter(
    (c) => c.id !== undefined && !piezas.has(c.id) && gesto.piezas.some((p) => lasQueNacenEn(cortes, p).includes(c)),
  )
  for (const c of [...cortes].reverse()) {
    if (c.id === undefined) continue
    if (despues.includes(c)) cerrarLaIncision(t, c.id, { conSusSeparadores: true })
    else if (piezas.has(c.id)) cerrarLaIncision(t, c.id, { conSusSeparadores: antes?.id === c.id })
  }
  if (antes?.id !== undefined) {
    if (gesto.tramo) {
      const [desde, hasta] = gesto.tramo
      reubicarLoPuesto(t, antes.plano, antes.id, (p) => desde + p * (hasta - desde))
    }
    volverACortar(t, [antes])
  }
  volverACortar(t, despues)
  return true
}

interface SeparadorGuardado {
  datos: SeparadorColocado
  url: string
  ajustes: AjustesDeInstrumento | null
  punto: P3
  normal: P3
  direccion: P3
  mango: P3
  sitios: Partial<Record<CapaDeLaHerida, { punto: P3; normal: P3; direccion: P3; posicion: number }>>
}
interface PellizcoGuardado {
  datos: Pellizco
  url: string
  ajustes: AjustesDeInstrumento | null
  punto: P3
  normal: P3
  mango: P3
  direccion: P3
}
interface PinzaDeReduccionGuardada {
  id: number
  nombre: string
  /** El nodo del trozo que agarra. */
  pieza: string
  url: string
  ajustes: AjustesDeInstrumento | null
  /** Pose de la pinza dentro de su trozo (es hija suya). */
  posicion: P3
  rotacion: [number, number, number, number]
  escala: P3
  /** Lo de P-017 E13. Una pinza guardada antes no lo trae y se repone como entonces: agarra su trozo y nada más. */
  tipo?: 'puntas' | 'garra' | 'bola'
  apoyo?: P3
  normal?: P3
  cerrada?: { otra: string; apoyoEnLaOtra: P3 }
  apertura?: number
  sujetaLaPlaca?: boolean
  agarre?: { nodo: string; posicion: P3; giro: [number, number, number, number] }[]
}
interface RetraccionGuardada {
  id: number
  nodo: string
  nombre: string
  apoyo: P3
  direccion: P3
  aperturaMm: number
  maximoMm: number
  radioMm?: number
}

/** Lo cortado y cosido, en el formato que va a `sessionStorage`. */
interface SesionGuardada {
  /**
   * La 1 guardaba una sola herida por capa y sin número; la 2, todas las incisiones con el suyo (P-003 E4); la 3, además,
   * los separadores, las pinzas, las pinzas de reducción y los músculos retraídos.
   */
  v: 1 | 2 | 3
  /** Lo puesto sobre el paciente (v3). Cada lista se vuelve a armar con el mismo modelo 3D que tenía. */
  separadores?: SeparadorGuardado[]
  pellizcos?: PellizcoGuardado[]
  pinzasDeReduccion?: PinzaDeReduccionGuardada[]
  retracciones?: RetraccionGuardada[]
  cortes: CorteGuardado[]
  /** Cuánto está abierta cada herida, en el orden de `todasLasHeridas`, en unidades del mundo. */
  apertura: { mas: number; menos: number }[]
  aperturaAntesDeCoser: ({ mas: number; menos: number } | null)[] | null
  sutura: {
    hilo: HiloDeSutura
    tension: number
    /** La tensión de cada plano, con el cierre por planos. */
    tensiones?: Partial<Record<PlanoBlando, number>>
    puntos: {
      base: [number, number, number]
      normal: [number, number, number]
      lado: 1 | -1 | 0
      nuevaLinea: boolean
      /** El plano de la puntada. Ausente en lo guardado antes de que hubiera planos. */
      plano?: PlanoBlando
      /** El hilo de su línea (P-013, pedido 16). Ausente en lo guardado antes: el de la sutura. */
      hilo?: HiloDeSutura
      /** La puso el cierre de un clic. */
      asistida?: boolean
      /** Cómo están los cabos de su nudo (P-017 E15). Ausente en lo guardado antes: cortados, como se dibujaban. */
      cabos?: EstadoDelCabo
      /** `herida` es el lugar de la herida en la lista y no su `uuid`, que cambia al recargar. */
      ref?: { herida: number; incision?: number; dir: [number, number, number]; lado: 1 | -1; peso: number; t?: number; mas0: number; menos0: number }
    }[]
  } | null
}

/**
 * Lo que hay hecho sobre el paciente, o `''` si no hay nada que recordar.
 *
 * Los cortes se guardan con su trazo y no con la geometría resultante: es lo que hace falta para volver a
 * cortar el mismo modelo, y son unas decenas de puntos y no cientos de miles de vértices.
 */
export function serializarSesion(taller: Taller): string {
  const heridas = todasLasHeridas(taller)
  const cortes = taller.cortes ?? []
  const sutura = taller.sutura
  const hayPuntos = !!sutura && sutura.puntos.length > 0
  const hayPuesto =
    (taller.separadores ?? []).length + (taller.pellizcos ?? []).length + (taller.pinzasDeReduccion ?? []).length + (taller.retracciones ?? []).length > 0
  if (cortes.length === 0 && !hayPuntos && !hayPuesto) return ''
  const indice = new Map(heridas.map((h, i) => [h.malla.uuid, i]))
  const datos: SesionGuardada = {
    v: 3,
    separadores: (taller.separadores ?? []).map((q) => ({
      datos: { ...q.datos },
      url: q.url,
      ajustes: q.ajustes,
      punto: aP3(q.punto),
      normal: aP3(q.normal),
      direccion: aP3(q.direccion),
      mango: aP3(q.mango),
      sitios: Object.fromEntries(
        Object.entries(q.sitios).map(([capa, st]) => [capa, { punto: aP3(st.punto), normal: aP3(st.normal), direccion: aP3(st.direccion), posicion: st.posicion }]),
      ),
    })),
    pellizcos: (taller.pellizcos ?? []).map((q) => ({
      datos: { ...q.datos },
      url: q.url,
      ajustes: q.ajustes,
      punto: aP3(q.punto),
      normal: aP3(q.normal),
      mango: aP3(q.mango),
      direccion: aP3(q.direccion),
    })),
    pinzasDeReduccion: (taller.pinzasDeReduccion ?? [])
      .filter((q) => q.url)
      .map((q) => {
        const g = q.instrumento.grupo
        return {
          id: q.id,
          nombre: q.nombre,
          pieza: q.pieza.name,
          url: q.url as string,
          ajustes: q.ajustes ?? null,
          posicion: aP3(g.position),
          rotacion: [g.quaternion.x, g.quaternion.y, g.quaternion.z, g.quaternion.w],
          escala: aP3(g.scale),
          ...(q.tipo ? { tipo: q.tipo } : {}),
          ...(q.apoyo ? { apoyo: aP3(q.apoyo) } : {}),
          ...(q.normal ? { normal: aP3(q.normal) } : {}),
          ...(q.cerrada ? { cerrada: { otra: q.cerrada.otra.name, apoyoEnLaOtra: aP3(q.cerrada.apoyoEnLaOtra) } } : {}),
          ...(q.apertura !== undefined ? { apertura: q.apertura } : {}),
          ...(q.sujetaLaPlaca ? { sujetaLaPlaca: true } : {}),
          ...(q.agarre && q.agarre.size > 0
            ? {
                agarre: [...q.agarre].map(([trozo, a]) => ({
                  nodo: trozo.name,
                  posicion: aP3(a.posicion),
                  giro: [a.giro.x, a.giro.y, a.giro.z, a.giro.w] as [number, number, number, number],
                })),
              }
            : {}),
        } satisfies PinzaDeReduccionGuardada
      }),
    retracciones: (taller.retracciones ?? []).map((r) => ({
      id: r.id,
      nodo: r.nodo,
      nombre: r.nombre,
      apoyo: aP3(r.apoyo),
      direccion: aP3(r.direccion),
      aperturaMm: r.aperturaMm,
      maximoMm: r.maximoMm,
      ...(r.radioMm !== undefined ? { radioMm: r.radioMm } : {}),
    })),
    cortes,
    apertura: heridas.map((h) => ({ mas: h.mas, menos: h.menos })),
    aperturaAntesDeCoser: taller.aperturaAntesDeCoser
      ? heridas.map((h) => taller.aperturaAntesDeCoser?.get(h) ?? null)
      : null,
    sutura:
      sutura && hayPuntos
        ? {
            hilo: sutura.hilo,
            tension: sutura.tension,
            tensiones: sutura.tensiones,
            puntos: sutura.puntos.map((q) => ({
              base: (q.base ?? q.punto) as [number, number, number],
              normal: q.normal as [number, number, number],
              lado: q.lado,
              nuevaLinea: q.nuevaLinea,
              plano: q.plano,
              hilo: q.hilo,
              asistida: q.asistida,
              cabos: q.cabos,
              ref:
                q.ref && indice.has(q.ref.malla)
                  ? {
                      herida: indice.get(q.ref.malla) as number,
                      ...(q.ref.incision !== undefined ? { incision: q.ref.incision } : {}),
                      dir: q.ref.dir as [number, number, number],
                      lado: q.ref.lado,
                      peso: q.ref.peso,
                      t: q.ref.t,
                      mas0: q.ref.mas0,
                      menos0: q.ref.menos0,
                    }
                  : undefined,
            })),
          }
        : null,
  }
  return JSON.stringify(datos)
}

/**
 * Vuelve a poner lo que se había puesto sobre el paciente: separadores, pinzas, pinzas de reducción y músculos
 * retraídos. Cada instrumento se vuelve a cargar con el mismo modelo 3D y la misma pose que tenía; lo demás (lo
 * abierto, lo tensado) lo recalcula `reaplicarSeparadores` de lo que quedó puesto, como al colocarlo.
 *
 * Lo que no se encuentra —un trozo o un músculo que el modelo ya no trae— se salta en silencio: restaurar la
 * sesión nunca debe romper la carga del caso.
 */
function restaurarLoPuesto(t: Taller, u: LoUltimo, g: SesionGuardada) {
  const escena = t.escena
  if (!escena) return
  const mm = u.milimetrosPorUnidad || 1000
  const unidadesPorMm = 1 / mm
  const escala = 1000 / mm
  let hayAlgo = false

  for (const q of g.separadores ?? []) {
    const nuevo: SeparadorEnEscena = {
      datos: { ...q.datos },
      url: q.url,
      ajustes: q.ajustes,
      punto: deP3(q.punto),
      normal: deP3(q.normal),
      direccion: deP3(q.direccion),
      mango: deP3(q.mango),
      sitios: Object.fromEntries(
        Object.entries(q.sitios).map(([capa, st]) => [capa, { punto: deP3(st.punto), normal: deP3(st.normal), direccion: deP3(st.direccion), posicion: st.posicion }]),
      ),
      instrumento: colocarInstrumento(escena, q.url, q.ajustes, t.entorno ?? null, escala, () => {
        posarSeparador(nuevo, unidadesPorMm, t.heridas)
        t.pedirDibujo?.()
      }),
    }
    ;(t.separadores ??= []).push(nuevo)
    t.siguienteSeparador = Math.max(t.siguienteSeparador ?? 0, q.datos.id)
    t.separadorActivo = q.datos.id
    hayAlgo = true
  }

  const piel = u.piezas.filter((p) => p.rol === 'piel').map((p) => escena.getObjectByName(p.nodo)).find(Boolean)
  const color = (): THREE.Color => {
    const malla = piel as THREE.Mesh | undefined
    const original = malla ? (t.materialesOriginales.get(malla) ?? malla.material) : undefined
    const material = Array.isArray(original) ? original[0] : original
    const c = (material as THREE.MeshStandardMaterial | undefined)?.color
    return c ? c.clone() : new THREE.Color(0xd9b8a3)
  }
  for (const q of g.pellizcos ?? []) {
    const pliegue = crearPliegue(color())
    escena.add(pliegue)
    const nuevo: PellizcoEnEscena = {
      datos: { ...q.datos },
      url: q.url,
      ajustes: q.ajustes,
      pliegue,
      punto: deP3(q.punto),
      normal: deP3(q.normal),
      mango: deP3(q.mango),
      direccion: deP3(q.direccion),
      instrumento: colocarInstrumento(escena, q.url, q.ajustes, t.entorno ?? null, escala, () => {
        posarPliegue(nuevo, unidadesPorMm)
        t.pedirDibujo?.()
      }),
    }
    ;(t.pellizcos ??= []).push(nuevo)
    t.siguientePellizco = Math.max(t.siguientePellizco ?? 0, q.datos.id)
    t.pellizcoActivo = q.datos.id
    posarPliegue(nuevo, unidadesPorMm)
    hayAlgo = true
  }

  for (const q of g.pinzasDeReduccion ?? []) {
    const pieza = escena.getObjectByName(q.pieza)
    if (!pieza) continue
    // Abierta lo que estaba entre sus dos puntos (P-017 E13): su pose ya la trae, pero la apertura es de sus ramas, que se mueven al cargar.
    const colocado = colocarInstrumento(escena, q.url, q.ajustes, t.entorno ?? null, escala, (h) => {
      if (q.apertura) abrirLaPinza(h, q.ajustes, q.apertura)
    })
    // Hija del trozo, con la pose que tenía dentro de él: así lo acompaña al moverlo, como antes de recargar.
    pieza.add(colocado.grupo)
    colocado.grupo.position.set(...q.posicion)
    colocado.grupo.quaternion.set(...q.rotacion)
    colocado.grupo.scale.set(...q.escala)
    const otra = q.cerrada ? escena.getObjectByName(q.cerrada.otra) : undefined
    const agarre = new Map<THREE.Object3D, { posicion: THREE.Vector3; giro: THREE.Quaternion }>()
    for (const a of q.agarre ?? []) {
      const trozo = escena.getObjectByName(a.nodo)
      if (trozo) agarre.set(trozo, { posicion: new THREE.Vector3(...a.posicion), giro: new THREE.Quaternion(...a.giro) })
    }
    ;(t.pinzasDeReduccion ??= []).push({
      id: q.id,
      nombre: q.nombre,
      pieza,
      instrumento: colocado,
      url: q.url,
      ajustes: q.ajustes,
      ...(q.tipo ? { tipo: q.tipo } : {}),
      ...(q.apoyo ? { apoyo: new THREE.Vector3(...q.apoyo) } : {}),
      ...(q.normal ? { normal: new THREE.Vector3(...q.normal) } : {}),
      ...(q.cerrada && otra ? { cerrada: { otra, apoyoEnLaOtra: new THREE.Vector3(...q.cerrada.apoyoEnLaOtra) } } : {}),
      ...(q.apertura !== undefined ? { apertura: q.apertura } : {}),
      ...(q.sujetaLaPlaca ? { sujetaLaPlaca: true } : {}),
      ...(agarre.size > 0 ? { agarre } : {}),
    })
    t.siguientePinzaDeReduccion = Math.max(t.siguientePinzaDeReduccion ?? 0, q.id)
    u.alReducir?.(estadoDeLaReduccion(t))
  }

  if (hayAlgo) {
    reaplicarSeparadores(t, u)
    avisarPellizcos(t, u)
  }

  // Los músculos retraídos, después de los cortes: la malla que se retrae es la que quedó tras cortarla.
  for (const q of g.retracciones ?? []) {
    let malla: THREE.Mesh | null = null
    escena.traverse((o) => {
      if (!malla && (o as THREE.Mesh).isMesh && o.name === q.nodo && !esDeInterfazDelModelo(o)) malla = o as THREE.Mesh
    })
    const m = malla as THREE.Mesh | null
    if (!m) continue
    const atributo = m.geometry.getAttribute('position') as THREE.BufferAttribute | undefined
    if (!atributo) continue
    const r: RetraccionDeMusculo = {
      id: q.id,
      nodo: q.nodo,
      nombre: q.nombre,
      malla: m,
      original: Float32Array.from(atributo.array as ArrayLike<number>),
      apoyo: deP3(q.apoyo),
      direccion: deP3(q.direccion),
      aperturaMm: q.aperturaMm,
      maximoMm: q.maximoMm,
      ...(q.radioMm !== undefined ? { radioMm: q.radioMm } : {}),
    }
    if (!aplicarUnaRetraccion(r, unidadesPorMm)) continue
    ;(t.retracciones ??= []).push(r)
    t.siguienteRetraccion = Math.max(t.siguienteRetraccion ?? 0, q.id)
  }
  if ((t.retracciones ?? []).length > 0) u.alRetraer?.(estadoDeLasRetracciones(t))
  // Las hojas que apartaban un tendón entero (D-466) se posaron antes de que volviera su retracción: ahora se enlazan con
  // ella. La que no la encuentra —el modelo ya no trae ese músculo— vuelve a la ventana por la que había bajado.
  const apartaban = (t.separadores ?? []).flatMap((s) => (s.datos.aparta ? [s.datos.aparta.retraccion] : []))
  if (apartaban.length > 0) {
    const hay = new Set((t.retracciones ?? []).map((r) => r.id))
    devolverAlPlanoDeAntes(t, apartaban.filter((id) => !hay.has(id)))
    reaplicarSeparadores(t, u)
  }
}

/**
 * Cómo sigue una puntada al labio de la herida donde se picó (D-171).
 *
 * Se busca la herida de la malla que se picó y, en ella, el labio más cercano: de ahí salen hacia dónde se
 * separa, a qué lado cae y cuánto de lo que el labio se mueve le llega (el peso baja con la distancia, igual
 * que `cortarMalla` al abrir). Sin herida cerca, la puntada no sigue a nada.
 */
function seguirAlLabio(taller: Taller, golpe: THREE.Intersection, unidadesPorMm: number): PuntoDeSutura['ref'] {
  let mejor: { h: HeridaEnCapa; info: NonNullable<ReturnType<typeof ladoDeLaHerida>> } | null = null
  for (const h of todasLasHeridas(taller)) {
    if (h.malla !== golpe.object) continue
    const info = ladoDeLaHerida(h, golpe.point)
    if (info && (!mejor || info.cerca < mejor.info.cerca)) mejor = { h, info }
  }
  if (!mejor || mejor.info.cerca > 25 * unidadesPorMm) return undefined
  const alcance = 30 * unidadesPorMm
  const x = Math.min(1, mejor.info.cerca / alcance)
  const peso = 1 - x * x * (3 - 2 * x)
  const d = mejor.info.direccion
  // Con separadores colocados la herida no abre igual en todo su largo: la puntada sigue lo que abre el
  // labio **en su sitio** (la posición `t` a lo largo de la herida), no el máximo.
  const aqui = aperturaAqui(mejor.h, mejor.info.t)
  return {
    malla: mejor.h.malla.uuid,
    incision: mejor.h.incision,
    dir: [d.x, d.y, d.z],
    lado: mejor.info.lado,
    peso,
    t: mejor.info.t,
    mas0: aqui.mas,
    menos0: aqui.menos,
  }
}

/** Un plano que quedó cerrado de un clic (P-013, pedido 16): lo que la consola dice y apunta. */
export interface PlanoCerradoDeUnClic {
  plano: PlanoQueSeCierra
  hilo: HiloDeSutura
  /** Las puntadas que se pusieron; en los corchetes, sus dos puntas. */
  puntadas: number
  /** Cuántas incisiones de ese plano se cerraron: una en T o en cruz cuenta una (D-420). */
  heridas: number
  texto: string
}

/** Lo que agarra cada puntada desde el borde del labio, en mm: la mordida de la aguja o la pata del corchete. */
const MORDIDA_DEL_CIERRE_MM: Readonly<Record<PlanoQueSeCierra, number>> = { piel: 3, fascia: 4 }

const rayoDelCierre = new THREE.Raycaster()

/** Cómo se dice un plano cerrado en la lectura de cada puntada, con su género. */
const PLANO_CERRADO: Readonly<Record<PlanoBlando, string>> = { piel: 'piel cerrada', fascia: 'fascia cerrada', musculo: 'músculo cerrado' }

/**
 * Lo más que puede quedar un vértice del labio, en reposo, de la curva de su incisión para contarlo como de la lámina que se
 * cortó. Los nodos de la curva van a pocos milímetros unos de otros y el vértice cae donde el trazo cruza una arista: 6 mm
 * los deja a todos dentro, y deja fuera la otra hoja que a veces atraviesa un corte hondo, que queda a centímetros.
 */
const LABIO_FUERA_DE_LA_LAMINA_MM = 6

/**
 * Hasta dónde baja bajo el trazo el corte del bisturí profundo, en milímetros: la fascia y los planos profundos empiezan
 * bajo la piel y la grasa. Es también hasta dónde se sigue el rayo del trazo hasta la fascia (`enLaFascia`, D-421): más
 * allá, lo que el rayo encuentra ya no es la fascia que se tiene bajo el trazo, sino la del otro lado de la pierna.
 */
const PROFUNDIDAD_DEL_CORTE_HONDO_MM = 50

/**
 * Hasta dónde, detrás de lo que asoma por la piel, se busca la piel que lo tapa (`enLaPiel`, D-421), en milímetros. El
 * trozo de tibia del caso 3 sube 20 mm por encima del bulto, que se queda en 30 (`ABULTAMIENTO_MAXIMO_MM`), y el rayo lo
 * cruza en diagonal. Detrás del fondo de una herida abierta, la piel más cercana es la del otro lado de la pierna, más lejos.
 */
const PIEL_BAJO_LO_QUE_ASOMA_MM = 30

/**
 * Hasta dónde, a cada lado de una incisión de piel, llega lo que arrastra al abrirse (`OpcionesDeCorte.arrastre`, D-421),
 * en milímetros. Un labio que un Farabeuf a 14 mm aparta, con lo que se retrae solo, se va 17 a 20 mm; el arrastre cae de
 * eso a cero en curva suave, que en lo más empinado baja 1,5 veces su media. Con 30 mm, como el resto de los planos, eso
 * era apretar el tejido de al lado hasta darlo vuelta: 17 triángulos en la T de la pierna del taller, 103 en la del caso 3.
 * Con 38, 9 y 89; con 45, 5 y 68 antes de enderezar lo que queda (`enderezarLosVueltos`), y 0 y 0 después. Más allá, la
 * piel ya rodea la pierna: por eso se arrastra por la superficie (`OpcionesDeCorte.porLaSuperficie`).
 */
const ARRASTRE_DE_LA_PIEL_MM = 45

/**
 * Una puntada sobre un labio de la herida, a la altura `t` de su largo: a `mordidaMm` del borde, apoyada en la superficie
 * de la malla cortada, y con lo necesario para seguir al labio cuando la herida se cierre (lo que arma `seguirAlLabio` para
 * un clic). `null` si la herida no tiene ese labio.
 */
function puntadaSobreElLabio(
  h: HeridaEnCapa,
  t: number,
  lado: 1 | -1,
  mordidaMm: number,
  unidadesPorMm: number,
): Omit<PuntoDeSutura, 'nuevaLinea'> | null {
  const posiciones = h.malla.geometry.getAttribute('position') as THREE.BufferAttribute
  const enElMundo = (i: number) => new THREE.Vector3(posiciones.getX(i), posiciones.getY(i), posiciones.getZ(i)).applyMatrix4(h.malla.matrixWorld)
  // El labio en `t` mismo, entre los dos vértices que lo rodean, y no en su vértice más cercano: en una malla de triángulos
  // largos los vértices del labio quedan a uno o dos centímetros (`alLabio`, en la sonda), y con el más cercano las puntadas
  // de un plan parejo caerían varias en el mismo vértice. El más cercano de los dos sigue diciendo hacia dónde queda fuera.
  // Otra incisión en la misma malla rehace su geometría: un índice que ya no está no se sigue.
  //
  // Y solo los vértices de la lámina que se cortó. Un corte hondo de la fascia atraviesa a veces otra hoja de la misma malla
  // (en la tibia proximal del caso 2, una a 35 mm por detrás de la de delante), y sus vértices entran en la cadena del labio
  // con un `t` como los demás: desde t = 0,64 la cadena alternaba las dos hojas, y la última puntada del cierre de un clic se
  // iba a la de atrás. En reposo, un vértice del labio de verdad está sobre la curva del trazo.
  const reposo = h.corte.posiciones
  const enLaLamina = (i: number) => {
    const sitio = sitioEnLaHerida(h, h.corte.largoT[i], 0)
    if (!sitio || 3 * i + 2 >= reposo.length) return true
    const p = new THREE.Vector3(reposo[3 * i], reposo[3 * i + 1], reposo[3 * i + 2]).applyMatrix4(h.malla.matrixWorld)
    return p.distanceTo(sitio.punto) <= LABIO_FUERA_DE_LA_LAMINA_MM * unidadesPorMm
  }
  const labioEn = (cadena: readonly number[]): { punto: THREE.Vector3; v: number } | null => {
    const vivos = cadena.filter((i) => i < posiciones.count && enLaLamina(i)).sort((a, b) => h.corte.largoT[a] - h.corte.largoT[b])
    if (vivos.length === 0) return null
    let k = 0
    while (k + 1 < vivos.length && h.corte.largoT[vivos[k + 1]] < t) k++
    const a = vivos[k]
    const b = vivos[Math.min(k + 1, vivos.length - 1)]
    const ta = h.corte.largoT[a]
    const tb = h.corte.largoT[b]
    const f = tb > ta ? Math.min(1, Math.max(0, (t - ta) / (tb - ta))) : 0
    return { punto: enElMundo(a).lerp(enElMundo(b), f), v: f < 0.5 ? a : b }
  }
  const esteLabio = labioEn(lado > 0 ? h.corte.labios.mas : h.corte.labios.menos)
  if (!esteLabio) return null
  const { v } = esteLabio
  const borde = esteLabio.punto
  // La dirección del corte apunta al lado +: hacia fuera de este labio es con su signo. Con la herida abierta se comprueba
  // contra el otro labio, que queda del lado contrario; si no, una puntada mal orientada caería dentro del hueco.
  const fuera = new THREE.Vector3(h.corte.direccion[3 * v], h.corte.direccion[3 * v + 1], h.corte.direccion[3 * v + 2])
    .transformDirection(h.malla.matrixWorld)
    .multiplyScalar(lado)
  const otroLabio = labioEn(lado > 0 ? h.corte.labios.menos : h.corte.labios.mas)
  if (otroLabio) {
    const desdeElOtro = borde.clone().sub(otroLabio.punto)
    if (desdeElOtro.length() > 0.5 * unidadesPorMm && desdeElOtro.dot(fuera) < 0) fuera.negate()
  }
  const normal = sitioEnLaHerida(h, t, 0)?.normal.clone().normalize() ?? new THREE.Vector3(0, 1, 0)
  const objetivo = borde.clone().addScaledVector(fuera, mordidaMm * unidadesPorMm)
  // Desde encima, hacia la malla: el labio de una piel gruesa tiene vértices en su cara de dentro, y la puntada va en la de fuera.
  rayoDelCierre.set(objetivo.clone().addScaledVector(normal, 6 * unidadesPorMm), normal.clone().negate())
  rayoDelCierre.far = 12 * unidadesPorMm
  const golpe = rayoDelCierre.intersectObject(h.malla, false)[0]
  const punto = golpe?.point ?? objetivo
  const normalDelPunto = golpe?.face ? golpe.face.normal.clone().transformDirection(h.malla.matrixWorld) : normal.clone()
  if (normalDelPunto.dot(normal) < 0) normalDelPunto.negate()
  // Lo mismo que `seguirAlLabio`: el peso baja con la distancia al borde, como al abrir.
  const x = Math.min(1, mordidaMm / 30)
  const aqui = aperturaAqui(h, t)
  const haciaMas = fuera.clone().multiplyScalar(lado)
  return {
    punto: [punto.x, punto.y, punto.z],
    base: [punto.x, punto.y, punto.z],
    normal: [normalDelPunto.x, normalDelPunto.y, normalDelPunto.z],
    lado,
    ref: {
      malla: h.malla.uuid,
      incision: h.incision,
      dir: [haciaMas.x, haciaMas.y, haciaMas.z],
      lado,
      peso: 1 - x * x * (3 - 2 * x),
      t,
      mas0: aqui.mas,
      menos0: aqui.menos,
    },
  }
}

/**
 * Cierra entero un plano de un clic (P-013, pedido 16). Quita lo cosido a mano en ese plano —«que quede toda cerrada» es el
 * plano entero, no lo que faltaba—, pone sobre los labios de cada herida las puntadas de `planDelCierre` y tira del hilo lo
 * justo para que los bordes se toquen sin estrangular (`TENSION_DE_CIERRE`). Cada puntada se arma como la de un clic de quien
 * cose, con su lado y el labio al que sigue, así que lo que mide la sutura y cierra la herida es lo de siempre
 * (`refrescarSutura`, que llama quien cierra). `null` si el plano no tiene herida.
 */
function cerrarElPlanoDeUnClic(
  taller: Taller,
  plano: PlanoQueSeCierra,
  hilo: HiloDeSutura,
  milimetrosPorUnidad: number,
): { puntadas: number; heridas: number; corridas: number } | null {
  if (!taller.escena) return null
  const unidadesPorMm = 1 / (milimetrosPorUnidad || 1000)
  const porPlanos = !!taller.cierrePorPlanos
  let delPlano = taller.heridas?.get(plano) ?? []
  // Sin fascia en el caso, todas las heridas se cierran con la piel (como al coser a mano): si no hay de piel, las que haya.
  if (!porPlanos && delPlano.length === 0) delPlano = todasLasHeridas(taller)
  // En la piel se cose la de verdad: la fascia superficial va cortada con ella, pero queda debajo, y coserla dejaría las
  // puntadas enterradas bajo la piel.
  const conCara = delPlano.filter((h) => !!h.malla.geometry.getAttribute(ATRIBUTO_DE_LA_CARA_DE_DENTRO))
  const heridas = plano === 'piel' && conCara.length > 0 ? conCara : delPlano
  if (heridas.length === 0) return null
  const nuevos: PuntoDeSutura[] = []
  let corridas = 0
  for (const h of heridas) {
    let abrir = true
    // Lo que cruza el drenaje en esta herida no se toma (P-017 E16): las puntadas de ahí se corren a un lado del tubo.
    const cruce = taller.drenaje?.cruces.find((c) => c.incision === h.incision && (!porPlanos || c.plano === plano)) ?? null
    const apartado = apartarDelDrenaje(planDelCierre(h.largo / unidadesPorMm, plano, hilo.tipo ?? 'hilo', hilo.punto), cruce)
    corridas += apartado.corridas
    for (const paso of apartado.plan) {
      const p = puntadaSobreElLabio(h, paso.t, paso.lado, MORDIDA_DEL_CIERRE_MM[plano], unidadesPorMm)
      if (!p) {
        abrir = true
        continue
      }
      // Con los cabos largos, como los de quien cose a mano (P-017 E15): el cierre de un clic anuda, y cortar es aparte.
      nuevos.push({ ...p, nuevaLinea: paso.nuevaLinea || abrir, plano: porPlanos ? plano : 'piel', hilo, asistida: true, cabos: 'largo' })
      abrir = false
    }
  }
  if (nuevos.length === 0) return null
  // Lo que se dice son incisiones, no pedazos (D-420): la T cerrada es una.
  const grupos = unionesDe(taller.cortes ?? [])
  const incisiones = new Set(heridas.map((h) => grupos.get(h.incision) ?? h.incision)).size
  if (!taller.sutura) taller.sutura = crearSutura(taller.escena, hilo)
  const s = taller.sutura
  s.puntos = porPlanos ? s.puntos.filter((p) => (p.plano ?? 'piel') !== plano) : []
  s.puntos.push(...nuevos)
  // Lo que se cosa a mano después empieza su propia línea: no se une al cierre de un clic.
  s.siguienteEsNueva = true
  s.tension = TENSION_DE_CIERRE
  if (porPlanos) {
    s.planoActivo = plano
    s.tensiones[plano] = TENSION_DE_CIERRE
  }
  return { puntadas: nuevos.length, heridas: incisiones, corridas }
}

/**
 * Lo que mide la herida que se cierra, en milímetros: la incisión más larga de esas heridas. Una en T o en cruz mide lo que
 * sus pedazos juntos (D-420), y cerrarla pide puntadas para todo eso: medida por su pedazo más largo, coser solo la barra
 * de la T la daba por cerrada con el brazo abierto. Cada pedazo, por la herida más larga que dejó, sin el milímetro que
 * pasa la línea de la otra; dos incisiones que no se tocan siguen midiéndose cada una por su cuenta, como antes.
 */
function largoQueSeCierraMm(taller: Taller, heridas: readonly HeridaEnCapa[], unidadesPorMm: number): number {
  if (heridas.length === 0) return 0
  const grupos = unionesDe(taller.cortes ?? [])
  const porPedazo = new Map<number, number>()
  for (const h of heridas) {
    const juntas = (h.unida?.alInicio ? 1 : 0) + (h.unida?.alFinal ? 1 : 0)
    const mm = Math.max(0, h.largo / unidadesPorMm - juntas * PASADO_DE_LA_LINEA_MM)
    porPedazo.set(h.incision, Math.max(porPedazo.get(h.incision) ?? 0, mm))
  }
  const porGrupo = new Map<number, number>()
  for (const [incision, mm] of porPedazo) {
    const grupo = grupos.get(incision) ?? incision
    porGrupo.set(grupo, (porGrupo.get(grupo) ?? 0) + mm)
  }
  return Math.max(...porGrupo.values())
}

/**
 * Lo que hay que rehacer cuando cambia la sutura: el hilo dibujado, lo que cierra
 * la herida y lo que se le dice a la consola.
 *
 * La herida se cierra **a partir de los cruces**, no puntada a puntada: es una
 * función de lo que hay cosido ahora, y por eso deshacer la última devuelve la
 * herida a lo que tenía con las demás sin llevar la cuenta aparte. Antes de
 * cerrarla por primera vez se anota cuánto estaba abierta cada capa; al quitar la
 * sutura se devuelve a eso.
 */
export function refrescarSutura(
  taller: Taller,
  milimetrosPorUnidad: number,
  avisar: ((estado: EstadoDeLaSutura | null) => void) | undefined,
  juicio: 'ultima' | null,
  /** Para decirle a la consola cuánto queda abierta la herida cuando la sutura la cierra: sin esto el panel de la herida seguía diciendo lo de antes. */
  alHerir?: (estado: EstadoDeLasHeridas | null) => void,
) {
  const sutura = taller.sutura
  if (!sutura) return
  const unidadesPorMm = 1 / (milimetrosPorUnidad || 1000)
  const heridas = todasLasHeridas(taller)
  // Las medidas son las de donde se picó, no las de donde queda al tirar del hilo: al cerrarse la herida las
  // puntadas se acercan, y medirlas así las daría por «muy juntas».
  const puntosMedidos = sutura.puntos.map((p) => ({ ...p, punto: p.base ?? p.punto }))
  const medida = medirLaSutura(puntosMedidos, milimetrosPorUnidad)
  const largoMm = largoQueSeCierraMm(taller, heridas, unidadesPorMm)

  // Con fascia en el caso, cada plano se mide y se cierra por su cuenta (P-006, E11): la sutura de la fascia cierra la herida
  // de la fascia, la de la piel la de la piel, y la herida entera está cerrada cuando lo están las dos. Sin fascia, como
  // siempre: todas las puntadas cierran todas las heridas.
  const porPlanos = !!taller.cierrePorPlanos
  const planoActivo: PlanoBlando = sutura.planoActivo ?? 'piel'
  const planosConHerida = porPlanos ? PLANOS_BLANDOS.filter((p) => (taller.heridas?.get(p)?.length ?? 0) > 0) : []
  const largosMm: Partial<Record<PlanoBlando, number>> = {}
  for (const p of planosConHerida) largosMm[p] = largoQueSeCierraMm(taller, taller.heridas?.get(p) ?? [], unidadesPorMm)
  const porPlano = porPlanos ? medirPorPlanos(puntosMedidos, milimetrosPorUnidad) : {}

  // Dónde caen los cruces, y no solo cuántos son (P-018 U2): con dos corchetes seguidos de menos, la cuenta seguía dando la
  // herida por cerrada. Lo que el drenaje cruza no se cose, y no se cuenta como abierto: es de donde el cierre de un clic
  // corre sus puntadas (`apartarDelDrenaje`, que las deja a `PESCA_MM + 1` del tubo).
  const delDrenaje = (plano?: PlanoBlando) =>
    (taller.drenaje?.cruces ?? []).filter((c) => !plano || c.plano === plano).map((c) => ({ incision: c.incision, t: c.t }))
  const queSeCierran = (lista: readonly HeridaEnCapa[]) => lista.map((h) => ({ incision: h.incision, largoMm: h.largo / unidadesPorMm }))
  const coberturas: Partial<Record<PlanoBlando, number | null>> = {}
  if (porPlanos) {
    const repartidos = repartirPorPlanos(puntosMedidos)
    for (const p of planosConHerida) {
      coberturas[p] = coberturaDeLaHerida(
        queSeCierran(taller.heridas?.get(p) ?? []),
        crucesConSitio(repartidos.get(p) ?? []),
        SEPARACION_IDEAL_POR_PLANO[p].max,
        delDrenaje(p),
        PESCA_MM + 1,
      )
    }
  }
  const cierres = porPlanos ? cierresPorPlano(porPlano, largosMm, sutura.tensiones, coberturas) : {}
  const cierreDeCada = porPlanos ? cierreDeCadaHerida(cierres, planosConHerida) : {}

  const cierreMaximoSinPlanos = porPlanos
    ? 0
    : cierreSegunDondeCaen(
        medida.cruces,
        largoMm,
        SEPARACION_IDEAL_MM.max,
        coberturaDeLaHerida(queSeCierran(heridas), crucesConSitio(puntosMedidos), SEPARACION_IDEAL_MM.max, delDrenaje(), PESCA_MM + 1),
      )
  const cierreMaximo = porPlanos ? (cierres[planoActivo]?.cierreMaximo ?? 0) : cierreMaximoSinPlanos
  const cierreSinPlanos = cierreMaximoSinPlanos * traccionDelHilo(sutura.tension)
  const cierre = porPlanos ? cierreDeTodoElCierre(cierreDeCada, planosConHerida) : cierreSinPlanos
  const cierreDeLaHeridaDe = (plano: PlanoBlando) => (porPlanos ? (cierreDeCada[plano] ?? 0) : cierreSinPlanos)
  const hayCierre = porPlanos ? Object.values(cierreDeCada).some((c) => c > 0) : cierreSinPlanos > 0

  if (heridas.length > 0) {
    if (hayCierre && !taller.aperturaAntesDeCoser) {
      taller.aperturaAntesDeCoser = new Map(heridas.map((h) => [h, { mas: h.mas, menos: h.menos, perfil: h.perfil }]))
    }
    const antes = taller.aperturaAntesDeCoser
    if (antes) {
      for (const [plano, lista] of taller.heridas ?? []) {
        const factor = 1 - cierreDeLaHeridaDe(plano)
        for (const h of lista) {
          const base = antes.get(h)
          if (!base) continue
          const perfil = base.perfil
          abrirCapa(
            h,
            base.mas * factor,
            base.menos * factor,
            perfil
              ? (t) => {
                  const o = perfil(t)
                  return { mas: o.mas * factor, menos: o.menos * factor }
                }
              : undefined,
            // El hilo cierra también lo que el tejido se había apartado solo (P-015): al 100 %, los labios se tocan.
            factor,
          )
        }
      }
      if (!hayCierre) taller.aperturaAntesDeCoser = undefined
      alHerir?.(estadoDeLasHeridas(taller, milimetrosPorUnidad))
    } else {
      // Sin nada cosido que la cierre, cada herida vuelve a lo que se retrae sola. Hace falta decirlo: un corte nuevo
      // quita las puntadas y olvida la base de antes, y la herida que estaba cosida se quedaría cerrada sin hilo.
      for (const h of heridas) if (h.tension !== 1) abrirCapa(h, h.mas, h.menos, h.perfil, 1)
    }
  }

  // Cada puntada se va con el labio al que está cosida: cuando la herida se cierra, el hilo la acompaña.
  for (const p of sutura.puntos) {
    if (!p.base || !p.ref) continue
    const ref = p.ref
    // La de su incisión (D-420): en una malla con varias, la primera es la de otra.
    const h =
      heridas.find((x) => x.malla.uuid === ref.malla && (ref.incision === undefined || x.incision === ref.incision)) ??
      heridas.find((x) => x.malla.uuid === ref.malla)
    if (!h) {
      p.punto = [...p.base]
      continue
    }
    const aqui = aperturaAqui(h, ref.t)
    const movimiento = (ref.lado > 0 ? aqui.mas - ref.mas0 : -(aqui.menos - ref.menos0)) * ref.peso
    p.punto = [p.base[0] + ref.dir[0] * movimiento, p.base[1] + ref.dir[1] * movimiento, p.base[2] + ref.dir[2] * movimiento]
  }

  const superficies = taller.raiz ? mallasVisibles(taller.raiz) : []
  // La piel, aparte: el hilo de la fascia no se apoya en ella, y cerrada encima lo tapa (D-434, `reconstruirHilo`).
  const pieles = new Set(superficies.filter((m) => taller.rolesAplicados.get(m.name) === 'piel'))
  reconstruirHilo(sutura, superficies, unidadesPorMm, taller.cajaDeLaPielAbultada ?? null, pieles)
  // Los reparos van con los cabos de su nudo, que el hilo acaba de rehacer (P-017 E15).
  posarLosReparos(taller)

  if (sutura.puntos.length === 0) {
    taller.decir?.('')
    avisar?.(null)
    taller.pedirDibujo?.()
    return
  }
  const ultima = sutura.puntos[sutura.puntos.length - 1]
  const ultimaSeparacionMm = ultima.nuevaLinea ? null : medida.separacionesMm[medida.separacionesMm.length - 1] ?? null
  const penultima = sutura.puntos[sutura.puntos.length - 2]
  const ultimaCruza = !!penultima && !ultima.nuevaLinea && ultima.lado !== 0 && penultima.lado !== 0 && ultima.lado !== penultima.lado
  const planoDeLaUltima: PlanoBlando = ultima.plano ?? 'piel'
  const texto =
    `Puntada ${sutura.puntos.length}` +
    (porPlanos ? ` en ${NOMBRE_DEL_PLANO[planoDeLaUltima].toLowerCase()}` : '') +
    (ultimaSeparacionMm !== null ? ` · ${ultimaSeparacionMm.toFixed(0)} mm de la anterior` : ' · empieza una línea') +
    (ultimaCruza ? ' · cruza la herida' : '') +
    // Por planos, lo cerrado del plano en que se cose y aparte lo de la herida entera: con solo esto último, la fascia recién
    // cerrada se leía «herida cerrada al 0 %», porque a la herida le faltaba la piel (P-013, pedido 16).
    (heridas.length > 0
      ? ` · tensión ${Math.round(sutura.tension * 100)} %` +
        (porPlanos
          ? ` · ${PLANO_CERRADO[planoActivo]} al ${Math.round((cierreDeCada[planoActivo] ?? 0) * 100)} % · herida entera al ${Math.round(cierre * 100)} %`
          : ` · herida cerrada al ${Math.round(cierre * 100)} %`)
      : '')
  taller.decir?.(texto)
  const planos = porPlanos ? resumirPorPlanos(porPlano, cierres, sutura.tensiones, planosConHerida, sutura.puntos, sutura.hilo) : undefined
  avisar?.({
    ...medida,
    // Con planos, lo bien espaciado se juzga con el rango de cada plano, no con el de la piel para todos.
    bienEspaciadas: planos ? planos.reduce((suma, p) => suma + p.bienEspaciadas, 0) : medida.bienEspaciadas,
    cierre,
    cierreMaximo,
    tension: sutura.tension,
    juicioDeLaTension:
      heridas.length > 0 && (!porPlanos || planosConHerida.includes(planoActivo))
        ? juicioDeLaTension({
            tension: sutura.tension,
            cruces: porPlanos ? (porPlano[planoActivo]?.cruces ?? 0) : medida.cruces,
            cierreMaximo,
            largoMm: porPlanos ? largosMm[planoActivo] : largoMm,
            tramoMm: porPlanos ? SEPARACION_IDEAL_POR_PLANO[planoActivo].max : undefined,
          })
        : null,
    ultimaSeparacionMm,
    juicio:
      juicio === 'ultima'
        ? porPlanos
          ? juicioDeLaPuntada(ultimaSeparacionMm, SEPARACION_IDEAL_POR_PLANO[planoDeLaUltima], NOMBRE_DEL_PLANO[planoDeLaUltima].toLowerCase())
          : juicioDeLaPuntada(ultimaSeparacionMm)
        : null,
    ultimaCruza,
    // Los hilos de todas las líneas, no el de la sutura (P-013, pedido 16): la fascia y la piel suelen llevar distintos.
    hilo: hilosDeLasPuntadas(sutura.puntos, sutura.hilo).join(' y ') || sutura.hilo.nombre,
    planos,
    planoActivo: porPlanos ? planoActivo : undefined,
    asistida: sutura.puntos.every((p) => p.asistida),
    punto: puntoComun(sutura.puntos),
    corchetes: sutura.puntos.every((p) => (p.hilo ?? sutura.hilo).tipo === 'corchete'),
    // Lo guardado antes de E15 no trae `cabos`: cortados, como se dibujaban.
    cabosPorCortar: cabosPorCortar(nudosDeLaSutura(sutura.puntos, sutura.hilo), new Map(sutura.puntos.map((p, i) => [i, p.cabos ?? 'cortado']))),
  })
  taller.pedirDibujo?.()
}

/**
 * Pone cada pinza de reparo en la punta de los cabos de su nudo, con el mango hacia fuera de la herida y algo levantado: cuelga
 * del hilo, no se apoya en la piel (P-017 E15). Suelta la de un nudo que ya no está —se deshizo la puntada, se quitó la sutura—
 * o cuyos cabos ya no están en reparo.
 */
function posarLosReparos(taller: Taller) {
  const reparos = taller.reparos
  if (!reparos || reparos.size === 0) return
  const sutura = taller.sutura
  for (const [clave, puesta] of reparos) {
    const nudo = sutura?.nudos?.get(clave)
    const punto = sutura?.puntos[clave]
    if (!nudo || !punto || punto.cabos !== 'reparo') {
      soltarInstrumento(puesta)
      reparos.delete(clave)
      continue
    }
    const fuera = nudo.fin.clone().sub(nudo.donde)
    if (fuera.lengthSq() < 1e-12) continue
    const normal = new THREE.Vector3(...punto.normal).normalize()
    posarEn(puesta.grupo, nudo.fin, fuera.normalize().multiplyScalar(0.7).addScaledVector(normal, 0.7).normalize())
  }
}

/** Lo puesto en la escena que no es del paciente: el rayo no lo toca y la radiografía no lo ve. */
function sinRayoNiRadiografia(o: THREE.Object3D) {
  o.traverse((x) => {
    x.userData.deInterfaz = true
    x.raycast = () => {}
  })
}

/**
 * Monta el portaagujas de la mesa en la aguja de la sutura de la mano (P-017 E15), o lo descuelga si en la mano no hay hilo. Lo
 * llaman los dos efectos que abren modelos —el de la mano y el del portaagujas—, porque cualquiera de los dos puede llegar
 * primero.
 */
function montarElPortaagujasEnLaMano(t: Taller, conHilo: boolean) {
  const p = t.portaagujasDeLaAguja
  if (!p) return
  if (!t.herramienta || !conHilo) {
    p.raiz.removeFromParent()
    return
  }
  if (montarElPortaagujas(t.herramienta.raiz, p.raiz)) t.pedirDibujo?.()
}

/** Cierra todas las heridas: cada malla recupera la geometría de antes del corte. */
function cerrarTodasLasHeridas(taller: Taller) {
  // Un músculo retraído vuelve a su sitio con todo lo demás (P-003 E10).
  soltarLasRetracciones(taller)
  // Los puntos de la disección eran de las heridas que se cierran.
  taller.diseccion = undefined
  // Y los que sangraban (P-017 E15), con las pinzas puestas en ellos.
  if (taller.sangrado) quitarElSangrado(taller.sangrado)
  taller.sangrado = undefined
  taller.avisoDelSangradoAlCerrar = undefined
  // El drenaje estaba en el lecho de esas heridas (P-017 E16).
  if (taller.drenaje) quitarElDrenaje(taller.drenaje)
  taller.drenaje = undefined
  taller.puntaDelDrenaje = undefined
  taller.corchetesDisparados = undefined
  // Un separador está puesto en una herida: sin ella no tiene dónde estar.
  for (const q of taller.separadores ?? []) soltarSeparador(q)
  taller.separadores = []
  taller.separadorEnLaMano = undefined
  taller.separadorActivo = null
  // De la última a la primera: cerrar una del medio obligaría a rehacer las que se hicieron después (P-003 E4).
  for (const h of [...todasLasHeridas(taller)].reverse()) cerrarCapa(h)
  taller.heridas?.clear()
  taller.cortes = []
  taller.ultimaHerida = undefined
  taller.ultimaIncision = undefined
  taller.ultimoGesto = undefined
  if (taller.trazo) taller.trazo.visible = true
}

function quitarAgujeros(taller: Taller) {
  for (const a of taller.agujeros ?? []) {
    a.removeFromParent()
    a.geometry.dispose()
    ;(a.material as THREE.Material).dispose()
  }
  if (taller.agujeros) taller.agujeros.length = 0
}

/**
 * El color del trazo, uno solo y que no se tira nunca (D-485). La línea se rehace con cada movimiento del ratón, y con ella
 * se rehacía también el material: al tirar el último que usa un efecto, three borra el efecto, y el movimiento siguiente lo
 * volvía a compilar. Una incisión de la pierna compilaba cuarenta veces el mismo, mientras se cortaba.
 */
const MATERIAL_DEL_TRAZO = new THREE.LineBasicMaterial({ color: 0xc0392b, depthTest: false })

/** Redibuja la línea del trazo sobre la superficie. */
function dibujarTrazo(taller: Taller) {
  const escena = taller.escena
  if (!escena) return

  if (taller.trazo) {
    escena.remove(taller.trazo)
    taller.trazo.geometry.dispose()
    taller.trazo = undefined
  }
  if (taller.puntosDelTrazo.length < 2) return

  const geometria = new THREE.BufferGeometry().setFromPoints(
    taller.puntosDelTrazo.map((p) => new THREE.Vector3(p.x, p.y, p.z)),
  )
  const linea = new THREE.Line(geometria, MATERIAL_DEL_TRAZO)
  // Se dibuja al final y sin comprobar profundidad: una incisión trazada sobre
  // la piel no debe desaparecer bajo el relieve del propio modelo.
  linea.renderOrder = 999
  linea.userData.deInterfaz = true
  escena.add(linea)
  taller.trazo = linea
}

/**
 * El archivo del modelo, bajado una vez por página (P-009). «Repetir este paso», «Deshacer» y «Seguir donde lo dejó»
 * vuelven a montar el lienzo para que devuelva lo guardado como en una recarga, y cada montaje volvía a pedir el
 * archivo entero —decenas de MB— para el mismo modelo. Se guarda el último y se lee de nuevo desde una copia: el
 * modelo tiene que salir nuevo en cada montaje, porque lo cortado se hace sobre sus mallas, y lo único que se comparte
 * son los bytes. Uno solo: una página abre un modelo.
 */
let archivoDelModelo: { url: string; datos: Promise<ArrayBuffer> } | null = null

function cargarElArchivo(
  cargador: GLTFLoader,
  url: string,
  alCargar: (gltf: GLTF) => void,
  alFallar: (error: unknown) => void,
) {
  let archivo = archivoDelModelo
  if (!archivo || archivo.url !== url) {
    const datos = fetch(url).then((respuesta) => {
      if (!respuesta.ok) throw new Error(`El servidor respondió ${respuesta.status}.`)
      return respuesta.arrayBuffer()
    })
    archivo = { url, datos }
    archivoDelModelo = archivo
    // Un fallo no se guarda: el montaje siguiente lo vuelve a pedir.
    datos.catch(() => {
      if (archivoDelModelo?.datos === datos) archivoDelModelo = null
    })
  }
  archivo.datos.then((datos) => {
    try {
      cargador.parse(datos.slice(0), THREE.LoaderUtils.extractUrlBase(url), alCargar, alFallar)
    } catch (error) {
      alFallar(error)
    }
  }, alFallar)
}

/**
 * Lleva la cámara al encuadre de un paso (P-009) en 450 ms: el punto mirado, la dirección, la distancia y el arriba a
 * la vez. De golpe, el residente perdía de dónde venía y cada paso parecía otro modelo; más largo, estorba a quien ya
 * sabe el camino. La dirección gira por el arco corto y no se interpola en línea recta: entre dos vistas casi opuestas
 * la recta pasa por dentro del modelo.
 *
 * El arriba se le dice a `OrbitControls` en cada cuadro (`sincronizarElArriba`), porque el bucle de dibujo llama a
 * `controles.update()` en todos: con el arriba viejo, ese `update` recolocaba la cámara en el sistema de antes y la
 * vista daba un salto al terminar. Si llega otra orden mientras tanto, esta se para (`turnoDeLaCamara`).
 */
function llevarLaCamaraAlEncuadre(
  t: { camara?: THREE.PerspectiveCamera; controles?: OrbitControls; pedirDibujo?: () => void; turnoDeLaCamara?: number },
  e: EncuadreDelPaso,
  ms = 450,
) {
  const { camara, controles } = t
  if (!camara || !controles) return
  const c0 = controles.target.clone()
  const c1 = new THREE.Vector3(...e.centro)
  const r0 = camara.position.distanceTo(c0)
  const d0 = r0 > 1e-9 ? camara.position.clone().sub(c0).divideScalar(r0) : new THREE.Vector3(...e.direccion)
  const giro = new THREE.Quaternion().setFromUnitVectors(d0, new THREE.Vector3(...e.direccion))
  const a0 = camara.up.clone().normalize()
  const a1 = new THREE.Vector3(...e.arriba)
  const turno = (t.turnoDeLaCamara ?? 0) + 1
  t.turnoDeLaCamara = turno
  const inicio = performance.now()
  const parcial = new THREE.Quaternion()
  const cuadro = (ahora: number) => {
    if (t.turnoDeLaCamara !== turno) return
    const k = Math.min(1, (ahora - inicio) / ms)
    if (k >= 1) {
      ponerLaPose(camara, controles, c1, e.distancia, { direccion: e.direccion, arriba: e.arriba })
      t.pedirDibujo?.()
      return
    }
    const suave = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
    parcial.identity().slerp(giro, suave)
    controles.target.lerpVectors(c0, c1, suave)
    camara.position
      .copy(d0)
      .applyQuaternion(parcial)
      .multiplyScalar(r0 + (e.distancia - r0) * suave)
      .add(controles.target)
    camara.up.lerpVectors(a0, a1, suave)
    if (camara.up.lengthSq() < 1e-8) camara.up.copy(a1)
    camara.up.normalize()
    camara.lookAt(controles.target)
    sincronizarElArriba(controles, camara)
    t.pedirDibujo?.()
    requestAnimationFrame(cuadro)
  }
  requestAnimationFrame(cuadro)
}

/**
 * Encuadra lo que esté visible, mirando con la pose dada (por omisión, la de siempre: de frente con un poco de
 * sesgo y el eje Y hacia arriba).
 */
function encuadrarVisible(taller: Taller, pose: PoseDeLaVista = POSE_AL_CARGAR) {
  const { camara, controles } = taller
  const encuadre = encuadreDeLoVisible(taller)
  if (!encuadre || !camara || !controles) return
  ponerLaPose(camara, controles, encuadre.centro, encuadre.distancia, pose)
  taller.pedirDibujo?.()
}

/**
 * La pose con que se encuadra: la de la posición elegida con los botones o, sin ninguna, la de siempre. Con el
 * paciente boca abajo en el colchón «la de siempre» es su espejo —la misma, vista desde la espalda—: de frente se
 * le miraría a través del colchón.
 */
function poseDeEncuadre(taller: Taller, eje: EjeDelHueso): PoseDeLaVista {
  if (taller.posicion) return poseDeLaPosicion(taller.posicion, eje)
  if (taller.campo?.decubito() !== 'prono') return POSE_AL_CARGAR
  const [x, y, z] = POSE_AL_CARGAR.direccion
  return { direccion: [-x, y, -z], arriba: POSE_AL_CARGAR.arriba }
}

/** A dónde hay que mirar, y desde qué distancia, para que quepa lo que esté visible del modelo. */
function encuadreDeLoVisible(taller: Taller): { centro: THREE.Vector3; distancia: number } | null {
  const { raiz, camara } = taller
  if (!raiz || !camara) return null

  // Las matrices del mundo se ponen al día antes de medir. `expandByObject` solo
  // actualiza la del propio objeto, no la de sus padres, y justo al cargar la
  // raíz se acaba de mover para centrar el modelo sin que se haya dibujado
  // nada: la caja salía en las coordenadas del archivo y la cámara apuntaba al
  // vacío. Con un modelo ya centrado en su archivo no se nota, porque ese
  // movimiento es cero; con uno exportado en su sitio del cuerpo —la mano del
  // atlas, a 85 cm del origen— el lienzo nacía en blanco hasta pulsar
  // «Encuadrar».
  raiz.updateMatrixWorld(true)
  const caja = new THREE.Box3()
  raiz.traverse((objeto) => {
    if ((objeto as THREE.Mesh).isMesh && objeto.visible) caja.expandByObject(objeto)
  })
  if (caja.isEmpty()) return null

  const centro = caja.getCenter(new THREE.Vector3())
  const tamano = caja.getSize(new THREE.Vector3())
  const radio = Math.max(tamano.x, tamano.y, tamano.z) / 2 || 0.1
  return { centro, distancia: (radio / Math.tan((camara.fov * Math.PI) / 360)) * 1.7 }
}

/**
 * Suelta el material y, antes, sus texturas.
 *
 * Las texturas hay que recorrerlas a mano porque `Material.dispose()` de three
 * no las toca: su cuerpo entero es un `dispatchEvent({ type: 'dispose' })`, que
 * sirve para soltar el programa compilado y nada más. `renderer.dispose()`
 * tampoco llama a `deleteTexture`. Sin esto, la memoria de vídeo de cada modelo
 * se queda ocupada hasta que el navegador recoja el contexto, y un modelo con
 * piel y músculo texturizados son decenas de megabytes por caso: el residente
 * que recorre seis acaba con la consola en negro a media práctica.
 *
 * Se miran todas las propiedades y no una lista de mapas conocidos (`map`,
 * `normalMap`, `roughnessMap`…) porque la lista depende del tipo de material y
 * de la versión de three, y la que se quede fuera no dará ningún error: se
 * notará como lentitud sin causa visible varios casos después.
 */
export function liberarMaterial(material: THREE.Material) {
  for (const valor of Object.values(material) as unknown[]) {
    const textura = valor as THREE.Texture | null
    if (textura?.isTexture) textura.dispose()
  }
  material.dispose()
}

function liberar(escena: THREE.Scene) {
  escena.traverse((objeto) => {
    const malla = objeto as THREE.Mesh
    if (!malla.isMesh) return
    malla.geometry?.dispose()
    const material = malla.material
    if (Array.isArray(material)) material.forEach(liberarMaterial)
    else if (material) liberarMaterial(material)
  })
  void EJES
}
