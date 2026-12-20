"""Recolours only the cap of the Focus Lab sample tube: gold for a solo round in a study room, purple for a round with friends.
Writes public/focus/sample-room.webp, sample-friends.webp, tube-room.webp, tube-friends.webp from the originals (run from the repo root)."""
import colorsys
import numpy as np
from PIL import Image

CAP = .24  # the cap and its ring fill the top 24% of the tube picture

def recolor(src: str, dst: str, hue: float) -> None:
    img = Image.open(src).convert("RGBA")
    a = np.array(img).astype(np.float32) / 255
    h = int(a.shape[0] * CAP)
    top = a[:h, :, :3]
    r, g, b = top[..., 0], top[..., 1], top[..., 2]
    mx, mn = top.max(-1), top.min(-1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    hsv = np.array([colorsys.rgb_to_hsv(*p) for p in top.reshape(-1, 3)]).reshape(top.shape)
    teal = (hsv[..., 0] > .40) & (hsv[..., 0] < .60) & (sat > .15)  # only the teal cap, not the silver ring
    hsv[..., 0] = np.where(teal, hue, hsv[..., 0])
    a[:h, :, :3] = np.array([colorsys.hsv_to_rgb(*p) for p in hsv.reshape(-1, 3)]).reshape(top.shape)
    Image.fromarray((a * 255).astype(np.uint8)).save(dst, quality=92)

for name, small, big in (("room", 40 / 360, 40 / 360), ("friends", 280 / 360, 280 / 360)):
    recolor("public/focus/sample.webp", f"public/focus/sample-{name}.webp", small)
    recolor("public/focus/tube_whole_blood_v2.png", f"public/focus/tube-{name}.webp", big)
