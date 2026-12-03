# A light copy of each person for crowds (about 4 % of the polygons, small textures, no face shapes): out/<name>.blend -> people/crowd/<name>.glb
#   blender -b --python build_crowd.py -- name name ...
import bpy, sys, os
OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'skills', 'zach-d-films', 'people', 'crowd')); os.makedirs(OUT, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__))
TRIS = {'body': 2600, 'cloth': 2000, 'shoes': 260, 'hair': 1100, 'eyes': 160, 'mustache': 300, 'headband': 300}
for who in sys.argv[sys.argv.index('--') + 1:]:
    bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, 'out', who + '.blend'))
    for o in list(bpy.data.objects):
        if o.type != 'MESH': continue
        n = (o.data.materials[0].name.split('.')[0] if o.data.materials and o.data.materials[0] else o.name); key = 'body' if n == 'skin' else {'eye': 'eyes'}.get(n, n)
        if n in ('lash', 'brow', 'teeth', 'tongue'): bpy.data.objects.remove(o); continue
        if o.data.shape_keys: o.shape_key_clear()
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
        tri = sum(len(p.vertices) - 2 for p in o.data.polygons); want = TRIS.get(key, 300)
        if tri > want:
            m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = want / tri
            while o.modifiers[0].name != 'dec': bpy.ops.object.modifier_move_up(modifier='dec')
            bpy.ops.object.modifier_apply(modifier='dec')
        for mt in o.data.materials:
            if not mt or not mt.node_tree: continue
            nt = mt.node_tree
            for nd in [x for x in nt.nodes if x.type == 'NORMAL_MAP']: nt.nodes.remove(nd)
            for nd in [x for x in nt.nodes if x.type == 'TEX_IMAGE']:
                im = nd.image; size = 512 if key in ('body', 'cloth', 'hair') else 128
                if not nd.outputs['Color'].links and not nd.outputs['Alpha'].links: nt.nodes.remove(nd); continue
                if max(im.size) > size: im.scale(int(im.size[0] * size / max(im.size)), int(im.size[1] * size / max(im.size)))
    bpy.ops.object.select_all(action='SELECT'); p = os.path.join(OUT, who + '.glb')
    bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', use_selection=True, export_apply=False, export_morph=False, export_skins=True, export_animations=False, export_yup=True, export_image_format='AUTO', export_extras=True)
    print('OK', who, os.path.getsize(p) // 1024, 'kB', sum(len(q.data.polygons) for q in bpy.data.objects if q.type == 'MESH'))
