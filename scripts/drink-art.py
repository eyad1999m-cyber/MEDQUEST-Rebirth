# Usage: python3 scripts/drink-art.py "<owner's skins idea\drinks folder>" public/drinks  (needs Pillow, NumPy)
# Keys out the magenta background (same soft key as battle-art.py) and writes one square 320 px webp per drink.
import sys,numpy as np
from pathlib import Path
from PIL import Image
src,out=Path(sys.argv[1]),Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
M=np.array([255,0,255],float)
def key(path):
  a=np.array(Image.open(path).convert('RGB')).astype(float)
  excess=np.minimum(a[...,0],a[...,2])-a[...,1]
  alpha=np.clip((200-excess)/140,0,1)
  rgb=np.where(alpha[...,None]>0,(a-(1-alpha[...,None])*M)/np.maximum(alpha[...,None],1e-3),0)
  return np.dstack([np.clip(rgb,0,255),alpha*255]).astype(np.uint8)
for f in sorted(src.iterdir()):
  a=key(f);ys,xs=np.where(a[...,3]>20);y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
  side=max(y1-y0,x1-x0)+16
  sq=Image.new('RGBA',(side,side));sq.paste(Image.fromarray(a[y0:y1,x0:x1]),((side-(x1-x0))//2,(side-(y1-y0))//2))
  sq.resize((320,320),Image.LANCZOS).save(out/f'{f.stem}.webp',quality=88)
  print(f.stem,side)
