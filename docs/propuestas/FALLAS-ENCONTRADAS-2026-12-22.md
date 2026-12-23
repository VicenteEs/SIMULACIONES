# Fallas encontradas el 2026-12-22 y plan para arreglarlas

> **Estado, el mismo 22 de diciembre:** las cinco están arregladas, y otras tres que
> salieron después (F6 a F8, al final). El detalle está en `BITACORA.md`: F1 y F4 en
> D-494, F2 en D-495, F3 en D-496, F5 en D-497, F6 en D-498, F7 en D-500 y F8 en
> D-499. Sin commitear ni desplegar todavía.

Búsqueda hecha después de desplegar D-492 y D-493 (`0f35032`), sobre el panel y lo
que lo rodea. Cada falla está confirmada: reproducida con datos en una base
desechable, vista en el navegador o medida en los servidores. Donde solo se pudo
confirmar en el código, se dice. Ninguna pide tocar el aviso de privacidad ni una
migración.

## Cómo se buscó

- **Producción y ved:** conteos de solo lectura en la base, registros de la
  aplicación, el registro del último despliegue y las peticiones con error de los
  últimos 3 días en Cloudflare.
- **Local:** la suite entera con su cobertura. Después, el panel completo con
  `next dev` a la hora de Chile, como el servidor, y el navegador a la hora de
  este equipo (UTC+1), como el del dueño. Una base desechable con contenido de
  demostración y seis cuentas, y la consola mirada pantalla por pantalla.

## F1 · La bandeja «Por revisar» enseña 1000 fichas y dice que son 1000 · alta

**Qué pasa.**
- `admin-panel/revision/page.tsx` lee las revisiones con `limit: 1000`, de la más
  antigua a la más nueva.
- La pestaña de la vista abierta no se cuenta: usa el largo de esa lista
  (`filas.length`). El subtítulo dice «1000 fichas en esta vista».
- No aparece ningún aviso de que faltan fichas.
- Las 1671 más nuevas no salen hasta que se resuelvan las de delante.
- «· N asignadas a usted» se cuenta solo dentro de esas 1000.
- El resumen del panel y el número de la barra lateral sí cuentan de verdad, así
  que dicen 2671 mientras la bandeja dice 1000.

**Confirmado.**
- En la base desechable, con 1205 fichas por revisar, la misma consulta trae 1000
  y su `totalDocs` dice 1000. El recuento aparte da 1205.
- En Contabo hoy hay 2671 por revisar: 1693 de patologías, 710 de casos AO, 226 de
  maniobras y 42 de Interpreta. Un editor de patologías solo ya pasa del tope.

**Plan.**
1. Contar las tres pestañas con `payload.count`, también la abierta, y contar
   aparte las asignadas a la cuenta.
2. Paginar la lista, por ejemplo de 200 en 200 con «Anteriores · Siguientes» en
   la dirección (`?pagina=`). El orden se mantiene: primero las que llevan más
   tiempo esperando.
3. Una prueba de integración con más fichas que una página: la pestaña dice el
   total y la segunda página trae las que faltan.

## F2 · Dos fechas salen con la hora del navegador · media

**Qué pasa.**
- Dos componentes del navegador formatean la fecha sin `timeZone`. Todo el resto
  del panel la fija en Chile (D-236).
- `TablaDocumentos.tsx` es la columna «Editada» del listado de cada módulo.
- `RevisionEnElEditor.tsx` son las firmas del médico y del kinesiólogo en el
  editor, además en formato de 12 horas.
- Desde un equipo con otra hora, como el del dueño, una ficha editada entre las
  20:00 y las 24:00 de Chile sale con el día siguiente, y la firma 4 horas más
  tarde.
- En el editor, además, el texto del servidor y el del navegador no coinciden.
  React lo da como error y vuelve a dibujar la caja de revisión entera en el
  navegador.

**Confirmado en el navegador.**
- Ficha editada el 21 de diciembre a las 22:30 de Chile: el listado dice «22 dic
  2026».
- Su firma dice «22 dic 2026, 02:30 a. m.».
- La consola dice «Hydration failed» con las dos versiones: «21 dic 2026, 10:30
  p. m.» del servidor y «22 dic 2026, 02:30 a. m.» del navegador.

**Plan.**
1. Poner `timeZone: 'America/Santiago'` en los dos sitios, y en el editor el
   formato de 24 horas, como las tablas de auditoría desde D-493.
2. Mejor todavía, un solo formateador de fechas en `src/lib`, para que el próximo
   componente no lo olvide.
3. Una prueba que recorra los componentes del navegador y falle si alguno
   formatea una fecha sin `timeZone`.

## F3 · Una sola fila mala deja sin títulos a todo un módulo · media, latente

**Qué pasa.**
- `titulosDeFichas.ts` pregunta por todas las fichas de un módulo en una sola
  consulta (`id in (…)`).
- Si entre los identificadores hay uno que no es número, o uno mayor de lo que
  cabe en la columna, PostgreSQL rechaza la consulta entera (`22P02`).
- Entonces todas las fichas de ese módulo salen como «no se pudo leer el título»,
  también las que existen.
- Afecta a «Uso», a la página de cada cuenta y a «Comentarios».

**Cómo puede entrar esa fila.**
- `exigirIdentificador` (`src/lib/validacion.ts`) acepta letras y hasta 64
  caracteres.
- `anotar`, en `acciones/actividad.ts`, escribe la visita sin comprobar que la
  ficha exista.
- Una cuenta de lector puede llamar a esa acción desde la consola del navegador
  con cualquier texto. La matriz de roles crea filas así como lector.

**Confirmado.**
- En local, con las filas que dejan las pruebas de integración, «Uso» dice
  «Biblioteca de patologías, ficha #90: no se pudo leer el título», y la ficha 90
  existe.
- Hoy no hay ninguna fila así ni en Contabo ni en ved: es una falla latente.

**Plan.**
1. En `leerTitulosDeFichas`, apartar los identificadores que no sean un número de
   1 a 9 cifras y darlos por «eliminada» sin preguntar por ellos.
2. En `anotar`, exigir un identificador numérico. Las fichas de los cinco módulos
   tienen todas número de fila.
3. Una prueba con una fila mala que compruebe que las demás fichas siguen
   saliendo con su título.

## F4 · «Comentarios» enseña 500 y no dice que hay más · baja

**Qué pasa.** La bandeja lee `limit: 500` y no avisa si hay más. Cotizaciones,
Instituciones y Usuarios sí lo dicen (`hayMas`, `sinMostrar`). Las cifras de
arriba no se equivocan, porque se cuentan aparte.

**Confirmado solo en el código:** en Contabo hay 3 comentarios.

**Plan.** Pasar `hayMas={listado.totalDocs > TOPE}` como en Cotizaciones y decirlo
en la bandeja.

## F5 · La compilación mete el proyecto entero en la imagen · baja

**Qué pasa.**
- La compilación de producción avisa 8 veces de «Dynamic filesystem access causes
  tracing of the whole project».
- Los avisos salen de `respaldosServidor.ts` (líneas 125, 135, 153, 278 y 299) y
  de `api/subidas/[coleccion]/route.ts` (213 y 216).
- Por eso el contenedor de Contabo lleva `src/` (54 MB), `scripts/`, el
  `Dockerfile`, los compose y las configuraciones.
- No se sirve nada de eso al público, pero la imagen pesa más y el despliegue
  tarda más.

**Confirmado** en el registro del despliegue de hoy en Contabo y con `ls /app`
dentro del contenedor.

**Plan.**
1. Marcar esas llamadas con `/*turbopackIgnore: true*/`, o acotar su ruta a la
   carpeta de respaldos o de medios.
2. Comprobar que la compilación sale sin el aviso y que `/app` ya no trae `src/`.
3. Probar el respaldo y la subida en ved antes de Contabo.

## Lo que se miró y está bien

- **Cloudflare:** ningún error 5xx en 3 días.
  - Los 403 y 404 son de rastreadores (`/.env`, `/.git/config`, `/api/config`…)
    y de mapas de fuente que no se publican.
  - Los 404 de `/cdn-cgi/l/email-protection` son la página propia de Cloudflare
    para los correos protegidos. Los correos de la portada sí se descifran.
- **`/api/cambios`:** sus 401 son sesiones que caducaron con la pestaña abierta.
  Solo se abre con sesión.
- **Registros:** limpios en Contabo y en ved después del despliegue.
- **Difusión:** lee todas las cuentas sin tope.
- **Usuarios, Cotizaciones e Instituciones:** dicen cuándo no enseñan todo.
- **Revisiones en «en revisión» sin asignar:** las 12 de Contabo son de fichas con
  una firma o con ediciones, que es un estado válido.

## Orden propuesto

F1, F3, F2 y F4 en una sola vuelta: son de código del panel, con una prueba cada
una y sin migración. Después, las comprobaciones de siempre y el despliegue en ved
y Contabo. F5 aparte, porque toca la compilación y se prueba en ved antes.

## Las que salieron después

### F6 · Los listados de los módulos se cortaban en 500 y en 200 · alta para quien escribe · arreglada

- La biblioteca pedía 500 fichas y Técnica AO, Imágenes y el simulador, 200. No lo
  decían.
- **Confirmado en Contabo:** 1773 patologías y 711 técnicas. Un editor o un
  administrador no encontraba las demás ni buscándolas por su nombre. Un residente
  solo ve lo publicado, que hoy no llega al tope.

### F7 · Los códigos AO con letra no enlazaban con nada · media · arreglada

- `2R3`, `2U1` o `4F2` no se leían: la ficha se quedaba sin «Continúe con» y la
  técnica sin su imagen.
- **Confirmado** en el navegador con una ficha de `2R3` y su técnica, y en Contabo:
  5 patologías tienen un código así.

### F8 · Una franja gris a la derecha en el teléfono · baja · arreglada

- Era la sombra del menú cerrado, que asomaba en todas las páginas.
- **Confirmado** en las capturas del teléfono, antes y después.
