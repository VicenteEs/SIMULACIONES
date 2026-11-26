"""
Motor quirúrgico a batería, de pistola, como el Colibri II (P-017 E8): cuerpo a lo largo de la broca, acople rápido AO
delante, empuñadura con dos gatillos y la batería en el pie. Gatillo y acople articulados. El lienzo lo monta en la cola de
la broca mientras perfora.

    blender --background --factory-startup --python scripts/instrumental/motor_quirurgico.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import fijacion2 as f2

SLUG = 'motor-quirurgico'
carpeta = iniciar(SLUG)
raiz = f2.motor(SLUG, 'Motor quirúrgico a batería', 'Pistola de unos 170 mm de largo · acople rápido AO · gatillos de avance y reversa · batería en la empuñadura (como el Colibri II)')
exportar(raiz, SLUG, carpeta, vistas={'azimut': 38, 'elevacion': 12})
