"""
Insertador de la hoja del PFNA (356.823): la lleva desbloqueada por la aguja y la camisa, recibe los golpes suaves
hasta el tope y, girado a la derecha, la bloquea (P-017 E11).

    blender --background --factory-startup --python scripts/instrumental/insertador_hoja_pfna.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import pfna as pf

SLUG = 'insertador-hoja-pfna'
carpeta = iniciar(SLUG)
raiz = pf.insertador_hoja(SLUG, 'Insertador de la hoja PFNA', 'Vástago Ø 10,4 × 150 mm canulado · mango dorado de estrías Ø 30 · tapa de impacto')
exportar(raiz, SLUG, carpeta)
