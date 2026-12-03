import sys,glob,subprocess
from PIL import Image
r=subprocess.run([sys.executable,'reel.py','stills','0.4,1.4,2.4,3.4,4.4,5.4'],capture_output=True,text=True)
if 'frames' not in r.stdout: print(r.stdout[-400:],r.stderr[-600:])
W=Image.new('RGB',(6*250,400))
for i in range(6):
    m=Image.open(f'stills/t_{i}.40.png').convert('RGB');w,h=m.size;m=m.crop((int(w*.02),int(h*.1),int(w*.98),int(h*.1+w*1.536))).resize((250,400));W.paste(m,(i*250,0))
W.save(sys.argv[1],quality=92)
