# Renders a reel's Blender shots (blender/shots.py) to blender/frames/<id>/ and blender/segs/<id>.mp4, and writes blender/shots.json
# (what reel.py render splices into the edit). Run by `python reel.py blender [--only id,id] [--full] [--stills] [--full-stills]` from the reel:
#   --stills        one middle frame per shot at half size, 8 samples, graded (blender/stills/<id>.jpg): seconds, for checking the staging
#   --full-stills   first / middle / last frame at the final quality
# Shots that follow each other with the same `share` key (sets.shot: same set, papers, wall, people) keep one build: the set, its
# compiled shaders and the people stay; only the motion and the camera change.
import bpy, sys, os, json, importlib.util, subprocess, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import zd
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opt = lambda k, d=None: A[A.index(k) + 1] if k in A else d
spec = importlib.util.spec_from_file_location('reel_shots', os.path.join(HERE, 'shots.py')); S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S)
only = set(opt('--only', '').split(',')) - {''}
index_f = os.path.join(HERE, 'shots.json'); index = json.load(open(index_f)) if os.path.exists(index_f) else {}
QUICK = '--stills' in A; STILLS = QUICK or '--full-stills' in A
prev, built = None, None


def clear_for_next(n):
    """keep the set and the people; drop the cameras, focus targets and motion of the last shot."""
    for o in list(bpy.data.objects):
        if o.type == 'CAMERA' or o.name.startswith('focus') or o.name.endswith('_head'): bpy.data.objects.remove(o, do_unlink=True)
    for r in built.get('rigs', []):
        if r.animation_data: r.animation_data_clear()
    sc = bpy.context.scene; sc.frame_start, sc.frame_end = 1, n


for s in S.SHOTS:
    if only and s['id'] not in only: continue
    n = max(1, round((s['end'] - s['start']) * zd.FPS)); t0 = time.time(); key = s.get('share')
    if key is not None and key == prev and built is not None:
        clear_for_next(n); built = s['build'](zd, n, reuse=built)
    else:
        zd.reset(n); zd.settings(fast='--full' not in A)
        built = s['build'](zd, n) if key is not None else (s['build'](zd, n) or {})
    prev = key
    sc = bpy.context.scene
    if STILLS:
        os.makedirs(os.path.join(HERE, 'stills'), exist_ok=True)
        if QUICK: sc.render.resolution_percentage = 50; sc.eevee.taa_render_samples = 8
        frames = [(n + 1) // 2] if QUICK else sorted({1, (n + 1) // 2, n})
        for f in frames:
            sc.frame_set(f); png = os.path.join(HERE, 'stills', f'{s["id"]}_{f:03d}.png'); sc.render.filepath = png; bpy.ops.render.render(write_still=True)
            out = os.path.join(HERE, 'stills', f'{s["id"]}.jpg' if QUICK else f'{s["id"]}_{f:03d}_graded.jpg')
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', png, '-vf', zd.FINISH.replace(',noise=alls=4:allf=t', ''), out])
            if QUICK: os.remove(png)
        sc.render.resolution_percentage = 100; sc.eevee.taa_render_samples = 24 if '--full' not in A else 64
        print(f'STILLS {s["id"]} {round(time.time() - t0)} s'); continue
    fd = os.path.join(HERE, 'frames', s['id']); os.makedirs(fd, exist_ok=True)
    for old in os.listdir(fd): os.remove(os.path.join(fd, old))
    sc.render.filepath = os.path.join(fd, 'f'); bpy.ops.render.render(animation=True)
    os.makedirs(os.path.join(HERE, 'segs'), exist_ok=True); seg = os.path.join(HERE, 'segs', s['id'] + '.mp4')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-framerate', str(zd.FPS), '-i', os.path.join(fd, 'f%04d.png'), '-vf', zd.FINISH, '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', seg], check=True)
    index[s['id']] = {'start': s['start'], 'end': s['end'], 'seg': f'blender/segs/{s["id"]}.mp4', 'frames': n, 'seconds': round(time.time() - t0)}
    json.dump(index, open(index_f, 'w'), indent=1)
    print(f'SHOT {s["id"]} {n} frames in {round(time.time() - t0)} s')
print('DONE')
