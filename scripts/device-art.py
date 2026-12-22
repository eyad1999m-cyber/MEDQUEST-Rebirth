"""Owner's device art (magenta background) -> public/hospital/devices/<spot>-<level>.webp.
Usage: python scripts/device-art.py <folder of PNGs>."""
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageFilter

src, out = Path(sys.argv[1]), Path(__file__).parent.parent / "public/hospital/devices"
out.mkdir(exist_ok=True)

def cut(name, height=600):
    im = Image.open(src / f"{name}.png").convert("RGB")
    r, g, b = im.split()
    magenta = ImageChops.subtract(ImageChops.darker(r, b), g)  # min(r, b) - g
    im.putalpha(magenta.point(lambda v: 0 if v > 90 else 255).filter(ImageFilter.MinFilter(3)))
    im = im.crop(im.getbbox())
    return im.resize((round(im.width * height / im.height), height), Image.LANCZOS)

table, vase = cut("cabinet-1"), cut("flowers-1", 290)
flowers = Image.new("RGBA", (table.width, 750))  # the vase stands on the free corner of the cabinet
flowers.alpha_composite(table, (0, 150))
flowers.alpha_composite(vase, (0, 25))

for name, im in {
    "table-1": table, "table-2": cut("cabinet-2"), "table-3": flowers,
    "monitor-1": cut("monitor-1"), "monitor-2": cut("ventilator-1"), "oxygen-1": cut("oxygen-1"),
    "drip-1": cut("drip-1"), "drip-2": cut("drip-2"), "drip-3": cut("drip-3"), "lamp-1": cut("lamp-1"),
    "ultrasound-1": cut("ultrasound-1"), "cart-1": cut("cart-1"), "blood": cut("blood"),
}.items():
    im.save(out / f"{name}.webp", quality=92)
    print(name, im.size)
