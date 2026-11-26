"""
Destornillador Stardrive T8 (P-017 E3, D-439): el de los tornillos de 2,4 de la placa volar de radio
distal, bloqueados y corticales, y del cortical de 2,7 de la misma bandeja. La estrella de seis
lóbulos de la T8 mide 2,3 mm de punta a punta: en una cabeza T15 gira en falso, y la T15 no entra en
una T8. Más corto y fino que el de 3,5, como la punta de 105 mm con mango de acople rápido del
equipo de radio distal.

    blender --background --factory-startup --python scripts/instrumental/destornillador_stardrive_t8.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import fijacion as fj

SLUG = 'destornillador-stardrive-t8'
carpeta = iniciar(SLUG)
raiz = fj.destornillador(SLUG, 'Destornillador Stardrive T8', 'torx', 165.0, 1.6, 'azul_anodizado', 'Stardrive T8 · autorretentivo · largo 165 mm · tornillos de 2,4 y 2,7', en_t=False, d_torx=2.3)
exportar(raiz, SLUG, carpeta)
