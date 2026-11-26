"""
Extractor de corchetes de piel, de acero, reutilizable (P-017 E16): el que saca los corchetes uno a uno.

Como lo describe la ficha de MSF (L0204, el extractor reutilizable de acero) y las instrucciones de los fabricantes:
- abajo, una **zapata** angosta y fina, con una ranura a lo largo, que se mete bajo el puente del corchete, por su centro;
- arriba, una **hoja** fina que, al apretar los mangos, baja por la ranura y empuja el centro del puente: el corchete se dobla
  en «M» y sus patas salen solas de la piel;
- se aprieta sin tirar hacia arriba ni cambiar el ángulo de la muñeca, y se suelta para dejar el corchete;
- dos mangos con un resorte de hoja entre ellos, que vuelve a abrirlo.

Con el convenio de la biblioteca, la punta de la zapata está en el origen y los mangos suben por +Z. La zapata queda del
lado −X y la hoja del lado +X; la bisagra, a 24 mm de la punta.

    blender --background --factory-startup --python scripts/instrumental/extractor_corchetes.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

SLUG = 'extractor-corchetes'
carpeta = iniciar(SLUG)
raiz = vacio('instrumento')
declarar_articulacion('Apretar', 'Apretar los mangos', 0.0, 7.0, '°', 0.0)

BISAGRA = (0.0, 0.0, 24.0)

# La rama de abajo, fija: la zapata y su mango. La zapata es dos carriles de 0,8 mm con la ranura de 1,1 mm entre ellos, de
# 2,7 mm de ancho en total: lo que cabe bajo el puente de un corchete ancho (6,5 mm) sin levantar la piel.
zapata = bmesh.new()
for y0, y1 in ((-1.35, -0.55), (0.55, 1.35)):
    prisma_plano(zapata, [(-1.6, 0.0), (-0.9, 0.0), (-0.6, 0.6), (-0.6, 20.0), (-2.4, 24.0), (-3.4, 24.0), (-2.4, 18.0), (-2.2, 2.0)], y0, y1)
# El talón une los carriles por detrás de la ranura, y de él sale el mango.
prisma_plano(zapata, [(-3.4, 18.0), (-0.6, 18.0), (-0.6, 30.0), (-3.4, 30.0)], -1.35, 1.35)
bisel(zapata, 0.12, 1, 40)
malla('zapata', zapata, 'acero_pulido', raiz)

# Las ramas se cruzan en la bisagra, como las de una pinza: cada mango mueve la mandíbula del otro lado. Sin cruzarse, cerrar
# los mangos abría la hoja. En la bisagra van a media madera: la fija por −Y y la móvil por +Y.
mango_fijo = bmesh.new()
prisma_plano(mango_fijo, [(-3.4, 28.0), (-0.6, 20.0), (9.0, 80.0), (12.8, 120.0), (14.0, 128.0), (11.0, 128.0), (9.5, 122.0), (6.0, 80.0)], -3.0, 0.0)
bisel(mango_fijo, 0.5, 2, 30)
malla('mango_fijo', mango_fijo, 'acero_cepillado', raiz)

# La rama de arriba gira en la bisagra: la hoja, de 0,7 mm, cae por la ranura de la zapata al apretar.
rama = pivote('rama_movil', raiz, BISAGRA, 'Apretar', (0, 1, 0), 1.0)
hoja = bmesh.new()
# En coordenadas de la rama: la bisagra es el origen, así que la punta de la hoja queda a −24 mm en Z.
prisma_plano(hoja, [(0.3, -22.6), (2.6, -21.4), (2.8, -4.0), (3.6, 4.0), (0.6, 4.0), (0.3, -2.0)], -0.35, 0.35)
bisel(hoja, 0.08, 1, 40)
malla('hoja', hoja, 'acero_pulido', rama)
mango_movil = bmesh.new()
prisma_plano(mango_movil, [(0.6, -4.0), (3.6, 4.0), (-6.0, 56.0), (-9.5, 98.0), (-11.0, 104.0), (-14.0, 104.0), (-12.8, 96.0), (-9.0, 56.0)], 0.0, 3.0)
bisel(mango_movil, 0.5, 2, 30)
malla('mango_movil', mango_movil, 'acero_cepillado', rama)

# La bisagra: un remache que atraviesa las dos ramas.
remache = bmesh.new()
cilindro(remache, (0.0, -3.4, 24.0), (0.0, 3.4, 24.0), 1.5, 1.5, 18)
malla('remache', remache, 'acero_oscuro', raiz)

# El resorte de hoja: dos láminas que salen de cada mango y se encuentran entre ellos, y lo vuelven a abrir al soltar.
resorte = bmesh.new()
barrido(resorte, [(6.6, 0.0, 66.0), (3.0, 0.0, 74.0), (0.0, 0.0, 78.0)], [(-0.3, -2.4), (0.3, -2.4), (0.3, 2.4), (-0.3, 2.4)])
malla('resorte_fijo', resorte, 'acero', raiz)
resorte_m = bmesh.new()
barrido(resorte_m, [(-6.6, 0.0, 42.0), (-3.0, 0.0, 50.0), (0.0, 0.0, 54.0)], [(-0.3, -2.4), (0.3, -2.4), (0.3, 2.4), (-0.3, 2.4)])
malla('resorte_movil', resorte_m, 'acero', rama)

meta_raiz(
    raiz,
    SLUG,
    'Extractor de corchetes de piel',
    'Largo 128 mm · acero inoxidable · zapata de 2,7 mm con ranura y hoja de 0,7 mm · resorte de hoja',
    notas='La zapata (punta en el origen) va bajo el centro del puente del corchete; la hoja lo dobla en M y las patas salen solas.',
)
exportar(raiz, SLUG, carpeta, vistas={'azimut': 8, 'elevacion': 10})
