"""Hair layers for the patients: public/hospital/<sex>_<mood>.webp -> public/hospital/hair/<sex>_<mood>_<colour>.webp.
Each layer has the size of its picture and holds only the recoloured hair. Usage: python scripts/hair-art.py (after patient-art.py)."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

folder = Path(__file__).parent.parent / "public/hospital"
# Dark, middle and light tone of each colour.
RAMPS = {
    "black": ((22, 24, 34), (46, 50, 64), (92, 100, 120)),
    "brown": ((52, 28, 24), (104, 60, 46), (160, 104, 76)),
    "blonde": ((122, 80, 34), (206, 156, 74), (248, 218, 138)),
    "ginger": ((104, 36, 18), (188, 82, 34), (240, 146, 76)),
    "silver": ((84, 90, 104), (150, 158, 172), (222, 228, 236)),
}
OWN = {"male": "black", "female": "brown"}  # the colour already in the picture
HEAD = {"bed": (690, 160, 1050, 560), "stand": (0, 0, 9999, 290)}  # where hair can be

(folder / "hair").mkdir(exist_ok=True)
for sex in OWN:
    for mood in ("asleep", "awake", "happy", "tired", "weak", "critical", "stand"):
        im = np.array(Image.open(folder / f"{sex}_{mood}.webp").convert("RGBA")).astype(int)
        r, g, b, a = (im[..., i] for i in range(4))
        light = (r * 3 + g * 6 + b) / 10
        if sex == "male":  # black hair: dark and nearly grey
            hair = (light < 128) & (np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b) < 46)
        else:  # brown hair: dark, red above green above or near blue
            hair = (light < 128) & (r - g > 14) & (r - b > 14) & (r - g < 75)
        hair &= a > 200
        box = np.zeros_like(hair); x0, y0, x1, y1 = HEAD["stand" if mood == "stand" else "bed"]; box[y0:y1, x0:x1] = True
        hair &= box
        parts, n = ndimage.label(ndimage.binary_opening(hair, iterations=3))  # 3: lets go of the bed rails behind the head
        sizes = ndimage.sum(hair, parts, range(1, n + 1))
        big = 1 + np.flatnonzero(sizes > max(sizes) * (.045 if sex == "female" else .99))  # her hair can be split by the mask strap; brows and eyes are smaller
        main = np.isin(parts, big)
        near = ndimage.binary_dilation(main, iterations=12)
        shine = (light < 165) & (b >= r - 4) & (b - r < 46) if sex == "male" else (light < 165) & (r - g > 8) & (r - g < 60) & (r - b > 8)
        main |= near & hair | ndimage.binary_dilation(main, iterations=12) & shine & (a > 200) & box & ndimage.binary_fill_holes(ndimage.binary_closing(main, iterations=12))
        main = ndimage.binary_opening(main, iterations=1)
        lo, hi = np.percentile(light[main], (4, 97))
        t = np.clip((light - lo) / (hi - lo), 0, 1)
        for colour, (d, m, l) in RAMPS.items():
            if colour == OWN[sex]:
                continue
            out = np.zeros_like(im)
            for i in range(3):
                out[..., i] = np.interp(t, (0, .5, 1), (d[i], m[i], l[i]))
            out[..., 3] = np.where(main, 255, 0)
            out[~main] = 0
            Image.fromarray(out.astype("uint8")).save(folder / "hair" / f"{sex}_{mood}_{colour}.webp", quality=88)
        print(sex, mood, int(main.sum()))
