import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// La cintilla iliotibial pasa a ser fascia (D-468): se abre con la fascia lata,
// de un solo corte, como en pabellón. Para los modelos basta el código
// (`PAPEL_POR_NOMBRE`, que se lee del nombre original que trae cada objeto),
// pero una fila declarada en el caso manda sobre el archivo, y el botón de
// rellenar del taller la dejó «músculo» donde se pulsó antes de este cambio: el
// caso 11, en ved y en Contabo, el 2026-11-28. Sin esto, el taller y la consola
// de ese caso dirían cosas distintas de la misma pieza.
//
// Solo datos, ninguna columna: la instantánea es la de la migración anterior.
// Solo las filas «músculo», que son las que nadie eligió; una que alguien puso
// a mano en otro papel se queda con el suyo. También en las versiones, para que
// volver a una versión anterior del caso no la devuelva al músculo.

const CINTILLA = 'Cintilla\\_iliotibial%'

// Una orden por tabla y no las dos en el mismo `execute`: con el patrón como parámetro la consulta va preparada, y
// PostgreSQL no admite dos órdenes en una consulta preparada («cannot insert multiple commands into a prepared
// statement»). El despliegue se pararía en esta migración.
const TABLAS = ['cirugias_piezas', '_cirugias_v_version_piezas']

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const tabla of TABLAS) {
    await db.execute(sql`
     UPDATE ${sql.identifier(tabla)} SET "rol" = 'fascia' WHERE "rol" = 'musculo' AND "nodo" LIKE ${CINTILLA};`)
  }
}

// Vuelve al músculo toda cintilla que sea fascia, también una que alguien
// hubiera puesto así a mano después: no queda rastro de cuál era cuál.
export async function down({ db }: MigrateDownArgs): Promise<void> {
  for (const tabla of TABLAS) {
    await db.execute(sql`
     UPDATE ${sql.identifier(tabla)} SET "rol" = 'musculo' WHERE "rol" = 'fascia' AND "nodo" LIKE ${CINTILLA};`)
  }
}
