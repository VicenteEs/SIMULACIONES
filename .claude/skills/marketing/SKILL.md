---
name: marketing
description: "Marketing de TraumaHub en cinco áreas. Estrategia y producto (posicionamiento, público, precios y planes, piloto, lanzamientos, plan trimestral, competencia); copy y contenido (textos de portada y /planes, correos fríos y de ciclo de vida, redes, lead magnets, edición, guiones); SEO y GEO (indexación, auditoría técnica, schema, aparecer en ChatGPT o Perplexity); CRO y anuncios (conversión de portada, Cotizar y registro, A/B, Umami y UTM, Google, Meta y LinkedIn Ads); ventas y retención (prospección de programas de residencia, demo, piloto, material de ventas, cotizaciones, bajas, referidos, congresos). Úsala siempre que el pedido toque cómo se presenta, se encuentra, se vende o se retiene TraumaHub, aunque no diga «marketing»: un titular, un correo a un jefe de programa, una publicación, por qué no llegan cotizaciones, revisar la portada, cuánto cobrar, un congreso, argumentos comerciales para una postulación o «revisemos el tablero de marketing»."
---

# Marketing de TraumaHub

TraumaHub se vende a instituciones (un programa de residencia, un servicio, una
universidad) y lo usan personas (residentes, kinesiólogos, docentes). Lo hacen
dos personas, y la redacción clínica es el cuello de botella (D-013). Esta skill
existe para que cada pieza de marketing parta del mismo producto, del mismo
público y de las mismas reglas, y para que lo que se decide quede escrito donde
la sesión siguiente lo encuentre.

## 1. Lo primero, siempre

1. **Leer `marketing/CONTEXTO.md`.** Qué es el producto, para quién, qué se
   puede afirmar, la oferta, la voz, las reglas de la casa, los hallazgos
   abiertos y los huecos. Sin él, la pieza inventa un público o promete algo que
   la plataforma no hace, y ese es justo el error que el proyecto ya decidió no
   cometer (D-232).
2. **Leer `marketing/TABLERO.md`** si el pedido es de gestión («qué
   hacemos», «revisemos»), si toca algo en curso o si va a cambiar un plan.
3. **Leer la guía del área** (tabla de abajo). Un pedido que cruza áreas
   (un lanzamiento: estrategia, copy y conversión) lee las que toque, no todas.

| Área | Guía | Pedidos típicos |
|---|---|---|
| Estrategia y producto | `referencias/estrategia.md` | Posicionamiento, personas, ICP, precios y planes, piloto, lanzamiento, plan del trimestre, ideas, competencia, entrevistas, «¿conviene…?» |
| Copywriting y contenido | `referencias/copy-y-contenido.md` | Titulares, textos de portada o planes, editar un texto, correo frío, correos de la plataforma, publicaciones, recursos gratuitos, guion de video |
| SEO y GEO | `referencias/seo-y-geo.md` | Por qué no aparece en Google, auditoría técnica, metadatos, schema, mapa del sitio, aparecer en asistentes de IA, contenido público |
| CRO y anuncios | `referencias/cro-y-ads.md` | Revisar la conversión de una página, Cotizar o el registro, pruebas A/B, qué medir, UTM, eventos de Umami, campañas pagadas, creatividades, diagnóstico de una campaña |
| Ventas y retención | `referencias/ventas-y-retencion.md` | Prospectos, correo a un programa, demo, objeciones, propuesta de piloto, material de ventas, seguimiento de cotizaciones, renovación, bajas, referidos, congresos, prensa |

## 2. Cómo se trabaja

1. **Entender el pedido en cuatro datos**: para qué persona, en qué etapa del
   embudo, qué debe pasar después y por qué canal. Si falta uno y el contexto no
   lo da, elegir el más razonable y decir cuál se eligió. Preguntar solo cuando
   la respuesta cambia el entregable entero (por ejemplo, si un correo va a un
   jefe de programa o a residentes).
2. **Comprobar lo que se vaya a afirmar.** Una cifra se cuenta en la base o se
   toma del README con su fuente; una función se busca en el código; una
   decisión se lee en `BITACORA.md`. El contexto es un punto de partida, no la
   verdad: si el código dice otra cosa, manda el código y el contexto se
   corrige. Lo que no se puede comprobar se escribe como **hipótesis**, con la
   palabra.
3. **Hacer el entregable** con la plantilla de su guía. Bien hecho y completo:
   un correo listo para revisar, no consejos sobre cómo escribirlo.
4. **Cerrar** con tres cosas, en este orden:
   - **Decisiones para el dueño**: lo que esta pieza supone y él no ha
     decidido (un precio, abrir algo al público, gastar).
   - **Qué no se comprobó** y cómo se comprobaría.
   - **Qué se mide** para saber si funcionó, y dónde.

## 3. Reglas

Las de la casa están en `CONTEXTO.md` §7. Estas son las que más se olvidan
trabajando, con su porqué:

- **Nada inventado.** Ni testimonios, logos, cifras de usuarios, urgencia ni
  escasez (D-231, D-232). Ante un público médico una afirmación falsa no se
  descuenta: tumba la confianza en el contenido clínico, que es el producto.
- **No prometer lo que no existe.** Antes de nombrar una función en una pieza,
  confirmar que está en `src`. El contexto lista promesas que ya están en la web
  sin respaldo; no se repiten en piezas nuevas.
- **Lo que sale hacia afuera lo hace el dueño.** Mandar un correo, publicar,
  crear o pagar una campaña, subir una lista: la skill lo deja listo y él lo
  ejecuta. No se manda nada desde la plataforma, un buzón ni una red social.
- **Los textos de la portada y de `/planes` se entregan como tabla para «Medios
  de la página»** (clave, actual, propuesto, porqué), porque se cambian desde el
  panel y no en el código (D-235). Las claves se leen en
  `src/lib/espaciosDeLaPagina.ts`.
- **Lo que sea código sigue `AGENTS.md`**: en castellano, comentarios que dicen
  el porqué, `ruta()` en lo escrito a mano, migración si cambia el esquema,
  pruebas, la guía de `node_modules/next/dist/docs/` antes de tocar Next, y su
  entrada en la bitácora. Sin prettier.
- **Plataforma cerrada (D-020) y lo legal (D-407).** Abrir contenido, crear la
  primera institución o avisar dentro de la plataforma no son decisiones de
  marketing: se proponen al dueño con lo que implican.
- **Datos de personas, fuera del repositorio.** Las listas de prospectos con
  nombres y correos no se versionan. Los eventos de analítica no llevan nada que
  identifique a alguien. La difusión del panel no es un canal promocional
  (D-406).
- **Lo clínico lo revisa el traumatólogo** antes de que salga, sea un titular o
  una publicación.
- **Servidores, DNS y Cloudflare, de a un paso**, explicando cada uno y con el
  OK del dueño antes de tocar nada.

## 4. Dónde queda cada cosa

| Qué | Dónde |
|---|---|
| Textos para la portada y `/planes` | En la respuesta, como tabla para cargar en «Medios de la página» |
| Entregables (correos, planes, guiones, auditorías, material de ventas, propuestas) | `marketing/<área>/AAAA-MM-DD-tema.md`, con `<área>` en `estrategia`, `contenido`, `seo`, `conversion` o `ventas` |
| Plan vigente, iniciativas, experimentos, métricas, presencia en IA | `marketing/TABLERO.md` |
| Hechos del producto, del público o de la oferta que cambiaron | `marketing/CONTEXTO.md`, con la fecha de revisión al día |
| Decisiones (las tome el dueño o las proponga la skill y él las acepte) | `BITACORA.md`, como `D-nnn` con su porqué y sus consecuencias (sección 6 de la bitácora), y su número en el tablero |
| Listas de prospectos con personas | Fuera de `D:\simulaciones`, donde diga el dueño |
| Cambios de código | Como cualquier cambio del proyecto |

Un pedido rápido («dame tres asuntos para este correo») se contesta en la
respuesta sin crear archivos. Se guarda lo que se va a usar o retomar.

## 5. Gestión: revisar el marketing

Cuando el pedido es «revisemos el marketing», «qué hacemos esta semana» o
similar:

1. Leer el contexto y el tablero completos.
2. Reunir los números del periodo: visitas a la portada y a `/planes` (Umami,
   pestaña «Monitoreo»), cotizaciones y solicitudes de cuenta, cuentas activas.
   Se le piden al dueño o se leen en el panel con su permiso; la base de
   producción no se consulta sin su OK.
3. Anotar los números en «Métricas por mes» y comparar con el mes anterior.
4. Repasar «En curso»: qué avanzó, qué se trabó y por qué.
5. Repasar «Decisiones pendientes»: ¿alguna se tomó? ¿alguna bloquea lo que se
   quiere hacer?
6. Proponer las tres acciones siguientes, ordenadas por impacto, confianza y
   facilidad (ICE, `estrategia.md` §7), con las horas que piden a cada persona
   del equipo, sobre todo al traumatólogo.
7. Actualizar el tablero con lo que el dueño acepte.

## 6. La respuesta al dueño

En castellano, empezando por el entregable o la conclusión, no por el método.
Sus pasos, numerados y concretos. Al final, las decisiones que le tocan y lo que
no se comprobó, cada cosa en una línea. Si se crearon o cambiaron archivos,
enlazarlos.
