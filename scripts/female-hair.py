# Usage: python3 scripts/female-hair.py <dir with 1.jpeg .. 9.jpeg, back/hair and back/style>  (needs Pillow, NumPy, SciPy)
# Cuts the woman's hairstyles and face styles, all drawn on the navy scrubs body in the same 1024 frame:
#   public/avatar/f-hair-<style>.webp       head for the Profile, 5 cells (base, skin, eyes, iris, hair)
#   public/avatar/f-body-<outfit>.webp      the outfit without a head, 2 cells (base, skin)
#   public/avatar/f-gear-researcher.webp    the goggles alone
#   public/avatar/f-face-<style>.webp       glasses and makeup alone
#   public/avatar/f-game/<style>-back.webp, <style>-side.webp   head from behind, for the games
#   public/avatar/f-game/rear-<outfit>.webp, <outfit>-<anim>.webp   game frames with the head taken off
#   src/avatar/heads.json                   where the head goes in each of those frames
import sys,json,importlib.util,numpy as np
from pathlib import Path
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0,str(Path(__file__).parent))
from weapon_key import key
spec=importlib.util.spec_from_file_location('avatar_female',Path(__file__).with_name('avatar-female.py'))
af=importlib.util.module_from_spec(spec);spec.loader.exec_module(af)
root=Path(__file__).resolve().parent.parent;out=root/'public/avatar';game=out/'f-game';game.mkdir(exist_ok=True)
STYLES={'straight':'Long straight','wavy':'Long wavy','bob':'Bob','curly':'Curly','braids':'Two braids','bun':'High bun','hijab':'Hijab'}
FACES={'round':'324574b0','square':'11720725','eyeliner':'478db0d1','lipstick':'c756fd3f'}
yy,xx=np.mgrid[:1024,:1024]
# Under the chin; the bun picture shows every navy shoulder pixel, so it is the bare body the others are compared with.
CHIN=np.interp(np.arange(1024),[405,420,440,460,480,500,528,545,565,585,604,620],[372,379,391,400,407,412,412,407,398,389,379,372])
under=yy>CHIN[None,:]
def big(m,least):
  l,n=nd.label(m,np.ones((3,3)));return np.isin(l,1+np.where(np.array(nd.sum(m,l,range(1,n+1)))>=least)[0])
def cells(a,masks,name):
  w=a.shape[1];row=np.zeros((a.shape[0],w*len(masks),4),np.uint8)
  for k,m in enumerate(masks): row[:,k*w:(k+1)*w,:3][m]=a[m];row[:,k*w:(k+1)*w,3]=m*255
  Image.fromarray(row,'RGBA').save(out/f'{name}.webp',lossless=True)
def body_mask(fg):
  """Everything but the head. The ponytail hangs behind the right shoulder, so that side is the left one mirrored."""
  left=fg&under&~((xx<415)&(yy<413))&(yy>390)
  mirror=nd.binary_dilation(left[:,::-1],iterations=2);mirror=np.roll(mirror,1,1)
  return big(left&((xx<512)|mirror|(yy>505)),3000)
def fronts(src):
  hair=src/'back/hair';bun=af.frame(hair/'High bun.jpeg');bare=body_mask(af.fr.magenta_fg(bun))
  for i,o in enumerate(af.names,1):
    if o=='surgeon': continue  # cap and mask: keeps the head drawn with the outfit
    a=af.frame(src/f'{i}.jpeg');fg=af.fr.magenta_fg(a);L=af.split(a,fg,o);b=body_mask(fg);cells(a,[b&~L[1],b&L[1]],f'f-body-{o}')
  for s,n in STYLES.items():
    a=af.frame(hair/f'{n}.jpeg');fg=af.fr.magenta_fg(a);head=fg&~bare
    if s!='bun':  # hair and scarf lying on the clothes: wherever the picture differs from the bare shoulders
      over=nd.binary_closing((np.abs(a-bun).max(2)>32)&fg&bare&(yy<640),iterations=4)
      head|=nd.binary_fill_holes(big(nd.binary_opening(over,iterations=2),200)|head)&fg&(yy<640)
      head&=(yy<440)|~(head&~nd.binary_dilation(big(nd.binary_opening(over,iterations=2),200),iterations=3)&bare)
    head=big(head&(yy<640),3000)
    L=af.split(a,fg,'navy');cells(a,[m&head for m in L],f'f-hair-{s}')
  base=af.frame(src/'4.jpeg')
  a=af.frame(src/'8.jpeg');d=nd.binary_closing(big(nd.binary_opening((np.abs(a-base).max(2)>45)&(a[...,2]>a[...,0]-4)&(yy>85)&(yy<215),iterations=1),800),iterations=2);cells(a,[big(d,800)],'f-gear-researcher')
  for s,n in FACES.items():
    a=af.frame(next((src/'back/style').glob(f'*{n}*')));R,G,B=[a[...,k] for k in range(3)];d=np.abs(a-base).max(2);face=(yy>230)&(yy<400)&(xx>375)&(xx<640)
    dark=a.sum(2)<base.sum(2)-60
    m={'round':(d>40)&(R-B>60),'square':(d>45)&(a.max(2)<130),'eyeliner':(d>45)&dark&(yy<330),'lipstick':(d>30)&(yy>350)&(R-G>70)}[s]&face
    cells(a,[big(nd.binary_closing(m,iterations=1)&(d>18),12 if s=='eyeliner' else 60)],f'f-face-{s}')
# --- the games ---
def colors(a):
  R,G,B=[a[...,k].astype(int) for k in range(3)];mx=np.maximum(np.maximum(R,G),B);on=a[...,3]>128
  hair=on&(R-B>12)&(R-G>12)&(R<196)&(mx>45)&((B<G+14)|(mx<125))  # not the shaded pink of the hoodie
  skin=on&(R>205)&(R-B>45)&(G>110)&(G<232)
  return on,hair,skin
def circle(hair):
  """Centre and radius of the largest circle inside the hair: the skull, whatever the ponytail does."""
  m=nd.binary_fill_holes(nd.binary_closing(np.pad(big(hair,200),20),iterations=4))[20:-20,20:-20]
  d=nd.distance_transform_edt(m);y,x=np.unravel_index(d.argmax(),d.shape);return float(x),float(y),float(d.max())
def mass(hair):
  """Skull and ponytail only: an arm's red outline is hair-colored too, but thin."""
  m=nd.binary_opening(hair,iterations=2);l,_=nd.label(m);return big(m,.2*np.bincount(l[l>0]).max())
def brow(hair,r,turn):
  """Seen from the side, the ponytail hides the skull, so the head hangs on the fringe: its front edge and the top just behind it."""
  m=mass(hair);m=m[:,::-1] if turn<0 else m;ys=np.where(m.any(1))[0]
  cols=np.where(m[ys[0]:ys[0]+round(1.3*r)].sum(0)>r*.12)[0];x=cols.max();y=np.where(m[:,x-round(1.3*r):x-round(.5*r)].any(1))[0][0]
  return float(m.shape[1]-1-x if turn<0 else x),float(y),r
SIDE=108.0  # size of the skull in the side pictures, in their 1024 frame; the drawn battle head is half of that
def heads(src):
  ref={'top':{}}
  for v,f,neck in (('back',' back',408),('side',' 2',402)):
    for s,n in {'bun':'High bun',**STYLES}.items():
      a=np.array(key(Image.open(src/f'back/hair/{n}{f}.jpeg').resize((1024,1024),Image.LANCZOS)));on,hair,_=colors(a);R,G,B=[a[...,k].astype(int) for k in range(3)]
      cloth=on&(G>R+45)&(G>80) if s=='hijab' else hair
      low=big(nd.binary_opening(cloth&(yy<640),iterations=2)|(on&(yy<neck)),3000);l,_=nd.label(low);low=l==l[250,480]
      m=on&(yy<660)&nd.binary_dilation(nd.binary_fill_holes(low),iterations=4)&((yy<neck)|low|(a[...,:3].max(2)<90)|cloth)
      a[...,3]=np.where(m,a[...,3],0);im=Image.fromarray(a)
      if s=='bun' and v=='back': ref[v]=circle(hair&(yy<neck))
      if s=='bob' and v=='side': ref[v]=brow(hair&(yy<neck),SIDE,1)
      ref['top'][f'{s}-{v}']=round((np.where((a[...,3]>60).any(1))[0][0]-50)/2)
      x0,y0=170,50;im.crop((x0,y0,x0+640,y0+640)).resize((320,320),Image.LANCZOS).save(game/f'{s}-{v}.webp',quality=92,method=6)
    x,y,r=ref[v];ref[v]=[round((x-170)/2,1),round((y-50)/2,1),round(r/2,1)]
  return ref
def behead(im,turn=0,size=0):
  a=np.array(im.convert('RGBA'));on,hair,skin=colors(a);c=cx,cy,r=circle(hair)
  if turn: c=brow(hair,size or r,turn);r=c[2];cx,cy=c[0]-turn*.95*r,c[1]+r*1.0
  h,w=on.shape;y,x=np.mgrid[:h,:w];far=np.hypot(x-cx,y-cy)
  k=max(1,round(r/22))
  hair&=nd.binary_dilation(mass(hair),iterations=10 if r<45 else 3*k)&(y<cy+2.4*r)  # the runner is small, so its ponytail tips are thin too
  # The face and ear, but not an arm that passes in front of them.
  l,n=nd.label(skin);share=np.array(nd.mean(far<1.35*r,l,range(1,n+1))) if n else np.zeros(0);face=np.isin(l,1+np.where(share>.75)[0])&(y<cy+1.3*r)
  face|=nd.binary_dilation(face,iterations=2*k)&on&(a[...,3]>0)&(far<1.4*r)&(y<cy+.95*r)&((a[...,:3].max(2)<105)|(a[...,:3].min(2)>150))
  white=on&(a[...,:3].min(2)>150)&(np.ptp(a[...,:3].astype(int),axis=2)<45)&(far<1.5*r)&(y<cy+.2*r)  # hair tie
  gone=hair|white|((far<r*1.02)&on&(y<cy+r*.9))|face
  dark=on&(a[...,:3].max(2)<105)
  body=on&~gone&~(dark&nd.binary_dilation(gone,iterations=3*k));body=nd.binary_opening(body,iterations=k)
  body=big(body,120*k);cloth=body&~skin
  n=round(r*.42);disk=np.hypot(*np.mgrid[-n:n+1,-n:n+1])<=n;pad=n+2
  full=nd.binary_closing(np.pad(cloth,pad),disk)[pad:-pad,pad:-pad]&~body&(y>cy+r*.75)&nd.binary_dilation(gone,iterations=3*k)
  plain=cloth&~nd.binary_dilation(~cloth,iterations=2*k)&~dark
  near=nd.distance_transform_edt(~plain,return_distances=False,return_indices=True)
  ink=np.median(a[dark][:, :3],axis=0) if dark.any() else np.array([30,24,48])
  o=np.zeros_like(a);o[body]=a[body];o[full,:3]=a[near[0],near[1]][full,:3];o[full,3]=255
  edge=~nd.binary_dilation(~(o[...,3]>60),iterations=1)
  rim=(o[...,3]>60)&~nd.binary_erosion(o[...,3]>60,iterations=2*k)&(nd.binary_dilation(gone|full,iterations=2*k))
  o[rim,:3]=ink;return Image.fromarray(o),[round(float(v),1) for v in c]
# Frames of the runner's sheet that face sideways: 1 right, -1 left (falling, hit, crawling); the rest are seen from behind.
TURN={'student':{5:-1,6:1,8:-1},'resident':{5:-1,6:1,8:-1},'blue':{5:1,6:1,8:1},'navy':{5:-1,6:1,8:-1}}
def sheets():
  at={}
  for o in TURN:
    for name,path,cw,ch in [(f'rear-{o}',root/f'assets/processed/characters/female/rear-{o}.png',256,256)]+[(f'{o}-{n}',root/f'public/battle/doctor-f-{o}-{n}.webp',430,420) for n in ('idle','attack','hurt','win')]:
      im=Image.open(path).convert('RGBA');res=Image.new('RGBA',im.size);at[name]=[]
      for i in range(im.width//cw*(im.height//ch)):
        x,y=i%(im.width//cw)*cw,i//(im.width//cw)*ch;rear=name.startswith('rear');turn=TURN[o].get(i,0) if rear else 1
        # her raised fist is drawn behind the ponytail, so that frame borrows the last one
        sx=3*cw if name=='resident-attack' and i==0 else x
        cell,c=behead(im.crop((sx,y,sx+cw,y+ch)),turn,0 if rear else 50 if name=='student-hurt' else 54);res.paste(cell,(x,y))
        at[name].append([turn,*c])
      res.save(game/f'{name}.webp',lossless=name.startswith('rear'),quality=92,method=6)
  # One head size for the strips and one for the stills: the circle is a little off where the ponytail or an arm covers the head.
  for o in TURN:
    rear=at[f'rear-{o}'];run=[rear[i] for i in range(10) if i not in (0,7)]
    for group in ([rear[0],rear[7]],run):
      size=round(float(np.median([f[3] for f in group if not f[0]])),1)
      for f in group: f[3]=size
  return at
if __name__=='__main__':
  src=Path(sys.argv[1]);fronts(src)
  if 'fronts' in sys.argv: sys.exit()
  ref=heads(src);at=sheets()
  (root/'src/avatar/heads.json').write_text(json.dumps({'ref':ref,'frames':at}).replace(']], "',']],\n"')+'\n');print(ref)
