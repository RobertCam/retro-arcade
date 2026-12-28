"""Builds web-sized covers and share images from the original art in images/.

Run: python3 scripts/build-covers.py   (needs Pillow)

images/covers/<slug>.webp      full size, used by the lobby. Keep the original pixel size:
                               js/lobby-room.js crops the art by pixel position.
images/covers/<slug>-480.webp  480px wide, used on the game pages and homepage guide
images/og/<slug>.jpg           1200x630 share image
scripts/cover-sizes.json       pixel sizes, read by build-seo.js
"""
import json
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SOURCES = {
    'neon-shards': 'neon shards cover.png',
    'rivet-rage': 'Rise of the rivets cover.png',
    'tetra-stack': 'Tetra Stack cover.png',
    'mousetrap': 'mousetrap cover.png',
    'mini-golf': 'mini putt cover.png',
    'marble-noble': 'marble noble cover.png',
    'star-siege': 'star siege cover.png',
    'circuit-breaker': 'circuit breaker cover.png',
    'containment-grid': 'Containment Grid cover.png',
    'tidehold': 'tidehold cover.jpg',
}


def share_image(art):
    """The whole cover, centered over a blurred and darkened copy of itself."""
    width, height = 1200, 630
    scale = max(width / art.width, height / art.height)
    back = art.resize((round(art.width * scale), round(art.height * scale)), Image.LANCZOS)
    left, top = (back.width - width) // 2, (back.height - height) // 2
    back = back.crop((left, top, left + width, top + height)).filter(ImageFilter.GaussianBlur(32))
    back = ImageEnhance.Brightness(back).enhance(0.45)
    scale = min(width / art.width, height / art.height)
    front = art.resize((round(art.width * scale), round(art.height * scale)), Image.LANCZOS)
    back.paste(front, ((width - front.width) // 2, (height - front.height) // 2))
    return back


covers, og = ROOT / 'images/covers', ROOT / 'images/og'
covers.mkdir(exist_ok=True)
og.mkdir(exist_ok=True)
sizes = {}
for slug, source in SOURCES.items():
    path = ROOT / 'images' / source
    art = Image.open(path).convert('RGB')
    sizes[slug] = [art.width, art.height]
    full = covers / f'{slug}.webp'
    art.save(full, 'WEBP', quality=82, method=6)
    small = art.resize((480, round(480 * art.height / art.width)), Image.LANCZOS)
    small.save(covers / f'{slug}-480.webp', 'WEBP', quality=80, method=6)
    share_image(art).save(og / f'{slug}.jpg', 'JPEG', quality=84, optimize=True, progressive=True)
    print(f'{slug}: {path.stat().st_size // 1024} KB -> {full.stat().st_size // 1024} KB')

(ROOT / 'scripts/cover-sizes.json').write_text(json.dumps(sizes, indent=2) + '\n')
