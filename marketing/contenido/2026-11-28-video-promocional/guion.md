# Video promocional · «Opera antes de operar»

> **Superado** por `../2026-11-28-video-promocional-2/` (D-472): la misma idea con la cirugía entera del V1, el recorrido por la página grabado y en los dos formatos. Este queda como referencia.

Guion del primer video de TraumaHub, hecho con la skill de marketing
(`copy-y-contenido.md` §12) sobre `marketing/CONTEXTO.md`. Pedido del dueño
(2026-11-28): presentar el proyecto con énfasis en la simulación y en que todo
está en un solo lugar; alto impacto y **sin audio**, porque la música la pone
él después.

## Brief

- **Persona**: el residente y el jefe de programa a la vez, en Instagram y
  LinkedIn. El residente decide si lo quiere; el jefe de programa, si lo
  cotiza. El video le habla al primero y cierra para el segundo.
- **Etapa**: descubre. Es la primera vez que ve TraumaHub.
- **Lo que debe pensar al terminar**: «puedo ensayar la cirugía antes de
  hacerla, y el estudio, el examen y la técnica están en el mismo sitio».
- **Objeción**: «otro video de anatomía en 3D». Se contesta mostrando que el
  simulador **opera**: incide, separa, fija y mira con fluoroscopia.
- **Prueba**: solo tomas reales de la plataforma, grabadas en una copia local
  de la base de pruebas. Nada renderizado aparte, nada que la plataforma no
  haga.
- **Formato**: vertical 1080 × 1920, 30 cuadros por segundo, unos 31 s, H.264,
  sin pista de audio. Sirve para Reels, historias y LinkedIn en el teléfono.

## Reglas que el guion respeta (CONTEXTO §7)

- Sin cifras de usuarios, testimonios, logos de hospitales ni promesas
  clínicas. «Ningún paciente corre riesgo» es la frase de la portada, y dice lo
  que es: se practica sobre un modelo.
- **Cuatro módulos clínicos, no cinco**: la portada en vivo marca «Interpreta ·
  Módulo 05» como «Próximamente», y el video dice lo mismo.
- La única cifra prevista era la del atlas («más de 2.200 piezas
  anatómicas»), que sale de BodyParts3D (2.231 de origen, README) y se decía
  por debajo a propósito porque la portada la cuenta en vivo. En el montaje se
  cambió por lo que muestra la toma, y el video quedó sin cifras (ver «Cómo
  quedó»).
- Crédito de la anatomía al final: «Anatomía: BodyParts3D · CC BY 4.0».
- Los textos en pantalla, de tú, como la portada.

## Ritmo para la música

Los cortes caen en una rejilla de **120 pulsos por minuto** (un pulso cada
0,5 s, un compás cada 2 s). Una pista a 120 BPM, o a 60 o 240, calza sin mover
nada; con otro tempo, el corte que más importa es el de 0:12, donde entra
«Opera antes de operar».

## Escenas

| # | Tiempo | Imagen (toma real) | Texto en pantalla | Movimiento |
|---|---|---|---|---|
| 1 | 0:00–0:02 | El bisturí traza la incisión sobre la piel, muy cerca | «Antes del pabellón,» · luego «ensáyala.» en cian | Entra de golpe, sin fundido; el texto palabra a palabra |
| 2 | 0:02–0:04 | Los separadores abren la herida | «Plano por plano.» | Acercamiento lento sobre la toma |
| 3 | 0:04–0:06 | El cuerpo por capas: piel, músculo, hueso | «Mira lo que hay debajo.» | Cambio de capa en cada pulso |
| 4 | 0:06–0:08 | La fluoroscopia en dos proyecciones | «Comprueba con fluoroscopia.» | Destello blanco al cambiar de proyección |
| 5 | 0:08–0:10 | El implante en su sitio | «Fija.» | Golpe de escala en la palabra |
| 6 | 0:10–0:12 | El aviso del simulador cuando algo sale mal | «Equivócate aquí.» · «Ningún paciente corre riesgo.» | La palabra «aquí» subrayada |
| 7 | 0:12–0:13 | Fondo tinta | «Opera antes de operar.» | Corte seco: es el golpe del video |
| 8 | 0:13–0:15 | Módulo 01: el atlas y la biblioteca | «01 · Estudia» · «Más de 2.200 piezas anatómicas, capa por capa» | Barra del color del módulo |
| 9 | 0:15–0:17 | Módulo 02: una maniobra con su video | «02 · Examina» · «Qué buscar y qué significa» | Igual |
| 10 | 0:17–0:19 | Módulo 03: el paso a paso de la técnica | «03 · Técnica AO» · «Cada gesto, con su porqué» | Igual |
| 11 | 0:19–0:21 | Módulo 04: el simulador | «04 · Opera» · «Opera antes de operar» | Igual |
| 12 | 0:21–0:22 | Módulo 05, en gris | «05 · Interpreta · próximamente» | Más pequeño y breve: no se promete |
| 13 | 0:22–0:25 | Las cuatro tomas juntas en mosaico | «Del estudio al pabellón.» · «Todo en un solo lugar.» | El mosaico se arma pulso a pulso |
| 14 | 0:25–0:27 | Fondo tinta | «En español.» · «En el navegador.» · «Sin instalar nada.» | Una frase por pulso |
| 15 | 0:27–0:31 | Logo de TraumaHub | «Ensaya la cirugía antes de entrar al pabellón.» · «traumahub.cl» · «Cotiza para tu programa» · al pie, «Anatomía: BodyParts3D · CC BY 4.0» | El logo entra, el resto se queda quieto hasta el final |

## Paleta y letra

De `estilos.css`, la misma de la portada: fondo `--tinta #0c1a38`, acento
`--cian #1e9fe0`, `--marca #12509e`, texto `--papel #eef1f7`, y el color de cada
módulo (`--mod-1` a `--mod-5`) en su barra. Letra Inter, en negrita para los
golpes y regular para las bajadas.

## Cómo quedó

`traumahub-promo-vertical.mp4`: 1080 × 1920, 30 cuadros por segundo, 31,0 s,
H.264, 11,4 MB, **sin pista de audio**. `portada-del-video.jpg` es el cuadro
420 (0:14), para la portada del Reel.

Lo que cambió respecto de la tabla de escenas, y por qué:

- **Escena 3**: las capas se apagan una a una, piel, fascia y músculo, en cada
  pulso, hasta dejar la tibia y el peroné.
- **Escena 5, «Fija.»**: es una placa LCP recta de 3,5 mm y 8 agujeros, con
  tres tornillos perforados, medidos y atornillados en el simulador, y tres
  agujeros perforados sin tornillo. El caso grabado (el 2833, de la copia local
  de pruebas) pide un tornillo de compresión, no una placa; la placa se lee
  mejor en dos segundos. **Es lo primero que tiene que validar el
  traumatólogo.**
- **Escena 6**: el aviso es uno real de la consola, «La broca entró por la piel
  cerrada, sin camisa…», que salió al perforar con la piel apagada.
- **Escena 8, 01 · Estudia**: la bajada es «Fichas por segmento, del
  diagnóstico al manejo», y no la cifra del atlas, porque la toma es la
  biblioteca y la bajada dice lo que se ve. Con eso el video no lleva ninguna
  cifra.
- **Escena 9, 02 · Examina**: la maniobra es el video de Lachman de la portada
  (`public/portada/maniobra-lachman.mp4`).
- **Escena 11, 04 · Opera**: «Incide, separa, fija y comprueba», sobre la
  consola entera, en lugar de repetir «Opera antes de operar», que ya es el
  golpe de 0:12.
- **Las tomas de los módulos 01 a 03** salen de la base de pruebas, con
  contenido de demostración. De la imagen se quitaron el aviso «Material de
  demostración…» y las etiquetas «prueba»; el contenido sigue siendo el de
  demostración, aunque no se alcanza a leer.

### Cómo se hizo

- **La plataforma**, en un árbol de trabajo aparte, con una copia local de la
  base de pruebas, nunca la de desarrollo ni la de un servidor.
- **Las tomas**, con Edge sin cabeza controlado por Playwright (CDP). La
  consola se lleva a pantalla completa con una hoja de estilo inyectada (la
  clase `toma` de `fuentes/grabar/utiles.mjs`), y la ventana se pone de
  1080 × 1920: three.js dibuja el lienzo ya en vertical, sin recortar. Cada
  gesto se graba cuadro a cuadro: un paso del ratón, dos cuadros de animación
  y la captura.
- **Las capturas de la interfaz a 2×**, con `Page.captureScreenshot` de CDP:
  la captura de Playwright no hace caso de la densidad que se fija por CDP.
- **El montaje** es `fuentes/montaje/video.html`: `window.pintar(f)` dibuja el
  cuadro `f` de los 930, sobre la rejilla de 120 pulsos (15 cuadros por pulso),
  y `fuentes/grabar/montar.mjs` los saca uno por uno.
- **El video**, con ffmpeg:

  ```bash
  ffmpeg -framerate 30 -i cuadros/%04d.png -vf scale=1080:1920:flags=lanczos \
    -c:v libx264 -crf 18 -pix_fmt yuv420p -movflags +faststart -an \
    traumahub-promo-vertical.mp4
  ```

  El `scale` está porque Edge dibuja el montaje al doble (2160 × 3840).

Las tomas (unos 170 MB) no se guardaron en el repositorio; los guiones que las
graban, sí, en `fuentes/grabar/`. Se corren con `node cdp.mjs <guion>.mjs` desde
la carpeta de trabajo (`CARPETA`), con la plataforma en `BASE`. Para cambiar un
texto basta editar `video.html` y volver a sacar los cuadros, siempre que se
tengan las tomas.

## Antes de publicarlo

1. **El traumatólogo lo mira** (CONTEXTO §7, regla 10): que las tomas del
   simulador muestren un gesto correcto y que ningún texto diga de más. Sobre
   todo la placa de «Fija.» (ver «Cómo quedó»).
2. **Las tomas de los módulos 01 a 03**: si producción ya tiene fichas, maniobras
   y técnicas revisadas, conviene volver a grabarlas con ellas.
3. **La cuenta de Instagram** está «por definir» (Huecos del contexto).
4. **El enlace**: `traumahub.cl` lleva a la portada, que hoy no se indexa pero
   se abre igual. Umami no guarda de dónde viene la visita (sin UTM), así que
   conviene preguntar en la cotización cómo llegaron.
5. **La música** la pone el dueño; si usa una pista con derechos, que la
   licencia cubra redes sociales. Si no va a 120 BPM, el corte que hay que
   cuidar es el de 0:12.
6. **El texto del Reel** está en `../2026-11-28-instagram/textos.md`.

## Qué se mide

Visitas a la portada en las dos semanas siguientes a publicarlo (Umami,
«Monitoreo»), cotizaciones y solicitudes de cuenta en esas mismas semanas, y
en Instagram reproducciones completas y guardados. Se anota en
`marketing/TABLERO.md`, en «Métricas por mes».
