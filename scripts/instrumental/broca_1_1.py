"""
Broca AO de 1,1 mm, 60 mm de largo (como la 310.11 de Synthes): túnel piloto del cortical de 1,5 de los
minifragmentos (falanges, metacarpianos). Fina como una aguja, con el vástago grueso del acople. Hasta D-438
no estaba, aunque la tabla de D-300 la pedía para el de 1,5.

    blender --background --factory-startup --python scripts/instrumental/broca_1_1.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import fijacion as fj

SLUG = 'broca-1-1'
carpeta = iniciar(SLUG)
raiz = fj.broca(SLUG, 'Broca AO 1,1 mm', 1.1, 60.0, 30.0, 'mini', 'Ø 1,1 × 60 mm · minifragmentos · túnel piloto de tornillo 1,5')
exportar(raiz, SLUG, carpeta)
