"""
Tijera de hilos recta, 145 mm (P-017 E15): la que corta los cabos de la sutura. Hojas rectas y cortas, una con la punta
aguda y la otra roma: la aguda entra bajo el hilo y la roma se apoya sin pinchar la piel. Es la tijera de operaciones de
punta roma y aguda que las fichas recomiendan para suturas, gasas y tubos; la de Metzenbaum, de disección, no.

    blender --background --factory-startup --python scripts/instrumental/tijera_hilos.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import anillado as an

SLUG = 'tijera-hilos'
carpeta = iniciar(SLUG)

P = an.por_omision(
    pivote_z=45.0,
    union_z=102.0,
    ancho_caña=4.8,
    argolla_a=10.0,
    argolla_b=15.5,
    hoja=[(0.0, 0.7), (12.0, 2.4), (30.0, 4.6), (45.0, 6.6)],
    # La rama B lleva la punta roma: ancha y redonda desde el extremo.
    rama_b={'hoja': [(0.0, 2.4), (2.0, 3.0), (12.0, 3.4), (30.0, 4.8), (45.0, 6.6)]},
    apertura_max=40.0,
    filo=True,
    filo_ancho=1.0,
    filo_desde=10.0,
)
raiz = an.construir(SLUG, P)
meta_raiz(raiz, SLUG, 'Tijera de hilos recta', 'Largo 145 mm · hojas rectas de 45 mm · punta roma y aguda')
exportar(raiz, SLUG, carpeta)
