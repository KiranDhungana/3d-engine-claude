import sys, subprocess
from PIL import Image
g=int(sys.argv[1]); ts=[float(x) for x in sys.argv[2].split(',')]
subprocess.run([sys.executable,'reel.py','stills',','.join(f'{g*3+t:.2f}' for t in ts)],capture_output=True)
b=Image.new('RGB',(len(ts)*480,853))
for i,t in enumerate(ts): b.paste(Image.open(f'stills/t_{g*3+t:.2f}.png').convert('RGB').resize((480,853)),(i*480,0))
b.save(f'strip{g}.jpg',quality=85)
