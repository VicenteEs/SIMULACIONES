/**
 * Los tornillos que entran en cada implante con compañeros, en el diámetro en que se usan en esa bandeja. La tabla nació en la prueba
 * de D-439 (cada bandeja trae el destornillador que calza) y la usa también la de D-440 (cada tornillo tiene con qué meterlo): con
 * dos copias, una placa nueva quedaría probada en una y no en la otra.
 *
 * El diámetro importa porque el modelo no basta: el cortical de 4,5 de las placas de 4,5 es el modelo de 3,5 con otro diámetro
 * elegido (D-438), y el de 3,5 en esa bandeja pediría el hexagonal de 2,5, que no trae. Una placa nueva tiene que decir aquí los suyos.
 */
export interface TornilloDelImplante {
  bloqueado: boolean
  diametroMm: number
  deClavo?: boolean
}

const cortical = (d: number): TornilloDelImplante => ({ bloqueado: false, diametroMm: d })
const bloqueado = (d: number): TornilloDelImplante => ({ bloqueado: true, diametroMm: d })

export const TORNILLOS_DE_CADA_IMPLANTE: Readonly<Record<string, readonly TornilloDelImplante[]>> = {
  'placa-lcp-recta-3-5': [cortical(3.5), bloqueado(3.5)],
  'placa-lcp-recta-4-5': [cortical(4.5), cortical(6.5), bloqueado(5)],
  'placa-lcp-anatomica-tibia-proximal': [cortical(3.5), bloqueado(3.5), cortical(6.5)],
  'placa-lc-dcp-3-5': [cortical(3.5)],
  'placa-dcp-4-5': [cortical(4.5), cortical(6.5)],
  'placa-reconstruccion-3-5': [cortical(3.5)],
  'placa-t-3-5': [cortical(3.5)],
  'placa-l-3-5': [cortical(3.5)],
  'placa-tercio-de-cana': [cortical(3.5)],
  'placa-gancho-clavicular-12': [cortical(3.5)],
  'placa-gancho-clavicular': [cortical(3.5)],
  'placa-gancho-clavicular-18': [cortical(3.5)],
  'placa-volar-radio-distal-2-4': [bloqueado(2.4), cortical(2.4), cortical(2.7)],
  'placa-volar-radio-distal-2-4-izquierda': [bloqueado(2.4), cortical(2.4), cortical(2.7)],
  'clavo-tibial-9x330': [{ bloqueado: true, diametroMm: 5, deClavo: true }],
  'clavo-femoral-11x380': [{ bloqueado: true, diametroMm: 5, deClavo: true }],
}
