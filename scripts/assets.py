"""Run from repository root with Pillow and numpy. Originals remain read-only."""
from pathlib import Path
import json
import numpy as np
from PIL import Image, ImageOps, ImageDraw

root=Path("assets")
src=root/"source/desk-rush"
out=root/"processed"
for d in ['characters/male','characters/female','environment','obstacles','collectibles','vfx','audio','ui']:
    (out/d).mkdir(parents=True,exist_ok=True)
(root/'manifests').mkdir(exist_ok=True)
inventory={}
animations={}
for p in src.glob('*.png'):
    im=Image.open(p).convert('RGBA')
    inventory[p.name]=dict(size=im.size,alpha=im.getchannel('A').getextrema(),outputs=[])

def write(im,path,source):
    im.save(out/(path+'.png'),optimize=True)
    inventory[source]['outputs'].append(path+'.png')

def keyed(name):
    im=Image.open(src/name).convert('RGBA')
    a=np.array(im)
    r,g,b=a[:,:,:3].astype(float).transpose(2,0,1)
    pink=np.minimum(r,b)-g
    a[pink>78]=0
    fringe=(pink>24)&(pink<=78)
    for k in [0,2]:
        a[:,:,k][fringe]-=(pink[fringe]-18).astype('uint8')
    return Image.fromarray(a)

def cuts(counts):
    n=len(counts)
    # Find clear gutters near thirds. Fail if they intersect content.
    points=[0]
    for center in [n//3,2*n//3]:
        best=min(range(center-n//10,center+n//10),key=lambda i:(counts[i],abs(i-center)))
        if counts[best]>3: raise ValueError(('overlap',center,best,counts[best]))
        points.append(best)
    return points+[n]

def split(name):
    im=keyed(name)
    a=np.asarray(im)[:,:,3]>0
    ys=cuts(a.sum(1))
    for t,b in zip(ys,ys[1:]):
        xs=cuts(a[t:b].sum(0))
        for l,r in zip(xs,xs[1:]):
            part=im.crop((l,t,r,b))
            yield part.crop(part.getbbox())

states={'Rear Idle':[0],'Rear Run':[1,2,3,9],'Rear Jump':[1,4,4,4,3],
'Rear Slide':[5],'Rear Dodge Left':[1,2,3],'Rear Dodge Right':[3,9,1],
'Rear Hit':[6],'Wrong Answer':[8],'Rear Fall':[6,8],'Rear Get Up':[8,0],
'Victory':[7],'Defeat':[8]}
for gender in ['male','female']:
    source=gender+'.png'
    frames=list(split(source))
    print(gender,[f.size for f in frames])
    frames.append(ImageOps.mirror(frames[2]))
    factor=min(1,216/frames[0].height,244/max(max(f.size) for f in frames))
    atlas=Image.new('RGBA',(1280,512))
    for i,f in enumerate(frames):
        f=f.resize(tuple(round(v*factor) for v in f.size),Image.Resampling.NEAREST)
        atlas.paste(f,(256*(i%5)+128-f.width//2,256*(i//5)+248-f.height))
    path='characters/'+gender+'/rear'
    write(atlas,path,source)
    for state,ids in states.items():
        fps=8 if state=='Rear Run' else 5 if state=='Rear Jump' else 10
        loop=state in ('Rear Idle','Rear Run')
        after={'Rear Hit':'Wrong Answer','Wrong Answer':'Rear Run or Defeat','Rear Fall':'Rear Get Up','Defeat':'Results','Victory':'Results'}.get(state,'Rear Run')
        id=gender+':'+state
        animations[id]=dict(id=id,gender=gender.title(),animation=state,direction='rear',frameCount=len(ids),width=256,height=256,anchor=dict(x=128,y=248),fps=fps,durationMs=1000/fps,loop=loop,transition=after,source=source,atlas=path+'.png',status='Temporary generated poses + procedural motion',frames=[dict(x=i%5*256,y=i//5*256,offset=dict(x=0,y=0)) for i in ids])
for path,im in zip(['obstacles/ruler','obstacles/desk','obstacles/books','obstacles/crate','obstacles/barrier','obstacles/bar','environment/plant','environment/anatomy','environment/scope'],split('props.png')):
    write(im,path,'props.png')
write(Image.open(src/'room.png'),'environment/room','room.png')

# Individually reviewed poster regions. Flood only edge-connected dark background.
def isolate(source,box,path):
    im=Image.open(src/source).convert('RGBA').crop(box)
    a=np.array(im)
    mask=Image.fromarray((a[:,:,:3].max(2)<82).astype('uint8')).copy()
    for x,y in [(0,0),(im.width-1,0),(0,im.height-1),(im.width-1,im.height-1)]:
        if mask.getpixel((x,y))==1: ImageDraw.floodfill(mask,(x,y),2)
    a[np.asarray(mask)==2]=0
    if path=='vfx/xp-ring': a[a[:,:,:3].max(2)<96]=0
    im=Image.fromarray(a)
    write(im.crop(im.getbbox()),path,source)
pack='MedQuest Doctor Animation Pack-2.png'
regions={
    'collectibles/coin':(1150,607,1206,662),
    'collectibles/xp':(1226,607,1282,662),
    'collectibles/boost':(1304,607,1360,662),
    'collectibles/heart':(1382,607,1438,662),
    'collectibles/gate':(1462,607,1518,662),
    'collectibles/shield':(997,949,1044,1001),
    'vfx/xp-ring':(864,771,929,823),
    'obstacles/traffic':(1145,513,1218,563),
}
for path,region in regions.items():
    isolate(pack,region,path)
    inventory[pack].setdefault('regions',{})[path]=region
for name,obj in [('ASSET_MANIFEST',inventory),('ANIMATION_MANIFEST',animations)]:
    (root/'manifests'/(name+'.json')).write_text(json.dumps(obj,indent=2))


