"""
Clavo cefalomedular PFNA 10 × 240 mm: la hoja helicoidal va al cuello y la cabeza femoral por su agujero a 130°,
y un perno distal lo bloquea, estático o dinámico, por el agujero oblongo (P-017 E11).

    blender --background --factory-startup --python scripts/instrumental/clavo_pfna_240.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import pfna as pf

SLUG = 'clavo-pfna-240'
carpeta = iniciar(SLUG)
raiz = pf.clavo_pfna(SLUG, 'Clavo cefalomedular PFNA 10 × 240 mm', 'Ø 10 mm distal y 17 proximal · 240 mm · desvío mediolateral de 6° · cuello-diáfisis 130° · agujero de la hoja Ø 11 · un agujero distal oblongo de Ø 5')
exportar(raiz, SLUG, carpeta)
