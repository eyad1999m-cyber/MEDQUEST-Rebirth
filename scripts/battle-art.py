# Usage: python3 scripts/battle-art.py "<owner's mini boss mode folder>" public/battle  (needs Pillow, NumPy)
# Keys out the flat magenta background with soft edges (glows and sparkles keep their fade), crops every
# frame of one character to the same box so the feet stay on one line, and writes one horizontal webp strip
# per animation.
import sys,numpy as np
from pathlib import Path
from PIL import Image
src,out=Path(sys.argv[1]),Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
M=np.array([255,0,255],float)
def key(path):
  a=np.array(Image.open(path).convert('RGB')).astype(float)
  excess=np.minimum(a[...,0],a[...,2])-a[...,1]  # how magenta a pixel is: 255 on the backdrop, low on art
  alpha=np.clip((200-excess)/140,0,1)
  # un-mix the magenta from semi-transparent edge pixels
  rgb=np.where(alpha[...,None]>0,(a-(1-alpha[...,None])*M)/np.maximum(alpha[...,None],1e-3),0)
  return np.dstack([np.clip(rgb,0,255),alpha*255]).astype(np.uint8)
# character -> animation -> frame files, in play order
sets={
 'staph':{'idle':['staph smile/1.jpeg','staph smile/idle 2.jpeg','staph smile/idle 3.jpeg','staph smile/idle 4.jpeg'],
  'attack':[f'staph smile/attack {i}.jpeg' for i in range(1,5)],
  'hit':['staph smile/hit 1.jpeg','staph smile/hit 2.jpeg'],
  'defeat':['staph smile/defeat1.jpeg','staph smile/defeat2.jpeg','staph smile/defeat 3.jpeg','staph smile/defeat 4.jpeg']},
 'staph-projectile':{'spin':['staph smile/projectile.png1.jpeg']+[f'staph smile/projectile.png {i}.jpeg' for i in (2,3,4)]},
 'doctor':{'idle':['student animation/doctor-battle-idle 1.jpeg']+[f'student animation/doctor-battle-idle{i}.jpeg' for i in (2,3,4)],
  'attack':[f'student animation/doctor-battle-attack.{i}.jpeg' for i in range(1,5)],
  'hurt':[f'student animation/doctor-battle-hurt.png {i}.jpeg' for i in (1,2)],
  'win':[f'student animation/doctor-battle-win{i}.jpeg' for i in range(1,5)]},
 'pen-bolt':{'fly':['student weapon/hit 1.jpeg','student weapon/hi2.jpeg','student weapon/hit 3.jpeg','student weapon/hit4.jpeg']},
}
H={'staph':360,'staph-projectile':120,'doctor':420,'pen-bolt':120}  # strip heights in px
for who,anims in sets.items():
  frames={k:[key(src/f) for f in fs] for k,fs in anims.items()}
  # one crop box for every frame of this character, so animations swap without jumping
  m=np.any([f[...,3]>20 for fs in frames.values() for f in fs],axis=0)
  ys,xs=np.where(m);y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
  h=H[who];w=round((x1-x0)*h/(y1-y0))
  for k,fs in frames.items():
    strip=Image.new('RGBA',(w*len(fs),h))
    for i,f in enumerate(fs):strip.paste(Image.fromarray(f[y0:y1,x0:x1]).resize((w,h),Image.LANCZOS),(i*w,0))
    name=f'{who}.webp' if len(anims)==1 else f'{who}-{k}.webp'
    strip.save(out/name,quality=88,method=6)
    print(name,strip.size,len(fs))
Image.open(src/'staph smile/background.jpeg').convert('RGB').save(out/'bg-staph.webp',quality=82,method=6)
print('bg-staph.webp')
