"""
Fresa canulada de 11,0 mm (356.821) con su camisa de fijación (357.046): fresa el túnel de la hoja hasta el largo
medido (P-017 E11).

    blender --background --factory-startup --python scripts/instrumental/fresa_canulada_11.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import pfna as pf

SLUG = 'fresa-canulada-11'
carpeta = iniciar(SLUG)
raiz = pf.fresa_con_camisa(SLUG, 'Fresa canulada de 11,0 mm con camisa de fijación', 'Ø 11 × 260 mm · canulada para la aguja de 3,2 · camisa de fijación dorada sobre la escala de 70 a 130 mm')
exportar(raiz, SLUG, carpeta)
