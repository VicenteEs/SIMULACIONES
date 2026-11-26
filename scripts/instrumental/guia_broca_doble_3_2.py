"""
Guía de broca doble DCP 3,2 / 4,5 mm, la de gran fragmento (como la 323.450 de Synthes): la DCP 4,5 se
perfora con la broca de 3,2, que no pasa por la guía de 2,5 (D-442). Un extremo neutro (verde) que
centra la broca y otro de carga (dorado) que la corre 1 mm lejos de la fractura, con la flecha hacia ella.

    blender --background --factory-startup --python scripts/instrumental/guia_broca_doble_3_2.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import fijacion as fj

SLUG = 'guia-broca-doble-dcp-3-2'
carpeta = iniciar(SLUG)
raiz = fj.guia_doble(SLUG, 'Guía de broca doble DCP 3,2 / 4,5', 13.0, 3.3, 90.0, 'Largo 90 mm · neutro (verde) y de carga (dorado, 1 mm) · broca 3,2 mm')
exportar(raiz, SLUG, carpeta)
