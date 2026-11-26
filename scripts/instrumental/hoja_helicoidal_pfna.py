"""
Hoja helicoidal del PFNA, de 100 mm: la serie va de 80 a 120 de 5 en 5, y el simulador dibuja la que se elige
con el largo medido (P-017 E11).

    blender --background --factory-startup --python scripts/instrumental/hoja_helicoidal_pfna.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import pfna as pf

SLUG = 'hoja-helicoidal-pfna'
carpeta = iniciar(SLUG)
raiz = pf.hoja_helicoidal(SLUG, 'Hoja helicoidal PFNA', 100.0, 'Ø 11 mm · serie de 80 a 120 mm de 5 en 5 · canulada para la aguja de 3,2 · aleación de titanio')
exportar(raiz, SLUG, carpeta)
