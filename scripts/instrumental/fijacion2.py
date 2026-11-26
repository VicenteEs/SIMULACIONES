"""
Instrumental de fijación, segunda parte: camisa con trocar, medidor de
profundidad, limitador de torque, machuelo, avellanador, aguja de Kirschner y
motor quirúrgico. Piezas de revolución con partes que se deslizan o giran.
"""

from lib import *
from detalles import *
from math import pi, sin, cos, radians, tan, sqrt


def tubo(bm, z0, z1, r_ext, r_int, seg=32):
    """Tubo hueco de pared fina, abierto por las dos bocas."""
    torno(bm, [(z0, r_int), (z0, r_ext), (z1, r_ext), (z1, r_int)], seg, tapas=False)


# --------------------------------------------------------------------------
# Camisa de protección con guía interna y trocar
# --------------------------------------------------------------------------

def camisa_trocar(slug, nombre, medidas):
    """
    Camisa de protección de partes blandas (Ø 8 / 6 mm), con la guía de broca
    interna (dorada) y el trocar que la asienta sobre el hueso. El trocar se
    desliza: sale 6 mm por la punta en reposo y se retira para pasar la broca.
    """
    raiz = vacio('instrumento')
    L = 96.0
    # Camisa exterior: tubo con dientes en la boca y un mango moleteado arriba
    c = bmesh.new()
    tubo(c, 0.0, L - 28.0, 4.0, 3.1)
    for i in range(8):  # los dientes de la boca, que agarran los tejidos
        a = 2 * pi * i / 8
        torno(c, [(0, 0.5), (0, 0.5), (-1.6, 0.05)], 6, Matrix.Translation((3.55 * cos(a), 3.55 * sin(a), 0.5)), tapas=False)
    torno(c, [(L - 28.0, 3.4), (L - 28.0, 6.5), (L - 24.0, 8.0), (L - 22.0, 8.0)], 28)
    estrias_rectas(c, L - 22.0, L - 4.0, 8.0, 14, 0.35, 3)
    torno(c, [(L - 4.0, 8.0), (L - 1.0, 7.0), (L, 5.0), (L, 3.2)], 28, tapas=False)
    bisel(c, 0.08, 1, 55)
    malla('camisa_exterior', c, 'acero_cepillado', raiz, angulo=48)
    # El mango lateral (P-017 E8), como el de la 357.127: sale del cuello de la camisa, sube en ángulo y deja la mano fuera del
    # rayo del arco en C y lejos de la broca. Sin él, la camisa se sostenía por el moleteado, a dos dedos de la broca que gira.
    h = bmesh.new()
    camino = [Vector((7.5, 0.0, L - 14.0)), Vector((30.0, 0.0, L - 2.0)), Vector((48.0, 0.0, L + 18.0)), Vector((58.0, 0.0, L + 52.0))]
    for a_, b_ in zip(camino[:-1], camino[1:]):
        cilindro(h, tuple(a_), tuple(b_), 4.2, 4.2, 18)
    for p_ in camino[1:-1]:
        esfera(h, tuple(p_), 4.2, 18, 10)
    cilindro(h, tuple(camino[-1]), tuple(camino[-1] + (camino[-1] - camino[-2]).normalized() * 34.0), 6.0, 6.0, 24)
    bisel(h, 0.08, 1, 55)
    malla('mango_lateral', h, 'acero_cepillado', raiz, angulo=40)
    # Guía interna dorada, con su cabeza
    g = bmesh.new()
    tubo(g, 2.0, L + 6.0, 3.0, 2.0)
    # La cabeza de la camisa de broca: un cilindro moleteado, como en las fotos. Hasta E8 era un tambor redondeado que se leía
    # como una bola dorada.
    torno(g, [(L + 6.0, 2.0), (L + 6.0, 6.5), (L + 7.0, 7.0), (L + 17.0, 7.0), (L + 18.0, 6.5), (L + 18.0, 2.0)], 28, tapas=False)
    estrias_rectas(g, L + 8.0, L + 16.0, 7.0, 16, 0.4, 3)
    bisel(g, 0.08, 1, 55)
    malla('guia_interna', g, 'dorado_anodizado', raiz, angulo=48)
    # Trocar: varilla de punta triangular y perilla; sale por la punta en reposo
    declarar_articulacion('Trocar', 'Retirar el trocar', 0.0, 30.0, 'mm', 0.0)
    tr = deslizador('trocar', raiz, (0, 0, 0), 'Trocar', (0, 0, 1), 1.0)
    t = bmesh.new()
    torno(t, [(-6.0, 0.05), (-3.0, 1.0), (0.0, 1.9)], 3, tapas=False)       # punta de tres facetas
    cilindro(t, (0, 0, 0), (0, 0, L + 38.0), 1.9, 1.9, 20)
    torno(t, [(L + 38.0, 1.9), (L + 38.0, 11.0), (L + 41.0, 12.0), (L + 52.0, 12.0), (L + 55.0, 10.0), (L + 55.0, 0.05)], 32)
    estrias_rectas(t, L + 41.0, L + 52.0, 12.0, 20, 0.5, 3)
    bisel(t, 0.08, 1, 55)
    malla('trocar', t, 'acero_pulido', tr, angulo=45)
    pe = bmesh.new()
    torno(pe, [(L + 38.0, 5.0), (L + 38.0, 11.2), (L + 40.0, 11.8)], 32, tapas=False)
    malla('collarin_trocar', pe, 'negro_anodizado', tr)
    meta_raiz(raiz, slug, nombre, medidas)
    return raiz


# --------------------------------------------------------------------------
# Medidor de profundidad
# --------------------------------------------------------------------------

def medidor_profundidad(slug, nombre, maximo, medidas):
    """
    Medidor de profundidad AO: una vaina con una varilla de gancho que se
    desliza. El gancho se pasa detrás de la cortical lejana y la vaina, apoyada
    en la cercana, lee en la escala la longitud del tornillo. La varilla se
    desliza de 0 a `maximo` mm.
    """
    raiz = vacio('instrumento')
    L = 150.0
    # Vaina (tubo) y cuerpo con ventana de lectura
    v = bmesh.new()
    tubo(v, 0.0, 78.0, 2.9, 1.5, 24)
    torno(v, [(78.0, 2.9), (78.0, 4.5), (84.0, 7.5), (88.0, 8.0), (L - 32.0, 8.0), (L - 28.0, 6.4)], 28)
    bisel(v, 0.08, 1, 55)
    malla('vaina', v, 'acero_cepillado', raiz, angulo=48)
    # El cuerpo de agarre, moleteado
    m = bmesh.new()
    estrias_rectas(m, L - 70.0, L - 30.0, 8.2, 12, 0.5, 3)
    torno(m, [(L - 30.0, 8.2), (L - 28.0, 7.0), (L - 14.0, 6.0), (L, 6.0), (L, 3.0), (L - 14.0, 3.0)], 28, tapas=False)
    bisel(m, 0.08, 1, 55)
    malla('agarre', m, 'acero', raiz, angulo=48)
    # Varilla y gancho, que salen por la punta y se deslizan hacia abajo al medir
    declarar_articulacion('Medicion', 'Sacar el gancho', 0.0, maximo, 'mm', 0.0)
    sl = deslizador('varilla', raiz, (0, 0, 0), 'Medicion', (0, 0, -1), 1.0)
    r = bmesh.new()
    cilindro(r, (0, 0, 1.0), (0, 0, L - 6.0), 1.0, 1.0, 14)
    # gancho: el último tramo se dobla 90° hacia +X y acaba afilado
    camino = [(0, 0, 3.0), (0, 0, 0.8), (0.9, 0, -0.6), (2.2, 0, -1.2), (3.6, 0, -1.2)]
    barrido(r, camino, circulo(1.0, 10), escala=lambda t: 1.0 - 0.3 * t)
    bisel(r, 0.05, 1, 55)
    malla('varilla', r, 'acero_pulido', sl)
    # La escala grabada en la varilla, cada 2 mm, con una marca larga cada 10 mm (legible por la ventana)
    e = bmesh.new()
    for i in range(0, int(maximo / 2) + 1):
        z = 90.0 + i * 1.0
        larga = (i % 5 == 0)
        caja(e, (1.05, 0, z), (0.1, 1.2 if larga else 0.8, 0.2))
    malla('escala', e, 'negro_mate', sl)
    # La ventana de lectura (oscura) y el rótulo de numerales
    w = bmesh.new()
    caja(w, (8.0, 0, 110.0), (0.2, 3.0, 36.0))
    malla('ventana', w, 'acero_oscuro', raiz)
    meta_raiz(raiz, slug, nombre, medidas)
    return raiz


# --------------------------------------------------------------------------
# Limitador de torque
# --------------------------------------------------------------------------

def limitador_torque(slug, nombre, nm, color, medidas):
    """
    Limitador de torque dinámico: el mango se desliza sobre el acople sin
    transmitir más de `nm` N·m, para no barrer la rosca de una placa bloqueada.
    El anillo de color indica el valor.
    """
    raiz = vacio('instrumento')
    L = 150.0
    pv = pivote('giro_limitador', raiz, (0, 0, 0), 'Giro', (0, 0, 1), 1.0)
    declarar_articulacion('Giro', 'Girar el mango', 0.0, 360.0, '°', 0.0)
    a = bmesh.new()
    cilindro(a, (0, 0, 0), (0, 0, 14.0), 3.2, 3.2, 20)
    # el acople hembra AO: un cilindro con un corte plano visible
    caja(a, (0, 2.5, 7.0), (2.4, 1.4, 6.0))
    torno(a, [(14.0, 3.2), (14.0, 5.2), (34.0, 6.0), (38.0, 9.5)], 28)
    bisel(a, 0.1, 1, 55)
    malla('acople', a, 'acero_pulido', pv)
    c = bmesh.new()
    torno(c, [(38.0, 9.5), (38.0, 15.0), (44.0, 16.0), (62.0, 16.0)], 36)
    bisel(c, 0.1, 1, 55)
    malla('cuerpo', c, 'acero_cepillado', pv, angulo=48)
    anillo = bmesh.new()
    torno(anillo, [(62.0, 16.04), (70.0, 16.04)], 36, tapas=False)
    torno(anillo, [(62.0, 16.04), (62.0, 16.5), (70.0, 16.5), (70.0, 16.04)], 36, tapas=False)
    malla('anillo_valor', anillo, color, pv)
    g = bmesh.new()
    estrias_rectas(g, 70.0, L - 16.0, 16.5, 20, 0.55, 3)
    torno(g, [(L - 16.0, 16.5), (L - 8.0, 15.0), (L - 2.0, 11.0), (L, 7.0), (L, 0.05)], 36)
    torno(g, [(70.0, 16.0), (70.0, 16.5)], 36, tapas=False)
    bisel(g, 0.12, 1, 55)
    malla('mango', g, 'negro_goma', pv, angulo=48)
    # La tapa con el valor, en un disco de otro color
    tp = bmesh.new()
    torno(tp, [(L - 2.0, 9.0), (L + 0.3, 9.0), (L + 0.3, 0.05)], 28, tapas=False)
    malla('tapa', tp, color, pv)
    meta_raiz(raiz, slug, nombre, medidas)
    return raiz


# --------------------------------------------------------------------------
# Machuelo
# --------------------------------------------------------------------------

def machuelo(slug, nombre, d_mayor, d_nucleo, paso, largo, medidas, lt=24.0, mat='acero_oscuro'):
    """
    Machuelo (tap): abre la rosca del hueso cortical denso antes del tornillo.
    Rosca helicoidal de verdad, tres acanaladuras que sacan la viruta y una
    entrada cónica; vástago con acople rápido. `lt` es lo que mide la rosca y
    `mat` el acabado: el de 3,5 de AO (311.32) es dorado, con unos 45 mm de
    rosca, y antes de D-435 salía gris y con 24 (P-017 E1).
    """
    raiz = vacio('instrumento')
    R, r = d_mayor / 2, d_nucleo / 2
    bm = bmesh.new()

    def fr(z, th):
        fase = ((z - 0.0) / paso - th / (2 * pi)) % 1.0
        t = abs(fase - 0.5) * 2
        f = 1.0 - min(1.0, t / 0.55) if t < 0.55 else 0.0
        # entrada cónica: la rosca crece en los primeros 4 pasos
        cono = min(1.0, 0.25 + z / (paso * 4.0))
        rad = r + (R - r) * f * cono
        # tres acanaladuras
        ang = (th * 3 / (2 * pi)) % 1.0
        if abs(ang - 0.5) < 0.09:
            rad = min(rad, r * 0.82)
        return rad * (1.0 if z > 0.6 else 0.7 + 0.3 * z / 0.6)
    campo(bm, 0.0, lt, fr, int(lt / paso * 8), 30)
    rs = max(2.0, R * 0.9)
    torno(bm, [(lt, r * 0.95), (lt + 2.0, rs * 0.95)], 24, tapas=False)
    cilindro(bm, (0, 0, lt + 2.0), (0, 0, largo - 16.0), rs * 0.95, rs * 0.95, 24, tapas=False)
    acople_ao(bm, largo - 16.0, rs * 0.95, 16.0)
    bisel(bm, 0.04, 1, 60)
    malla('machuelo', bm, mat, raiz, angulo=55)
    b = bmesh.new()
    bandas(b, [largo - 26.0], rs * 0.95, 3.0)
    malla('banda', b, 'acero_oscuro' if mat == 'dorado_anodizado' else 'dorado_anodizado', raiz)
    meta_raiz(raiz, slug, nombre, medidas)
    return raiz


# --------------------------------------------------------------------------
# Avellanador
# --------------------------------------------------------------------------

def avellanador(slug, nombre, d_cabeza, largo, medidas, d_piloto=2.4, z_piloto=3.0, filos=5):
    """
    Avellanador (countersink): cabeza cónica con filos y una guía piloto,
    que talla el lecho de la cabeza del tornillo en la primera cortical.
    El piloto entra en el agujero de deslizamiento y centra la cabeza: el de AO
    para el cortical de 3,5 es de 3,5 mm y la cabeza lleva tres filos (P-017 E1,
    D-435; antes salía con un piloto de 2,4 y cinco filos).
    """
    raiz = vacio('instrumento')
    R = d_cabeza / 2
    rp = d_piloto / 2
    bm = bmesh.new()

    def fr(z, th):
        if z < z_piloto:
            # La punta del piloto, achaflanada para entrar en el agujero.
            return rp * (0.75 + 0.25 * min(1.0, z / 0.6))
        elif z < z_piloto + (R - rp):
            base = rp + (z - z_piloto)
        else:
            base = R
        ang = (th * filos / (2 * pi)) % 1.0
        hueco = abs(ang - 0.5) < 0.16
        return base * (0.6 if hueco else 1.0)
    campo(bm, 0.0, z_piloto + (R - rp) + 3.0, fr, 40, 48)
    zc = z_piloto + (R - rp) + 3.0
    torno(bm, [(zc, R * 0.55), (zc + 3.0, 2.2)], 24, tapas=False)
    cilindro(bm, (0, 0, zc + 3.0), (0, 0, largo - 16.0), 2.2, 2.2, 24, tapas=False)
    acople_ao(bm, largo - 16.0, 2.2, 16.0)
    bisel(bm, 0.04, 1, 60)
    malla('avellanador', bm, 'acero_pulido', raiz, angulo=55)
    meta_raiz(raiz, slug, nombre, medidas)
    return raiz


# --------------------------------------------------------------------------
# Aguja de Kirschner
# --------------------------------------------------------------------------

def kirschner(slug, nombre, d, largo, medidas):
    """Aguja de Kirschner: varilla lisa de acero con punta de trocar de tres facetas."""
    raiz = vacio('instrumento')
    r = d / 2
    bm = bmesh.new()
    torno(bm, [(0.0, 0.01), (d * 2.6, r)], 3, tapas=False)          # tres facetas
    torno(bm, [(d * 2.6, r), (d * 2.6, r)], 12, tapas=False)
    cilindro(bm, (0, 0, d * 2.6), (0, 0, largo), r, r, 14)
    bisel(bm, 0.02, 1, 60)
    malla('aguja', bm, 'acero_pulido', raiz, angulo=60)
    # marcas de profundidad cada 10 mm
    m = bmesh.new()
    bandas(m, [float(z) for z in range(20, int(largo) - 10, 10)], r, 0.4, seg=14)
    malla('marcas', m, 'acero_oscuro', raiz)
    meta_raiz(raiz, slug, nombre, medidas)
    return raiz


# --------------------------------------------------------------------------
# Motor quirúrgico
# --------------------------------------------------------------------------

def motor(slug, nombre, medidas):
    """
    Motor quirúrgico a batería, de pistola, como el Colibri II (P-017 E8): el cuerpo va a lo largo del eje de la broca, con el
    acople rápido AO delante y el anillo azul del fabricante detrás del morro; la empuñadura baja del cuerpo, un poco echada
    hacia atrás, con dos gatillos en su cara de delante (el de arriba, reversa; el de abajo, avance) y la batería en el pie.

    Hasta E8 la empuñadura salía casi paralela al cuerpo y la batería quedaba arriba, como un cubo suelto: no se parecía a
    ningún motor. El origen sigue en la boca del acople y el cuerpo crece hacia +Z, que es lo que el lienzo necesita para
    montar el motor en la cola de la broca: la broca sale por el origen hacia -Z.
    """
    raiz = vacio('instrumento')
    declarar_articulacion('Gatillo', 'Pulsar el gatillo', 0.0, 14.0, '°', 0.0)
    declarar_articulacion('Mandril', 'Girar el mandril', 0.0, 360.0, '°', 0.0)
    # Acople rápido AO giratorio, en el origen: la boca, el collarín moleteado que se tira para soltar la broca, y el cuello.
    mand = pivote('mandril', raiz, (0, 0, 0), 'Mandril', (0, 0, 1), 1.0)
    m = bmesh.new()
    torno(m, [(0.0, 3.2), (0.0, 6.5), (3.0, 7.0), (6.0, 8.5), (12.0, 8.5)], 28)
    estrias_rectas(m, 12.0, 28.0, 9.5, 18, 0.5, 3)
    torno(m, [(28.0, 9.5), (30.0, 9.0), (32.0, 8.0), (36.0, 8.0)], 28, tapas=False)
    bisel(m, 0.08, 1, 55)
    malla('acople', m, 'acero_cepillado', mand, angulo=48)
    # El morro, negro, que se abre desde el acople hasta el cuerpo.
    c = bmesh.new()
    torno(c, [(36.0, 8.0), (36.0, 12.0), (44.0, 16.5), (54.0, 20.5), (60.0, 22.0)], 36, tapas=False)
    bisel(c, 0.1, 1, 55)
    malla('morro', c, 'negro_mate', raiz, angulo=48)
    an = bmesh.new()
    torno(an, [(60.0, 22.0), (60.0, 22.8), (68.0, 22.8), (68.0, 22.0)], 40, tapas=False)
    malla('anillo_marca', an, 'azul_anodizado', raiz)
    # El cuerpo: un cilindro negro a lo largo de la broca, cerrado atrás.
    k = bmesh.new()
    torno(k, [(68.0, 22.0), (68.0, 22.5), (150.0, 22.5), (160.0, 21.0), (166.0, 16.0), (169.0, 8.0), (169.0, 0.05)], 40)
    bisel(k, 0.15, 1, 55)
    malla('cuerpo', k, 'negro_mate', raiz, angulo=48)
    # La empuñadura: baja del cuerpo (-X) echada unos 13° hacia atrás (+Z), de sección oval, más larga de delante atrás que de
    # lado a lado, como la mano la toma.
    p0 = Vector((-6.0, 0.0, 112.0))
    p1 = Vector((-112.0, 0.0, 136.0))
    largo = (p1 - p0).length
    M = colocar(p0, p1)

    def oval(z, th, a=16.0, b=20.5):
        # Se estrecha un poco en la cintura, donde van los dedos.
        f = 1.0 - 0.06 * sin(pi * max(0.0, min(1.0, z / largo)))
        return f * a * b / sqrt((b * cos(th)) ** 2 + (a * sin(th)) ** 2)

    asa = bmesh.new()
    campo(asa, 0.0, largo, oval, 20, 40, M)
    bisel(asa, 0.1, 1, 55)
    malla('empunadura', asa, 'negro_goma', raiz, angulo=55)
    # La batería en el pie de la empuñadura, más ancha que ella, con su botón de soltar rojo.
    eje = (p1 - p0).normalized()
    bat = bmesh.new()
    caja(bat, (0, 0, 14.0), (40.0, 52.0, 28.0), M @ Matrix.Translation((0, 0, largo - 4.0)))
    bisel(bat, 2.0, 3, 35)
    malla('bateria', bat, 'gris_plastico', raiz, angulo=55)
    bo = bmesh.new()
    caja(bo, (0, 0, 0), (12.0, 3.0, 6.0), M @ Matrix.Translation((0, -26.5, largo + 6.0)))
    bisel(bo, 0.6, 2, 35)
    malla('boton_bateria', bo, 'rojo_anodizado', raiz, angulo=55)
    # Los gatillos, en la cara de delante de la empuñadura (hacia el acople, -Z): arriba la reversa, fija; abajo el avance, que
    # se pulsa. Cada uno es una pala que asoma unos 14 mm.
    delante = Vector((0.0, 0.0, -1.0))
    delante = (delante - eje * delante.dot(eje)).normalized()

    # La pala, en (a lo largo de la empuñadura, hacia delante): el eje y «delante» están los dos en el plano XZ, así que cada
    # punto cae en ese plano y `prisma_plano` la extruye de lado a lado (Y).
    PALA = [(0.0, 0.0), (0.0, 8.0), (3.0, 14.0), (9.0, 15.5), (15.0, 13.0), (17.0, 5.0), (17.0, 0.0)]
    for nombre_g, s_g, articulado in (('gatillo_reversa', 16.0, False), ('gatillo', 40.0, True)):
        base = p0 + eje * s_g + delante * 18.0
        origen = Vector((0.0, 0.0, 0.0)) if articulado else base
        puntos = [origen + eje * du + delante * dv for du, dv in PALA]
        padre = pivote('gatillo', raiz, tuple(base), 'Gatillo', (0, 1, 0), -1.0) if articulado else raiz
        g = bmesh.new()
        prisma_plano(g, [(q.x, q.z) for q in puntos], -6.0, 6.0)
        bisel(g, 0.6, 2, 35)
        malla(nombre_g, g, 'negro_anodizado', padre, angulo=55)
    meta_raiz(raiz, slug, nombre, medidas)
    return raiz
