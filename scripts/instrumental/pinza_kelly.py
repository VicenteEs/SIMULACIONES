"""
Pinza de Kelly curva, 140 mm (P-017 E15): la hemostática para los vasos gruesos —la perforante que sube de la fascia— y la
del reparo de los hilos. Mandíbulas curvas de unos 30 mm, estriadas en su mitad de la punta, trinquete de tres dientes y
argollas. La pinza común está en `hemostaticas.py`.

    blender --background --factory-startup --python scripts/instrumental/pinza_kelly.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import hemostaticas

SLUG = 'pinza-kelly'
carpeta = iniciar(SLUG)
raiz = hemostaticas.construir(
    SLUG,
    pivote=38.0,
    union=104.0,
    curva=4.2,
    ancho_base=4.4,
    ancho_punta=1.6,
    estriado_hasta=17.0,
    argolla=(10.0, 15.0),
    cremallera=(80.0, 86.0, 1.6),
    espesor=2.5,
    ancho_caña=4.8,
)
meta_raiz(raiz, SLUG, 'Pinza de Kelly curva', 'Largo 140 mm · mandíbulas curvas de 30 mm, estriadas en su mitad distal · trinquete')
exportar(raiz, SLUG, carpeta)
