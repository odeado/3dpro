# Motor de render de 3DPro: Blender (Cycles) trabajando sin ventana.
# 3DPro (en el navegador) le manda la escena por la direccion interna de este
# mismo computador (127.0.0.1) y recibe la imagen. No se conecta a internet ni
# acepta pedidos de otros equipos.
import json, math, os, queue, re, shutil, subprocess, sys, tempfile, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs
import bpy
import numpy as np

PORT = int(os.environ.get('MOTOR3DPRO_PUERTO', '3917'))
IDLE = 45 * 60  # sin pedidos por este rato, se cierra solo
VERSION = 2
# lo pone el icono junto al reloj (blender/Bandeja.cs)
GALLERY = os.environ.get('MOTOR3DPRO_CARPETA') or os.path.join(os.path.expanduser('~'), 'Pictures', '3DPro')
LOG = os.environ.get('MOTOR3DPRO_REGISTRO')
NAME = re.compile(r'^[\w-]{1,80}\.(png|mp4|mp4\.png)$', re.ASCII)
MAX_BODY = 2_000_000_000
# paginas que pueden usarlo: 3DPro publicado o abierto en este mismo equipo
ORIGIN = re.compile(r'^https://3dpro\.[a-z0-9-]+\.workers\.dev$|^http://(localhost|xr\.localhost|127\.0\.0\.1)(:\d+)?$')

jobs = queue.Queue()
state = {'text': '', 'part': 0.0, 'gpu': '', 'busy': False, 'last': time.time()}


# ------------------------------------------------------------------ tarjeta
def pick_gpu():
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL'):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
        except Exception:
            continue
        found = [d for d in prefs.devices if d.type == kind]
        if found:
            for d in prefs.devices:
                d.use = d.type == kind
            return kind, found[0].name
    return '', ''


# ------------------------------------------------------------------- escena
class Pack:
    """[largo del texto][texto JSON][numeros]"""
    def __init__(self, body):
        n = int.from_bytes(body[:4], 'little')
        self.info = json.loads(body[4:4 + n].decode('utf-8'))
        self.body = body
        self.base = (4 + n + 15) // 16 * 16

    def array(self, ref, kind):
        return np.frombuffer(self.body, dtype=kind, count=ref['n'], offset=self.base + ref['o'])

    def raw(self, ref):
        return self.body[self.base + ref['o']:self.base + ref['o'] + ref['n']]


def turn(v):  # el alto de 3DPro es Y; el de Blender, Z
    return np.stack([v[:, 0], -v[:, 2], v[:, 1]], axis=1)


def matrix(m):
    return np.array(m, dtype=np.float64).reshape(4, 4).T


def blender_matrix(m):
    from mathutils import Matrix
    swap = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], dtype=np.float64)
    return Matrix((swap @ matrix(m)).tolist())


def load_images(pack, folder):
    out = []
    for i, ref in enumerate(pack.info['images']):
        path = os.path.join(folder, f'textura{i}.png')
        with open(path, 'wb') as f:
            f.write(pack.raw(ref))
        out.append(bpy.data.images.load(path))
    return out


def make_material(m, images, lamp):
    mat = bpy.data.materials.new('m')
    if not mat.node_tree:
        mat.use_nodes = True
    tree, nodes, link = mat.node_tree, mat.node_tree.nodes, mat.node_tree.links.new
    nodes.clear()
    out = nodes.new('ShaderNodeOutputMaterial')
    bsdf = nodes.new('ShaderNodeBsdfPrincipled')
    link(bsdf.outputs[0], out.inputs['Surface'])
    put = lambda name, v: setattr(bsdf.inputs[name], 'default_value', v)

    def image(index, data):
        n = nodes.new('ShaderNodeTexImage')
        n.image = images[index]
        if data:
            n.image.colorspace_settings.name = 'Non-Color'
        return n

    def times(a, b):
        n = nodes.new('ShaderNodeMix')
        n.data_type, n.blend_type = 'RGBA', 'MULTIPLY'
        n.inputs[0].default_value = 1
        link(a, n.inputs[6])
        link(b, n.inputs[7]) if hasattr(b, 'links') else setattr(n.inputs[7], 'default_value', b)
        return n.outputs[2]

    color, alpha = None, None
    if m.get('map') is not None:
        tex = image(m['map'], False)
        color, alpha = times(tex.outputs['Color'], (*m['color'], 1)), tex.outputs['Alpha']
    if m['vertexColors']:
        vc = nodes.new('ShaderNodeVertexColor')
        vc.layer_name = 'Col'
        color = times(color, vc.outputs['Color']) if color else times(vc.outputs['Color'], (*m['color'], 1))
    link(color, bsdf.inputs['Base Color']) if color else put('Base Color', (*m['color'], 1))
    put('Roughness', m['roughness'])
    put('Metallic', m['metalness'])
    if m.get('roughnessMap') is not None or m.get('metalnessMap') is not None:
        for key, name, channel in (('roughnessMap', 'Roughness', 1), ('metalnessMap', 'Metallic', 2)):
            if m.get(key) is None:
                continue
            sep, mul = nodes.new('ShaderNodeSeparateColor'), nodes.new('ShaderNodeMath')
            mul.operation = 'MULTIPLY'
            mul.inputs[1].default_value = m['roughness' if channel == 1 else 'metalness']
            link(image(m[key], True).outputs['Color'], sep.inputs[0])
            link(sep.outputs[channel], mul.inputs[0])
            link(mul.outputs[0], bsdf.inputs[name])
    if m.get('normalMap') is not None:
        bump = nodes.new('ShaderNodeNormalMap')
        bump.uv_map = 'UV'
        bump.inputs['Strength'].default_value = m.get('normalScale', 1)
        link(image(m['normalMap'], True).outputs['Color'], bump.inputs['Color'])
        link(bump.outputs[0], bsdf.inputs['Normal'])
    put('Transmission Weight', m['transmission'])
    put('IOR', m['ior'])
    put('Coat Weight', m['clearcoat'])
    put('Coat Roughness', m['clearcoatRoughness'])

    see = m['opacity']
    if m['transparent'] or m['alphaTest'] > 0 or m.get('alphaMap') is not None:
        value = alpha
        if m.get('alphaMap') is not None:
            value = image(m['alphaMap'], True).outputs['Color']
        if value is not None:
            n = nodes.new('ShaderNodeMath')
            n.operation = 'GREATER_THAN' if m['alphaTest'] > 0 else 'MULTIPLY'
            n.inputs[1].default_value = m['alphaTest'] or see
            link(value, n.inputs[0])
            link(n.outputs[0], bsdf.inputs['Alpha'])
        elif m['transparent']:
            put('Alpha', see)

    glow = m['emissive']
    if max(glow) > 0 or lamp:
        put('Emission Color', (*(lamp['color'] if lamp else glow), 1))
        if lamp:
            # a la vista se ve con su brillo; alumbra segun la fuerza de la lampara
            path, mix = nodes.new('ShaderNodeLightPath'), nodes.new('ShaderNodeMix')
            mix.data_type = 'FLOAT'
            mix.inputs[2].default_value = lamp['radiance']
            mix.inputs[3].default_value = min(8.0, max(1.5, lamp['seen']))
            link(path.outputs['Is Camera Ray'], mix.inputs[0])
            link(mix.outputs[0], bsdf.inputs['Emission Strength'])
        else:
            put('Emission Strength', 1.0)
            if m.get('emissiveMap') is not None:
                link(times(image(m['emissiveMap'], False).outputs['Color'], (*glow, 1)), bsdf.inputs['Emission Color'])
    return mat


def build_mesh(name, parts, mat):
    pos = np.concatenate([p['pos'] for p in parts]).astype(np.float32)
    nor = np.concatenate([p['nor'] for p in parts]).astype(np.float32)
    tri = np.concatenate([p['tri'] for p in parts]).astype(np.int32)
    mesh = bpy.data.meshes.new(name)
    mesh.vertices.add(len(pos))
    mesh.vertices.foreach_set('co', pos.ravel())
    mesh.loops.add(len(tri) * 3)
    mesh.loops.foreach_set('vertex_index', tri.ravel())
    mesh.polygons.add(len(tri))
    mesh.polygons.foreach_set('loop_start', np.arange(0, len(tri) * 3, 3, dtype=np.int32))
    if any(p['uv'] is not None for p in parts):
        uv = np.concatenate([p['uv'] if p['uv'] is not None else np.zeros((len(p['pos']), 2), np.float32) for p in parts])
        mesh.uv_layers.new(name='UV').data.foreach_set('uv', uv[tri.ravel()].astype(np.float32).ravel())
    if any(p['col'] is not None for p in parts):
        col = np.concatenate([p['col'] if p['col'] is not None else np.ones((len(p['pos']), 4), np.float32) for p in parts])
        mesh.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', col.astype(np.float32).ravel())
    mesh.attributes.new('custom_normal', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', nor.ravel())
    mesh.update(calc_edges=True)
    mesh.materials.append(mat)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new(name, mesh))


def clean():
    if state.get('folder'):
        shutil.rmtree(state['folder'], ignore_errors=True)


def load_scene(body):
    state.update(text='armando la escena', part=0.0)
    pack = Pack(body)
    info = pack.info
    bpy.ops.wm.read_factory_settings(use_empty=True)
    gpu, name = pick_gpu()
    state['gpu'] = name if gpu else 'procesador (sin tarjeta)'
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    clean()
    folder = state['folder'] = tempfile.mkdtemp(prefix='3dpro-')
    images = load_images(pack, folder)

    groups, seen = {}, set()
    for turn_no, g in enumerate(info['meshes']):
        m = matrix(g['matrix'])
        pos = pack.array(g['pos'], np.float32).reshape(-1, 3).astype(np.float64) @ m[:3, :3].T + m[:3, 3]
        # dos piezas iguales en el mismo lugar se tapan la luz una a la otra (salen
        # negras): se dibuja una sola, y las caras que justo coinciden se separan un pelo
        low, high = pos.min(0), pos.max(0)
        same = (len(pos), *np.round(np.concatenate([low, high, pos.mean(0)]) / (info['reach'] * 1e-3)).astype(np.int64))
        if same in seen:
            continue
        seen.add(same)
        size = high - low
        pos += (pos - (low + high) / 2) / np.maximum(size, 1e-9) * (info['reach'] * 1e-5 * (turn_no % 50))
        det = np.linalg.det(m[:3, :3])
        if abs(det) < 1e-12:  # aplastada del todo: igual se ve
            nm = m[:3, :3]
        else:
            nm = np.linalg.inv(m[:3, :3]).T
        nor = pack.array(g['nor'], np.float32).reshape(-1, 3) @ nm.T
        nor /= np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-12)
        tri = pack.array(g['tri'], np.uint32).reshape(-1, 3)
        if len(tri) and tri.max() >= len(pos):
            raise ValueError('una pieza llegó mal armada')
        part = {'pos': turn(pos), 'nor': turn(nor),
                'uv': pack.array(g['uv'], np.float32).reshape(-1, 2) if g.get('uv') else None,
                'col': pack.array(g['col'], np.float32).reshape(-1, 4) if g.get('col') else None}
        lamp = g.get('lamp')
        for start, count, index in g['groups']:
            t = tri[start // 3:(start + count) // 3]
            # fuera los triangulos aplastados (dos esquinas en el mismo punto)
            t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
            if not len(t):
                continue
            shine = None
            if lamp:
                a, b, c = (pos[t[:, k]] for k in range(3))
                area = float(np.linalg.norm(np.cross(b - a, c - a), axis=1).sum() / 2)
                shine = {'color': tuple(round(v, 4) for v in lamp['color']), 'radiance': float('%.3g' % (4 * lamp['power'] / max(area, 1e-9))), 'seen': lamp['seen']}
            key = (index, json.dumps(shine))
            groups.setdefault(key, (shine, []))[1].append({**part, 'tri': t[:, ::-1] if det < 0 else t})
    for i, ((index, _), (shine, parts)) in enumerate(groups.items()):
        # cada grupo trae solo los puntos que usa
        for p in parts:
            used, tri = np.unique(p['tri'], return_inverse=True)
            if len(used) < len(p['pos']):
                for k in ('pos', 'nor', 'uv', 'col'):
                    if p[k] is not None:
                        p[k] = p[k][used]
                p['tri'] = tri.reshape(-1, 3)
        at = 0
        for p in parts:
            p['tri'] = p['tri'].astype(np.int64) + at
            at += len(p['pos'])
        build_mesh(f'piezas{i}', parts, make_material(info['materials'][index], images, shine))

    from mathutils import Vector
    for l in info['lights']:
        kind = {'sun': 'SUN', 'point': 'POINT', 'spot': 'SPOT'}[l['type']]
        data = bpy.data.lights.new('luz', kind)
        data.color = l['color']
        if kind == 'SUN':
            data.energy, data.angle = l['power'], 0.04
        else:
            data.energy = l['power'] * 4 * math.pi
            data.shadow_soft_size = l['soft']
            if l['decay'] < 1.5:  # luz que no se apaga con la distancia
                if not data.node_tree:
                    data.use_nodes = True
                tree = data.node_tree
                fall = tree.nodes.new('ShaderNodeLightFalloff')
                fall.inputs['Strength'].default_value = 1
                emit = next(n for n in tree.nodes if n.type == 'EMISSION')
                tree.links.new(fall.outputs['Constant' if l['decay'] < 0.5 else 'Linear'], emit.inputs['Strength'])
        if kind == 'SPOT':
            data.spot_size, data.spot_blend = min(math.pi, l['angle'] * 2), l['penumbra']
        ob = bpy.data.objects.new('luz', data)
        p, d = l['at'], l.get('dir')
        ob.location = (p[0], -p[2], p[1])
        if d:
            ob.rotation_mode = 'QUATERNION'
            ob.rotation_quaternion = Vector((d[0], -d[2], d[1])).to_track_quat('-Z', 'Y')
        scene.collection.objects.link(ob)

    # cielo
    sky = info['sky']
    w, h = sky['w'], sky['h']
    img = bpy.data.images.new('cielo', w, h, float_buffer=True)
    img.colorspace_settings.name = 'Linear Rec.709'
    img.pixels.foreach_set(pack.array(sky['data'], np.float32))
    img.update()
    world = scene.world = bpy.data.worlds.new('cielo')
    if not world.node_tree:
        world.use_nodes = True
    tree = world.node_tree
    tree.nodes.clear()
    out, back, env = tree.nodes.new('ShaderNodeOutputWorld'), tree.nodes.new('ShaderNodeBackground'), tree.nodes.new('ShaderNodeTexEnvironment')
    env.image = img
    tree.links.new(env.outputs[0], back.inputs[0])
    back.inputs[1].default_value = sky['power']
    last = back
    if sky.get('back') or sky.get('see', 1) != sky['power']:
        flat, mix, path = tree.nodes.new('ShaderNodeBackground'), tree.nodes.new('ShaderNodeMixShader'), tree.nodes.new('ShaderNodeLightPath')
        if sky.get('back'):
            flat.inputs[0].default_value = (*sky['back'], 1)
        else:  # el cielo se ve mas apagado de lo que alumbra
            tree.links.new(env.outputs[0], flat.inputs[0])
            flat.inputs[1].default_value = sky['see']
        tree.links.new(path.outputs['Is Camera Ray'], mix.inputs[0])
        tree.links.new(back.outputs[0], mix.inputs[1])
        tree.links.new(flat.outputs[0], mix.inputs[2])
        last = mix
    tree.links.new(last.outputs[0], out.inputs[0])

    cam = bpy.data.objects.new('camara', bpy.data.cameras.new('camara'))
    scene.collection.objects.link(cam)
    scene.camera = cam

    c = scene.cycles
    c.device = 'GPU' if gpu else 'CPU'
    c.use_light_tree = True
    c.use_adaptive_sampling = True
    c.sample_clamp_indirect = 10
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces = 12, 6, 6, 12, 16
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    try:
        c.denoising_use_gpu = bool(gpu)
    except Exception:
        pass
    # relleno: abre un poco las sombras, menos en los rincones
    if info['fill'] > 0:
        c.use_fast_gi = True
        c.fast_gi_method = 'ADD'
        world.light_settings.ao_factor = info['fill']
        world.light_settings.distance = info['reach'] * 10
    scene.render.use_persistent_data = True
    scene.render.resolution_percentage = 100
    im = scene.render.image_settings
    im.file_format, im.color_mode, im.color_depth, im.exr_codec = 'OPEN_EXR', 'RGB', '16', 'NONE'
    return b'{"ok":true}'


def render(ask):
    scene = bpy.context.scene
    cam = scene.camera
    if cam is None:
        raise RuntimeError('falta la escena')
    state.update(text='preparando la tarjeta', part=0.0)
    w, h = max(16, min(8192, int(ask['w']))), max(16, min(8192, int(ask['h'])))
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.cycles.samples = max(1, min(8192, int(ask['samples'])))
    scene.cycles.adaptive_threshold = float(ask.get('noise', 0.02))
    scene.cycles.seed = int(ask.get('seed', 0))
    d = cam.data
    d.sensor_fit, d.angle = 'VERTICAL', math.radians(ask['fov'])
    d.clip_start, d.clip_end = max(1e-3, ask['near']), ask['far']
    cam.matrix_world = blender_matrix(ask['matrix'])
    path = os.path.join(state['folder'], 'imagen.exr')
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path)
    img.colorspace_settings.name = 'Linear Rec.709'
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    px[3::4] = 1
    state.update(text='lista', part=1.0)
    return np.minimum(px, 60000).astype(np.float16).tobytes()


@bpy.app.handlers.persistent
def on_stats(text, *_):
    found = re.search(r'(?:Sample|Muestra)\w* (\d+)/(\d+)', str(text))
    if found:
        state['part'] = int(found[1]) / max(1, int(found[2]))
        state['text'] = f'pasada {found[1]} de {found[2]}'
    state['last'] = time.time()


# ----------------------------------------------------------------- pedidos
class Door(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def allowed(self):
        host = (self.headers.get('Host') or '').split(':')[0]
        return host in ('127.0.0.1', 'localhost') and bool(ORIGIN.match(self.headers.get('Origin') or ''))

    def answer(self, code, body=b'', kind='application/json'):
        self.send_response(code)
        if self.allowed():
            self.send_header('Access-Control-Allow-Origin', self.headers['Origin'])
            self.send_header('Vary', 'Origin')
            self.send_header('Access-Control-Allow-Headers', 'content-type')
            self.send_header('Access-Control-Allow-Private-Network', 'true')
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def keep(self, name, body):
        # un render terminado, para verlo despues junto al reloj
        kind = b'\x89PNG' == body[:4] if name.endswith('.png') else b'ftyp' == body[4:8]
        if not NAME.match(name) or not kind:
            return self.answer(400)
        folder = os.path.join(GALLERY, '.mini') if name.endswith('.mp4.png') else GALLERY
        os.makedirs(folder, exist_ok=True)
        path = os.path.join(folder, name)
        with open(path + '.parte', 'wb') as f:
            f.write(body)
        os.replace(path + '.parte', path)
        self.answer(200, b'{}')

    def do_OPTIONS(self):
        self.answer(204 if self.allowed() else 403)

    def do_GET(self):
        if not self.allowed():
            return self.answer(403)
        path, _, ask = self.path.partition('?')
        if path != '/estado':
            return self.answer(404)
        if ask != 'bandeja':  # que el icono mire no cuenta como uso
            state['last'] = time.time()
        self.answer(200, json.dumps({'motor': '3dpro', 'version': VERSION, 'blender': bpy.app.version_string,
                                     **{k: state[k] for k in ('text', 'part', 'gpu', 'busy')}}).encode())

    def do_POST(self):
        size = int(self.headers.get('Content-Length') or 0)
        if self.allowed() and self.path == '/parar':
            self.answer(200, b'{}')
            if state['busy']:
                restart(self.server)
            return
        if self.allowed() and self.path == '/salir':
            self.answer(200, b'{}')
            clean()
            os._exit(0)
        path, _, ask = self.path.partition('?')
        if not self.allowed() or path not in ('/escena', '/cuadro', '/guardar') or size > MAX_BODY:
            self.close_connection = True
            return self.answer(403)
        body = self.rfile.read(size)
        state['last'] = time.time()
        if path == '/guardar':
            return self.keep(parse_qs(ask).get('nombre', [''])[0], body)
        done = {'event': threading.Event()}
        jobs.put((self.path, body, done))
        done['event'].wait()
        if 'error' in done:
            return self.answer(500, json.dumps({'error': done['error']}).encode())
        self.answer(200, done['body'], 'application/octet-stream')

    def log_message(self, *args):
        pass


class Server(ThreadingHTTPServer):
    allow_reuse_address = os.name != 'nt'
    daemon_threads = True


def restart(server):
    # Blender sin ventana no sabe cortar un render a la mitad: se cierra y vuelve a abrir
    clean()
    server.socket.close()
    command = [bpy.app.binary_path, *sys.argv[1:]] if bpy.app.binary_path else [sys.executable, *sys.argv]
    subprocess.Popen(command, env={**os.environ, 'MOTOR3DPRO_DE_NUEVO': '1'})
    os._exit(0)


def open_door():
    # recien reabierto, el puerto puede tardar un momento en quedar libre
    for _ in range(40 if os.environ.get('MOTOR3DPRO_DE_NUEVO') else 1):
        try:
            return Server(('127.0.0.1', PORT), Door)
        except OSError:
            time.sleep(0.25)
    return None


def main():
    server = open_door()
    if not server:
        print('\n  El motor ya estaba abierto. Puedes cerrar esta ventana.\n')
        return
    gpu, name = pick_gpu()
    state['gpu'] = name if gpu else 'procesador (sin tarjeta)'
    bpy.app.handlers.render_stats.append(on_stats)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    print(f'\n  Motor de render de 3DPro listo. Usa: {state["gpu"]} {gpu}\n  Deja esta ventana abierta (minimizada) mientras renderizas.\n', flush=True)
    while True:
        try:
            path, body, done = jobs.get(timeout=5)
        except queue.Empty:
            if time.time() - state['last'] > IDLE:
                return clean()
            continue
        state.update(busy=True, last=time.time())
        try:
            done['body'] = load_scene(body) if path == '/escena' else render(json.loads(body))
            if on_stats not in bpy.app.handlers.render_stats:
                bpy.app.handlers.render_stats.append(on_stats)
        except Exception as err:  # el motor sigue vivo y 3DPro muestra que paso
            import traceback
            traceback.print_exc()
            if LOG:
                with open(LOG, 'a', encoding='utf-8') as f:
                    f.write(time.strftime('%Y-%m-%d %H:%M:%S ') + traceback.format_exc() + '\n')
            done['error'] = str(err)
        state.update(busy=False, last=time.time())
        done['event'].set()


main()
if bpy.app.background and not os.environ.get('MOTOR3DPRO_PRUEBA'):
    sys.exit(0)
