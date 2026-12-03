# zach-d-films in Blender: the realistic half of a landscape documentary (people, rooms, real light), rendered with EEVEE.
# A reel's blender/shots.py builds each shot with these helpers; blender/run.py (via `python reel.py blender`) renders them,
# and `python reel.py render` drops the frames into the three.js edit at the shots' times.
#   room(...)  place(...)  person(...)  motion(...)  camera(...)  lamp / window_light / sun / sky / haze  paper(...)  box / plane / pbr / flat / image
import bpy, os, sys, glob, math, json, subprocess, hashlib
import numpy as np
from mathutils import Vector, Euler
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import retarget as RT

_p = HERE
while _p and not os.path.isdir(os.path.join(_p, '.claude')) and os.path.basename(_p) != 'what-if-animation':
    n = os.path.dirname(_p)
    if n == _p: break
    _p = n
ROOT = _p
ZD = os.path.join(ROOT, '.claude', 'skills', 'zach-d-films')
PH = os.path.join(ROOT, 'library', 'polyhaven')                 # Poly Haven models (CC0), one folder each: <id>/<id>_1k.gltf
TEX = os.path.join(ZD, 'people', 'world', 'tex')                 # scanned surfaces: <name>_diff / _rough / _nor
SKY = os.path.join(ZD, 'people', 'world', 'sky')                 # photographed skies (.hdr)
MOTION = [os.path.join(ZD, 'people', 'motion', 'ual.glb'), os.path.join(ZD, 'people', 'motion', 'ual2.glb')]
KITP = os.path.join(ROOT, '.claude', 'kit', 'people')            # the cast builder (MPFB); real-proportion people land in its out/
BLENDER = bpy.app.binary_path
FPS = 24      # landscape documentaries run at 24 fps (film; 20% fewer frames than 30)
col = None


def reset(n_frames, fps=FPS):
    """an empty scene for one shot: frames 1..n_frames."""
    global col
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.fps = fps; sc.frame_start, sc.frame_end = 1, n_frames; col = sc.collection
    _cache.clear()
    for k in list(bpy.app.driver_namespace.keys()):
        if str(k).startswith('clips:'): del bpy.app.driver_namespace[k]
    return sc


# ---------- materials ----------
def pbr(name, base, size=2.0, tint=(1, 1, 1), rough_k=1.0):
    """a scanned surface from people/world/tex, box-mapped (no UVs needed), tinted."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / size,) * 3; nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    def img(suffix, non_color):
        f = glob.glob(os.path.join(TEX, f'{base}_{suffix}.*'))
        if not f: return None
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(f[0], check_existing=True); n.projection = 'BOX'; n.projection_blend = 0.2
        if non_color: n.image.colorspace_settings.name = 'Non-Color'
        nt.links.new(mp.outputs['Vector'], n.inputs['Vector']); return n
    d = img('diff', False)
    if d:
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1
        nt.links.new(d.outputs['Color'], mix.inputs['A']); mix.inputs['B'].default_value = (*tint, 1); nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    r = img('rough', True)
    if r:
        mt = nt.nodes.new('ShaderNodeMath'); mt.operation = 'MULTIPLY'; mt.inputs[1].default_value = rough_k; nt.links.new(r.outputs['Color'], mt.inputs[0]); nt.links.new(mt.outputs[0], b.inputs['Roughness'])
    n = img('nor', True)
    if n:
        nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    return m


def flat(name, color, rough=0.6, metal=0.0, emit=None, strength=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    return m


def image(name, path, rough=0.75, tint=None):
    """a material showing a picture (archive scan, the kit's artwork), on planes made by plane()."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.abspath(path), check_existing=True); out = t.outputs['Color']
    if tint:
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1; mx.inputs['B'].default_value = (*tint, 1)
        nt.links.new(out, mx.inputs['A']); out = mx.outputs['Result']
    nt.links.new(out, b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; return m


# ---------- shapes ----------
def box(name, size, loc, mat, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel: mo = o.modifiers.new('bev', 'BEVEL'); mo.width = bevel; mo.segments = 3
    o.data.materials.append(mat); return o


def plane(name, w, h, loc, rot, mat):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot); o = bpy.context.object; o.name = name; o.scale = (w, h, 1)
    bpy.ops.object.transform_apply(scale=True); o.data.materials.append(mat); return o


def paper(name, path, w, loc, rz=0.0, lift=0.0):
    """a sheet of paper (a picture file) lying flat at loc (x, y, z of the table top); its height follows the picture."""
    img = bpy.data.images.load(os.path.abspath(path), check_existing=True); h = w * img.size[1] / max(1, img.size[0])
    return plane(name, w, h, (loc[0], loc[1], loc[2] + 0.002 + lift), (0, 0, rz), image(name, path, 0.8))


# ---------- Poly Haven models ----------
_cache = {}
def place(i, h=None, w=None, k=None, at=(0, 0, 0), rz=0.0):
    """a Poly Haven model (library/polyhaven/<i>), scaled to height h or width w (metres), standing at `at`, turned rz."""
    if i not in _cache:
        before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(PH, i, f'{i}_1k.gltf'))
        objs = [o for o in bpy.data.objects if o not in before]; c = bpy.data.collections.new('PH_' + i)
        for o in objs:
            for uc in o.users_collection: uc.objects.unlink(o)
            c.objects.link(o)
        bpy.context.view_layer.update()
        pts = [o.matrix_world @ Vector(v) for o in objs if o.type == 'MESH' for v in o.bound_box]
        mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        c.instance_offset = Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z)); _cache[i] = (c, mx - mn)
        col.children.link(c); bpy.context.view_layer.layer_collection.children[c.name].exclude = True
    c, size = _cache[i]
    s = k or (h / size.z if h else w / max(size.x, size.y) if w else 1)
    e = bpy.data.objects.new(i, None); e.instance_type = 'COLLECTION'; e.instance_collection = c
    e.scale = (s, s, s); e.location = at; e.rotation_euler = (0, 0, rz); col.objects.link(e); return e


# ---------- a room ----------
def room(w=12, d=10, h=4.0, floor='wood_floor_deck', wall='painted_plaster_wall', floor_tint=(0.62, 0.42, 0.3), wall_tint=(0.82, 0.72, 0.56),
         windows=(), panel=True, ceiling=(0.85, 0.8, 0.7)):
    """walls around x -w/2..w/2, y -d/2..d/2 (the camera usually looks toward +y). windows: [y, ...] on the left wall (x = -w/2),
    each 1.3 x 2.8 m with daylight coming in. Returns {'w','d','h','windows'}."""
    plane('floor', w, d, (0, 0, 0), (0, 0, 0), pbr('floor', floor, size=1.6, tint=floor_tint, rough_k=0.8))
    wm = pbr('wall', wall, size=2.5, tint=wall_tint)
    box('back', (w, 0.2, h), (0, d / 2, h / 2), wm); box('right', (0.2, d, h), (w / 2, 0, h / 2), wm); box('front', (w, 0.2, h), (0, -d / 2, h / 2), wm)
    box('ceiling', (w, d, 0.2), (0, 0, h + 0.1), flat('ceil', ceiling, 0.9))
    ww, z0, z1 = 1.3, 1.0, min(h - 0.5, 3.8)
    edges = sorted([-d / 2] + [e for y in windows for e in (y - ww / 2, y + ww / 2)] + [d / 2])
    for a, b in zip(edges[0::2], edges[1::2]): box('lw', (0.2, b - a, h), (-w / 2, (a + b) / 2, h / 2), wm)
    trim, cur = flat('trim', (0.93, 0.9, 0.82), 0.5), flat('curtain', (0.35, 0.05, 0.06), 0.85)
    for y in windows:
        box('lw_lo', (0.2, ww, z0), (-w / 2, y, z0 / 2), wm); box('lw_hi', (0.2, ww, h - z1), (-w / 2, y, (z1 + h) / 2), wm)
        box('mull', (0.08, 0.05, z1 - z0), (-w / 2 + 0.05, y, (z0 + z1) / 2), trim); box('mull', (0.08, ww, 0.05), (-w / 2 + 0.05, y, (z0 + z1) / 2 + 0.3), trim)
        for s in (-1, 1): box('curtain', (0.12, 0.4, z1 - z0 + 0.8), (-w / 2 + 0.25, y + s * 0.95, (z0 + z1) / 2 + 0.2), cur, bevel=0.05)
        window_light((-w / 2 + 0.3, y, (z0 + z1) / 2), size=(ww, z1 - z0))
    if panel:
        pw = flat('panel', (0.22, 0.12, 0.07), 0.45); box('wainscot', (w, 0.06, 1.0), (0, d / 2 - 0.13, 0.5), pw); box('wainscot', (0.06, d, 1.0), (w / 2 - 0.13, 0, 0.5), pw)
    return {'w': w, 'd': d, 'h': h, 'windows': list(windows)}


# ---------- light ----------
def _obj(name, data, loc, rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, data); o.location = loc; o.rotation_euler = rot; col.objects.link(o); return o
def aim(o, at):
    t = bpy.data.objects.new(o.name + '_target', None); t.location = at; col.objects.link(t)
    c = o.constraints.new('TRACK_TO'); c.target = t; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'; return o
def sky(hdr='kloofendal_48d_partly_cloudy_puresky', strength=0.6):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; nt = w.node_tree
    env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(os.path.join(SKY, hdr + '.hdr'), check_existing=True)
    nt.links.new(env.outputs['Color'], nt.nodes['Background'].inputs['Color']); nt.nodes['Background'].inputs['Strength'].default_value = strength
def sun(energy=4.0, color=(1.0, 0.93, 0.82), elev=55, azim=-70, angle=0.03):
    L = bpy.data.lights.new('sun', 'SUN'); L.energy = energy; L.color = color; L.angle = angle
    return _obj('sun', L, (0, 0, 10), Euler((math.radians(90 - elev), 0, math.radians(azim)), 'XYZ'))
def window_light(at, size=(1.3, 2.8), energy=220, color=(0.85, 0.9, 1.0)):
    L = bpy.data.lights.new('win', 'AREA'); L.shape = 'RECTANGLE'; L.size, L.size_y = size; L.energy = energy; L.color = color
    return _obj('win', L, at, (0, math.radians(90), 0))
def lamp(at, energy=120, color=(1.0, 0.78, 0.55), radius=0.3, reach=None):
    """a warm practical light (candles, a chandelier, an oil lamp). reach = how far it lights, in metres (a cluster of candles as one
    light keeps the short reach of a single candle, so the room stays dark)."""
    L = bpy.data.lights.new('lamp', 'POINT'); L.energy = energy; L.color = color; L.shadow_soft_size = radius
    if reach: L.use_custom_distance = True; L.cutoff_distance = reach
    return _obj('lamp', L, at)
def key(at, look, energy=60, color=(1.0, 0.8, 0.6), size=1.2):
    """a soft key light on a face."""
    L = bpy.data.lights.new('key', 'AREA'); L.size = size; L.energy = energy; L.color = color; return aim(_obj('key', L, at), look)
def rim(at, look, energy=180, color=(1.0, 0.75, 0.5)):
    L = bpy.data.lights.new('rim', 'SPOT'); L.energy = energy; L.spot_size = 0.6; L.color = color; return aim(_obj('rim', L, at), look)
def haze(center, size, density=0.012):
    """light beams through the air (a volume box)."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=center); o = bpy.context.object; o.name = 'haze'; o.scale = size
    m = bpy.data.materials.new('haze'); m.use_nodes = True; nt = m.node_tree; nt.nodes.remove(nt.nodes['Principled BSDF'])
    v = nt.nodes.new('ShaderNodeVolumeScatter'); v.inputs['Density'].default_value = density; v.inputs['Anisotropy'].default_value = 0.5
    nt.links.new(v.outputs['Volume'], nt.nodes['Material Output'].inputs['Volume']); o.data.materials.append(m); return o


# ---------- people ----------
def ensure_real(who):
    """kit/people/out/<who>_real.blend: the cast member at real human proportions (no big head or eyes, no cartoon garment)."""
    out = os.path.join(KITP, 'out', f'{who}_real.blend')
    if os.path.exists(out): return out
    spec_f = os.path.join(KITP, 'build', f'{who}.json')
    if not os.path.exists(spec_f): raise RuntimeError(f'{who}: no cast spec (build {who} with kit/people/people.py first)')
    s = json.load(open(spec_f)); s['targets'] = {k: v for k, v in s.get('targets', {}).items() if 'scale-incr' not in k and 'height2' not in k}
    s['headScale'] = 1.0; s.pop('garment', None)
    rf = os.path.join(KITP, 'build', f'{who}_real.json'); json.dump(s, open(rf, 'w'))
    r = subprocess.run([BLENDER, '-b', '-noaudio', '--python', 'build_person.py', '--', rf, os.path.join(KITP, 'out', f'{who}_real.glb')], cwd=KITP, capture_output=True, text=True, errors='ignore')
    if not os.path.exists(out): raise RuntimeError(f'{who}_real build failed: ' + (r.stdout + r.stderr)[-600:])
    return out


def person(who, at=(0, 0, 0), rz=0.0, skin_sss=0.15):
    """a real-proportion person from the cast, standing at `at`, facing -y turned by rz (radians). Returns its rig."""
    f = ensure_real(who)
    with bpy.data.libraries.load(f) as (src, dst): dst.objects = src.objects
    rig = None
    for o in dst.objects:
        col.objects.link(o)
        if o.type == 'ARMATURE': rig = o
        if o.type == 'MESH' and o.name.startswith('body'):
            for s in o.material_slots:
                b = s.material.node_tree.nodes.get('Principled BSDF') if s.material and s.material.use_nodes else None
                if b: b.inputs['Subsurface Weight'].default_value = skin_sss; b.inputs['Subsurface Radius'].default_value = (1.0, 0.35, 0.2); b.inputs['Subsurface Scale'].default_value = 0.01
    rig.name = who; rig['who'] = who; rig.location = at; rig.rotation_euler = (0, 0, rz); return rig


def fcurves(act):
    """every F-curve of an action (Blender 5 keeps them in layers / strips / channel bags)."""
    if act is None: return []
    if hasattr(act, 'fcurves'): return list(act.fcurves)
    return [fc for L in act.layers for st in L.strips for cb in st.channelbags for fc in cb.fcurves]


def _clip_file(clip):
    for f in MOTION:
        if not os.path.exists(f): continue
        _, _, acts = RT.load_clips(f)
        if clip in acts: return f
    raise RuntimeError(f'no motion clip {clip}')


def motion(rig, plan, in_place=True):
    """recorded motion on a person: plan = [(frame_from, frame_to, 'Clip_Name', clip_time_at_start), ...] (88 clips: ual + ual2).
    Baked once per person + plan and kept in blender/cache/ (the next shot or video with the same motion loads it in a moment)."""
    fps = bpy.context.scene.render.fps
    key = hashlib.md5(json.dumps([rig.get('who', rig.name), [list(p) for p in plan], in_place, fps]).encode()).hexdigest()[:16]
    cd = os.path.join(os.getcwd(), 'blender', 'cache'); f = os.path.join(cd, key + '.npz')
    if rig.animation_data: rig.animation_data_clear()
    if os.path.exists(f):
        D = np.load(f, allow_pickle=True); act = bpy.data.actions.new(rig.name + '_motion'); rig.animation_data_create(); rig.animation_data.action = act
        for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'      # the cached keys are quaternions (as the bake writes them)
        for path, idx, co in zip(D['paths'], D['idx'], D['co']):
            fc = act.fcurve_ensure_for_datablock(rig, str(path), index=int(idx)); fc.keyframe_points.add(len(co) // 2); fc.keyframe_points.foreach_set('co', co); fc.update()
        return
    RT.bake(rig, None, [(f0, f1, clip, t0, _clip_file(clip)) for (f0, f1, clip, t0) in plan], fps=fps, in_place=in_place)
    F = fcurves(rig.animation_data.action if rig.animation_data else None)
    if F:
        os.makedirs(cd, exist_ok=True); co = []
        for fc in F: a = np.zeros(len(fc.keyframe_points) * 2, dtype=np.float32); fc.keyframe_points.foreach_get('co', a); co.append(a)
        np.savez(f, paths=np.array([fc.data_path for fc in F]), idx=np.array([fc.array_index for fc in F]), co=np.array(co, dtype=object))


def head_of(rig):
    """an empty that follows the person's head (a focus target)."""
    e = bpy.data.objects.new(rig.name + '_head', None); col.objects.link(e); e.parent = rig; e.parent_type = 'BONE'; e.parent_bone = 'head'; return e


# ---------- camera ----------
def camera(keys, lens=40, fstop=2.8, focus=None):
    """keys = [(frame, (x, y, z), look_at), ...] eased between; focus = an object (head_of(rig)) or a point."""
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); col.objects.link(c); bpy.context.scene.camera = c
    c.data.lens = lens; c.data.sensor_width = 36; c.data.dof.use_dof = True; c.data.dof.aperture_fstop = fstop
    for f, pos, look in keys:
        c.location = pos; c.rotation_euler = (Vector(look) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
        c.keyframe_insert('location', frame=f); c.keyframe_insert('rotation_euler', frame=f)
    for fc in fcurves(c.animation_data.action if c.animation_data else None):
        for kp in fc.keyframe_points: kp.interpolation = 'SINE'; kp.easing = 'EASE_IN_OUT'
    if focus is not None:
        if isinstance(focus, bpy.types.Object): c.data.dof.focus_object = focus
        else: e = bpy.data.objects.new('focus', None); e.location = focus; col.objects.link(e); c.data.dof.focus_object = e
    return c


# ---------- render ----------
def settings(fast=True, samples=None):
    """EEVEE. fast (the default for whole videos): 1280x720 (upscaled with the rest of the edit), 24 samples, no ray-traced reflections,
    coarse haze, the scene kept between frames: ~1 s a frame on a GTX 1660 Ti (one shadowed light per candle cluster: shadows are the cost). fast=False: 1920x1080, 64 samples, ray tracing (~7.5 s)."""
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'; ee = sc.eevee
    ee.taa_render_samples = samples or (16 if fast else 64)      # 16 vs 24 measured: 0.08/255 difference, 26% faster; ee.use_raytracing = not fast; ee.use_shadows = True
    try: ee.volumetric_tile_size = '8' if fast else '4'; ee.volumetric_samples = 32 if fast else 64
    except Exception: pass
    sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = 0.4
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = 0.3
    sc.render.resolution_x, sc.render.resolution_y = (1280, 720) if fast else (1920, 1080); sc.render.resolution_percentage = 100
    sc.render.use_persistent_data = fast; sc.render.image_settings.file_format = 'PNG'


# ---------- the documentary look: few, slow, close shots in low-key motivated light (see SKILL.md "Landscape documentary") ----------
def mood(kind='day_interior', window=None):
    """light presets. 'day_interior': a strong cool window key, dark room, warm fill; 'candle': night, warm practicals only, faint blue moon
    through the window; 'overcast': soft grey exterior; 'golden': low warm sun. window = (x, y, z) of the main window light (rooms: room()['windows'])."""
    if kind == 'candle':
        sky(strength=0.03); sun(energy=0.15, color=(0.55, 0.65, 1.0), elev=25, azim=-60)
    elif kind == 'overcast':
        sky(strength=1.0); sun(energy=1.2, color=(0.9, 0.93, 1.0), elev=60, angle=0.4)
    elif kind == 'golden':
        sky(strength=0.5); sun(energy=4.5, color=(1.0, 0.72, 0.45), elev=12, azim=-55)
    else:
        sky(strength=0.12); sun(energy=3.0, color=(1.0, 0.92, 0.8), elev=35, azim=-75)
    if window: window_light(window, size=(1.3, 2.6), energy=420 if kind == 'day_interior' else 60, color=(0.8, 0.88, 1.0))


def push(look, dist=(1.4, 1.1), yaw=20, pitch=8, lens=50, fstop=2.0, n=150, focus=None, drift=0.06):
    """a slow push-in on `look` (x, y, z): from dist[0] to dist[1] metres, from the side by yaw degrees (0 = straight from -y), from above by
    pitch degrees, with a slight sideways drift. The documentary default: one move per shot, nothing faster."""
    L = Vector(look); r0, r1 = dist; ya, pa = math.radians(yaw), math.radians(pitch)
    d = Vector((math.sin(ya) * math.cos(pa), -math.cos(ya) * math.cos(pa), math.sin(pa))); side = Vector((math.cos(ya), math.sin(ya), 0))
    p0 = L + d * r0 - side * drift; p1 = L + d * r1 + side * drift
    return camera([(1, tuple(p0), tuple(L)), (n, tuple(p1), tuple(L))], lens=lens, fstop=fstop, focus=focus if focus is not None else tuple(L))


def dress(at, items, seed=1):
    """set dressing on a surface: items = [('PolyHavenId', size_m, (dx, dy), rz), ...] placed around `at` (x, y, z of the surface)."""
    out = []
    for i, size, (dx, dy), rz in items:
        out.append(place(i, h=size if size > 0 else None, w=-size if size < 0 else None, at=(at[0] + dx, at[1] + dy, at[2]), rz=rz))
    return out


# the film finish applied to every rendered shot by run.py (ffmpeg): highlight bloom, warm-teal grade, soft vignette, fine grain
FINISH = ("format=gbrp,split[a][b];[b]curves=all='0/0 0.62/0 1/1',gblur=sigma=14[g];[a][g]blend=all_mode=screen:all_opacity=0.35,"
          "eq=contrast=1.07:saturation=0.96:gamma=0.96,colorbalance=rs=0.025:bs=-0.03:rh=0.02:bh=-0.035:gm=-0.01,"
          "vignette=angle=PI/4.6,noise=alls=4:allf=t,format=yuv420p")
