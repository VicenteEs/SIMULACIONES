# Ventas y retención

Material de ventas (sales enablement), operación del ciclo comercial (revops),
prospección, descubrimiento y demostración, el piloto, retención y prevención de
bajas (churn), referidos, eventos, alianzas y prensa.

## Índice

1. Cómo se vende TraumaHub
2. El ciclo comercial y la colección `cotizaciones`
3. Prospección
4. Descubrimiento y demostración
5. Objeciones
6. Material de ventas
7. El piloto
8. Retención y prevención de bajas
9. Referidos
10. Eventos, comunidad y alianzas
11. Prensa
12. Lo que bloquea hoy

---

## 1. Cómo se vende

Venta consultiva a instituciones, de ciclo largo: un programa de residencia, un
servicio de un hospital, una universidad. El público decidido es la herramienta
docente para un programa de residencia de traumatología, con el simulador por
delante (Q-001 → D-258), y lo que se busca primero son **residentes usándolo**,
que es el dato que pedirán una sociedad científica o un inversionista.

Etapas: identificar → primer contacto → descubrimiento → demostración → piloto →
propuesta → decisión → puesta en marcha (institución con su subdominio, D-371)
→ uso → renovación.

Quien decide no es quien usa (ver `estrategia.md`, público): el jefe de
programa patrocina, la institución paga, el residente usa. Una venta se pierde
tanto por no convencer al residente (no lo usa, no se renueva) como por no darle
al jefe de programa con qué justificarlo.

## 2. El ciclo comercial y `cotizaciones`

La colección `cotizaciones` es hoy el registro comercial: estados **nueva**,
**en conversación** y **cerrada** (`src/lib/cotizaciones.ts`), notas internas,
«Responder por correo» desde el buzón de quien administra, y se borra a los 12
meses (D-290). No hay CRM.

Operación mínima que se puede proponer sin código:
- **Plazo de respuesta**: una cotización nueva se contesta en menos de un día
  hábil. En una venta así, la primera respuesta rápida es la mitad de la
  impresión.
- **Notas internas con estructura fija**, para que el estado se lea de un
  vistazo:

  ```
  Fuente: (cómo llegó)
  Persona y cargo: | Quién más decide:
  Tramo de residentes: | Fecha de decisión que dieron:
  Próximo paso: (qué, quién, cuándo)
  Motivo si se cierra sin convenio:
  ```
- **Revisión semanal** de las que están «en conversación» sin próximo paso.

Lo que pediría código (y decisión): estados más finos (demo hecha, piloto en
curso, propuesta enviada, ganada, perdida), campos de fuente, valor y próximo
paso, y un informe de conversión por etapa. O un CRM externo; cualquiera de los
dos es una decisión de bitácora, y un CRM externo es además un encargado de
datos personales.

Métricas: cotizaciones por mes, tiempo a la primera respuesta, porcentaje que
llega a demo, a piloto y a convenio, y duración del ciclo. Con pocas, se
cuentan; los porcentajes con menos de 20 casos engañan.

## 3. Prospección

Lista objetivo de programas de especialidad en traumatología y ortopedia,
primero en Chile.

De dónde sale, solo fuentes públicas: los sitios de las universidades que
dictan el programa, la agencia que acredita programas de especialidad, la
sociedad científica de la especialidad y sus congresos. Cada fila con la URL de
donde sale y la fecha en que se consultó.

Columnas:

| Programa | Universidad | Hospital o sede | Jefe de programa (público) | Residentes por año (si es público) | Señal | Fuente y fecha |
|---|---|---|---|---|---|---|

Señales que suben la prioridad: acreditación próxima, programa nuevo, sin
laboratorio de simulación, alguien del equipo los conoce, un residente que ya lo
probó.

Reglas:
- **No se inventa una fila.** Un nombre o un correo sin fuente no entra.
- Solo datos de contacto institucionales y públicos; nada de buscar correos
  personales ni de cruzar redes para encontrarlos.
- **La lista no se versiona en el repositorio**: tiene datos de personas.
  Queda donde el dueño diga (fuera de `D:\simulaciones`), y el tablero solo
  lleva cuántos hay y en qué etapa.

## 4. Descubrimiento y demostración

**Descubrimiento** (30 min, antes de mostrar nada): las preguntas de la guía del
jefe de programa en `estrategia.md` §8. El objetivo es saber si hay problema,
quién decide, con qué presupuesto y cuándo. Si no hay problema, no hay demo.

**Demostración** (20 min), guion:
1. (2 min) Lo que dijeron en el descubrimiento, con sus palabras.
2. (10 min) Una tarea real de un residente de su año, de principio a fin, en el
   simulador: el abordaje, los planos, la fluoroscopia, el error que se marca.
3. (4 min) Lo que ve el jefe de programa: el panel de seguimiento de su
   institución.
4. (4 min) Cómo sería el piloto con ellos y el siguiente paso con fecha.

Se muestra lo que existe. Lo que está en «Próximamente» se nombra como tal.

## 5. Objeciones

Las cuatro personas de D-232 tienen su objeción en Penpot (ver los huecos del
contexto). Mientras se recuperan, las que es razonable esperar, con la
respuesta honesta:

| Objeción | Respuesta |
|---|---|
| «Mis residentes no tienen tiempo» | Un abordaje en el simulador se repasa la noche antes de la cirugía, en el navegador de un computador o una tableta, sin instalar nada (medir cuánto toma antes de decir una cifra) |
| «Ya aprenden en pabellón» | Sirve para llegar al pabellón habiendo visto los planos, no para reemplazarlo |
| «¿Está validado?» | Todavía no hay estudio con residentes; el piloto es justamente para medirlo con su programa. No se dice que está validado |
| «No hay presupuesto» | El piloto no compromete; la propuesta compara con lo que cuesta un curso presencial por residente |
| «¿Y los datos de mis residentes?» | Cuentas activadas por un administrador, espacio propio por institución, respaldos cifrados; lo contractual, en los términos (cuando se publiquen, D-407) |
| «Ya usamos otra herramienta» | Comparar con honestidad (ver competencia en `estrategia.md`) y buscar dónde se complementan |

## 6. Material de ventas

| Pieza | Para | Contenido |
|---|---|---|
| Una página (one-pager) | El jefe de programa, para reenviar a quien firma | Problema, qué hace, piloto, siguiente paso; una cara, PDF |
| Presentación de 8–10 láminas | Reunión con la institución | La demo en láminas, con capturas reales |
| Propuesta de piloto | Tras el descubrimiento | Objetivos, duración, cuentas, criterios de éxito, qué hace cada parte, después del piloto |
| Fichas por alternativa | Uso interno | Una por alternativa (ver `estrategia.md` §9) |
| Preguntas de seguridad y privacidad | La unidad de informática o el comité | Lo que de verdad hace la plataforma con los datos; solo lo comprobado en el código y en los documentos legales |
| Caso de éxito | Ventas siguientes | Solo cuando haya una institución que lo autorice por escrito |

Todo con la paleta y el logo de `docs/marca/` y `estilos.css`, y con capturas
reales. Si se entrega como documento, puede ser `.docx` o PDF con las skills de
documentos; la fuente en Markdown queda en `marketing/ventas/`.

## 7. El piloto

En `/planes`: «una generación, un servicio y el panel de seguimiento… sin
compromiso». En la plataforma, una institución en modalidad piloto dura 15 días
por omisión, con un cupo de cuentas (D-371).

Para que convierta:
- **Criterios de éxito acordados antes de empezar**, por escrito: cuántos
  residentes activos, cuántos abordajes terminados, qué dirá el jefe de programa
  al final.
- **La duración la fija el ciclo docente**, no el valor por omisión: 15 días
  pueden quedarse cortos para una rotación. Se ajusta al crear la institución.
- **Acompañamiento**: correo de inicio a los residentes con su enlace de
  invitación (D-402), revisión a la mitad, informe al final.
- **Informe final para el jefe de programa**: uso por residente (desde
  `actividad` y Estadísticas), lo que más usaron, dónde se equivocaron más, y la
  propuesta de continuidad con fecha.

## 8. Retención y prevención de bajas

En B2B la baja es la institución que no renueva, y se decide meses antes del
vencimiento. Señales que la plataforma ya registra:

- `ultimoAcceso` por cuenta, `actividad` (lecturas, secciones, puntaje del
  simulador), `tiempo-activo`;
- las cuentas del cupo que nunca entraron;
- el cambio de jefe de programa (se sabe hablando, no por datos).

**Salud de la cuenta**, revisada cada mes por institución: porcentaje del cupo
activo en los últimos 30 días, abordajes terminados por residente, tendencia
frente al mes anterior. Verde, amarillo o rojo con umbrales escritos en el
tablero como hipótesis.

Acciones por color:
- **Amarillo**: hablar con el jefe de programa; proponer una sesión con los
  residentes; mostrar lo nuevo.
- **Rojo**: entender por qué (rotación sin pabellón, problema técnico, cambio de
  jefatura) antes de ofrecer nada.

**Revisión trimestral con la institución**: uso, lo que se aprendió, lo que
viene, lo que necesitan. La comparativa de `/planes` promete un «Informe
trimestral» que todavía no existe en el código; hasta que exista, se hace a
mano o se deja de prometer.

**Usuarios individuales**: la reactivación por correo no existe hoy (no hay
correos de reenganche ni de inactividad). Si se propone, es código y decisión,
con algo nuevo de verdad que contar.

Nunca: trabas para irse, cobros sorpresa, «¿seguro que quieres salir?» repetido.
Al vencer, la plataforma bloquea y a los 12 meses borra los datos personales
con exportación previa (D-371, D-403): eso se cuenta con claridad desde la
propuesta.

## 9. Referidos

- **Los residentes cambian de programa y de hospital**: quien lo usó lleva el
  nombre al siguiente. Pedirles, al terminar el piloto, que lo recomienden a su
  próximo jefe de programa.
- **Jefes de programa que se conocen**: la especialidad es pequeña. Uno
  contento presenta a otro en el congreso.
- **Incentivo de dos lados**: algo que valga para quien refiere y para quien
  llega (meses o cuentas extra para los dos programas). Es una decisión de
  precio: va al dueño y a la bitácora.

## 10. Eventos, comunidad y alianzas

- **Congresos y jornadas de residentes**: una demo en vivo del simulador en un
  computador, más que un pendón. Se mide en conversaciones y cotizaciones
  después, no en folletos repartidos.
- **Seminarios en línea de casos** con el traumatólogo: un abordaje con el
  simulador y preguntas. Cuesta sus horas: uno al trimestre es sostenible.
- **Sociedades científicas y universidades**: aval docente, espacio en sus
  jornadas, mención en su sitio (también ayuda al GEO).
- **Industria de implantes**: puede patrocinar, pero toca la independencia
  docente y el contenido clínico. Es una decisión ética del equipo antes que
  comercial.

## 11. Prensa

Ángulos que tiene TraumaHub: un simulador quirúrgico 3D en español hecho en
Chile, que corre en el navegador; un fondo o premio ganado; la primera
institución que lo adopta (con permiso). Comunicado de una página: titular,
primer párrafo con qué, quién, dónde, por qué ahora; una cita del traumatólogo;
datos verificables; contacto. Medios: salud, tecnología, universidades.

## 12. Lo que bloquea hoy

Con D-407 los documentos legales (aviso, contrato y términos) están con el
abogado y **mientras no se publiquen no se crea la primera institución ni se
publican avisos dentro de la plataforma**. Eso frena el piloto real. Lo que sí se
puede avanzar: lista de prospectos, material de ventas, conversaciones de
descubrimiento, demos con una cuenta de demostración.

La **difusión** del panel (D-406) es para avisos del servicio y no tiene baja:
no se usa para promoción. Un correo promocional necesita su forma de darse de
baja (ley 19.496) y una base legal para tratar el correo (ley 21.719, que rige
desde el 2026-12-01 salvo postergación: comprobarlo al usarlo).
