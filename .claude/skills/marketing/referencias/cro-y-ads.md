# CRO y anuncios

Optimización de la conversión (páginas, formularios, registro, primer ingreso),
pruebas A/B, analítica y seguimiento, anuncios pagados y sus creatividades, y
diagnóstico de campañas.

## Índice

1. El embudo de TraumaHub, paso a paso
2. CRO de una página
3. Formularios: Cotizar y el registro
4. Registro, espera y primer ingreso
5. Ventanas emergentes y avisos de mejora
6. Pruebas A/B con poco tráfico
7. Analítica y seguimiento
8. Anuncios pagados
9. Creatividades
10. Seguimiento de conversiones y atribución
11. Diagnóstico de campañas

---

## 1. El embudo de TraumaHub

Dos caminos de entrada que acaban en el mismo sitio:

```
Visita (portada, /planes)
 ├─ Cotizar ─→ cotización «nueva» ─→ «en conversación» ─→ piloto o convenio ─→ institución con subdominio
 └─ Registro (3 pasos) ─→ cuenta pendiente ─→ activación por un administrador
                                                    ↓
                     primer ingreso ─→ bienvenida ─→ primer valor ─→ uso que se repite ─→ renovación
```

| Paso | Dónde se mide hoy | Qué falta para medirlo |
|---|---|---|
| Visita | Umami: visitas por página y sitio de origen (D-408) | Los UTM se pierden (ver §7) |
| Cotización enviada | Colección `cotizaciones`, pestaña del panel, Resumen | Fuente de la visita; evento en Umami |
| Cotización → conversación → cierre | Estados de la cotización | Valor, próximo paso, motivo de pérdida |
| Solicitud de cuenta | Cuentas pendientes en «Usuarios y permisos» | Paso del registro donde se abandona |
| Activación | Fecha de activación de la cuenta | Tiempo entre solicitud y activación |
| Primer ingreso y bienvenida | `ultimoAcceso`, `bienvenidaVistaEn` | — |
| Primer valor | `actividad` (lecturas, simulador con su puntaje) | Definir cuál es el «primer valor» |
| Uso que se repite | `actividad`, `tiempo-activo`, Estadísticas del panel | Cohortes por semana de alta |
| Renovación | Modalidad y vencimiento de la institución (D-371) | Aún no hay instituciones (E8 pendiente) |

**El cuello más probable hoy no es la conversión sino el volumen**: el sitio no
se indexa (ver `seo-y-geo.md`) y no hay canal activo. Optimizar un botón con
diez visitas al mes no mueve nada. Antes de proponer CRO fino, mirar cuánta
gente llega.

## 2. CRO de una página

Método:
1. **Para qué es la página y para quién**: la portada, para que un jefe de
   programa cotice; `/planes`, para que elija y cotice.
2. **Prueba de los cinco segundos**: mirando solo lo que se ve sin bajar, ¿qué
   es, para quién, qué hago ahora? Si una de las tres no se contesta, ese es el
   primer arreglo.
3. **Revisión con los seis factores de LIFT**: propuesta de valor (¿se entiende
   y se cree?), relevancia (¿le habla a quien llega desde ese canal?), claridad
   (¿se sabe qué hacer?), ansiedad (¿qué le preocupa: precio, compromiso, datos?),
   distracción (¿qué le aparta del objetivo?), urgencia (solo la real).
4. **En el teléfono**: ver en Umami qué parte llega desde ahí (un enlace de
   LinkedIn o de Instagram se abre casi siempre en el teléfono); la portada
   tiene capas y fotos: peso, orden y botones al alcance del pulgar. Y el atlas
   3D y el simulador piden computador o tableta, como dicen las preguntas de
   `/planes`: la página debe dejar que alguien en el teléfono cotice igual.
5. **Lista de arreglos ordenada por impacto esperado y esfuerzo**, cada uno
   marcado como **texto** (se cambia en «Medios de la página», sin código) o
   **código** (con su prueba y su entrada en la bitácora).

Hallazgos que ya se conocen y conviene mirar primero (comprobar que sigan así):
- La bajada del cierre de `/planes` dice «Seis campos, dos minutos» y el
  formulario tiene siete.
- La comparativa de planes promete «Informe trimestral» y «Varias sedes», que no
  tienen implementación en `src`. Prometer lo que no hay es lo que D-232 prohíbe:
  o se construye, o se quita, o se marca como «Próximamente».
- La bajada del titular habla de «una biblioteca clínica revisada» mientras la
  plataforma está «construida y vacía» (README, D-013). Confirmar con el dueño
  cuánto hay publicado antes de seguir prometiéndolo.
- «Agendar una demostración» solo abre un correo.

## 3. Formularios

**Cotizar** (`acciones/cotizar.ts`, `src/lib/cotizaciones.ts`): avisa campo a
campo, guarda lo escrito si se corta, tiene campo trampa y límites por
dirección. Tramos de residentes: 1–5, 6–10, 11–20, más de 20.

**Registro** (`/registro`, `src/lib/solicitudDeCuenta.ts`): tres pasos (tus
datos, tu institución, confirmación); programa y etapa de formación opcionales.

Reglas para proponer cambios:
- Cada campo se justifica por lo que se hace con él. Si nadie lo lee, se va.
- Lo opcional, marcado; lo que se pide, explicado en una línea si no es obvio.
- Después de enviar, decir **qué pasa y cuándo**: quién contesta, en cuánto
  tiempo, por dónde. Es lo que más baja la ansiedad.
- Un campo nuevo como «¿Cómo nos conociste?» es la atribución más barata que hay
  para este volumen (§10), pero es código: campo en la colección, su migración
  (AGENTS.md), la regla en `cotizaciones.ts` y su prueba.
- Las defensas contra el abuso (`src/lib/formularioPublico.ts`) no se quitan
  para ganar conversión.
- `/vista-previa` **envía de verdad**: para probar el formulario, la base
  desechable, no la de producción.

## 4. Registro, espera y primer ingreso

La cuenta pedida queda pendiente hasta que un administrador la activa (D-119).
Esa espera es la fuga más probable del camino individual:
- el acuse debe decir que la revisa una persona y cuánto suele tardar;
- quien administra recibe el aviso: medir cuánto tarda en activar y fijar un
  plazo que se pueda cumplir;
- la pantalla de cuenta pendiente dice lo mismo que el correo.

**Primer valor**: el momento en que el residente entiende para qué sirve. Una
hipótesis razonable para TraumaHub es «terminó un primer abordaje en el
simulador» (la portada lo muestra primero, D-258). Se define con el dueño, se
escribe en el contexto y se mide desde `actividad`. La bienvenida (`/bienvenida`,
cuatro recorridos) es la pieza que lleva hasta ahí: medir cuántos eligen cada
recorrido y cuántos llegan al primer valor.

## 5. Ventanas emergentes y avisos de mejora

Para este público y este volumen: no. Una ventana emergente en una página que
lee un médico entre pacientes cuesta más confianza de la que gana. Si alguna vez
se propone, una sola, al salir de `/planes`, con algo útil de verdad.

Dentro de la plataforma no hay pago por persona que mejorar; el «aviso de
mejora» aquí es el módulo «Próximamente» y lo que una institución contrata. Si
algún día hay escalones dentro de una institución, se muestra lo que falta en el
momento en que se necesita, no como bloqueo sorpresa.

## 6. Pruebas A/B con poco tráfico

Una prueba A/B necesita muestra. Regla rápida: para detectar que una conversión
del 5 % pasa al 7,5 %, hacen falta del orden de 1.500 visitas por variante; para
efectos menores, muchas más. Con el tráfico de un nicho B2B eso son meses o
nunca.

Por eso, aquí:
- **Se cambian cosas grandes** (otra promesa, otra estructura), no colores.
- **Se prueba con personas**: cinco segundos, o una tarea («cotiza para tu
  servicio») con 5–8 personas del público, mirando dónde dudan. Cinco usuarios
  encuentran la mayoría de los problemas gordos.
- **Antes y después**, con cuidado: comparar cuatro semanas con cuatro semanas,
  anotando qué más cambió (un congreso, una publicación).

Cada prueba se escribe antes de empezar, en el tablero:

```markdown
### Experimento: <nombre>
- Porque vimos: (el dato o la observación)
- Creemos que: (el cambio) hará que (la persona) (la conducta)
- Lo sabremos cuando: (métrica) pase de X a Y en N semanas
- Variante y control: (qué ve cada uno; dónde se cambia)
- Resultado: (se llena al cerrar, con lo que se decide)
```

## 7. Analítica y seguimiento

**Lo que hay** (D-408, `src/components/ContadorDeVisitas.tsx`): Umami servido
por la propia plataforma, sin cookies, que respeta «no rastrear». Cuenta
visitas por página y el sitio de origen. **No manda la consulta ni el
fragmento** (`data-exclude-search`, `data-exclude-hash`), porque ahí viajan los
enlaces de invitación, y la ruta que recibe las visitas los quita igual. No hay
eventos con nombre.

Consecuencia: **los UTM se pierden**. Un enlace con
`?utm_source=linkedin&utm_campaign=...` llega como visita a `/` desde
`linkedin.com`, y nada más. Para recuperarlos sin exponer las invitaciones hay
opciones, todas de código y con decisión del dueño:
- dejar pasar solo los parámetros `utm_*` y solo en páginas públicas;
- leerlos en la portada y guardarlos con la cotización si se envía;
- usar rutas propias por campaña (`/c/congreso-2027` que redirige a `/`), que
  Umami ve como página.

**Plan de eventos** (cuando se decida añadirlos), con nombres en castellano y sin
datos personales en ningún evento:

| Evento | Dónde | Propiedades |
|---|---|---|
| `cotizar-abierto` | Al llegar al formulario | `pagina` |
| `cotizar-enviado` | Al confirmarse el envío | `tramo` de residentes |
| `registro-paso` | Al pasar de paso | `paso` (1, 2, 3) |
| `registro-enviado` | Al confirmarse | — |
| `video-reproducido` | Video de la portada | `capitulo` |
| `demo-pedida` | «Agendar una demostración» | — |

Nunca el correo, el nombre, la institución ni nada que identifique a alguien:
Umami es anónimo a propósito, y la ley 21.719 hace más caro equivocarse.

**Convención de UTM** (para cuando se recojan; mientras, igual conviene usarlos
para que el día que se recojan haya historia):
- `utm_source`: `linkedin`, `instagram`, `correo`, `congreso`, `google`
- `utm_medium`: `social`, `correo-frio`, `anuncio`, `qr`, `presentacion`
- `utm_campaign`: `<tema>-<aaaa-mm>` en minúsculas y con guiones
  (`piloto-residentes-2027-03`)

**La verdad está en la base**: las cotizaciones y solicitudes son las
conversiones reales. Umami dice de dónde vienen las visitas; la base dice
cuántas se convirtieron en algo.

## 8. Anuncios pagados

Cuándo conviene: cuando el mensaje y la página ya convierten con tráfico
orgánico, y hay una persona clara a la que se puede apuntar. Antes, el anuncio
paga por descubrir que la portada no convence.

| Plataforma | A quién alcanza aquí | Cómo |
|---|---|---|
| LinkedIn | Jefes de programa, directores docentes, traumatólogos | Por cargo, especialidad y país; caro por clic, pero el único que segmenta por cargo |
| Meta (Instagram) | Residentes y kinesiólogos | Por intereses y edad; segmentación médica imprecisa; video del simulador |
| Google (búsqueda) | Quien busca «simulador quirúrgico», «plataforma residentes» | Volumen bajo, intención alta; concordancia de frase y lista de negativas desde el día uno |
| YouTube | Residentes que preparan una cirugía | Video antes de recorridos de abordajes |

Estructura: una campaña por persona, un grupo por ángulo, la página de destino
que repite la promesa del anuncio. Presupuesto de prueba pequeño y con fecha de
fin, decidido por el dueño. Métrica: **costo por cotización calificada**, no
costo por clic.

La skill prepara la estructura, los textos y la página; **crear la campaña,
cargar el medio de pago y gastar lo hace el dueño**, en la plataforma de
anuncios.

## 9. Creatividades

Matriz para generar variantes con sentido: persona × ángulo × formato.
- Ángulos: «ensaya antes del pabellón», «la fluoroscopia antes de la mesa»,
  «el error que se aprende sin paciente», «en español y en el navegador», «para
  el programa sin laboratorio».
- Formatos: video de 15 s del simulador, carrusel de 3–5 láminas, imagen única
  con una pregunta.

Largos que caben (comprobar en la plataforma, que los cambia):
- **Google, anuncio adaptable de búsqueda**: hasta 15 titulares de 30
  caracteres y 4 descripciones de 90.
- **Meta**: texto principal ~125 caracteres visibles, titular ~40.
- **LinkedIn**: texto de introducción ~150 visibles antes de «ver más»,
  titular ~70.

Las imágenes y videos salen de material real del simulador. Nada de fotos de
banco con batas sonrientes: el producto es lo que convence.

Fatiga: con públicos chicos el mismo anuncio se ve muchas veces. Si la tasa de
clics cae más de un tercio respecto a su primera semana, se cambia la
creatividad.

## 10. Seguimiento de conversiones y atribución

Los píxeles de anuncios (Meta, LinkedIn Insight, etiqueta de Google) son rastreo
de terceros: chocan con un Umami sin cookies, con la política de seguridad de
contenidos (CSP) del sitio, y obligan a pedir consentimiento. No se añaden sin
decisión del dueño y entrada en la bitácora.

Alternativas que respetan lo que hay:
- **«¿Cómo nos conociste?»** en Cotizar y en el registro (ver §3).
- **UTM recogidos con la cotización** (ver §7).
- **Conversiones subidas a mano**: las plataformas de anuncios aceptan una
  lista de conversiones fuera de línea; con este volumen, se puede hacer a mano
  cada mes.

Atribución: con decenas de conversiones al año, ningún modelo multicanal dice
nada. Se lee caso por caso: de cada cotización, cómo llegó, preguntado y
anotado en sus notas internas.

## 11. Diagnóstico de campañas

Cuando el dueño comparte la exportación de una campaña (CSV o capturas), se
revisa en este orden:
1. **El seguimiento funciona**: ¿las conversiones que dice la plataforma
   coinciden con las cotizaciones de la base en esas fechas?
2. **Gasto sin resultado**: términos de búsqueda, públicos o anuncios que
   gastaron sin conversiones; candidatos a negativas o a pausa.
3. **Términos de búsqueda**: lo que de verdad escribió la gente; las negativas
   salen de aquí.
4. **Fatiga**: tasa de clics por anuncio a 7, 14 y 30 días.
5. **Coherencia con la página**: ¿la página repite la promesa del anuncio?
6. **Ritmo del presupuesto**: ¿se gasta parejo o se acaba a mitad de mes?
7. **Costo por cotización calificada** frente al valor de un convenio.

Entrega: hallazgos con su evidencia (la fila o la captura) y la acción
propuesta, que hace el dueño.
