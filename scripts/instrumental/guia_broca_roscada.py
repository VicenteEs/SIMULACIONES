"""
Guía de broca roscada LCP 2,8 mm (para tornillos bloqueados de 3,5 mm, D-300), como la 323.027 de Synthes: se enrosca en
el agujero de bloqueo de la LCP de 3,5 y la broca de 2,8 que pasa por ella sigue el eje de la rosca (P-017 E7). La de la LCP
de 4,5/5,0 es guia_broca_roscada_4_3.py.

La punta roscada (3,3 mm) es del orden del grosor de la placa de 3,5; la rosca, el paso y el largo son aproximados: la guía de
técnica no los da.

    blender --background --factory-startup --python scripts/instrumental/guia_broca_roscada.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import fijacion as fj

SLUG = 'guia-broca-roscada-lcp'
carpeta = iniciar(SLUG)
raiz = fj.guia_roscada(
    SLUG,
    'Guía de broca roscada LCP 2,8',
    rosca_d=5.0,
    alto_rosca=3.3,
    cuerpo_d=6.0,
    mango_d=9.5,
    ido=2.9,
    largo=92.0,
    paso=0.8,
    medidas='Largo 92 mm · punta roscada cónica de 5,0 mm · para la broca de 2,8 del bloqueado 3,5 (como la 323.027)',
)
exportar(raiz, SLUG, carpeta)
