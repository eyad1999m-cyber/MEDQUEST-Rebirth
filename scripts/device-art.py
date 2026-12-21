"""Owner's device art (magenta background) -> public/hospital/devices/<id>-<level>.webp.
Usage: python scripts/device-art.py <folder of PNGs>."""
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageFilter

src, out = Path(sys.argv[1]), Path(__file__).parent.parent / "public/hospital/devices"
out.mkdir(exist_ok=True)
for name in ("cabinet-1 cabinet-2 flowers-1 drip-1 drip-2 drip-3 monitor-1 oxygen-1 cart-1 "
             "ultrasound-1 lamp-1 ventilator-1 blood").split():
    im = Image.open(src / f"{name}.png").convert("RGB")
    r, g, b = im.split()
    magenta = ImageChops.subtract(ImageChops.darker(r, b), g)  # min(r, b) - g
    im.putalpha(magenta.point(lambda v: 0 if v > 90 else 255).filter(ImageFilter.MinFilter(3)))
    im = im.crop(im.getbbox())
    im = im.resize((round(im.width * 600 / im.height), 600), Image.LANCZOS)
    im.save(out / f"{name}.webp", quality=92)
    print(name, im.size)
