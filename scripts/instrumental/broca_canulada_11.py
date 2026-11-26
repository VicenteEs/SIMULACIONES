"""
Broca canulada de 11,0 mm (356.822): abre la cortical lateral por la aguja guía, hasta su tope (P-017 E11).

    blender --background --factory-startup --python scripts/instrumental/broca_canulada_11.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import pfna as pf

SLUG = 'broca-canulada-11'
carpeta = iniciar(SLUG)
raiz = pf.broca_canulada(SLUG, 'Broca canulada de 11,0 mm para la hoja PFNA', 'Ø 11 × 235 mm · canulada para la aguja de 3,2 · tope dorado · acople rápido')
exportar(raiz, SLUG, carpeta)
