"""
Limitador de torque de 0,8 N·m (P-017 E3, D-439): el de los tornillos bloqueados de 2,4, como el
511.776 de acople rápido. Salta con un clic al llegar al par: con el de 1,5, la cabeza de 2,4 se
traba en la placa y su rosca se barre. El anillo y la tapa de color dicen el valor de un vistazo.

    blender --background --factory-startup --python scripts/instrumental/limitador_torque_0_8.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import fijacion2 as f2

SLUG = 'limitador-torque-0-8'
carpeta = iniciar(SLUG)
raiz = f2.limitador_torque(SLUG, 'Limitador de torque 0,8 N·m', 0.8, 'azul_anodizado', 'Par 0,8 N·m (sistema 2,4) · largo 150 mm · acople rápido · anillo azul')
exportar(raiz, SLUG, carpeta)
