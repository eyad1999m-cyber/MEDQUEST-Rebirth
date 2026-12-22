"""Owner's patient-room pictures (magenta background) -> public/hospital/room/<part>_<level>.webp.
Usage: python scripts/room-art.py <folder of PNGs>. Every picture is a whole room on the same camera."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

src, out = Path(sys.argv[1]), Path(__file__).parent.parent / "public/hospital/room"
out.mkdir(exist_ok=True)
SIZE, BOX = 2048, (144, 200, 1904, 1808)  # shared crop: every layer lands on the same pixels

# Where each part of each level is taken from.
SOURCES = {
    "left": ("room-base", "room-left-L2", "room-left-L3"),
    "right": ("room-base", "room-right-L2", "room-right-L3-floor-L3"),
    "floor": ("room-base", "room-floor-L2", "room-right-L3-floor-L3"),
}

def mask(*polygons):
    m = Image.new("L", (SIZE, SIZE), 0)
    for points in polygons:  # measured on a 1932px view of the picture
        ImageDraw.Draw(m).polygon([(x * SIZE / 1932, y * SIZE / 1932) for x, y in points], fill=255)
    return m

floor = mask([(0, 1250), (137, 1250), (175, 1263), (965, 868), (1756, 1263), (1794, 1250), (1932, 1250), (1932, 1932), (0, 1932)],
             [(315, 1194), (315, 1140), (462, 1067), (462, 1121)],     # left doorway step
             [(1470, 1121), (1470, 1067), (1615, 1140), (1615, 1194)])  # right doorway step
walls = ImageChops.invert(floor)
parts = {
    "floor": floor,
    "left": ImageChops.multiply(walls, mask([(0, 0), (965, 0), (965, 1932), (0, 1932)])),
    "right": ImageChops.multiply(walls, mask([(965, 0), (1932, 0), (1932, 1932), (965, 1932)])),
}

def plain_shine(im):
    """The glossy floor was painted with the reflection of one fixed room: keep the shine and lines, drop the furniture in it."""
    a = np.asarray(im).astype(float)
    light = a.min(2) > 120
    line = (a[..., 2] - a[..., 0] > 38) & (a[..., 0] < 185)
    keep = Image.fromarray(((light & ~line) * 255).astype("uint8")).filter(ImageFilter.MinFilter(5))
    w = np.asarray(keep.filter(ImageFilter.BoxBlur(90))).astype(float)[..., None] + 1e-3
    soft = np.dstack([np.asarray(Image.fromarray((a[..., i] * (np.asarray(keep) > 0)).astype("uint8")).filter(ImageFilter.BoxBlur(90))) for i in range(3)]) / w * 255
    m = np.asarray(keep.filter(ImageFilter.GaussianBlur(1)))[..., None] / 255
    return Image.fromarray((np.clip(soft, 0, 255) * m + a * (1 - m)).astype("uint8"))

for part, names in SOURCES.items():
    for level, name in enumerate(names, 1):
        im = Image.open(src / f"{name}.png").convert("RGB")
        assert im.size == (SIZE, SIZE), name
        r, g, b = im.split()
        magenta = ImageChops.subtract(ImageChops.darker(r, b), g)  # min(r, b) - g
        alpha = magenta.point(lambda v: 0 if v > 90 else 255).filter(ImageFilter.MinFilter(3))
        if (part, level) == ("floor", 3): im = plain_shine(im)
        im.putalpha(ImageChops.multiply(alpha, parts[part]))
        im = im.crop(BOX).resize((1400, round(1400 * (BOX[3] - BOX[1]) / (BOX[2] - BOX[0]))), Image.LANCZOS)
        im.save(out / f"{part}_{level}.webp", quality=92)
        print(part, level, name, im.size)
