"""
Medidor directo para la aguja guía de 3,2 (356.829): se pasa por la aguja hasta la camisa de protección y da el
largo de la hoja del PFNA (P-017 E11).

    blender --background --factory-startup --python scripts/instrumental/medidor_guia_3_2.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import pfna as pf

SLUG = 'medidor-guia-3-2'
carpeta = iniciar(SLUG)
raiz = pf.medidor_guia(SLUG, 'Medidor para aguja guía de 3,2 mm', 'Tubo Ø 10 × 190 mm · pie dorado · ventana con escala de 50 a 150 mm')
exportar(raiz, SLUG, carpeta)
