"""
Pinza de Verbrugge, 210 mm: la pinza que sujeta la placa contra el hueso
mientras se perfora el primer agujero. Una rama es un gancho que abraza el hueso
por el lado contrario a la placa; la otra, una mandíbula recta y estrecha que
apoya en la placa y la aprieta. Lleva trinquete, para quedarse cerrada sola.

Hasta P-017 E13 era una pinza ósea de dos mandíbulas iguales con garras, que no
se distinguía de las de agarrar un trozo. La de verdad es asimétrica por lo que
hace: lo que importa no es agarrar el hueso, sino que la placa no se corra
cuando la broca empieza a morder la cortical (US9642641B2, de Synthes, describe
justo eso: una rama abraza el hueso y la otra empuja la placa).

Lleva, como la Weber, un nodo vacío en la punta de cada rama (`punta_a`, la del
gancho; `punta_b`, la que apoya en la placa).

    blender --background --factory-startup --python scripts/instrumental/pinza_verbrugge.py
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import anillado as an

SLUG = 'pinza-reduccion-verbrugge'
carpeta = iniciar(SLUG)

PIVOTE = 74.0
MUESTRAS = 72


def _gancho(z):
    """El borde interior del gancho: hondo, unos 19 mm fuera de la línea media, para que quepa una diáfisis con su placa."""
    return 19.0 * math.sin(math.pi * z / PIVOTE) ** 0.62


def _ancho_gancho(z):
    return 3.4 + 5.6 * (z / PIVOTE) ** 1.1


def _ancho_recta(z):
    """La mandíbula de la placa: estrecha en la punta, para apoyar entre dos agujeros sin tapar ninguno."""
    return 2.6 + 6.4 * (z / PIVOTE) ** 1.4


zs = [PIVOTE * i / MUESTRAS for i in range(MUESTRAS + 1)]
P = an.por_omision(
    espesor=3.8,
    pivote_z=PIVOTE,
    union_z=160.0,
    ancho_caña=7.0,
    talon=5.0,
    argolla_a=11.5,
    argolla_b=19.0,
    argolla_grosor=4.0,
    argolla_fondo=4.2,
    hoja=[(z, _ancho_gancho(z)) for z in zs],
    borde_interior=[(z, _gancho(z)) for z in zs],
    # La rama B es recta: su borde interior va por la línea media, y al cerrar la punta del gancho llega a la suya.
    rama_b={'hoja': [(z, _ancho_recta(z)) for z in zs], 'borde_interior': [(0.0, 0.0), (PIVOTE, 0.0)]},
    cremallera=(116.0, 123.0, 1.8),
    apertura_max=36.0,
    apertura_etiqueta='Abrir',
    radio_tornillo=4.2,
    crec=0.4,
    muestras_distales=MUESTRAS,
)

PUNTA_Z = -0.6


def puntas(bm, lado, P, y0, y1, pz):
    """
    La punta del gancho es un diente corto que muerde la cortical y no deja que resbale; la de la rama recta, un tope
    romo y ancho, porque apoya en la placa y no en el hueso.
    """
    if lado > 0:
        contorno = [(0.0, PUNTA_Z - pz), (2.6, 1.8 - pz), (0.6, 4.2 - pz)]
    else:
        contorno = [(0.0, PUNTA_Z - pz), (0.0, 4.0 - pz), (-3.4, 4.0 - pz), (-3.4, 0.6 - pz)]
    prisma_plano(bm, contorno, y0 + 0.3, y1 - 0.3)


raiz = an.construir(SLUG, P, distal_extra=puntas)
for hijo in list(raiz.children):
    if hijo.name.startswith('pivote_rama_'):
        vacio('punta_' + hijo.name[-1], hijo, (0.0, 0.0, PUNTA_Z - PIVOTE))
meta_raiz(
    raiz,
    SLUG,
    'Pinza de Verbrugge',
    'Largo 210 mm · un gancho que abraza el hueso y una mandíbula recta que aprieta la placa · trinquete',
    notas='Sujeta la placa contra el hueso mientras se perfora el primer agujero: sin ella, la placa se corre al morder la broca.',
)
exportar(raiz, SLUG, carpeta)
