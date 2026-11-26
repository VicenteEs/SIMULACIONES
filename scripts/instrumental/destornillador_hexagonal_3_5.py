"""
Destornillador hexagonal de 3,5 mm con mango en T (P-017 E3, D-439): el del gran fragmento, para el
cortical de 4,5 y el esponjosa de 6,5, cuya cabeza lleva un hexágono de 3,5. El de 2,5 gira en falso
en esa cabeza y la barre.

    blender --background --factory-startup --python scripts/instrumental/destornillador_hexagonal_3_5.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import fijacion as fj

SLUG = 'destornillador-hexagonal-3-5'
carpeta = iniciar(SLUG)
raiz = fj.destornillador(SLUG, 'Destornillador hexagonal 3,5 con mango en T', 'hex', 230.0, 3.4, 'verde_anodizado', 'Hexágono 3,5 mm · largo 230 mm · mango en T · cortical de 4,5 y esponjosa de 6,5', en_t=True, af=3.5)
exportar(raiz, SLUG, carpeta)
