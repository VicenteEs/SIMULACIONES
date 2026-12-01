# SEO y GEO

Auditoría técnica, arquitectura del sitio, datos estructurados (schema), SEO
programático, contenido y enlaces, y posicionamiento en motores de IA (GEO:
que ChatGPT, Perplexity, Claude o las respuestas de Google citen a TraumaHub).

## Índice

1. De dónde se parte: una plataforma cerrada
2. Auditoría técnica
3. Arquitectura y páginas públicas
4. Palabras clave
5. En la página
6. Datos estructurados
7. SEO programático
8. GEO: aparecer en las respuestas de la IA
9. Contenido, enlaces y directorios
10. Páginas de comparación
11. Medición

---

## 1. De dónde se parte

**Hoy el sitio entero está cerrado a los buscadores**, a propósito y por tres
lados a la vez:

- `robots: { index: false, follow: false }` en los metadatos de
  `src/app/(frontend)/layout.tsx`, con el comentario que remite a D-020;
- la cabecera `X-Robots-Tag: noindex, nofollow` en `next.config.mjs`;
- `public/robots.txt` con `Disallow: /`.

Abrir la portada y `/planes` a los buscadores quedó como «decisión aparte» en
D-236. **Es la primera decisión de SEO y la previa a todo lo demás**: mientras
siga así, ninguna mejora de título, schema o contenido se ve en Google ni en los
asistentes de IA que rastrean. Se le presenta al dueño así: qué se abre (solo
`/` y `/planes`, quizá `/registro`), qué sigue cerrado, cómo se comprueba que
lo privado no se cuela, y que hay que tocar los tres sitios a la vez (abrir uno
solo no abre nada, porque el más restrictivo manda). Con su OK, va a la bitácora.

Tampoco hay todavía mapa del sitio, Open Graph, imagen para compartir (su diseño
se borró en D-233), JSON-LD, canónica ni `llms.txt`.

Más allá de eso, TraumaHub es cerrada: sin sesión se ven solo la portada,
`/planes`, `/entrar`, `/registro` y pocas más (D-020, D-236). Nada del
contenido clínico se ve sin sesión. Eso define el SEO de este proyecto:

- **Lo que sí se puede ganar**: las búsquedas de marca («traumahub»), las de
  intención comercial («simulador quirúrgico traumatología», «plataforma docente
  residentes ortopedia») y la presencia como entidad clara en la web y en las
  respuestas de la IA.
- **Lo que no, sin una decisión**: las búsquedas informativas («abordaje de
  Henry», «clasificación AO radio distal»), que piden contenido público. Abrir
  contenido es cambiar D-020; se propone al dueño con lo que se expondría, lo
  que se ganaría y quién lo redacta, y si lo acepta va a la bitácora.
- **Lo que se protege**: lo privado no debe indexarse. Las pantallas con sesión,
  el panel y los subdominios de las instituciones llevan `noindex` o quedan
  fuera del rastreo, y no se listan en el mapa del sitio.

## 2. Auditoría técnica

Antes de tocar código de Next.js, leer la guía de metadatos en
`node_modules/next/dist/docs/` (AGENTS.md: esta versión tiene cambios que no son
los de siempre). Comprobar en el código y en el sitio en marcha, no suponer.

Lista de comprobación:

| Qué | Dónde se mira | Bien cuando |
|---|---|---|
| `title` y `description` por página | `metadata` o `generateMetadata` de cada `page.tsx`; el HTML servido | Únicos, ≤ 60 y ≤ 155 caracteres, con la promesa y no solo la marca |
| `metadataBase`, canónica | `layout.tsx` raíz | Apunta a `https://traumahub.cl`, con el prefijo si lo hay |
| Open Graph y tarjeta de X | `metadata.openGraph`, imagen 1200 × 630 | La imagen carga por su URL absoluta; título y texto propios |
| `robots` | Hoy `public/robots.txt` (`Disallow: /`); si se abre, mejor `src/app/robots.ts` | Permite lo público, bloquea panel, API y lo privado; enlaza el mapa |
| Mapa del sitio | No existe; sería `src/app/sitemap.ts` | Solo URLs públicas e indexables |
| `noindex` en lo privado | Hoy `noindex` en todo (`layout.tsx` y `X-Robots-Tag` en `next.config.mjs`) | Si se abre: la portada y `/planes` indexables; entrar, el panel, las pantallas con sesión y los subdominios `*.traumahub.cl` siguen sin indexarse |
| Idioma | `<html lang>` | `es` (o `es-CL` si se decide orientarlo a Chile) |
| Códigos de estado | `curl -sI` a cada URL pública y a una privada | 200 en lo público; lo privado redirige a `/entrar` sin 200 con contenido |
| Rendimiento | PageSpeed Insights o Lighthouse sobre la portada, móvil | LCP < 2,5 s, CLS < 0,1, INP < 200 ms; la portada tiene fotos y capas: mirar el peso |
| Imágenes | `next/image`, `alt` | Todas con `alt` útil; el `src` en cadena pasa por `ruta()` |
| Prefijo | `ruta()` en `src/lib/rutas.ts` | Iconos, OG, enlaces y JSON-LD escritos a mano llevan el prefijo |
| Cloudflare | Panel de Cloudflare (lo mira el dueño) | La protección contra bots no bloquea a Googlebot ni a los rastreadores de IA que se quieran permitir |

Comprobación desde fuera (sin tocar nada):

```bash
curl -sI https://traumahub.cl/
curl -s https://traumahub.cl/robots.txt
curl -s https://traumahub.cl/sitemap.xml
curl -s https://traumahub.cl/ | grep -iE '<title|name="description"|og:|canonical|ld\+json|<html'
```

Entrega de una auditoría: tabla con hallazgo, gravedad (alta / media / baja),
evidencia (la orden y lo que devolvió, o `ruta:línea`), arreglo propuesto y si
es texto (panel), código (con su prueba y su entrada) o configuración del
servidor (paso a paso con el OK del dueño).

## 3. Arquitectura y páginas públicas

Con cuatro URLs públicas no hay arquitectura que ordenar todavía. Lo que sí se
decide es qué páginas públicas nuevas valdría la pena tener, y cada una es una
decisión:

- **Por persona**: «para jefes de programa», «para residentes»,
  «para kinesiología». Contestan búsquedas distintas y permiten un mensaje
  propio sin recargar la portada.
- **Por módulo o región**: una página que describe (no muestra) lo que trae el
  simulador de miembro superior, con video. Respeta D-020 si no expone fichas.
- **Recursos**: guías o rúbricas para docentes (ver lead magnets en
  `copy-y-contenido.md`).

Estructura de centro y radios si llega a haber contenido: una página central por
tema que enlaza a las de detalle, y cada una de vuelta a la central. URLs en
castellano, cortas, sin fechas (`/para-jefes-de-programa`, `/simulador/miembro-superior`).

Toda página pública nueva tiene sus textos en «Medios de la página» (D-235),
su entrada en el mapa del sitio y su `metadata`.

## 4. Palabras clave

Para el público de Chile y Latinoamérica, en castellano. Grupos:

- **Marca**: traumahub, trauma hub.
- **Comercial**: simulador quirúrgico, simulación en traumatología, plataforma
  docente para residentes, simulador de osteosíntesis, formación en ortopedia.
- **Problema**: cómo preparar una cirugía de residente, practicar abordajes.
- **Informativa** (solo con contenido público): nombres de abordajes, de
  clasificaciones, de implantes.

Los volúmenes de búsqueda salen de una herramienta (Search Console, el
planificador de Google Ads, Semrush o Ahrefs si el dueño los tiene) o se
escriben como «desconocido». En un nicho así, muchas búsquedas valiosas tienen
volumen casi cero y aun así traen al comprador justo: no descartarlas por eso.

## 5. En la página

- Un `h1` por página, con la promesa; los capítulos en `h2`.
- El primer párrafo dice qué es y para quién, con palabras que alguien buscaría.
- Las preguntas frecuentes se escriben como las haría la persona («¿Sirve para
  R1?», «¿Necesito instalar algo?»): son lo que mejor recogen Google y la IA.
- Enlaces internos con texto descriptivo, no «aquí».
- `alt` que describe lo que se ve («Simulador: abordaje volar de radio distal
  con el pronador cuadrado apartado»), no «imagen1».

## 6. Datos estructurados

JSON-LD en un `<script type="application/ld+json">` dentro de la página que lo
describe. Solo se marca lo que se ve en la página: marcar lo que no está es
motivo de penalización y además miente a la IA.

| Tipo | Dónde | Para qué |
|---|---|---|
| `Organization` | Portada | Nombre, URL, logo, `sameAs` (LinkedIn, Instagram, YouTube): fija la entidad para Google y la IA |
| `WebSite` | Portada | Nombre del sitio en los resultados |
| `WebApplication` o `SoftwareApplication` | Portada o planes | `applicationCategory: "EducationalApplication"`, `operatingSystem: "Web"`; sin `offers` mientras no haya precio público (una oferta sin precio da error) |
| `FAQPage` | Donde estén las preguntas | Google muestra este resultado enriquecido solo a sitios oficiales de salud o de gobierno desde 2023; aun así ayuda a que la IA lea las respuestas |
| `BreadcrumbList` | Páginas de segundo nivel, cuando existan | Migas en el resultado |

Ejemplo mínimo de `Organization` (las URLs, con `ruta()` si se escriben a mano):

```json
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": "TraumaHub",
  "url": "https://traumahub.cl",
  "logo": "<URL absoluta del logo: mirar en public/ cuál se sirve>",
  "description": "Plataforma docente de traumatología en español, con simulador quirúrgico 3D.",
  "sameAs": []
}
```

Se valida con la prueba de resultados enriquecidos de Google y con
validator.schema.org antes de darlo por bueno. Es código: lleva su prueba que
compruebe que el JSON es válido y su entrada en la bitácora.

## 7. SEO programático

Páginas hechas desde una plantilla y una tabla de datos (una por abordaje, por
región, por implante). Funciona solo si cada página tiene algo propio y útil; si
no, Google las trata como contenido delgado y castiga al sitio entero.

Aquí choca con dos cosas: D-020 (la página no puede ser la ficha) y D-013 (la
redacción clínica es el cuello de botella). Una versión posible: una página
pública por abordaje con la descripción breve, el video del simulador y
«Cotizar», generada desde lo que ya existe en la base, con texto revisado por el
traumatólogo. Se presenta como decisión, con la cuenta de cuántas páginas y
cuántas horas de revisión pide.

## 8. GEO: aparecer en las respuestas de la IA

Los asistentes citan fuentes que entienden como autoridad clara sobre una
pregunta concreta. Lo que mueve eso:

1. **Una entidad coherente**: el mismo nombre y la misma descripción de una
   frase en el sitio, LinkedIn, Instagram, directorios, fichas de fondos (ANID,
   Start-Up Chile) y prensa. La IA cruza fuentes; si cada una dice otra cosa, no
   sabe qué es TraumaHub.
2. **Afirmaciones citables**: frases que se sostienen solas, con dato y fuente
   («TraumaHub tiene 2.231 piezas anatómicas con ficha, de BodyParts3D»). Una
   definición clara de qué es, para quién y qué hace, arriba en la página.
3. **Preguntas contestadas**: las preguntas frecuentes, escritas como se las
   haría alguien a un asistente.
4. **Menciones en terceros**: sociedades científicas, universidades, notas de
   prensa, directorios de edtech o de salud. Pesan más que lo que el sitio dice
   de sí mismo.
5. **Dejar entrar a quien se quiera**: los rastreadores de IA (`GPTBot`,
   `OAI-SearchBot`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`) se permiten
   o bloquean en `robots` y en Cloudflare, que tiene un interruptor propio para
   bloquear bots de IA. Permitirlos en las páginas públicas es lo coherente si
   se busca GEO; es decisión del dueño y va a la bitácora.
6. **`llms.txt`**: un resumen en Markdown en la raíz para los modelos. Es barato
   y su efecto es incierto (no todos los asistentes lo leen); proponerlo como
   tal.
7. **Frescura**: fecha visible de actualización en lo que cambie.

Medición: una lista fija de 10–15 preguntas que haría el público («¿qué
simuladores de cirugía de traumatología hay en español?», «¿cómo puede practicar
un residente de ortopedia en Chile?»), hechas cada mes a los principales
asistentes, anotando en `marketing/TABLERO.md` si aparece TraumaHub, con
qué frase y qué fuente cita. Y en Umami, las visitas que llegan desde
`chatgpt.com`, `perplexity.ai` y similares.

## 9. Contenido, enlaces y directorios

- **Pilares** (si se abre contenido): simulación en la formación quirúrgica,
  anatomía aplicada a los abordajes, evaluación de competencias. Cada pilar con
  su página central.
- **Quién escribe**: el traumatólogo revisa todo lo clínico. Para no quitarle
  horas, se parte de lo que ya dijo (publicaciones, charlas, comentarios en
  fichas) y se le lleva un borrador para corregir, no una página en blanco.
- **Enlaces que se ganan**: la sociedad científica, la universidad aliada, un
  congreso que lista a sus expositores, una nota de prensa por un fondo ganado,
  directorios de startups chilenas y de edtech médica. Nunca enlaces comprados
  ni intercambios en cadena.
- **Directorios**: se anota en el tablero cuál, cuándo y con qué descripción,
  para que la entidad sea la misma en todos (ver GEO).

## 10. Páginas de comparación

«TraumaHub o el atlas de abordajes», «simulador virtual o hueso sintético»:
contestan a quien ya está comparando y le sirven a ventas. Comparan categorías
de alternativa, no marcas, salvo que cada dato de la marca esté comprobado con
fuente y fecha (ver `estrategia.md`, competencia). Se dice con honestidad cuándo
conviene la otra opción: un público médico confía más en quien lo admite.

## 11. Medición

- **Search Console** (lo configura el dueño; la verificación por DNS se hace en
  Cloudflare, paso a paso): consultas, clics, posición de la marca, páginas
  indexadas y errores.
- **Umami** (D-408): visitas por página y por fuente, referencias desde
  asistentes de IA.
- **La base**: cotizaciones y solicitudes por mes, que son lo que importa al
  final.

Se revisa una vez al mes y se anota en el tablero; con este volumen, mirarlo
cada día solo enseña ruido.
