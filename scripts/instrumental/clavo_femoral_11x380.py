"""
Clavo femoral anterógrado de 11 × 380 mm: el arco anterior de 1,5 m de radio, de punta a punta (P-017 E12).
Sin desvío mediolateral: el simulador lo mete en línea con el canal, por la fosa piriforme, y no por la punta
del trocánter, que es lo que pide un desvío como el del cefalomedular.

    blender --background --factory-startup --python scripts/instrumental/clavo_femoral_11x380.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import implantes as im

SLUG = 'clavo-femoral-11x380'
carpeta = iniciar(SLUG)
curva = im.linea_del_clavo(380.0, im.doblados_del_femoral(380.0))
raiz = im.clavo(SLUG, 'Clavo femoral 11 × 380 mm', 380.0, 11.0, curva, 'Ø 11 mm · largo 380 mm · radio de curvatura 1.500 mm · 2 agujeros proximales y 3 distales de Ø 5 mm', [(356.0, (1, 0, 0), 5.0, 6.0), (340.0, (1, 0, 0), 5.0, 0.0)], [(16.0, (1, 0, 0), 5.0, 0.0), (30.0, (1, 0, 0), 5.0, 0.0), (44.0, (0, 1, 0), 5.0, 0.0)], mat='titanio_dorado')
exportar(raiz, SLUG, carpeta)
