import bpy, sys
path = sys.argv[sys.argv.index('--')+1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
for o in bpy.data.objects:
    if o.type=='ARMATURE':
        print('ARM', o.name, len(o.data.bones))
        print('BONES', [b.name for b in o.data.bones][:80])
        b=o.data.bones
        print('REST', [(x.name, tuple(round(v,3) for v in x.head_local)) for x in list(b)[:6]])
acts=[a.name for a in bpy.data.actions]
print('ACTIONS', len(acts), acts)
