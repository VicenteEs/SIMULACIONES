"""
Limitador de torque de 4,0 N·m (P-017 E3, D-439): el de los tornillos bloqueados LCP de 5,0, como el
511.771. Con el de 1,5 el bloqueado de 5,0 no llega a trabarse: el limitador salta antes.

    blender --background --factory-startup --python scripts/instrumental/limitador_torque_4_0.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import fijacion2 as f2

SLUG = 'limitador-torque-4-0'
carpeta = iniciar(SLUG)
raiz = f2.limitador_torque(SLUG, 'Limitador de torque 4,0 N·m', 4.0, 'rojo_anodizado', 'Par 4,0 N·m (sistema 5,0) · largo 150 mm · acople AO · anillo rojo')
exportar(raiz, SLUG, carpeta)
