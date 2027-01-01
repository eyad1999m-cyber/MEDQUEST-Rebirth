"""Owner's department pictures (magenta background) -> public/hospital/dept/<id>-<level>.webp.
Usage: python scripts/dept-art.py <folder with dept-<id>-L<level>.png>. All rooms share one camera.
A few floors end up to 46px higher, so each room is stretched to one height and the rooms tile without gaps."""
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageFilter

src, out = Path(sys.argv[1]), Path(__file__).parent.parent / "public/hospital/dept"
LEFT, TOP, RIGHT = 144, 200, 1904  # same as scripts/room-art.py

for path in sorted(src.glob("dept-*-L[1-3].png")):
    _, dept, level = path.stem.split("-")
    im = Image.open(path).convert("RGB")
    assert im.size == (2048, 2048), path.name
    r, g, b = im.split()
    magenta = ImageChops.subtract(ImageChops.darker(r, b), g)  # min(r, b) - g
    im.putalpha(magenta.point(lambda v: 0 if v > 90 else 255).filter(ImageFilter.MinFilter(3)))
    bottom = im.getchannel("A").getbbox()[3]
    im = im.crop((LEFT, TOP, RIGHT, bottom)).resize((900, 841), Image.LANCZOS)  # 1760 x 1644
    im.save(out / f"{dept}-{level[1]}.webp", quality=90)
    print(path.name, bottom)
