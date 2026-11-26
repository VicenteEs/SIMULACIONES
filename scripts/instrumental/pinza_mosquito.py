"""
Pinza mosquito de Halsted curva, 125 mm (P-017 E15): la hemostática fina, para los vasos de la grasa. Mandíbulas curvas
cortas y delgadas, estriadas en todo su largo, que toman el vaso con la punta y casi nada alrededor. La pinza común está
en `hemostaticas.py`.

    blender --background --factory-startup --python scripts/instrumental/pinza_mosquito.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import hemostaticas

SLUG = 'pinza-mosquito'
carpeta = iniciar(SLUG)
raiz = hemostaticas.construir(
    SLUG,
    pivote=28.0,
    union=93.0,
    curva=3.0,
    ancho_base=3.3,
    ancho_punta=0.9,
    estriado_hasta=28.0,
    argolla=(9.0, 14.0),
    cremallera=(70.0, 75.5, 1.4),
    espesor=2.0,
    ancho_caña=3.9,
)
meta_raiz(raiz, SLUG, 'Pinza mosquito (Halsted) curva', 'Largo 125 mm · mandíbulas curvas de 22 mm, estriadas en todo su largo · trinquete')
exportar(raiz, SLUG, carpeta)
