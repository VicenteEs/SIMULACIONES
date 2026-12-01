# Borrador: ficha y técnica de la fractura oblicua del peroné distal

> **Borrador sin revisar. Escrito el 2026-12-01 para que lo revise el traumatólogo.**
> **No está cargado en ninguna base ni publicado en ninguna parte.** Lo clínico
> —clasificación, indicaciones, abordaje, complicaciones, rehabilitación y
> bibliografía— está en blanco a propósito, con las preguntas que cada sección
> tiene que contestar. Lo único escrito es lo que el simulador midió en el caso
> 2837, y eso es un modelo de práctica, no un paciente.

## Para qué sirve este documento

El 2026-11-30 el traumatólogo observó que «las fracturas diafisiarias de tibia
se operan con clavo endomedular» y pidió «una fibula baja». El video
promocional se rehízo con esa cirugía (D-476), y la plataforma todavía no tiene
ninguna ficha ni caso AO del peroné distal. Este borrador deja armado el
esqueleto para cargarlo sin rehacerlo: sigue los campos de
`src/collections/Patologias.ts` y `src/collections/CasosAO.ts` y el orden de
`docs/COMO-ESCRIBIR-UNA-FICHA.md`.

Cómo se usa:

1. El traumatólogo escribe encima de cada **«Por confirmar»**, o tacha lo que no
   corresponda.
2. Lo que ya está medido en el simulador (cuadros «Lo que midió el simulador»)
   se puede citar tal cual, pero **solo como descripción del caso de práctica**,
   nunca como indicación clínica.
3. Con eso resuelto, se carga en el panel (Contenido → Patologías y Casos AO)
   como borrador y se revisa con «Ver como residente» antes de publicar.

**Reglas que se respetan:** el contenido es propio o está licenciado (no se
copian párrafos de ningún manual), y todo lo clínico lo firma el traumatólogo.

---

## Parte 1. La ficha de la patología (Contenido → Patologías)

### Identificación

| Campo | Propuesta | Estado |
|---|---|---|
| Nombre | Fractura del peroné distal | Por confirmar |
| Subtítulo | Adulto · trazo oblicuo del maléolo lateral | Por confirmar |
| Segmento | Tobillo | **Ver si existe en «Segmentos anatómicos»; si no, crearlo antes** |
| Código AO/OTA | `4F2`, que es como la plataforma escribe el peroné distal (`src/atlas/codigosAO.ts`, AO/OTA 2018). El subgrupo A/B/C y el equivalente en la edición anterior los confirma el traumatólogo | **Por confirmar por el traumatólogo** |
| Tipo | Trauma | Por confirmar |

### Pestaña 1 · Definición

Bloques propuestos: **Texto** (qué es y a quién afecta) y una **Advertencia** de
tono «Atención» si procede.

| A contestar | Texto |
|---|---|
| ¿Qué es esta fractura y dónde se ubica? | Por confirmar |
| ¿A quién afecta y cómo se produce con más frecuencia (epidemiología)? | Por confirmar |
| ¿Qué lesiones se asocian y no hay que dejar pasar (ligamentos, sindesmosis, maléolo medial o posterior)? | Por confirmar |

### Pestaña 2 · Mecanismo

Bloques propuestos: **Texto** y una **Preparación anatómica** (la pierna con la
tibia y el peroné, preparada antes en el Taller anatómico).

| A contestar | Texto |
|---|---|
| ¿Cuál es el mecanismo típico de una fractura oblicua del peroné distal? | Por confirmar |
| ¿Cómo se relaciona el mecanismo con el trazo y con las lesiones asociadas? | Por confirmar |

> **Lo que midió el simulador.** El trazo del caso 2837 corre a unos 43° del eje
> del hueso (se midió sobre el hueso reducido, con 97 puntos y 0,18 mm de
> residuo). Es la geometría del modelo, no un criterio de clasificación.

### Pestaña 3 · Clasificación

Bloque propuesto: **Tabla de clasificación** (código y descripción, como la de
las otras fichas).

| Clasificación | Filas que debe tener | Estado |
|---|---|---|
| AO/OTA (`4F2`) | Los subgrupos y su definición | **Por confirmar** |
| Weber (Danis-Weber) | Los tres tipos y su relación con la sindesmosis | **Por confirmar** |
| Lauge-Hansen, si el equipo la usa | Los tipos y sus mecanismos | **Por confirmar si se incluye** |

### Pestaña 4 · Evaluación

Bloques propuestos: **Texto**, **Lista clínica** (examen) e **Imagen** (cada
proyección).

| A contestar | Texto |
|---|---|
| ¿Qué se busca en el examen inicial (partes blandas, estado neurovascular, dolor medial, sindesmosis)? | Por confirmar |
| ¿Qué proyecciones se piden y qué se mide en cada una? | Por confirmar |
| ¿Cuándo se pide una imagen más (tomografía, estrés)? | Por confirmar |

### Pestaña 5 · Manejo

Bloques propuestos: **Texto** (criterios), **Advertencia** (error frecuente) y
un enlace a la técnica AO de la Parte 2.

| A contestar | Texto |
|---|---|
| ¿Cuándo es conservador y cuándo quirúrgico? Criterios de decisión | **Por confirmar** |
| ¿Qué fijación se elige según el tipo de trazo? | **Por confirmar** |
| ¿Qué abordajes se usan y cuándo? | **Por confirmar** |
| ¿Cuándo se evalúa la sindesmosis durante la cirugía? | **Por confirmar** |
| Complicaciones que hay que prevenir y cómo | **Por confirmar** |

### Pestaña 6 · Rehabilitación

Esta pestaña la abre la plataforma al equipo de kinesiología. Además de los
bloques lleva **Fases de rehabilitación** (periodo, objetivo, qué se trabaja,
criterio para progresar).

| Fase | Periodo | Objetivo | Qué se trabaja | Criterio para progresar |
|---|---|---|---|---|
| 1 | Por confirmar | Por confirmar | Por confirmar | Por confirmar |
| 2 | Por confirmar | Por confirmar | Por confirmar | Por confirmar |
| 3 | Por confirmar | Por confirmar | Por confirmar | Por confirmar |

**Bibliografía:** la elige el traumatólogo. No se cita ninguna que no se haya
leído.

---

## Parte 2. La técnica AO (Contenido → Casos AO)

### Cabecera

| Campo | Propuesta | Estado |
|---|---|---|
| Título del caso | Fractura oblicua del peroné distal: tornillo de tracción y placa de neutralización | Por confirmar |
| Código AO/OTA | El mismo de la ficha | **Por confirmar** |
| Manejo que enseña | **Placa** (así aparece entre las alternativas de manejo de su código) | Por confirmar |
| Procedimiento | Resumen de dos o tres líneas de la técnica | Por confirmar |

### Pasos de la cirugía

Cada paso lleva **título**, **qué se hace**, **principio AO en juego**, una
**nota técnica** (opcional) y, si existe, un **modelo 3D del paso**. En «Lo que
midió el simulador» está lo que el caso 2837 dio al operarlo; es un dato de
práctica, y el texto clínico de «Qué se hace» y «Principio» lo escribe el
traumatólogo.

| # | Título del paso | Qué se hace | Principio AO en juego |
|---|---|---|---|
| 1 | Abordaje lateral | Por confirmar | Por confirmar |
| 2 | Reducción | Por confirmar | Por confirmar |
| 3 | Tornillo de tracción | Por confirmar | Por confirmar |
| 4 | Preparación del lecho de la placa | Por confirmar | Por confirmar |
| 5 | Placa de tercio de caña, de neutralización | Por confirmar | Por confirmar |
| 6 | Tornillos de la placa | Por confirmar | Por confirmar |
| 7 | Control con fluoroscopia | Por confirmar | Por confirmar |
| 8 | Cierre por planos | Por confirmar | Por confirmar |

> **Los principios AO** de la columna final son los de la técnica en general; a
> qué paso corresponde cada uno lo decide el traumatólogo, no este borrador.

### Lo que midió el simulador

Es lo que dio la consola del simulador al operar el caso 2837 de punta a punta.
Se anota porque el traumatólogo puede querer usarlo como ejemplo numérico en
una nota técnica. **No son indicaciones.**

| Paso | Lo medido en el caso de práctica |
|---|---|
| Reducción | De 4,3 mm de desplazamiento, 10,8° de angulación y 2,9 mm de diástasis a 0,1 mm, 0,2° y 0,1 mm. |
| Tornillo de tracción | Cortical de 3,5 × 22 mm, de delante atrás. Orificio de deslizamiento de 3,5 mm en la cortical cercana y de 2,5 mm en la lejana; avellanado, medida y machuelo. Va a unos 46° del eje y es perpendicular al trazo. La consola dice que comprime 1,0 mm y que la diástasis baja a 0. |
| Periostio | Despegado solo bajo la placa: unos 410 mm². |
| Placa | De tercio de caña, de 6 agujeros y 78 mm. Moldeada con la plantilla de aluminio y la grifa: 4 dobleces entre agujeros, con 49° de flexión y 7° de torsión en total. Toca el 29 % de su cara, a 1,2 mm de media. |
| Tornillos de la placa | Tres por fragmento, perforados con la broca de 2,5 mm y medidos: corticales de 3,5 bicorticales de 20, 18 y 16 mm en el proximal; en el distal, uno cortical de 18 mm junto al foco (2 mm menos de lo que pedía el medidor) y dos esponjosos de 4,0 mm unicorticales de 16 y 14 mm frente al astrágalo, que no entran a la articulación. |
| Resultado final | 0,1 mm de desplazamiento, 0,2° de angulación y 0 mm de diástasis, con siete tornillos. |
| Cierre | Fascia con Vicryl 2-0 corrido (32 puntadas), subcutáneo con Vicryl 3-0 corrido y piel con 14 puntos simples de Nylon 3-0. |

**Lo que el simulador no dice y el traumatólogo tiene que decidir:**

- si un tornillo de tracción y una placa de neutralización es la fijación que se
  enseña para este trazo, o solo una de las dos;
- si los dos esponjosos de abajo son una práctica que se recomienda o un detalle
  de la geometría del modelo;
- qué se hace con la sindesmosis y con el maléolo medial después de fijar;
- cuánto se espera de una reducción «aceptable»: los 0,1 mm del modelo no son un
  estándar para un paciente.

---

## Lo que falta para cargarlo

| Qué | Quién | Cómo se comprueba |
|---|---|---|
| Completar y corregir todo lo marcado «Por confirmar» | Traumatólogo | Que no quede ninguna celda con ese texto |
| Revisar los cuadros «Lo que midió el simulador» | Traumatólogo, con quien opera el simulador | Que cada cifra se lea igual en la consola del caso 2837 |
| Crear el segmento «Tobillo», si no existe | Quien administra | Que aparezca en «Segmentos anatómicos» |
| Preparar la preparación anatómica del peroné y la tibia en el Taller | Quien administra | Que se elija en el bloque «Preparación anatómica» |
| Cargar la ficha y el caso AO como **borrador** | Quien administra | «Ver como residente» después de publicar |

**No se publica nada hasta que el traumatólogo diga que está revisado.**
