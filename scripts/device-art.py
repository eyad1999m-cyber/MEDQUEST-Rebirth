"""Owner's device art (magenta background) -> public/hospital/devices/<spot>-<level>.webp.
Usage: python scripts/device-art.py <folder of PNGs>."""
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageFilter, ImageOps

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
    # These stand along the left wall, so they are mirrored to face the patient.
    **{f"monitor-{i}": ImageOps.mirror(cut(n)) for i, n in enumerate(("monitor-1", "ventilator-1"), 1)},
    **{f"drip-{i}": ImageOps.mirror(cut(f"drip-{i}")) for i in (1, 2, 3)},
    "equip-1": cut("oxygen-1"), "equip-2": cut("ultrasound-1"), "equip-3": cut("cart-1"), "blood": cut("blood"),
}.items():
    im.save(out / f"{name}.webp", quality=92)
    print(name, im.size)
