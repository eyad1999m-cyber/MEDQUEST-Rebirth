# Usage: python3 scripts/revenge-art.py "<owner's revenge mode folder>" public/revenge  (needs Pillow, NumPy)
# Keys out magenta (same method as battle-art.py) and writes the Revenge Mode art as webp:
# frame, the memory picture cut to the frame's hole (a circle, so the code can split it into shards),
# a 6-frame shatter strip, whole and cracked hearts, plus the background and Game Arena card.
import sys,numpy as np
from pathlib import Path
from PIL import Image
src,out=Path(sys.argv[1]),Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
M=np.array([255,0,255],float)
def key(img):
  a=np.array(img.convert('RGB')).astype(float)
  excess=np.minimum(a[...,0],a[...,2])-a[...,1]
  alpha=np.clip((200-excess)/140,0,1)
  rgb=np.where(alpha[...,None]>0,(a-(1-alpha[...,None])*M)/np.maximum(alpha[...,None],1e-3),0)
  return Image.fromarray(np.dstack([np.clip(rgb,0,255),alpha*255]).astype(np.uint8),'RGBA')
save=lambda im,name,**k:im.save(out/name,'WEBP',quality=k.get('q',86),method=6)
save(Image.open(src/'background.jpeg').convert('RGB'),'bg.webp',q=80)
save(Image.open(src/'mode cardart for game arena.jpeg').convert('RGB'),'card.webp',q=80)
save(key(Image.open(src/'Memory mirror frame.jpeg')).resize((768,768),Image.LANCZOS),'frame.webp')
# The frame's hole is centred at (512,512) with radius ~242 of 1024; cut r=256 so the frame hides the seam.
mem=Image.open(src/'glass sharde complete.jpeg').convert('RGB').crop((256,256,768,768))
mask=Image.new('L',(512,512),0);from PIL import ImageDraw;ImageDraw.Draw(mask).ellipse((0,0,511,511),fill=255)
mem.putalpha(mask);save(mem,'memory-1.webp')
strip=Image.new('RGBA',(384*6,384))
for i in range(6):strip.paste(key(Image.open(src/f'Shatter strip {i+1}.jpeg')).resize((384,384),Image.LANCZOS),(384*i,0))
save(strip,'shatter.webp')
h=key(Image.open(src/'heart icons.jpeg'))
for name,box in (('heart',(0,0,704,704)),('heart-cracked',(704,0,1408,704))):
  c=h.crop(box);c=c.crop(c.getbbox());c.thumbnail((128,128),Image.LANCZOS);save(c,name+'.webp')
