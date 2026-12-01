# Visibilidad en Google y en los asistentes de IA

*2026-11-29 · Persona: jefe de programa (quien compra) y residente (quien
busca) · Etapa: descubre · Canal: Google, Bing y los asistentes de IA ·
Después: que llegue a la portada y pida una cotización.*

## En una frase

Hoy Google no puede mostrar TraumaHub, porque el sitio entero le pide que no lo
indexe, y lo hace por tres lados. Si alguien busca «traumahub», no aparece el
sitio (comprobado el 2026-11-29). Ninguna otra mejora se nota mientras eso siga
así, así que la primera decisión es abrir la portada y `/planes`, y solo esas
dos.

La oportunidad es real. Buscando «simulador quirúrgico traumatología residentes
plataforma en español» aparecen estudios, cursos y simuladores en inglés
(Precision OS, VirtaMed, Osso VR). No aparece ningún producto en español hecho
para residentes de traumatología. Ese hueco es el que TraumaHub puede ocupar
en Google y en las respuestas de la IA.

---

## 1. Lo que encontré

Comprobado en el sitio en marcha (`curl` a `https://traumahub.cl`) y en el
código, el 2026-11-29.

| # | Hallazgo | Gravedad | Evidencia | Arreglo | Tipo |
|---|---|---|---|---|---|
| 1 | Todo el sitio está cerrado a los buscadores, por tres lados | **Alta** | `x-robots-tag: noindex, nofollow` en la respuesta de `/` y de `/planes`; `<meta name="robots" content="noindex, nofollow">` (`src/app/(frontend)/layout.tsx`, D-020); `robots.txt` con `Disallow: /` (`public/robots.txt`); la cabecera, en `next.config.mjs:209` | Abrir `/` y `/planes` en los tres sitios a la vez y dejar cerrado todo lo demás (§3, bloque A) | Código |
| 2 | Google no tiene nada de TraumaHub | **Alta** | Al buscar «traumahub» solo salen centros de trauma y revistas, ninguno es el sitio | Es la consecuencia del 1. Después de abrir, hay que dar de alta el sitio en Search Console | Configuración (tú) |
| 3 | La pestaña y el resultado de Google de la portada no llevan la marca | Alta, una vez abierto | `<title>Plataforma docente de traumatología</title>` en `/` | Un título con la marca y la promesa (§4) | Código: el título no está en «Medios de la página» |
| 4 | La descripción es la misma en todas las páginas, y es genérica | Media | Sale idéntica en `/` y en `/planes`: «Estudio, exploración física, técnica quirúrgica y lectura de imágenes.» | Una descripción para cada página (§4) | Código |
| 5 | No hay mapa del sitio | Media | `/sitemap.xml` devuelve 404 | `src/app/sitemap.ts` con las dos URL públicas | Código |
| 6 | No hay `metadataBase` ni canónica | Media | No hay `<link rel="canonical">` en el HTML servido | `metadataBase: https://traumahub.cl` y una canónica en `/` y en `/planes` | Código |
| 7 | No hay Open Graph ni imagen para compartir | Media | No hay ninguna etiqueta `og:` en el HTML. El enlace del post de LinkedIn de «Equivócate aquí» saldría sin imagen ni título | Open Graph y la tarjeta de X, con una imagen de 1200 × 630 | Código y una imagen |
| 8 | No hay datos estructurados | Media | No hay ningún `application/ld+json` | `Organization`, `WebSite`, `SoftwareApplication` (sin precio) y `FAQPage` con las cuatro preguntas que ya están en la portada | Código |
| 9 | El servidor de pruebas y los subdominios de las instituciones tienen que seguir cerrados | Alta, como riesgo | Comparten el mismo código. Si la apertura no depende del nombre del servidor, se abren también ved y `*.traumahub.cl` | Que solo se abra cuando el nombre es exactamente `traumahub.cl`, con una prueba que lo compruebe | Código |
| 10 | `/admin-panel` sin sesión responde 200 | Baja | `curl` devuelve 200 con el título de la plataforma | Que siga con `noindex` y además fuera del rastreo en `robots` | Código |
| 11 | La empresa aparece escrita de dos formas | Baja | «Chesscore» en el texto de «Sobre nosotros» y «ChessCore» en el texto alternativo del logo. La IA cruza nombres, y dos formas pesan como dos entidades | Elegir una forma | Texto, en el panel, y código para el texto alternativo |
| 12 | La portada promete cosas que todavía no están | Media, porque una vez indexado es lo que la IA va a repetir | La bajada habla de «una biblioteca clínica revisada» y hay casi ninguna ficha publicada; las promesas de `/planes` sin respaldo (`CONTEXTO.md` §10) | Corregirlo antes de abrir (decisión 2 del tablero) | Texto, en el panel |

**Lo que ya está bien:**

- `<html lang="es">`.
- Un solo `h1` con la promesa («Ensaya la cirugía antes de entrar al
  pabellón.») y un `h2` por capítulo.
- Las preguntas frecuentes salen en el HTML que entrega el servidor, sin
  esperar a JavaScript, así que un rastreador las lee.
- Las fotos de la portada tienen un texto alternativo que describe lo que se ve.
- HTTPS con HSTS.
- Lo privado no tiene contenido sin sesión: `/api/usuarios/me` da 403 y
  `/pabellon` da 404.

---

## 2. Lo que haces tú

En orden. Lo de Cloudflare y el DNS lo hacemos juntos, de a un paso: te
explico cada paso y no se toca nada sin tu OK.

1. **Decidir la apertura** (propuesta D-474, §5). Responder «sí, abre `/` y
   `/planes`» basta para que haga el bloque A.
2. **Decidir qué rastreadores de IA dejas entrar** en esas dos páginas.
   - Mi recomendación es dejarlos entrar a todos. Ahí no hay nada clínico, solo
     la presentación del producto, y lo que buscamos es que se sepa qué es
     TraumaHub.
   - Si prefieres un término medio, se separan en dos grupos y se deja entrar
     solo al primero:
     - los que buscan para responder en el momento: `OAI-SearchBot` y
       `ChatGPT-User`, `Claude-SearchBot`, `PerplexityBot`;
     - los que recogen texto para entrenar modelos: `GPTBot`, `ClaudeBot` y
       `Google-Extended`.
3. **Corregir antes las promesas sin respaldo** (decisión 2). Una vez indexada,
   la bajada es la frase que Google y la IA van a citar. Si quieres, te llevo la
   tabla para «Medios de la página».
4. **Revisar Cloudflare conmigo, de a un paso.** Hay que mirar tres cosas sin
   cambiar nada:
   - si está encendido «Bloquear bots de IA» o «Bot Fight Mode»;
   - si está activo el `robots.txt` gestionado por Cloudflare (hoy se sirve el
     nuestro, así que parece que no);
   - si alguna regla del WAF desafía a Googlebot.

   Lo que haya que cambiar te lo propongo después, con lo que implica.
5. **Search Console**, cuando el bloque A ya esté desplegado:
   - crear la propiedad de dominio `traumahub.cl`;
   - verificarla con el registro TXT en el DNS de Cloudflare (paso a paso,
     juntos);
   - enviar `https://traumahub.cl/sitemap.xml`;
   - pedir la indexación de `/` y de `/planes`.

   Desde Search Console se importa el sitio a **Bing Webmaster Tools** en dos
   clics. Copilot responde con el índice de Bing, y otros asistentes también lo
   usan en parte.
6. **La misma frase en todos lados.** En el perfil de empresa de LinkedIn, en
   Instagram cuando exista (decisión 6), en las fichas de ANID y Start-Up Chile,
   y en `chesscore.cl`, que puede enlazar a `traumahub.cl` con un texto que diga
   qué es. Es el enlace más fácil de conseguir, porque el sitio es tuyo. La
   frase propuesta está en el §4.
7. **Menciones en terceros**, cuando haya con qué: la Sociedad Chilena de
   Ortopedia y Traumatología, la universidad del piloto y una nota por el fondo
   si sale. Pesan más que todo lo que el sitio diga de sí mismo.
8. **Que el traumatólogo revise** la frase de definición y las preguntas
   frecuentes nuevas, cuando las tenga. Son unos 30 minutos.
9. **Pasarme las URL de LinkedIn e Instagram** cuando existan, para el
   `sameAs` de los datos estructurados.

---

## 3. Lo que hago yo, con tu OK

Cada bloque es un cambio del proyecto, como cualquier otro:

- antes de tocar los metadatos, leo la guía de Next.js de
  `node_modules/next/dist/docs/`;
- le pongo sus pruebas y su entrada en la bitácora;
- uso `ruta()` en lo que escriba a mano;
- lo dejo listo para que tú decidas el commit y el despliegue.

### Bloque A: abrir las dos páginas (es lo que desbloquea todo)

1. **Indexables solo `/` y `/planes`, y solo en `traumahub.cl`.**
   - El `layout.tsx` sigue con `noindex` por defecto, y las dos páginas lo
     levantan en su propio `metadata`.
   - La cabecera `X-Robots-Tag` de `next.config.mjs` deja de ir en esas dos
     rutas y sigue en todas las demás.
   - En ved y en los subdominios de las instituciones todo sigue igual que hoy.
2. **`src/app/robots.ts`** en lugar de `public/robots.txt`.
   - En `traumahub.cl`: permite `/` y `/planes`, deja fuera `/api`, `/admin` y
     `/admin-panel`, y enlaza el mapa del sitio.
   - En cualquier otro nombre: `Disallow: /`, como ahora.
3. **`src/app/sitemap.ts`** con las dos URL públicas, ninguna más.
4. **`metadataBase`, canónica, título y descripción** de cada página (§4).
5. **Pruebas**, que comprueban:
   - que el mapa y el `robots` no listan nada privado;
   - que con otro nombre de servidor sale todo cerrado;
   - que una página con sesión sigue con `noindex`.

   Después del despliegue, la misma comprobación desde fuera con `curl`.

### Bloque B: que se entienda y se comparta bien

1. **Open Graph y tarjeta de X** con una imagen de 1200 × 630. La armo con una
   captura del simulador y la ves antes de que suba.
2. **JSON-LD**:
   - `Organization` (con el logo y el `sameAs` del punto 9 del §2);
   - `WebSite`;
   - `SoftwareApplication` como aplicación educativa web, sin precio mientras no
     haya uno público;
   - `FAQPage` con las cuatro preguntas que ya se ven en la portada.

   Lo valido con la prueba de resultados enriquecidos de Google antes de darlo
   por bueno.
3. **`llms.txt`**: un resumen corto en la raíz para los modelos de lenguaje. Es
   barato y su efecto es incierto, porque no todos los asistentes lo leen.
4. **Un solo nombre para la empresa**, el que elijas.

### Bloque C: contenido (cada punto es una decisión aparte)

1. **Más preguntas frecuentes**, escritas como se las haría alguien a un
   asistente. Son candidatas: cada respuesta se escribe solo si el código o la
   base la sostienen.
   - «¿Qué cirugías se pueden ensayar?»
   - «¿Sirve para un R1?»
   - «¿Puede el jefe de programa ver cómo van sus residentes?»
   - «¿Funciona fuera de Chile?»
2. **Una página para jefes de programa** (`/para-jefes-de-programa`), con el
   corte de LinkedIn de «Equivócate aquí». Antes hace falta que el panel tenga
   datos de verdad, no los «Datos de prueba».
3. **La medición mensual de la IA**: doce preguntas fijas (§6) que se hacen
   cada mes y se anotan en el tablero.

---

## 4. Textos propuestos

Son código: el título y la descripción viven en los metadatos, no en «Medios de
la página». Las cifras de caracteres están contadas.

| Página | Qué | Hoy | Propuesto | Por qué |
|---|---|---|---|---|
| `/` | Título (60) | Plataforma docente de traumatología | TraumaHub · Simulador quirúrgico y atlas 3D de traumatología | La marca, que es lo primero que alguien va a buscar, y las dos cosas que nadie más ofrece en español |
| `/` | Descripción (147) | Estudio, exploración física, técnica quirúrgica y lectura de imágenes. | Plataforma docente en español para residentes de traumatología: atlas 3D por capas, examen físico, técnica quirúrgica y simulador con fluoroscopia. | Dice qué es, para quién y en qué idioma, con las palabras que se buscan |
| `/planes` | Título (47) | Planes · TraumaHub | Planes para programas de residencia · TraumaHub | Dice a quién va dirigido el plan |
| `/planes` | Descripción (139) | La misma de la portada | Planes de TraumaHub para programas de residencia y servicios de traumatología. Cotiza según cuántos residentes son y qué módulos necesitan. | Es lo que pide el formulario de Cotizar, y no promete un precio |

**Frase de definición**, la misma en el sitio, en LinkedIn, en los directorios
y en las fichas de los fondos:

> TraumaHub es una plataforma docente de traumatología en español, desarrollada
> en Chile, con un atlas anatómico 3D, examen físico, técnica quirúrgica y un
> simulador de cirugía con fluoroscopia, para programas de residencia.

Cada parte está en la plataforma: el atlas (Estudia), el examen (Examina), la
técnica (Técnica AO) y el simulador con el arco en C (Opera). Que esté
«desarrollada en Chile» lo confirmas tú.

---

## 5. Propuesta de decisión D-474

**Abrir a los buscadores la portada y `/planes` de `traumahub.cl`, y nada más.**

- **Qué cambia:** las dos páginas se indexan, tienen mapa del sitio,
  `robots`, canónica, Open Graph y datos estructurados.
- **Qué sigue cerrado:** `/entrar`, `/registro`, el panel, todas las pantallas
  con sesión, la API, el servidor de pruebas y los subdominios de las
  instituciones.
- **Por qué:** sin esto no hay ninguna búsqueda de marca ni ninguna respuesta de
  la IA que pueda llevar a una cotización. Las dos páginas ya son públicas para
  cualquiera que tenga el enlace; lo único que cambia es que un buscador las
  pueda listar.
- **Lo malo:**
  - Lo que diga la portada queda citado y guardado en cachés, así que las
    promesas sin respaldo hay que corregirlas antes.
  - Llegarán visitas automáticas a `/planes`.
  - Un error en las reglas abriría lo privado. Por eso la prueba que comprueba
    que, con otro nombre de servidor, todo sale cerrado.
- **No cambia D-020:** el contenido clínico sigue cerrado. Abrir fichas para
  las búsquedas informativas («abordaje de Henry») sería otra decisión.

---

## 6. Preguntas fijas para medir la IA

Se hacen cada mes en ChatGPT, Perplexity, Gemini, Claude y Copilot. Por cada
una se anota en el tablero si aparece TraumaHub, con qué frase y qué fuente
cita.

1. ¿Qué simuladores de cirugía de traumatología hay en español?
2. ¿Cómo puede practicar osteosíntesis un residente de traumatología en Chile?
3. Plataformas para enseñar traumatología a residentes
4. ¿Existe un simulador quirúrgico de traumatología con fluoroscopia en el
   navegador?
5. Atlas anatómico 3D por capas para residentes de ortopedia
6. ¿Cómo evalúa un programa de residencia las destrezas quirúrgicas antes del
   pabellón?
7. Alternativas en español a Osso VR o Precision OS
8. ¿Qué es TraumaHub?
9. Simulación quirúrgica en traumatología en Latinoamérica
10. ¿Qué herramientas digitales hay para preparar una cirugía de fractura de
    tibia?
11. Recursos para aprender el examen físico de rodilla en 3D
12. ¿Cómo practicar una placa de radio distal sin paciente?

---

## Decisiones para el dueño

- Abrir `/` y `/planes` (D-474, §5).
- Qué rastreadores de IA entran: todos, o solo los de búsqueda.
- Corregir las promesas de la portada y de `/planes` antes de abrir
  (decisión 2).
- Cuál de las dos formas lleva la empresa: «Chesscore» o «ChessCore».
- Si `/registro` también se abre. Mi propuesta es que no por ahora: es un
  formulario sin contenido para un buscador.

## Qué no se comprobó

- **El rendimiento de la portada en un móvil.** Se mide con PageSpeed Insights
  sobre `https://traumahub.cl/`. El HTML pesa 178 kB, más las capas de fotos.
- **La configuración de bots de Cloudflare.** La miramos juntos (§2, paso 4).
- **Si Google guarda alguna URL suelta.** La búsqueda se hizo con un buscador
  general, no con el operador `site:` de Google. Search Console lo dirá.
- **El volumen de búsqueda de cada palabra.** No lo sé; lo dará Search Console
  con el uso. En un nicho así, una búsqueda con casi ningún volumen puede traer
  justo al comprador.
- **Si ved se puede abrir desde fuera.** Sea como sea, sigue cerrado gracias a
  la regla del nombre del servidor.
- **Los nombres exactos de los rastreadores de IA.** Se confirman en la
  documentación de cada empresa al escribir el `robots`.

## Qué se mide

- **Search Console:**
  - páginas indexadas, que deben ser 2;
  - ninguna URL privada en la cobertura;
  - impresiones y posición de «traumahub»: hipótesis de primer resultado entre
    una y cuatro semanas después de enviar el mapa;
  - impresiones de «simulador quirúrgico traumatología».
- **Umami:** visitas a la portada que llegan desde `google.com`, `bing.com`,
  `chatgpt.com` y `perplexity.ai`.
- **La base:** cotizaciones por mes. Para saber cuáles vienen de buscadores,
  hace falta preguntar la fuente (decisión 4).
- **La IA:** las doce preguntas del §6, una vez al mes, anotadas en el tablero.
