# Usage: python3 scripts/rush-fx.py <trail.png> <bubble.png>   (owner art on magenta -> assets/processed/fx)
import sys,numpy as np
from pathlib import Path
from PIL import Image
out=Path('assets/processed/fx');out.mkdir(parents=True,exist_ok=True)
M=np.array([255,0,255],float)
for path,name,width in ((sys.argv[1],'trail',480),(sys.argv[2],'bubble',320)):
  a=np.array(Image.open(path).convert('RGB')).astype(float)
  alpha=np.clip((225-(np.minimum(a[...,0],a[...,2])-a[...,1]))/165,0,1)
  alpha[alpha<.08]=0  # the backdrop is not perfectly flat
  rgb=np.where(alpha[...,None]>0,(a-(1-alpha[...,None])*M)/np.maximum(alpha[...,None],1e-3),0)
  im=Image.fromarray(np.dstack([np.clip(rgb,0,255),alpha*255]).astype(np.uint8))
  im=im.crop(im.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox())
  im.resize((width,round(im.height*width/im.width)),Image.LANCZOS).save(out/f'{name}.png',optimize=True);print(name,im.size)
