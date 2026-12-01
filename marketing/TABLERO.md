# Tablero de marketing

El estado del marketing de TraumaHub en un solo sitio, para que la sesión
siguiente sepa qué se decidió, qué está en curso y qué se midió sin la
conversación que lo hizo. Lo mantiene la skill de marketing; el contexto del
producto está en `CONTEXTO.md`, al lado.

Las decisiones van además a `BITACORA.md`, como todas: aquí se enlaza su número.

---

## Objetivo vigente

*Sin fijar.* Candidato, según D-258: tener residentes de un programa usando el
simulador, que es el dato que pedirán una sociedad científica o un
inversionista. Falta la métrica, el valor de hoy y la fecha.

## Decisiones pendientes del dueño

Ordenadas por lo que desbloquean:

| # | Decisión | Desbloquea | Dónde se explica |
|---|---|---|---|
| 1 | Abrir la portada y `/planes` a los buscadores (propuesta D-474), y qué rastreadores de IA entran | Todo el SEO y el GEO | `seo/2026-11-29-visibilidad-en-buscadores.md` §5 |
| 2 | Corregir las promesas sin respaldo de `/planes` y la portada | Que lo que se diga se pueda sostener | `CONTEXTO.md` §10 |
| 3 | Unidad de cobro, precios de lista y condiciones del piloto. Hay una propuesta: por programa en tramos, de $1.150.000 a $2.490.000 netos al año; residente individual $89.000 al año, solo cuando haya contenido y cobro; piloto de 30 días; programa fundador | Cotizaciones con cifra, material de ventas | `estrategia/2026-11-29-precios.md` |
| 4 | Recoger la fuente de cada cotización (UTM o «¿cómo nos conociste?») | Saber qué canal funciona | Skill, `cro-y-ads.md` §7 y §10 |
| 5 | Tú o usted | Coherencia de toda pieza | `CONTEXTO.md` §6 |
| 6 | Redes: cuáles y con qué cuenta | El calendario de contenido | Skill, `copy-y-contenido.md` §9 |

## En curso

| Iniciativa | Persona | Etapa | Responsable | Estado | Próximo paso |
|---|---|---|---|---|---|
| Video promocional 3 (144 s, horizontal, sin audio) | Residente y jefe de programa | Descubre | Dueño | Hecho, sin música ni revisar | Que el traumatólogo lo revise con la lista de `contenido/2026-12-01-video-promocional-3/guion.md` («Antes de publicarlo»); decidir qué hacer con que el caso 2837 no esté en producción y con el recorrido por la página, que enseña la ficha y la técnica de la tibia; música (D-476) |
| Video promocional 2 (87 s; vertical y horizontal) | Residente y jefe de programa | Descubre | Dueño | El horizontal, superado por el promocional 3 (D-476) | El vertical sigue con la placa en la diáfisis de tibia (caso 2833), que el traumatólogo pidió evitar el 2026-11-30: rehacerlo con el peroné o no publicarlo (D-472, D-476) |
| Segunda tanda de Instagram | Residente; las 04 y 06, jefe de programa | Descubre | Dueño | Hecha, sin publicar | Varias láminas y el Reel son de la placa en la diáfisis de tibia, que el traumatólogo pidió evitar (D-476): cambiarlas antes. Después, abrir la cuenta (decisión 6), revisión del traumatólogo y publicar según el calendario de `contenido/2026-11-28-instagram-2/textos.md` (D-472) |
| ~~Video promocional~~ y ~~primera tanda de Instagram~~ | | | | Superados por los dos de arriba (D-472) | Ninguno: quedan en su carpeta como referencia |
| Video «Equivócate aquí» (general 65 s y LinkedIn 73 s; solo horizontal) | Residente; en LinkedIn, jefe de programa | Descubre y considera | Dueño | Hecho, sin música ni revisar | Es la placa en la diáfisis de tibia (caso 2833), que el traumatólogo pidió evitar el 2026-11-30 (D-476): decidir si se rehace con el peroné. Además, que el traumatólogo revise los tres errores y sus «así sí»; decidir qué hacer con que el caso 2833 no esté en producción y si se nombra el piloto en público (D-407); música; publicar el corte LinkedIn con el texto de `guion.md` (D-473) |
| Estudio de precios | Jefe de programa; residente | Considera y decide | Dueño | Propuesta escrita, sin decidir | Decisión 3; cinco entrevistas con jefes de programa antes de la primera cotización con cifra (§8 del estudio) |
| Visibilidad en Google y en los asistentes de IA | Jefe de programa y residente | Descubre | Dueño (decidir, Search Console, Cloudflare); Claude (código) | Bloque A desplegado en producción el 2026-12-01 (D-474, P-019 E5) y verificado por fuera: `/` y `/planes` abiertas | Search Console (registro TXT en Cloudflare, mapa, pedir indexación) y mirar «Bloquear bots de IA» / Bot Fight Mode, de a un paso, con el dueño. Ojo: «biblioteca clínica revisada» ya es indexable, y la auditoría de expertos debe respaldarlo (`seo/2026-11-29-visibilidad-en-buscadores.md`) |
| Videos de la cirugía (V1 78 s, V2 20 s, V3 37 s; vertical y horizontal) | Residente y jefe de programa | Descubre y considera | Dueño | Hechos, sin música ni revisar | Son la placa en la diáfisis de tibia, que el traumatólogo pidió evitar el 2026-11-30 (D-476): rehacerlos con el peroné o no publicarlos. Si se publican, que el traumatólogo revise la técnica (placa de compresión en una oblicua, ver `guion.md`); música; publicar según `textos.md` (D-471) |

## Experimentos

Plantilla en la skill (`cro-y-ads.md` §6). Uno por bloque, con su resultado al
cerrar.

## Métricas por mes

| Mes | Visitas a la portada | A `/planes` | Cotizaciones | Solicitudes de cuenta | Cuentas activas | Notas |
|---|---|---|---|---|---|---|

## Presencia en asistentes de IA

Preguntas fijas en `seo-y-geo.md` §8. Una fila por mes y asistente.

| Mes | Asistente | Pregunta | ¿Aparece? | Frase o fuente citada |
|---|---|---|---|---|
| 2026-11 | Buscador web (no Google directo) | «traumahub» | No | Ninguna: el sitio entero va con `noindex` (punto de partida, antes de D-474) |

## Prospección

Solo el recuento: la lista con nombres vive fuera del repositorio
(`ventas-y-retencion.md` §3).

| Fecha | Programas en la lista | Contactados | En conversación | Demo | Piloto |
|---|---|---|---|---|---|

## Hecho

Lo terminado, con su fecha y su entrada de la bitácora si la tuvo.

- 2026-11-28 · Skill de marketing y este tablero (D-470).
- 2026-11-28 · Video promocional de 31 s, vertical y sin audio
  (`contenido/2026-11-28-video-promocional/`), y la primera tanda de Instagram:
  el Reel, cinco publicaciones y un carrusel (`contenido/2026-11-28-instagram/`).
  Están hechos pero no publicados: ver «En curso» (D-470).
- 2026-11-28 · Tres videos de la cirugía entera del caso 2833, cada uno en
  vertical y en horizontal: «La cirugía, entera» (78 s), «Antes y después»
  (20 s) y «Cada gesto, medido» (37 s), con sus textos para Instagram y
  LinkedIn (`contenido/2026-11-28-videos-cirugia/`). Sin publicar (D-471).
- 2026-11-28 · Video promocional 2, de 87 s, en vertical y en horizontal. Es
  la cirugía del V1 con el recorrido por la página y las capas que se quitan
  con un barrido (`contenido/2026-11-28-video-promocional-2/`). Lo acompaña la
  segunda tanda de Instagram, con trece láminas y el Reel
  (`contenido/2026-11-28-instagram-2/`). Los dos reemplazan a los de D-470. Sin
  publicar (D-472).
- 2026-11-29 · Estudio de precios con datos de mercado y de la competencia
  (`estrategia/2026-11-29-precios.md`), y el guion del video «Equivócate
  aquí» (`contenido/2026-11-28-video-equivocate-aqui/`). Los dos son
  propuestas para el dueño.
- 2026-11-29 · Video «Equivócate aquí», solo en horizontal: tres errores de
  una primera placa, cada uno con lo que dijo la consola y su «así sí» con la
  misma cámara. Hay un corte general (65 s) y otro para LinkedIn (73 s), con
  el panel «Dónde se equivocan más» rotulado «Datos de prueba»
  (`contenido/2026-11-28-video-equivocate-aqui/`). Sin publicar (D-473).
- 2026-11-29 · Auditoría de buscadores y plan de visibilidad en Google y en la
  IA, separado entre lo que hace el dueño y lo que se hace en el código
  (`seo/2026-11-29-visibilidad-en-buscadores.md`). Es una propuesta: D-474 sin
  decidir.
- 2026-12-01 · Video promocional 3, de 144 s, en horizontal y sin audio. Es la
  edición del dueño del 2026-11-30 con la cirugía rehecha tras la revisión del
  traumatólogo: una fractura oblicua del peroné distal con tracción y placa de
  neutralización, y el cierre por planos. Las fotos de «Cada disparo» e
  «Informe» son de esa cirugía
  (`contenido/2026-12-01-video-promocional-3/`). Supera al horizontal del
  promocional 2. Sin publicar ni revisar (D-476).
