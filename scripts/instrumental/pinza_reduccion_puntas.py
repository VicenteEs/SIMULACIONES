"""
Pinza de reducción con puntas (de Weber, la «pinza de camarón»), 200 mm: ramas
con trinquete y dos mandíbulas curvas que se abren en arco y terminan cada una
en una punta afilada. Las puntas se clavan en la cortical a cada lado del foco
y, al cerrar, aprietan los dos trozos uno contra otro.

Hasta P-017 E13 las mandíbulas eran rectas y cortas, con dos púas por lado que
se cruzaban al cerrar: una pinza así no abarca una tibia, y en la escena no había
dónde apoyar las puntas. Las de verdad son curvas para eso: con la pinza cerrada
queda un óvalo entre las mandíbulas, y abierta 40° las puntas están a unos 40 mm,
lo que mide la diáfisis de una tibia de adulto más el margen para colocarla.

Cada punta lleva un nodo vacío con su nombre (`punta_a`, `punta_b`), hijo de su
rama: la escena los lee después de abrir la pinza para saber dónde están las
puntas, en vez de repetir aquí unas cuentas que dejarían de valer al primer
cambio del dibujo.

    blender --background --factory-startup --python scripts/instrumental/pinza_reduccion_puntas.py
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import anillado as an

SLUG = 'pinza-reduccion-puntas'
carpeta = iniciar(SLUG)

PIVOTE = 64.0


def _borde(z):
    """
    El borde interior de la mandíbula A: se aparta de la línea media y vuelve, y deja entre las dos el óvalo de la pinza
    cerrada, de unos 28 mm. Sale de una curva y no de una tabla de pocos puntos: con ocho, cada curva se veía hecha de
    tramos rectos. La potencia menor que 1 hace que la punta llegue a la línea media casi de frente, como la de verdad.
    """
    return 14.0 * math.sin(math.pi * z / PIVOTE) ** 0.72


def _ancho(z):
    """Fina en la punta, donde se clava, para no tapar el foco; ancha junto al tornillo, donde trabaja la palanca."""
    return 1.5 + 5.9 * (z / PIVOTE) ** 1.25

P = an.por_omision(
    espesor=3.4,
    pivote_z=PIVOTE,
    union_z=142.0,
    ancho_caña=6.4,
    talon=4.4,
    argolla_a=10.5,
    argolla_b=17.5,
    argolla_grosor=3.8,
    argolla_fondo=4.0,
    hoja=[(PIVOTE * i / 72, _ancho(PIVOTE * i / 72)) for i in range(73)],
    borde_interior=[(PIVOTE * i / 72, _borde(PIVOTE * i / 72)) for i in range(73)],
    cremallera=(103.0, 109.5, 1.7),
    apertura_max=44.0,
    apertura_etiqueta='Abrir las puntas',
    radio_tornillo=3.6,
    muestras_distales=72,
)

# La punta asoma 0,8 mm por debajo del final de la mandíbula y apunta a la otra: cerradas, las dos se tocan en la línea media.
PUNTA_Z = -0.8


def puntas(bm, lado, P, y0, y1, pz):
    """La punta de cada mandíbula: un diente triangular que mira a la otra rama y se afila hacia ella."""
    contorno = [(0.0, PUNTA_Z - pz), (lado * 2.1, 1.6 - pz), (lado * 0.4, 3.6 - pz)]
    if lado < 0:
        contorno = contorno[::-1]
    prisma_plano(bm, contorno, y0 + 0.3, y1 - 0.3)


raiz = an.construir(SLUG, P, distal_extra=puntas)
# Los nodos de las puntas cuelgan de su pivote: giran con su rama al abrir la pinza. Van en y = 0, el plano donde se tocan
# las dos ramas, y no en el medio de cada una: así la distancia entre los dos nodos es la que hay entre las puntas en el
# plano en que se abre la pinza, sin los 3,4 mm del grosor de las ramas, que no separan nada.
for hijo in list(raiz.children):
    if hijo.name.startswith('pivote_rama_'):
        vacio('punta_' + hijo.name[-1], hijo, (0.0, 0.0, PUNTA_Z - PIVOTE))
meta_raiz(
    raiz,
    SLUG,
    'Pinza de reducción con puntas (Weber)',
    'Largo 200 mm · mandíbulas curvas · puntas que se tocan cerradas · abre 44° (unos 45 mm entre puntas)',
    notas='Las puntas se clavan a cada lado del foco, perpendiculares al plano de fractura. Cerrada, aprieta los dos trozos y sostiene la reducción hasta fijarla.',
)
exportar(raiz, SLUG, carpeta)
