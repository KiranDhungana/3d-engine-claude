import sys,glob,os,subprocess,shutil
from PIL import Image
E='/what-if-animation/.claude/skills/zach-d-films/engine/src/'
for f in ('person.js','skin.js'): shutil.copy('D:'+E+f,'src/'+f)
r=subprocess.run([sys.executable,'reel.py','stills','0.6,2.6,4.6,6.6,8.6,10.6'],capture_output=True,text=True); print((r.stdout+r.stderr)[-500:])
fs=sorted(glob.glob('stills/t_*.png'),key=lambda f:float(os.path.basename(f)[2:-4])); W=Image.new('RGB',(990,880))
for i,f in enumerate(fs):
    m=Image.open(f).convert('RGB');w,h=m.size;m=m.crop((0,int(h*.2),w,int(h*.2+w*4/3))).resize((330,440));W.paste(m,((i%3)*330,(i//3)*440))
W.save(sys.argv[1],quality=92)
