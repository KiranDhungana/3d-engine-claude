"""One small contact sheet from a folder of stills, so a whole round is checked in one picture.
python sheet.py stills [sheet.jpg] [columns=6] [tile width=216]"""
import sys, os, re
from PIL import Image
d = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(d, 'sheet.jpg')
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 6; w = int(sys.argv[4]) if len(sys.argv) > 4 else 216
num = lambda f: float(re.findall(r'[\d.]+', f.rsplit('.', 1)[0])[-1] or 0)
fs = sorted((f for f in os.listdir(d) if f.endswith('.png')), key=num)
ims = [Image.open(os.path.join(d, f)).convert('RGB') for f in fs]
h = round(w * ims[0].height / ims[0].width); rows = -(-len(ims) // cols)
sheet = Image.new('RGB', (w * min(cols, len(ims)), h * rows))
for i, im in enumerate(ims): sheet.paste(im.resize((w, h), Image.LANCZOS), ((i % cols) * w, (i // cols) * h))
sheet.save(out, quality=85); print(out, len(ims), 'stills')
