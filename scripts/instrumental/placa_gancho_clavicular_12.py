"""
Placa en gancho 3,5 de clavícula con el gancho de 12 mm (P-017 E17): cuerpo de cuatro agujeros sobre la clavícula y
gancho que baja por detrás de la acromioclavicular y pasa, plano, bajo el acromion. La caja trae la de 15 y la de 18: se
prueba la profundidad que deja la clavícula a la altura del acromion.

    blender --background --factory-startup --python scripts/instrumental/placa_gancho_clavicular_12.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import implantes as im

SLUG = 'placa-gancho-clavicular-12'
carpeta = iniciar(SLUG)
raiz = im.placa_gancho(SLUG, 'Placa en gancho 3,5 mm para clavícula (gancho de 12 mm)',
                       'Ancho 11 mm · grosor 3,0 mm · 4 agujeros de 3,5 · gancho de 12 mm bajo el acromion', profundidad=12.0)
exportar(raiz, SLUG, carpeta, vistas={'azimut': 62, 'elevacion': 12})
