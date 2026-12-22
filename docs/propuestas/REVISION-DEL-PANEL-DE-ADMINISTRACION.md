# Revisión del panel de administración

**Pedido del dueño (2026-12-22):** tener el panorama entero del panel —qué funciones y gráficos hay y para qué sirve cada uno—, unificar lo que se repite, sumar lo que falta para administrar mejor y, sobre todo, poder auditar el uso: qué hace cada cuenta, cuántas peticiones, qué descarga.

**Estado (2026-12-22):** aplicada en parte, en D-492 y D-493. El dueño puso una condición: nada que obligue a cambiar el aviso de privacidad. Con eso:

- **Hecho:**
  - el reparto de F3: Seguimiento en tres pantallas (Uso, Auditoría de cuentas y Revisión del contenido);
  - F4.1: Sistema y Monitoreo juntos en «Estado del servidor»;
  - lo repetido, R1 a R9;
  - F2, la página de cada cuenta (D-493), con lo que ya se guarda: cifras de 30 días, la línea «Día por día» con entradas y actos, cuándo usa la plataforma, lo que abrió y la versión del aviso que aceptó. El modal de entradas de Usuarios se retiró: está en la página.

  En la Auditoría de cuentas entra la tabla de las entradas de todas las cuentas: ya se guardaban, y el aviso ya las declara. Los nombres de Usuarios, Uso y Auditoría de cuentas llevan a la página de su cuenta, y las direcciones viejas redirigen.
- **Descartado mientras valga la condición:** F1 entera (anotar las descargas, contar las peticiones de cada cuenta, las alertas nuevas), lo que dependía de ella en F3 y en F2 (las descargas y las peticiones de la página de la cuenta), y F2b, que cuenta las peticiones de una cuenta aunque no las guarde. Pide una versión nueva del aviso y que todas las cuentas lo vuelvan a aceptar.
- **Sin hacer, y no toca el aviso:**
  - De F2: los casos del simulador en sus cifras, los nombres de Comentarios y de la actividad del Resumen como enlace, desactivar y cambiar permisos desde la página, y bajar su línea en Excel.
  - De F3, lo nuevo:
    - el período único;
    - los filtros por institución y por etapa;
    - los gráficos de retención, de fichas que nadie abrió y de uso por institución;
    - los filtros del registro por tipo, IP y título.
  - F4.2 a F4.5: el uso en cada institución, las cuentas dormidas, las acciones en lote y exportar la tabla de cuentas.

El resto del documento es la propuesta tal como se escribió: las tablas describen el panel de antes de D-492. Las decisiones del dueño están marcadas con **Decide el dueño**.

**Cómo se hizo:** leyendo el código de las 22 pantallas de `src/app/(frontend)/admin-panel`, sus consultas (`datos.ts`, `resumen.ts`, los `tablero.ts` de cada carpeta, `src/lib/registro*.ts`, `seguimiento.ts`, `tableroDeActividad.ts`), las colecciones que guardan el rastro (`Entradas`, `RegistroDeAcciones`, `TiempoActivo`, `Actividad`) y las rutas de descarga de `src/app/(frontend)/api`. No se abrió la base ni se tocó ningún servidor.

---

## 1. El panorama

El menú tiene **3 secciones y 20 entradas**. Lo que ve cada uno:

| Quién | Qué ve |
|---|---|
| Editor (docente) | Trabajo, sin Comentarios, Taller ni Estructuras si es de una institución. Resumen recortado a sus módulos. |
| Administrador de una institución | Trabajo, Seguimiento y, de Administración, solo «Usuarios y permisos». Todo recortado a su institución (D-396, D-401). |
| Administrador de TraumaHub | Todo. |

En total hay **unos 40 gráficos y 47 cifras** (las tarjetas con número grande, flecha y línea).

### Trabajo

| Pantalla | Para qué sirve | Gráficos y cifras |
|---|---|---|
| **Resumen** | Lo que se mira al entrar: cómo están las cuentas, el contenido, la cola y la lectura, y qué espera una acción hoy. | Cifras: *Cuentas activas*, *Fichas publicadas*, *Por revisar*, *Lecturas · 7 días*. Gráficos: *Lecturas por día* (30 días, residentes y equipo), *Cuentas por rol* (dona), *Contenido por módulo* (barras: publicadas, validadas, por revisar, borrador). Listas: *Para hoy* (cola, comentarios, solicitudes, cotizaciones, requisitos, respaldo) y *Actividad reciente* (los últimos 5 cambios del equipo). Avisos arriba: solicitudes de cuenta, respaldo viejo, tablas que no responden. |
| **Por revisar** | La cola de fichas de quien entra: devueltas, asignadas y libres. | Cifras: *Por revisar*, *Validadas · 7 días*, *Tiempo medio en cola*, *Devueltas*. Gráficos: *Entradas y salidas de la cola* (por semana), *Cola por módulo*. Lista de fichas. |
| **Contenido** | Los cinco módulos y el material de apoyo, con su listado y su editor. | *Fichas creadas por mes*, *Material de apoyo*, *Editadas hace poco*; en cada listado, las lecturas de cada ficha. |
| **Taller anatómico** | Preparar las piezas del atlas 3D. | Ninguno. |
| **Comentarios** | La bandeja de lo que dejan los residentes en las fichas. | Cifras: *Pendientes*, *Recibidos · 30 días*, *Resueltos*. Gráficos: *Comentarios por semana*, *Dónde se comenta*. |
| **Estructuras** | Las 2.231 piezas anatómicas con su estado, y la subida de planillas. | Avance por región; cifras de la subida. |

### Seguimiento (solo administradores)

| Pantalla | Para qué sirve | Gráficos y cifras |
|---|---|---|
| **Estadísticas** | Cuánto contenido hay, quién lo lee y qué se lee más, en 3, 6 o 12 meses. | *Fichas creadas por mes* (por módulo), *Fichas por módulo* (dona), *Lecturas por mes*, *Lecturas por módulo*, *Cuentas por rol* (barras), *Fichas más leídas*. Filtro «residentes / equipo / todos». |
| **Actividad** | Quién usa la plataforma, qué lee, cuándo estudia y dónde se equivoca en el simulador. | Cifras: *Personas activas*, *Fichas abiertas*, *Marcadas como leídas*, *Casos del simulador*. Gráficos: *Cuándo se estudia* (mapa de calor día × hora), *Dónde se equivocan más*. Tablas: *Por persona*, *Simulador quirúrgico*, *Fichas más leídas*, *Últimas visitas*. |
| **Registro** | Qué hace cada cuenta, cuándo y con qué permisos, y su tiempo activo. | Cifras: *Cuentas activas hoy*, *Tiempo activo hoy*, *Acciones hoy*. Gráficos: *Minutos activos por día* (14 días), *Qué se hace* (dona por tipo). Tablas: *Cuentas, permisos y tiempo* (último acceso, hoy, 7 y 30 días, días activos, sesiones, acciones), *Qué puede hacer cada rol*, *Registro acto por acto* con filtros por cuenta, acción, módulo y fechas. Planilla Excel. |
| **Auditoría** | Si los docentes revisan de verdad lo que entregó el modelo: cuánto editan, cuánto tardan, a qué ritmo. | Cifras: *Validadas*, *Listas para publicar*, *Edición media*, *Señaladas*. Gráficos: *Estado por módulo*, *Cuánto se edita*, *Validaciones por semana*, *Minutos de revisión por revisor*, *Palabras por minuto al validar*. Tablas: *Detalle por revisor*, *Las fichas*. Planilla Excel. |

### Administración

| Pantalla | Para qué sirve | Gráficos y cifras |
|---|---|---|
| **Usuarios y permisos** | Crear, editar, activar, desactivar y borrar cuentas; resolver solicitudes; permisos por módulo; ver las entradas de una cuenta; descargar sus datos. | Lateral: *Por rol* (dona), *Altas por mes*, *Qué puede cada rol*. En una institución, la tarjeta del enlace de invitación y el cupo. |
| **Instituciones** | Crear una institución, cambiar su plazo y su cupo, exportar su contenido. | Ninguno. |
| **Cotizaciones** | La bandeja de lo que se pide desde la portada. | Ninguno. |
| **Equipo** | Dos cosas en una: las tarjetas del equipo de la página pública **y** el tablero de quién revisa qué. | *Carga de revisión por persona*, *Módulos sin revisor*. |
| **Medios de la página** | Fotos y textos de la portada y de `/planes`. | Ninguno. |
| **Difusión** | Un correo, un aviso en la plataforma o los dos, a todos o a un grupo. | Ninguno. |
| **Respaldos** | Crear, descargar y restaurar respaldos de la base. | Cifras: *Último respaldo*, *Tamaño*, *Conservados*, *En disco*. Gráfico: *Tamaño de cada respaldo*. |
| **Monitoreo** | El servidor de producción, las visitas por página y lo que ve Cloudflare. | Servidor: 4 cifras, *Procesador y memoria en 24 h*, *Contenedores*. Visitas (Umami): 4 cifras, *Páginas vistas por día u hora*, *Por lugar*, *Más visitadas*, *De dónde llegan*, *Países*, *Equipos*. Cloudflare: 4 cifras, *Peticiones por día*, *Países*, *Eventos de seguridad*. |
| **Sistema** | Si la plataforma está sana: base, correo, respaldos, atlas, dirección pública, disco. | Tabla de comprobaciones, *Lo que ocupa cada parte*, entorno. |

---

## 2. Lo que se repite

Ocho cosas están en más de un sitio. En las que cuentan distinto, el mismo nombre da números distintos según la pantalla, que es el problema que el propio código intenta evitar una y otra vez (D-238: «dos copias de un filtro acaban contando cosas distintas con el mismo nombre»).

| # | Qué | Dónde aparece | Problema | Qué se propone |
|---|---|---|---|---|
| R1 | **Cuentas por rol** | Resumen (dona), Estadísticas (barras), Usuarios (dona) | Tres gráficos del mismo dato. | Solo en Usuarios. En el Resumen basta la cifra. |
| R2 | **Qué puede cada rol** | Registro (tabla) y Usuarios (lateral) | Repetido. | Solo en Usuarios, que es donde se dan los permisos. |
| R3 | **Fichas creadas por mes** | Contenido y Estadísticas | Repetido. | Solo en Contenido, que es sobre el contenido. |
| R4 | **Lecturas** | Resumen, Estadísticas, Actividad y cada listado de Contenido | Tres unidades distintas: el Resumen cuenta **aperturas** (cada vez que se abre), Estadísticas cuenta **fichas distintas por persona y mes**, y en Actividad la cifra *Fichas abiertas* son aperturas de 30 días mientras la columna *Fichas abiertas* de la tabla de abajo son fichas distintas desde siempre. | Una sola pantalla de uso, y dos nombres fijos en todo el panel: «aperturas» y «fichas distintas». |
| R5 | **Fichas más leídas** | Estadísticas (gráfico) y Actividad (tabla) | Estadísticas cuenta personas en el periodo elegido; Actividad, lectores de siempre, sin periodo. Pueden salir en otro orden. | Una sola, con periodo. |
| R6 | **Una tabla por persona** | Actividad *Por persona*, Registro *Cuentas, permisos y tiempo*, Auditoría *Detalle por revisor*, Usuarios | Para saber todo de una persona hay que abrir cuatro pantallas y un modal. Ningún nombre lleva a ningún sitio. | La ficha de cada cuenta (§4, F2). |
| R7 | **Tiempo activo** | Actividad (mapa día × hora) y Registro (minutos por día) | Mismo dato (`tiempo-activo`), dos pantallas. | En la de uso, juntos. |
| R8 | **Revisores** | Equipo (carga por persona) y Auditoría (detalle por revisor) | El código de Equipo dice que cuenta «como la auditoría» para no discrepar: es la misma tabla en dos sitios. | El tablero pasa a la revisión del contenido; Equipo queda solo para la página pública. |
| R9 | **Disco y respaldos** | Sistema (espacio, respaldo reciente), Monitoreo (disco), Respaldos (en disco), Resumen (Para hoy) | Cuatro lecturas del mismo disco. | Sistema y Monitoreo, una sola pantalla. |

Además, los nombres de Seguimiento no dicen la diferencia: «Estadísticas», «Actividad», «Registro» y «Auditoría» suenan a lo mismo, y **«Auditoría» no audita a las cuentas sino la revisión del contenido**, que es justo lo que confunde ahora que lo que se quiere auditar es a las personas.

### El menú propuesto: de 20 entradas a 17

| Sección | Hoy | Propuesto |
|---|---|---|
| Trabajo | Resumen, Por revisar, Contenido, Taller anatómico, Comentarios, Estructuras | Igual. |
| Seguimiento | Estadísticas, Actividad, Registro, Auditoría | **Uso** (Estadísticas + Actividad + el tiempo activo del Registro) · **Auditoría de cuentas** (el Registro + entradas + descargas + peticiones + alertas) · **Revisión del contenido** (la Auditoría de hoy + el tablero de Equipo) |
| Administración | Usuarios y permisos, Instituciones, Cotizaciones, Equipo, Medios de la página, Difusión, Respaldos, Monitoreo, Sistema | Usuarios y permisos, Instituciones, Cotizaciones, Equipo (solo página pública), Medios de la página, Difusión, Respaldos, **Estado del servidor** (Sistema + Monitoreo) |

---

## 3. Auditar a las cuentas: lo que se guarda hoy y lo que falta

### Lo que la plataforma guarda de cada persona

| Qué | Dónde | Plazo | Dónde se ve |
|---|---|---|---|
| Cada entrada: cuándo, equipo («Chrome en Windows»), IP, país, si echó a otro equipo, cuándo y por qué se cerró | `entradas` (D-388) | 3 meses | Usuarios → menú de la cuenta → «Entradas a la plataforma» (un modal) |
| Cada acto: entró, salió, creó, modificó, publicó, retiró, eliminó, leyó, cambió permisos, exportó, entrada sospechosa… (18 tipos) | `registro-de-acciones` (D-145) | 12 meses | Registro |
| Tiempo activo: segundos por día y por hora, y la última página del día | `tiempo-activo` | — | Registro y Actividad |
| Qué ficha abrió, cuándo fue la última vez, si la marcó leída, sus recorridos del simulador | `actividad` | — | Actividad |
| Tiempo de revisión de cada docente en cada ficha | `sesiones-de-revision` | — | Auditoría |
| Páginas vistas | Umami, **sin persona** (`contador.ts` bloquea `identify` a propósito) | — | Monitoreo, en conjunto |
| Cada petición: ruta, IP, navegador, bytes | **Solo Cloudflare**, 31 días (al detalle, unos 18) | — | En ninguna parte del panel |

### Los huecos

**H1 · Las descargas no dejan rastro.** De las rutas que entregan archivos, solo dos anotan un acto en el registro: los datos de una cuenta (`api/cuentas/[id]/datos`) y el contenido de una institución (`api/instituciones/[id]/contenido`). **No anotan nada:**

- `api/respaldos/[archivo]`: **la base entera**, el archivo más delicado de la plataforma;
- `api/registro/planilla`: qué hizo cada cuenta;
- `api/auditoria/planilla`: el trabajo de cada revisor;
- `api/estructuras/planilla`;
- `api/pdf/[pagina]/[id]`: el PDF de una ficha;
- `pabellon/[archivo]`: los modelos 3D del simulador, que piden sesión (D-419) pero no se cuentan.

Es lo que pasó con la cuenta 4: para saber si alguien bajó algo hubo que reconstruirlo desde Cloudflare, y lo anterior al 20 de noviembre ya no se puede saber (`backups/investigacion-cuenta-4-20261221/INFORME.md`).

**H2 · No hay recuento de peticiones por cuenta.** Ni páginas, ni llamadas a la API, ni archivos, ni rechazos (403). Cloudflare las tiene, pero por IP y no por cuenta, y el panel solo muestra su total diario.

**H3 · No hay una ficha por persona.** Lo de una cuenta está repartido en cinco sitios (R6) y nada enlaza a nada.

**H4 · Una sola alerta.** Hoy solo avisa la entrada «que no parece de una sola persona» (otro país en menos de 2 horas, o turnarse). No avisa de:

- muchas descargas o muchos megas en poco tiempo;
- 403 en serie (alguien probando lo que no le toca);
- un ritmo de peticiones que parece un programa y no una persona;
- un administrador que entra desde una red que nunca usó. Es el caso del 2 de diciembre, 19:46, que sigue sin aclarar.

**H5 · Las alertas solo llegan por correo.** No hay una lista en el panel para ver las de la semana ni marcarlas como revisadas.

---

## 4. Lo que se propone, por fases

En orden de valor para auditar y de cuánto cuesta. Cada fase sirve sola.

### F1 · Las descargas y las peticiones, contadas *(lo más urgente)*

1. **Cada descarga, un acto en el registro.** Una acción nueva, «Descargó», con qué archivo en el detalle, en las seis rutas de H1. Para los modelos 3D no un acto por archivo, que serían decenas por visita al simulador, sino el recuento del punto 2.
2. **Un recuento por cuenta y día**, como el de `tiempo-activo`: una fila por persona y día, no una por petición. Lo que cuenta:
   - páginas vistas;
   - llamadas a la API;
   - archivos protegidos servidos y sus megas (modelos del pabellón, medios, PDF);
   - respuestas 401 y 403;
   - las IP y los países distintos del día.

   Se lleva en memoria en cada proceso y se vuelca una vez por minuto, como el latido. Así no se escribe una fila por petición: con los 62 por segundo de la prueba de carga (D-464), escribir cada una sería otra carga para la base.
3. **Alertas nuevas** (H4), con los umbrales como constantes, como `motivosDeAlerta`: volumen de descarga, 403 en serie, ritmo de programa, administrador desde una red nueva. Al registro y al correo, como la de hoy.
4. **La lista de alertas en el panel** (H5), con «revisada por» y «cuándo». Las sin revisar entran en «Para hoy» del Resumen.

**Decide el dueño:**

- **El aviso de privacidad.** Contar páginas y peticiones de cada persona es un dato nuevo. La regla del proyecto es que el aviso dice solo lo que hace el código (D-294). Hace falta una versión nueva, y con ella **todas las cuentas lo vuelven a aceptar al entrar** (D-292), como pasó con D-388. El punto 1 (descargas en el registro) seguramente cabe en lo que el aviso ya dice del registro; habría que confirmarlo con el texto y con el abogado de E8.
- **El plazo** del recuento: 3 meses como las entradas, o 12 como el registro.
- **A quién se cuenta con detalle.** La pantalla de Actividad promete hoy «no es vigilancia del residente: […] sin tiempos ni recorridos». El Registro ya enseña el tiempo de cada cuenta, así que esa línea ya no es del todo cierta. Hay que elegir:
  - (a) el detalle por persona para todos;
  - (b) el detalle para el equipo, y los residentes solo en conjunto.

  Yo iría por (a), con el aviso dicho claramente: lo que se quiere es auditar cuentas, y una cuenta prestada es de residente tanto como de docente.

**Consecuencias:**

- (+) Una descarga de un respaldo o de una planilla deja nombre, hora e IP. Una cuenta que baja todo en una tarde avisa.
- (−) Una migración nueva, la versión del aviso y una aceptación más para todos.
- (−) Lo que hace el navegador por su cuenta sigue sin verse: lo guardado desde la pestaña, las capturas, lo copiado.

### F2 · La ficha de cada cuenta

Una página nueva, `/admin-panel/usuarios/[id]`, enlazada desde **cada nombre** de todas las tablas del panel (Usuarios, Registro, Actividad, Auditoría, Comentarios, Actividad reciente del Resumen):

- **Cabecera:** rol, institución, estado, alta, último acceso, versión del aviso aceptada, notas del administrador.
- **Cifras de 30 días:** tiempo activo, días activos, sesiones, aperturas, casos del simulador, actos, descargas, peticiones (con F1).
- **Línea de tiempo unificada:** entradas, actos, descargas y alertas, día por día, con IP, país y equipo de cada sesión. Es lo que hubo que armar a mano para la cuenta 4.
- **Sesiones:** cada entrada con su duración y cómo terminó.
- **Qué leyó y qué editó**, con enlace a la ficha.
- **Acciones a mano:** desactivar, permisos, exportar sus datos, descargar su línea de tiempo en Excel.
- **Opcional (F2b): «Peticiones según Cloudflare».** Al abrirla, el panel pide a Cloudflare las peticiones de las IP de las entradas de esa cuenta en las horas de sus sesiones, con el token de análisis que Monitoreo ya usa. No guarda nada nuevo: automatiza lo que se hizo a mano el 21 de diciembre.
  - Solo en producción, 31 días, y al detalle unos 18.
  - Dice la red, no la persona: con una IP compartida salen también las peticiones de otros.

### F3 · Seguimiento en tres pantallas

Según el menú del §2:

- **Uso**: une Estadísticas y Actividad, con un solo criterio de lectura (R4, R5, R7) y un periodo único de 7, 30, 90 o 365 días.
  - Filtros nuevos: **institución** y **etapa de formación** (R1 a R5; el dato ya se guarda en `etapaDeFormacion` y solo lo usa la nota «de primer año»).
  - Gráficos nuevos:
    - *Retención*: de los que entraron por primera vez cada mes, cuántos siguen entrando;
    - *Fichas publicadas que nadie abrió*: contenido que no llega;
    - *Uso por institución*: cuentas activas, tiempo y aperturas.
- **Auditoría de cuentas**: el Registro de hoy, más las descargas, el recuento de peticiones, la lista de alertas y las entradas de todas las cuentas (hoy solo de una en un modal).
  - Filtros nuevos en el acto por acto: por **tipo** (los seis de «Qué se hace», además de las 18 acciones sueltas), por IP y por título.
- **Revisión del contenido**: la Auditoría de hoy, con su nombre verdadero, más el tablero de carga que hoy está en Equipo (R8).

Sale lo duplicado: R1, R2, R3.

### F4 · Administración

1. **Estado del servidor**: Sistema y Monitoreo juntos (R9). Arriba las comprobaciones (¿qué está roto?), después el servidor, el disco y el tráfico.
2. **Uso en cada institución**, dentro de Instituciones: cupo usado, activas en 30 días, tiempo, y cuántos días le quedan al plazo. Es lo que se necesita para renovar o cobrar. Las que vencen en menos de 30 días entran en «Para hoy».
3. **Cuentas dormidas** en Usuarios: filtro «sin entrar hace más de 30, 60 o 90 días» y orden por último acceso. Hoy el último acceso se ve en cada fila, pero no se puede ordenar ni filtrar por él. Sirve para liberar cupos y para cerrar cuentas olvidadas, que son las que se prestan.
4. **Acciones en lote** en Usuarios: activar, desactivar, cambiar rol o enviar enlace de clave a varias cuentas a la vez. Hoy todo es fila por fila.
5. **Exportar la tabla de cuentas** a Excel, con su último acceso y su tiempo.

---

## 5. Lo que recomiendo hacer primero

1. **F1.1, las descargas en el registro.** Es pequeño, no necesita migración (el registro ya existe; solo una acción más en `ACCIONES_DEL_REGISTRO`, que es texto y no un tipo enumerado, justo para no necesitarla) y tapa el hueco más grave: hoy un respaldo de la base entera se puede bajar sin dejar rastro en la plataforma.
2. **F2, la ficha de cada cuenta**, sin F2b. Solo reúne lo que ya se guarda, así que no toca el aviso. Es la pantalla que más ayuda a auditar con lo que ya hay.
3. **F1.2 a F1.4**, cuando el dueño decida el aviso, el plazo y a quién se cuenta.
4. **F3 y F4**, que ordenan y no cambian qué se guarda.

Cada fase deja su entrada en `BITACORA.md`. Las de F1 también llevan su migración, la prueba de `migraciones.test.ts` y la pasada de `conservacion.ts`. Además entran en la exportación de los datos de una cuenta (D-293) y se borran con la cuenta (D-291).
