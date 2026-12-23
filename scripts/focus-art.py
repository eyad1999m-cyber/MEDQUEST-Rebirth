"""Builds public/focus/*.webp from the owner's pixel art. Usage: python scripts/focus-art.py <folder with the 10 source PNGs>"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

src, out = Path(sys.argv[1]), Path("public/focus")


K = 2048 / 1932  # positions below were measured on a 1932 px wide view of the 2048 px sources


def cut(name, key="green"):
    a = np.array(Image.open(src / f"{name}.png").convert("RGB")).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    back = (g > 100) & (g > 1.35 * np.maximum(r, b)) if key == "green" else (r > 120) & (b > 120) & (g < .6 * np.minimum(r, b))
    # Eat the blended edge pixels too, so no key color is left around the outline.
    solid = Image.fromarray(np.where(back, 0, 255).astype("uint8")).filter(ImageFilter.MinFilter(5))
    img = Image.fromarray(a.astype("uint8")).convert("RGBA")
    img.putalpha(solid)
    return img


def save(img, name, width):
    # Clear hidden colors first: scaling would bleed the key color into the edges.
    a = np.array(img)
    a[a[..., 3] == 0] = 0
    img = Image.fromarray(a)
    img = img.convert("RGBa").resize((width, round(img.height * width / img.width)), Image.BOX).convert("RGBA")
    img.save(out / f"{name}.webp", quality=90, method=6)
    print(name, img.size)


def trim(img):
    return img.crop(img.getchannel("A").getbbox())


Image.open(src / "room.png").convert("RGB").resize((1920, 1080), Image.BOX).save(out / "room.webp", quality=86, method=6)
# The desk art stops at the picture edge; its last clean row is repeated so the front reaches the end of a tall page.
desk = trim(cut("desk"))
# The machine is seen more from above than the desk, so the top is drawn deeper: its whole base must fit on it.
top = round(desk.width * 70 / 1616)
deep = Image.new("RGBA", (desk.width, desk.height + round(top * 1.5)))
deep.paste(desk.crop((0, 0, desk.width, top)).resize((desk.width, round(top * 2.5)), Image.NEAREST), (0, 0))
deep.paste(desk.crop((0, top, desk.width, desk.height)), (0, round(top * 2.5)))
desk = deep
base = desk.height - 8
tall = Image.new("RGBA", (desk.width, base + 900))
tall.paste(desk.crop((0, 0, desk.width, base)), (0, 0))
tall.paste(desk.crop((0, base - 1, desk.width, base)).resize((desk.width, 900)), (0, base))
save(tall, "desk", 1616)
# The three buttons become their own pictures, so they can be pressed; the panel behind them is painted clean.
machine = np.array(cut("centrifuge", "magenta"))
panel = machine[round(1425 * K), round(560 * K)].copy()
for name, x0, x1 in [("start", 634, 822), ("pause", 874, 1060), ("stop", 1109, 1298)]:
    area = np.s_[round(1343 * K):round(1500 * K), round(x0 * K):round(x1 * K)]
    part = machine[area].copy()
    rgb = part[..., :3].astype(int)
    colored = rgb.max(-1) - rgb.min(-1) > 60
    # Everything between the first and last colored pixel of a row belongs to the button, white icon included.
    inside = np.maximum.accumulate(colored, 1) & np.maximum.accumulate(colored[:, ::-1], 1)[:, ::-1]
    part[..., 3] = inside * 255
    save(trim(Image.fromarray(part)), "key-" + name, 174)
    machine[area] = panel
# All parts of the ring on the screen are lit; the app dims it with a turning shadow.
ring = np.s_[round(1080 * K):round(1230 * K), round(640 * K):round(792 * K)]
part = machine[ring].astype(int)
dim = (part[..., 2] > 80) & (part[..., 1] > 50) & (part[..., 1] < 170)
part[dim, :3] = (77, 208, 236)
machine[ring] = part
save(trim(Image.fromarray(machine)), "body", 800)
rotor = trim(cut("rotor"))
save(rotor, "rotor", 600)
# The rotor at full speed: every angle averaged into rings (with the teal caps in them), plus the light streaks that stay still.
small = np.array(rotor.resize((150, 150), Image.BOX)).astype(float)
yy, xx = np.mgrid[:150, :150] - 74.5
radius, angle = np.hypot(xx, yy), np.arctan2(yy, xx)
small[(abs(xx) < 6) & (abs(abs(yy) - 42) < 6), :3] = (34, 160, 150)
rings = np.array([small[(abs(radius - i) < 1) & (small[..., 3] > 200)][:, :3].mean(0) if i < 74 else (18, 24, 46) for i in range(108)])
blur = np.zeros((150, 150, 4))
streak = 1 + .22 * np.round(np.maximum(0, np.cos(2 * angle + 1.2)) ** 6 * 3) / 3
blur[..., :3] = np.minimum(255, rings[np.round(radius).astype(int)] * streak[..., None])
blur[..., 3] = np.where(radius < 74.5, 255, 0)
save(Image.fromarray(blur.astype("uint8")).resize((600, 600), Image.NEAREST), "rotor-blur", 600)
save(trim(cut("lid")), "lid", 700)
save(trim(cut("rack")), "rack", 700)

# Cabinet and door are drawn on the same grid, so one box and one cut fit both. Two of the four drawers
# are left out: the shorter cabinet can be shown wider, which keeps the tubes big enough to tap.
cabinet, door = cut("cabinet"), cut("door")
box = cabinet.getchannel("A").getbbox()


def shorten(img):
    top, bottom = round(1270 * K), round(1522 * K)
    short = Image.new("RGBA", (img.width, img.height - (bottom - top)))
    short.paste(img.crop((0, 0, img.width, top)), (0, 0))
    short.paste(img.crop((0, bottom, img.width, img.height)), (0, top))
    return short.crop((box[0], box[1], box[2], box[3] - (bottom - top)))


save(shorten(cabinet), "cabinet", 800)
a = np.array(door)
y, x = np.mgrid[:a.shape[0], :a.shape[1]] / K
a[~((x > 573) & (x < 1359) & (y > 467) & (y < 1101))] = 0
# See-through glass: the painted panes are near black, so brightness becomes the opacity of a pale blue.
pane = (((x > 634) & (x < 906)) | ((x > 1026) & (x < 1299))) & (y > 527) & (y < 1041)
light = a[..., :3].max(-1).astype(int)
glare = pane & ~((x > 860) & (x < 1070) & (y > 730) & (y < 865) & (light > 42))  # keep the handles solid
a[glare] = np.stack([np.full(light.shape, 190), np.full(light.shape, 230), np.full(light.shape, 255), np.clip(26 + (light - 30) * 1.5, 26, 220)], -1)[glare]
save(shorten(Image.fromarray(a.astype("uint8"))), "door", 800)


def tubes(name):
    """The tubes of one sheet, left to right, all cropped to the same height."""
    sheet = cut(name)
    alpha = np.array(sheet.getchannel("A")) > 0
    top, bottom = np.flatnonzero(alpha.sum(1) > 20)[[0, -1]]
    cols = np.flatnonzero(alpha.sum(0) > 20)
    parts = np.split(cols, np.flatnonzero(np.diff(cols) > 20) + 1)
    return [sheet.crop((p[0], top, p[-1] + 1, bottom + 1)) for p in parts]


stages = tubes("tubes-separation")
assert len(stages) == 6, len(stages)
size = stages[1].size
for name, img in zip(["tube", "whole", "quarter", "half", "threequarter", "full"], stages):
    save(img.resize(size, Image.NEAREST), name, 200)
finished = tubes("tubes-finished")
assert len(finished) == 3, len(finished)
for name, img in zip(["sample", "sample-room", "sample-friends"], finished):
    save(img.resize(finished[0].size, Image.NEAREST), name, 160)

# Unlabelled tubes for the sample details: the teal cap (top fifth) recolored by where the sample was studied.
for name, color in [("tube-room", (232, 182, 44)), ("tube-friends", (160, 72, 178))]:
    a = np.array(stages[1]).astype(int)
    cap = (a[..., 1] > a[..., 0] + 25) & (np.arange(a.shape[0])[:, None] < a.shape[0] * .2)
    shade = (a[..., 1] / 165)[..., None]
    a[..., :3] = np.where(cap[..., None], np.minimum(255, shade * color), a[..., :3])
    save(Image.fromarray(a.astype("uint8")), name, 200)
