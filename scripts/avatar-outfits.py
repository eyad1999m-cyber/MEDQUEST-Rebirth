# Usage: python3 scripts/avatar-outfits.py <hair folder with 'defult front.jpeg'> <SKINS folder> <out-dir>  (needs Pillow, NumPy, SciPy)
# Every outfit front shares the default front's frame. Outputs:
#   body-mask.png        the default body (everything below the head), erased from a hairstyle before an outfit is drawn
#   outfit-<id>.png      body cells: base, skin (cropped; offset printed)
#   outfit-<id>-gear.png head gear that sits over any hairstyle (kept as drawn, skin, hair)
#   outfit-<id>-head.png own-head outfits (cap, armor): a full 5-cell row like a hairstyle front
import sys,importlib.util,numpy as np
from pathlib import Path
from PIL import Image
from scipy import ndimage as nd
def load(name):
  spec=importlib.util.spec_from_file_location(name.replace('-','_'),Path(__file__).with_name(name+'.py'))
  m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
fr,views=load('avatar-fronts'),load('avatar-views')
HAIR,SK,OUT=[p.rstrip('/')+'/' for p in sys.argv[1:4]]
OUTFITS={'student':'طالب عادي','navy':'3','blue':'4','surgeon':'5','emergency':'6','researcher':'7','legendary':'8'}
OWN_HEAD={'surgeon','legendary'}
def read(p):
  a=np.array(Image.open(p).convert('RGB')).astype(int);fg=fr.magenta_fg(a);return a,fg,views.layers(a,fg,'front',4)
def head(fg,L):
  base,skin,eyes,iris,hair=L
  l,n=nd.label(skin);cy=nd.center_of_mass(skin,l,range(1,n+1));sz=nd.sum(skin,l,range(1,n+1))
  face=np.isin(l,[i+1 for i in range(n) if cy[i][0]<390 and sz[i]>200])  # face and ears, not neck or hands
  return nd.binary_fill_holes(nd.binary_dilation(face|eyes|iris|hair,iterations=4))&fg
def body(fg,H):
  b=fg&~H;l,n=nd.label(b);sz=nd.sum(b,l,range(1,n+1))
  return l==1+int(np.argmax(sz))  # drop the thin hair-outline ring the head mask leaves
def save(a,masks,name):
  ys,xs=np.where(np.logical_or.reduce(masks));x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
  w=x1-x0;row=Image.new('RGBA',(w*len(masks),y1-y0))
  for i,m in enumerate(masks):
    o=np.zeros(a.shape[:2]+(4,),np.uint8);o[m,:3]=a[m];o[...,3]=m*255;row.paste(Image.fromarray(o[y0:y1,x0:x1]),(i*w,0))
  row.save(OUT+name+'.png',optimize=True);return [int(x0),int(y0)]
d,fd,Ld=read(HAIR+'defult front.jpeg');Hd=head(fd,Ld)
Bd=nd.binary_dilation(body(fd,Hd),iterations=2)&~Hd  # 2px margin clears JPEG fringe left by each hairstyle's coat
print('body-mask',save(np.full_like(d,255),[Bd],'body-mask'))
# Real skin sits where the default shows skin (face, neck, hands); warm outfit colors (red jacket, gold armor) elsewhere stay as drawn.
SKIN_ZONE=nd.binary_dilation(Ld[1],iterations=6)
def real_skin(skin,zone):  # whole skin regions that reach the zone, so bare arms below short sleeves count too
  l,n=nd.label(skin);return np.isin(l,np.unique(l[skin&zone]))
for k,f in OUTFITS.items():
  a,fg,L=read(SK+f+'.jpeg')
  if k in OWN_HEAD:
    H=head(fg,L);sk=real_skin(L[1],H|SKIN_ZONE);L=[L[0]|(L[1]&~sk),sk,*L[2:]]
    row=Image.new('RGBA',(5*1024,1024))
    for i,m in enumerate(L):
      o=np.zeros((1024,1024,4),np.uint8);o[m,:3]=a[m];o[...,3]=m*255;row.paste(Image.fromarray(o),(i*1024,0))
    row.save(OUT+f'outfit-{k}-head.png',optimize=True);print(k,'own head');continue
  B=body(fg,head(fg,L));skin=real_skin(L[1],SKIN_ZONE)
  print(k,'body',save(a,[B&~skin,B&skin],f'outfit-{k}'))
  df=np.abs(a-d).sum(2)
  g=nd.binary_opening((df>70)&Hd&fg,iterations=1)
  l,n=nd.label(g);sz=nd.sum(g,l,range(1,n+1));g=np.isin(l,[i+1 for i,v in enumerate(sz) if v>400])
  if g.any():
    g=nd.binary_fill_holes(nd.binary_closing(g,iterations=2))&fg
    print(k,'gear',save(a,[g&~L[1]&~L[4],g&L[1],g&L[4]],f'outfit-{k}-gear'))
