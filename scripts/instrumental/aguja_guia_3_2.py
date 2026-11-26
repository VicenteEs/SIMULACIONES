"""
Aguja guía de 3,2 × 400 mm (356.830): la que se pasa por la camisa del brazo de puntería al cuello y la cabeza
femoral, y sobre la que corren el medidor, la broca, la fresa y la hoja del PFNA (P-017 E11).

    blender --background --factory-startup --python scripts/instrumental/aguja_guia_3_2.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import fijacion2 as f2

SLUG = 'aguja-guia-3-2'
carpeta = iniciar(SLUG)
raiz = f2.kirschner(SLUG, 'Aguja guía de 3,2 mm × 400 mm', 3.2, 400.0, 'Ø 3,2 × 400 mm · punta de trocar · marcas cada 10 mm')
exportar(raiz, SLUG, carpeta)
