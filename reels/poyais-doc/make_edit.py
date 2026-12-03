"""The Poyais documentary edit in one table -> src/shots.js (archive, diagrams, cards, Blender stand-ins) and blender/shots.py.
Times come from plan.md (the voice); chapter cards sit in the 3 s silences before each chapter.   python make_edit.py"""
import json, re
T = {m[0]: (float(m[1]), float(m[2])) for m in re.findall(r'^(s\d+)\s+\w+\s+([\d.]+)-\s*([\d.]+)', open('plan.md', encoding='utf-8').read(), re.M)}
P = [p['start'] for p in json.load(open('audio/parts.json'))][1:]
CH = [c['title'].split(': ', 1) for c in json.load(open('chapters.json'))]
CARDS = [(round(p - 3.0, 2), min(a for a, _ in T.values() if a > p - 1.0), *CH[k]) for k, p in enumerate(P)]

# ---- archive: (file, options as JS) ----
WAT, REY, BR, DOL, STK = "macgregor_watson.jpg", "macgregor_reynolds.jpg", "black_river_1822.png", "poyais_dollar.png", "stock_1827.jpg"
C_WAT = "George Watson, portrait of Gregor MacGregor, c. 1804"; C_REY = "S. W. Reynolds, engraving of Gregor MacGregor, 1820s"
C_BR = "‘Port of Black River, Poyais’, from the 1822 guidebook"; C_DOL = "Bank of Poyais one-dollar note, 1820s"; C_STK = "Poyaisian stock certificate, 1827"
C_SK = "Sketch of the Mosquito Shore (1822), Internet Archive"; C_HA = "James Hastie, Narrative of a Voyage... Kennersley Castle (1823)"
A = {
 's2': (DOL, f"move: 'push', focus: [0.55, 0.4], look: 'document', print: true, marks: [{{ at: 2.2, box: [0.70, 0.04, 0.98, 0.26], kind: 'circle' }}], credit: '{C_DOL}'"),
 's3': (STK, f"move: 'down', look: 'sepia', credit: '{C_STK}'"),
 's8': (WAT, f"move: 'push', focus: [0.45, 0.3], look: 'sepia', credit: '{C_WAT}'"),
 's11': (REY, f"move: 'push', focus: [0.5, 0.3], look: 'bw', credit: '{C_REY}'"),
 's12': (BR, f"move: 'pull', focus: [0.5, 0.55], look: 'sepia', credit: '{C_BR}'"),
 's14': ('sketch1822_p29.jpg', f"look: 'document', print: true, path: [[0.5, 0.3, 1.6, 0], [0.5, 0.55, 2.0, 4.5]], credit: '{C_SK}'"),
 's15': ('sketch1822_p81.jpg', f"look: 'document', print: true, path: [[0.5, 0.2, 1.6, 0], [0.5, 0.45, 2.0, 6.5]], credit: '{C_SK}'"),
 's17': ('sketch1822_p8.jpg', f"look: 'document', print: true, path: [[0.5, 0.35, 1.3, 0], [0.5, 0.18, 1.9, 3.0], [0.5, 0.2, 2.0, 6.6]], marks: [{{ at: 3.6, box: [0.14, 0.1, 0.86, 0.2], kind: 'highlight' }}], credit: '{C_SK}'"),
 's22': ('map.png', "move: 'push', focus: [0.5, 0.4], look: 'sepia', credit: 'The territory as MacGregor drew it (reconstruction)'"),
 's23': (DOL, f"move: 'left', look: 'document', print: true, credit: '{C_DOL}'"),
 's24': (BR, f"move: 'push', focus: [0.55, 0.58], look: 'sepia', marks: [{{ at: 3.0, box: [0.38, 0.5, 0.75, 0.68], kind: 'spot' }}], credit: '{C_BR}'"),
 's28': (STK, f"look: 'document', print: true, path: [[0.5, 0.25, 1.4, 0], [0.5, 0.6, 1.6, 4.6]], credit: '{C_STK}'"),
 's32': (STK, f"move: 'push', focus: [0.5, 0.3], look: 'sepia', credit: '{C_STK}'"),
 's36': (DOL, f"move: 'push', focus: [0.3, 0.3], look: 'document', print: true, marks: [{{ at: 2.0, box: [0.03, 0.04, 0.4, 0.3], kind: 'circle' }}], credit: '{C_DOL}'"),
 's41': ('hastie1823_p6.jpg', f"look: 'document', print: true, path: [[0.5, 0.3, 1.4, 0], [0.5, 0.25, 1.9, 3.5], [0.5, 0.25, 1.9, 8.5]], marks: [{{ at: 2.6, box: [0.12, 0.16, 0.88, 0.3], kind: 'highlight' }}], credit: '{C_HA}'"),
 's48': ('hastie1823_p13.jpg', f"look: 'document', print: true, path: [[0.5, 0.25, 1.5, 0], [0.5, 0.28, 2.0, 3.0], [0.5, 0.32, 2.0, 6.8]], marks: [{{ at: 2.8, box: [0.08, 0.15, 0.95, 0.3], kind: 'spot' }}], credit: '{C_HA}'"),
 's54': ('hastie1823_p23.jpg', f"look: 'document', print: true, path: [[0.5, 0.3, 1.5, 0], [0.5, 0.45, 1.9, 5.5]], credit: '{C_HA}'"),
 's58': ('hastie1823_p24.jpg', f"look: 'document', print: true, path: [[0.5, 0.2, 1.5, 0], [0.5, 0.6, 1.9, 10]], credit: '{C_HA}'"),
 's61': ('hastie1823_p8.jpg', f"look: 'document', print: true, path: [[0.5, 0.3, 1.4, 0], [0.5, 0.4, 1.9, 3.0], [0.5, 0.45, 1.9, 7.6]], marks: [{{ at: 3.2, box: [0.1, 0.33, 0.92, 0.5], kind: 'highlight' }}], credit: '{C_HA}'"),
 's64': (REY, f"move: 'pull', focus: [0.5, 0.3], look: 'bw', credit: '{C_REY}'"),
 's68': ('sketch1822_p30.jpg', f"look: 'document', print: true, path: [[0.5, 0.3, 1.5, 0], [0.5, 0.5, 1.8, 4.4]], credit: '{C_SK}'"),
 's69': (BR, f"move: 'push', focus: [0.55, 0.58], look: 'sepia', marks: [{{ at: 2.5, box: [0.38, 0.5, 0.75, 0.68], kind: 'spot' }}], credit: '{C_BR}'"),
 's74': ('sketch1822_p8.jpg', f"move: 'push', focus: [0.5, 0.2], look: 'document', print: true, credit: '{C_SK}'"),
 's76': (WAT, f"move: 'push', focus: [0.45, 0.28], look: 'sepia', credit: '{C_WAT}'"),
}
# ---- diagrams: (title, nodes, links, focus) as JS ----
N = lambda i, l, s, at, t, img=None, col=None: "{ id: '%s', label: '%s', sub: '%s', at: [%s, %s], t: %s%s%s }" % (i, l, s, at[0], at[1], t, f", img: ARC['{img}']" if img else '', f", color: '{col}'" if col else '')
L = lambda f, t_, t, lab='', flow=False, col=None, dashed=False: "{ from: '%s', to: '%s', t: %s%s%s%s%s }" % (f, t_, t, f", label: '{lab}'" if lab else '', ', flow: true' if flow else '', f", color: '{col}'" if col else '', ', dashed: true' if dashed else '')
RED, GOLD = '#ff4d4d', '#ffc04d'
D = {
 's18': ("LONDON, 1822", [N('inv', 'LONDON INVESTORS', 'looking for high returns', (0.5, 0.25), 0.3), N('sa', 'NEW NATIONS’ BONDS', 'Colombia, Chile, Peru', (0.28, 0.68), 1.6, col=GOLD), N('poy', 'POYAIS', 'His Highness the Cazique', (0.72, 0.68), 3.2, WAT, GOLD)],
         [L('inv', 'sa', 1.3, 'lent', True), L('inv', 'poy', 2.9, 'next?', True, dashed=True)], "[[4.4, 'poy', 1.5]]"),
 's27': ("TWO WAYS TO BUY IN", [N('mac', 'GREGOR MACGREGOR', '"Cazique of Poyais"', (0.5, 0.25), 0.2, WAT), N('bond', 'INVESTORS', 'bought government bonds', (0.27, 0.7), 1.4, STK, GOLD), N('land', 'SETTLERS', 'bought land to live on', (0.73, 0.7), 2.6, DOL, GOLD)],
         [L('mac', 'bond', 1.1, flow=True), L('mac', 'land', 2.3, flow=True)], "[[3.6, 'land', 1.5]]"),
 's30': ("WHERE THE MONEY WENT", [N('people', 'BUYERS', 'savings, homes, farms', (0.22, 0.5), 0.2), N('poy', 'POYAIS', 'land · bonds · banknotes', (0.5, 0.5), 1.2, DOL, GOLD), N('mac', 'MACGREGOR', 'and his agents', (0.78, 0.5), 2.2, WAT)],
         [L('people', 'poy', 0.8, '£', True), L('poy', 'mac', 1.9, '£', True)], "[]"),
 's33': ("THE POYAIS LOAN", [N('loan', 'POYAIS GOVERNMENT LOAN', 'London, October 1822', (0.5, 0.25), 0.2, STK, GOLD), N('face', '£200,000', 'face value', (0.3, 0.7), 1.8, col=GOLD), N('who', 'BRITISH INVESTORS', 'bought the bonds', (0.7, 0.7), 3.2)],
         [L('loan', 'face', 1.5), L('who', 'loan', 2.9, 'paid', True)], "[[2.0, 'face', 1.6], [5.5, null, 1]]"),
 's62': ("WHAT WAS REALLY THERE", [N('poy', 'POYAIS', 'as advertised', (0.5, 0.22), 0.2, BR, GOLD), N('cap', 'ST. JOSEPH', 'a capital that never existed', (0.2, 0.7), 1.2, col=RED), N('bond', 'THE BONDS', 'worthless', (0.5, 0.72), 2.4, col=RED), N('cash', 'THE BANKNOTES', 'no value anywhere', (0.8, 0.7), 3.6, col=RED)],
         [L('poy', 'cap', 1.0, col=RED, dashed=True), L('poy', 'bond', 2.2, col=RED, dashed=True), L('poy', 'cash', 3.4, col=RED, dashed=True)], "[]"),
 's66': ("WHAT HAPPENED TO MACGREGOR", [N('lon', 'LONDON', '1822 · the loan and the ships', (0.14, 0.5), 0.2, STK), N('par', 'PARIS', '1825 · a new Poyais company', (0.38, 0.5), 2.0), N('tri', 'TRIAL', '1826 · acquitted', (0.62, 0.5), 4.0, col=GOLD), N('car', 'CARACAS', 'died there, 1845', (0.86, 0.5), 6.4, REY)],
         [L('lon', 'par', 1.7), L('par', 'tri', 3.7), L('tri', 'car', 6.0)], "[[7.0, 'car', 1.4]]"),
 's73': ("HOW THE SCHEME WORKED", [N('mac', 'MACGREGOR', 'a title, a map, a book', (0.5, 0.22), 0.2, WAT), N('inv', 'INVESTORS', 'promised high returns', (0.2, 0.72), 1.2, STK, GOLD), N('fam', 'FAMILIES', 'promised land and a new life', (0.5, 0.75), 2.4, DOL, GOLD), N('look', 'LOOKING REAL', 'banknotes, an army, a capital', (0.8, 0.72), 3.6, BR)],
         [L('mac', 'inv', 1.0, flow=True), L('mac', 'fam', 2.2, flow=True), L('mac', 'look', 3.4)], "[]"),
}
# ---- Blender shots: set, who, pose/cam/sound/options ----
MAC_DESK = "set='study', who='macgregor', pose='seated', cam='face', sound='clock_old', papers=PAPERS"
HALL = "set='hall', who=[('macgregor', 'standing'), ('dealer', 'seated'), ('poisson', 'seated'), ('walt', 'seated'), ('lustig', 'seated')], wall='archive/map.png', sound='crowd_murmur'"
FAM_DOCK = "set='dock', who=[('settler', 'standing'), ('wife', 'standing'), ('kid', 'standing')], sound='harbor'"
DECK = "set='deck', who=[('settler', 'standing'), ('wife', 'standing'), ('kid', 'standing')], time='golden', sound='sea+ship_creak'"
COAST0 = "set='coast', time='overcast', sound='sea+wind_bed'"
COAST = "set='coast', who=[('settler', 'standing'), ('wife', 'standing')], time='overcast', sound='sea+wind_bed'"
CAMP = "set='coast', who=[('settler', 'standing'), ('wife', 'standing')], time='overcast', camp=True, sound='jungle_rain'"
B = {
 's1': MAC_DESK, 's4': COAST0 + ", cam='wide'", 's5': FAM_DOCK + ", cam='wide'", 's6': COAST + ", cam='wide'", 's7': CAMP + ", cam='face', clip='Idle_No_Loop'",
 's9': MAC_DESK + ", t0=3.0", 's10': "set='dock', who='macgregor', cam='face', sound='harbor'", 's13': HALL + ", cam='face'", 's16': MAC_DESK + ", t0=6.0",
 's19': HALL + ", cam='wide'", 's20': MAC_DESK + ", t0=9.0", 's21': MAC_DESK.replace("cam='face'", "cam='table'"), 's25': HALL + ", cam='face', t0=6.0", 's26': HALL + ", cam='wide', t0=4.0",
 's29': MAC_DESK.replace("cam='face'", "cam='table'") + ", t0=5.0", 's31': MAC_DESK + ", t0=12.0", 's34': FAM_DOCK + ", cam='wide', t0=3.0", 's35': FAM_DOCK + ", cam='face'",
 's37': "set='sea', time='golden', cam='wide', sound='sea'", 's38': DECK + ", cam='wide'", 's39': "set='sea', time='golden', cam='wide', sound='sea', t0=2.0", 's40': DECK + ", cam='face'",
 's42': DECK + ", cam='wide', t0=3.0", 's43': DECK + ", cam='wide', t0=5.0", 's44': "set='sea', time='golden', cam='wide', sound='sea', t0=5.0",
 's45': COAST0 + ", cam='wide'", 's46': COAST0 + ", cam='wide', t0=3.0", 's47': COAST + ", cam='face', clip='Idle_No_Loop'",
 's49': CAMP + ", cam='face', t0=2.0", 's50': CAMP + ", cam='wide'", 's51': COAST0 + ", cam='wide', t0=6.0", 's52': CAMP + ", cam='wide', t0=8.0", 's53': CAMP + ", cam='face', t0=4.0",
 's55': CAMP + ", cam='wide', t0=5.0", 's56': "set='coast', who=[('settler', 'standing', 'Fixing_Kneeling')], time='overcast', camp=True, cam='wide', sound='jungle_rain'",
 's57': "set='sea', time='overcast', cam='wide', sound='stormy_sea'", 's59': COAST0 + ", cam='wide', t0=8.0", 's60': MAC_DESK + ", t0=15.0", 's63': MAC_DESK + ", t0=18.0",
 's65': COAST0 + ", camp=True, cam='wide'", 's67': "set='bedroom', cam='wide', sound='clock_old'", 's70': "set='sea', time='overcast', cam='wide', sound='sea', t0=8.0",
 's71': HALL + ", cam='wide', t0=8.0", 's72': FAM_DOCK + ", cam='face', t0=5.0", 's75': COAST0 + ", camp=True, cam='wide', t0=3.0", 's77': MAC_DESK + ", t0=21.0",
}
TAGS = [[T['s10'][0] + 0.3, T['s10'][0] + 4.8, '1822', 'London'], [T['s39'][0] + 0.3, T['s39'][0] + 5.0, 'September 1822', 'The Honduras Packet sails for Poyais'],
        [T['s57'][0] + 0.3, T['s57'][0] + 5.0, '1823', 'Rescue from British Honduras'], [T['s64'][0] + 0.3, T['s64'][0] + 5.0, '1825', 'Paris'], [T['s67'][0] + 0.3, T['s67'][0] + 5.0, '1845', 'Caracas, Venezuela']]

cut = lambda a, b: (a, min([b] + [c[0] for c in CARDS if a < c[0] < b]))
js, py, used = [], [], []
for sid, (a, b) in T.items():
    a, b = cut(a, b)
    if sid in A:
        f, o = A[sid]; used.append(f); js.append(f"  {{ start: {a}, end: {b}, build: ({{ makeStage, W, H }}) => archive({{ makeStage, W, H }}, ARC['{f}'], {{ dur: {round(b - a, 2)}, {o} }}) }},")
    elif sid in D:
        ti, nodes, links, focus = D[sid]
        js.append(f"  {{ start: {a}, end: {b}, build: ({{ makeStage, W, H }}) => diagram({{ makeStage, W, H }}, {{ dur: {round(b - a, 2)}, title: '{ti}', nodes: [{', '.join(nodes)}], links: [{', '.join(links)}], focus: {focus} }}) }},")
    else:
        js.append(f"  {{ start: {a}, end: {b}, blender: '{sid}', build: blenderSlot }},")
        py.append(f"    shot('{sid}', {a}, {b}, {B[sid]}),")
for a, b, top, title in CARDS:
    js.append(f"  {{ start: {a}, end: {b}, card: '{top}', build: ({{ makeStage, W, H }}) => card({{ makeStage, W, H }}, '{top}', \"{title}\", {round(b - a, 2)}) }},")
js.sort(key=lambda l: float(re.search(r'start: ([\d.]+)', l).group(1)))
imgs = sorted(set(used + [WAT, REY, BR, DOL, STK]))
dur = json.load(open('audio/lines.json'))[-1]; dur = round(dur['start'] + dur['dur'] + 0.6, 2)
open('src/shots.js', 'w', encoding='utf-8').write(f"""import {{ loadArchive, archive, blenderSlot }} from './archive.js';
import {{ diagram }} from './diagram.js';
import {{ card }} from './card.js';
// The Poyais documentary (generated by make_edit.py from its table; edit the table, not this file).
const ARC = await loadArchive({json.dumps(imgs)});
export const DURATION = {dur};
export const CAPTIONS = [];
export const FADES = [];
export const TAGS = {json.dumps([[round(x, 2) if isinstance(x, float) else x for x in t] for t in TAGS])};
export const SHOTS = [
{chr(10).join(js)}
];
""")
open('blender/shots.py', 'w', encoding='utf-8').write("""from sets import shot
# The Poyais documentary's Blender shots (generated by make_edit.py).
PAPERS = [('archive/black_river_1822.png', 0.5, -0.1, -0.12, 0.06), ('archive/map.png', 0.62, 0.25, 0.18, -0.12)] + [('archive/poyais_dollar.png', 0.22, 0.42 + i * 0.002, -0.3 + i * 0.001, -0.35 + i * 0.03) for i in range(6)]
SHOTS = [
""" + '\n'.join(py) + '\n]\n')
print(f'{len(js)} shots: {len(A)} archive, {len(D)} diagrams, {len(CARDS)} cards, {len(py)} Blender; {len(TAGS)} tags; duration {dur} s')
