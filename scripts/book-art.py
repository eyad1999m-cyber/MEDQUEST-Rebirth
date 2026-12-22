# Usage: python3 scripts/book-art.py <dir with bestiary-closed.png, timer-closed.png, book-open.png>  (needs Pillow, NumPy, SciPy)
# Cuts the owner's pixel art books (flat magenta) into public/books: closed books, their flat front covers,
# the open spread and its two blank pages, plus a navy spread for the timer book.
import sys,numpy as np
from pathlib import Path
from PIL import Image
sys.path.insert(0,str(Path(__file__).parent))
from weapon_key import key
src,out=Path(sys.argv[1]),Path(__file__).resolve().parent.parent/'public/books';out.mkdir(exist_ok=True)
def load(n,size):
  im=Image.open(src/f'{n}.png').convert('RGB')
  return im if im.size==size else im.resize(size,Image.LANCZOS)
def save(im,n,w): im.resize((w,round(im.height*w/im.width)),Image.LANCZOS).save(out/f'{n}.webp',quality=92,method=6)
for n in ['bestiary','timer']:
  im=load(f'{n}-closed',(2000,2000));cut=key(im);box=cut.getbbox();print(n,box)
  save(cut.crop(box),f'{n}-closed',460)
  save(im.crop((575,406,1393,1647)),f'{n}-front',395)
im=load('book-open',(2000,1333))
spread=key(im).crop((283,203,1719,1267))
save(spread,'open-burgundy',1200)
a=np.array(spread).astype(float);r,g,b=a[...,0],a[...,1],a[...,2]
leather=(r>1.7*g)&(r<165)
a[leather,0],a[leather,1],a[leather,2]=g[leather]*.8,g[leather]*1.1+4,r[leather]*.85
save(Image.fromarray(a.astype(np.uint8),'RGBA'),'open-navy',1200)
save(spread.crop((107,35,715,845)),'page-left',508);save(spread.crop((715,35,1323,845)),'page-right',508)
