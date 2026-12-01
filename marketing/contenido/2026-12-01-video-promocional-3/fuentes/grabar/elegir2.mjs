// Como `elegir`, pero sin confundir el instrumento de la mesa con su fila «en uso», que empieza con el mismo nombre:
// pulsar la fila abre su menú y la mano sigue vacía.
export async function elegir2(pagina, familia, nombre) {
  const buscar = () => pagina.evaluate((n) => {
    const b = [...document.querySelectorAll('.barra-instrumental button')].find((x) => !x.classList.contains('barra-instrumental-en-uso-fila') && !x.closest('.barra-instrumental-en-uso') && x.innerText.replace(/\s+/g, ' ').trim().replace(/^\d+\s*/, '').startsWith(n))
    if (!b) return false
    b.click(); return true
  }, nombre)
  if (await buscar()) return true
  await pagina.evaluate((f) => [...document.querySelectorAll('button.barra-instrumental-familia')].find((b) => (b.getAttribute('aria-label') || '').startsWith(f))?.click(), familia)
  await pagina.waitForTimeout(700)
  return buscar()
}
