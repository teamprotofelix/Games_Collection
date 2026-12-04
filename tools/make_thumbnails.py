"""Build 640px grid previews from the local cover art (requires Pillow)."""
from pathlib import Path
from PIL import Image

ASSETS = Path(__file__).resolve().parents[1] / 'assets'
(ASSETS / 'thumbs').mkdir(exist_ok=True)
for cover in sorted((ASSETS / 'covers').glob('*.webp')):
    with Image.open(cover) as image:
        image.thumbnail((640, 360), Image.Resampling.LANCZOS)
        image.save(ASSETS / 'thumbs' / cover.name, quality=80, method=6)
