# Shared by weapon-art.py and female-poses.py.
import numpy as np
from PIL import Image
from scipy import ndimage as nd
M=np.array([255,0,255],float)
def key(im):  # same soft key as battle-art.py
  a=np.array(im.convert('RGB')).astype(float);ex=np.minimum(a[...,0],a[...,2])-a[...,1]
  al=np.clip((200-ex)/140,0,1);rgb=np.where(al[...,None]>0,(a-(1-al[...,None])*M)/np.maximum(al[...,None],1e-3),0)
  # glows keep a pink rim after un-mixing: pull the leftover magenta out of soft pixels
  spill=np.clip(np.minimum(rgb[...,0],rgb[...,2])-rgb[...,1],0,255)*(al<.95);rgb[...,0]-=spill;rgb[...,2]-=spill*.5
  return Image.fromarray(np.dstack([np.clip(rgb,0,255),al*255]).astype(np.uint8))
def unpen(im,p0,p1,rad,boxes=(),left=0,teal_sleeve=True):
  """Takes a drawn pen (the line p0-p1, rad wide, plus boxes of light effects) out of a hand; skin, cloth and their outline stay."""
  f=np.array(im);(x0,y0),(x1,y1)=p0,p1;h,w=f.shape[:2];yy,xx=np.mgrid[:h,:w];r,g,b=[f[...,k].astype(int) for k in range(3)]
  t=np.clip(((xx-x0)*(x1-x0)+(yy-y0)*(y1-y0))/((x1-x0)**2+(y1-y0)**2),0,1)
  zone=np.hypot(xx-x0-t*(x1-x0),yy-y0-t*(y1-y0))<rad
  for a in boxes: zone|=(xx>=a[0])&(yy>=a[1])&(xx<a[2])&(yy<a[3])
  solid=f[...,3]>150
  warm=solid&(r-b>30)&(r-g>25);teal=solid&(r<75)&(b-g<62)&(b-g>8)&(g>45)&(b<185)&teal_sleeve
  keep=np.zeros_like(warm)
  for m,least in ((nd.binary_opening(warm),250),(teal,60)):
    lab,n=nd.label(m);size=nd.sum(m,lab,range(1,n+1));keep|=np.isin(lab,1+np.where(np.array(size)>least)[0])
  dark=solid&(r+g+b<230)&(b-r<70)
  keep|=nd.binary_dilation(keep,iterations=5)&(dark|(solid&(r-b>25)))
  f[zone&~keep&(xx>left)]=0
  lab,n=nd.label(f[...,3]>20,np.ones((3,3)));size=nd.sum(f[...,3]>20,lab,range(1,n+1));f[np.isin(lab,1+np.where(np.array(size)<400)[0])]=0  # loose sparkles
  return Image.fromarray(f)
