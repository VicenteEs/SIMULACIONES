"""
Clavo tibial de 9 × 330 mm: la curva de Herzog del Expert tibial —10,5° con radio de 100 mm a 65 mm del
extremo— y la distal de 3°, tres agujeros proximales y tres distales (P-017 E12).

    blender --background --factory-startup --python scripts/instrumental/clavo_tibial_9x330.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import implantes as im

SLUG = 'clavo-tibial-9x330'
carpeta = iniciar(SLUG)
# El cuerpo, de un doblado al otro, va por +Z: la punta, doblada 3° hacia delante, y el extremo, 10,5°.
curva = im.linea_del_clavo(330.0, im.doblados_del_tibial(330.0), eje_en=150.0)
raiz = im.clavo(SLUG, 'Clavo tibial 9 × 330 mm', 330.0, 9.0, curva, 'Ø 9 mm · largo 330 mm · curva de Herzog de 10,5° (radio 100 mm) y distal de 3° · 3 agujeros proximales (uno dinámico) y 3 distales de Ø 5 mm', [(314.0, (1, 0, 0), 5.0, 4.0), (300.0, (1, 0, 0), 5.0, 0.0), (307.0, (0, 1, 0), 5.0, 0.0)], [(14.0, (1, 0, 0), 5.0, 0.0), (26.0, (1, 0, 0), 5.0, 0.0), (38.0, (0, 1, 0), 5.0, 0.0)])
exportar(raiz, SLUG, carpeta)
