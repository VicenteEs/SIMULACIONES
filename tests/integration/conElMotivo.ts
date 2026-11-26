/**
 * El fallo de conexión de una prueba de integración, con el motivo delante
 * cuando la base de pruebas se rechazó (P-018, C2).
 *
 * Sin esto la guardia diría «connect ECONNREFUSED 127.0.0.1:1», que es verdad
 * pero no explica nada: esa dirección es la que `tests/setup.ts` pone cuando la
 * base no está marcada como desechable, y quien lee el rojo tiene que saber que
 * no es la base la que se cayó, sino que no se quiso usar.
 */
export function conElMotivo(fallo: string): string {
  const motivo = process.env.MOTIVO_SIN_BASE_DE_PRUEBAS
  return motivo ? `${motivo}\n(Lo que respondió la conexión: ${fallo})` : fallo
}
