# The cast: recolours textures and writes one spec per person, then builds them all in Blender.
#   python people.py            build everyone        python people.py anna ken     build these
# A new person = a new entry in CAST (skins, hair, clothes and shoes come from MPFB's data folder; all CC0).
import json, os, sys, glob, subprocess, numpy as np
from pathlib import Path
from PIL import Image
os.chdir(Path(__file__).parent); os.makedirs('build', exist_ok=True)
D = os.path.join(os.environ['APPDATA'], r'Blender Foundation\Blender\5.0\extensions\.user\user_default\mpfb\data')
BLENDER = r'C:\Program Files\Blender Foundation\Blender 5.0\blender.exe'
OUT = Path('../../skills/zach-d-films/people').resolve(); OUT.mkdir(parents=True, exist_ok=True)
HERE = os.path.abspath('build').replace('\\', '/')
E2 = lambda n, w: {f'eyes/l-eye-{n}': w, f'eyes/r-eye-{n}': w}
CK = lambda w: {'cheek/l-cheek-volume-incr': w, 'cheek/r-cheek-volume-incr': w}
RACE = lambda **k: {'asian': 0, 'caucasian': 0, 'african': 0, **k}


def load(kind, n, f=None):
    p = os.path.join(D, kind, n, f) if f else [x for x in glob.glob(os.path.join(D, kind, n, '*.png')) if not any(w in x.lower() for w in ('_ao', 'norm', 'spec'))][0]
    return np.asarray(Image.open(p).convert('RGBA')).astype(float).copy()
def save(a, name): Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(f'build/{name}.png'); return f'{HERE}/{name}.png'
def hair(style, rgb, who):
    a = load('hair', style); L = a[..., :3].mean(2); m = a[..., 3] > 40; base = np.percentile(L[m], 60); k = np.clip(L / max(base, 8), 0.25, 1.8)[..., None] ** 0.8
    a[..., :3] = k * np.array(rgb); return save(a, f'{who}_hair')
def suit(n, f, rgb, who):      # dark cloth to a colour; the red tie and the white shirt stay
    a = load('clothes', n, f) / 255; l = a[..., :3].mean(2); red = (a[..., 0] > a[..., 2] * 1.35) & (a[..., 0] > 0.2); white = l > 0.5
    k = np.clip(l / np.median(l[~red & ~white]), 0.35, 1.9)[..., None] ** 0.75; keep = (red | white)[..., None]
    a[..., :3] = np.where(keep, a[..., :3], np.clip(np.array(rgb) / 255 * k, 0, 1)); return save(a * 255, f'{who}_cloth')
def swap(n, test, rgb, who, f=None, g=0.8):      # one part of a cloth (test(r, g, b) -> mask) to a colour, keeping its shading
    a = load('clothes', n, f); r, gg, b = [a[..., i] / 255 for i in range(3)]; m = test(r, gg, b); l = a[..., :3].mean(2); k = np.clip(l / max(1, np.percentile(l[m], 60)), 0.2, 1.4)[..., None] ** g
    a[..., :3] = np.where(m[..., None], np.array(rgb) * k, a[..., :3]); return save(a, f'{who}_cloth')
def plain_tee(n, rgb, who):      # a t-shirt in one colour, without the printed logo (its shading comes from a wide maximum filter)
    from PIL import ImageFilter
    a = load('clothes', n); r, g, b = [a[..., i] / 255 for i in range(3)]; m = (b - r) < 0.05
    m = np.asarray(Image.fromarray((m * 255).astype('uint8')).filter(ImageFilter.MaxFilter(25)).filter(ImageFilter.MinFilter(25))) > 127      # close the printed letters
    l = Image.fromarray(a[..., :3].mean(2).astype('uint8')).filter(ImageFilter.MaxFilter(61)).filter(ImageFilter.GaussianBlur(10)); k = (np.asarray(l).astype(float) / 235)[..., None] ** 1.2
    a[..., :3] = np.where(m[..., None], np.array(rgb) * np.clip(k, 0.45, 1.05), a[..., :3]); return save(a, f'{who}_cloth')
def bibs(n, rgb, tee, who):      # work overalls and the t-shirt under them, each in its own colour (the shading kept)
    a = load('clothes', n); r, g, b = [a[..., i] / 255 for i in range(3)]; l = a[..., :3].mean(2); blue = (b - r) > 0.1; white = (np.minimum(np.minimum(r, g), b) > 0.55) & ~blue
    for m, c, q in ((blue, rgb, 55), (white, tee, 70)): k = np.clip(l / max(1, np.percentile(l[m], q)), 0.3, 1.35)[..., None]; a[..., :3] = np.where(m[..., None], np.array(c) * k, a[..., :3])
    return save(a, f'{who}_cloth')
def coat(n, f, rgb, who):      # a suit as a plain white doctor's coat (no pinstripes; the red tie and the shirt stay)
    from PIL import ImageFilter
    a = load('clothes', n, f) / 255; l = a[..., :3].mean(2); red = (a[..., 0] > a[..., 2] * 1.35) & (a[..., 0] > 0.2); white = l > 0.5
    sm = np.asarray(Image.fromarray((l * 255).astype('uint8')).filter(ImageFilter.MedianFilter(9)).filter(ImageFilter.GaussianBlur(2))).astype(float) / 255
    k = np.clip(sm / np.median(sm[~red & ~white]), 0.45, 1.12)[..., None] ** 0.35; a[..., :3] = np.where((red | white)[..., None], a[..., :3], np.clip(np.array(rgb) / 255 * k, 0, 1)); return save(a * 255, f'{who}_cloth')
def shirt(n, rgb, trousers, who):      # casualsuit03 (shirt and jeans) in plain colours, shaded by its AO map and folds
    a = load('clothes', n, f'{n}_diffuse.png'); ao = np.asarray(Image.open(os.path.join(D, 'clothes', n, f'{n}_ao.png')).convert('L').resize((a.shape[1], a.shape[0]))).astype(float) / 255; r, g, b = [a[..., i] / 255 for i in range(3)]; blue = (b - r) > 0.06; l = a[..., :3].mean(2)
    k = np.clip(l / max(1, np.percentile(l[blue], 55)), 0.4, 1.3)[..., None]; out = np.array(rgb) * np.clip(ao, 0.45, 1)[..., None] ** 0.6; a[..., :3] = np.where(blue[..., None], np.array(trousers) * k, out); return save(a, f'{who}_cloth')
def knit(n, rgb, who, band=None, trousers=None):      # casualsuit02's top as a plain knitted sweater (no logo); its shading from the AO map, trousers optionally recoloured
    a = load('clothes', n, f'{n}_diffuse.png'); ao = np.asarray(Image.open(os.path.join(D, 'clothes', n, f'{n}_ao.png')).convert('L').resize((a.shape[1], a.shape[0]))).astype(float) / 255
    h, w = a.shape[:2]; Y, X = np.mgrid[0:h, 0:w]; y, x = Y / h, X / w; top = (y < 0.4) | (x > 0.84)
    rib = 1 + 0.07 * np.sin(X * 2 * np.pi / (w / 150)) + 0.05 * np.sin(Y * 2 * np.pi / (h / 210) + np.sin(X * 2 * np.pi / (w / 150)))
    c = np.broadcast_to(np.array(rgb, float), (h, w, 3)).copy()
    if band is not None: m = (y > 0.12) & (y < 0.155) & (x < 0.7) & ((np.floor(X / (w / 90)) + np.floor(Y / (h / 90))) % 2 == 0); c[m] = band
    c = c * (np.clip(ao, 0.35, 1) ** 0.7 * rib)[..., None]; out = a[..., :3].copy(); out[top] = c[top]
    if trousers is not None: l = a[..., :3].mean(2); k = np.clip(l / np.percentile(l[~top], 55), 0.35, 1.35)[..., None]; out[~top] = (np.array(trousers) * k)[~top]
    a[..., :3] = out; return save(a, f'{who}_cloth')
def whitetee(r, g, b): return (np.minimum(np.minimum(r, g), b) > 0.5) & (np.abs(r - b) < 0.12)

def DOC(): return dict(macro=dict(gender=1.0, age=0.5, muscle=0.5, weight=0.42, height=0.52, proportions=0.65, race=RACE(caucasian=1)),
    targets={**E2('scale-incr', 1.4), **E2('height2-incr', 0.6), **CK(0.1), 'head/head-oval': 0.4}, skin='young_caucasian_male', hair='short04', brows='eyebrow009', lashes='eyelashes01', eyes='green', headScale=1.33, browColor=[0.42, 0.3, 0.22])


CAST = {
 'organizer': lambda: dict(macro=dict(gender=1.0, age=0.6, muscle=0.5, weight=0.58, height=0.5, proportions=0.6, race=RACE(caucasian=1)),
    targets={**E2('scale-incr', 1.35), **E2('height2-incr', 0.6), 'head/head-round': 0.45, **CK(0.4), 'nose/nose-scale-horiz-incr': 0.25, 'nose/nose-scale-depth-incr': 0.15},
    skin='middleage_caucasian_male', hair='afro01', brows='eyebrow001', lashes='eyelashes01', clothes=['toigo_male_suit_3'], shoes='shoes01', eyes='brown',
    textures={'toigo_male_suit_3': suit('toigo_male_suit_3', 'NewSuit3.png', (15, 153, 148), 'organizer'), 'afro01': hair('afro01', (122, 74, 42), 'organizer')},
    mustache=[0.13, 0.06, 0.028], mustacheW=0.025, mustacheL=0.72, headband=[0.72, 0.03, 0.04], bandOut=0.012, headScale=1.34, browColor=[0.5, 0.38, 0.3]),
 'anna': lambda: dict(macro=dict(gender=0.0, age=0.5, muscle=0.45, weight=0.48, height=0.5, proportions=0.7, race=RACE(caucasian=1)),
    targets={**E2('scale-incr', 1.4), **E2('height2-incr', 0.6), **CK(0.25), 'head/head-oval': 0.4}, skin='young_caucasian_female', hair='long01', brows='eyebrow009', lashes='eyelashes03',
    clothes=['female_elegantsuit01'], shoes='shoes04', eyes='green', textures={'long01': hair('long01', (112, 54, 30), 'anna')}, headScale=1.32, browColor=[0.6, 0.42, 0.3]),
 'maya': lambda: dict(macro=dict(gender=0.0, age=0.52, muscle=0.5, weight=0.52, height=0.5, proportions=0.7, race=RACE(african=1)),
    targets={**E2('scale-incr', 1.3), **E2('height2-incr', 0.55), **CK(0.3), 'head/head-oval': 0.3}, skin='young_african_female', hair='bob02', brows='eyebrow006', lashes='eyelashes03',
    clothes=['toigo_female_suit_2'], shoes='shoes04', eyes='brown', textures={'bob02': hair('bob02', (46, 32, 28), 'maya')}, headScale=1.32, browColor=[0.25, 0.2, 0.18]),
 'ken': lambda: dict(macro=dict(gender=1.0, age=0.5, muscle=0.52, weight=0.5, height=0.5, proportions=0.6, race=RACE(asian=1)),
    targets={**E2('scale-incr', 1.4), **E2('height2-incr', 0.6), **CK(0.2)}, skin='young_asian_male', hair='short02', brows='eyebrow005', lashes='eyelashes01',
    clothes=['male_casualsuit01'], shoes='shoes06', eyes='brown', textures={'short02': hair('short02', (40, 32, 30), 'ken')}, headScale=1.33, browColor=[0.25, 0.2, 0.18]),
 'joe': lambda: dict(macro=dict(gender=1.0, age=0.6, muscle=0.62, weight=0.66, height=0.55, proportions=0.6, race=RACE(african=1)),
    targets={**E2('scale-incr', 1.3), **E2('height2-incr', 0.5), **CK(0.4), 'head/head-round': 0.3}, skin='middleage_african_male', hair='short04', brows='eyebrow001', lashes='eyelashes01',
    clothes=['male_worksuit01'], shoes='shoes02', eyes='brown', textures={'short04': hair('short04', (34, 28, 26), 'joe')}, mustache=[0.02, 0.016, 0.014], mustacheW=0.02, mustacheL=0.5, headScale=1.32, browColor=[0.25, 0.2, 0.18]),
 'walt': lambda: dict(macro=dict(gender=1.0, age=0.9, muscle=0.4, weight=0.55, height=0.48, proportions=0.5, race=RACE(caucasian=1)),
    targets={**E2('scale-incr', 1.3), **E2('height2-incr', 0.8), **E2('height1-incr', 0.5), 'nose/nose-scale-horiz-incr': 0.3, 'head/head-rectangular': 0.2}, skin='old_caucasian_male', hair='short01', brows='eyebrow001', lashes='eyelashes01',
    clothes=['male_casualsuit05'], shoes='shoes01', eyes='blue', textures={'short01': hair('short01', (196, 192, 186), 'walt')}, mustache=[0.62, 0.6, 0.57], mustacheW=0.022, mustacheL=0.65, headScale=1.32, browColor=[1.6, 1.55, 1.5]),
 'kid': lambda: dict(macro=dict(gender=1.0, age=0.2, muscle=0.45, weight=0.5, height=0.5, proportions=0.6, race=RACE(caucasian=1)),
    targets={**E2('scale-incr', 1.0), **E2('height2-incr', 0.4), **CK(0.4), 'head/head-round': 0.4}, skin='young_caucasian_male', hair='short02', brows='eyebrow009', lashes='eyelashes01',
    clothes=['male_casualsuit06'], shoes='shoes05', eyes='blue', textures={'short02': hair('short02', (150, 104, 56), 'kid'), 'male_casualsuit06': plain_tee('male_casualsuit06', (236, 176, 38), 'kid')}, headScale=1.2, noNormal=True, browColor=[0.8, 0.6, 0.42]),
 # a boat crew: orange work bibs over a navy shirt
 'guard': lambda: dict(macro=dict(gender=1.0, age=0.52, muscle=0.6, weight=0.52, height=0.52, proportions=0.65, race=RACE(caucasian=1)),
    targets={**E2('scale-incr', 1.3), **E2('height2-incr', 0.5), **CK(0.15), 'head/head-rectangular': 0.35}, skin='young_caucasian_male2', hair='short04', brows='eyebrow001', lashes='eyelashes01',
    clothes=['male_worksuit01'], shoes='shoes02', eyes='blue', textures={'short04': hair('short04', (74, 50, 34), 'guard'), 'male_worksuit01': bibs('male_worksuit01', (222, 92, 28), (34, 48, 84), 'guard')}, headScale=1.32, browColor=[0.45, 0.34, 0.26]),
 'guard2': lambda: dict(macro=dict(gender=1.0, age=0.55, muscle=0.6, weight=0.56, height=0.5, proportions=0.6, race=RACE(african=1)),
    targets={**E2('scale-incr', 1.3), **E2('height2-incr', 0.5), **CK(0.25)}, skin='young_african_male', hair='short04', brows='eyebrow001', lashes='eyelashes01',
    clothes=['male_worksuit01'], shoes='shoes02', eyes='brown', textures={'short04': hair('short04', (30, 25, 24), 'guard2'), 'male_worksuit01': bibs('male_worksuit01', (222, 92, 28), (34, 48, 84), 'guard2')}, headScale=1.32, browColor=[0.25, 0.2, 0.18]),
 # a 1960s Antarctic station: the doctor (white coat; operating in a white top) and two colleagues
 'doc': lambda: {**DOC(), 'clothes': ['male_casualsuit03'], 'shoes': 'shoes01', 'garment': dict(type='coat', color=[226, 229, 228], len=0.3), 'textures': {'male_casualsuit03': shirt('male_casualsuit03', (150, 178, 200), (62, 60, 66), 'doc'), 'short04': hair('short04', (58, 38, 26), 'doc')}},
 'docop': lambda: {**DOC(), 'clothes': ['male_casualsuit06'], 'shoes': 'shoes01', 'garment': dict(type='gown', color=[176, 196, 190], len=0.7), 'textures': {'male_casualsuit06': plain_tee('male_casualsuit06', (188, 198, 196), 'docop'), 'short04': hair('short04', (58, 38, 26), 'docop')}},
 'meteo': lambda: dict(macro=dict(gender=1.0, age=0.58, muscle=0.5, weight=0.6, height=0.5, proportions=0.55, race=RACE(caucasian=1)),
    targets={**E2('scale-incr', 1.3), **E2('height2-incr', 0.5), **CK(0.45), 'head/head-round': 0.4, 'nose/nose-scale-horiz-incr': 0.2}, skin='middleage_caucasian_male', hair='short04', brows='eyebrow001', lashes='eyelashes01',
    clothes=['male_casualsuit02'], shoes='shoes02', eyes='blue', textures={'male_casualsuit02': knit('male_casualsuit02', (168, 66, 40), 'meteo', (236, 224, 200), (70, 66, 60)), 'short04': hair('short04', (176, 128, 70), 'meteo')}, headScale=1.32, browColor=[0.85, 0.65, 0.45]),
 'parka': lambda: {**DOC(), 'skin': 'young_caucasian_male2', 'hair': 'short02', 'eyes': 'brown', 'clothes': ['male_casualsuit03'], 'shoes': 'shoes02', 'garment': dict(type='parka', color=[176, 96, 40], len=0.22, fur=[188, 160, 120]), 'textures': {'male_casualsuit03': shirt('male_casualsuit03', (90, 92, 98), (52, 54, 60), 'parka'), 'short02': hair('short02', (70, 48, 32), 'parka')}},
 'mech': lambda: dict(macro=dict(gender=1.0, age=0.62, muscle=0.62, weight=0.5, height=0.55, proportions=0.6, race=RACE(caucasian=0.75, asian=0.25)),
    targets={**E2('scale-incr', 1.25), **E2('height2-incr', 0.5), 'head/head-rectangular': 0.5}, skin='middleage_caucasian_male', hair='short01', brows='eyebrow005', lashes='eyelashes01',
    clothes=['male_worksuit01'], shoes='shoes02', eyes='brown', textures={'short01': hair('short01', (52, 44, 40), 'mech'), 'male_worksuit01': bibs('male_worksuit01', (70, 84, 66), (206, 190, 158), 'mech')}, mustache=[0.05, 0.04, 0.035], mustacheW=0.022, mustacheL=0.6, headScale=1.32, browColor=[0.3, 0.25, 0.22]),
 # a 1940s shipyard engineer (fictional) and his older boss, for reels/yamaguchi
 'yama': lambda: dict(macro=dict(gender=1.0, age=0.52, muscle=0.48, weight=0.42, height=0.48, proportions=0.6, race=RACE(asian=1)),
    targets={**E2('scale-incr', 1.4), **E2('height2-incr', 0.6), **CK(0.05), 'head/head-oval': 0.45, 'nose/nose-scale-horiz-incr': 0.1}, skin='young_asian_male', hair='short04', brows='eyebrow005', lashes='eyelashes01',
    clothes=['male_casualsuit03'], shoes='shoes01', eyes='brown', textures={'male_casualsuit03': shirt('male_casualsuit03', (228, 224, 212), (58, 56, 54), 'yama'), 'short04': hair('short04', (24, 20, 19), 'yama')}, headScale=1.33, browColor=[0.18, 0.15, 0.14]),
 'boss': lambda: dict(macro=dict(gender=1.0, age=0.72, muscle=0.45, weight=0.6, height=0.47, proportions=0.55, race=RACE(asian=1)),
    targets={**E2('scale-incr', 1.3), **E2('height2-incr', 0.5), **CK(0.35), 'head/head-round': 0.35}, skin='middleage_asian_male', hair='short01', brows='eyebrow001', lashes='eyelashes01',
    clothes=['toigo_male_suit_3'], shoes='shoes01', eyes='brown', textures={'toigo_male_suit_3': suit('toigo_male_suit_3', 'NewSuit3.png', (54, 58, 64), 'boss'), 'short01': hair('short01', (70, 66, 62), 'boss')}, mustache=[0.06, 0.05, 0.045], mustacheW=0.02, mustacheL=0.55, headScale=1.32, browColor=[0.3, 0.27, 0.25]),
 # 1925 Paris: the con man (charcoal suit, slick hair, thin mustache) and the scrap dealer he fooled, for reels/eiffel
 'lustig': lambda: dict(macro=dict(gender=1.0, age=0.55, muscle=0.5, weight=0.45, height=0.52, proportions=0.62, race=RACE(caucasian=1)),
    targets={**E2('scale-incr', 1.4), **E2('height2-incr', 0.6), **CK(0.1), 'head/head-oval': 0.5, 'nose/nose-scale-depth-incr': 0.1}, skin='young_caucasian_male2', hair='short04', brows='eyebrow005', lashes='eyelashes01',
    clothes=['toigo_male_suit_3'], shoes='shoes01', eyes='blue', textures={'toigo_male_suit_3': suit('toigo_male_suit_3', 'NewSuit3.png', (44, 46, 56), 'lustig'), 'short04': hair('short04', (32, 24, 20), 'lustig')}, headScale=1.33, browColor=[0.22, 0.18, 0.16]),
 'poisson': lambda: dict(macro=dict(gender=1.0, age=0.64, muscle=0.45, weight=0.7, height=0.48, proportions=0.55, race=RACE(caucasian=1)),
    targets={**E2('scale-incr', 1.3), **E2('height2-incr', 0.5), **CK(0.45), 'head/head-round': 0.45, 'nose/nose-scale-horiz-incr': 0.25}, skin='middleage_caucasian_male', hair='short01', brows='eyebrow001', lashes='eyelashes01',
    clothes=['toigo_male_suit_3'], shoes='shoes01', eyes='brown', textures={'toigo_male_suit_3': suit('toigo_male_suit_3', 'NewSuit3.png', (104, 78, 54), 'poisson'), 'short01': hair('short01', (92, 76, 64), 'poisson')}, mustache=[0.18, 0.14, 0.11], mustacheW=0.026, mustacheL=0.75, headScale=1.32, browColor=[0.5, 0.42, 0.36]),
 'dealer': lambda: dict(macro=dict(gender=1.0, age=0.72, muscle=0.42, weight=0.56, height=0.5, proportions=0.55, race=RACE(caucasian=1)),
    targets={**E2('scale-incr', 1.3), **E2('height2-incr', 0.55), **CK(0.3), 'head/head-rectangular': 0.35, 'nose/nose-scale-depth-incr': 0.2}, skin='old_caucasian_male', hair='short04', brows='eyebrow001', lashes='eyelashes01',
    clothes=['toigo_male_suit_3'], shoes='shoes01', eyes='blue', textures={'toigo_male_suit_3': suit('toigo_male_suit_3', 'NewSuit3.png', (78, 82, 90), 'dealer'), 'short04': hair('short04', (150, 146, 140), 'dealer')}, mustache=[0.5, 0.48, 0.45], mustacheW=0.024, mustacheL=0.7, headScale=1.32, browColor=[1.2, 1.15, 1.1]),
 # 1822 London and the Mosquito Coast: the con man in an open red officer's coat, a Scottish settler and his wife, for reels/poyais
 'macgregor': lambda: dict(macro=dict(gender=1.0, age=0.5, muscle=0.55, weight=0.45, height=0.55, proportions=0.65, race=RACE(caucasian=1)),
    targets={**E2('scale-incr', 1.4), **E2('height2-incr', 0.6), **CK(0.1), 'head/head-oval': 0.5, 'nose/nose-scale-depth-incr': 0.15}, skin='young_caucasian_male2', hair='short02', brows='eyebrow005', lashes='eyelashes01',
    clothes=['toigo_male_suit_3'], shoes='shoes01', eyes='blue', garment=dict(type='coat', color=[150, 30, 34], len=0.45), textures={'toigo_male_suit_3': suit('toigo_male_suit_3', 'NewSuit3.png', (30, 34, 52), 'macgregor'), 'short02': hair('short02', (70, 40, 24), 'macgregor')}, headScale=1.33, browColor=[0.35, 0.22, 0.15]),
 'settler': lambda: dict(macro=dict(gender=1.0, age=0.5, muscle=0.6, weight=0.5, height=0.55, proportions=0.6, race=RACE(caucasian=1)),
    targets={**E2('scale-incr', 1.3), **E2('height2-incr', 0.5), **CK(0.3), 'head/head-rectangular': 0.4}, skin='middleage_caucasian_male', hair='short04', brows='eyebrow001', lashes='eyelashes01',
    clothes=['male_worksuit01'], shoes='shoes02', eyes='blue', textures={'short04': hair('short04', (120, 70, 40), 'settler'), 'male_worksuit01': bibs('male_worksuit01', (92, 72, 52), (214, 204, 182), 'settler')}, mustache=[0.36, 0.2, 0.12], mustacheW=0.024, mustacheL=0.7, headScale=1.32, browColor=[0.5, 0.32, 0.2]),
 'wife': lambda: dict(macro=dict(gender=0.0, age=0.45, muscle=0.45, weight=0.48, height=0.48, proportions=0.7, race=RACE(caucasian=1)),
    targets={**E2('scale-incr', 1.35), **E2('height2-incr', 0.55), **CK(0.25), 'head/head-oval': 0.4}, skin='young_caucasian_female', hair='long01', brows='eyebrow009', lashes='eyelashes03',
    clothes=['female_elegantsuit01'], shoes='shoes04', eyes='blue', garment=dict(type='gown', color=[96, 110, 132], len=0.8), textures={'long01': hair('long01', (82, 56, 36), 'wife')}, headScale=1.32, browColor=[0.4, 0.3, 0.22]),
 # 2003 Utah canyon: the climber, for reels/ralston
 'aron': lambda: dict(macro=dict(gender=1.0, age=0.48, muscle=0.6, weight=0.42, height=0.55, proportions=0.65, race=RACE(caucasian=1)),
    targets={**E2('scale-incr', 1.4), **E2('height2-incr', 0.6), **CK(0.1), 'head/head-oval': 0.45}, skin='young_caucasian_male', hair='short02', brows='eyebrow005', lashes='eyelashes01',
    clothes=['male_casualsuit03'], shoes='shoes02', eyes='blue', textures={'short02': hair('short02', (88, 58, 36), 'aron')}, headScale=1.33, browColor=[0.4, 0.28, 0.2]),
}
for who in sys.argv[1:] or CAST:
    json.dump(CAST[who](), open(f'build/{who}.json', 'w'))
    r = subprocess.run([BLENDER, '-b', '-noaudio', '--python', 'build_person.py', '--', f'build/{who}.json', str(OUT / f'{who}.glb')], capture_output=True, text=True, encoding='utf8', errors='ignore')
    keep = [l for l in (r.stdout + r.stderr).splitlines() if l.startswith(('OK', 'MISSING', 'Traceback', 'NOSE')) or 'Error' in l]
    print(who, ' | '.join(keep[-4:])[:400])
