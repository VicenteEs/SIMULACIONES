"""
Broca canulada de 17,0 mm: abre el trocánter por la aguja guía de 3,2, dentro de su camisa, hasta el tope (P-017 E11).

    blender --background --factory-startup --python scripts/instrumental/broca_apertura_17.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import pfna as pf

SLUG = 'broca-apertura-17'
carpeta = iniciar(SLUG)
raiz = pf.broca_apertura(SLUG, 'Broca canulada de 17,0 mm para abrir el fémur', 'Ø 17 × 330 mm · canulada para la aguja de 3,2 · por la camisa de 20,0/17,0 · tope dorado · acople rápido')
exportar(raiz, SLUG, carpeta)
