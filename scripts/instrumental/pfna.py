"""
El PFNA (P-017 E11): el clavo cefalomedular con hoja helicoidal y el
instrumental con que se pone la hoja en el cuello y la cabeza femoral.

La técnica de Synthes del PFNA (la guía de técnica quirúrgica, págs. 16 a 29)
es la fuente de la secuencia y de las cotas que da: la aguja guía de 3,2 mm
por la camisa del brazo de puntería a 130°, el medidor directo de esa aguja,
la broca canulada de 11,0 que abre la cortical lateral, la fresa canulada de
11,0 con la camisa de fijación puesta en el largo medido, y la hoja, que entra
desbloqueada en su insertador, a golpes suaves hasta el tope, y se bloquea
girando el insertador a la derecha. Lo que la técnica no acota —dónde cae el
agujero de la hoja desde el extremo del clavo, cuánto mide cada instrumento—
está tomado de las fotos y dicho así en cada función.

Todo de pie, con la punta en el origen y el mango hacia +Z, como el resto del
instrumental. El brazo de puntería es la excepción, como el arco de inserción:
su origen es el extremo del clavo, +Z sale del clavo por su eje y +X es el
lado del brazo, el lateral del muslo.
"""

from lib import *
from detalles import *
from math import pi, sin, cos, radians, tan, sqrt
import implantes as im
from fijacion2 import tubo

# El ángulo cervicodiafisario del brazo de puntería y del clavo: el PFNA viene en 125, 130 y 135, y el de la
# técnica, con el brazo de 356.811, es el de 130°.
CCD = 130.0
# Del extremo proximal del clavo al centro del agujero de la hoja, sobre el eje del clavo. La técnica no lo
# acota: es la propuesta con que el brazo de puntería apunta al agujero, y la misma que usa el simulador.
HOJA_DESDE_EL_EXTREMO_MM = 60.0
# El agujero distal del clavo de 240, desde la punta.
DISTAL_DESDE_LA_PUNTA_MM = 35.0


def _cuello():
    """
    Del clavo hacia la cabeza femoral: medial (−X) y arriba (+Z), a `CCD` grados de la diáfisis que baja. El
    PFN de `implantes.py` tiene el cuello y el desvío proximal hacia el mismo lado; aquí el extremo se desvía
    hacia lateral (+X), que es lo que deja entrar el clavo por la punta del trocánter mayor.
    """
    a = radians(CCD)
    return Vector((-sin(a), 0.0, -cos(a))).normalized()


# --------------------------------------------------------------------------
# El clavo
# --------------------------------------------------------------------------

def clavo_pfna(slug, nombre, medidas, largo=240.0, d=10.0):
    """
    Clavo PFNA estándar: Ø `d` en la diáfisis y 17 mm arriba, donde cruza la hoja; 6° de desvío mediolateral, en
    arco entre los 70 y los 100 mm del extremo, donde el cuerpo se adelgaza (P-017 E12); un agujero de Ø 11 a 130°
    de la diáfisis para la hoja y uno oblongo distal, que deja el bloqueo estático o el dinámico.
    """
    curva = im.linea_del_clavo(largo, im.DOBLADOS_DEL_CEFALOMEDULAR, eje_en=largo - 20.0)
    z_hoja = curva.en(HOJA_DESDE_EL_EXTREMO_MM)[0].z
    return im.clavo(slug, nombre, largo, d, curva, medidas,
                    [(z_hoja, tuple(_cuello()), 11.2, 0.0)],
                    [(DISTAL_DESDE_LA_PUNTA_MM, (1, 0, 0), 5.0, 7.0)],
                    mat='titanio', canulado=3.0, proximal=(largo - 100.0, 8.5, 30.0))


# --------------------------------------------------------------------------
# La hoja helicoidal
# --------------------------------------------------------------------------

def hoja_helicoidal(slug, nombre, largo, medidas):
    """
    Hoja helicoidal del PFNA: cuatro aletas que dan un cuarto de vuelta a lo largo de la mitad delantera, sobre
    un núcleo canulado de 3,2, y detrás un vástago de Ø 11 que corre por el agujero del clavo. La hoja no se
    atornilla: entra a golpes y las aletas, al girar, compactan el hueso esponjoso de la cabeza en vez de
    sacarlo. El cuarto de vuelta y el largo de las aletas son de las fotos, no de una cota.
    """
    raiz = vacio('implante')
    R = 5.5
    nucleo = 2.6
    zl = largo * 0.5
    filos, vueltas = 4, 0.25
    bm = bmesh.new()

    def fr(z, th):
        fase = (th * filos / (2 * pi) - vueltas * filos * z / zl) % 1.0
        v = abs(fase - 0.5) * 2  # 0 en el centro de la aleta
        n = nucleo * min(1.0, 0.68 + 0.32 * z / 6.0)
        # La punta: las aletas nacen del núcleo y llegan a su radio en 14 mm, como un filo de cincel.
        r_aleta = n + (R - n) * min(1.0, 0.35 + 0.65 * z / 14.0)
        ancho = 0.2
        if v < ancho:
            return r_aleta
        if v < ancho + 0.1:
            return n + (r_aleta - n) * (1.0 - (v - ancho) / 0.1)
        return n
    campo(bm, 0.0, zl, fr, 110, 160)
    # El vástago, liso, con el chaflán de atrás.
    torno(bm, [(zl - 0.6, R * 0.98), (zl + 1.5, R), (largo - 1.2, R), (largo, R - 0.9), (largo, 1.6)], 48, tapas=False)
    bisel(bm, 0.05, 1, 50)
    malla('hoja', bm, 'titanio', raiz, angulo=40)
    # La cánula, oscura en las dos bocas, y la rosca de atrás donde se enrosca el insertador.
    c = bmesh.new()
    torno(c, [(-0.02, 0.05), (-0.02, 1.6)], 20, tapas=False)
    torno(c, [(largo + 0.02, 1.6), (largo + 0.02, 3.9)], 32, tapas=False)
    malla('canula', c, 'negro_mate', raiz)
    # La línea del mecanismo de bloqueo, que se cierra al girar el insertador.
    b = bmesh.new()
    bandas(b, [largo - 14.0], R, 0.5, seg=48)
    malla('bloqueo', b, 'acero_oscuro', raiz)
    meta_raiz(raiz, slug, nombre, medidas)
    return raiz


# --------------------------------------------------------------------------
# El medidor de la aguja guía de 3,2
# --------------------------------------------------------------------------

def medidor_guia(slug, nombre, medidas):
    """
    Medidor directo para la aguja guía de 3,2 (356.829): un tubo que se pasa por la aguja hasta apoyarlo en la
    camisa de protección. Por la ventana se ve el extremo de la aguja, y la escala da cuánto de ella hay en el
    hueso: el largo de la hoja que queda a ras de su punta.
    """
    raiz = vacio('instrumento')
    L = 190.0
    t = bmesh.new()
    tubo(t, 4.0, L - 18.0, 5.0, 1.8, 32)
    torno(t, [(L - 18.0, 5.0), (L - 16.0, 6.5), (L - 2.0, 6.5), (L, 5.5), (L, 1.8)], 32, tapas=False)
    estrias_rectas(t, L - 15.0, L - 3.0, 6.5, 14, 0.35, 3)
    bisel(t, 0.06, 1, 55)
    malla('tubo', t, 'acero_cepillado', raiz, angulo=48)
    # El pie dorado, que se apoya en la camisa de la hoja.
    p = bmesh.new()
    torno(p, [(0.0, 1.8), (0.0, 7.0), (4.0, 7.0), (5.5, 5.0)], 32, tapas=False)
    malla('pie', p, 'dorado_anodizado', raiz)
    # La ventana por donde se ve la aguja, y la escala junto a ella.
    w = bmesh.new()
    caja(w, (5.02, 0, 100.0), (0.1, 2.4, 110.0))
    malla('ventana', w, 'negro_mate', raiz)
    e = bmesh.new()
    regla(e, 50.0, 150.0, 1.0, 5.02, 0.1, 2.6, M=Matrix.Translation((0, 2.4, 0)), cada=5)
    malla('escala', e, 'negro_mate', raiz)
    meta_raiz(raiz, slug, nombre, medidas)
    return raiz


# --------------------------------------------------------------------------
# La broca y la fresa canuladas de 11,0
# --------------------------------------------------------------------------

def _cabeza_canulada(bm, R, z1, filos, vueltas, nucleo):
    """La punta y la hélice de una broca canulada: el cono abre desde la cánula, no desde un vértice."""
    torno(bm, [(0.0, 1.75), (R / tan(radians(59)) * 0.75, R * 0.98)], 40, tapas=False)
    helice_filos(bm, R / tan(radians(59)) * 0.75, z1, R, nucleo, filos, vueltas, 48, 70)


def broca_canulada(slug, nombre, medidas):
    """
    Broca canulada de 11,0 (356.822): pasa por la aguja guía y abre la cortical lateral hasta su tope, el
    collar dorado que topa con la camisa de protección. Es corta de filos: solo tiene que pasar la cortical.
    """
    raiz = vacio('instrumento')
    R, lf, L = 5.5, 30.0, 235.0
    bm = bmesh.new()
    _cabeza_canulada(bm, R, lf, 2, 0.55, 3.0)
    torno(bm, [(lf, R * 0.97), (lf + 2.0, 4.5)], 40, tapas=False)
    cilindro(bm, (0, 0, lf + 2.0), (0, 0, L - 18.0), 4.5, 4.5, 40, tapas=False)
    acople_ao(bm, L - 18.0, 3.2, 18.0)
    bisel(bm, 0.05, 1, 60)
    malla('broca', bm, 'acero_pulido', raiz, angulo=48)
    c = bmesh.new()
    torno(c, [(-0.02, 0.05), (-0.02, 1.75)], 20, tapas=False)
    malla('canula', c, 'negro_mate', raiz)
    t = bmesh.new()
    torno(t, [(150.0, 4.5), (150.0, 8.0), (152.0, 8.6), (164.0, 8.6), (166.0, 8.0), (166.0, 4.5)], 40, tapas=False)
    malla('tope', t, 'dorado_anodizado', raiz)
    m = bmesh.new()
    bandas(m, [float(z) for z in range(50, 141, 10)], 4.5, 0.7, seg=40)
    malla('marcas', m, 'acero_oscuro', raiz)
    meta_raiz(raiz, slug, nombre, medidas)
    return raiz


def broca_apertura(slug, nombre, medidas):
    """
    Broca canulada de 17,0 (pág. 17 de la técnica): pasa por la aguja guía de 3,2 dentro de la camisa de 20,0/17,0 y abre el
    trocánter hasta su tope. Filos largos, porque abre los 80 mm de la región trocantérea donde va el extremo grueso del clavo; y
    el tope es un collar ancho que asienta en la camisa, no en el hueso.
    """
    raiz = vacio('instrumento')
    R, lf, L = 8.5, 80.0, 330.0
    bm = bmesh.new()
    _cabeza_canulada(bm, R, lf, 3, 1.2, 4.0)
    torno(bm, [(lf, R * 0.97), (lf + 4.0, 5.0)], 48, tapas=False)
    cilindro(bm, (0, 0, lf + 4.0), (0, 0, L - 20.0), 5.0, 5.0, 40, tapas=False)
    acople_ao(bm, L - 20.0, 3.6, 20.0)
    bisel(bm, 0.05, 1, 60)
    malla('broca', bm, 'acero_pulido', raiz, angulo=48)
    c = bmesh.new()
    torno(c, [(-0.02, 0.05), (-0.02, 1.75)], 20, tapas=False)
    malla('canula', c, 'negro_mate', raiz)
    t = bmesh.new()
    torno(t, [(205.0, 5.0), (205.0, 10.5), (207.0, 11.2), (221.0, 11.2), (223.0, 10.5), (223.0, 5.0)], 48, tapas=False)
    malla('tope', t, 'dorado_anodizado', raiz)
    m = bmesh.new()
    bandas(m, [float(z) for z in range(100, 201, 10)], 5.0, 0.7, seg=40)
    malla('marcas', m, 'acero_oscuro', raiz)
    meta_raiz(raiz, slug, nombre, medidas)
    return raiz


def fresa_con_camisa(slug, nombre, medidas):
    """
    Fresa canulada de 11,0 (356.821) con su camisa de fijación (357.046): la camisa se corre por la escala del
    vástago hasta el largo medido de la hoja y se fija; al fresar por la aguja guía, la camisa topa con la camisa
    de protección y la fresa no pasa de ese largo. Va después de la broca, nunca en su lugar.
    """
    raiz = vacio('instrumento')
    R, lf, L = 5.5, 42.0, 260.0
    bm = bmesh.new()
    _cabeza_canulada(bm, R, lf, 3, 0.42, 3.4)
    torno(bm, [(lf, R * 0.97), (lf + 2.0, 4.5)], 40, tapas=False)
    cilindro(bm, (0, 0, lf + 2.0), (0, 0, L - 18.0), 4.5, 4.5, 40, tapas=False)
    acople_ao(bm, L - 18.0, 3.2, 18.0)
    bisel(bm, 0.05, 1, 60)
    malla('fresa', bm, 'acero_pulido', raiz, angulo=48)
    c = bmesh.new()
    torno(c, [(-0.02, 0.05), (-0.02, 1.75)], 20, tapas=False)
    malla('canula', c, 'negro_mate', raiz)
    # La escala del vástago: del largo de hoja 70 al 130, una marca por milímetro y una larga cada cinco.
    e = bmesh.new()
    regla(e, 150.0, 210.0, 1.0, 4.5, 0.1, 2.0, cada=5)
    malla('escala', e, 'negro_mate', raiz)
    # La camisa de fijación, que se desliza por la escala y se fija con su botón.
    declarar_articulacion('Camisa', 'Correr la camisa de fijación', 0.0, 50.0, 'mm', 25.0)
    sl = deslizador('camisa_de_fijacion', raiz, (0, 0, 0), 'Camisa', (0, 0, 1), 1.0)
    f = bmesh.new()
    torno(f, [(150.0, 4.6), (150.0, 7.5), (151.5, 8.4), (168.0, 8.4), (169.5, 7.5), (169.5, 4.6)], 40, tapas=False)
    estrias_rectas(f, 153.0, 166.0, 8.4, 16, 0.35, 3)
    bisel(f, 0.05, 1, 55)
    malla('camisa', f, 'dorado_anodizado', sl, angulo=48)
    k = bmesh.new()
    cilindro(k, (8.2, 0, 160.0), (12.5, 0, 160.0), 2.4, 2.4, 20)
    malla('boton', k, 'acero_pulido', sl)
    meta_raiz(raiz, slug, nombre, medidas)
    return raiz


# --------------------------------------------------------------------------
# El insertador de la hoja
# --------------------------------------------------------------------------

def insertador_hoja(slug, nombre, medidas):
    """
    Insertador de la hoja (356.823): se enrosca en la hoja con una presión suave a la izquierda («attach»), lo
    que la desbloquea para que gire al entrar; se mete a mano por la aguja y la camisa, se golpea suave en su
    tapa hasta el tope, y girándolo a la derecha («lock») se bloquea la hoja. El mango dorado de estrías es el
    de las fotos.
    """
    raiz = vacio('instrumento')
    r = bmesh.new()
    rosca(r, 0.0, 10.0, 3.2, 3.8, 1.25, 32)
    malla('rosca', r, 'acero_pulido', raiz)
    v = bmesh.new()
    tubo(v, 10.0, 150.0, 5.2, 1.7, 36)
    torno(v, [(150.0, 5.2), (150.0, 8.5), (152.0, 9.2), (160.0, 9.2)], 36, tapas=False)
    bisel(v, 0.06, 1, 55)
    malla('vastago', v, 'acero_cepillado', raiz, angulo=48)
    # Las flechas de «attach» y «lock» en el collar.
    fl = bmesh.new()
    for s in (-1, 1):
        caja(fl, (9.22, 0, 155.0 + s * 2.2), (0.08, 6.0, 0.7))
        caja(fl, (9.22, 3.0 * s, 155.0 + s * 2.2), (0.08, 1.4, 1.6))
    malla('flechas', fl, 'negro_mate', raiz)
    m = bmesh.new()
    torno(m, [(160.0, 9.2), (166.0, 15.0)], 40, tapas=False)
    estrias_rectas(m, 166.0, 268.0, 15.0, 8, 2.2, 5)
    torno(m, [(268.0, 15.0), (276.0, 12.0), (280.0, 11.0)], 40, tapas=False)
    bisel(m, 0.1, 1, 50)
    malla('mango', m, 'dorado_anodizado', raiz, angulo=40)
    t = bmesh.new()
    torno(t, [(280.0, 1.7), (280.0, 11.5), (283.0, 12.0), (292.0, 12.0), (294.0, 10.5), (294.0, 1.7)], 40, tapas=False)
    bisel(t, 0.08, 1, 55)
    malla('tapa_de_impacto', t, 'acero_pulido', raiz, angulo=48)
    meta_raiz(raiz, slug, nombre, medidas)
    return raiz


# --------------------------------------------------------------------------
# El brazo de puntería a 130°
# --------------------------------------------------------------------------

def brazo_punteria(slug, nombre, medidas, largo_del_clavo=240.0):
    """
    Brazo de puntería del PFNA a 130° (356.811) montado en el clavo: el mango en la línea del clavo, donde se
    enrosca el impactador, y el brazo radiotransparente que baja por fuera del muslo. Por su bloque pasa la camisa
    de protección de la hoja con la tuerca de apoyo dorada, apuntando al agujero de la hoja; más abajo, la camisa
    verde del perno distal. Origen en el extremo del clavo, +Z fuera de él y +X hacia el brazo.
    """
    raiz = vacio('instrumento')
    # El perno de conexión y el mango, como el arco de inserción: el impactador se enrosca arriba, a 108 mm.
    p = bmesh.new()
    torno(p, [(0.0, 3.4), (0.0, 4.4), (14.0, 4.4), (14.0, 6.0), (40.0, 6.0)], 24)
    rosca(p, 0.0, 14.0, 3.9, 4.5, 1.3, 24)
    malla('perno', p, 'acero_cepillado', raiz)
    m = bmesh.new()
    torno(m, [(40.0, 9.0), (40.0, 17.0), (48.0, 19.0), (96.0, 19.0), (104.0, 16.0), (108.0, 0.05)], 36)
    bisel(m, 0.4, 2, 45)
    mango = malla('mango', m, 'negro_anodizado', raiz, angulo=48)
    # El clavo curvo en el marco del brazo (P-017 E12): el brazo se enrosca en el tramo proximal, que baja por −Z, y el
    # clavo se dobla 6° hacia fuera (+X) entre los 70 y los 100 mm. El brazo de verdad está hecho para ese clavo: sus
    # camisas van al agujero de la hoja, a 130° de la diáfisis, y al distal, perpendicular a ella, no a los de un clavo
    # recto, que por el desvío quedaría 12 mm más adentro.
    linea = im.linea_del_clavo(largo_del_clavo, im.DOBLADOS_DEL_CEFALOMEDULAR, eje_en=0.0)
    extremo = linea.en(0.0)[0]

    def en_el_clavo(s):
        p, t = linea.en(s)
        return p - extremo, t

    d1, t1 = en_el_clavo(largo_del_clavo - DISTAL_DESDE_LA_PUNTA_MM)
    # Hacia fuera, perpendicular a la diáfisis en el plano del brazo: por ahí entra el perno distal.
    lado_distal = Vector((-t1.z, 0.0, t1.x)).normalized()
    # El brazo: sale del mango, gira hacia abajo y baja por fuera del muslo hasta el bloque del agujero distal.
    xb = 95.0
    bloque_c = d1 + lado_distal * ((xb - d1.x) / lado_distal.x)
    z_distal = bloque_c.z
    camino = curva_bezier((12.0, 0, 75.0), (70.0, 0, 75.0), (xb, 0, 66.0), (xb, 0, 20.0), 18)
    camino += [Vector((xb, 0, z)) for z in (0.0, -60.0, -120.0, -180.0, z_distal - 18.0)]
    br = bmesh.new()
    barrido(br, [tuple(q) for q in camino], [(6.0 * cos(2 * pi * i / 4 + pi / 4), 11.0 * sin(2 * pi * i / 4 + pi / 4)) for i in range(4)], None)
    bisel(br, 0.8, 2, 35)
    brazo = malla('brazo', br, 'negro_anodizado', raiz, angulo=48)
    # La camisa de la hoja, por la línea del agujero: desde el agujero hacia fuera, contra el cuello. Los 130° se miden
    # desde la diáfisis —el tramo distal—, hacia dentro (−X) en el plano del brazo; con el clavo recto, eran `_cuello()`.
    hoja, _ = en_el_clavo(HOJA_DESDE_EL_EXTREMO_MM)
    _, diafisis = en_el_clavo(largo_del_clavo - 20.0)
    medial = Vector((diafisis.z, 0.0, -diafisis.x)).normalized()
    n = (diafisis * cos(radians(CCD)) + medial * sin(radians(CCD))).normalized()
    t_brazo = xb / -n.x
    bloque = bmesh.new()
    centro = hoja - n * t_brazo
    M = colocar(centro - n * 14.0, centro + n * 14.0)
    caja(bloque, (0, 0, 14.0), (26.0, 30.0, 28.0), M)
    bisel(bloque, 0.8, 2, 35)
    bloque_hoja = malla('bloque_de_la_hoja', bloque, 'negro_anodizado', raiz, angulo=40)
    s = bmesh.new()
    M = colocar(hoja - n * 40.0, hoja - n * 190.0)
    torno(s, [(0.0, 5.6), (0.0, 8.0), (150.0, 8.0), (150.0, 5.6)], 36, M, tapas=False)
    malla('camisa_de_la_hoja', s, 'acero_cepillado', raiz)
    g = bmesh.new()
    torno(g, [(118.0, 8.0), (118.0, 10.5), (120.0, 11.0), (132.0, 11.0), (134.0, 10.5), (134.0, 8.0)], 36, M, tapas=False)
    estrias_rectas(g, 120.0, 132.0, 11.0, 12, 0.5, 3, M=M)
    torno(g, [(150.0, 1.6), (150.0, 5.6), (160.0, 5.6), (160.0, 7.5), (172.0, 7.5), (172.0, 1.6)], 36, M, tapas=False)
    malla('tuerca_y_camisa_de_broca', g, 'dorado_anodizado', raiz, angulo=48)
    # La camisa verde del perno distal, mediolateral, por el agujero distal.
    v = bmesh.new()
    M = colocar(d1 + lado_distal * 20.0, d1 + lado_distal * 170.0)
    torno(v, [(0.0, 4.0), (0.0, 5.5), (150.0, 5.5), (150.0, 4.0)], 28, M, tapas=False)
    torno(v, [(118.0, 5.5), (118.0, 8.5), (132.0, 8.5), (132.0, 5.5)], 28, M, tapas=False)
    malla('camisa_distal', v, 'verde_anodizado', raiz)
    bd = bmesh.new()
    caja(bd, (0.0, 0.0, 8.0), (26.0, 26.0, 16.0), colocar(bloque_c - lado_distal * 8.0, bloque_c + lado_distal * 8.0))
    bisel(bd, 0.8, 2, 35)
    bloque_distal = malla('bloque_distal', bd, 'negro_anodizado', raiz, angulo=40)
    # El mango y el brazo son de PEEK con fibra de carbono (AO Foundation, PFNA): en la fluoroscopia apenas se
    # adivinan, y la aguja se lee a través de ellos. Lo de acero —el perno y las camisas— sí se ve. La marca viaja
    # en el GLB (extras → userData) y la lee la radiografía; sin ella, el bloque tapaba la cabeza en la axial.
    for parte in (mango, brazo, bloque_hoja, bloque_distal):
        parte['radiotransparente'] = True
    meta_raiz(raiz, slug, nombre, medidas)
    return raiz
