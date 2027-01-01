# Usage: python3 scripts/avatar-legendary.py <legendary front on magenta.jpeg> <public/avatar dir>  (needs Pillow, NumPy, SciPy)
# Own-head outfit like avatar-outfits.py, without needing the default front: skin = face plus the bare hands.
# Also cuts the floating sparkles and caduceus into outfit-legendary-fx.png so the app can animate them.
import sys,importlib.util,numpy as np
from pathlib import Path
from PIL import Image
from scipy import ndimage as nd
def load(name):
  spec=importlib.util.spec_from_file_location(name.replace('-','_'),Path(__file__).with_name(name+'.py'))
  m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
fr,views=load('avatar-fronts'),load('avatar-views')
src,out=sys.argv[1],sys.argv[2].rstrip('/')+'/'
a=np.array(Image.open(src).convert('RGB')).astype(int);fg=fr.magenta_fg(a);L=views.layers(a,fg,'front',4)
base,skin,eyes,iris,hair=L
l,n=nd.label(skin);cy=nd.center_of_mass(skin,l,range(1,n+1));sz=nd.sum(skin,l,range(1,n+1))
keep=[i+1 for i in range(n) if sz[i]>200 and (cy[i][0]<390 or 600<cy[i][0]<720)]  # face and ears, hands; not gold trim
sk=np.isin(l,keep);L=[base|(skin&~sk),sk,eyes,iris,hair]
assert ((L[0]|L[1]|L[2]|L[3]|L[4])==fg).all()
row=Image.new('RGBA',(5*1024,1024))
for i,m in enumerate(L):
  o=np.zeros((1024,1024,4),np.uint8);o[m,:3]=a[m];o[...,3]=m*255;row.paste(Image.fromarray(o),(i*1024,0))
row.save(out+'outfit-legendary-head.png',optimize=True)
R,G,B=a[...,0],a[...,1],a[...,2]
fx=~((R-G>90)&(B-G>90)&(np.abs(R-B)<90))&~nd.binary_dilation(fg,iterations=6)
for _ in range(2): fx&=~(fx&nd.binary_dilation(~fx)&(np.minimum(R,B)-G>45))
l,n=nd.label(nd.binary_dilation(fx,iterations=2));sz=nd.sum(fx,l,range(1,n+1))
fx&=np.isin(l,[i+1 for i,s in enumerate(sz) if s>=6])
o=np.zeros((1024,1024,4),np.uint8);o[fx,:3]=a[fx];o[...,3]=fx*255
Image.fromarray(o).save(out+'outfit-legendary-fx.png',optimize=True)
print([int(m.sum()) for m in L],int(fx.sum()),n)
