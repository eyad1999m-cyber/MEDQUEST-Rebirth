# Usage: python3 scripts/monster-art.py <folder with <id>/{idle,attack,hit,defeat,projectile,bg}.png> public/battle <id>...
# Each animation is one image holding its frames side by side; frames are scaled to one size, keyed out of the
# magenta backdrop (like battle-art.py) and cropped to one shared box so the feet stay on one line.
import sys,numpy as np
from pathlib import Path
from PIL import Image
src,out=Path(sys.argv[1]),Path(sys.argv[2])
M=np.array([255,0,255],float)
def key(img):
  a=np.array(img).astype(float)
  excess=np.minimum(a[...,0],a[...,2])-a[...,1]
  alpha=np.clip((200-excess)/140,0,1)
  rgb=np.where(alpha[...,None]>0,(a-(1-alpha[...,None])*M)/np.maximum(alpha[...,None],1e-3),0)
  return np.dstack([np.clip(rgb,0,255),alpha*255]).astype(np.uint8)
def frames(path,n):
  im=Image.open(path).convert('RGB');w=im.width/n
  return [key(im.crop((round(i*w),0,round((i+1)*w),im.height)).resize((500,500),Image.LANCZOS)) for i in range(n)]
def strip(fs,box,w,h,path):
  y0,y1,x0,x1=box;s=Image.new('RGBA',(w*len(fs),h))
  for i,f in enumerate(fs):s.paste(Image.fromarray(f[y0:y1,x0:x1]).resize((w,h),Image.LANCZOS),(i*w,0))
  s.save(path,quality=88,method=6);print(path.name,s.size,len(fs))
def box(fs):
  ys,xs=np.where(np.any([f[...,3]>20 for f in fs],axis=0));return ys.min(),ys.max()+1,xs.min(),xs.max()+1
for who in sys.argv[3:]:
  anims={k:frames(src/who/f'{k}.png',n) for k,n in (('idle',4),('attack',4),('hit',2),('defeat',4))}
  b=box([f for fs in anims.values() for f in fs]);w=round((b[3]-b[2])*360/(b[1]-b[0]))
  for k,fs in anims.items():strip(fs,b,w,360,out/f'{who}-{k}.webp')
  p=frames(src/who/'projectile.png',4);pb=box(p);side=max(pb[1]-pb[0],pb[3]-pb[2])
  cy,cx=(pb[0]+pb[1])//2,(pb[2]+pb[3])//2;y0,x0=max(0,cy-side//2),max(0,cx-side//2)
  strip(p,(y0,y0+side,x0,x0+side),120,120,out/f'{who}-projectile.webp')
  Image.open(src/who/'bg.png').convert('RGB').resize((1344,756),Image.LANCZOS).save(out/f'bg-{who}.webp',quality=82,method=6)
