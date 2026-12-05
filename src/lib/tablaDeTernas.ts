/**
 * Un número para cada terna de enteros distinta, en el orden en que aparecen: 0 la primera, 1 la siguiente…
 *
 * Es lo que hace falta para soldar los vértices que están en el mismo sitio y para repartir puntos por celdas, y se hacía
 * con un `Map` de textos («12,-4,88»). Armar el texto y buscarlo cuesta un microsegundo, y al cargar una pierna o al
 * cortarla se pregunta cientos de miles de veces (D-483). Aquí las ternas van en arreglos planos, con una tabla de
 * dispersión corriente: si el sitio está ocupado por otra, se prueba el siguiente.
 */
export class TablaDeTernas {
  /** Cuántas ternas distintas hay: el número que recibirá la próxima nueva. */
  cuantas = 0
  private readonly mascara: number
  private readonly numeros: Int32Array
  private readonly xs: Float64Array
  private readonly ys: Float64Array
  private readonly zs: Float64Array

  /** `maximo` es el mayor número de ternas distintas que se le van a dar: la tabla no crece. */
  constructor(maximo: number) {
    let tamano = 16
    while (tamano < maximo * 2) tamano *= 2
    this.mascara = tamano - 1
    this.numeros = new Int32Array(tamano).fill(-1)
    this.xs = new Float64Array(tamano)
    this.ys = new Float64Array(tamano)
    this.zs = new Float64Array(tamano)
  }

  /** El sitio de la terna en la tabla, o el libre donde le tocaría estar. */
  private sitio(x: number, y: number, z: number): number {
    const revuelto = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)
    let h = (revuelto ^ (revuelto >>> 15)) & this.mascara
    while (this.numeros[h] >= 0 && (this.xs[h] !== x || this.ys[h] !== y || this.zs[h] !== z)) h = (h + 1) & this.mascara
    return h
  }

  /** El número de la terna, o −1 si no se le ha dado ninguno. */
  buscar(x: number, y: number, z: number): number {
    return this.numeros[this.sitio(x, y, z)]
  }

  /** El número de la terna; si es nueva, el siguiente. */
  numerar(x: number, y: number, z: number): number {
    const h = this.sitio(x, y, z)
    if (this.numeros[h] < 0) {
      this.numeros[h] = this.cuantas++
      this.xs[h] = x
      this.ys[h] = y
      this.zs[h] = z
    }
    return this.numeros[h]
  }
}
