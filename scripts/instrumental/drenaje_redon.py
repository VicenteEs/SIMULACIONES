"""
Drenaje aspirativo de Redon, CH 12, con su trocar (P-017 E16).

Como lo dan las fichas de B. Braun, de pfm medical y de MSF (Unicat):
- un tubo de PVC transparente de 50 cm y 4 mm (CH 12), con una franja que se ve en la radiografía;
- perforado en cruz en uno de sus extremos, 13,5 a 15 cm: ese tramo queda dentro de la herida, con **todos** sus agujeros bajo
  la piel, porque uno que queda fuera chupa aire y el frasco pierde el vacío;
- el otro extremo va montado en el trocar, una aguja de acero maciza, algo curva, con la punta en lanza: desde dentro de la
  herida atraviesa la piel por una contraabertura aparte, a un centímetro o más de la línea de sutura, y saca el tubo
  tirando de él. Después se corta el trocar y el tubo se conecta al frasco de vacío.

Con el convenio de la biblioteca, la punta del trocar está en el origen y sube por +Z. El tubo sale de su base y da una vuelta
suelta, como viene en el sobre; el tramo perforado es el último, el del extremo libre.

    blender --background --factory-startup --python scripts/instrumental/drenaje_redon.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

SLUG = 'drenaje-redon'
carpeta = iniciar(SLUG)
raiz = vacio('instrumento')

RADIO_DEL_TUBO = 2.0  # CH 12: 12 / 3 = 4 mm de diámetro
LARGO_DEL_TROCAR = 140.0
PERFORADO = 135.0


def pvc_transparente():
    """El PVC del tubo: incoloro y translúcido. glTF lo lleva como mezcla de transparencia."""
    m = bpy.data.materials.new('pvc_transparente')
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (0.86, 0.9, 0.92, 1.0)
    p.inputs['Roughness'].default_value = 0.2
    p.inputs['Alpha'].default_value = 0.55
    try:
        m.surface_render_method = 'BLENDED'
    except AttributeError:
        m.blend_method = 'BLEND'
    return m


# El trocar: una aguja maciza de 4 mm, con la punta en lanza (dos facetas) y una curva suave en su tercio de la punta, que es
# la que deja salir de dentro hacia fuera a través de la pared sin tener que girar la muñeca.
trocar = bmesh.new()
camino = []
for i in range(41):
    z = LARGO_DEL_TROCAR * i / 40
    # La curva: 9 mm de flecha en los primeros 50 mm, recta después.
    x = 9.0 * max(0.0, 1.0 - z / 50.0) ** 2
    camino.append((x, 0.0, z))
barrido(trocar, camino, circulo(RADIO_DEL_TUBO, 16), escala=lambda t: min(1.0, 0.08 + t * 14.0))
malla('trocar', trocar, 'acero_pulido', raiz)

# El tubo: sale de la base del trocar, sube y da una vuelta suelta. Se dibuja más corto que los 50 cm (aquí 42), para que el
# modelo quepa en la mano; el tramo perforado sí mide lo suyo.
tubo_camino = [(0.0, 0.0, LARGO_DEL_TROCAR - 6.0)]
for i in range(1, 13):
    tubo_camino.append((0.0, 0.0, LARGO_DEL_TROCAR - 6.0 + 120.0 * i / 12))
cx, cz, r = -55.0, LARGO_DEL_TROCAR + 114.0, 55.0
for i in range(1, 61):
    a = pi * 1.65 * i / 60
    tubo_camino.append((cx + r * cos(a), 0.0, cz + r * sin(a) * 1.05 + 0.0))
tubo = bmesh.new()
barrido(tubo, tubo_camino, circulo(RADIO_DEL_TUBO, 16))
malla('tubo', tubo, pvc_transparente(), raiz)

# La franja radiopaca, azul, por fuera del tubo a lo largo de todo él.
franja = bmesh.new()
barrido(franja, [(x + 0.0, -RADIO_DEL_TUBO * 0.92, z) for x, _, z in tubo_camino], circulo(0.35, 6))
malla('franja', franja, 'azul_anodizado', raiz)

# Los agujeros del tramo perforado: en cruz, de a dos por lado, cada 9 mm a lo largo de los últimos 135 mm. Se dibujan como
# discos oscuros sobre el tubo, que es como se ven a través del plástico.
largos = [0.0]
for a, b in zip(tubo_camino, tubo_camino[1:]):
    largos.append(largos[-1] + (Vector(b) - Vector(a)).length)
total = largos[-1]
agujeros = bmesh.new()
k = 0
d = total - PERFORADO + 4.0
while d < total - 3.0:
    i = max(j for j in range(len(largos)) if largos[j] <= d)
    f = (d - largos[i]) / max(1e-9, largos[i + 1] - largos[i])
    p = Vector(tubo_camino[i]).lerp(Vector(tubo_camino[i + 1]), f)
    tangente = (Vector(tubo_camino[i + 1]) - Vector(tubo_camino[i])).normalized()
    lado = Vector((0, 1, 0)) if k % 2 == 0 else tangente.cross(Vector((0, 1, 0))).normalized()
    for s in (1, -1):
        centro = p + lado * s * (RADIO_DEL_TUBO + 0.02)
        cilindro(agujeros, centro - lado * s * 0.05, centro + lado * s * 0.05, 0.7, 0.7, 10)
    k += 1
    d += 9.0
malla('agujeros', agujeros, 'negro_mate', raiz)

meta_raiz(
    raiz,
    SLUG,
    'Drenaje aspirativo de Redon CH 12 con trocar',
    'Tubo de PVC de 50 cm y 4 mm (CH 12) · 13,5 cm perforados en cruz · trocar de acero de 140 mm con punta en lanza',
    notas='La punta del trocar (origen) sale de dentro hacia fuera por una contraabertura; el tramo perforado queda entero bajo la piel.',
)
exportar(raiz, SLUG, carpeta, vistas={'azimut': 0, 'elevacion': 8})
