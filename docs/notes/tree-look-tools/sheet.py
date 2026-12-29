import sys
from PIL import Image
# sheet.py OUT.png scale img1 img2 ...
out, scale, *files = sys.argv[1:]
ims = [Image.open(f).convert('RGB') for f in files]
h = max(i.height for i in ims); w = sum(i.width for i in ims) + 8 * (len(ims) - 1)
s = Image.new('RGB', (w, h), (20, 12, 8)); x = 0
for i in ims: s.paste(i, (x, 0)); x += i.width + 8
s = s.resize((int(w * float(scale)), int(h * float(scale))), Image.LANCZOS)
s.save(out, quality=88) if out.endswith('.jpg') else s.save(out)
