"""
Guía de broca roscada LCP 4,3 mm (para tornillos bloqueados de 5,0 mm, D-300), como la 323.042 de Synthes: se enrosca en
el agujero de bloqueo de la LCP de 4,5/5,0 y la broca de 4,3 que pasa por ella sigue el eje de la rosca (P-017 E7). La de 2,8
no entra en esa rosca, ni la de 4,3 en la de la LCP de 3,5.

La punta roscada (5,2 mm) es del orden del grosor de la placa de 4,5; la rosca, el paso y el largo son aproximados: la guía de
técnica no los da.

    blender --background --factory-startup --python scripts/instrumental/guia_broca_roscada_4_3.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import fijacion as fj

SLUG = 'guia-broca-roscada-lcp-4-3'
carpeta = iniciar(SLUG)
raiz = fj.guia_roscada(
    SLUG,
    'Guía de broca roscada LCP 4,3',
    rosca_d=7.0,
    alto_rosca=5.2,
    cuerpo_d=8.0,
    mango_d=12.0,
    ido=4.4,
    largo=105.0,
    paso=1.0,
    medidas='Largo 105 mm · punta roscada cónica de 7,0 mm · para la broca de 4,3 del bloqueado 5,0 (como la 323.042)',
)
exportar(raiz, SLUG, carpeta)
