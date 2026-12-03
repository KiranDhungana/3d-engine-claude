# Recorded motion (Quaternius UAL1 / UAL2 glb) onto an MPFB 'game_engine' rig in Blender.
# Each joint's world rotation away from its rest is copied, after lining up the two rests' bone directions,
# the same idea as the three.js mocap.js. Used from the scene scripts:  import retarget as RT
import bpy, math
from mathutils import Quaternion, Vector, Matrix

UE = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head']
for s in 'lr':
    UE += [f'clavicle_{s}', f'upperarm_{s}', f'lowerarm_{s}', f'hand_{s}', f'thigh_{s}', f'calf_{s}', f'foot_{s}', f'ball_{s}']
    UE += [f'{f}_0{k}_{s}' for f in ('index', 'middle', 'ring', 'pinky', 'thumb') for k in (1, 2, 3)]
# UAL1 (Rigify DEF-) names -> UE names
D1 = {'DEF-hips': 'pelvis', 'DEF-spine.001': 'spine_01', 'DEF-spine.002': 'spine_02', 'DEF-spine.003': 'spine_03', 'DEF-neck': 'neck_01', 'DEF-head': 'head'}
for S, s in (('L', 'l'), ('R', 'r')):
    D1.update({f'DEF-shoulder.{S}': f'clavicle_{s}', f'DEF-upper_arm.{S}': f'upperarm_{s}', f'DEF-forearm.{S}': f'lowerarm_{s}', f'DEF-hand.{S}': f'hand_{s}',
               f'DEF-thigh.{S}': f'thigh_{s}', f'DEF-shin.{S}': f'calf_{s}', f'DEF-foot.{S}': f'foot_{s}', f'DEF-toe.{S}': f'ball_{s}'})
    for f in ('index', 'middle', 'ring', 'pinky'):
        for k in (1, 2, 3): D1[f'DEF-f_{f}.0{k}.{S}'] = f'{f}_0{k}_{s}'
    for k in (1, 2, 3): D1[f'DEF-thumb.0{k}.{S}'] = f'thumb_0{k}_{s}'
CHILD = {'pelvis': 'spine_01', 'spine_01': 'spine_02', 'spine_02': 'spine_03', 'spine_03': 'neck_01', 'neck_01': 'head'}
for s in 'lr':
    CHILD.update({f'clavicle_{s}': f'upperarm_{s}', f'upperarm_{s}': f'lowerarm_{s}', f'lowerarm_{s}': f'hand_{s}', f'hand_{s}': f'middle_01_{s}',
                  f'thigh_{s}': f'calf_{s}', f'calf_{s}': f'foot_{s}', f'foot_{s}': f'ball_{s}'})
    for f in ('index', 'middle', 'ring', 'pinky', 'thumb'): CHILD[f'{f}_01_{s}'] = f'{f}_02_{s}'; CHILD[f'{f}_02_{s}'] = f'{f}_03_{s}'


def load_clips(path):
    """Imports a motion glb once; returns (armature, {ue_name: bone_name}, {clip: action})."""
    key = 'clips:' + path
    if key in bpy.app.driver_namespace: return bpy.app.driver_namespace[key]
    before = set(bpy.data.objects); acts0 = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    arm = next(o for o in new if o.type == 'ARMATURE')
    for o in new:
        o.hide_render = True; o.hide_set(True)
    names = {b.name: b.name for b in arm.data.bones}
    m = {}
    for n in names:
        ue = D1.get(n) or (n if n in UE else ('head' if n == 'Head' else None))
        if ue: m[ue] = n
    acts = {a.name.split('|')[-1].replace('_Armature', ''): a for a in bpy.data.actions if a not in acts0}
    bpy.app.driver_namespace[key] = (arm, m, acts)
    return arm, m, acts


def _world_rest(arm, n): return (arm.matrix_world @ arm.data.bones[n].matrix_local)
def _dir_rest(arm, n, c):
    w = arm.matrix_world
    if c and c in arm.data.bones: return ((w @ arm.data.bones[c].head_local) - (w @ arm.data.bones[n].head_local)).normalized()
    return ((w @ arm.data.bones[n].tail_local) - (w @ arm.data.bones[n].head_local)).normalized()


def _set_action(arm, act):
    if arm.animation_data is None: arm.animation_data_create()
    arm.animation_data.action = act
    if hasattr(arm.animation_data, 'action_slot') and act.slots: arm.animation_data.action_slot = act.slots[0]


def bake(tgt, clips, plan, fps=30, in_place=True, hips_k=1.0):
    """plan: list of (frame_start, frame_end, clip_name, clip_time_at_start, (glb_path)) -> keys every frame on tgt."""
    sc = bpy.context.scene
    tb = tgt.data.bones
    for (f0, f1, clip, c0, path) in plan:
        src, m, acts = load_clips(path)
        act = acts[clip]; _set_action(src, act)
        a0, a1 = act.frame_range; dur = (a1 - a0) / fps; loop = 'Loop' in clip
        bones = [n for n in UE if n in m and n in tb]
        # rest alignment per bone, and the facing (yaw) between the two rigs
        Rs = {n: _world_rest(src, m[n]).to_quaternion() for n in bones}
        Rt = {n: (tgt.matrix_world @ tb[n].matrix_local).to_quaternion() for n in bones}
        C = {}
        side_s = (src.matrix_world @ src.data.bones[m['thigh_l']].head_local) - (src.matrix_world @ src.data.bones[m['thigh_r']].head_local)
        side_t = (tgt.matrix_world @ tb['thigh_l'].head_local) - (tgt.matrix_world @ tb['thigh_r'].head_local)
        side_s.z = side_t.z = 0
        Y = side_s.normalized().rotation_difference(side_t.normalized()); Yi = Y.inverted()
        for n in bones:
            c = CHILD.get(n); ds = _dir_rest(src, m[n], m.get(c)); dt = _dir_rest(tgt, n, c if c and c in tb else None)
            C[n] = dt.rotation_difference(Y @ ds)                   # turns the target's rest direction onto the (turned) source's
        h_s = (src.matrix_world @ src.data.bones[m['pelvis']].head_local).z; h_t = (tgt.matrix_world @ tb['pelvis'].head_local).z
        k = h_t / max(h_s, 1e-4) * hips_k
        hip0 = src.matrix_world @ src.data.bones[m['pelvis']].head_local      # the rest pose: sitting and crouching clips go down from standing height
        twi = tgt.matrix_world.to_quaternion().inverted()
        for f in range(f0, f1):
            t = c0 + (f - f0) / fps
            t = (t % dur) if loop else min(max(t, 0), dur - 1e-3)
            sc.frame_set(int(a0), subframe=0); sc.frame_float = a0 + t * fps
            bpy.context.view_layer.update()
            W = {}
            for n in bones:
                ws = (src.matrix_world @ src.pose.bones[m[n]].matrix).to_quaternion()
                d = ws @ Rs[n].inverted()                            # the source joint's turn away from rest (world)
                W[n] = twi @ (Y @ d @ Yi) @ C[n] @ Rt[n]
            # to local basis rotations, parents first
            A = {}
            for pb in tgt.pose.bones:
                n = pb.name; b = pb.bone; rest = b.matrix_local.to_quaternion()
                par = b.parent
                if n in W: arm_rot = W[n]
                else: arm_rot = (A[par.name] @ (par.matrix_local.to_quaternion().inverted() @ rest)) if par else rest
                A[n] = arm_rot
                if n not in W: continue
                if par:
                    q = (par.matrix_local.to_quaternion().inverted() @ rest).inverted() @ A[par.name].inverted() @ arm_rot
                else:
                    q = rest.inverted() @ arm_rot
                pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = q
                pb.keyframe_insert('rotation_quaternion', frame=f)
            # hips: up/down always, travel only if not in place
            hp = (src.matrix_world @ src.pose.bones[m['pelvis']].head) - hip0
            hp = Y @ hp * k
            if in_place: hp.x = hp.y = 0
            pp = tgt.pose.bones['pelvis']; pr = pp.bone.matrix_local.to_quaternion()
            pp.location = pr.inverted() @ (twi @ hp); pp.keyframe_insert('location', frame=f)
