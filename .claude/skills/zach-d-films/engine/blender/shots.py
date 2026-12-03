# The Blender shots of this reel (landscape documentaries only): the people and the rooms, realistic.
# Each shot covers [start, end) seconds of the edit; in src/shots.js the same time range is a blenderSlot() (a stand-in the
# render replaces). build(zd, n) makes the scene for frames 1..n with the helpers in zd.py.
# Render: python reel.py blender [--stills] [--only id]   then   python reel.py render
import math

def hook(zd, n):
    zd.room(w=12, d=10, h=4.6, windows=[2.5, -1.5])
    zd.sky(); zd.sun()
    for x in (-2.5, 2.5):
        zd.place('Chandelier_01', h=1.0, at=(x, 0, 4.6 - 1.0)); zd.lamp((x, 0, 3.8))
    zd.place('dining_table', h=0.79, at=(-1.4, 3.4, 0))
    man = zd.person('macgregor', at=(0.4, 3.8, 0), rz=math.radians(-8))
    zd.motion(man, [(1, n + 2, 'Idle_Talking_Loop', 0.0)])
    zd.key((1.6, 2.0, 2.3), (0.4, 3.8, 1.6)); zd.rim((-1.6, 4.8, 3.0), (0.4, 3.8, 1.6))
    zd.haze((0, 0, 2.3), (11.6, 9.6, 4.5))
    zd.camera([(1, (1.5, 0.2, 1.7), (0.3, 3.8, 1.7)), (n, (0.8, 2.0, 1.62), (0.35, 3.8, 1.62))], lens=45, fstop=2.8, focus=zd.head_of(man))

SHOTS = [
    dict(id='hook', start=0.0, end=5.0, build=hook),     # replace with the reel's own shots
]
