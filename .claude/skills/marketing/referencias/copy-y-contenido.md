# Copywriting y contenido

Redacción y edición persuasiva, correos fríos y de ciclo de vida, redes
sociales, recursos para captar contactos (lead magnets), psicología aplicada con
criterio, y guiones de video e imagen.

## Índice

1. Principios
2. El brief: lo que se decide antes de escribir
3. Fórmulas y cuándo sirve cada una
4. Páginas: portada, planes, registro
5. Edición en siete pasadas
6. Voz, registro y castellano
7. Correo frío
8. Correos del ciclo de vida
9. Redes sociales
10. Recursos para captar contactos
11. Psicología con criterio
12. Video e imagen
13. Contenido clínico

---

## 1. Principios

- **Claridad antes que ingenio.** Un jefe de programa lee la portada entre dos
  pacientes. Si tiene que descifrar el titular, no lo lee.
- **Beneficio con prueba.** «Ensaya el abordaje antes del pabellón» vale si
  enseguida se ve el simulador haciéndolo. Una promesa sin prueba a la vista se
  lee como publicidad, y el público médico la descuenta entera.
- **Las palabras del cliente.** Las que salen de entrevistas, solicitudes y
  comentarios; no las del equipo. El residente dice «llegar preparado», no
  «optimizar la curva de aprendizaje».
- **Una pieza, una persona, una acción.** El llamado a la acción de la casa es
  «Cotizar», con el mismo texto en todas partes (D-236): cambiarlo en una pieza
  rompe el reconocimiento.
- **Nada inventado.** Ni cifras, ni testimonios, ni logos, ni urgencia, ni
  «miles de residentes» (D-232). Las cifras son las del README o las que se
  puedan contar en la base, y la pieza dice de dónde salen.

## 2. El brief

Antes de la primera línea, por escrito (seis líneas bastan):

```markdown
- Persona: (una de las cuatro de D-232)
- Etapa del embudo: (descubre / considera / cotiza / prueba / usa / renueva)
- Lo que debe pensar o hacer al terminar:
- Su objeción principal y la respuesta:
- La prueba que se muestra:
- Canal, formato y largo:
```

Si el pedido no trae alguno de estos datos y no está en el contexto, se elige el
más razonable y se dice cuál se eligió, en vez de escribir para nadie.

## 3. Fórmulas

| Fórmula | Estructura | Sirve para |
|---|---|---|
| PAS | Problema → agitación → solución | Correo frío, primera sección de una página |
| AIDA | Atención → interés → deseo → acción | Anuncio, publicación larga |
| BAB | Antes → después → puente | Caso de uso, publicación del traumatólogo |
| FAB | Característica → ventaja → beneficio | Convertir una función del simulador en algo que importa |
| 4U | Útil, urgente, único, ultraespecífico | Revisar titulares y asuntos (la urgencia, solo si es real) |

FAB aplicado, para entender el paso de característica a beneficio:
- Característica: «tres proyecciones de fluoroscopia».
- Ventaja: «se comprueba la posición del implante como en pabellón».
- Beneficio: «el residente aprende a leer la fluoroscopia antes de tener que
  hacerlo con el paciente en la mesa».

Se escriben al menos tres versiones de todo titular o asunto, distintas de
verdad (otro ángulo, no otras palabras), y se elige con la razón.

## 4. Páginas

Los textos y las fotos de la portada y de `/planes` no están en el código: se
cambian desde **«Medios de la página»** en el panel (D-235), y una prueba falla
si un texto largo aparece escrito a mano en un componente. Por eso una propuesta
de texto para esas páginas se entrega como tabla, lista para copiar en el panel:

| Espacio (clave) | Texto actual | Texto propuesto | Por qué |
|---|---|---|---|

Las claves salen de `leerLaPaginaPublica()` y de los componentes de
`src/components/portada/`; se leen ahí, no se suponen. Lo que cambie la
estructura (una sección nueva, otro orden) sí es código y va con su entrada en
la bitácora.

Orden que funciona en una página de venta, y que la portada v2 ya sigue en lo
esencial: promesa (con el producto a la vista) → el problema con las palabras
del residente → cómo se resuelve, por capítulos → prueba verificable → quiénes
lo hacen → objeciones en preguntas frecuentes → «Cotizar».

`/vista-previa` (solo administrador) muestra la portada y los planes como los ve
un visitante: ahí se revisa el cambio antes de darlo por bueno.

## 5. Edición en siete pasadas

Se edita en pasadas separadas, una cosa a la vez, porque mirando todo junto se
arregla lo fácil y se escapa lo importante:

1. **Claridad**: ¿se entiende a la primera? Frases cortas, una idea cada una.
2. **Voz**: ¿suena a TraumaHub en toda la pieza, con el mismo tú o usted?
3. **¿Y qué?**: cada afirmación, ¿por qué le importa al lector? Si no hay
   respuesta, se va.
4. **Pruébalo**: cada promesa, ¿tiene su prueba? Si no, se baja o se quita.
5. **Especificidad**: «2.231 piezas con ficha» en vez de «miles de estructuras».
6. **Emoción**: ¿se nota el problema real del residente (el miedo a la primera
   vez, la duda en la mesa)? Sin dramatizar.
7. **Riesgo cero**: ¿qué le impide actuar? Qué pasa después de «Cotizar», que no
   compromete, cuándo le contestan.

La entrega de una edición muestra el antes y el después de cada cambio con su
razón en una línea, para que el dueño acepte o descarte por partes.

## 6. Voz, registro y castellano

- **Voz**: un colega que sabe y no presume. Precisa, cálida, sin superlativos.
- **Tú o usted**: hoy conviven (tú en la portada, `/planes`, el registro y el
  acuse de la cotización; usted en `/entrar`, dentro de la plataforma y en los
  correos de cuenta; unificarlo es decisión del dueño, D-236).
  Mientras no se decida: en páginas, lo que ya usa esa página; tú con residentes
  y kinesiólogos; usted en el primer
  contacto con jefes de programa, directores e instituciones, que en Chile es lo
  esperado en un correo formal del ámbito médico. Dentro de una pieza, siempre
  el mismo.
- **Castellano de la casa**: comillas latinas «así», punto de miles y coma
  decimal (2.231; 2,4 mm), sin anglicismos que tengan palabra propia
  («retroalimentación» y no *feedback*; «cotizar» y no *pricing*), términos
  médicos como los usa un traumatólogo chileno.
- **Términos de la casa**: «residente», «jefe de programa», «institución»,
  «simulador», «ficha», «Cotizar». Se miran en la portada antes de inventar
  sinónimos.

## 7. Correo frío

Para jefes de programa, coordinadores y direcciones docentes. Funciona cuando es
corto, personal de verdad y pide poco.

Estructura (menos de 120 palabras):
1. **Asunto**: concreto y sin truco; mejor si nombra su programa o su problema.
2. **Primera línea**: por qué a esta persona, con algo cierto y verificable de
   su programa. Sin «espero que esté bien».
3. **El problema**, en una frase, con sus palabras.
4. **Lo que hace TraumaHub**, en una frase, con la prueba (un enlace a un video
   corto del simulador vale más que un adjunto).
5. **Pedido pequeño**: «¿Le muestro en 20 minutos cómo lo usaría un R2?», no
   «¿Firmamos un convenio?».
6. **Firma** con quién escribe y su papel (el traumatólogo pesa más ante un
   colega que la marca).

Secuencia: el primero; a los 4–5 días hábiles, uno más corto con algo nuevo (un
video de otro abordaje, no «¿vio mi correo?»); a los 10–12, el último, que
cierra con amabilidad y deja la puerta abierta. Tres toques bastan.

Reglas que no se negocian:
- Solo direcciones institucionales públicas, con la fuente anotada.
- Quién escribe, identificado; y una forma clara de pedir no recibir más (la ley
  del consumidor chilena, 19.496, lo exige para comunicaciones promocionales; la
  ley de datos 21.719 rige desde el 2026-12-01 salvo postergación, D-407:
  comprobar el estado al usarlo, no darlo por supuesto).
- La skill redacta; **el dueño manda**. Nada sale de la plataforma ni de un
  buzón sin que él lo haga o lo autorice pieza por pieza.

## 8. Correos del ciclo de vida

Los que la plataforma ya manda están en `docs/CORREO.md` (acuses, avisos al
administrador, activación). Antes de proponer uno nuevo, leerlo: lo que falta se
ve al lado de lo que hay.

Secuencias candidatas, cada una con su disparador real:

| Momento | Disparador | Objetivo | Nota |
|---|---|---|---|
| Solicitud recibida | `solicitarCuenta` | Que no se sienta ignorado mientras espera | Decir quién activa y cuánto suele tardar |
| Cuenta activada | El administrador la activa | Primer ingreso | Un solo enlace, una sola tarea |
| Primer valor | Primer ingreso sin uso del simulador | Llegar al momento en que lo entiende | Proponer un caso concreto |
| Inactividad | Sin ingresar en N días | Volver | Algo nuevo de verdad, o no mandar |
| Novedad de contenido | Un caso o módulo nuevo | Volver por algo concreto | Ver difusiones y avisos del panel |
| Renovación | N días antes del fin del convenio | Que el jefe de programa vea el valor | Con datos de uso del programa |
| Cotización recibida | `pedirCotizacion` | Confianza y siguiente paso | Ya hay acuse; revisar que diga qué pasa después |

Un correo nuevo que mande la plataforma es código (plantilla, disparador,
pruebas) y decisión de bitácora; uno que manda el dueño a mano es solo texto.
Se dice cuál de los dos se está proponiendo.

## 9. Redes sociales

| Red | Para quién | Qué funciona | Largo |
|---|---|---|---|
| LinkedIn | Jefes de programa, traumatólogos, instituciones | El traumatólogo en primera persona: un caso, un abordaje, una lección; carruseles con láminas del simulador | Primeras 2 líneas deciden; 600–1.300 caracteres |
| Instagram | Residentes, kinesiólogos | Videos cortos del simulador, antes y después de una incisión, «¿qué estructura es esta?» | Reel de 15–45 s; texto corto |
| YouTube | Residentes que preparan una cirugía | Recorridos de un abordaje con el simulador | 3–8 min; título que busque el residente |

Material que ya existe: los videos y capturas del simulador y de la lupa (ver
las memorias del proyecto), las láminas de Penpot. Reutilizar antes de producir.

Calendario realista: dos piezas por semana sostenidas valen más que diez la
primera semana. Cada pieza con su brief de una línea y su enlace con UTM (ver
`cro-y-ads.md`).

## 10. Recursos para captar contactos

Un recurso gratuito a cambio de un correo solo funciona si resuelve algo por sí
solo. Candidatos para este público:

- Para jefes de programa: una rúbrica para evaluar un abordaje, una guía para
  integrar simulación al programa.
- Para residentes: listas de verificación de abordajes, láminas de anatomía
  aplicada.

Dos condiciones de la casa: el recurso no puede ser contenido de la plataforma
(D-020), y hoy no hay formulario para dejar un correo salvo «Cotizar» y el
registro. Un formulario nuevo es código, con las defensas de
`src/lib/formularioPublico.ts`, y decisión del dueño.

## 11. Psicología con criterio

| Principio | Uso honesto aquí | Lo que no se hace |
|---|---|---|
| Prueba social | Instituciones o personas reales, con permiso, cuando existan | Logos o cifras de usuarios que no existen |
| Autoridad | Quién hace el contenido y quién lo revisa | Avales que nadie dio |
| Reciprocidad | Un recurso o una demo que sirva por sí sola | Regalos con letra chica |
| Aversión a la pérdida | Lo que cuesta llegar sin ensayar a una cirugía | Miedo, imágenes de complicaciones |
| Anclaje | El costo de la alternativa antes del precio | Precios inflados para «descontar» |
| Compromiso pequeño | Pedir 20 minutos antes que un convenio | Pasos escondidos |
| Escasez | Solo si es real (cupos de un piloto con fecha) | Contadores o «últimos cupos» inventados |

En un público médico la manipulación se nota, y lo que se pierde es la
confianza en el contenido clínico, que es el producto.

## 12. Video e imagen

Guion de 30 segundos:
1. 0–3 s: la imagen que detiene (el simulador abriendo un plano).
2. 3–10 s: el problema, en una frase en pantalla.
3. 10–25 s: lo que hace, mostrado, no contado.
4. 25–30 s: «TraumaHub» y la acción («Cotizar» o el enlace).

Recorrido de producto (2–3 min): una tarea real de principio a fin (preparar un
abordaje), con la voz del traumatólogo.

Brief de imagen: qué debe entender quien la ve en un segundo, para qué red y
tamaño (1200 × 630 para compartir enlaces; 1080 × 1080 o 1080 × 1350 para
Instagram), con material real del simulador. Las vistas con anatomía de
BodyParts3D llevan su atribución.

## 13. Contenido clínico

Todo lo que diga algo de medicina lo revisa el traumatólogo antes de salir, sea
un titular o una publicación. Nada promete resultados clínicos («menos
complicaciones», «cirujanos más seguros») sin un estudio que lo respalde: la
plataforma enseña; lo que pase en pabellón depende de mucho más, y prometerlo es
justo lo que un comité de docencia rechazaría.
