# Usage: python3 scripts/avatar-beards.py <folder with the beard fronts and 'defult front.jpeg'> <out-dir>
# Each beard front is the default front plus facial hair, so the changed pixels are the beard.
# Output per beard: one 3-cell PNG (kept as drawn, skin part, hair part) cropped to the beard, plus beard-<id>-shaved.png without
# its own mustache when it has one; prints each offset in the 1024 frame for colors.ts.
import sys,numpy as np
from PIL import Image
from scipy import ndimage as nd
import importlib.util
from pathlib import Path
spec=importlib.util.spec_from_file_location('avatar_fronts',Path(__file__).with_name('avatar-fronts.py'))
fr=importlib.util.module_from_spec(spec);spec.loader.exec_module(fr);magenta_fg=fr.magenta_fg
U=sys.argv[1].rstrip('/')+'/'
B={'stubble':'light stubble front','pencil':'Thin pencil mustache front','chevron':'chevron mustache front','handlebar':'handlebar mustache front',
   'goatee':'goatee','chinstrap':'chin strap beard front','boxed':'Short boxed beard','full':'Full beard','wizard':'long wizard beard'}
d=np.array(Image.open(U+'defult front.jpeg').convert('RGB')).astype(int)
yy=np.arange(1024)[:,None]
def cut_stubble(a):
  # Stubble is fine specks on skin: keep only the changed specks (no hole filling), all as hair, drawn half see-through.
  df=np.abs(a-d).sum(2);m=(df>45)&(yy>328)&magenta_fg(a)
  l,n=nd.label(nd.binary_dilation(m,iterations=6));sz=nd.sum(m,l,range(1,n+1))
  m&=np.isin(l,[i+1 for i,v in enumerate(sz) if v>150])
  return m,np.zeros_like(m),m
def cut(a):
  df=np.abs(a-d).sum(2)
  m=(df>70)&(yy>328)
  m=nd.binary_opening(m,iterations=1)
  l,n=nd.label(nd.binary_dilation(m,iterations=6))  # group nearby strands, drop isolated JPEG noise
  sz=nd.sum(m,l,range(1,n+1));keep=np.isin(l,[i+1 for i,s in enumerate(sz) if s>150])
  m=nd.binary_closing(m,iterations=2)&keep
  m=nd.binary_fill_holes(m)&keep&magenta_fg(a)  # holes too: an unchanged pixel inside the beard must still cover the face below
  # Add the beard's own dark outline where it matches the plain face, so the face's outline below can't peek through.
  m|=nd.binary_dilation(m,iterations=3)&(a.max(2)<130)&(yy>328)&magenta_fg(a)
  R,G,Bc=a[...,0],a[...,1],a[...,2]
  # Changed pixels are beard unless they are coat (teal, or light and gray) or skin that only shifted a little.
  mx,mn=a.max(2),a.min(2)
  coat=m&(((G>R+10)&(Bc>R))|((Bc>R)&(mx>150))|((mn>170)&(mx-mn<45)))  # teal scrubs, lavender shade, white coat
  skin=m&~coat&(R>170)&(G>=0.66*R)&(df<75)
  l,n=nd.label(skin);sz=nd.sum(skin,l,range(1,n+1))
  skin=np.isin(l,[i+1 for i,v in enumerate(sz) if v>=40])  # lone skin-toned specks inside the beard are beard highlights
  hair=m&~coat&~skin
  return m&~coat,skin,hair  # coat pixels are left out: the outfit below draws its own clothes
MUSTACHES=['pencil','chevron','handlebar']
def save(a,parts,name,out):
  m=np.logical_or.reduce(parts);ys,xs=np.where(m);x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
  w,h=x1-x0,y1-y0;row=Image.new('RGBA',(3*w,h))
  for i,p in enumerate(parts):
    o=np.zeros((1024,1024,4),np.uint8);o[p,:3]=a[p];o[...,3]=p*255;row.paste(Image.fromarray(o[y0:y1,x0:x1]),(i*w,0))
  row.save(f'{out}/{name}.png',optimize=True);return [int(x0),int(y0)]
if __name__=='__main__':
  out=sys.argv[2];cuts={k:(np.array(Image.open(U+f+'.jpeg').convert('RGB')).astype(int),) for k,f in B.items()}
  cuts={k:(a,*(cut_stubble(a) if k=='stubble' else cut(a))) for k,(a,) in cuts.items()}
  # Upper-lip zone: where any mustache sits. A beard drawn with a picked mustache loses its own mustache there.
  lip=nd.binary_dilation(np.logical_or.reduce([cuts[k][1] for k in MUSTACHES]),iterations=2)
  for k,(a,m,skin,hair) in cuts.items():
    other=m&~skin&~hair
    print(k,save(a,[other,skin,hair],f'beard-{k}',out))
    if k not in MUSTACHES+['wizard'] and (m&lip).sum()>500:  # wizard keeps its own mustache
      print(k,'shaved',save(a,[other&~lip,skin&~lip,hair&~lip],f'beard-{k}-shaved',out))
