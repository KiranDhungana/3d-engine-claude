# Ready-made sets and one-line shots for landscape documentaries (built and checked once, reused by every video).
#   from sets import shot
#   SHOTS = [shot('desk', 0, 5.3, set='study', who='macgregor', pose='seated', cam='face', sound='clock_old'),
#            shot('papers', 5.3, 10, set='study', who='macgregor', pose='seated', cam='table',
#                 papers=[('archive/black_river_1822.png', 0.5, -0.1, -0.12, 0.06)])]
# set:   'study' (a room at night: writing table, candles, books, bookshelf, clock; mood candle)
#        'dock' (a harbour by day, pier, crates, a ship moored) | 'deck' (on board at sea; time=) | 'sea' (a ship crossing the ocean; time=)
#        'coast' (the tropical shore: sand, surf, jungle, a beached boat; time=, camp=True adds crates) | 'bedroom' (an empty bed at dusk)
#        'hall'  (a big panelled hall by day: tall windows, chandeliers, benches, a framed picture on the back wall; mood day_interior)
# pose:  'seated' (at the table, Sitting_Idle_Loop unless clip=) | 'standing' (Idle_Loop / Idle_Talking_Loop) ; who = one cast name or a list
# cam:   'face' (slow push to the first person's face) | 'table' (slow push over the papers, from above) | 'wide' (the room, slow drift)
#        | 'over' (over the shoulder onto the table) | dict(look=(x, y, z), dist=(a, b), yaw=, pitch=, lens=, fstop=)
# papers: [(file, width_m, dx, dy, rz), ...] on the table top (archive scans, the kit's artwork); wall: a picture file for the hall's frame
# A new place = a new function here (build it once with the person's OK on how it looks, then every video reuses it).
import math

REACH = 3.5
# ---------- the study ----------
def study(zd, papers=(), wall=None):
    zd.room(w=8, d=7, h=3.6, windows=[1.4], wall_tint=(0.55, 0.42, 0.32), floor_tint=(0.4, 0.27, 0.18))
    zd.mood('candle')
    TX, TY, TOP = 0.0, -0.15, 0.788
    zd.place('dining_table', h=TOP, at=(TX, TY, 0))
    zd.box('baize', (2.06, 1.28, 0.006), (TX, TY, TOP + 0.003), zd.pbr('baize', 'painted_plaster_wall', size=0.4, tint=(0.05, 0.14, 0.08), rough_k=1.4), bevel=0.002)
    T = (TX, TY, TOP + 0.006)
    zd.dress(T, [('brass_candleholders', 0.36, (-0.72, 0.18), 0.3), ('book_encyclopedia_set_01', -0.42, (0.62, 0.32), -0.2), ('treasure_chest', -0.42, (0.78, -0.25), 0.5),
                 ('vintage_oil_lamp', 0.42, (-0.85, -0.38), 0)])
    zd.lamp((T[0] - 0.78, T[1] + 0.2, T[2] + 0.42), energy=42, color=(1.0, 0.62, 0.3), radius=0.02, reach=REACH)      # the three candles as one light (same look, a third of the shadow cost)
    zd.lamp((T[0] - 0.85, T[1] - 0.38, T[2] + 0.3), energy=20, color=(1.0, 0.66, 0.35), radius=0.03)
    for k, (f, w, dx, dy, rz) in enumerate(papers): zd.paper(f'paper{k}', f, w, (T[0] + dx, T[1] + dy, T[2]), rz=rz, lift=0.001 * k)
    zd.place('wooden_bookshelf_worn', h=2.3, at=(0.6, 3.25, 0), rz=math.pi); zd.place('vintage_grandfather_clock_01', h=2.2, at=(-2.2, 3.2, 0), rz=math.pi)
    zd.place('WoodenChair_01', h=0.95, at=(0, 0.75, 0), rz=math.pi)
    zd.haze((0, 0, 1.8), (7.6, 6.6, 3.5), density=0.02)
    return dict(table=T, seats=[((0, 0.62, 0), 0.0), ((0.9, 0.62, 0), 0.2)], stands=[((0.4, 1.3, 0), 0.0), ((-0.6, 1.4, 0), 0.25)],
                face_seated=1.22, face_standing=1.62, wide=((0.2, 1.2, 1.0), (3.6, 3.0), 10, 6),
                keylight=lambda look: (zd.key((look[0] - 0.9, look[1] - 1.2, look[2]), look, energy=10, color=(1.0, 0.6, 0.3), size=0.3),
                                       zd.rim((look[0] + 1.6, look[1] + 1.8, look[2] + 1.2), look, energy=60, color=(0.6, 0.7, 1.0))))


# ---------- the hall ----------
def hall(zd, papers=(), wall=None):
    Wd, Dp, Ht = 14, 12, 5.2
    zd.room(w=Wd, d=Dp, h=Ht, windows=[3.0, -1.0, -4.5])
    zd.mood('day_interior')
    gold = zd.flat('gold', (0.83, 0.62, 0.3), 0.3, 1.0)
    if wall:      # a big framed picture on the back wall (a map, a portrait), 4.2 m wide
        import bpy
        img = bpy.data.images.load(__import__('os').path.abspath(wall), check_existing=True); h = 4.2 * img.size[1] / max(1, img.size[0])
        zd.plane('wallpic', 4.2, h, (0, Dp / 2 - 0.16, 2.75), (math.pi / 2, 0, 0), zd.image('wallpic', wall, 0.85, tint=(0.72, 0.66, 0.56)))
        fw, fh, ft = 4.45, h + 0.25, 0.14
        for (sx, sz, x, z) in ((fw, ft, 0, 2.75 + fh / 2 - ft / 2), (fw, ft, 0, 2.75 - fh / 2 + ft / 2), (ft, fh, -fw / 2 + ft / 2, 2.75), (ft, fh, fw / 2 - ft / 2, 2.75)):
            zd.box('frame', (sx, 0.1, sz), (x, Dp / 2 - 0.13, z), gold, bevel=0.03)
    for x in (-4.6, 4.6):
        import bpy
        bpy.ops.mesh.primitive_cylinder_add(radius=0.24, depth=Ht, location=(x, Dp / 2 - 0.5, Ht / 2), vertices=32); c = bpy.context.object; bpy.ops.object.shade_smooth(); c.data.materials.append(zd.flat('column', (0.88, 0.84, 0.74), 0.5))
    zd.place('GothicCabinet_01', h=2.2, at=(-Wd / 2 + 0.6, Dp / 2 - 2.4, 0), rz=-math.pi / 2); zd.place('vintage_grandfather_clock_01', h=2.3, at=(Wd / 2 - 0.5, Dp / 2 - 1.0, 0), rz=math.pi / 2)
    zd.place('wooden_bookshelf_worn', h=2.4, at=(Wd / 2 - 0.4, 0.2, 0), rz=math.pi / 2); zd.place('ArmChair_01', h=1.0, at=(-2.9, Dp / 2 - 1.3, 0), rz=math.pi - 0.5)
    TX, TY, TOP = -1.5, 4.1, 0.788
    zd.place('dining_table', h=TOP, at=(TX, TY, 0))
    zd.box('baize', (2.06, 1.28, 0.006), (TX, TY, TOP + 0.003), zd.pbr('baize', 'painted_plaster_wall', size=0.4, tint=(0.06, 0.16, 0.09), rough_k=1.4), bevel=0.002)
    T = (TX, TY, TOP + 0.006)
    zd.dress(T, [('brass_candleholders', 0.38, (-0.75, 0.25), 0), ('treasure_chest', -0.55, (0.85, 0.3), 0.3)])
    for k, (f, w, dx, dy, rz) in enumerate(papers): zd.paper(f'paper{k}', f, w, (T[0] + dx, T[1] + dy, T[2]), rz=rz, lift=0.001 * k)
    for row in range(4):
        for s in (-1, 1):
            for dx in (-0.62, 0.62): zd.place('painted_wooden_bench', k=1.05, at=(s * 2.0 + dx, Dp / 2 - 4.0 - row * 1.35, 0), rz=math.pi)
    for x in (-3, 0, 3): zd.place('Chandelier_01', h=1.1, at=(x, 0, Ht - 1.1)); zd.lamp((x, 0, Ht - 0.9), energy=120)
    zd.haze((0, 0, Ht / 2), (Wd - 0.4, Dp - 0.4, Ht - 0.1), density=0.012)
    return dict(table=T, seats=[((s * 2.0 + dx, Dp / 2 - 4.0 - row * 1.35, 0), math.pi) for row in range(2) for s in (-1, 1) for dx in (-0.62, 0.62)], stands=[((0.35, 4.55, 0), math.radians(-8)), ((1.6, 4.2, 0), -0.3), ((-0.9, 3.4, 0), 0.2)],
                face_seated=1.22, face_standing=1.62, wide=((0.3, 4.0, 1.9), (7.5, 6.0), 12, 6),
                keylight=lambda look: (zd.key((look[0] + 1.2, look[1] - 1.9, look[2] + 0.8), look), zd.rim((look[0] - 2.0, look[1] + 1.0, look[2] + 1.4), look)))

# ---------- outdoor pieces ----------
def _sea(zd, size=400, z=0.0, wave=0.6, choppy=0.9, color=(0.015, 0.06, 0.07)):
    """real moving water: Blender's ocean modifier, its time keyed to the shot's frames."""
    import bpy
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, z)); o = bpy.context.object; o.name = 'sea'
    m = o.modifiers.new('ocean', 'OCEAN'); m.geometry_mode = 'GENERATE'; m.size = 1.0; m.repeat_x = m.repeat_y = max(1, int(size / 50))
    m.spatial_size = 50; m.resolution = 10; m.wave_scale = wave; m.choppiness = choppy; m.wind_velocity = 12
    o.location = (-size / 2, -size / 2, z)
    sc = bpy.context.scene; m.time = 1.0; m.keyframe_insert('time', frame=1); m.time = 1.0 + (sc.frame_end - 1) / sc.render.fps; m.keyframe_insert('time', frame=sc.frame_end)
    for fc in zd.fcurves(o.animation_data.action):
        for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
    mat = zd.flat('water', color, 0.06); b = mat.node_tree.nodes['Principled BSDF']; b.inputs['Specular IOR Level'].default_value = 0.8
    o.data.materials.append(mat); bpy.ops.object.shade_smooth(); return o


def _ground(zd, tex, size=200, tint=(1, 1, 1), z=0.0, tile=4.0):
    return zd.plane('ground', size, size, (0, 0, z), (0, 0, 0), zd.pbr('ground', tex, size=tile, tint=tint))


# ---------- the dock (a harbour in daylight: a wooden pier, crates and barrels, a sailing ship moored alongside) ----------
def dock(zd, papers=(), wall=None):
    zd.mood('overcast'); _sea(zd, size=300, z=-0.6, wave=0.25, choppy=0.6)
    plank = zd.pbr('pier', 'wood_floor_deck', size=1.2, tint=(0.5, 0.4, 0.32)); wood = zd.flat('post', (0.2, 0.14, 0.1), 0.8)
    zd.box('pier', (7, 22, 0.25), (0, 4, 0.22), plank)
    for x in (-3.4, 3.4):
        for y in range(-6, 15, 3): zd.box('post', (0.25, 0.25, 1.6), (x, y, -0.3), wood)
    zd.place('modular_wooden_pier', w=14, at=(14, 18, -0.2), rz=1.2)
    zd.place('dutch_ship_medium', w=26, at=(-11, 9, -0.9), rz=math.radians(80))
    zd.dress((0, 0, 0.35), [('wooden_crate_01', 0.7, (1.8, 1.2), 0.3), ('wooden_crate_02', 0.6, (2.4, 1.7), -0.2), ('wooden_barrels_01', 1.0, (-1.8, 2.6), 0.0),
                            ('wooden_bucket_01', 0.35, (1.2, 0.4), 0)])
    zd.haze((0, 6, 6), (60, 60, 12), density=0.004)
    return dict(table=(2.0, 1.4, 1.0), seats=[((0, 0, 0.35), 0.0)], stands=[((0.2, 0.0, 0.35), 0.3), ((1.0, -0.3, 0.35), 0.1), ((-0.7, 0.2, 0.35), 0.5), ((0.6, 0.8, 0.35), 0.2)],
                face_seated=1.22, face_standing=1.62, wide=((-2.0, 6.0, 3.0), (16, 13), 25, 10),
                keylight=lambda look: zd.key((look[0] + 1.5, look[1] - 2.0, look[2] + 1.0), look, energy=40, color=(0.95, 0.97, 1.0), size=2.0))


# ---------- the deck (on board at sea: planks, a rail, a mast, the ocean all round) ----------
def deck(zd, papers=(), wall=None, time='golden'):
    zd.mood(time); _sea(zd, size=500, z=-2.2, wave=0.9, choppy=1.0)
    plank = zd.pbr('deck', 'wood_floor_deck', size=1.2, tint=(0.62, 0.48, 0.36))
    zd.box('deck', (5.0, 16, 0.3), (0, 0, -0.15), plank); wood = zd.flat('rail', (0.25, 0.16, 0.1), 0.6)
    for x in (-2.45, 2.45):
        zd.box('rail', (0.12, 16, 0.1), (x, 0, 1.0), wood)
        for y in range(-7, 8, 2): zd.box('post', (0.1, 0.1, 1.0), (x, y, 0.5), wood)
    import bpy
    bpy.ops.mesh.primitive_cylinder_add(radius=0.22, depth=18, location=(0, 3.5, 9)); c = bpy.context.object; c.data.materials.append(wood)
    sail = zd.flat('sail', (0.86, 0.82, 0.72), 0.9); zd.box('sail', (5.5, 0.04, 6), (0, 3.2, 8), sail)
    zd.dress((0, 0, 0), [('wooden_barrels_01', 0.95, (1.6, 5.0), 0.2), ('wooden_crate_01', 0.6, (-1.7, 5.5), 0.5), ('wooden_lantern_01', 0.4, (1.9, -2.0), 0)])
    return dict(table=(1.6, 5.0, 0.9), seats=[((1.5, 1.0, 0), 1.2)], stands=[((-0.6, 0.2, 0), -0.5), ((0.3, 0.6, 0), -0.4), ((-1.2, 1.0, 0), -0.6), ((0.9, 0.0, 0), -0.3)],
                face_seated=1.22, face_standing=1.62, wide=((0, 1.0, 1.4), (9, 7), 150, 14),
                keylight=lambda look: zd.key((look[0] - 2.0, look[1] - 1.0, look[2] + 0.6), look, energy=50, color=(1.0, 0.8, 0.6), size=1.5))


# ---------- the sea (a sailing ship crossing the ocean; no people) ----------
def sea(zd, papers=(), wall=None, time='golden'):
    zd.mood(time); _sea(zd, size=900, z=0, wave=1.2, choppy=1.0)
    zd.place('dutch_ship_large_01', w=34, at=(0, 0, -1.2), rz=math.radians(20))
    zd.haze((0, 0, 20), (600, 600, 40), density=0.0015)
    return dict(table=(0, 0, 8), seats=[((0, 0, 0), 0)], stands=[((0, 0, 0), 0)], face_seated=8, face_standing=8, wide=((0, 0, 8), (70, 55), 35, 6),
                keylight=lambda look: None)


# ---------- the coast (the 'Poyais' the settlers found: sand, surf, rocks, jungle, a beached rowing boat) ----------
def coast(zd, papers=(), wall=None, time='overcast', camp=False):
    zd.mood(time); _sea(zd, size=600, z=-0.25, wave=0.5, choppy=0.8, color=(0.02, 0.07, 0.07))
    _ground(zd, 'aerial_beach_01', size=200, tint=(0.85, 0.8, 0.7), tile=5.0).location.y = 95
    zd.place('coast_rocks_01', w=9, at=(-9, 2, -0.3), rz=0.4); zd.place('coastal_cliff_01', w=40, at=(30, 40, -1), rz=2.6)
    for i, (x, y, h) in enumerate(((-6, 14, 13), (4, 17, 15), (12, 13, 11), (-14, 19, 14))): zd.place('island_tree_0' + str(1 + i % 2), h=h, at=(x, y, 0), rz=i * 1.3)
    for i, (x, y) in enumerate(((-3, 9), (2, 10.5), (7, 9.5), (-8, 10), (10, 11))):
        zd.place(('fern_02', 'pachira_aquatica_01', 'calathea_orbifolia_01', 'anthurium_botany_01', 'shrub_sorrel_01')[i % 5], h=1.2 + (i % 3) * 0.6, at=(x, y, 0), rz=i)
    zd.place('ship_pinnace', w=7, at=(-2.5, -1.5, -0.15), rz=1.2)
    zd.place('dutch_ship_medium', w=24, at=(-30, -70, -1.0), rz=0.3)
    if camp:
        zd.dress((0, 0, 0), [('wooden_crate_01', 0.7, (2.2, 3.0), 0.3), ('wooden_crate_02', 0.6, (2.9, 3.6), -0.4), ('wooden_barrels_01', 1.0, (-1.2, 4.0), 0), ('dead_tree_trunk', 0.6, (4, 2.5), 1.0)])
    zd.haze((0, 10, 6), (120, 120, 12), density=0.006 if time == 'overcast' else 0.003)
    return dict(table=(2.4, 3.2, 0.7), seats=[((2.0, 2.0, 0.35), 0.4)], stands=[((0.5, 1.5, 0), 0.2), ((1.4, 1.9, 0), 0.0), ((-0.4, 2.1, 0), 0.4), ((2.0, 1.2, 0), -0.2)],
                face_seated=1.0, face_standing=1.62, wide=((0, 6, 2.0), (14, 11), 15, 6),
                keylight=lambda look: zd.key((look[0] + 1.5, look[1] - 2.0, look[2] + 1.0), look, energy=30, color=(0.95, 0.97, 1.0), size=2.0))


# ---------- the bedroom (Caracas, 1845: an empty bed by a window at dusk; no one in it) ----------
def bedroom(zd, papers=(), wall=None):
    zd.room(w=6, d=6, h=3.4, windows=[0.6], wall_tint=(0.75, 0.62, 0.48), floor_tint=(0.45, 0.3, 0.2), panel=False)
    zd.mood('golden', window=(-2.7, 0.6, 1.8))
    zd.place('GothicBed_01', w=2.2, at=(0.4, 1.4, 0), rz=math.pi / 2); zd.place('Rockingchair_01', h=1.1, at=(-1.4, -0.4, 0), rz=0.8)
    zd.place('vintage_wooden_drawer_01', h=0.8, at=(-0.9, 2.3, 0), rz=math.pi)
    zd.dress((-0.9, 2.3, 0.8), [('brass_candleholders', 0.3, (0, 0), 0)]); zd.lamp((-0.9, 2.3, 1.2), energy=10, color=(1, 0.62, 0.3), radius=0.02, reach=3.0)
    zd.haze((0, 0, 1.7), (5.6, 5.6, 3.3), density=0.02)
    return dict(table=(0.4, 1.4, 0.7), seats=[((-1.4, -0.4, 0), 0.8)], stands=[((0, -1, 0), 0)], face_seated=1.0, face_standing=1.6, wide=((0.2, 1.2, 1.0), (4.2, 3.6), 30, 10),
                keylight=lambda look: None)


SETS = {'study': study, 'hall': hall, 'dock': dock, 'deck': deck, 'sea': sea, 'coast': coast, 'bedroom': bedroom}


def shot(id, start, end, set='study', who=(), pose='standing', clip=None, cam='face', sound=None, papers=(), wall=None, t0=0.0, **setargs):
    """one Blender shot in one line (see the top of this file). who: a name, or a list of names / (name, pose[, clip]).
    cam: 'face' / 'face1' / 'face2'... (that person, from the front), 'table', 'over', 'wide', or a push() dict.
    setargs go to the set (deck/sea/coast: time='golden'|'overcast'|'day_interior'; coast: camp=True).
    Shots that follow each other with the same set, set options, papers, wall and people share one build."""
    W = [who] if isinstance(who, str) else list(who)
    W = [(w, pose, clip) if isinstance(w, str) else (w[0], w[1] if len(w) > 1 else pose, w[2] if len(w) > 2 else None) for w in W]
    key = (set, tuple(sorted(setargs.items())), tuple(papers), wall, tuple(W))
    def build(zd, n, reuse=None):
        A = reuse or {}
        if not reuse:
            A = SETS[set](zd, papers=papers, wall=wall, **setargs); A['rigs'] = []; A['poses'] = []; used = {'seated': 0, 'standing': 0}
            for w, p, _ in W:
                spots = A['seats'] if p == 'seated' else A['stands']; at, rz = spots[used[p] % len(spots)]; used[p] += 1
                A['rigs'].append(zd.person(w, at=at, rz=rz)); A['poses'].append(p)
        for k, (r, (w, p, c)) in enumerate(zip(A['rigs'], W)):
            c = (clip if k == 0 and clip else c) or (('Sitting_Idle_Loop' if p == 'seated' else 'Idle_Talking_Loop') if k == 0 else ('Sitting_Idle_Loop' if p == 'seated' else 'Idle_Loop'))
            zd.motion(r, [(1, n + 2, c, t0 + 1.7 * k)])
        def head(k):
            r = A['rigs'][k]; return (r.location.x, r.location.y, (A['face_seated'] if A['poses'][k] == 'seated' else A['face_standing']) + r.location.z)
        if not reuse and A['rigs']: A['keylight'](head(0))      # the light on the first person's face, once per build
        T = A['table']
        if isinstance(cam, dict): zd.push(n=n, **cam)
        elif cam.startswith('face') and A['rigs']:
            k = int(cam[4:] or 0); r = A['rigs'][k]
            zd.push(head(k), dist=(1.85, 1.45), yaw=math.degrees(r.rotation_euler.z) + 14, pitch=4, lens=50, fstop=1.8, n=n, focus=zd.head_of(r))
        elif cam == 'table': zd.push((T[0] + 0.05, T[1] - 0.12, T[2]), dist=(0.95, 0.75), yaw=-28, pitch=52, lens=50, fstop=2.0, n=n)
        elif cam == 'over': zd.push((T[0], T[1], T[2]), dist=(1.3, 1.1), yaw=160, pitch=38, lens=40, fstop=2.2, n=n)
        else: look, dist, yaw, pitch = A['wide']; zd.push(look, dist=dist, yaw=yaw, pitch=pitch, lens=28, fstop=5.6, n=n, drift=0.25)
        return A
    return dict(id=id, start=start, end=end, sound=sound, build=build, share=key)
