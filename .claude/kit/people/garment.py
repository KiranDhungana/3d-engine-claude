# Real garments for build_person.py, grown from the body's own "tights" helper (so they bend with it), cut, given a skirt, collar, pockets and buttons,
# and draped once with Blender's cloth simulation. spec['garment'] = { type: 'coat' | 'gown' | 'parka', color: [r, g, b], len: 0..1 (hip..ankle), open: true, pen: true }
import bpy, bmesh, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
ss = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(min(1, max(0, (x - a) / (b - a)))) if a != b else float(x >= b)


def make(B, rig, inner, spec, mat):
    G = spec['garment']; kind = G['type']; MW = B.matrix_world
    BW = lambda n: rig.matrix_world @ rig.data.bones[n].head_local
    J = {n: BW(n) for n in ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'upperarm_l', 'lowerarm_l', 'hand_l', 'thigh_l', 'calf_l', 'foot_l')}
    co = [MW @ v.co for v in B.data.vertices]; tights = B.vertex_groups['helper-tights'].index; names = {g.index: g.name for g in B.vertex_groups}
    inT = [any(g.group == tights for g in v.groups) for v in B.data.vertices]
    zW = J['spine_01'].z + 0.02; zHip = J['thigh_l'].z; zN = J['neck_01'].z + (0.035 if kind != 'coat' else 0.012); loose = {'coat': 0.02, 'gown': 0.024, 'parka': 0.04}[kind]
    shoulder, elbow, wrist = J['upperarm_l'], J['lowerarm_l'], J['hand_l']
    def along(p):      # 0 at the shoulder .. 1 at the wrist, for points on an arm
        q = Vector((abs(p.x), p.y, p.z)); a = elbow - shoulder; b = wrist - elbow; s = (q - shoulder).dot(a) / a.length_squared
        return 0.5 * s if s < 1 else 0.5 + 0.5 * (q - elbow).dot(b) / b.length_squared
    def off_arm(p):      # distance to the arm's axis
        q = Vector((abs(p.x), p.y, p.z)); best = 9.0
        for u, w in ((shoulder, elbow), (elbow, wrist + (wrist - elbow) * 0.4)):
            d_ = w - u; t_ = min(1, max(0, (q - u).dot(d_) / d_.length_squared)); best = min(best, (q - u - d_ * t_).length)
        return best
    def is_arm(p): return abs(p.x) > shoulder.x + 0.015 and along(p) > 0.03 and off_arm(p) < 0.12
    def keep(p): return (along(p) < 0.965) if is_arm(p) else (zW - 0.005 <= p.z <= zN)
    use = [inT[i] and keep(co[i]) for i in range(len(co))]
    faces = [p.vertices[:] for p in B.data.polygons if all(use[i] for i in p.vertices)]; ids = sorted({i for f in faces for i in f}); remap = {i: k for k, i in enumerate(ids)}
    me = bpy.data.meshes.new('coat'); me.from_pydata([co[i] for i in ids], [], [[remap[i] for i in f] for f in faces]); o = bpy.data.objects.new('coat', me); bpy.context.collection.objects.link(o)
    bonesof = []
    for i in ids: bonesof.append({names[g.group]: g.weight for g in B.data.vertices[i].groups if names[g.group] in rig.data.bones})
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); lay = bm.verts.layers.int.new('src')
    for v in bm.verts: v[lay] = v.index
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(1 for f in bm.faces if f.normal.dot(f.calc_center_median() - Vector((0, 0, f.calc_center_median().z))) > 0) < len(bm.faces) / 2: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.normal_update()
    off = {}
    for v in bm.verts:
        p = v.co; k = loose
        if is_arm(p): s = along(p); k = loose * (0.85 + 0.5 * s)
        elif p.z > J['spine_03'].z: k = loose * (1 - 0.45 * ss(J['spine_03'].z, zN, p.z))
        off[v] = v.normal * k
    for v in bm.verts: v.co += off[v]
    # ---- cuffs: the sleeve ends drawn out to one clean ring at the wrist ----
    for sg in (1, -1):
        el, wr = Vector((elbow.x * sg, elbow.y, elbow.z)), Vector((wrist.x * sg, wrist.y, wrist.z)); ax = (wr - el).normalized(); Lf = (wr - el).length
        ed_ = [e for e in bm.edges if e.is_boundary and all(is_arm(v.co) and v.co.x * sg > 0 and along(v.co) > 0.75 for v in e.verts)]
        if not ed_: continue
        for q, end in enumerate((0.93, 1.0)):
            r_ = bmesh.ops.extrude_edge_only(bm, edges=ed_); nv = [g for g in r_['geom'] if isinstance(g, bmesh.types.BMVert)]; ed_ = [g for g in r_['geom'] if isinstance(g, bmesh.types.BMEdge) and all(v in set(nv) for v in g.verts)]
            for v in nv:
                d_ = v.co - el; s_ = d_.dot(ax); out_ = d_ - ax * s_; rad = out_.length; rad = rad * 0.5 + 0.5 * (0.043 + loose * 0.7); v.co = el + ax * (Lf * end) + out_.normalized() * rad
    # ---- the skirt: rows hung from the waist ring, kept outside the hips ----
    ring_e = [e for e in bm.edges if e.is_boundary and all(abs(w.co.z - zW) < 0.09 and not is_arm(w.co) for w in e.verts)]
    ring = sorted({v for e in ring_e for v in e.verts}, key=lambda v: math.atan2(v.co.x, -v.co.y))
    zEnd = zHip - 0.08 - (zHip - J['foot_l'].z) * G.get('len', 0.35); rows = max(6, int((zW - zEnd) / 0.045)); cx = sum(v.co.x for v in ring) / len(ring); cy = sum(v.co.y for v in ring) / len(ring)
    all_co = list(co); all_f = [p.vertices[:] for p in B.data.polygons if all(not inT[i] and any(names[g.group] == 'body' for g in B.data.vertices[i].groups) for i in p.vertices)]
    solids = [(all_co, all_f)] + [([c.matrix_world @ v.co for v in c.data.vertices], [p.vertices[:] for p in c.data.polygons]) for c in inner]
    trees = [BVHTree.FromPolygons(a, f) for a, f in solids if f]
    hips = [BVHTree.FromPolygons(a, [q for q in f if not any(is_arm(a[i]) or abs(a[i].x) > shoulder.x + 0.05 for i in q)]) for a, f in solids if f]      # without the arms
    def radius(z, d):      # how far out the body and clothes reach at this height, in this direction
        r = 0.0; far = Vector((cx, cy, z)) + d * 0.6
        for t in hips:
            for dz in (-0.02, 0, 0.02):
                h = t.ray_cast(far + Vector((0, 0, dz)), -d, 0.6)
                if h[0] is not None: r = max(r, 0.6 - h[3])
        return r
    n = len(ring); ang = [math.atan2(v.co.x - cx, -(v.co.y - cy)) for v in ring]; base = [math.hypot(v.co.x - cx, v.co.y - cy) for v in ring]; prev = ring; R = base[:]; newrows = []
    for q in range(1, rows + 1):
        z = zW + (zEnd - zW) * q / rows; D = [Vector((math.sin(a), -math.cos(a), 0)) for a in ang]
        want = [radius(z, d) + loose * 0.75 for d in D] if z > zHip - 0.25 else [0] * n
        R = [max(r + 0.0016, w) for r, w in zip(R, want)]
        for _ in range(2): R = [max(R[i], (R[i - 1] + 2 * R[i] + R[(i + 1) % n]) / 4) for i in range(n)]
        R = [min(r, 0.27) for r in R]; row = []
        for i in range(n):
            flute = 1 + 0.012 * math.sin(ang[i] * 11 + 0.7) * ss(0.2, 1, q / rows); v = bm.verts.new(Vector((cx, cy, z)) + D[i] * R[i] * flute); v[lay] = -1 - q; row.append(v)
        for i in range(n): k = (i + 1) % n; bm.faces.new((prev[i], prev[k], row[k], row[i]))
        newrows.append(row); prev = row
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update()
    if sum(1 for f in bm.faces if f.normal.dot(f.calc_center_median() - Vector((cx, cy, f.calc_center_median().z))) > 0) < len(bm.faces) / 2: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    # ---- the front: cut down the middle and spread into a V ----
    opened = kind == 'coat' or G.get('open')
    if opened:
        gf = [f for f in bm.faces if f.calc_center_median().y < cy and not any(is_arm(v.co) for v in f.verts) and min(v.co.x for v in f.verts) < -1e-4 and max(v.co.x for v in f.verts) > 1e-4]
        bmesh.ops.bisect_plane(bm, geom=gf + list({e for f in gf for e in f.edges}) + list({v for f in gf for v in f.verts}), dist=1e-5, plane_co=(0, 0, 0), plane_no=(1, 0, 0)); bm.verts.ensure_lookup_table()
        front = [e for e in bm.edges if all(abs(w.co.x - 0) < 0.012 and w.co.y < cy and not is_arm(w.co) for w in e.verts) and abs(e.verts[0].co.z - e.verts[1].co.z) > 0.004]
        bmesh.ops.split_edges(bm, edges=front); bm.verts.ensure_lookup_table()
        side = {}
        for f in bm.faces:
            x = f.calc_center_median().x
            for v in f.verts: side.setdefault(v, []).append(x)
        zV = J['spine_02'].z - 0.02
        for v in bm.verts:
            p = v.co
            if is_arm(p) or p.y > cy: continue
            sg = 1 if sum(side.get(v, [p.x])) >= 0 else -1; wide = 0.012 + 0.062 * ss(zV, zN, p.z) + 0.03 * ss(zW, zEnd, p.z); d = abs(p.x); fall = max(0, 1 - d / 0.11)
            if fall > 0: p.x += sg * wide * fall; p.y += -0.006 * fall
    if opened: bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().y < cy and not any(is_arm(v.co) for v in f.verts) and min(v.co.x for v in f.verts) < -0.003 and max(v.co.x for v in f.verts) > 0.003], context='FACES')      # nothing bridges the opening
    bm.verts.index_update(); bm.normal_update(); tag = {v.index: v[lay] for v in bm.verts}; P = {v.index: v.co.copy() for v in bm.verts}
    edge_pts = []
    if opened:      # the front edge of each side, from the hem up
        for sg in (1, -1):
            vs = sorted({v for e in bm.edges if e.is_boundary for v in e.verts if v.co.y < cy and abs(v.co.x) < 0.13 and not is_arm(v.co) and (v.co.x * sg > 0) and sum(f.calc_center_median().x for f in v.link_faces) * sg > 0 and zEnd + 0.01 < v.co.z}, key=lambda v: v.co.z)
            edge_pts.append([v.co.copy() for v in vs if v.co.z < zN - 0.002])
    bm.to_mesh(me); bm.free()
    # ---- weights: the body's own for torso and arms; pelvis and thighs for the skirt ----
    def skirt_w(p):
        dep = (zW - p.z) / max(0.01, zW - zEnd); th = 0.62 * ss(zHip + 0.06, zHip - 0.16, p.z) if zHip - 0.16 < zHip else 0; l = ss(-0.1, 0.1, p.x); th = 0.62 * (1 - ss(zHip - 0.18, zHip + 0.05, p.z)); return {'pelvis': 1 - th, 'thigh_l': th * l, 'thigh_r': th * (1 - l)}
    vg = {}
    def put(i, w):
        for b, x in w.items():
            if x > 0.001: (vg.get(b) or vg.setdefault(b, o.vertex_groups.new(name=b))).add([i], x, 'REPLACE')
    def weights(i):
        if tag[i] >= 0:
            k = tag[i]
            if (co[ids[k]] - P[i]).length > 0.07 + loose: k = min(range(len(ids)), key=lambda q: (co[ids[q]] - P[i]).length_squared)      # a vertex made by the cut
            return bonesof[k]
        return skirt_w(P[i])
    W = [weights(i) for i in range(len(me.vertices))]
    for _ in range(3):      # soften the waist seam
        nb = [[] for _ in W]
        for e in me.edges: a, b = e.vertices; nb[a].append(b); nb[b].append(a)
        N = []
        for i, w in enumerate(W):
            if abs(P[i].z - zW) > 0.1 or is_arm(P[i]): N.append(w); continue
            acc = dict(w)
            for j in nb[i]:
                for b, x in W[j].items(): acc[b] = acc.get(b, 0) + x / max(1, len(nb[i]))
            t = sum(acc.values()); N.append({b: x / t for b, x in acc.items()})
        W = N
    for i, w in enumerate(W): put(i, w)
    pin = o.vertex_groups.new(name='pin')
    for i in range(len(me.vertices)):
        p = P[i]; k = 1.0 if p.z > shoulder.z - 0.02 and abs(p.x) < shoulder.x + 0.03 else 0.0
        if is_arm(p): k = 1.0 if along(p) > 0.9 else 0.35
        pin.add([i], max(k, 0.9 * ss(J['spine_03'].z - 0.02, shoulder.z, p.z) if not is_arm(p) else k), 'REPLACE')
    # ---- one drape: gravity and a little stiffness, against the body and the clothes under it ----
    md = o.modifiers.new('sub', 'SUBSURF'); md.levels = 1; md.render_levels = 1
    cm = bpy.data.meshes.new('solid'); V_, F_ = [], []
    for a, f in solids: k = len(V_); V_ += a; F_ += [[x + k for x in q] for q in f]
    cm.from_pydata(V_, [], F_); c = bpy.data.objects.new('solid', cm); bpy.context.collection.objects.link(c); c.modifiers.new('col', 'COLLISION'); c.collision.thickness_outer = 0.006; c.collision.cloth_friction = 12
    cl = o.modifiers.new('cloth', 'CLOTH'); s = cl.settings; s.quality = 7; s.mass = 0.35; s.tension_stiffness = s.compression_stiffness = 22; s.shear_stiffness = 8; s.bending_stiffness = 0.9 if kind != 'parka' else 4; s.air_damping = 3; s.vertex_group_mass = 'pin'; s.pin_stiffness = 1
    cl.collision_settings.collision_quality = 4; cl.collision_settings.distance_min = 0.005; cl.collision_settings.use_self_collision = True; cl.collision_settings.self_distance_min = 0.004; cl.point_cache.frame_end = 40
    sc = bpy.context.scene
    for fr in range(1, G.get('frames', 34) + 1): sc.frame_set(fr)
    dg = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(dg); new = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg); sc.frame_set(1)
    d = bpy.data.objects.new('garment', new); bpy.context.collection.objects.link(d)
    for g in o.vertex_groups: d.vertex_groups.new(name=g.name)
    bpy.data.objects.remove(c); bpy.data.objects.remove(o)
    d.vertex_groups.remove(d.vertex_groups['pin'])
    # relax tiny spikes, then keep it outside what is under it
    bm = bmesh.new(); bm.from_mesh(d.data); bm.verts.ensure_lookup_table()
    for _ in range(2): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=0.35, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    for v in bm.verts:
        for t in trees:
            h = t.find_nearest(v.co, 0.05)
            if h[0] is not None and (v.co - h[0]).dot(h[1]) < 0.007: v.co = h[0] + h[1] * 0.007
    bm.to_mesh(d.data); bm.free()
    # ---- details laid on the finished cloth ----
    gv = [v.co.copy() for v in d.data.vertices]; gt = BVHTree.FromPolygons(gv, [p.vertices[:] for p in d.data.polygons]); gw = [{d.vertex_groups[g.group].name: g.weight for g in v.groups} for v in d.data.vertices]
    from mathutils import kdtree
    kd = kdtree.KDTree(len(gv)); [kd.insert(p, i) for i, p in enumerate(gv)]; kd.balance()
    DV, DF, DM = [], [], []      # detail vertices, faces, material index
    def add_mesh(vs, fs, mi): k = len(DV); DV.extend(vs); DF.extend([[x + k for x in f] for f in fs]); DM.extend([mi] * len(fs))
    def grid(rows_, mi, thick=0.004):      # rows of points -> a strip with a rim
        r, cN = len(rows_), len(rows_[0]); vs = [p for row in rows_ for p in row]; add_mesh(vs, [(i * cN + j, i * cN + j + 1, (i + 1) * cN + j + 1, (i + 1) * cN + j) for i in range(r - 1) for j in range(cN - 1)], mi)
    def on(p, d_, lift):      # the point of the cloth under p along d_
        h = gt.ray_cast(p - d_ * 0.12, d_, 0.3)
        if h[0] is None: h = gt.find_nearest(p); return h[0] + h[1] * lift
        nrm = h[1] if h[1].dot(d_) < 0 else -h[1]; return h[0] + nrm * lift
    front_d = Vector((0, 1, 0)); back_d = Vector((0, -1, 0))
    def pocket(x, z, w, h):
        rows_ = []
        for q in range(7):
            lift = 0.008 if 0 < q < 6 else 0.002; rows_.append([on(Vector((x + (j / 6 - 0.5) * w, -0.1, z + (q / 6 - 0.5) * h)), front_d, lift if 0 < j < 6 else 0.002) for j in range(7)])
        grid(rows_, 0); grid([[on(Vector((x + (j / 6 - 0.5) * w * 1.02, -0.1, z + h * 0.5 - 0.012 * q)), front_d, 0.011) for j in range(7)] for q in range(2)], 1)
    def button(x, z, r=0.0075):
        c0 = on(Vector((x, -0.1, z)), front_d, 0.006); vs = [c0 + Vector((0, -0.002, 0))] + [c0 + Vector((math.cos(a) * r, 0, math.sin(a) * r)) for a in [i / 12 * 6.2832 for i in range(12)]]; add_mesh(vs, [(0, 1 + (i + 1) % 12, 1 + i) for i in range(12)], 2)
    if kind == 'coat':
        pocket(0.125, zHip - 0.0, 0.135, 0.15); pocket(-0.125, zHip - 0.0, 0.135, 0.15); pocket(0.105, J['spine_03'].z + 0.02, 0.085, 0.1)
        for q in range(4): button(-0.052, zV - 0.03 - q * 0.1)
        for sg in (1, -1):      # lapels: turned back along the V
            pts = []
            for q in range(15):
                z = zV - 0.01 + (zN - 0.012 - zV) * q / 14; x0 = next((k_ * 0.004 for k_ in range(1, 40) if (lambda h_: h_[0] is not None and h_[0].y < cy)(gt.ray_cast(Vector((sg * k_ * 0.004, -0.45, z)), front_d, 0.6))), 0.03) + 0.007; wide = 0.066 * math.sin(min(1, q / 11) * 1.5) * (1 if q < 11 else 1 - 0.28 * (q - 10) / 4); row = []
                for j in range(6): x = sg * (x0 - 0.006 + wide * j / 5); p = on(Vector((x, -0.1, z - 0.018 * j / 5)), front_d, 0.004 + 0.011 * math.sin((j / 5) * 2.4)); row.append(p)
                pts.append(row)
            grid(pts, 0)
    if kind in ('coat', 'parka'):      # a collar round the back of the neck
        rings = []; hN = 0.042 if kind == 'coat' else 0.075; a0 = 0.62 if kind == 'coat' else 0.25
        nc = Vector((0, J['neck_01'].y, zN - (0.026 if kind == 'parka' else 0.006)))
        for q in range(5):
            row = []
            for j in range(25):
                a = a0 + (6.2832 - 2 * a0) * j / 24; dr = Vector((math.sin(a), -math.cos(a), 0)); h = gt.ray_cast(nc + Vector((0, 0, -0.02)) + dr * 0.25, -dr, 0.25); r = (0.25 - h[3]) if h[0] is not None else 0.085; r = min(max(r, 0.066), 0.105 if kind == 'coat' else 0.085)
                up = [0.0, 0.5, 1.0, 0.75, 0.2][q] * hN; out = [0.0, 0.0, 0.004, 0.016, 0.024][q] if kind == 'coat' else [0, 0.008, 0.02, 0.034, 0.034][q]
                row.append(nc + dr * (r * 0.93 + out) + Vector((0, 0, -0.012 + up - 0.02 * (1 + math.cos(a)) * 0.5)))
            rings.append(row)
        grid(rings, 0 if kind == 'coat' else 3)
    if kind == 'parka':
        for q in range(6): button(0.0, zHip + 0.02 + q * 0.085, 0.01)
        pocket(0.13, zHip - 0.02, 0.14, 0.15); pocket(-0.13, zHip - 0.02, 0.14, 0.15)
    if DV:
        me2 = bpy.data.meshes.new('det'); me2.from_pydata(DV, [], DF); det = bpy.data.objects.new('det', me2); bpy.context.collection.objects.link(det)
        for m_ in range(4): me2.materials.append(None)
        for p, mi in zip(me2.polygons, DM): p.material_index = mi
        for v in me2.vertices:
            _, i, _ = kd.find(v.co)
            for b, x in gw[i].items(): (det.vertex_groups.get(b) or det.vertex_groups.new(name=b)).add([v.index], x, 'REPLACE')
    for ob, th in ((d, 0.0035),) + (((det, 0.003),) if DV else ()):
        md = ob.modifiers.new('thick', 'SOLIDIFY'); md.thickness = th; md.offset = -1 if ob is d else 0; md.use_rim = True
        bpy.context.view_layer.objects.active = ob; bpy.ops.object.modifier_apply(modifier='thick')
    col = G['color']; lin = lambda c: [(x / 255) ** 2.2 for x in c]; mats = [mat('garment', lin(col), 0.85), mat('garment2', lin([x * 0.9 for x in col]), 0.85), mat('button', lin(G.get('buttons', [60, 56, 50])), 0.4), mat('fur', lin(G.get('fur', [150, 120, 84])), 0.95)]
    d.data.materials.clear(); d.data.materials.append(mats[0])
    if DV:
        for i in range(4): det.data.materials[i] = mats[i]
        bpy.ops.object.select_all(action='DESELECT'); d.select_set(True); det.select_set(True); bpy.context.view_layer.objects.active = d; bpy.ops.object.join()
    bpy.ops.object.select_all(action='DESELECT'); d.select_set(True); bpy.context.view_layer.objects.active = d
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.cube_project(cube_size=1.0); bpy.ops.object.mode_set(mode='OBJECT')
    for p in d.data.polygons: p.use_smooth = True
    for v in d.data.vertices:      # at most four bones a vertex
        gs = sorted(((g.group, g.weight) for g in v.groups), key=lambda q: -q[1]); t = sum(w for _, w in gs[:4]) or 1
        for g, w in gs[4:]: d.vertex_groups[g].remove([v.index])
        for g, w in gs[:4]: d.vertex_groups[g].add([v.index], w / t, 'REPLACE')
    d.parent = rig; am = d.modifiers.new('Armature', 'ARMATURE'); am.object = rig
    # ---- what is under the sleeves and the back goes away (nothing can poke through) ----
    for c_ in inner:
        PP = [c_.matrix_world @ v.co for v in c_.data.vertices]
        def hidden(p):
            if is_arm(p): return along(p) < 1.4
            return (p.z > zHip - 0.02 and p.z < zN - 0.03) and (p.y > cy - 0.02 or not opened or abs(p.x) > 0.145)
        kill = [i for i, p in enumerate(PP) if hidden(p)]
        bm = bmesh.new(); bm.from_mesh(c_.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in kill], context='VERTS'); bm.to_mesh(c_.data); bm.free()
    if kind != 'coat' or True:      # arms' skin is under the sleeves too
        arm_skin = [i for i, p in enumerate(co) if is_arm(p) and along(p) < 0.9 and any(names[g.group] == 'body' for g in B.data.vertices[i].groups)]
        if 'under_garment' not in B.vertex_groups: B.vertex_groups.new(name='under_garment').add(arm_skin, 1.0, 'REPLACE')
    print('GARMENT', kind, len(d.data.vertices), 'verts'); return d
