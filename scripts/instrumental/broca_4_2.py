"""
Broca AO de 4,2 mm, calibrada: la de los pernos de bloqueo de 5,0 de los clavos tibial y femoral. Atraviesa
las dos corticales por el orificio del clavo, y el largo del perno se lee en su escala, contra la camisa del
arco o contra el medidor directo, sin sacar la broca (guía de técnica del clavo tibial Expert). No es la del
bloqueado de placa de 5,0, que va con la de 4,3 (D-300). Hasta D-438 no estaba.

El largo, 300 mm, está por confirmar con la ficha de Synthes: la broca tiene que pasar por la camisa del arco
de inserción y atravesar la diáfisis.

    blender --background --factory-startup --python scripts/instrumental/broca_4_2.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import fijacion as fj

SLUG = 'broca-4-2'
carpeta = iniciar(SLUG)
raiz = fj.broca(SLUG, 'Broca AO 4,2 mm calibrada', 4.2, 300.0, 110.0, 'grande', 'Ø 4,2 × 300 mm · calibrada · perno de bloqueo de clavo 5,0', calibrada=True)
exportar(raiz, SLUG, carpeta)
