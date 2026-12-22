"""Owner's hospital building (hospital-outside.png, magenta background) placed in a street scene drawn here
-> public/hospital/outside.webp and outside-night.webp. Usage: python scripts/outside-art.py <folder of PNGs>.
The street is drawn at half size without smoothing, then doubled, so its pixels match the owner's art."""
import random
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

src, out = Path(sys.argv[1]), Path(__file__).parent.parent / "public/hospital/outside.webp"
random.seed(4)
W, H, CX, CY = 800, 552, 400, 306  # CX, CY: middle of the hospital's plot
A, ROAD, WALK, DROP = 119, 58, 13, 11  # half plot, street width, pavement width, height of the plot above the street
LINE = "#23303a"

def P(u, v, z=0):
    """Ground position (u: right-down, v: left-down) to the picture, 2:1 isometric like the owner's art."""
    return CX + u - v, CY + DROP + (u + v) / 2 - z

scene = Image.new("RGB", (W, H), "#79a34c")
d = ImageDraw.Draw(scene)
quad = lambda u0, v0, u1, v1, z=0: [P(u0, v0, z), P(u1, v0, z), P(u1, v1, z), P(u0, v1, z)]

for _ in range(2600):  # grass
    x, y = random.randrange(W), random.randrange(H)
    d.line([(x, y), (x + random.randrange(3), y)], fill=random.choice(("#6b9443", "#88b257", "#6f9a46")))

FAR, a, b = 700, A, A + ROAD
for lo, hi in ((-b, -a), (a, b)):  # pavements first, then asphalt over them
    d.polygon(quad(lo - WALK, -FAR, hi + WALK, FAR), fill="#b9b3a5", outline=LINE)
    d.polygon(quad(-FAR, lo - WALK, FAR, hi + WALK), fill="#b9b3a5", outline=LINE)
for lo, hi in ((-b, -a), (a, b)):  # pavement joints
    for t in range(-FAR, FAR, 20):
        for e in (lo - WALK, hi):
            d.line([P(e, t), P(e + WALK, t)], fill="#9c9688")
            d.line([P(t, e), P(t, e + WALK)], fill="#9c9688")
for lo, hi in ((-b, -a), (a, b)):
    d.polygon(quad(lo, -FAR, hi, FAR), fill="#4d5157", outline=LINE)
    d.polygon(quad(-FAR, lo, FAR, hi), fill="#4d5157", outline=LINE)
for m in (-(a + b) / 2, (a + b) / 2):  # plain asphalt where streets cross
    for n in (-(a + b) / 2, (a + b) / 2):
        h = ROAD / 2 - 1
        d.polygon(quad(m - h, n - h, m + h, n + h), fill="#4d5157")
for _ in range(1500):  # asphalt grain
    x, y = random.randrange(W), random.randrange(H)
    if scene.getpixel((x, y)) == (0x4d, 0x51, 0x57):
        d.point((x, y), fill=random.choice(("#575c62", "#44484e")))
crossing = lambda t: any(abs(t - s * (a + b) / 2) < ROAD / 2 + 24 for s in (-1, 1))
for m in (-(a + b) / 2, (a + b) / 2):  # lane dashes and zebra crossings
    for t in range(-FAR, FAR, 22):
        if not crossing(t + 6):
            d.polygon(quad(m - 1, t, m + 1, t + 12), fill="#e6b94a")
            d.polygon(quad(t, m - 1, t + 12, m + 1), fill="#e6b94a")
    for n in (-(a + b) / 2, (a + b) / 2):
        for side in (-1, 1):
            z0 = n + side * (ROAD / 2 + 11)
            for k in range(-24, 25, 8):
                d.polygon(quad(m + k - 2, z0 - 6, m + k + 2, z0 + 6), fill="#e9e6dc")
                d.polygon(quad(z0 - 6, m + k - 2, z0 + 6, m + k + 2), fill="#e9e6dc")

# The owner's building, and a tree and a bush taken from the same picture.
im = Image.open(src / "hospital-outside.png").convert("RGB")
r, g, bl = im.split()
alpha = ImageChops.subtract(ImageChops.darker(r, bl), g).point(lambda v: 0 if v > 90 else 255).filter(ImageFilter.MinFilter(3))
im.putalpha(alpha)
V = 2048 / 1932  # measured on a 1932px view of the picture
SCALE = 8 * A / (1804 * V)  # its plot is 1804 wide there

plant = ImageChops.lighter(ImageChops.subtract(g, bl), ImageChops.subtract(r, bl)).point(lambda v: 255 if v > 24 else 0)  # leaves and bark, not walls or paving
plant = plant.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(5))
def sprite(box, *shapes):
    m = Image.new("L", im.size, 0)
    for kind, pts in shapes:
        getattr(ImageDraw.Draw(m), kind)([(x * V, y * V) for x, y in pts], fill=255)
    s = im.copy()
    s.putalpha(ImageChops.multiply(ImageChops.multiply(alpha, plant), m))
    s = s.crop(tuple(round(c * V) for c in box))
    return s.resize((round(s.width * SCALE), round(s.height * SCALE)), Image.LANCZOS)
tree = sprite((170, 898, 354, 1180), ("polygon", [(170, 898), (354, 898), (354, 1040), (318, 1072), (170, 1076)]), ("polygon", [(250, 1070), (280, 1070), (272, 1150), (284, 1174), (246, 1174), (256, 1150)]))
bush = sprite((470, 1156, 554, 1234), ("ellipse", [(472, 1157), (552, 1232)]))

def house(u, v, w, l, floors, wall, side, roof):
    h, u1, v1 = floors * 26 + 6, u + w, v + l
    d.polygon(quad(u + 6, v - 4, u1 + 10, v1 + 4), fill="#5f853c")  # shadow
    d.polygon([P(u, v1), P(u1, v1), P(u1, v1, h), P(u, v1, h)], fill=wall, outline=LINE)
    d.polygon([P(u1, v), P(u1, v1), P(u1, v1, h), P(u1, v, h)], fill=side, outline=LINE)
    d.polygon(quad(u, v, u1, v1, h), fill=roof, outline=LINE)
    d.polygon(quad(u + 5, v + 5, u1 - 5, v1 - 5, h - 2), outline=side)
    for f in range(floors):
        z = f * 26 + 9
        for t in range(9, w - 12, 20):
            d.polygon([P(u + t, v1, z), P(u + t + 10, v1, z), P(u + t + 10, v1, z + 14), P(u + t, v1, z + 14)], fill="#f3cf86", outline="#35656e")
        for t in range(9, l - 12, 20):
            d.polygon([P(u1, v + t, z), P(u1, v + t + 10, z), P(u1, v + t + 10, z + 14), P(u1, v + t, z + 14)], fill="#e3bd77", outline="#35656e")

edge = b + WALK
for args in sorted([
    (-edge - 78, -175, 66, 84, 3, "#d8c4a4", "#c2ab89", "#a9705a"),
    (-edge - 78, -70, 66, 70, 2, "#cfd6d2", "#b4bfbb", "#6f8a92"),
    (-edge - 78, 25, 66, 90, 2, "#e0cdb0", "#c9b494", "#8c6a55"),
    (-175, -edge - 78, 84, 66, 2, "#d9d2c2", "#bfb7a5", "#7d8f7a"),
    (-70, -edge - 78, 70, 66, 3, "#dcc3a6", "#c4a98a", "#a9705a"),
    (25, -edge - 78, 90, 66, 2, "#cdd8da", "#b2c0c3", "#6f8a92"),
    (-330, 215, 80, 70, 2, "#dcc3a6", "#c4a98a", "#7d8f7a"),
    (215, -330, 70, 80, 2, "#e0cdb0", "#c9b494", "#a9705a"),
], key=lambda h: h[0] + h[1]):
    house(*args)

scene = scene.resize((W * 2, H * 2), Image.NEAREST).convert("RGBA")

def stand(s, u, v):
    x, y = P(u, v)
    scene.paste(s, (round(x * 2 - s.width / 2), round(y * 2 - s.height + 4)), s)

lamps = []
def lamp(u, v):
    x, y = (round(c * 2) for c in P(u, v))
    lamps.append((x, y))
    q = ImageDraw.Draw(scene)
    q.ellipse([x - 8, y - 4, x + 8, y + 4], fill="#3b4a52", outline=LINE)
    q.rectangle([x - 2, y - 92, x + 2, y], fill="#3b4a52", outline=LINE)
    q.rectangle([x - 9, y - 106, x + 9, y - 90], fill="#ffe39a", outline=LINE, width=2)
    q.rectangle([x - 12, y - 111, x + 12, y - 105], fill="#2f7f86", outline=LINE, width=2)

out_line = edge + 14
back = [(bush, -out_line, t) for t in range(-190, 200, 34)] + [(bush, t, -out_line) for t in range(-190, 200, 34)]
for s, u, v in back:
    stand(s, u, v)
for t in (-80, 60):
    lamp(-b - 6, t); lamp(t, -b - 6)

building = im.crop(alpha.getbbox())
building = building.resize((round(building.width * SCALE), round(building.height * SCALE)), Image.LANCZOS)
left = CX * 2 - building.width // 2
top = round((CY + A + DROP) * 2 - building.height)  # its lowest corner stands on the street corner
scene.alpha_composite(building, (left, top))
# The driveway slopes from the plot down to the street.
q = ImageDraw.Draw(scene)
to = lambda x, y: (left + (x - 65) * V * SCALE, top + (y - 235) * V * SCALE)
p0, p1 = to(342, 1354), to(650, 1508)
out_ = lambda p, k: (p[0] - k, p[1] + k / 2 + DROP * 2)
q.polygon([p0, p1, out_(p1, 26), out_(p0, 26)], fill="#4d5157")
q.line([p0, out_(p0, 26)], fill=LINE, width=2)
q.line([p1, out_(p1, 26)], fill=LINE, width=2)

front = [(tree, out_line + 12, t) for t in (-170, -60, 50)] + [(tree, t, out_line + 12) for t in (-170, -60, 50)]
front += [(bush, out_line + 6, t) for t in (-115, -5, 100, 130)] + [(bush, t, out_line + 6) for t in (-115, -5, 100, 130)]
front += [(tree, -out_line - 30, 160), (tree, 160, -out_line - 30)]
for s, u, v in sorted(front, key=lambda f: f[1] + f[2]):
    stand(s, u, v)
for t in (-148, -38):
    lamp(b + 6, t); lamp(t, b + 6)
scene = scene.convert("RGB")
scene.save(out, quality=90)

# Night: everything goes dark blue except the lit windows and lamps, which also spill light around them.
def at_night(scene, lamps, lights=()):
    sr, sg, sb = scene.split()
    on = lambda im, lo, hi: im.point(lambda v: 255 if lo <= v <= hi else 0)
    warm = ImageChops.multiply(on(ImageChops.subtract(sr, sb), 58, 150), ImageChops.multiply(on(sr, 205, 255), ImageChops.multiply(on(sg, 150, 255), on(sb, 95, 190))))
    warm = warm.filter(ImageFilter.MedianFilter(5))
    for x, y in lights:
        ImageDraw.Draw(warm).rectangle([x - 5, y - 10, x + 5, y + 10], fill=255)
    dark = ImageChops.multiply(ImageEnhance.Color(scene).enhance(.7), Image.new("RGB", scene.size, (72, 88, 148)))
    night = Image.composite(scene, dark, warm)
    pools = Image.new("L", scene.size, 0)
    for x, y in lamps:
        p = Image.new("L", scene.size, 0)
        ImageDraw.Draw(p).ellipse([x - 95, y - 46, x + 95, y + 50], fill=110)
        ImageDraw.Draw(p).ellipse([x - 26, y - 124, x + 26, y - 72], fill=150)
        pools = ImageChops.lighter(pools, p)
    glow = ImageChops.add(pools.filter(ImageFilter.GaussianBlur(20)), warm.filter(ImageFilter.GaussianBlur(16)).point(lambda v: v * .55))
    return ImageChops.screen(night, ImageChops.multiply(Image.merge("RGB", [glow] * 3), Image.new("RGB", scene.size, (255, 190, 95))))

at_night(scene, lamps, (to(1145, 1168), to(1407, 1050))).save(out.with_name("outside-night.webp"), quality=90)  # the two lights beside the entrance
print(scene.size, "building at", left, top, building.size)

# The garden behind the open rooms (hospital map) -> garden.webp, garden-night.webp.
# The map covers the middle: 5280 x 6396 units drawn 960px high, 72px from the top (see .hs-garden in hospital.css).
K, X0, Y0 = 480 / 6396, W / 2 - 480 / 6396 * 2640, 36
rooms = [(X0 + (c - r + 3) * 880 * K, Y0 + ((c + r) * 1188 + 822) * K) for r in range(3) for c in range(3)]
def hexagons(grow, dy=0):
    """Outline of every room, `grow` px bigger, as one mask."""
    m = Image.new("L", (W, H), 0)
    for x, y in rooms:
        w, h, e = 880 * K + grow, 822 * K + grow * .75, 382 * K + grow * .25
        ImageDraw.Draw(m).polygon([(x, y - h + dy), (x + w, y - e + dy), (x + w, y + e + dy), (x, y + h + dy), (x - w, y + e + dy), (x - w, y - e + dy)], fill=255)
    return m
scene = Image.new("RGB", (W, H), "#79a34c")
d = ImageDraw.Draw(scene)
for _ in range(2600):
    x, y = random.randrange(W), random.randrange(H)
    d.line([(x, y), (x + random.randrange(3), y)], fill=random.choice(("#6b9443", "#88b257", "#6f9a46")))
def strip(x, y, dx, half, fill, edge=None):
    """An isometric path of the given half width from (x, y) to the picture's edge."""
    x1, y1 = x + dx, y + abs(dx) / 2
    d.polygon([(x, y - half), (x1, y1 - half), (x1, y1 + half), (x, y + half)], fill=fill, outline=edge)
# Ambulance drive from the garage (left room) and a footpath from the lab (right room) and to the reception.
gx, gy = rooms[6]
strip(gx, gy + 34, -420, 34, "#b9b3a5", LINE); strip(gx, gy + 34, -420, 26, "#4d5157", LINE)
for t in range(40, 420, 22):
    d.polygon([(gx - t, gy + 33 + t / 2), (gx - t - 11, gy + 38.5 + t / 2), (gx - t - 11, gy + 40.5 + t / 2), (gx - t, gy + 35 + t / 2)], fill="#e6b94a")
lx, ly = rooms[2]
strip(lx, ly + 34, 420, 17, "#cbbf9f", LINE)
for t in range(0, 420, 14):
    d.line([(lx + t, ly + 34 + t / 2 - 16), (lx + t, ly + 34 + t / 2 + 16)], fill="#b3a684")
# Pond, top right.
d.ellipse([632, 60, 768, 128], fill="#b9b3a5", outline=LINE); d.ellipse([639, 64, 761, 123], fill="#4f9db0", outline=LINE); d.ellipse([650, 70, 750, 112], fill="#62b3c4")
for x, y, w in ((668, 84, 16), (706, 98, 22), (690, 76, 10)):
    d.line([(x, y), (x + w, y)], fill="#a8dbe2")
# Helipad, top left.
d.polygon([(40, 100), (120, 60), (200, 100), (120, 140)], fill="#6a6f75", outline=LINE)
d.ellipse([72, 76, 168, 124], outline="#e9e6dc", width=3)
d.polygon([(100, 96), (106, 93), (140, 104), (134, 107)], fill="#e9e6dc"); d.polygon([(134, 93), (140, 96), (106, 107), (100, 104)], fill="#e9e6dc")
# Paved terrace that follows the rooms, with its stone edge.
scene.paste("#4b5a3c", mask=hexagons(23, 9)); scene.paste(LINE, mask=hexagons(21, 5)); scene.paste("#8d8778", mask=hexagons(20, 5)); scene.paste(LINE, mask=hexagons(20))
tiles = Image.new("RGB", (W, H), "#b9b3a5"); q = ImageDraw.Draw(tiles)
for t in range(-W, W + H * 2, 24):
    q.line([(0, t / 2), (W, t / 2 + W / 2)], fill="#a39d8e"); q.line([(0, t / 2), (W, t / 2 - W / 2)], fill="#a39d8e")
scene.paste(tiles, mask=hexagons(19))
for _ in range(90):  # flowers
    x, y = random.randrange(W), random.randrange(H)
    if scene.getpixel((x, y)) == (0x79, 0xa3, 0x4c):
        c = random.choice(("#f2d25c", "#e98aa6", "#f4f1e4"))
        d.point([(x, y), (x + 2, y + 1), (x - 1, y + 2)], fill=c)
scene = scene.resize((W * 2, H * 2), Image.NEAREST).convert("RGBA")
lamps, things = [], []
for x, y in ((30, 210), (95, 235), (205, 60), (240, 25), (60, 330), (150, 545), (225, 520), (40, 520), (560, 30), (610, 170), (690, 190), (770, 215), (585, 505), (655, 545), (742, 500), (770, 330), (620, 440), (175, 215), (300, 548), (510, 546)):
    things.append((y, tree, x))
for x, y in ((20, 170), (150, 170), (225, 130), (120, 300), (200, 480), (250, 540), (100, 500), (560, 120), (600, 60), (780, 140), (640, 215), (735, 235), (600, 470), (700, 470), (560, 540), (780, 540), (180, 45), (30, 60), (90, 190), (660, 330), (775, 40)):
    things.append((y, bush, x))
for y, s, x in sorted(things, key=lambda t: t[0]):
    scene.paste(s, (round(x * 2 - s.width / 2), round(y * 2 - s.height)), s)
for x, y in ((172, 400), (70, 450), (640, 300), (735, 348), (245, 175), (555, 175), (250, 500), (552, 500)):
    x, y = x * 2, y * 2
    lamps.append((x, y)); q = ImageDraw.Draw(scene)
    q.ellipse([x - 8, y - 4, x + 8, y + 4], fill="#3b4a52", outline=LINE); q.rectangle([x - 2, y - 92, x + 2, y], fill="#3b4a52", outline=LINE)
    q.rectangle([x - 9, y - 106, x + 9, y - 90], fill="#ffe39a", outline=LINE, width=2); q.rectangle([x - 12, y - 111, x + 12, y - 105], fill="#2f7f86", outline=LINE, width=2)
scene = scene.convert("RGB")
def calm(im):
    """Out of focus and dim, so that the rooms stand out and the garden is only a backdrop."""
    im = ImageEnhance.Color(im.resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(5))).enhance(.6)
    return Image.blend(im, Image.new("RGB", im.size, "#0c1a33"), .66)
calm(scene).save(out.with_name("garden.webp"), quality=85)
calm(at_night(scene, lamps)).save(out.with_name("garden-night.webp"), quality=85)
