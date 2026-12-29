# Usage: python3 scripts/rush-outfit.py "<owner's outfit folder>" student  (needs Pillow, NumPy)
# Builds assets/processed/characters/male/rear-<outfit>.png: the owner's 10 Desk Rush poses (1024px on magenta)
# in the same 5x2 layout as rear.png, so every clip in ANIMATION_MANIFEST.json finds its frame. One scale for
# all frames (from idle), and each frame keeps the original pose's feet line and center.
import sys,numpy as np
from pathlib import Path
from PIL import Image
src,outfit=Path(sys.argv[1]),sys.argv[2]
root=Path(__file__).resolve().parent.parent
M=np.array([255,0,255],float)
def key(path):  # same soft magenta key as scripts/battle-art.py
  a=np.array(Image.open(path).convert('RGB')).astype(float)
  excess=np.minimum(a[...,0],a[...,2])-a[...,1]
  alpha=np.clip((200-excess)/140,0,1)
  rgb=np.where(alpha[...,None]>0,(a-(1-alpha[...,None])*M)/np.maximum(alpha[...,None],1e-3),0)
  return Image.fromarray(np.dstack([np.clip(rgb,0,255),alpha*255]).astype(np.uint8),'RGBA')
# rear.png cell order (row-major, 5 per row) -> owner's file for that pose
files={'student':['Gemini_Generated_Image_tc5308tc5308tc53.jpeg','run-1.jpeg','run-2.jpeg','run-3.jpeg','pose-05-jump.jpeg',
 'pose-06-slide.jpeg','pose-07 hit.jpeg','pose-08-victory.jpeg','pose-09-fall.jpeg','run 4.jpeg']}[outfit]
orig=Image.open(root/'assets/processed/characters/male/rear.png').convert('RGBA')
box=lambda im:im.getchannel('A').point(lambda v:255 if v>40 else 0).getbbox()
cells=[orig.crop(((i%5)*256,(i//5)*256,(i%5)*256+256,(i//5)*256+256)) for i in range(10)]
new=[key(src/f) for f in files]
o,n=box(cells[0]),box(new[0]);s=(o[3]-o[1])/(n[3]-n[1])
atlas=Image.new('RGBA',orig.size)
for i,(cell,im) in enumerate(zip(cells,new)):
  ob,nb=box(cell),box(im)
  part=im.crop(nb);part=part.resize((round(part.width*s),round(part.height*s)),Image.LANCZOS)
  x=round((ob[0]+ob[2])/2-part.width/2);y=ob[3]-part.height
  frame=Image.new('RGBA',(256,256));frame.paste(part,(x,y),part)
  atlas.paste(frame,((i%5)*256,(i//5)*256))
out=root/f'assets/processed/characters/male/rear-{outfit}.png'
atlas.save(out,optimize=True);print(out.relative_to(root),atlas.size,'scale',round(s,3))
