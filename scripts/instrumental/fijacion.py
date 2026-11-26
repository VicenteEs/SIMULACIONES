"""
Instrumental de fijación de revolución: brocas, guías de broca, camisas,
medidor de profundidad, destornilladores, limitador de torque, machuelo,
avellanador, aguja de Kirschner.

Todos de pie, con la punta en el origen y el mango arriba (+Z), y el vástago
terminado en el acople rápido AO cuando lo lleva. Las medidas son las del
documento del traumatólogo (sistemas AO/ASIF: 2,0 / 2,4, 3,5 y 4,5 mm); donde
el documento da un rango, se toma el valor habitual.
"""

from lib import *
from detalles import *
from math import pi, sin, cos, radians, tan, sqrt

# Colores de referencia de cada sistema, por el diámetro de la broca. Son una
# convención de este manual para distinguirlos en pantalla, no un código
# oficial del fabricante.
COLOR_SISTEMA = {'mini': 'rojo_anodizado', 'pequeno': 'dorado_anodizado', 'grande': 'azul_anodizado', 'esponjosa': 'verde_anodizado'}


# --------------------------------------------------------------------------
# Broca
# --------------------------------------------------------------------------

def broca(slug, nombre, d, largo, lf, sistema, medidas, desde_mm=None, calibrada=False):
    """
    Broca helicoidal AO: punta de 118° con dos filos, hélice, cuello, vástago
    liso con marcas láser de profundidad y acople rápido.
    `d` es el diámetro, `largo` el total y `lf` lo que miden las acanaladuras.
    `calibrada` lleva la escala de las brocas de los clavos y de la LCP de
    5,0, que se lee contra la camisa para saber el largo del perno sin medidor:
    una marca cada 2 mm, más larga cada 10 y una banda cada 50 (P-017 E2,
    D-438). Sin ella, las marcas láser de cada 10 mm de siempre.
    """
    raiz = vacio('instrumento')
    R = d / 2
    rs = max(1.9, R * 0.95)  # vástago, nunca más delgado que el acople
    bm = bmesh.new()
    h_punta = R / tan(radians(59))
    nucleo = R * 0.40

    def fr(z, th):
        # El cono de la punta: el radio crece hasta R en `h_punta`.
        cono = min(1.0, max(0.04, z / h_punta))
        fase = (th * 2 / (2 * pi) - 2.15 * 2 * (z / lf) * 1.0) % 1.0
        v = abs(fase - 0.5) * 2
        tapa = 0.40
        rad = R if v < tapa else R - (R - nucleo) * min(1.0, (v - tapa) / (1 - tapa) * 1.7)
        return rad * cono if z < h_punta else rad
    campo(bm, 0.0, lf, fr, 70, 32)
    torno(bm, [(lf, R * 0.97), (lf + 1.2, rs * 0.92)], 32, tapas=False)
    cilindro(bm, (0, 0, lf + 1.2), (0, 0, largo - 16.0), rs * 0.92, rs * 0.92, 32, tapas=False)
    # el hombro entre el cuerpo y el vástago, para que no sea un escalón
    torno(bm, [(lf + 1.0, R * 0.98), (lf + 1.9, rs * 0.93)], 32, tapas=False)
    acople_ao(bm, largo - 16.0, rs, 16.0)
    bisel(bm, 0.05, 1, 60)
    malla('broca', bm, 'acero_pulido', raiz, angulo=48)

    # Marcas láser, cada 10 mm desde donde acaba la hélice
    bm = bmesh.new()
    if calibrada:
        # La escala, desde donde acaba la hélice hasta antes de la banda del sistema.
        for z in range(int(lf) + 4, int(largo - 26), 2):
            ancho = 1.6 if (z - int(lf) - 4) % 50 == 0 else 0.7 if (z - int(lf) - 4) % 10 == 0 else 0.25
            bandas(bm, [z], rs * 0.92, ancho)
    else:
        zs = [z for z in range(int(lf) + 6, int(largo - 20), 10)]
        bandas(bm, zs, rs * 0.92, 0.9)
    malla('marcas', bm, 'acero_oscuro', raiz)
    # Banda de color del sistema, junto al acople
    bm = bmesh.new()
    torno(bm, [(largo - 22.0, rs * 0.92 + 0.02), (largo - 19.0, rs * 0.92 + 0.02)], 32, tapas=False)
    malla('banda_sistema', bm, COLOR_SISTEMA[sistema], raiz)
    meta_raiz(raiz, slug, nombre, medidas)
    return raiz


# --------------------------------------------------------------------------
# Guías de broca
# --------------------------------------------------------------------------

def guia_doble(slug, nombre, od, ido, largo, medidas, excentricidad=1.0):
    """
    Guía de broca doble (DCP / LC-DCP): una barra con dos extremos distintos.
    El extremo neutro (verde) tiene el orificio centrado; el excéntrico (dorado)
    lo tiene desplazado hacia un lado, para que el tornillo comprima el trazo
    al apretarse.

    El corrimiento es `excentricidad` mm hacia +X, lo que corre la broca la guía
    de carga de verdad (D-442): hasta entonces era od * 0,17, casi 2 mm en la de
    11 mm, y el simulador, que pone la broca a 1 mm, la dibujaba fuera del
    orificio de su guía. La flecha grabada apunta hacia -X, al revés del
    corrimiento: se pone apuntando a la fractura, y la broca queda lejos de ella.
    Era vertical, a lo largo del eje, y no decía hacia dónde iba nada.
    """
    raiz = vacio('instrumento')
    # Cuerpo central con moleteado
    cuerpo = bmesh.new()
    zc0, zc1 = largo * 0.30, largo * 0.70
    estrias_rectas(cuerpo, zc0, zc1, od * 0.78, 14, 0.35, 3)
    cilindro(cuerpo, (0, 0, zc0 - 3.2), (0, 0, zc0), od * 0.62, od * 0.78, 28)
    cilindro(cuerpo, (0, 0, zc1), (0, 0, zc1 + 3.2), od * 0.78, od * 0.62, 28)
    bisel(cuerpo, 0.12, 1, 45)
    malla('cuerpo', cuerpo, 'acero_cepillado', raiz)
    # Extremo neutro (abajo, en el origen)
    n = bmesh.new()
    torno(n, [(0, od * 0.30), (0, od * 0.46), (largo * 0.12, od * 0.46), (largo * 0.12, od * 0.56), (zc0 - 3.2, od * 0.56), (zc0 - 3.2, od * 0.62)], 32)
    bisel(n, 0.08, 1, 60)
    malla('extremo_neutro', n, 'verde_anodizado', raiz)
    # Orificio visto desde abajo: un disco oscuro hundido
    h = bmesh.new()
    cilindro(h, (0, 0, -0.02), (0, 0, 0.5), ido / 2, ido / 2, 24)
    malla('orificio_neutro', h, 'negro_mate', raiz)
    # Extremo excéntrico (arriba): el orificio no está en el eje
    e = bmesh.new()
    torno(e, [(zc1 + 3.2, od * 0.62), (zc1 + 3.2, od * 0.56), (largo * 0.88, od * 0.56), (largo * 0.88, od * 0.46), (largo, od * 0.46), (largo, od * 0.30)], 32)
    bisel(e, 0.08, 1, 60)
    malla('extremo_excentrico', e, 'dorado_anodizado', raiz)
    h = bmesh.new()
    cilindro(h, (excentricidad, 0, largo - 0.5), (excentricidad, 0, largo + 0.02), ido / 2, ido / 2, 24)
    malla('orificio_excentrico', h, 'negro_mate', raiz)
    # La flecha grabada en el collar dorado, de lado y hacia -X: con el extremo de carga en el óvalo queda por encima de la placa,
    # a la vista, y se pone apuntando a la fractura. Una en cada cara, para que se lea desde los dos lados de la placa.
    f = bmesh.new()
    flecha = [(2.4, -0.45), (2.4, 0.45), (-0.6, 0.45), (-0.6, 1.2), (-2.6, 0.0), (-0.6, -1.2), (-0.6, -0.45)]
    r_collar = od * 0.56
    prisma_plano(f, flecha, r_collar - 0.35, r_collar + 0.12)
    # La otra cara: girada media vuelta sobre X, sigue apuntando a -X y no da la vuelta a sus caras, como lo haría un espejo.
    prisma_plano(f, flecha, r_collar - 0.35, r_collar + 0.12, M=Matrix.Rotation(pi, 4, 'X'))
    malla('flecha', f, 'acero_oscuro', raiz, loc=(0, 0, (zc1 + 3.2 + largo * 0.88) / 2))
    meta_raiz(raiz, slug, nombre, medidas)
    return raiz


def rosca_conica(bm, z0, z1, r_mayor0, r_mayor1, alto, paso, seg=36):
    """
    Hélice triangular sobre un cono: la rosca de la punta de una guía roscada LCP, que entra en el agujero de bloqueo, cónico
    como la cabeza del bloqueado. `r_mayor0` abajo y `r_mayor1` arriba; el valle, `alto` mm más adentro.
    """
    n = max(8, int((z1 - z0) / paso * 9))

    def fr(z, th):
        k = (z - z0) / max(1e-6, z1 - z0)
        r_mayor = r_mayor0 + (r_mayor1 - r_mayor0) * k
        fase = ((z - z0) / paso - th / (2 * pi)) % 1.0
        t = abs(fase - 0.5) * 2
        f = 1.0 - min(1.0, t / 0.5) if t < 0.5 else 0.0
        return r_mayor - alto + alto * f
    return campo(bm, z0, z1, fr, n, seg)


def guia_roscada(slug, nombre, rosca_d, alto_rosca, cuerpo_d, mango_d, ido, largo, paso, medidas):
    """
    Guía de broca roscada LCP («LCP drill sleeve», como la 323.027 de 2,8 y la 323.042 de 4,3): se enrosca en el agujero de
    bloqueo de la placa hasta que la rosca la toma entera, y la broca que pasa por ella sigue el eje de la rosca (P-017 E7).

    De abajo arriba, como en las fotos del instrumento: la punta roscada y cónica, corta, del grosor de la placa (`alto_rosca`);
    la camisa larga y lisa; y arriba la empuñadura con anillos, por donde entra la broca. Hasta E7 la punta era una rosca recta de
    casi 15 mm, que atravesaba la placa y se metía en el hueso, con un mango liso y un anillo dorado que no lleva.

    La punta en el origen y el eje en +Z (+Y en glTF): así el simulador la pone con el origen en la cara de abajo de la placa.
    """
    raiz = vacio('instrumento')
    r_rosca = rosca_d / 2
    # La punta: cónica, de 0,6 mm menos de diámetro abajo, como la cabeza del bloqueado que entra después por la misma rosca.
    p = bmesh.new()
    rosca_conica(p, 0.0, alto_rosca, r_rosca - 0.3, r_rosca, 0.35, paso, 36)
    malla('rosca', p, 'acero_cepillado', raiz)
    # El cuello sobre la rosca y la camisa.
    c = bmesh.new()
    r_cuerpo = cuerpo_d / 2
    r_mango = mango_d / 2
    z_mango = largo * 0.72
    perfil = [
        (alto_rosca, r_rosca - 0.25),
        (alto_rosca + 0.8, r_rosca - 0.25),
        (alto_rosca + 1.6, r_cuerpo),
        (z_mango - 2.0, r_cuerpo),
        (z_mango, r_mango),
    ]
    # La empuñadura: anillos de 0,4 mm de hondo cada 2,4 mm, el agarre de los dedos al enroscarla.
    z = z_mango + 2.0
    perfil.append((z, r_mango))
    while z + 2.4 < largo - 2.5:
        perfil += [(z + 0.5, r_mango - 0.4), (z + 1.3, r_mango - 0.4), (z + 1.8, r_mango)]
        z += 2.4
        perfil.append((z, r_mango))
    perfil += [(largo - 0.8, r_mango), (largo, r_mango - 0.8), (largo, ido / 2 + 0.3)]
    torno(c, perfil, 36)
    bisel(c, 0.08, 1, 50)
    malla('guia', c, 'acero_cepillado', raiz)
    # El orificio de arriba, por donde entra la broca: un disco oscuro hundido.
    o = bmesh.new()
    cilindro(o, (0, 0, largo - 0.6), (0, 0, largo + 0.02), ido / 2, ido / 2, 24)
    malla('orificio', o, 'negro_mate', raiz)
    # Y el de abajo, la salida de la broca en la punta de la rosca.
    o = bmesh.new()
    cilindro(o, (0, 0, -0.02), (0, 0, 0.4), ido / 2, ido / 2, 24)
    malla('salida', o, 'negro_mate', raiz)
    meta_raiz(raiz, slug, nombre, medidas)
    return raiz


# --------------------------------------------------------------------------
# Destornilladores
# --------------------------------------------------------------------------

def destornillador(slug, nombre, punta, largo, vastago_r, color_anillo, medidas, en_t=False, af=2.5, d_torx=3.0):
    """
    Destornillador: punta hexagonal o Stardrive, vástago, mango moleteado.
    Con `en_t` el mango es una barra transversal (el de «mango en T»).
    """
    raiz = vacio('instrumento')
    pv = pivote('giro_destornillador', raiz, (0, 0, 0), 'Giro', (0, 0, 1), 1.0)
    bm = bmesh.new()
    lp = 9.0
    if punta == 'hex':
        # El hexágono sale de la punta con una pequeña entrada cónica
        hexagono(bm, 0.0, lp, af)
    else:
        estrella(bm, 0.0, lp, d_torx)
    cilindro(bm, (0, 0, lp), (0, 0, lp + 3.0), (af if punta == 'hex' else d_torx) * 0.62, vastago_r, 20)
    zm = largo * 0.50 if not en_t else largo - 36.0
    cilindro(bm, (0, 0, lp + 3.0), (0, 0, zm), vastago_r, vastago_r, 24)
    bisel(bm, 0.05, 1, 55)
    malla('vastago', bm, 'acero_pulido', pv)
    # Mango
    m = bmesh.new()
    if not en_t:
        r = 9.5
        torno(m, [(zm, vastago_r + 0.6), (zm, r * 0.66), (zm + 3.0, r * 0.9), (zm + 6.0, r)], 36)
        estrias_rectas(m, zm + 6.0, largo - 8.0, r, 12, 0.6, 3)
        torno(m, [(largo - 8.0, r), (largo - 3.0, r * 0.82), (largo, r * 0.55), (largo, 0.05)], 36)
    else:
        torno(m, [(zm, vastago_r + 0.5), (zm, 7.0), (zm + 6.0, 7.5), (largo - 8.0, 8.5), (largo - 3.0, 7.0), (largo, 5.5), (largo, 0.05)], 36)
        # La barra transversal del mango en T (a lo largo de X), con ranuras
        zt = largo - 12.0
        estrias_rectas(m, -50.0, 50.0, 7.0, 10, 0.5, 3, M=Matrix.Translation((0, 0, zt)) @ Matrix.Rotation(pi / 2, 4, 'Y'))
        torno(m, [(-50.0, 7.0), (-52.5, 5.5), (-53.5, 0.05)], 30, Matrix.Translation((0, 0, zt)) @ Matrix.Rotation(pi / 2, 4, 'Y'))
        torno(m, [(50.0, 7.0), (52.5, 5.5), (53.5, 0.05)], 30, Matrix.Translation((0, 0, zt)) @ Matrix.Rotation(pi / 2, 4, 'Y'))
    bisel(m, 0.1, 1, 50)
    malla('mango', m, 'negro_anodizado', pv, angulo=48)
    # Anillo de color del sistema
    a = bmesh.new()
    za = zm + 1.0 if not en_t else zm + 2.0
    torno(a, [(za, (9.5 if not en_t else 7.2) * 0.98), (za + 2.6, (9.5 if not en_t else 7.2) * 1.0)], 36, tapas=False)
    malla('anillo_color', a, color_anillo, pv)
    # Un destornillador gira sobre su eje: el simulador lo usa al apretar un tornillo
    declarar_articulacion('Giro', 'Atornillar', 0.0, 360.0, '°', 0.0)
    meta_raiz(raiz, slug, nombre, medidas)
    return raiz
