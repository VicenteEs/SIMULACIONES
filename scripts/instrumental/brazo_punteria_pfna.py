"""
Brazo de puntería del PFNA a 130° (356.811): se monta en el clavo y lleva la camisa de la hoja al agujero del clavo
y la del perno distal al suyo (P-017 E11).

    blender --background --factory-startup --python scripts/instrumental/brazo_punteria_pfna.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import pfna as pf

SLUG = 'brazo-punteria-pfna'
carpeta = iniciar(SLUG)
raiz = pf.brazo_punteria(SLUG, 'Brazo de puntería PFNA 130°', 'Mango con perno de conexión · brazo radiotransparente · camisa de la hoja con tuerca de apoyo dorada · camisa verde del perno distal')
exportar(raiz, SLUG, carpeta, vistas={'azimut': 20, 'elevacion': 20})
