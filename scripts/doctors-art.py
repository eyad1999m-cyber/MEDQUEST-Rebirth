# Usage: python3 scripts/doctors-art.py <map> <female> <nurses> <flags> <male> <ship>   (owner art -> public/arena/doctors.webp)
# Also leaves the keyed cut-outs in /tmp/doctors for the logo.
import sys,numpy as np
from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter
M=np.array([255,0,255],float)
def key(path):
  a=np.array(Image.open(path).convert('RGB')).astype(float)
  al=np.clip((225-(np.minimum(a[...,0],a[...,2])-a[...,1]))/165,0,1);al[al<.1]=0
  rgb=np.where(al[...,None]>0,(a-(1-al[...,None])*M)/np.maximum(al[...,None],1e-3),0)
  return Image.fromarray(np.dstack([np.clip(rgb,0,255),al*255]).astype(np.uint8))
def trim(im):return im.crop(im.getchannel('A').point(lambda v:255 if v>40 else 0).getbbox())
def split(im,n):  # cut in the emptiest column near each boundary, so neighbours don't leave slivers
  col=(np.array(im.getchannel('A'))>40).sum(0);step=im.width/n;r=int(step*.18)
  xs=[0]+[int(i*step)-r+int(np.argmin(col[int(i*step)-r:int(i*step)+r])) for i in range(1,n)]+[im.width]
  return [trim(im.crop((xs[i],0,xs[i+1],im.height))) for i in range(n)]
world,female,nurses,flags,male,ship=sys.argv[1:7]
female,male,ship=trim(key(female)),trim(key(male)),trim(key(ship))
nurses,flags=split(key(nurses),4),split(key(flags),4)
W,H=1600,760
m=Image.open(world).convert('RGBA');s=max(W/m.width,H/m.height);m=m.resize((round(m.width*s),round(m.height*s)),Image.LANCZOS)
out=m.crop(((m.width-W)//2,0,(m.width-W)//2+W,H))
shade=np.zeros((H,W,4),np.uint8);shade[...,:3]=(6,12,28)
y=np.linspace(0,1,H)[:,None];shade[...,3]=(np.clip((.42-y)/.42,0,1)*170+np.clip((y-.62)/.38,0,1)*190+20).astype(np.uint8)
out.alpha_composite(Image.fromarray(shade))
def put(im,cx,base,h,shadow=True):
  im=im.resize((round(im.width*h/im.height),h),Image.LANCZOS)
  if shadow:
    sh=Image.new('RGBA',out.size);ImageDraw.Draw(sh).ellipse((cx-im.width*.42,base-h*.035,cx+im.width*.42,base+h*.035),fill=(0,0,0,130));out.alpha_composite(sh.filter(ImageFilter.GaussianBlur(5)))
  out.alpha_composite(im,(round(cx-im.width/2),base-h))
for f,(x,yy) in zip(flags,((150,285),(470,330),(1120,320),(1450,290))):put(f,x,yy,105)
put(ship,250,735,400,False)
put(nurses[0],560,720,340);put(nurses[1],1080,720,320);put(nurses[2],1265,735,320);put(nurses[3],1450,735,320)
put(female,725,748,420);put(male,915,748,420)
Path('public/arena').mkdir(parents=True,exist_ok=True);out.convert('RGB').save('public/arena/doctors.webp',quality=84,method=6)
T=Path('/tmp/doctors');T.mkdir(exist_ok=True)
male.crop((0,0,male.width,round(male.height*.155))).save(T/'hat.png');flags[0].save(T/'red.png');flags[1].save(T/'blue.png')
