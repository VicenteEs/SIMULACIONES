// Elige un instrumento de una familia de la mesa: abre la familia si hace falta y pulsa el primero cuyo texto empiece así.
export async function elegir(pagina, familia, comienzo) {
  const buscar = () => pagina.evaluate((c) => {
    const b = [...document.querySelectorAll('.barra-instrumental button')].find((x) => x.innerText.replace(/\s+/g, ' ').trim().startsWith(c))
    if (!b) return false
    b.click(); return true
  }, comienzo)
  if (await buscar()) return true
  await pagina.evaluate((f) => [...document.querySelectorAll('button.barra-instrumental-familia')].find((b) => (b.getAttribute('aria-label') || '').startsWith(f))?.click(), familia)
  await pagina.waitForTimeout(700)
  return buscar()
}
