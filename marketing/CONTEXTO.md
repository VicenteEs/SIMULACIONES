# Contexto de marketing de TraumaHub

Lo que toda pieza de marketing necesita saber del producto antes de escribirse:
qué es, para quién, qué se puede afirmar y qué no. Lo lee primero la skill de
marketing (`.claude/skills/marketing/`), y por eso cada dato lleva su fuente: un
dato sin fuente se repite en diez piezas antes de que alguien note que era una
suposición.

Revisado el 2026-12-01. Se rehace cuando cambia el producto, el público, una
regla de la casa o lo que se sabe del cliente (ver la skill, `estrategia.md` §1).
Si algo de aquí contradice al código o a la bitácora, mandan ellos y este
archivo se corrige.

---

## 1. Qué es

Plataforma docente de traumatología en español para residentes, traumatólogos y
kinesiólogos. Cerrada: nada del contenido se ve sin sesión (README, D-020).

**Cinco módulos** (README), en la cadena estudio → exploración → técnica →
ejecución:

1. Biblioteca de patologías
2. Examen físico
3. Técnica AO
4. Simulador quirúrgico: capas, planos de corte, instrumental, fluoroscopia,
   fuerza y complicaciones registradas; «enseña por error» (D-004)
5. Lectura de imágenes: hoy una demostración sin modelo de inferencia, y sin
   trabajo previsto (D-258)

Un sexto, «Planificación con imágenes del paciente», se anuncia como
«Próximamente» y no tiene código.

La pestaña Rehabilitación de las fichas es la puerta al kinesiólogo.

**Estado real del contenido** (cuidado al prometer): la plataforma está
«construida y vacía» y el cuello de botella es la redacción clínica, no el
código (README, D-013). Al 2026-10-18 no había fichas publicadas (unos 2.750
borradores sin publicar, según el documento de postulaciones; seguían en
borrador al 2026-11-16, D-392) y en producción queda **un solo caso de
simulador publicado**, el 11 (clavo tibial), desde que D-463 quitó el de
demostración. **Contar en la base antes de afirmar cuánto hay.**

**La portada en vivo muestra cuatro módulos clínicos** y marca «Interpreta ·
Módulo 05» como «Próximamente»; el formulario de cotización ofrece cuatro.
Una pieza que hable de «los cinco módulos» contradice lo que el visitante ve:
se dice «cuatro módulos, y la lectura de imágenes en camino».

## 2. Público

Decidido en Q-001 → D-258: **herramienta docente para un programa de residencia
de traumatología**, con el simulador por delante. Lo primero que se busca es
tener residentes usándolo: es lo que pedirán una sociedad científica o un
inversionista.

Quién decide qué:
- **Paga**: la institución (hospital, servicio, universidad).
- **Patrocina**: el jefe de programa.
- **Usa**: el residente (R1 a R4), el kinesiólogo, el docente.
- **Influye**: el coordinador académico.

**Las cuatro personas de D-232** (jefe de programa, residente, kinesiólogo,
coordinador académico), cada una con su objeción, el embudo de seis etapas con
pieza y métrica, los mensajes por persona, los canales, un calendario de cuatro
semanas y «lo que no se hace» están escritos **solo en Penpot**, en la página
«Estrategia», y no se han podido leer desde el repositorio (ver Huecos). Son
hipótesis de partida, no resultado de entrevistas.

Mercado: programas de residencia latinoamericanos; el documento de
postulaciones nombra Chile, Ecuador y Bolivia como «por completar».

## 3. Posicionamiento

Diferencia que se declara (documento de postulaciones): **la cadena continua
—estudiar, explorar, conocer la técnica y ejecutarla— en un solo lugar, en
español, en el navegador y con revisor clínico.**

Alternativas que nombra ese documento: Osso VR y PrecisionOS (realidad
virtual), Touch Surgery y AO Surgery Reference, Complete Anatomy y Visible Body,
Mimics, OrthoView y Sectra, Gleamer BoneView. Cualquier dato sobre ellas que se
use en una pieza se comprueba antes con fuente y fecha.

Alternativas del día a día del residente: atlas y libros de abordajes, videos en
línea, mirar en pabellón, cursos con hueso sintético o cadáver.

Titular actual de la portada: «Ensaya la cirugía antes de entrar *al
pabellón.*» (`portada.hero.titular`).

## 4. Pruebas que se pueden usar

- **Piezas del atlas**: la portada las cuenta en vivo del catálogo y no las
  escribe a mano (`Hero.tsx`). 2.231 es la cifra de origen de BodyParts3D; con
  las fascias el catálogo puede pasar de ahí. Si una pieza fuera del sitio
  necesita el número, se cuenta en la base y se pone la fecha.
- **3 planos de corte, 3 proyecciones de fluoroscopia** y el número de módulos
  que no están en mantención (`Hero.tsx`). «Mejor tres cifras ciertas que
  cuatro con una inventada.»
- **Quién lo hace**: un traumatólogo que redacta y publica, y un desarrollador
  que construye el motor, el diseño y los modelos 3D (D-008). «Sobre nosotros»
  muestra la tarjeta de desarrollo y las filas de la pestaña «Equipo».
- **Anatomía de BodyParts3D**, con licencia CC BY 4.0 y su atribución.
- **Revisión clínica**: «cada ficha la revisa una persona» es un texto en
  borrador por confirmar, y no cubre lo que se escribe a mano (README).

**No hay**: testimonios, logos de instituciones, cartas de intención, estudio
con residentes, validación clínica, pilotos hechos, ni instituciones en
producción (P-016). El documento de postulaciones recomienda conseguir cartas
de intención de dos o tres programas.

## 5. Oferta

`/planes`, textos en `src/lib/espaciosDeLaPagina.ts` y qué incluye cada plan en
`src/components/portada/planes.ts` (eso es código, porque es una promesa
comercial):

| Plan | Para quién | Incluye |
|---|---|---|
| Servicio | Un servicio o una unidad docente | Los 5 módulos, hasta 15 cuentas, panel de seguimiento, soporte por correo |
| Programa de residencia (recomendado) | Un programa completo, con varias generaciones | Todo lo de Servicio, cuentas sin tope por generación, casos propios en el simulador, informe de avance trimestral |
| Institución | Universidades y redes de hospitales | Todo lo de Programa, varias sedes y especialidades, acceso para kinesiología, puesta en marcha acompañada |

Todos con precio «A medida · según residentes». **Piloto**: una generación, un
servicio y el panel de seguimiento, sin instalar nada y sin compromiso de
continuar. En la plataforma, una institución piloto dura 15 días por omisión y
tiene un cupo de cuentas (D-371).

**El llamado a la acción es «Cotizar»**, con el mismo texto en la barra, la
portada y el cierre (D-236). El formulario guarda en `cotizaciones` (estados
nueva, en conversación, cerrada; tramos de residentes 1–5, 6–10, 11–20, más de
20; se borra a los 12 meses, D-290) y manda un acuse y un aviso a los
administradores.

**Precio**: no hay tarifa ni unidad de cobro decididas (pendiente desde D-231).
El documento de postulaciones habla de «suscripción institucional». Desde el
2026-11-29 hay una **propuesta sin decidir**:
- por programa, en tramos de residentes, de $1.150.000 a $2.490.000 netos al
  año, todos bajo 100 UTM con IVA;
- plan individual solo cuando haya contenido y forma de cobrar.

Está en `estrategia/2026-11-29-precios.md`, con los datos de mercado. No se
cita como precio vigente hasta que el dueño la apruebe.

**No hay forma de cobrar**: ni código de pagos ni vencimiento por cuenta
individual. Solo las instituciones tienen cupo y vencimiento (D-371).

## 6. Voz

- Un colega que sabe y no presume: precisa, cálida, sin superlativos.
- **Tú** en la portada, `/planes`, el registro y el acuse de la cotización.
  **Usted** en `/entrar`, dentro de la plataforma y en los correos de cuenta.
  Unificarlo es una decisión pendiente del dueño (D-236).
- Castellano de Chile, comillas latinas «así», punto de miles y coma decimal.
- Paleta tomada del logotipo (`estilos.css`): `--tinta #0c1a38`,
  `--marca #12509e`, `--cian #1e9fe0`, `--papel #eef1f7`, un color por módulo
  (`--mod-1` a `--mod-5`). Letra Inter Variable. Logotipos en `docs/marca/`.
  No hay manual de marca escrito; los tokens están en Penpot (D-232).

## 7. Reglas de la casa

No se cambian sin el dueño, y si él las cambia, va a la bitácora:

1. **Marketing sin inventar** (D-231, D-232): sin testimonios, logos, cifras,
   urgencia ni escasez que no existan; sin precios mientras no se decidan; las
   metas que no tienen historia llevan la marca «hipótesis». Una persona de
   ejemplo se lee como una persona, por eso se quitaron del equipo.
2. **No prometer de más**: se han corregido frases que prometían lo que la
   plataforma no hace (D-236, D-237, D-274). Prometer una función que no existe
   es el mismo error.
3. **Plataforma cerrada** (D-020, D-236): sin sesión, solo la portada,
   `/planes`, `/entrar`, `/registro` y pocas más. Nada de contenido clínico a la
   vista sin una decisión.
4. **Textos públicos en «Medios de la página»** (D-235), no en el código.
5. **Lo escrito a mano pasa por `ruta()`** (AGENTS.md).
6. **Lo legal manda** (D-407): hasta que se publiquen el aviso, el contrato y
   los términos, ni avisos dentro de la plataforma ni primera institución.
7. **La difusión del panel es para avisos del servicio** y no tiene baja
   (D-406): no se usa para promoción.
8. **Lo que sale hacia afuera lo hace el dueño**: correos, publicaciones,
   anuncios, gasto. La skill lo deja escrito.
9. **Cambios en servidores, DNS o Cloudflare, de a un paso** con su explicación
   y el OK del dueño.
10. **Lo clínico lo revisa el traumatólogo** antes de salir.

## 8. Canales y material

- **Propios**: la portada y `/planes` (hoy sin indexar), el correo
  `contacto@traumahub.cl` (`docs/CORREO.md` todavía nombra la dirección
  anterior), la campana y el correo de la plataforma (solo servicio).
- **Material que ya existe**: videos y capturas del simulador y de la lupa; los
  videos de marketing de `marketing/contenido/` (la cirugía, D-471; el
  promocional 2, D-472; «Equivócate aquí», D-473), sin publicar; los
  tableros y tokens de Penpot, el documento de postulaciones
  (`docs/DOCUMENTO-BASE-PARA-POSTULACIONES.pdf`), los logotipos.
- **No existe**: cuenta en redes («por definir»), presentación comercial, una
  página de una cara, propuesta de piloto, demo pública, imagen para compartir
  (se borró, D-233), correo a jefes de programa (se borró, D-233).

## 9. Medición

- **Umami** (D-408): visitas por página y sitio de origen; sin cookies, respeta
  «no rastrear»; **sin eventos y sin consulta, así que los UTM se pierden**
  (`ContadorDeVisitas.tsx`). La pestaña «Monitoreo» lo muestra con el servidor
  y Cloudflare.
- **Panel**: Resumen (cuentas activas, cotizaciones nuevas), Estadísticas y
  Actividad (aperturas, cuándo se estudia, dónde se equivocan más).
- **La base**: `cotizaciones`, cuentas pendientes, `ultimoAcceso`, `actividad`,
  `tiempo-activo`.
- **Search Console**: no consta que esté configurado.

## 10. Hallazgos abiertos

Promesas o textos que no cuadran con el producto (comprobado el 2026-11-28):

- El cierre de `/planes` dice «Seis campos, dos minutos» y el formulario tiene
  siete.
- La comparativa promete «Informe trimestral» y «Varias sedes», sin
  implementación en `src`.
- `/planes` dice «Los 5 módulos» y la comparativa marca «…e imágenes» en los
  tres planes, mientras la portada marca el módulo 05 como «Próximamente».
- Los botones de `/planes` llevan todos a `/#cotizar` y el formulario no sabe
  qué plan se eligió.
- «¿Cuánto tarda la respuesta?» no da un plazo.
- La bajada del titular habla de «una biblioteca clínica revisada» con la
  plataforma casi sin fichas publicadas.
- «Agendar una demostración» solo abre un correo.
- La tercera tarjeta de «El problema» es una propuesta sin confirmar (D-272), y
  varios textos comerciales siguen como borrador (D-231, D-235).
- Todo el sitio está en `noindex` por dos lados (`layout.tsx` y
  `next.config.mjs`; el `public/robots.txt` se retiró). **D-474 decidió abrir
  `/` y `/planes` solo en `traumahub.cl`**, y desde el 2026-12-01 está desplegado
  en producción (`robots.ts`, `sitemap.ts`, `buscadores.ts`; P-019 E5, verificado
  por fuera a través de Cloudflare). ved y las instituciones siguen cerrados.
  Falta lo del dueño: Search Console y revisar Cloudflare, de a un paso.
- `docs/CORREO.md` está desactualizado respecto de la dirección de producción.
- **En el simulador, la safena mayor y el nervio safeno van bajo la fascia**
  (todos los vasos y nervios en el plano del músculo, P-012 E6), y en la
  pierna son subcutáneos. Una incisión de piel sobre la safena no la lesiona
  en el simulador. Mientras siga así, ninguna pieza puede decir que la consola
  detecta la lesión de un vaso superficial con el bisturí de piel. Encontrado al grabar «Equivócate
  aquí» (D-473, 2026-11-29); lo decide el traumatólogo.

## 11. Huecos

Lo que una estrategia necesita y no está. Cada uno con quién lo resuelve:

| Hueco | Quién lo resuelve |
|---|---|
| La estrategia de D-232 está solo en Penpot, sin respaldo posterior al 2026-10-31: pasarla a `marketing/ESTRATEGIA.md` | El dueño levanta Penpot y la skill la transcribe |
| Unidad de cobro, precio y condiciones del piloto | El dueño |
| Qué es el «primer valor» de un residente | El dueño y el traumatólogo |
| Tú o usted en toda la plataforma | El dueño |
| Abrir la portada y `/planes` a los buscadores | El dueño |
| Tamaño del mercado: cuántos programas y residentes hay. **En buena parte resuelto el 2026-11-29**: unos 300 residentes en Chile y unos 6.500–7.100 en la región (`estrategia/2026-11-29-precios.md` §3). Falta el total nacional de programas acreditados | Investigación con fuentes públicas |
| Entrevistas que confirmen o tumben las personas | El equipo, con la guía de la skill |
| Cartas de intención de 2 o 3 programas | El traumatólogo |
| Redes sociales: cuáles, con qué cuenta | El dueño |
| Dónde se lleva el ciclo comercial más allá de `cotizaciones` | El dueño |
