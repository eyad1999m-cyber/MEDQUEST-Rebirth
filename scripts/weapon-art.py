# Usage: python3 scripts/weapon-art.py <folder with the owner's weapon strips> [folder with the original doctor strips]
# (needs Pillow, NumPy, SciPy). Owner strips are 4 frames of 1024x1024 on flat magenta. Writes to public/battle:
#   weapon-<id>.webp  4 square frames, turned so the business end points right / up-right
#   shot-<id>.webp    4 frames of 256x176 flying right
# With the second folder it also takes the drawn pen out of the doctor's hand (src/battle/weapons.ts draws the equipped one).
import sys,numpy as np
from pathlib import Path
from PIL import Image
sys.path.insert(0,str(Path(__file__).parent))
from weapon_key import key,unpen
src,out=Path(sys.argv[1]),Path(__file__).resolve().parent.parent/'public/battle'
def frames(name): im=Image.open(src/f'{name}.png');return [key(im.crop((i*1024,0,i*1024+1024,1024))) for i in range(4)]
def strip(fs,size,path):
  s=Image.new('RGBA',(size[0]*4,size[1]))
  for i,f in enumerate(fs): s.paste(f.resize(size,Image.LANCZOS),(i*size[0],0))
  s.save(path,quality=90,method=6);print(path.name,s.size)
turn={'pen':Image.ROTATE_180,'syringe':Image.ROTATE_180,'scalpel':Image.ROTATE_180,'hammer':Image.FLIP_LEFT_RIGHT}
def weapon(w):
  strip([f.transpose(turn[w]) if w in turn else f for f in frames(w)],(256,256),out/f'weapon-{w}.webp')
  strip([f.crop((-90,98,1114,925) if w=='stethoscope' else (0,160,1024,864)) for f in frames(f'{w}-shot')],(256,176),out/f'shot-{w}.webp')
def hands():
  # where the drawn pen lies in each frame: end, end, radius; plus boxes of swing trail and sparkles
  pen={'idle':[((273,96),(213,292),30)]*4,'attack':[((203,120),(292,238),26),((290,24),(224,192),34),((330,115),(205,216),26),((302,160),(228,308),30)],
    'hurt':[((273,96),(190,284),32),((284,138),(180,310),30)],'win':[((273,96),(213,292),30),((222,20),(262,212),32),((210,8),(258,196),32),((208,14),(268,196),32)]}
  boxes={('attack',1):[(230,10,343,245)],('attack',2):[(255,85,343,170)]}
  for anim,segs in pen.items():
    im=np.array(Image.open(Path(sys.argv[2])/f'doctor-{anim}.webp').convert('RGBA'))
    for i,seg in enumerate(segs):
      im[:,i*343:i*343+343]=np.array(unpen(Image.fromarray(im[:,i*343:i*343+343]),*seg,boxes.get((anim,i),()),178 if anim=='hurt' else 202))
    Image.fromarray(im).save(out/f'doctor-{anim}.webp',quality=92,method=6)
if __name__=='__main__':
  from multiprocessing import Pool
  if len(sys.argv)>2: hands()
  with Pool(4) as p: p.map(weapon,['pen','syringe','scalpel','hammer','saline','blood','defibrillator','stethoscope'],1)
