"""Write src/words.js from the voice's word timings, so characters can talk in sync: python wordsjs.py audio/vo.words.json"""
import json, sys
W = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'audio/vo.words.json', encoding='utf-8'))
rows = [[round(w['s'], 3), round(w['e'], 3), w['w']] for w in W]
open('src/words.js', 'w', encoding='utf-8').write('// word timings of the voiceover: [start, end, word] (made by wordsjs.py)\nexport const WORDS = ' + json.dumps(rows, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('src/words.js', len(rows), 'words')
