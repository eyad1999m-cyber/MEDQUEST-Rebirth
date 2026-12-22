# Usage: python3 scripts/female-poses.py <the owner's "female/back" folder> <outfit number> <outfit id>  (needs Pillow, NumPy, SciPy)
# Cuts one female outfit's poses (flat magenta) for the games. Sub-folders that are missing or empty are skipped:
#   desk r*/      -> assets/processed/characters/female/rear-<outfit>.png  (same 5x2 cells as rear.png)
#   monster boss/ -> public/battle/doctor-f-<outfit>-<anim>.webp           (feet on the bottom line, drawn pen taken out)
#   study room/   -> public/study-room/legs-f-<outfit>.webp
import sys,numpy as np
from pathlib import Path
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0,str(Path(__file__).parent))
from weapon_key import key,unpen
src,outfit=Path(sys.argv[1])/sys.argv[2],sys.argv[3]
root=Path(__file__).resolve().parent.parent
box=lambda im:im.getchannel('A').point(lambda v:255 if v>60 else 0).getbbox()
def figures(path,n):
  """The n figures of a strip, each alone in its own cell; a hand or pen past the cell edge stays with its owner."""
  im=key(Image.open(path));a=np.array(im);w=a.shape[1]//n
  l,k=nd.label(a[...,3]>60,np.ones((3,3)));idx=range(1,k+1);size=nd.sum(l>0,l,idx);cx=[c[1] for c in nd.center_of_mass(l>0,l,idx)]
  main=sorted((i for i in np.argsort(size)[-n:]),key=lambda i:cx[i]);res=[]
  owner=np.zeros(k+1,int)-1
  for i in range(k): owner[i+1]=min(range(n),key=lambda j:abs(cx[main[j]]-cx[i])) if size[i]>40 else -1
  near=nd.distance_transform_edt(l==0,return_distances=False,return_indices=True);own=owner[l[near[0],near[1]]]
  for j in range(n): b=a.copy();b[...,3]=np.where(own==j,a[...,3],0);res.append(Image.fromarray(b))
  return res,[cx[m] for m in main]
def find(folder,word): return next(p for p in sorted((src/folder).iterdir()) if word in p.name)
def rush(folder):
  orig=Image.open(root/'assets/processed/characters/female/rear.png').convert('RGBA')
  cells=[orig.crop(((i%5)*256,(i//5)*256,(i%5)*256+256,(i//5)*256+256)) for i in range(10)]
  files=sorted((src/folder).iterdir());moves=next(f for f in files if 'moves' in f.name);win=next(f for f in files if 'win' in f.name)
  run=next(f for f in files if f not in (moves,win))
  back=key(Image.open(next(p for p in src.iterdir() if p.is_file())));r,_=figures(run,4);m,_=figures(moves,4)
  new=[back,r[0],r[1],r[2],m[0],m[1],m[2],key(Image.open(win)),m[3],r[3]]
  tall=lambda im:box(im)[3]-box(im)[1]
  still=tall(cells[0])/tall(back);strip=tall(cells[0])*.98/max(tall(f) for f in r)  # one scale for stills, one for strips
  atlas=Image.new('RGBA',orig.size)
  for i,(cell,im) in enumerate(zip(cells,new)):
    ob,nb=box(cell),box(im);s=still if i in (0,7) else strip
    part=im.crop(nb);part=part.resize((round(part.width*s),round(part.height*s)),Image.LANCZOS)
    if part.width>250 or part.height>250: part.thumbnail((250,250),Image.LANCZOS)
    x=min(max(round((ob[0]+ob[2])/2-part.width/2),2),254-part.width);frame=Image.new('RGBA',(256,256));frame.paste(part,(x,ob[3]-part.height),part)
    atlas.paste(frame,((i%5)*256,(i//5)*256))
  out=root/f'assets/processed/characters/female/rear-{outfit}.png';atlas.save(out,optimize=True);print(out.name,round(still,3),round(strip,3))
W,H=430,420
# The pen the owner drew in outfit 1: end, end, radius per frame, in W x H pixels. Later outfits are drawn with an empty fist.
PEN={'student':{
  'idle':[((352,185),(265,295),26),((352,172),(270,288),26),((348,143),(284,268),26),((350,185),(267,293),26)],
  'attack':[((33,235),(130,150),26),((373,118),(285,165),24,[(272,95,430,265),(232,215,430,270)]),((330,185),(390,185),26,[(328,110,430,250)]),((346,182),(267,292),26)],
  'hurt':[((337,130),(288,245),26),((335,112),(290,228),26)],
  'win':[((350,185),(267,295),26),((350,207),(258,310),26),((278,0),(342,130),28),((282,25),(332,155),28)]}}
def battle(folder):
  idle,_=figures(find(folder,'idle'),4);unit=402/(box(idle[0])[3]-box(idle[0])[1])
  for anim,n in {'idle':4,'attack':4,'hurt':2,'win':4}.items():
    path=find(folder,anim);fs,cx=figures(path,n);s=unit*1024/(fs[0].height)
    if anim=='hurt' and outfit=='student': s*=.92  # drawn a little larger than the others
    ground=max(box(f)[3] for f in fs);strip=Image.new('RGBA',(W*n,H))
    for i,f in enumerate(fs):
      size=(round(f.width*s),round(f.height*s));f=f.resize(size,Image.LANCZOS)
      cell=Image.new('RGBA',(W,H));cell.paste(f,(round(180-cx[i]*s),max(round(H-4-ground*s),2-box(f)[1])),f)  # a high jump stays inside the cell
      p=PEN.get(outfit,{}).get(anim)
      if p: cell=unpen(cell,*p[i],teal_sleeve=False)
      strip.paste(cell,(i*W,0))
    strip.save(root/f'public/battle/doctor-f-{outfit}-{anim}.webp',quality=92,method=6);print(anim,round(s,3))
def legs(folder):
  im=key(Image.open(next((src/folder).iterdir())));im=im.crop(box(im));s=430/im.height
  im=im.resize((round(im.width*s),430),Image.LANCZOS);o=Image.new('RGBA',(464,410));o.paste(im,(232-im.width//2,369-430),im)
  o.save(root/f'public/study-room/legs-f-{outfit}.webp',lossless=True);print('legs',im.size)
for d in src.iterdir():
  if d.is_dir() and any(d.iterdir()): (rush if d.name.startswith('desk') else battle if d.name.startswith('monster') else legs)(d.name)
