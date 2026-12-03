# Builds one rigged person with face shapes in Blender (MPFB) and exports a .glb for the three.js engine.
#   blender -b --python build_person.py -- spec.json out/name.glb
# spec: { macro: {gender, age, ...}, targets: {"eyes/l-eye-scale-incr": 0.4}, skin, hair, brows, lashes, clothes: [...], shoes, eyes,
#         textures: {"asset": "file"}, headband: [r,g,b], mustache: [r,g,b] }
import bpy, sys, os, json, math, random, glob, importlib, bmesh
from mathutils import Vector, kdtree
from mathutils.bvhtree import BVHTree
P = 'bl_ext.user_default.mpfb.services.'
H = importlib.import_module(P + 'humanservice').HumanService
T = importlib.import_module(P + 'targetservice').TargetService
F = importlib.import_module(P + 'faceservice').FaceService
L = importlib.import_module(P + 'locationservice').LocationService
args = sys.argv[sys.argv.index('--') + 1:]
spec = json.load(open(args[0])); OUT = args[1]
DATA = L.get_user_data(); SYS = L.get_mpfb_data('targets')
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
m = T.get_default_macro_info_dict(); race = spec['macro'].pop('race', None); m.update(spec['macro'])
if race: m['race'] = race
B = H.create_human(macro_detail_dict=m, feet_on_ground=True, scale=0.1)
for k, w in spec.get('targets', {}).items():
    f = os.path.join(SYS, k + '.target.gz')
    if not os.path.exists(f): print('MISSING TARGET', k); continue
    T.load_target(B, f, weight=w, name=k.replace('/', '-'))
T.bake_targets(B)
rig = H.add_builtin_rig(B, 'game_engine')
def find(kind, n): return glob.glob(os.path.join(DATA, kind, n, '*.mhclo'))[0]
A = {}
def add(kind, n, t):
    A[n] = (H.add_mhclo_asset(find(kind, n), B, asset_type=t, subdiv_levels=0, material_type='MAKESKIN'), kind)
    return A[n][0]
add('eyes', 'high-poly', 'Eyes'); add('teeth', spec.get('teeth', 'teeth_base'), 'Teeth'); add('tongue', 'tongue01', 'Tongue')
add('eyebrows', spec['brows'], 'Eyebrows'); add('eyelashes', spec['lashes'], 'Eyelashes')
if spec.get('hair'): add('hair', spec['hair'], 'Hair')
for c in spec['clothes'] + [spec['shoes']]: add('clothes', c, 'Clothes')
KEEP = ['eyeBlinkLeft','eyeBlinkRight','eyeWideLeft','eyeWideRight','eyeSquintLeft','eyeSquintRight','eyeLookUpLeft','eyeLookUpRight','eyeLookDownLeft','eyeLookDownRight','browInnerUp','browDownLeft','browDownRight','browOuterUpLeft','browOuterUpRight','jawOpen','mouthSmileLeft','mouthSmileRight','mouthFrownLeft','mouthFrownRight','mouthFunnel','mouthPucker','mouthStretchLeft','mouthStretchRight','mouthUpperUpLeft','mouthUpperUpRight','mouthLowerDownLeft','mouthLowerDownRight','mouthPressLeft','mouthPressRight','cheekSquintLeft','cheekSquintRight','noseSneerLeft','noseSneerRight','mouthShrugLower','mouthDimpleLeft','mouthDimpleRight']
F.load_targets(B, load_microsoft_visemes=False, load_arkit_faceunits=True); F.interpolate_targets(B)
KB = B.data.shape_keys.key_blocks

# ---- world-space helpers on the body's rest shape ----
MW = B.matrix_world; co = [MW @ v.co for v in B.data.vertices]
body_vg = B.vertex_groups['body'].index
isbody = [any(g.group == body_vg for g in v.groups) for v in B.data.vertices]
polys = [p.vertices[:] for p in B.data.polygons if all(isbody[i] for i in p.vertices)]
bvh = BVHTree.FromPolygons(co, polys); kd = kdtree.KDTree(len(co))
for i, c in enumerate(co):
    if isbody[i]: kd.insert(c, i)
kd.balance()
top = max(c.z for i, c in enumerate(co) if isbody[i])
eye = A['high-poly'][0]; ev = [eye.matrix_world @ v.co for v in eye.data.vertices]
EC = {}
for s in 'lr':
    q = [c for c in ev if (c.x > 0) == (s == 'l')]; EC[s] = sum(q, Vector()) / len(q)
print('EYES', EC, 'TOP', top)
MOVES_LIP = ('mouth', 'jaw', 'cheek', 'nose')
def mesh_from(name, verts, faces, follow):     # a small mesh skinned to the head, following the face shapes of nearby skin
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    g = o.vertex_groups.new(name='head'); g.add(range(len(verts)), 1.0, 'REPLACE'); o.modifiers.new('arm', 'ARMATURE').object = rig; o.parent = rig
    if follow:
        o.shape_key_add(name='Basis')
        for k in KEEP:
            if k not in KB or not k.startswith(MOVES_LIP): continue
            sk = o.shape_key_add(name=k); dl = {}
            for i, v in enumerate(verts):
                d = Vector((0, 0, 0))
                for j, w in follow[i]:
                    if j not in dl: dl[j] = (MW @ Vector(KB[k].data[j].co)) - co[j]
                    d += dl[j] * w
                sk.data[i].co = Vector(v) + d
    return o
def near(p, n=4):
    r = kd.find_n(p, n); s = sum(1 / (d + 1e-4) for _, _, d in r)
    return [(i, 1 / (d + 1e-4) / s) for _, i, d in r]
def mat(name, color, rough):
    q = bpy.data.materials.new(name); q.use_nodes = True; b = q.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; return q
def skin(x, z):
    h = bvh.ray_cast(Vector((x, -1.0, z)), Vector((0, 1, 0))); return h[0], h[1]
if spec.get('mustache'):
    rnd = random.Random(4)
    prof = []
    for i in range(110):
        z = EC['l'].z - 0.02 - i * 0.001; p, _ = skin(0, z)
        if p: prof.append((z, p.y))
    tip = min(prof[:60], key=lambda q: q[1]); base = None
    below = [q for q in prof if q[0] < tip[0] - 0.008]
    for a, b in zip(below, below[1:]):
        if b[1] < a[1]: base = a; break           # the groove under the nose: the profile starts coming forward again
    print('NOSE', tip, 'BASE', base)
    verts, faces, fol = [], [], []; W = spec.get('mustacheW', 0.033)
    for s in range(spec.get('mustacheN', 1050)):
        u = rnd.random() ** 0.85; sd = rnd.choice((-1, 1)); x = sd * (u * W - 0.0012)
        z0 = base[0] - 0.0015 - rnd.random() * 0.0085 - u * u * 0.006
        p, n = skin(x, z0)
        if not p: continue
        ln = spec.get('mustacheL', 1) * (0.011 + rnd.random() * 0.006) * (1 - 0.35 * u)
        d = Vector((sd * (0.35 + 0.75 * u), -0.25, -0.75 + 0.3 * u)) + Vector((rnd.gauss(0, .12), 0, rnd.gauss(0, .1)))
        d = (d - n * d.dot(n) + n * 0.28).normalized(); sdv = d.cross(n).normalized(); w0 = 0.00068; b0 = len(verts); nn = near(p)
        for k in range(4):
            t = k / 3; q = p + d * ln * t + n * (0.0012 + 0.0035 * math.sin(t * 2.4)) + Vector((0, 0, -0.003 * t * t)); ww = w0 * (1 - 0.75 * t)
            for ang in (0, 2.1, 4.2):
                verts.append(tuple(q + (sdv * math.cos(ang) + n * math.sin(ang)) * ww)); fol.append(nn)
        for k in range(3):
            for a in range(3):
                c, e = b0 + k * 3, b0 + k * 3 + 3; faces.append((c + a, c + (a + 1) % 3, e + (a + 1) % 3, e + a))
    o = mesh_from('mustache', verts, faces, fol); o.data.materials.append(mat('mustache', spec['mustache'], 0.55))
if spec.get('headband'):
    pts = [c for i, c in enumerate(co) if isbody[i] and c.z > EC['l'].z]; cy = (min(c.y for c in pts) + max(c.y for c in pts)) / 2
    zc = EC['l'].z + spec.get('bandZ', 0.06); tilt = spec.get('bandTilt', -0.2); N = 96; rr = []
    for i in range(N):
        a = i / N * 2 * math.pi; d = Vector((math.sin(a), -math.cos(a), 0)); best = 0
        for f in (-0.014, 0, 0.014):
            h = bvh.ray_cast(Vector((0, cy, zc + f + tilt * d.y * 0.09)) + d * 0.5, -d)
            if h[0]: best = max(best, Vector((h[0].x, h[0].y - cy, 0)).length)
        rr.append(best)
    rr = [sum(rr[(i + k) % N] for k in range(-3, 4)) / 7 for i in range(N)]
    verts, faces = [], []; prof = [(0.0, -0.017), (0.005, -0.015), (0.0075, -0.007), (0.0078, 0.007), (0.005, 0.015), (0.0, 0.017)]; M = len(prof)
    for i in range(N):
        a = i / N * 2 * math.pi; d = Vector((math.sin(a), -math.cos(a), 0)); zz = zc + tilt * d.y * 0.09
        for (e, hh) in prof: verts.append(tuple(Vector((0, cy, zz + hh)) + d * (rr[i] + spec.get('bandOut', 0.004) + e)))
    for i in range(N):
        for k in range(M - 1):
            a, b = i * M + k, ((i + 1) % N) * M + k; faces.append((a, b, b + 1, a + 1))
    if spec.get('hair'):
        ho = A[spec['hair']][0]; HI = ho.matrix_world.inverted(); n0 = 0
        keys = ho.data.shape_keys.key_blocks if ho.data.shape_keys else []
        for v in ho.data.vertices:
            c = ho.matrix_world @ v.co; d2 = Vector((c.x, c.y - cy, 0)); rad = d2.length
            if rad < 1e-4: continue
            d = d2.normalized(); i = int(round(math.atan2(d.x, -d.y) / (2 * math.pi) * N)) % N; zz = zc + tilt * d.y * 0.09; lim = rr[i] + spec.get('bandOut', 0.004) - 0.002
            if abs(c.z - zz) < 0.03 and rad > lim:
                w = 1 if abs(c.z - zz) < 0.021 else 1 - (abs(c.z - zz) - 0.021) / 0.009
                q = HI @ (Vector((0, cy, c.z)) + d * (rad + (lim - rad) * w)); dv = q - v.co; v.co = q; n0 += 1
                for kb in keys: kb.data[v.index].co = Vector(kb.data[v.index].co) + dv
        print('BAND pressed', n0)
    o = mesh_from('headband', verts, faces, None); o.data.materials.append(mat('band', spec['headband'], 0.9))

# ---- eye bones ----
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT'); eb = rig.data.edit_bones; IM = rig.matrix_world.inverted()
for s in 'lr':
    b = eb.new('eye_' + s); b.head = IM @ EC[s]; b.tail = IM @ (EC[s] + Vector((0, 0, 0.02))); b.parent = eb['head']
bpy.ops.object.mode_set(mode='OBJECT')
for g in list(eye.vertex_groups): eye.vertex_groups.remove(g)
for s in 'lr': eye.vertex_groups.new(name='eye_' + s).add([i for i, c in enumerate(ev) if (c.x > 0) == (s == 'l')], 1.0, 'REPLACE')
if eye.data.shape_keys: eye.shape_key_clear()

# ---- softer shoulders and hips: smooth the weights around the joints ----
def smooth_weights(o, bones, joints, rad, iters):
    idx = {o.vertex_groups[b].index: b for b in bones if b in o.vertex_groups}
    if not idx: return
    P0 = [o.matrix_world @ v.co for v in o.data.vertices]; near_ = [max(0.0, 1 - min((p - j).length for j in joints) / rad) for p in P0]
    nb = [[] for _ in P0]
    for e in o.data.edges: a, b = e.vertices; nb[a].append(b); nb[b].append(a)
    allg = sorted({g.group for v in o.data.vertices for g in v.groups}); names = {g.index: g.name for g in o.vertex_groups}
    allg = [g for g in allg if names[g] in rig.data.bones]
    Wt = [{g.group: g.weight for g in v.groups if g.group in allg} for v in o.data.vertices]
    for _ in range(iters):
        N2 = []
        for i, w in enumerate(Wt):
            k = min(1.0, near_[i] * 1.6)
            if k <= 0 or not nb[i]: N2.append(w); continue
            acc = {}
            for j in nb[i]:
                for g, x in Wt[j].items(): acc[g] = acc.get(g, 0) + x / len(nb[i])
            N2.append({g: w.get(g, 0) * (1 - k * 0.6) + acc.get(g, 0) * k * 0.6 for g in set(w) | set(acc)})
        Wt = N2
    for i, w in enumerate(Wt):
        if near_[i] <= 0: continue
        top4 = sorted(w.items(), key=lambda q: -q[1])[:4]; t = sum(x for _, x in top4) or 1
        for g in allg: o.vertex_groups[g].remove([i])
        for g, x in top4: o.vertex_groups[g].add([i], x / t, 'REPLACE')
BW = lambda n: rig.matrix_world @ rig.data.bones[n].head_local
for o in [B] + [a[0] for n, a in A.items() if a[1] == 'clothes' and n != spec['shoes']]:
    smooth_weights(o, ['upperarm_l', 'upperarm_r'], [BW('upperarm_l'), BW('upperarm_r')], 0.2, 14)
    smooth_weights(o, ['thigh_l', 'thigh_r'], [BW('thigh_l'), BW('thigh_r')], 0.18, 8)

# ---- a real coat, gown or parka over the clothes (garment.py) ----
GARM = None
if spec.get('garment'):
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import garment
    GARM = garment.make(B, rig, [a[0] for n, a in A.items() if a[1] == 'clothes' and n != spec['shoes']], spec, mat)

# ---- cut the hidden skin, drop helpers, trim the face shapes ----
for o in [B] + [a[0] for a in A.values()]:
    kill = set()
    for md in list(o.modifiers):
        if md.type == 'MASK' and md.vertex_group in o.vertex_groups:
            gi = o.vertex_groups[md.vertex_group].index
            ins = {v.index for v in o.data.vertices if any(g.group == gi and g.weight > md.threshold for g in v.groups)}
            kill |= ins if md.invert_vertex_group else set(range(len(o.data.vertices))) - ins
        if md.type != 'ARMATURE': o.modifiers.remove(md)
    if 'under_garment' in o.vertex_groups: gi = o.vertex_groups['under_garment'].index; kill |= {v.index for v in o.data.vertices if any(g.group == gi for g in v.groups)}
    if kill:
        bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[bm.verts[i] for i in kill], context='VERTS'); bm.to_mesh(o.data); bm.free()
    if o.data.shape_keys:
        for kb in list(o.data.shape_keys.key_blocks)[1:]:
            if kb.name not in KEEP: o.shape_key_remove(kb)
            else: kb.value = 0
    for p in o.data.polygons: p.use_smooth = True

# ---- plain materials the exporter understands ----
def mhmat_tex(path):
    tex = {}
    for ln in open(path, encoding='utf8', errors='ignore'):
        w = ln.split(None, 1)
        if len(w) == 2 and w[0].lower().endswith('texture'): tex[w[0].lower()] = os.path.join(os.path.dirname(path), w[1].strip())
    return tex
def texmat(name, tex, rough, alpha=False, size=1024, normal=None):
    q = mat(name, (1, 1, 1), rough); nt = q.node_tree; bs = nt.nodes['Principled BSDF']; img = bpy.data.images.load(tex)
    if max(img.size) > size: img.scale(int(img.size[0] * size / max(img.size)), int(img.size[1] * size / max(img.size)))
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = img; nt.links.new(n.outputs['Color'], bs.inputs['Base Color'])
    if alpha: nt.links.new(n.outputs['Alpha'], bs.inputs['Alpha'])
    if normal and os.path.exists(normal):
        im2 = bpy.data.images.load(normal); im2.colorspace_settings.name = 'Non-Color'
        if max(im2.size) > 1024: im2.scale(int(im2.size[0] * 1024 / max(im2.size)), int(im2.size[1] * 1024 / max(im2.size)))
        n2 = nt.nodes.new('ShaderNodeTexImage'); n2.image = im2; nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n2.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
    return q
def setmat(o, q): o.data.materials.clear(); o.data.materials.append(q)
setmat(B, texmat('skin', mhmat_tex(glob.glob(os.path.join(DATA, 'skins', spec['skin'], '*.mhmat'))[0])['diffusetexture'], 0.55, size=2048)); B.name = 'body'
setmat(eye, texmat('eye', mhmat_tex(os.path.join(DATA, 'eyes', 'materials', spec['eyes'] + '.mhmat'))['diffusetexture'], 0.1, alpha=True)); eye.name = 'eyes'
for n, (o, kind) in A.items():
    if kind == 'eyes': continue
    mh = glob.glob(os.path.join(DATA, kind, n, '*.mhmat'))[0]
    tx = spec.get('textures', {}).get(n) or mhmat_tex(mh).get('diffusetexture')
    nm = {'clothes': 'cloth', 'eyebrows': 'brow', 'eyelashes': 'lash'}.get(kind, kind)
    if n.startswith('shoes'): nm = 'shoes'
    o.name = nm
    setmat(o, texmat(nm, tx, 0.8, alpha=kind in ('hair', 'eyebrows', 'eyelashes'), size=1536 if kind == 'clothes' else 1024, normal=mhmat_tex(mh).get('normalmaptexture') if kind == 'clothes' and not spec.get('noNormal') else None) if tx and os.path.exists(tx) else mat(nm, (.8, .8, .8), .6))
    print(n, nm, len(o.data.vertices), 'keys', len(o.data.shape_keys.key_blocks) if o.data.shape_keys else 0, tx)
rig.name = 'rig'; rig['headScale'] = spec.get('headScale', 1.3); rig['browColor'] = spec.get('browColor', [0.5, 0.4, 0.3])
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_apply=False, export_morph=True, export_morph_normal=False, export_skins=True, export_animations=False, export_yup=True, export_image_format='AUTO', export_extras=True)
print('OK', OUT, os.path.getsize(OUT) // 1024, 'kB', 'body verts', len(B.data.vertices))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('out/' + os.path.basename(OUT).replace('.glb', '.blend')))
