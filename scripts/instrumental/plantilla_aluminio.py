"""
Plantilla maleable de aluminio con 12 orificios, para copiar el contorno del hueso y moldear la placa
antes de colocarla.

    blender --background --factory-startup --python scripts/instrumental/plantilla_aluminio.py

Desde P-017 E14 se modela **recta y en el marco de una placa** (`implantes.py`): cara contra el hueso en
Z = 0, largo en Y con el centro en el origen y los orificios en `agujeros`. Antes era una tira de pie, ya
moldeada en una S para que se leyera como maleable. Así no servía: el simulador no podía apoyarla en el
hueso como una placa, ni doblarla para que copiara el contorno, porque partía de una forma que no era la
suya. Ahora la forma la pone el hueso donde se apoya, con el mismo contorno que dobla las placas en la mesa
de modelado (`src/lib/contornoDeLaPlaca.ts`), y la regla de cómo lo copia está en
`src/lib/plantillaDeAluminio.ts`.

De verdad es una tira de aluminio blando (1100-O, sin resorte: se queda con la forma que le dan los dedos)
con los orificios de la placa al mismo paso. Se moldea a mano sobre el hueso, donde irá la placa, y después
se dobla la placa hasta que calza con ella. Las medidas son las del catálogo: 12 orificios a 13 mm,
11 × 1,6 mm.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import implantes as im

SLUG = 'plantilla-aluminio'
ORIFICIOS = 12
PASO = 13.0
ANCHO = 11.0
GROSOR = 1.6
# El orificio deja pasar la broca y deja ver el hueso: no lleva rosca ni avellanado, que la plantilla no se atornilla.
# 4,2 y no 4: con los anillos de la tira en cada medio milímetro impar, un orificio de 4 tiene su borde justo sobre un anillo,
# y el booleano exacto, con dos aristas que coinciden, dejaba una grieta de través en cada orificio que se veía como una raya
# oscura sobre la tira.
D_ORIFICIO = 4.2

carpeta = iniciar(SLUG)
raiz = vacio('instrumento')
largo = ORIFICIOS * PASO + 6.0
ys = [(k - (ORIFICIOS - 1) / 2) * PASO for k in range(ORIFICIOS)]

bm = bmesh.new()
# Un anillo cada milímetro a lo largo (`pasos=1.0`): el simulador la dobla vértice a vértice, y con menos anillos el doblez de
# 4 mm del contorno caería entre dos y la tira se quebraría en vez de curvarse.
im.lamina(bm, 'y', largo, ANCHO, GROSOR, radio_extremo=ANCHO * 0.5, pasos=1.0)
tira = im.objeto_desde('tira', bm, 'aluminio', raiz)
c = bmesh.new()
for y in ys:
    im.agujero_redondo(c, 0.0, y, D_ORIFICIO, GROSOR)
im.restar(tira, c)
im.suavizar(tira, 38)

meta_raiz(raiz, SLUG, 'Plantilla maleable de aluminio', 'Aluminio · 12 orificios a 13 mm · 11 × 1,6 mm',
          agujeros=[(0.0, y) for y in ys], grosor=GROSOR)
exportar(raiz, SLUG, carpeta)
