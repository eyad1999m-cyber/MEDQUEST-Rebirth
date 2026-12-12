# Usage: python3 scripts/avatar-beards.py <folder with the beard fronts and 'defult front.jpeg'> <out-dir>
# Each beard front is the default front plus facial hair, so the changed pixels are the beard.
# Output per beard: one 3-cell PNG (kept as drawn, skin part, hair part) cropped to the beard; print its offset in the 1024 frame for colors.ts.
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
  return m,skin,hair
if __name__=='__main__':
  out=sys.argv[2];man={}
  for k,f in B.items():
    a=np.array(Image.open(U+f+'.jpeg').convert('RGB')).astype(int)
    m,skin,hair=cut(a);other=m&~skin&~hair;ys,xs=np.where(m);x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    w,h=x1-x0,y1-y0;row=Image.new('RGBA',(3*w,h))
    for i,p in enumerate([other,skin,hair]):
      o=np.zeros((1024,1024,4),np.uint8);o[p,:3]=a[p];o[...,3]=p*255;row.paste(Image.fromarray(o[y0:y1,x0:x1]),(i*w,0))
    row.save(f'{out}/beard-{k}.png',optimize=True)
    man[k]=[int(x0),int(y0)];print(k,man[k],w,h,int(other.sum()),int(skin.sum()),int(hair.sum()))
