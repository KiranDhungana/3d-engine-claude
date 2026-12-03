import sys,subprocess
from PIL import Image
n=18; T=','.join('%d.4'%i for i in range(n)); r=subprocess.run([sys.executable,'reel.py','stills',T],capture_output=True,text=True)
if 'frames' not in r.stdout: print(r.stdout[-300:],r.stderr[-700:])
W=Image.new('RGB',(6*200,3*200))
for i in range(n):
    m=Image.open(f'stills/t_{i}.40.png').convert('RGB');w,h=m.size;m=m.crop((0,int(h/2-w/2),w,int(h/2+w/2))).resize((200,200));W.paste(m,((i%6)*200,(i//6)*200))
W.save(sys.argv[1],quality=92)
