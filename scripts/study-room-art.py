# Cuts the owner's study room art (project files study-room/src) into public/study-room.
# Usage: python3 scripts/study-room-art.py <src dir>
# Backgrounds are copied as webp; chair, desks and item sheets are keyed off magenta and cropped.
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
src, out = sys.argv[1], 'public/study-room'

def key(a, glow=False):
  R, G, B = a[..., 0], a[..., 1], a[..., 2]
  bg = (R - G > 90) & (B - G > 90) & (np.abs(R - B) < 90)
  if glow: bg |= (R > 225) & (B > 140) & (G < 200) & (B - G > -15)  # the basic lamp's light cone over magenta
  fg = ~bg
  for _ in range(3):  # peel JPEG fringe pixels tinted toward magenta
    fg &= ~(fg & nd.binary_dilation(~fg) & (np.minimum(R, B) - G > 45))
  l, n = nd.label(fg); sz = nd.sum(fg, l, range(1, n + 1))
  return np.isin(l, [i + 1 for i, s in enumerate(sz) if s > 400])

def save(a, fg, name):
  ys, xs = np.nonzero(fg)
  box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
  rgba = np.dstack([a, fg * 255]).astype(np.uint8)
  Image.fromarray(rgba).crop(box).save(f'{out}/{name}.webp', lossless=True)
  print(name, box)

for t in ['night', 'cafe', 'rooftop', 'lab']:
  Image.open(f'{src}/bg-{t}.jpg').convert('RGB').save(f'{out}/{t}.webp', quality=86, method=6)
  a = np.array(Image.open(f'{src}/desk-{t}.jpg').convert('RGB')).astype(int); save(a, key(a), f'desk-{t}')
a = np.array(Image.open(f'{src}/chair.jpg').convert('RGB')).astype(int); save(a, key(a), 'chair')
names = ['laptop', 'tablet', 'books', 'headphones', 'lamp']
for tier in ['basic', 'premium']:
  a = np.array(Image.open(f'{src}/items-{tier}.jpg').convert('RGB')).astype(int); fg = key(a, tier == 'basic')
  # Items stand in 5 columns; a column's pixels make one item.
  cols = np.nonzero(fg.any(0))[0]; gaps = np.nonzero(np.diff(cols) > 15)[0]
  spans = np.split(cols, gaps + 1); assert len(spans) == 5, len(spans)
  for name, s in zip(names, spans):
    if name == 'headphones': continue  # owner dropped headphones
    m = np.zeros_like(fg); m[:, s.min():s.max() + 1] = fg[:, s.min():s.max() + 1]
    save(a, m, f'{name}-{tier}')

# Seated legs per outfit (owner's "skins idea/study room" 1..8 jpegs), same 464x410 crop for all so feet line up.
legs = {'student': '\u0637\u0627\u0644\u0628 \u0639\u0627\u062f\u064a.jpeg', 'resident': '2.jpeg', 'navy': '3.jpeg', 'blue': '4.jpeg', 'surgeon': '5.jpeg', 'emergency': '6.jpeg', 'researcher': '7.jpeg', 'legendary': '8..jpeg'}
def legs_cut(dirpath):
  for k, f in legs.items():
    a = np.array(Image.open(f'{dirpath}/{f}').convert('RGB')).astype(int); fg = key(a)
    Image.fromarray(np.dstack([a, fg * 255]).astype(np.uint8)).crop((280, 590, 744, 1000)).save(f'{out}/legs-{k}.webp', lossless=True)
if len(sys.argv) > 3: legs_cut(sys.argv[3])

# Timer sprite sheets (owner's "skins idea/study room/timer"): 8 cells each (7 stages + golden finish).
# Usage: python3 scripts/study-room-art.py <src> public/study-room <legs dir> <timer dir>
timers = {'tree': '\u0634\u062c\u0631\u0647', 'candle': '\u0634\u0645\u0639\u0647', 'ice': '\u062a\u0644\u062c', 'potion': '\u062c\u0631\u0639\u0647', 'hourglass': '\u0633\u0627\u063a\u0647 \u0631\u0645\u0644\u064a\u0647', 'fireplace': 'fireplace'}
def timers_cut(dirpath):
  import os; os.makedirs(f'{out}/timers', exist_ok=True)
  for k, f in timers.items():
    a = np.array(Image.open(f'{dirpath}/{f}.jpeg').convert('RGB')).astype(int); fg = key(a)
    cols = np.nonzero(fg.any(0))[0]; spans = np.split(cols, np.nonzero(np.diff(cols) > 10)[0] + 1); assert len(spans) == 8, (k, len(spans))
    rgba = np.dstack([a, fg * 255]).astype(np.uint8); ys = np.nonzero(fg.any(1))[0]
    y0, y1 = ys.min(), ys.max() + 1; w = max(s.max() - s.min() + 1 for s in spans) + 4  # same canvas for every stage, bottoms aligned
    for i, s in enumerate(spans):
      cell = rgba[y0:y1, s.min():s.max() + 1]; canvas = Image.new('RGBA', (w, y1 - y0))
      canvas.paste(Image.fromarray(cell), ((w - cell.shape[1]) // 2, 0)); canvas.save(f'{out}/timers/{k}-{i}.webp', lossless=True)
if len(sys.argv) > 4: timers_cut(sys.argv[4])
