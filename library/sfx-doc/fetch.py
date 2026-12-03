"""Documentary sound library for zach-d-films landscape videos: Mixkit sound effects (Mixkit Sound Effects Free License:
commercial and YouTube use, no attribution; do not redistribute the files on their own). One folder per sound name.
    python fetch.py            downloads what is missing and rewrites SOURCES.txt"""
import json, os, time, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
SET = {
 'sea': [1189, 1190, 1206, 1196], 'harbor': [1208, 1185, 1188], 'stormy_sea': [1199, 1197, 1194], 'ship_creak': [1187, 3076, 3074], 'rowing': [1182],
 'rain': [1247, 1249, 1262], 'jungle_rain': [2415, 2431, 2392, 1255, 1260], 'thunder': [1297, 1301, 1296, 1298], 'jungle': [2434, 2451, 325, 2420],
 'jungle_night': [2414, 2416], 'river': [2454, 2450], 'wind_bed': [2658, 1173, 1172], 'forest': [1220, 1227], 'birds_morning': [2472], 'desert': [2495],
 'underwater': [1209, 1178], 'crowd_murmur': [444, 364], 'office_ambience': [447], 'whisper_crowd': [455], 'angry_crowd': [458], 'applause': [485, 476],
 'reporters': [432], 'room_tone': [3080, 3081], 'clock_old': [1072, 1070], 'clock_gong': [1071, 1066], 'church_bell': [623, 587], 'campfire': [1330, 1736],
 'footsteps': [1269, 533, 537, 532], 'floor_creak': [337], 'door_creak': [195, 189], 'knock': [197], 'prison_door': [201], 'paper': [2379, 2385, 1530],
 'page_turn': [1101, 1103, 1097], 'signing': [2368, 2370], 'cough': [2221, 2219, 2218, 2225], 'horse_trot': [81, 78], 'cinematic_hit': [549, 563, 2917, 780, 2916],
 'boom': [2908, 2901, 788], 'swell': [786, 678, 2914], 'heartbeat_slow': [497], 'tension_bed': [2510], 'whoosh_doc': [1492, 1481, 1468, 1474], 'stutter': [787],
 'typewriter': [1372, 1368, 1365], 'projector': [1441, 1443, 1444], 'reel_rewind': [1095], 'shutter': [1438, 1440, 1430], 'ui_click': [2568, 2573, 2577],
 'ui_zoom': [2618, 2619, 2621], 'data_hum': [2133], 'glass_clink': [2836, 154], 'sip': [153], 'water_pour': [1324], 'war_drums': [2780, 2784], 'march': [630, 461],
 'distant_explosions': [2786, 1696, 1690], 'explosion': [2809, 2777], 'war_horn': [2785], 'steam_train': [1630, 1628], 'old_plane': [1586, 1590], 'old_car': [1536],
 'siren_old': [1651], 'ambulance': [1640], 'police_siren': [1641], 'telephone': [1350], 'city_day': [2505, 361], 'city_night': [2678],
}
T = {}
for items in json.load(open(os.path.join(HERE, 'mixkit_titles.json'))).values():
    for i, t, d in items: T[int(i)] = t
lines = ['Sound files and licences (keep this file). Mixkit Sound Effects Free License: https://mixkit.co/license/#sfxFree', '(commercial + YouTube OK, no attribution; do not redistribute standalone)', '']
got = 0
for name, ids in SET.items():
    d = os.path.join(HERE, name); os.makedirs(d, exist_ok=True)
    for i in ids:
        f = os.path.join(d, f'mixkit-{i}.mp3'); url = f'https://assets.mixkit.co/active_storage/sfx/{i}/{i}-preview.mp3'
        if not os.path.exists(f):
            try: data = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read(); open(f, 'wb').write(data); got += 1; time.sleep(0.3)
            except Exception as e: print('FAILED', name, i, e); continue
        lines.append(f'{name}/mixkit-{i}.mp3  <-  Mixkit #{i} "{T.get(i, "?")}"  {url}')
open(os.path.join(HERE, 'SOURCES.txt'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
print(f'{got} downloaded, {len(lines) - 3} in the library, {len(SET)} sound names')
