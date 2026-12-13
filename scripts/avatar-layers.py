# Usage: python3 scripts/avatar-layers.py <master-front.png> <out-dir>  (needs Pillow, NumPy, SciPy)
# Splits the master front view into aligned RGBA layers: base, skin, eyes, iris, hair.
import sys,json,numpy as np
from PIL import Image
from scipy import ndimage as nd
src,out=sys.argv[1],sys.argv[2]
a=np.array(Image.open(src).convert('RGB')).astype(int);H,W,_=a.shape
R,G,B=a[...,0],a[...,1],a[...,2];mx=a.max(2);C=mx-a.min(2)
yy,xx=np.mgrid[:H,:W]
lab,n=nd.label((C<45)&(mx>70)&(mx<235))
fg=nd.binary_opening(~np.isin(lab,list(set(np.unique(np.r_[lab[0],lab[-1],lab[:,0],lab[:,-1]]))-{0})),iterations=2)
eye=np.zeros_like(fg)
for x0,x1 in [(424,483),(539,594)]: eye[282:334,x0:x1]=1
eye&=fg
warm=fg&(R>G)&(R-B>35)&(mx>=50)
skin=warm&(G>=B-12)&(G>=0.66*R)&(R>170)
eye&=~skin
cand=fg&(R>G)&(G>=B-30)&(R-B>-5)&(mx>=50)&~skin&~eye&(yy<420)
core=nd.binary_opening(cand,iterations=3)
cl,cn=nd.label(core);sz=nd.sum(core,cl,range(1,cn+1))
core=np.isin(cl,[i+1 for i,s in enumerate(sz) if s>2500])
hairzone=nd.binary_dilation(core,iterations=4)
near=nd.distance_transform_edt(~skin)<=14
skin|=warm&near&(R>140)&~eye&~(hairzone&(G-B<12))
skin|=eye&warm&(R>200)
eye&=~skin
sl,sn=nd.label(skin);ssz=nd.sum(skin,sl,range(1,sn+1))
zone=nd.binary_dilation(core,iterations=10)
stray=np.isin(sl,[i+1 for i,v in enumerate(ssz) if v<1500])&zone
skin&=~stray;cand|=stray
holes=nd.binary_fill_holes(skin)&~skin&(mx>=110)&~eye   # mouth, nose: enclosed warm detail
skin|=holes&warm
bright=((mx>150)|((mx>100)&(C<70)&(B>=G)))&~((R-B>20)&(mx<200))
inner=nd.binary_erosion(nd.binary_fill_holes(eye&~skin),iterations=6)
eye&=~skin
iris=eye&~skin&inner&~bright
eyes=eye&~skin&~iris
hair=cand&(hairzone|stray)&~skin
skin|=fg&~hair&~eye&(R>G)&(R-B>30)&(R>110)&(nd.distance_transform_edt(~skin)<=10)
base=fg&~skin&~eye&~hair
def save(m,name):
  o=np.zeros((H,W,4),np.uint8);o[m,:3]=a[m];o[...,3]=m*255;Image.fromarray(o).save(f"{out}/{name}.png",optimize=True)
for m,nm in [(fg,'original'),(base,'base'),(skin,'skin'),(eyes,'eyes'),(iris,'iris'),(hair,'hair')]:save(m,nm)
assert not ((base&skin)|(skin&hair)|(eyes&iris)|(hair&eye)).any()
assert ((base|skin|eyes|iris|hair)==fg).all()
print({k:int(v.sum()) for k,v in dict(skin=skin,eyes=eyes,iris=iris,hair=hair,base=base).items()})
