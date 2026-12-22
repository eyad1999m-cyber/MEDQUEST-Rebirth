# Usage: python3 scripts/weapon-art.py <folder with the owner's weapon strips> [folder with the original doctor strips]
# (needs Pillow, NumPy, SciPy). Owner strips are 4 frames of 1024x1024 on flat magenta. Writes to public/battle:
#   weapon-<id>.webp  4 square frames, turned so the business end points right / up-right
#   shot-<id>.webp    4 frames of 256x176 flying right
# With the second folder it also takes the drawn pen out of the doctor's hand (src/battle/weapons.ts draws the equipped one).
import sys,numpy as np
from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
src,out=Path(sys.argv[1]),Path(__file__).resolve().parent.parent/'public/battle'
M=np.array([255,0,255],float)
def key(im):  # same soft key as battle-art.py
  a=np.array(im.convert('RGB')).astype(float);ex=np.minimum(a[...,0],a[...,2])-a[...,1]
  al=np.clip((200-ex)/140,0,1);rgb=np.where(al[...,None]>0,(a-(1-al[...,None])*M)/np.maximum(al[...,None],1e-3),0)
  # glows keep a pink rim after un-mixing: pull the leftover magenta out of soft pixels
  spill=np.clip(np.minimum(rgb[...,0],rgb[...,2])-rgb[...,1],0,255)*(al<.95);rgb[...,0]-=spill;rgb[...,2]-=spill*.5
  return Image.fromarray(np.dstack([np.clip(rgb,0,255),al*255]).astype(np.uint8))
def frames(name): im=Image.open(src/f'{name}.png');return [key(im.crop((i*1024,0,i*1024+1024,1024))) for i in range(4)]
def strip(fs,size,path):
  s=Image.new('RGBA',(size[0]*4,size[1]))
  for i,f in enumerate(fs): s.paste(f.resize(size,Image.LANCZOS),(i*size[0],0))
  s.save(path,quality=90,method=6);print(path.name,s.size)
turn={'pen':Image.ROTATE_180,'syringe':Image.ROTATE_180,'scalpel':Image.ROTATE_180,'hammer':Image.FLIP_LEFT_RIGHT}
def weapon(w):
  strip([f.transpose(turn[w]) if w in turn else f for f in frames(w)],(256,256),out/f'weapon-{w}.webp')
  if (src/f'{w}-shot.png').exists(): strip([f.crop((0,160,1024,864)) for f in frames(f'{w}-shot')],(256,176),out/f'shot-{w}.webp')
  else:  # stand-in until the owner's art arrives: yellow shock rings
    fs=[]
    for i in range(4):
      im=Image.new('RGBA',(1024,704));d=ImageDraw.Draw(im)
      for k in range(3):
        r=130+k*95+i*14;box=(150+k*150-r,352-r,150+k*150+r,352+r)
        d.arc(box,-52,52,fill=(60,34,10,255),width=58);d.arc((box[0]+10,box[1]+10,box[2]-10,box[3]-10),-50,50,fill=[(255,150,40,255),(255,196,60,255),(255,238,150,255)][k],width=38)
      fs.append(im)
    strip(fs,(256,176),out/f'shot-{w}.webp')
def hands():
  # where the drawn pen lies in each frame: end, end, radius; plus boxes of swing trail and sparkles
  pen={'idle':[((273,96),(213,292),30)]*4,'attack':[((203,120),(292,238),26),((290,24),(224,192),34),((330,115),(205,216),26),((302,160),(228,308),30)],
    'hurt':[((273,96),(190,284),32),((284,138),(180,310),30)],'win':[((273,96),(213,292),30),((222,20),(262,212),32),((210,8),(258,196),32),((208,14),(268,196),32)]}
  boxes={('attack',1):(230,10,343,245),('attack',2):(255,85,343,170)}
  for anim,segs in pen.items():
    im=np.array(Image.open(Path(sys.argv[2])/f'doctor-{anim}.webp').convert('RGBA'))
    for i,((x0,y0),(x1,y1),rad) in enumerate(segs):
      f=im[:,i*343:i*343+343];yy,xx=np.mgrid[:420,:343];r,g,b=[f[...,k].astype(int) for k in range(3)]
      t=np.clip(((xx-x0)*(x1-x0)+(yy-y0)*(y1-y0))/((x1-x0)**2+(y1-y0)**2),0,1)
      zone=np.hypot(xx-x0-t*(x1-x0),yy-y0-t*(y1-y0))<rad
      if (anim,i) in boxes: a=boxes[anim,i];zone|=(xx>=a[0])&(yy>=a[1])&(xx<a[2])&(yy<a[3])
      solid=f[...,3]>150
      warm=solid&(r-b>30)&(r-g>25);teal=solid&(r<75)&(b-g<62)&(b-g>8)&(g>45)&(b<185)
      keep=np.zeros_like(warm)
      for m,least in ((nd.binary_opening(warm),250),(teal,60)):
        lab,n=nd.label(m);size=nd.sum(m,lab,range(1,n+1));keep|=np.isin(lab,1+np.where(np.array(size)>least)[0])
      dark=solid&(r+g+b<230)&(b-r<70)
      keep|=nd.binary_dilation(keep,iterations=5)&(dark|(solid&(r-b>25)))
      f[zone&~keep&(xx>(178 if anim=='hurt' else 202))]=0
      lab,n=nd.label(f[...,3]>20,np.ones((3,3)));size=nd.sum(f[...,3]>20,lab,range(1,n+1));f[np.isin(lab,1+np.where(np.array(size)<400)[0])]=0  # loose sparkles
    Image.fromarray(im).save(out/f'doctor-{anim}.webp',quality=92,method=6)
if __name__=='__main__':
  from multiprocessing import Pool
  if len(sys.argv)>2: hands()
  with Pool(4) as p: p.map(weapon,['pen','syringe','scalpel','hammer','saline','blood','defibrillator'],1)
