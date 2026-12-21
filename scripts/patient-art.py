"""Owner's patient art (magenta background) -> public/hospital/*.webp. Usage: python scripts/patient-art.py <folder of PNGs>."""
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageFilter

src, out = Path(sys.argv[1]), Path(__file__).parent.parent / "public/hospital"

def key(name):
    im = Image.open(src / f"{name}.png").convert("RGB")
    r, g, b = im.split()
    magenta = ImageChops.subtract(ImageChops.darker(r, b), g)  # min(r, b) - g
    alpha = magenta.point(lambda v: 0 if v > 90 else 255).filter(ImageFilter.MinFilter(3))  # shrink 1px: drops the glow fringe
    im.putalpha(alpha)
    return im

# One shared crop per group, so every mood lands on exactly the same pixels.
for names, height in (([f"{s}-{m}" for s in ("male", "female") for m in ("asleep", "awake", "happy", "tired", "weak", "critical")], 1100),
                      (["male-stand", "female-stand"], 600)):
    images = [key(n) for n in names]
    boxes = [i.getbbox() for i in images]
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    for name, image in zip(names, images):
        image = image.crop(box)
        image = image.resize((round(image.width * height / image.height), height), Image.LANCZOS)
        image.save(out / f"{name.replace('-', '_')}.webp", quality=92)
        print(name, image.size, box)
