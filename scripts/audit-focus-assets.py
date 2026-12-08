from pathlib import Path
import json, sys
from PIL import Image
root = Path(sys.argv[1])
records = []
for path in sorted(p for p in root.rglob("*") if p.suffix.lower() in {".png", ".webp"}):
    try:
        source = Image.open(path)
    except OSError as exc:
        records.append(dict(file=path.relative_to(root).as_posix(), error=type(exc).__name__))
        continue
    with source as img:
        alpha = img.convert("RGBA").getchannel("A")
        records.append(dict(file=path.relative_to(root).as_posix(), size=img.size, alphaRange=alpha.getextrema(), visibleBounds=alpha.getbbox()))
print(json.dumps(records, indent=2))

