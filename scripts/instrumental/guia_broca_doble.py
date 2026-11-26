"""
Guía de broca doble DCP 2,5 / 3,5 mm: un extremo neutro (verde) y otro excéntrico (dorado).
Centra la broca en el orificio de una placa de compresión y, en modo excéntrico,
la desplaza 1 mm, lejos de la fractura, para que el tornillo comprima el trazo.
Es la de pequeño fragmento (LC-DCP 3,5); la de la DCP 4,5 es guia_broca_doble_3_2.py.

    blender --background --factory-startup --python scripts/instrumental/guia_broca_doble.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import fijacion as fj

SLUG = 'guia-broca-doble-dcp'
carpeta = iniciar(SLUG)
raiz = fj.guia_doble(SLUG, 'Guía de broca doble DCP 2,5 / 3,5', 11.0, 2.6, 78.0, 'Largo 78 mm · neutro (verde) y de carga (dorado, 1 mm) · broca 2,5 mm')
exportar(raiz, SLUG, carpeta)
