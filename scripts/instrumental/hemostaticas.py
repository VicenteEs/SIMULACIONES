"""
Las pinzas hemostáticas curvas (P-017 E15): el Kelly y el mosquito de Halsted.

Las dos son la misma pinza en dos tamaños: dos ramas que se cruzan en una articulación de caja, mandíbulas curvas con
estrías transversales en la cara que muerde, trinquete en las cañas y argollas. Lo que cambia es para qué:

- el **mosquito** (125 mm) tiene la mandíbula corta y fina, estriada en todo su largo: toma un vaso fino de la grasa con la
  punta y casi nada alrededor;
- el **Kelly** (140 mm) la tiene más larga y gruesa, estriada solo en su mitad de la punta (así lo dicen la ficha del catálogo
  de MSF y la de Miltex): cierra un vaso grueso, como la perforante, y sostiene un hilo de reparo.

La curva va en el plano en que se abren, como la de una tijera curva: con la pinza sobre la mesa, la punta dobla hacia un
lado. Por eso las dos mandíbulas comparten la misma línea interior (`borde_interior` en la rama A y su opuesta en la B, que
el espejo vuelve a la misma), y no se separan como las de la pinza de Weber, que son un óvalo.

Las estrías son crestas finas que salen de la cara interior de cada mandíbula hacia la otra, alternadas, para que al cerrar
encajen. Van en la misma malla que la rama, como las del portaagujas.
"""

import math
from lib import *
import anillado as an


def construir(slug, pivote, union, curva, ancho_base, ancho_punta, estriado_hasta, argolla, cremallera, espesor, ancho_caña):
    """
    Arma la pinza. `curva` es cuánto se aparta la punta de la línea recta, en mm; `estriado_hasta`, hasta qué altura desde la
    punta llevan estrías las mandíbulas (el pivote entero en el mosquito, la mitad en el Kelly).
    """

    def borde(z):
        # La línea interior: recta junto a la caja y doblando hacia la punta. El cuadrado hace que la curva empiece suave.
        s = max(0.0, 1.0 - z / pivote)
        return curva * s * s

    def ancho(z):
        return ancho_punta + (ancho_base - ancho_punta) * (z / pivote) ** 1.1

    n = 48
    tabla_borde = [(pivote * i / n, borde(pivote * i / n)) for i in range(n + 1)]
    P = an.por_omision(
        espesor=espesor,
        pivote_z=pivote,
        union_z=union,
        ancho_caña=ancho_caña,
        talon=3.2,
        argolla_a=argolla[0],
        argolla_b=argolla[1],
        argolla_grosor=2.9,
        argolla_fondo=3.0,
        hoja=[(pivote * i / n, ancho(pivote * i / n)) for i in range(n + 1)],
        borde_interior=tabla_borde,
        # La rama B lleva la línea opuesta: el espejo de la construcción la devuelve al mismo lado que la A.
        rama_b={'borde_interior': [(z, -x) for z, x in tabla_borde]},
        cremallera=cremallera,
        apertura_max=34.0,
        apertura_etiqueta='Abrir las mandíbulas',
        radio_tornillo=2.6,
        muestras_distales=n,
    )

    def estrias(bm, lado, P, y0, y1, pz):
        """Las crestas transversales de la cara que muerde, en coordenadas de la rama ya puesta (la B, ya en espejo)."""
        paso = 0.9
        hasta = min(estriado_hasta, pivote - 4.0)
        k = int((hasta - 1.0) / paso)
        sg = -lado  # la cresta sobresale hacia la otra mandíbula
        for i in range(k):
            z = 1.0 + i * paso + (paso / 2 if lado < 0 else 0.0)
            za, zm, zb = z, z + paso * 0.5, z + paso
            tri = [(borde(za), za - pz), (borde(zm) + sg * 0.22, zm - pz), (borde(zb), zb - pz)]
            prisma_plano(bm, tri[::lado], y0 + 0.25, y1 - 0.25)

    return an.construir(slug, P, distal_extra=estrias)
