"""
Corchetera de piel desechable, 35 corchetes anchos (P-017 E16): la que cierra la piel con grapas de acero.

Es la forma de las de un solo uso del pabellón (la Appose ULC 35W de Medtronic es la de la foto de la fuente):
- un cuerpo de plástico blanco en cuña, con la nariz que baja hasta la piel;
- en la punta de la nariz, el yunque de acero por donde sale el corchete;
- a un lado de la nariz, la ventana que cuenta los que quedan (las marcas 5, 15 y 35);
- debajo del cuerpo, el gatillo gris, que se aprieta contra él: cada apretón dobla y suelta un corchete.

El corchete ancho cerrado mide unos 6,5 mm de ancho y 4,1 a 4,7 de alto, según el fabricante (las fichas de Medtronic y de
DeRoyal), y se pone a caballo de la herida, con la flecha de la nariz sobre la línea del corte. Aquí va uno puesto en la
punta, cerrado como queda en la piel.

Con el convenio de la biblioteca, la punta de trabajo —donde sale el corchete— está en el origen y el cuerpo sube por +Z. La
cara del gatillo es −X.

    blender --background --factory-startup --python scripts/instrumental/corchetera_piel.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

SLUG = 'corchetera-piel'
carpeta = iniciar(SLUG)
raiz = vacio('instrumento')
declarar_articulacion('Disparo', 'Apretar el gatillo', 0.0, 9.0, '°', 0.0)

# El cuerpo: una cuña de 137 mm, angosta en la nariz y de 20 mm de ancho atrás. El contorno es el de la foto de perfil: el
# lomo sube desde la nariz hasta quedar recto, y la panza es recta hasta donde cuelga el gatillo.
cuerpo = bmesh.new()
prisma_plano(
    cuerpo,
    [(-5.0, 18.0), (-5.0, 133.0), (-2.0, 137.0), (9.0, 137.0), (13.5, 134.0), (15.0, 128.0), (15.0, 44.0), (8.0, 22.0), (5.0, 18.0)],
    -10.0,
    10.0,
)
# Cantos bien redondos: con un bisel fino se leía como una tabla, y el de verdad es un cuerpo moldeado.
bisel(cuerpo, 4.5, 5, 30)
malla('cuerpo', cuerpo, 'blanco_plastico', raiz)

# La nariz: más angosta, baja hasta casi tocar la piel. Es de plástico como el cuerpo, y en su punta va el yunque de acero.
nariz = bmesh.new()
prisma_plano(nariz, [(-3.6, 3.2), (-5.0, 19.0), (5.0, 19.0), (4.0, 3.2)], -4.6, 4.6)
bisel(nariz, 1.8, 4, 30)
malla('nariz', nariz, 'blanco_plastico', raiz)

# El yunque: la chapa de acero de la punta, con la ranura por donde sale el corchete (6,8 mm, lo que el corchete abierto).
yunque = bmesh.new()
prisma_plano(yunque, [(-3.4, 0.0), (-3.6, 3.6), (3.8, 3.6), (3.4, 0.0)], -4.0, -3.4)
prisma_plano(yunque, [(-3.4, 0.0), (-3.6, 3.6), (3.8, 3.6), (3.4, 0.0)], 3.4, 4.0)
prisma_plano(yunque, [(-3.4, 0.0), (-3.6, 3.6), (-2.8, 3.6), (-2.6, 0.0)], -3.4, 3.4)
prisma_plano(yunque, [(2.6, 0.0), (2.8, 3.6), (3.8, 3.6), (3.4, 0.0)], -3.4, 3.4)
malla('yunque', yunque, 'acero_cepillado', raiz)

# La flecha de la nariz, en la cara de arriba: se pone sobre la línea de la herida para que el corchete quede centrado.
flecha = bmesh.new()
prisma(flecha, [(-1.6, 0.0), (1.6, 0.0), (0.0, -2.4)], 0.0, 0.25, colocar((4.42, 0, 9.0), (4.7, 0, 9.0)) @ Matrix.Rotation(pi / 2, 4, 'Z'))
malla('flecha', flecha, 'negro_mate', raiz, suave=False)

# La ventana que cuenta los corchetes, en el costado izquierdo del cuerpo, con sus tres marcas.
ventana = bmesh.new()
prisma_plano(ventana, [(-2.4, 22.0), (-2.4, 34.0), (6.0, 34.0), (6.0, 22.0)], -10.25, -10.0)
malla('ventana', ventana, 'gris_plastico', raiz, suave=False)
marcas = bmesh.new()
for z in (24.0, 28.0, 32.0):
    caja(marcas, (2.0, -10.3, z), (5.0, 0.1, 0.5))
malla('marcas', marcas, 'negro_mate', raiz, suave=False)
# El corchete que asoma en la ventana, verde como en la foto: es el que sigue.
siguiente = bmesh.new()
caja(siguiente, (1.8, -10.3, 23.0), (6.0, 0.12, 1.0))
malla('siguiente', siguiente, 'verde_anodizado', raiz, suave=False)

# El gatillo: una palanca gris que cuelga bajo el cuerpo, con su eje cerca de la nariz. Apretarla la acerca al cuerpo.
eje_del_gatillo = pivote('gatillo', raiz, (-5.0, 0.0, 46.0), 'Disparo', (0, 1, 0), 1.0)
gatillo = bmesh.new()
prisma_plano(
    gatillo,
    [(0.0, -2.0), (-3.0, -2.0), (-7.0, 14.0), (-11.0, 54.0), (-15.0, 74.0), (-14.0, 82.0), (-8.0, 86.0), (-1.0, 86.0), (0.0, 84.0), (-4.0, 74.0), (-3.0, 14.0)],
    -8.0,
    8.0,
)
bisel(gatillo, 1.2, 3, 30)
malla('gatillo', gatillo, 'gris_plastico', eje_del_gatillo)
# El eje, a la vista en los dos costados.
eje = bmesh.new()
cilindro(eje, (-5.0, -10.4, 46.0), (-5.0, 10.4, 46.0), 1.6, 1.6, 18)
malla('eje', eje, 'gris_claro', raiz)

# El corchete ancho, cerrado, en la punta: el puente de 6,5 mm a lo ancho de la nariz y las patas dobladas hacia dentro, como
# queda en la piel. Es de acero inoxidable, de 0,5 mm de alambre.
corchete = bmesh.new()
camino = [(0.0, -3.25, 1.6), (0.0, -3.25, 0.25), (0.0, -2.9, -0.05), (0.0, 2.9, -0.05), (0.0, 3.25, 0.25), (0.0, 3.25, 1.6)]
barrido(corchete, camino, circulo(0.25, 8))
barrido(corchete, [(0.0, -3.25, 1.6), (0.0, -2.2, 2.6), (0.0, -1.2, 2.9)], circulo(0.25, 8))
barrido(corchete, [(0.0, 3.25, 1.6), (0.0, 2.2, 2.6), (0.0, 1.2, 2.9)], circulo(0.25, 8))
malla('corchete', corchete, 'acero_pulido', raiz)

meta_raiz(
    raiz,
    SLUG,
    'Corchetera de piel desechable, 35 corchetes anchos',
    'Largo 137 mm · 35 corchetes anchos de 6,5 × 4,7 mm cerrados · gatillo de un apretón por corchete',
    notas='La punta (origen) es la salida del corchete; la flecha de la nariz va sobre la línea de la herida.',
)
# De perfil, donde se lee la cuña con el gatillo, y con menos luz: el plástico blanco a la exposición de siempre se quema.
exportar(raiz, SLUG, carpeta, vistas={'azimut': 12, 'elevacion': 12, 'exposicion': -1.3})
