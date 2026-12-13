# Usage: python3 scripts/avatar-views.py <turnaround.png> <style-name> <out-dir>  (front, left, right, back in one row; needs Pillow, NumPy, SciPy)
# Split each turnaround sheet into 4 views and cut each view into base/skin/eyes/iris/hair layers.
import sys,glob,numpy as np
from PIL import Image
from scipy import ndimage as nd
from avatar_split import fgmask
VIEWS=['front','left','right','back']
def layers(a,fg,view,k,bald=False):
  H,W,_=a.shape;R,G,B=a[...,0],a[...,1],a[...,2];mx=a.max(2);C=mx-a.min(2);yy=np.mgrid[:H,:W][0]
  ys=np.where(fg.any(1))[0];top,bot=ys[0],ys[-1];head=top+0.42*(bot-top)
  warm=fg&(R>G)&(R-B>35)&(mx>=50)
  skin=warm&(G>=B-12)&(G>=0.66*R)&(R>170)
  eye=np.zeros_like(fg)
  if view!='back':
    scl=fg&(mx>200)&(C<70)&(yy<head)&(yy>top+0.12*(bot-top))&nd.binary_dilation(skin,iterations=k*3)
    holes=nd.binary_fill_holes(skin)&~skin&(yy<head)
    hl,hn=nd.label(holes)
    hit=set(np.unique(hl[scl&holes]))-{0}
    eye=np.isin(hl,list(hit))
    box=np.zeros_like(eye);loose=np.zeros_like(eye)
    sc,_=nd.label(nd.binary_dilation(scl,iterations=k))
    for o in nd.find_objects(sc):
      b=np.zeros_like(eye);b[max(0,o[0].start-3*k):o[0].stop+2*k,max(0,o[1].start-5*k):o[1].stop+5*k]=1
      blob=scl[o].sum()
      if blob<10*k*k or blob>120*k*k: continue
      box|=b
      if not (scl&holes&b).any(): loose|=b&fg&~skin&(mx<230)  # eye not enclosed by skin (hair touches it)
    eye=(eye|loose)&box
    eye&=fg
  skin|=eye&warm&(R>200);eye&=~skin
  cand=fg&(R>G)&(G>=B-30)&(R-B>-5)&(mx>=50)&((C>=30)|(mx<110))&~skin&~eye&(yy<head)
  core=nd.binary_opening(cand,iterations=3)
  cl,cn=nd.label(core);sz=nd.sum(core,cl,range(1,cn+1))
  mR=nd.mean(R,cl,range(1,cn+1))
  core=np.isin(cl,[i+1 for i,v in enumerate(sz) if v>max(400,60*k*k) and mR[i]<175])
  hairzone=nd.binary_dilation(core,iterations=2*k+1)
  near=nd.distance_transform_edt(~skin)<=5*k
  skin|=warm&near&(R>140)&~eye&~(hairzone&(G-B<12))
  sl,sn=nd.label(skin);ssz=nd.sum(skin,sl,range(1,sn+1))
  stray=np.zeros_like(skin)
  for i,sl_ in enumerate(nd.find_objects(sl)):
    if ssz[i]>=150*k*k: continue
    comp=sl==i+1;ring=nd.binary_dilation(comp,iterations=k)&~comp
    if cand[ring].mean()>0.6: stray|=comp
  skin&=~stray;cand|=stray
  skin|=nd.binary_fill_holes(skin)&~skin&(mx>=110)&~eye&warm
  hair=cand&(hairzone|stray)&~skin
  dk=nd.binary_opening(fg&(mx<70)&~eye&(nd.distance_transform_edt(fg)>3*k),iterations=2*k)
  dl,dn=nd.label(dk);dsz=nd.sum(dk,dl,range(1,dn+1))
  touch=set(np.unique(dl[nd.binary_dilation(hair,iterations=2*k)]))-{0}
  hair|=np.isin(dl,[i for i in touch if dsz[i-1]>200*k*k])&~skin
  ey=np.where(eye.any(1))[0];eyeline=ey.min() if len(ey) else top+0.25*(bot-top)
  low=hair&(yy>eyeline)&(R>150)&((G-B>=15)|(R-G>80))
  hair&=~low;skin|=low
  frac=nd.uniform_filter(skin.astype(float),size=6*k+1)
  ear=hair&(yy>eyeline)&(frac>0.45)  # ear detail surrounded by skin, not hair
  hair&=~ear;skin|=ear
  wl,wn=nd.label(fg&~hair&~eye&(R>G)&(R-B>30)&(R>110))
  skin|=np.isin(wl,list(set(np.unique(wl[skin]))-{0}))
  eye&=~skin
  bright=((mx>150)|((mx>100)&(C<70)&(B>=G)))&~((R-B>20)&(mx<200))
  inner=nd.binary_erosion(nd.binary_fill_holes(eye),iterations=max(1,2*k//2))
  iris=eye&inner&~bright
  el,en=nd.label(eye)
  for i in range(1,en+1):
    sy=np.where((el==i)&scl)[0] if view!='back' else []
    if len(sy): iris&=~((el==i)&(yy<sy.min()-k))
  eyes=eye&~iris
  base=fg&~skin&~eye&~hair
  if bald: skin|=hair;hair=hair&False;base=fg&~skin&~eye
  return [base,skin,eyes,iris,hair]
def pack(a,masks,cw,ch):
  ys,xs=np.where(masks[0]|masks[1]|masks[2]|masks[3]|masks[4])
  cx=(xs.min()+xs.max())//2;b=ys.max()
  out=Image.new('RGBA',(cw*5,ch))
  for i,m in enumerate(masks):
    o=np.zeros(a.shape[:2]+(4,),np.uint8);o[m,:3]=a[m];o[...,3]=m*255
    im=Image.fromarray(o).crop((cx-cw//2,b+8-ch,cx-cw//2+cw,b+8))
    out.paste(im,(i*cw,0))
  return out
if __name__=='__main__':
  src,name,out=sys.argv[1],sys.argv[2],sys.argv[3]
  a=np.array(Image.open(src).convert('RGB')).astype(int);fg=fgmask(a);W=a.shape[1]
  for v,view in enumerate(VIEWS):
    m=fg.copy();m[:,:v*W//4]=0;m[:,(v+1)*W//4:]=0
    L=layers(a,m,view,2,name=='bald')
    assert not (L[0]&L[1]).any() and ((L[0]|L[1]|L[2]|L[3]|L[4])==m).all()
    pack(a,L,320,736).save(f'{out}/{name}-{view}.png',optimize=True)
    print(name,view,[int(x.sum()) for x in L])
