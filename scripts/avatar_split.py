import sys,glob,numpy as np
from PIL import Image
from scipy import ndimage as nd
def fgmask(a):
  mx=a.max(2);C=mx-a.min(2)
  barrier=nd.binary_dilation(mx<110,iterations=2)
  lab,n=nd.label(~barrier&(C<48)&(mx>60)&(mx<200))
  edge=set(np.unique(np.r_[lab[0],lab[-1],lab[:,0],lab[:,-1]]))-{0}
  bg=np.isin(lab,list(edge))
  bg=nd.binary_dilation(bg,iterations=2)&(C<48)&(mx>60)&(mx<200)&~(mx<110)|bg  # regrow into the 2px barrier halo
  # enclosed gaps (e.g. between legs): large neutral gray pockets
  pl,pn=nd.label(~bg&(C<22)&(mx>100)&(mx<190))
  sz=nd.sum(pl>0,pl,range(1,pn+1))
  cy=nd.center_of_mass(pl>0,pl,range(1,pn+1))
  ys=np.where((~bg).any(1))[0];low=ys[0]+0.72*(ys[-1]-ys[0])
  bg|=np.isin(pl,[i+1 for i,s in enumerate(sz) if s>400 and cy[i][0]>low])
  fg=nd.binary_opening(~bg,iterations=1)
  for _ in range(4):  # peel neutral-gray drop-shadow pixels off the silhouette edge
    fg&=~(fg&nd.binary_dilation(~fg)&(C<28)&(mx>60)&(mx<200))
  l,n=nd.label(fg);sz=nd.sum(fg,l,range(1,n+1))
  return np.isin(l,[i+1 for i,s in enumerate(sz) if s>3000])
if __name__=='__main__':
  fs=sorted(glob.glob('/mnt/user-data/uploads/hair/*.png'))
  sheet=Image.new('RGB',(1344,378*4),(255,0,255))
  for i,f in enumerate(fs):
    a=np.array(Image.open(f).convert('RGB')).astype(int);fg=fgmask(a)
    o=np.zeros_like(a);o[:]=(255,0,255);o[fg]=a[fg]
    sheet.paste(Image.fromarray(o.astype('uint8')).resize((672,378)),((i%2)*672,(i//2)*378))
    l,n=nd.label(fg);print(i,n)
  sheet.save('fg.jpg')
