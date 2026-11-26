"""
Impactador del clavo (P-017 E9): barra con la punta roscada que se enrosca arriba del arco de inserción, en la línea del
clavo, y la cabeza de impacto donde golpea el martillo.

    blender --background --factory-startup --python scripts/instrumental/impactador_clavo.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import doblado_y_clavo as dc

SLUG = 'impactador-clavo'
carpeta = iniciar(SLUG)
raiz = dc.impactador(SLUG, 'Impactador de clavo', 'Barra Ø 12 × 190 mm · cabeza de impacto Ø 34 mm · rosca al arco de inserción')
exportar(raiz, SLUG, carpeta, vistas={'azimut': 30, 'elevacion': 15})
