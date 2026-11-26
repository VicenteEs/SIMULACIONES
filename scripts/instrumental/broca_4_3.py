"""
Broca AO de 4,3 mm, 180 mm de largo, calibrada (como la 310.431 de Synthes): abre el túnel del tornillo
bloqueado de 5,0 de la LCP de 4,5/5,0 a través de su guía roscada. No es la del cortical de 4,5, que va con
la de 3,2: el bloqueado tiene el núcleo más grueso (D-300). Hasta D-438 no estaba, y el bloqueado de 5,0 solo
se podía perforar con una broca que dejaba el agujero estrecho.

    blender --background --factory-startup --python scripts/instrumental/broca_4_3.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import fijacion as fj

SLUG = 'broca-4-3'
carpeta = iniciar(SLUG)
raiz = fj.broca(SLUG, 'Broca AO 4,3 mm', 4.3, 180.0, 100.0, 'grande', 'Ø 4,3 × 180 mm · calibrada · gran fragmento · túnel del tornillo bloqueado LCP 5,0', calibrada=True)
exportar(raiz, SLUG, carpeta)
