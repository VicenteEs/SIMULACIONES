"""
Destornillador Stardrive T25 (P-017 E3, D-439): el de los tornillos bloqueados LCP de 5,0 y de los
pernos de bloqueo de 5,0 de los clavos. La estrella T25 mide 4,4 mm de punta a punta. Más largo y
grueso que el T15: el perno del clavo se mete a través de partes blandas, por la camisa.

    blender --background --factory-startup --python scripts/instrumental/destornillador_stardrive_t25.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import fijacion as fj

SLUG = 'destornillador-stardrive-t25'
carpeta = iniciar(SLUG)
raiz = fj.destornillador(SLUG, 'Destornillador Stardrive T25', 'torx', 250.0, 3.4, 'rojo_anodizado', 'Stardrive T25 · autorretentivo · largo 250 mm · bloqueados de 5,0 y pernos de clavo', en_t=False, d_torx=4.4)
exportar(raiz, SLUG, carpeta)
