"""Dibuja el tobillo derecho con una fractura oblicua del peroné distal reducida y fijada con un tornillo de tracción y una
placa de tercio de caña de neutralización: la imagen del capítulo «Técnica AO» de la portada (P-019 E4), con fondo
transparente. Es la cirugía del caso 2837, la misma que enseña el video promocional (D-476).

    blender --background --factory-startup --python tecnica_ao_perone.py -- --salida CARPETA [--ancho 880] [--alto 1280]
            [--muestras 160] [--nombre tecnica-osteosintesis] [--marcas] [--cpu]

`--salida` va absoluta: con una relativa Blender escribe en la raíz de la unidad C:, no donde se está parado. Con `--marcas`
imprime dónde caen en la imagen los puntos que la portada numera (líneas `MARCA`), medidos proyectando con la misma
cámara: si se cambia el encuadre, las posiciones de `PASOS_AO` en `Ilustraciones.tsx` se rehacen con esto. `--acimut`,
`--giro`, `--distancia`, `--altura` y `--desplazar` cambian la cámara y la cara de la placa sin tocar las constantes, para
probar encuadres; `--cpu` fuerza el procesador (la gráfica es lo que usa el navegador cuando se opera el caso, y las dos a la vez se estorban).

La portada no usa el PNG sino un WebP con alfa, hecho con Pillow (casi todo el cuadro es transparente):

    python -c "from PIL import Image; Image.open('CARPETA/tecnica-osteosintesis.png').save('src/components/portada/imagenes/tecnica-osteosintesis.webp', quality=85, method=6, alpha_quality=100)"

Por qué no es una copia de `tecnica_ao.py` (la tibia con su placa LCP, que dibujó la portada hasta aquí): aquel inventaba la
fractura cortando una tibia aligerada del atlas. Este no inventa nada: parte del archivo del propio caso
(`medios/modelos/tobillo-derecho-fractura-de-perone-distal-*.glb`), que ya trae el peroné partido en dos fragmentos, con
la cara del trazo de verdad y la pose a la que se reduce (`posicionReducida`, la que usa la consola del simulador). Las
funciones de ayuda (importar, materiales, luces, cámara) son las de aquel, copiadas y no importadas: `tecnica_ao.py` se
ejecuta entera al cargarse y no se debe tocar mientras la portada siga pudiendo volver a su imagen.

De dónde sale cada cosa (todo en metros, como el simulador):
- los huesos, del archivo del caso: tibia, los dos fragmentos del peroné y el tarso. El antepié se quita: el cuadro es
  vertical y un pie entero lo desbordaría hacia donde van las líneas de los marcadores.
- la placa y los tornillos, del instrumental del simulador (`placa-tercio-de-cana.glb`, `tornillo-cortical-3-5.glb`), a
  tamaño real. La placa se moldea sobre el hueso como en el pabellón: se ajusta una curva suave a la cara lateral del
  peroné y las dos mitades la siguen, en vez de apoyarla recta.

Ejes de Blender en el archivo importado: z hacia arriba, el frente del cuerpo mira a -y y lo lateral de la pierna derecha
es -x (la línea media del cuerpo está en x = 0). El glTF trae los ejes de otra forma (y hacia arriba): `ejes_de_gltf` pasa
de uno a otro lo que el archivo guarda como extras (la pose reducida).
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.kdtree import KDTree
from bpy_extras.object_utils import world_to_camera_view

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opc = {'salida': None, 'ancho': 880, 'alto': 1280, 'muestras': 160, 'nombre': 'tecnica-osteosintesis', 'marcas': False,
       'acimut': None, 'giro': None, 'cpu': False, 'distancia': None, 'altura': None, 'desplazar': None}
i = 0
while i < len(args):
    k = args[i]
    if k in ('--salida', '--nombre'):
        opc[k[2:]] = args[i + 1]; i += 2
    elif k in ('--ancho', '--alto', '--muestras'):
        opc[k[2:]] = int(args[i + 1]); i += 2
    elif k in ('--acimut', '--giro', '--distancia', '--altura', '--desplazar'):
        opc[k[2:]] = float(args[i + 1]); i += 2
    elif k in ('--marcas', '--cpu'):
        opc[k[2:]] = True; i += 1
    else:
        i += 1

SALIDA = Path(opc['salida'])
SALIDA.mkdir(parents=True, exist_ok=True)
MODELOS = Path('D:/simulaciones/medios/modelos')
# El archivo del caso lleva un sufijo con el identificador de la base: se busca por su nombre y no se escribe aquí entero,
# para que reemplazarlo (D-427) no rompa este guion.
ARCHIVO_DEL_CASO = next(MODELOS.glob('tobillo-derecho-fractura-de-perone-distal-*.glb'))

# ------------------------------------------------------------------------------------------------ qué se dibuja
# De los huesos del archivo se quedan estos. El antepié (metatarsianos y falanges) y los sesamoideos fuera: no dicen nada de
# la fractura y empujan al pie hacia el lado donde están los rótulos.
HUESOS_QUE_SE_QUEDAN = ('Tibia_derecha', 'Perone_derecho_1_fragmento_distal', 'Perone_derecho_2_fragmento_proximal',
                        'Astragalo_derecho', 'Calcaneo_derecho', 'Cuboides_derecho', 'Escafoides_tarsiano_derecho',
                        'Cuneiforme_medial_derecho', 'Cuneiforme_intermedio_derecho', 'Cuneiforme_lateral_derecho')

# La hendidura del trazo, en metros y a lo largo de su normal. Es un recurso del dibujo y no una medida: el caso reducido
# deja los dos fragmentos a 0,05 mm, y a tamaño de tarjeta eso se lee como un hueso entero, cuando la fractura es lo que el
# cuadro tiene que contar. Con 1,3 mm queda una línea oscura de 2 a 3 px que se lee como trazo cerrado y no como abierto, y el
# tornillo de tracción que la cruza dice que está reducido. Más ancha (se probó con 0,9 y con 1,7 mm en la tibia) deja de
# parecer una fractura reducida y se ve el hueso por dentro.
HENDIDURA = 0.0013

# ------------------------------------------------------------------------------------------------ los implantes
# La placa del simulador: 6 agujeros a 12 mm, 10 mm de ancho, 78 mm de largo, un tercio de tubo de 5,8 mm de radio. Origen en
# el centro de su cara de abajo: el centro de la sección queda en z = 0 .. 1 mm y los bordes cuelgan 2,2 mm. Los agujeros,
# en y = ±6, ±18, ±30 mm.
AGUJEROS_DE_LA_PLACA_MM = (-30.0, -18.0, -6.0, 6.0, 18.0, 30.0)
GROSOR_DE_LA_PLACA = 0.0010
CAIDA_DEL_BORDE = 0.0022
ANCHO_DE_LA_PLACA = 0.010
# Qué agujeros llevan tornillo bicortical y cuáles unicortical: los tres de arriba (fragmento proximal) y el de abajo junto al
# foco cruzan los dos lados del peroné; los dos de más abajo, frente al astrágalo, solo la cortical cercana (el caso 2837).
UNICORTICALES = (-30.0, -18.0)
# El tornillo del glb: punta en z = 0, cabeza arriba. Alto de su cabeza (del glb) para asentarla sobre la placa y para
# estirar solo el vástago cuando hace falta un largo distinto.
ALTO_DE_LA_CABEZA = 0.0024
SOBRESALE_LA_PUNTA = 0.0020  # un tornillo bicortical asoma un par de milímetros por la cortical de enfrente


def ejes_de_gltf():
    """La matriz que lleva un punto de los ejes del glTF (y arriba, el frente a +z) a los de Blender (z arriba, el frente a -y)."""
    return Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def importar(ruta):
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(ruta))
    nuevos = [o for o in bpy.data.objects if o not in antes]
    for o in nuevos:
        o.select_set(False)
    return nuevos


def aplicar_transformaciones(objeto):
    """Deja la malla en coordenadas del mundo: el glTF importa con padres vacíos y giros, y medir sobre la malla con la
    matriz a medias da alturas que no son las de la escena."""
    mundo = objeto.matrix_world.copy()
    objeto.parent = None
    objeto.matrix_world = mundo
    objeto.data.transform(mundo)
    objeto.matrix_world = Matrix.Identity(4)


def suavizar(objeto, niveles):
    """Subdivide y sombrea suave. Las normales personalizadas del glTF se quitan antes: con ellas la subdivisión deja el
    sombreado de las facetas viejas pintado encima de la superficie nueva."""
    bpy.context.view_layer.objects.active = objeto
    objeto.select_set(True)
    try:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except RuntimeError:
        pass
    if niveles > 0:
        mod = objeto.modifiers.new('subdividir', 'SUBSURF')
        mod.levels = niveles
        mod.render_levels = niveles
        bpy.ops.object.modifier_apply(modifier=mod.name)
    # Suave salvo en los cantos vivos: con todo suave, el borde del trazo (donde la cara plana se une a la caña) se
    # difumina y la fractura se lee como un surco y no como un corte.
    bpy.ops.object.shade_auto_smooth(angle=math.radians(50))
    objeto.select_set(False)


def material_de_la_cara_de_fractura():
    """El hueso por dentro: más oscuro y cálido que la superficie. Es lo único que se ve por la hendidura."""
    m = bpy.data.materials.new('cara_de_fractura')
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.30, 0.21, 0.16, 1)
    bsdf.inputs['Roughness'].default_value = 0.9
    return m


def material_del_hueso():
    """El del atlas (marfil mate), con una pizca de translucidez: de cerca el hueso sin ella parece yeso."""
    m = bpy.data.materials.new('hueso')
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.91, 0.886, 0.835, 1)
    bsdf.inputs['Roughness'].default_value = 0.72
    bsdf.inputs['Subsurface Weight'].default_value = 0.12
    bsdf.inputs['Subsurface Radius'].default_value = (1.0, 0.55, 0.35)
    bsdf.inputs['Subsurface Scale'].default_value = 0.0015
    return m


def material_del_titanio():
    """Titanio gris plata, satinado. Más claro que el del simulador (que se ve sobre el campo quirúrgico): sobre el
    marino de la tarjeta, el gris oscuro se confundía con el fondo en el borde de la placa. Con menos aspereza la cara
    de la placa reflejaba el cielo del mundo entero y salía blanca, como una tira de papel."""
    m = bpy.data.materials.new('titanio_portada')
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.58, 0.60, 0.63, 1)
    bsdf.inputs['Metallic'].default_value = 1.0
    bsdf.inputs['Roughness'].default_value = 0.38
    return m


def material_de_los_tornillos():
    """Titanio anodizado dorado, como vienen muchos tornillos. Del mismo gris que la placa, las cabezas se perdían dentro de
    sus agujeros y la placa parecía vacía: dorados, se cuentan de un vistazo."""
    m = bpy.data.materials.new('titanio_dorado')
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.86, 0.68, 0.36, 1)
    bsdf.inputs['Metallic'].default_value = 1.0
    bsdf.inputs['Roughness'].default_value = 0.32
    return m


def material_del_tornillo_de_traccion():
    """Acero algo más claro que el dorado de los de la placa: el de tracción es un tornillo cortical suelto, que no va por
    la placa, y a la vista se tiene que separar de ella sin etiqueta."""
    m = bpy.data.materials.new('acero_traccion')
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.74, 0.76, 0.80, 1)
    bsdf.inputs['Metallic'].default_value = 1.0
    bsdf.inputs['Roughness'].default_value = 0.30
    return m


# ------------------------------------------------------------------------------------------------ los huesos
def cargar_los_huesos():
    """Importa el caso y se queda con los huesos que se dibujan, en coordenadas del mundo y con el fragmento distal ya
    reducido. Devuelve (tibia, proximal, distal, tarso)."""
    nuevos = importar(ARCHIVO_DEL_CASO)
    huesos = {}
    for o in nuevos:
        if o.type == 'MESH' and o.name in HUESOS_QUE_SE_QUEDAN:
            huesos[o.name] = o
    for o in nuevos:
        if o.type == 'MESH' and o.name not in HUESOS_QUE_SE_QUEDAN:
            bpy.data.objects.remove(o)
    for o in huesos.values():
        aplicar_transformaciones(o)
    for o in [o for o in bpy.data.objects if o.type == 'EMPTY']:
        bpy.data.objects.remove(o)
    distal = huesos['Perone_derecho_1_fragmento_distal']
    proximal = huesos['Perone_derecho_2_fragmento_proximal']
    tibia = huesos['Tibia_derecha']
    tarso = [o for n, o in huesos.items() if n not in ('Tibia_derecha', distal.name, proximal.name)]
    return tibia, proximal, distal, tarso


def reducir(distal, pr):
    """Lleva el fragmento distal a donde la consola lo deja reducido (`posicionReducida`): primero el giro y después la
    traslación, en el espacio del modelo, que en el glTF es de otro eje. Antes de esto el fragmento está como lo dejó el
    taller, a 4,3 mm, 10,8° y 2,9 mm; después, a 0,05 mm de la cara del proximal."""
    m_gltf = Matrix.Translation((pr['x'], pr['y'], pr['z'])) @ Quaternion((pr['qw'], pr['qx'], pr['qy'], pr['qz'])).to_matrix().to_4x4()
    c = ejes_de_gltf()
    distal.data.transform(c @ m_gltf @ c.inverted())


def plano_del_trazo(distal, proximal):
    """El plano del trazo, medido sobre los vértices del borde de las dos caras (los que se tocan al reducir) y no leído
    del archivo: el `normalDelTrazo` del archivo es el del corte del taller y la consola mide 46° con el eje, que es lo
    que sale de la malla. Devuelve (centro, normal hacia distal, los puntos de la cara)."""
    kd = KDTree(len(proximal.data.vertices))
    for k, v in enumerate(proximal.data.vertices):
        kd.insert(v.co, k)
    kd.balance()
    cara = [v.co.copy() for v in distal.data.vertices if kd.find(v.co)[2] < 0.0006]
    puntos = np.array([[*p] for p in cara])
    centro = puntos.mean(axis=0)
    normal = Vector(np.linalg.svd(puntos - centro)[2][2])
    if normal.z > 0:
        normal = -normal
    print(f'TRAZO {len(cara)} puntos, normal {tuple(round(x, 3) for x in normal)}, '
          f'{math.degrees(math.acos(abs(normal.z))):.1f}° con el eje', flush=True)
    return Vector(centro), normal.normalized(), cara


def tapar_el_trazo(fragmento, centro, normal):
    """Pinta con el color del hueso por dentro las caras del fragmento que miran hacia el plano del trazo: por la
    hendidura es lo único que asoma."""
    cara = material_de_la_cara_de_fractura()
    fragmento.data.materials.append(cara)
    indice = len(fragmento.data.materials) - 1
    bm = bmesh.new()
    bm.from_mesh(fragmento.data)
    for f in bm.faces:
        c = f.calc_center_median()
        if abs((c - centro).dot(normal)) < 0.0004 and abs(f.normal.dot(normal)) > 0.80:
            f.material_index = indice
    bm.to_mesh(fragmento.data)
    bm.free()


# ------------------------------------------------------------------------------------------------ la placa y los tornillos
def eje_del_peroné(proximal, distal, centro):
    """El eje de la diáfisis a la altura del foco, apuntando hacia arriba: de los centros de las secciones del peroné unos
    centímetros por encima y por debajo. El eje principal de todo el hueso no sirve: el maléolo lo tira hacia fuera."""
    def centro_en(z):
        bm = bmesh.new()
        for fr in (proximal, distal):
            bm.from_mesh(fr.data)
        r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-7, plane_co=(0, 0, z),
                                   plane_no=(0, 0, 1))
        puntos = [v.co.copy() for v in r['geom_cut'] if isinstance(v, bmesh.types.BMVert)]
        bm.free()
        return sum(puntos, Vector()) / len(puntos)
    arriba = centro_en(centro.z + 0.045)
    abajo = centro_en(centro.z - 0.040)
    return (arriba - abajo).normalized()


def apoyar_la_placa(peroné, centro, eje, giro):
    """Dónde y cómo queda la placa sobre la cara lateral del peroné.

    Con rayos desde fuera se mide el relieve del hueso bajo la placa (largo y ancho); la placa de tercio de caña no se
    apoya recta, se moldea: sobre ese relieve se ajusta una curva suave (un polinomio de grado 3 a lo largo del eje) y se la
    sube lo justo para que no se hunda en ningún punto. `giro` es hacia dónde mira la placa, en grados desde lateral hacia
    anterior. Devuelve (normal hacia afuera, ancho, función de la altura, altura sobre el hueso a lo largo de y)."""
    lateral = Vector((-1, 0, 0))
    anterior = Vector((0, -1, 0))
    g = math.radians(giro)
    cara = (lateral * math.cos(g) + anterior * math.sin(g))
    cara = (cara - eje * cara.dot(eje)).normalized()
    ancho = eje.cross(cara).normalized()
    cara = ancho.cross(eje).normalized()
    ys = np.linspace(-0.045, 0.045, 61)
    anchos = np.linspace(-ANCHO_DE_LA_PLACA / 2, ANCHO_DE_LA_PLACA / 2, 9)
    relieve = np.full((len(ys), len(anchos)), np.nan)
    for a, s in enumerate(ys):
        for b, w in enumerate(anchos):
            origen = centro + eje * s + ancho * w + cara * 0.05
            tocado, lugar, *_ = peroné.ray_cast(origen, -cara)
            if tocado:
                relieve[a, b] = (lugar - centro).dot(cara)
    # La placa cuelga CAIDA_DEL_BORDE en sus bordes: por eso un hueso que baja hacia los lados la deja apoyar por el borde.
    caida = -CAIDA_DEL_BORDE * (anchos / (ANCHO_DE_LA_PLACA / 2)) ** 2
    exigido = np.nanmax(relieve - caida[None, :], axis=1)
    validos = ~np.isnan(exigido)
    ajuste = np.polynomial.Polynomial.fit(ys[validos], exigido[validos], 3)
    sobra = np.max(exigido[validos] - ajuste(ys[validos]))
    altura = lambda s: ajuste(s) + max(sobra, 0.0) + 0.00015  # noqa: E731
    hueco = np.mean(altura(ys[validos]) - exigido[validos])
    print(f'PLACA cara a {giro}° desde lateral, hueco medio {hueco * 1000:.2f} mm', flush=True)
    return cara, ancho, altura


def importar_la_placa(eje, ancho, cara, centro, altura):
    """La placa del simulador moldeada sobre el hueso: cada vértice sube según la curva `altura` de su posición a lo largo
    del eje, y gira con ella (la normal de la placa sigue a la pendiente de la curva)."""
    nuevos = importar(MODELOS / 'placa-tercio-de-cana.glb')
    placa = next(o for o in nuevos if o.name == 'placa')
    for o in nuevos:
        if o is not placa:
            bpy.data.objects.remove(o)
    aplicar_transformaciones(placa)
    # Sistema de la placa -> mundo: x = ancho, y = eje (hacia arriba del hueso), z = hacia afuera del hueso.
    base = Matrix(((ancho.x, eje.x, cara.x, 0), (ancho.y, eje.y, cara.y, 0), (ancho.z, eje.z, cara.z, 0), (0, 0, 0, 1)))
    h = 1e-4

    def fundir(vertice):
        x, y, z = vertice
        pendiente = (altura(y + h) - altura(y - h)) / (2 * h)
        # El giro de la placa en el plano (eje, cara) para seguir la curva: un punto a «z» de la cara se mueve a lo largo de la
        # normal inclinada, y no hacia arriba, o se aplastaría donde la pendiente sube.
        t = math.atan(pendiente)
        y2 = y - z * math.sin(t)
        z2 = altura(y) + z * math.cos(t)
        return Vector((x, y2, z2))
    for v in placa.data.vertices:
        v.co = centro + base @ fundir(v.co)
    placa.data.update()
    placa.data.materials.clear()
    placa.data.materials.append(material_del_titanio())
    bpy.context.view_layer.objects.active = placa
    placa.select_set(True)
    bpy.ops.object.shade_auto_smooth(angle=math.radians(35))
    placa.select_set(False)
    return placa, base


def medir_la_cabeza(tornillo):
    """Cuánto mide de alto la cabeza del tornillo: del último punto de la caña a la cima. Se mira por radios: la cabeza es
    lo que sobrepasa los 2 mm de radio."""
    zs = np.array([v.co.z for v in tornillo.data.vertices])
    rs = np.array([math.hypot(v.co.x, v.co.y) for v in tornillo.data.vertices])
    return zs.max() - zs[rs > 0.0022].min() if (rs > 0.0022).any() else ALTO_DE_LA_CABEZA


def tornillo(nombre, material, vastago):
    """Un tornillo cortical 3,5 del simulador con el vástago al largo pedido (`vastago`, de la cabeza a la punta, en
    metros). Se estira solo el tramo bajo la cabeza, porque estirar el tornillo entero deforma la cabeza. Devuelve el
    objeto, con la punta en z = 0 y el eje en +z hacia la cabeza."""
    nuevos = importar(MODELOS / 'tornillo-cortical-3-5.glb')
    pieza = next(o for o in nuevos if o.name.startswith('tornillo'))
    hueco = next((o for o in nuevos if o.name.startswith('hueco')), None)
    for o in nuevos:
        if o.type == 'EMPTY':
            bpy.data.objects.remove(o)
        elif o.type == 'MESH':
            aplicar_transformaciones(o)
    alto = max(v.co.z for v in pieza.data.vertices)
    cabeza = medir_la_cabeza(pieza)
    base_de_la_cabeza = alto - cabeza
    k = vastago / base_de_la_cabeza
    for v in pieza.data.vertices:
        v.co.z = v.co.z * k if v.co.z < base_de_la_cabeza else v.co.z + (vastago - base_de_la_cabeza)
    pieza.data.update()
    pieza.data.materials[0] = material
    if hueco is not None:
        # El hueco hexagonal de la cabeza sube con ella, entero: es un objeto aparte que el glb deja en la cima.
        for v in hueco.data.vertices:
            v.co.z += vastago - base_de_la_cabeza
        hueco.data.update()
        bpy.ops.object.select_all(action='DESELECT')
        hueco.select_set(True)
        pieza.select_set(True)
        bpy.context.view_layer.objects.active = pieza
        bpy.ops.object.join()
    pieza.name = nombre
    bpy.context.view_layer.objects.active = pieza
    pieza.select_set(True)
    bpy.ops.object.shade_smooth()
    pieza.select_set(False)
    return pieza, cabeza


def asentar(pieza, cabeza, punto_de_la_cabeza, direccion_hacia_dentro):
    """Pone el tornillo con la cara de abajo de su cabeza en `punto_de_la_cabeza` y su eje en la dirección de entrada."""
    arriba = -direccion_hacia_dentro.normalized()  # el eje del tornillo apunta de la punta a la cabeza
    q = Vector((0, 0, 1)).rotation_difference(arriba)
    alto = max(v.co.z for v in pieza.data.vertices)
    pieza.matrix_world = Matrix.Translation(punto_de_la_cabeza) @ q.to_matrix().to_4x4() @ Matrix.Translation(
        (0, 0, -(alto - cabeza)))


def espesor_del_peroné(peroné, origen, direccion):
    """Cuánto hueso cruza la recta, de la cortical de entrada a la de salida, por rayos desde fuera por los dos lados.

    No vale tirar un rayo y buscar dónde sale: el peroné del archivo es hueco (trae su canal medular, `canalMedular` en los
    extras) y el primer punto de salida es la pared del canal, a 3 mm, no la cortical de enfrente. Devuelve (espesor,
    entrada, salida) o None."""
    entra, p1, *_ = peroné.ray_cast(origen, direccion)
    if not entra:
        return None
    lejos = p1 + direccion * 0.06
    sale, p2, *_ = peroné.ray_cast(lejos, -direccion)
    if not sale:
        return None
    return (p2 - p1).length, p1, p2


# ------------------------------------------------------------------------------------------------ escena
def mundo_y_luces(escena, cam):
    """Las tres luces del atlas (`capas_y_cortes.py`) y un mundo en degradado: con un mundo de un solo color el metal no
    tiene qué reflejar y la placa sale gris plano, sin el brillo que dice «metal»."""
    mundo = bpy.data.worlds.new('mundo')
    escena.world = mundo
    mundo.use_nodes = True
    nt = mundo.node_tree
    for n_ in list(nt.nodes):
        nt.nodes.remove(n_)
    coords = nt.nodes.new('ShaderNodeTexCoord')
    separar = nt.nodes.new('ShaderNodeSeparateXYZ')
    rampa = nt.nodes.new('ShaderNodeValToRGB')
    rampa.color_ramp.elements[0].position = 0.30
    rampa.color_ramp.elements[0].color = (0.12, 0.14, 0.20, 1)
    rampa.color_ramp.elements[1].position = 0.68
    rampa.color_ramp.elements[1].color = (0.95, 0.97, 1.0, 1)
    mapa = nt.nodes.new('ShaderNodeMapRange')
    mapa.inputs['From Min'].default_value = -1.0
    mapa.inputs['From Max'].default_value = 1.0
    fondo = nt.nodes.new('ShaderNodeBackground')
    fondo.inputs['Strength'].default_value = 0.6
    salida = nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(coords.outputs['Generated'], separar.inputs['Vector'])
    nt.links.new(separar.outputs['Z'], mapa.inputs['Value'])
    nt.links.new(mapa.outputs['Result'], rampa.inputs['Fac'])
    nt.links.new(rampa.outputs['Color'], fondo.inputs['Color'])
    nt.links.new(fondo.outputs['Background'], salida.inputs['Surface'])
    escena.view_settings.view_transform = 'Standard'
    escena.view_settings.look = 'None'
    escena.view_settings.exposure = -0.1
    # Las luces se orientan respecto de la cámara y no con giros fijos: con la cámara girada la clave caería de frente y
    # aplanaría el hueso.
    adelante = (cam.matrix_world.to_quaternion() @ Vector((0, 0, -1))).normalized()
    derecha = adelante.cross(Vector((0, 0, 1))).normalized()
    arriba = derecha.cross(adelante).normalized()
    for nombre, energia, desde, color in (
        ('clave', 2.4, -derecha * 0.85 + arriba * 0.55 - adelante * 0.45, (1.0, 0.96, 0.92)),
        ('relleno', 0.7, derecha * 0.9 - adelante * 0.5 - arriba * 0.1, (0.80, 0.88, 1.0)),
        ('contraluz', 2.6, derecha * 0.45 + adelante * 0.85 + arriba * 0.35, (0.85, 0.92, 1.0)),
        ('contraluz_izquierdo', 1.6, -derecha * 0.6 + adelante * 0.8 + arriba * 0.2, (0.85, 0.92, 1.0)),
    ):
        luz = bpy.data.lights.new(nombre, 'SUN')
        luz.energy = energia
        luz.color = color
        luz.angle = math.radians(8)
        lo = bpy.data.objects.new(nombre, luz)
        escena.collection.objects.link(lo)
        lo.rotation_euler = (-desde.normalized()).to_track_quat('-Z', 'Y').to_euler()


def usar_la_grafica(escena):
    """La gráfica si la hay (OptiX y si no CUDA); si no, el procesador. Solo cambia cuánto tarda."""
    if opc['cpu']:
        return 'CPU'
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for tipo in ('OPTIX', 'CUDA'):
            prefs.compute_device_type = tipo
            prefs.get_devices()
            graficas = [d for d in prefs.devices if d.type == tipo]
            if graficas:
                for d in prefs.devices:
                    d.use = d.type == tipo
                escena.cycles.device = 'GPU'
                return tipo
    except Exception as e:  # noqa: BLE001
        print('sin gráfica:', e, flush=True)
    return 'CPU'


# Desde dónde se mira y hacia dónde mira la placa, en grados desde lateral hacia anterior (negativo: hacia atrás).
#
# Se probaron la vista lateral pura y varias intermedias. De lateral, la tibia tapa el borde anterior del peroné y con él la
# cabeza del tornillo de tracción, que entra por la cortical anterior: queda un reborde plateado de 3 px y la imagen
# cuenta una placa y no un tornillo de tracción. A 42° desde lateral la cabeza se ve entera junto a la tibia, el trazo
# cruza la cara lateral por debajo de ella y la placa todavía se ve de cara, con sus seis tornillos en fila. A 60° la
# placa se ve de canto y deja de leerse como placa.
# La placa va 28° hacia atrás de la cara lateral, sobre la posterolateral, donde se pone la de neutralización de un trazo
# que corre de delante abajo a atrás arriba: así deja descubierta la parte anterior de la cara lateral, que es por donde
# pasa el trazo a la vista.
ACIMUT_DE_LA_CAMARA = 42
GIRO_DE_LA_PLACA = -28
# A qué altura mira la cámara (z del mundo, en metros), desde qué distancia y cuánto se desplaza el encuadre hacia un lado.
ALTURA_DEL_ENCUADRE = -0.172
DISTANCIA_DE_LA_CAMARA = 0.52
DESPLAZAMIENTO_DEL_ENCUADRE = 0.03
# Qué parte del alto de la imagen dura el degradado de cada extremo (ver `difuminar_los_bordes`).
DIFUMINADO_DE_ARRIBA = 0.12
DIFUMINADO_DE_ABAJO = 0.12


def difuminar_los_bordes(ruta, arriba, abajo):
    """Hace transparentes los extremos de arriba y de abajo del cuadro, que es por donde los huesos salen de él.

    El cuadro es un recorte del tobillo: la tibia y el peroné siguen hacia arriba y el pie hacia abajo, y cortados en seco por
    el borde de la tarjeta se leen como una foto mal recortada. Con un degradado de alfa se pierden en el marino. Se hace
    aquí, sobre el PNG recién escrito, y no con una máscara en la hoja de estilos: la imagen es la misma en cualquier
    lugar donde se use, y la máscara se perdería en la miniatura que optimiza `next/image`. `arriba` y `abajo` son la parte
    del alto que dura el degradado."""
    imagen = bpy.data.images.load(str(ruta))
    imagen.alpha_mode = 'STRAIGHT'
    ancho, alto = imagen.size
    px = np.empty(ancho * alto * 4, dtype=np.float32)
    imagen.pixels.foreach_get(px)
    px = px.reshape(alto, ancho, 4)
    # La fila 0 de una imagen de Blender es la de abajo.
    desde_arriba = (alto - 1 - np.arange(alto)) / alto
    desde_abajo = np.arange(alto) / alto

    def rampa(x, largo):
        u = np.clip(x / largo, 0.0, 1.0)
        return u * u * (3 - 2 * u)
    px[:, :, 3] *= (rampa(desde_arriba, arriba) * rampa(desde_abajo, abajo))[:, None]
    imagen.pixels.foreach_set(px.ravel())
    imagen.filepath_raw = str(ruta)
    imagen.file_format = 'PNG'
    imagen.save()
    bpy.data.images.remove(imagen)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    escena = bpy.context.scene
    tibia, proximal, distal, tarso = cargar_los_huesos()
    # `posicionReducida` vive en los extras del glTF, que Blender trae como propiedades personalizadas del objeto.
    reducir(distal, distal['posicionReducida'].to_dict())
    centro, normal, borde_del_trazo = plano_del_trazo(distal, proximal)

    for o in (tibia, proximal, distal, *tarso):
        o.data.materials.clear()
        o.data.materials.append(material_del_hueso())
    tapar_el_trazo(distal, centro, normal)
    tapar_el_trazo(proximal, centro, normal)
    for o in (tibia, proximal, distal, *tarso):
        suavizar(o, 0)
    # El distal se aparta del proximal a lo largo de la normal del plano: la hendidura es igual en todo el trazo.
    distal.data.transform(Matrix.Translation(normal * HENDIDURA))

    # La placa, sobre el peroné entero (los dos fragmentos juntos para los rayos: la hendidura no se cuela).
    union = bpy.data.objects.new('peroné_para_rayos', bpy.data.meshes.new('peroné_para_rayos'))
    escena.collection.objects.link(union)
    bm = bmesh.new()
    for fr in (proximal, distal):
        bm.from_mesh(fr.data)
    bm.to_mesh(union.data)
    bm.free()
    eje = eje_del_peroné(proximal, distal, centro)
    giro = opc['giro'] if opc['giro'] is not None else GIRO_DE_LA_PLACA
    cara, ancho, altura = apoyar_la_placa(union, centro, eje, giro)
    placa, base = importar_la_placa(eje, ancho, cara, centro, altura)

    dorado = material_de_los_tornillos()
    tornillos = []
    for y_mm in AGUJEROS_DE_LA_PLACA_MM:
        y = y_mm / 1000.0
        # El agujero en el mundo: sobre la curva, con la normal de la placa (inclinada con la pendiente).
        h = 1e-4
        pendiente = (altura(y + h) - altura(y - h)) / (2 * h)
        t = math.atan(pendiente)
        local_arriba = Vector((0, -math.sin(t), math.cos(t)))
        sobre_la_placa = centro + base @ Vector((0, y, altura(y) + GROSOR_DE_LA_PLACA))
        normal_de_la_placa = (base.to_3x3() @ local_arriba).normalized()
        dentro = -normal_de_la_placa
        medida = espesor_del_peroné(union, sobre_la_placa - dentro * 0.002, dentro)
        espesor = medida[0] if medida else 0.010
        vastago = (espesor * 0.72 if y_mm in UNICORTICALES else espesor + SOBRESALE_LA_PUNTA) + 0.0004
        pieza, cabeza = tornillo(f'tornillo_{y_mm:+.0f}', dorado, vastago)
        asentar(pieza, cabeza, sobre_la_placa, dentro)
        tornillos.append(pieza)
        print(f'TORNILLO {y_mm:+.0f} mm: espesor {espesor * 1000:.1f} mm, vástago {vastago * 1000:.1f} mm '
              f'({"unicortical" if y_mm in UNICORTICALES else "bicortical"})', flush=True)

    # El tornillo de tracción: perpendicular al trazo (por la normal del plano), de delante atrás, entrando por la cortical
    # anterior y cruzando el foco por su centro.
    dentro = normal if normal.dot(Vector((0, 1, 0))) > 0 else -normal  # de la cortical anterior hacia la posterior
    medida = espesor_del_peroné(union, centro - dentro * 0.03, dentro)
    if not medida:
        raise RuntimeError('el rayo del tornillo de tracción no tocó el peroné: el trazo no está donde se creía')
    espesor, entrada, _ = medida
    vastago = espesor + SOBRESALE_LA_PUNTA
    traccion, cabeza_t = tornillo('tornillo_de_traccion', material_del_tornillo_de_traccion(), vastago)
    asentar(traccion, cabeza_t, entrada, dentro)
    tornillos.append(traccion)
    print(f'TRACCION espesor {espesor * 1000:.1f} mm, entra en {tuple(round(x, 4) for x in entrada)}', flush=True)
    cabeza_de_traccion = entrada - dentro * (cabeza_t / 2)
    bpy.data.objects.remove(union)

    # Cámara.
    acimut = math.radians(opc['acimut'] if opc['acimut'] is not None else ACIMUT_DE_LA_CAMARA)
    hacia_camara = Vector((-math.cos(acimut), -math.sin(acimut), 0.0))
    objetivo = Vector((centro.x, centro.y, opc['altura'] if opc['altura'] is not None else ALTURA_DEL_ENCUADRE))
    distancia = opc['distancia'] if opc['distancia'] is not None else DISTANCIA_DE_LA_CAMARA
    posicion = objetivo + hacia_camara * distancia
    cam = bpy.data.objects.new('camara', bpy.data.cameras.new('camara'))
    escena.collection.objects.link(cam)
    cam.location = posicion
    cam.rotation_euler = (objetivo - posicion).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 85
    cam.data.sensor_fit = 'VERTICAL'
    cam.data.sensor_height = 24
    # El peroné con su placa a la izquierda de la imagen: el tercio de la izquierda queda para los círculos de los marcadores.
    cam.data.shift_x = opc['desplazar'] if opc['desplazar'] is not None else DESPLAZAMIENTO_DEL_ENCUADRE
    cam.data.shift_y = 0.0
    escena.camera = cam
    bpy.context.view_layer.update()
    mundo_y_luces(escena, cam)

    escena.render.engine = 'CYCLES'
    dispositivo = usar_la_grafica(escena)
    escena.cycles.samples = opc['muestras']
    escena.cycles.use_denoising = True
    escena.render.resolution_x = opc['ancho']
    escena.render.resolution_y = opc['alto']
    escena.render.film_transparent = True
    escena.render.image_settings.file_format = 'PNG'
    escena.render.image_settings.color_mode = 'RGBA'
    escena.render.filepath = str(SALIDA / f"{opc['nombre']}.png")

    if opc['marcas']:
        bpy.context.view_layer.update()
        # Los puntos que numera la portada, en tanto por ciento de la imagen (x desde la izquierda, y desde arriba).
        # El trazo a la vista: la placa tapa el centro del foco y solo asoma la parte anterior de la línea, que es lo que se ve y
        # lo que señala el marcador `trazo`. Se toma el promedio de los puntos del borde del trazo que miran hacia la cámara.
        visibles = sorted(borde_del_trazo, key=lambda p: -(p - centro).dot(hacia_camara))
        visibles = visibles[:max(1, len(visibles) // 4)]
        a_la_vista = sum(visibles, Vector()) / len(visibles)
        puntos = (
            ('trazo', a_la_vista),
            ('reduccion', centro + cara * 0.004),
            ('traccion', cabeza_de_traccion),
            ('placa_proximal', centro + base @ Vector((0, 0.030, GROSOR_DE_LA_PLACA))),
            ('placa_distal', centro + base @ Vector((0, -0.030, GROSOR_DE_LA_PLACA))),
        )
        for nombre, p in puntos:
            c = world_to_camera_view(escena, cam, p)
            print(f'MARCA {nombre} x={c.x * 100:.1f}% y={(1 - c.y) * 100:.1f}%', flush=True)
    print('DISPOSITIVO', dispositivo, flush=True)
    bpy.ops.render.render(write_still=True)
    difuminar_los_bordes(escena.render.filepath, DIFUMINADO_DE_ARRIBA, DIFUMINADO_DE_ABAJO)
    print('dibujada', escena.render.filepath, flush=True)


main()
