# Usage: python3 scripts/avatar-fronts.py <front-on-magenta.jpeg> <style-name> <out-dir>  (one 1024x1024 front view; needs Pillow, NumPy, SciPy)
# Key out the flat magenta background and cut the front view into one 5-cell row: base, skin, eyes, iris, hair.
import sys,importlib.util,numpy as np
from pathlib import Path
from PIL import Image
from scipy import ndimage as nd
spec=importlib.util.spec_from_file_location('avatar_views',Path(__file__).with_name('avatar-views.py'))
views=importlib.util.module_from_spec(spec);spec.loader.exec_module(views)
def magenta_fg(a):
  R,G,B=a[...,0],a[...,1],a[...,2]
  mag=(R-G>90)&(B-G>90)&(np.abs(R-B)<90)
  # Background = every magenta patch, including gaps enclosed by the figure (between arm and coat, between legs).
  lab,n=nd.label(mag);sz=nd.sum(mag,lab,range(1,n+1))
  fg=~np.isin(lab,[i+1 for i,v in enumerate(sz) if v>=12])
  for _ in range(3):  # peel JPEG fringe pixels tinted toward magenta
    fg&=~(fg&nd.binary_dilation(~fg)&(np.minimum(R,B)-G>45))
  fg=nd.binary_opening(fg,iterations=1)
  l,n=nd.label(fg);sz=nd.sum(fg,l,range(1,n+1))
  return np.isin(l,[i+1 for i,s in enumerate(sz) if s>5000])
if __name__=='__main__':
  src,name,out=sys.argv[1],sys.argv[2],sys.argv[3]
  a=np.array(Image.open(src).convert('RGB')).astype(int);fg=magenta_fg(a)
  L=views.layers(a,fg,'front',4,name=='bald')
  assert ((L[0]|L[1]|L[2]|L[3]|L[4])==fg).all()
  H,W=fg.shape;row=Image.new('RGBA',(W*5,H))
  for i,m in enumerate(L):
    o=np.zeros((H,W,4),np.uint8);o[m,:3]=a[m];o[...,3]=m*255;row.paste(Image.fromarray(o),(i*W,0))
  row.save(f'{out}/{name}-front.png',optimize=True)
  print(name,[int(x.sum()) for x in L])
