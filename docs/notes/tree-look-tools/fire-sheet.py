# python3 fire-sheet.py OUT [size] [picture]: crops OUT/full-*.png round the fire (OUT/fire.json) into one sheet, OUT/sheet.png
import json, sys, glob
from PIL import Image
out = sys.argv[1]; size = int(sys.argv[2]) if len(sys.argv) > 2 else 300
f = json.load(open(out + '/fire.json'))
files = sorted(glob.glob(out + '/full-*.png'), key=lambda p: int(p.split('-')[-1][:-4]))
tiles = []
if len(sys.argv) > 3:
    r = Image.open(sys.argv[3]).convert('RGB'); r.thumbnail((size // 2, size // 2)); tiles.append(r)
for p in files:
    im = Image.open(p).convert('RGB'); s = im.width / 1280
    cx, cy = f['x'] * s, f['y'] * s - size * 0.25 * s
    tiles.append(im.crop((int(cx - size * s / 2), int(cy - size * s / 2), int(cx + size * s / 2), int(cy + size * s / 2))).resize((size // 2, size // 2)))
cols = min(5, len(tiles)); rows = (len(tiles) + cols - 1) // cols
sheet = Image.new('RGB', (cols * (size // 2), rows * (size // 2)))
for i, t in enumerate(tiles): sheet.paste(t, ((i % cols) * (size // 2), (i // cols) * (size // 2)))
sheet.save(out + '/sheet.png')
