# Usage: python3 scripts/avatar-female.py <dir with 1.jpeg .. 9.jpeg> <public/avatar dir>  (needs Pillow, NumPy, SciPy)
# Cuts the owner's nine female fronts (1024 frame, flat magenta) into f-<outfit>.webp: one 5-cell row
# (base, skin, eyes, iris, hair) per outfit, plus the legendary sparkles in f-legendary-fx.webp.
import sys,importlib.util,numpy as np
from pathlib import Path
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0,str(Path(__file__).parent))
def load(name):
  spec=importlib.util.spec_from_file_location(name.replace('-','_'),Path(__file__).with_name(name+'.py'))
  m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
fr,views=load('avatar-fronts'),load('avatar-views')
src,out=Path(sys.argv[1]),Path(sys.argv[2])
names=['student','resident','blue','navy','burgundy','surgeon','emergency','researcher','legendary']
def webp(o,name): Image.fromarray(o,'RGBA').save(out/f'{name}.webp',lossless=True)
# All nine share one frame: chin at y 430, eyes at x 420-610 and y 270-360. bare = where each outfit's bare arms start.
bare={'blue':480,'navy':480,'burgundy':480,'surgeon':480,'emergency':645,'legendary':645}
def cut(job):
  i,name=job
  im=Image.open(src/f'{i}.jpeg').convert('RGB')
  if im.size!=(1024,1024): im=im.resize((1024,1024),Image.LANCZOS)
  a=np.array(im).astype(int);fg=fr.magenta_fg(a);base,skin,eyes,iris,hair=views.layers(a,fg,'front',4)
  yy,xx=np.mgrid[:1024,:1024];R,G,B=a[...,0],a[...,1],a[...,2]
  tan=(R>170)&(G>.58*R)&(G<.88*R)&(B>.38*R)&(B<.74*R)&(B<G-10)  # skin color, not pink cloth, red cloth or bright trim
  arm=(yy>=bare.get(name,610))&(yy<780)&(np.abs(xx-512)>90)
  l,n=nd.label(tan&skin&arm);sz=nd.sum(l>0,l,range(1,n+1))
  arm=np.isin(l,[k+1 for k in range(n) if sz[k]>300])
  keep=(skin&(yy<395))|(skin&tan&(yy<430)&(np.abs(xx-512)<90))|(skin&tan&(yy<490)&(np.abs(xx-512)<55))|arm
  spot=(yy>270)&(yy<360)&(xx>420)&(xx<610)
  eyes&=spot;iris&=spot;base=fg&~keep&~eyes&~iris&~hair
  L=[base,keep,eyes,iris,hair]
  assert (np.logical_or.reduce(L)==fg).all()
  row=np.zeros((1024,5*1024,4),np.uint8)
  for k,m in enumerate(L): row[:,k*1024:(k+1)*1024,:3][m]=a[m];row[:,k*1024:(k+1)*1024,3]=m*255
  webp(row,f'f-{name}');print(name,[int(m.sum()) for m in L])
  if name=='legendary':
    R,G,B=a[...,0],a[...,1],a[...,2]
    fx=~((R-G>90)&(B-G>90)&(np.abs(R-B)<90))&~nd.binary_dilation(fg,iterations=6)
    for _ in range(2): fx&=~(fx&nd.binary_dilation(~fx)&(np.minimum(R,B)-G>45))
    l,n=nd.label(nd.binary_dilation(fx,iterations=2));sz=nd.sum(fx,l,range(1,n+1));fx&=np.isin(l,[j+1 for j,s in enumerate(sz) if s>=6])
    webp(np.dstack([a,fx*255]).astype(np.uint8)*fx[...,None].astype(np.uint8),'f-legendary-fx')
def stand_ins():  # until the owner draws them: battle poses from the Desk Rush sheet, seated legs from the men's trousers
  root=Path(__file__).resolve().parent.parent
  sheet=Image.open(root/'assets/processed/characters/female/rear.png').convert('RGBA')
  cell=lambda i: sheet.crop((i%5*256,i//5*256,i%5*256+256,i//5*256+256))
  for anim,cells in {'idle':[0,0,0,0],'attack':[1,2,3,0],'hurt':[6,6],'win':[0,7,7,7]}.items():
    strip=Image.new('RGBA',(343*len(cells),420))
    for k,i in enumerate(cells):
      im=cell(i).resize((430,430),Image.NEAREST);strip.paste(im.crop((43,8,386,428)),(k*343,(k%2)*4 if anim=='idle' else 0))
    strip.save(root/f'public/battle/doctor-f-{anim}.webp',lossless=True)
  a=np.array(Image.open(root/'public/study-room/legs-blue.webp').convert('RGBA')).astype(float)
  cloth=(a[...,2]>a[...,0]+18)&(a[...,3]>0)&(np.arange(a.shape[0])[:,None]<255);lum=a[...,:3].mean(2)/255
  for name,(dark,light) in {'student':((22,20,30),(92,88,104)),'burgundy':((52,8,24),(176,38,66))}.items():
    o=a.copy();t=np.clip((lum-.2)/.5,0,1)[...,None];o[...,:3]=np.where(cloth[...,None],np.array(dark)*(1-t)+np.array(light)*t,o[...,:3])
    Image.fromarray(o.astype(np.uint8),'RGBA').save(root/f'public/study-room/legs-f-{name}.webp',lossless=True)
if __name__=='__main__':
  from multiprocessing import Pool
  with Pool(4) as p: p.map(cut,list(enumerate(names,1)),1)
  stand_ins()
