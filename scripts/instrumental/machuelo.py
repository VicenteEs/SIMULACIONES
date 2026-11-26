"""
Machuelo de 3,5 mm (paso 1,25): abre la rosca del hueso cortical denso de la diáfisis antes de
el tornillo. Núcleo de 2,5 mm, tres acanaladuras y vástago con acople rápido.

    blender --background --factory-startup --python scripts/instrumental/machuelo.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import fijacion2 as f2

SLUG = 'machuelo-3-5'
carpeta = iniciar(SLUG)
# Como el 311.32 de AO: dorado, 110 mm, con unos 45 de rosca (D-435).
raiz = f2.machuelo(SLUG, 'Machuelo 3,5 mm', 3.5, 2.5, 1.25, 110.0, 'Rosca 3,5 mm · paso 1,25 mm · núcleo 2,5 mm · largo 110 mm, 45 de rosca', lt=45.0, mat='dorado_anodizado')
exportar(raiz, SLUG, carpeta)
