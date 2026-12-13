# Usage: python3 scripts/avatar-back-hair.py "<owner's back hair folder>" public/avatar  (needs Pillow, NumPy)
# Turns the owner's back-of-head pictures (one per hairstyle, 1024px on magenta) into game layers that all share
# one frame: each head is scaled and moved so its ears match the classic head's ears, because the game sprites
# are drawn with the classic hair. Prints the classic hair box that src/avatar/backHair.ts maps onto each frame.
import sys,numpy as np
from pathlib import Path
from PIL import Image
src,out=Path(sys.argv[1]),Path(sys.argv[2])
M=np.array([255,0,255],float)
files={'classic':'back-classic.png','buzz':'buzz cut.jpeg','curly':'back-curly.png','neat':'back-neat.png',
 'taper':'back-taper.png','bun':'back-bun.png','receding':'back-receding.png','bald':'back-bald.png'}
def key(a):  # same soft magenta key as scripts/battle-art.py
  excess=np.minimum(a[...,0],a[...,2])-a[...,1]
  alpha=np.clip((200-excess)/140,0,1)
  rgb=np.where(alpha[...,None]>0,(a-(1-alpha[...,None])*M)/np.maximum(alpha[...,None],1e-3),0)
  return np.dstack([np.clip(rgb,0,255),alpha*255])
def skin(a,fg):
  r,g,b=a[...,0],a[...,1],a[...,2];mx=a.max(-1)
  h=np.degrees(np.arctan2(np.sqrt(3)*(g-b),2*r-g-b))%360
  return fg&(h>=12)&(h<=40)&((mx-a.min(-1))/np.maximum(mx,1)<0.6)&(mx>178)
def ears(a,fg):  # outermost skin pixels on each side, below the hair tufts (light tuft tips read as skin)
  top,bot=np.nonzero(fg.any(1))[0][[0,-1]];m=skin(a,fg);m[:top+int(0.5*(bot-top))]=False
  ys,xs=np.nonzero(m);l,r=xs.argmin(),xs.argmax()
  return np.array([xs[l],ys[l]],float),np.array([xs[r],ys[r]],float)
S=0.4  # the biggest game head is ~170px wide, so 40% of the 1024 art is plenty
heads={}
for style,f in files.items():
  a=np.array(Image.open(src/f).convert('RGB')).astype(float);fg=(np.minimum(a[...,0],a[...,2])-a[...,1])<60
  heads[style]=(key(a),ears(a,fg))
(cl,cr)=heads['classic'][1];span=np.linalg.norm(cr-cl);mid=(cl+cr)/2
layers={}
for style,(rgba,(l,r)) in heads.items():
  s=span/np.linalg.norm(r-l)*S;m=(l+r)/2
  im=Image.fromarray(rgba.astype(np.uint8),'RGBA')
  im=im.resize((round(1024*s),round(1024*s)),Image.LANCZOS)
  canvas=Image.new('RGBA',(round(1024*S),round(1024*S)))
  canvas.paste(im,tuple(int(v) for v in np.round(mid*S-m*s)),im)
  layers[style]=canvas
# one crop for every style so they stay aligned
box=np.array([0,0,0,0]);first=True
for im in layers.values():
  b=np.array(im.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox())
  box=b if first else np.array([min(box[0],b[0]),min(box[1],b[1]),max(box[2],b[2]),max(box[3],b[3])]);first=False
for style,im in layers.items():
  if style=='classic':continue  # the game sprites already wear it
  im.crop(tuple(box)).save(out/f'game-back-{style}.webp',quality=90,method=6)
# classic hair box (not skin) in the cropped frame
a,_=heads['classic'];rgb=a[...,:3];fg=a[...,3]>128
hair=fg&~skin(rgb,fg);hair[int(mid[1]):]=False  # hair above the ear line is the part the game frames show too
ys,xs=np.nonzero(hair)
print('size',box[2]-box[0],box[3]-box[1],'hair',[round(v*S-o) for v,o in ((xs.min(),box[0]),(ys.min(),box[1]),(xs.max()+1,box[0]),(int(mid[1]),box[1]))])
