#!/usr/bin/env python3
"""Resize every gallery screenshot to the same phone-screen width for email."""
import os, re, sys, time
from concurrent.futures import ProcessPoolExecutor
from PIL import Image

OUT = 'files/demo'
TARGET_W = 780
QUALITY = 60
MAX_SRC_H = 32000
OUTDIR = '/tmp/phone_email/images'
os.makedirs(OUTDIR, exist_ok=True)

s = open(os.path.join(OUT, 'index.html')).read()
pairs = re.findall(r'<figure class="shot[^"]*"><a href="([^"]+)"[^>]*><img[^>]*src="([^"]+)"', s)
items = []
for i, (href, src) in enumerate(pairs, 1):
    p = os.path.normpath(os.path.join(OUT, src))
    base = os.path.splitext(os.path.basename(src))[0]
    items.append((i, p, base))

def work(item):
    i, p, base = item
    out = []
    try:
        im = Image.open(p).convert('RGB')
        w, h = im.size
        prefix = f'{i:03d}-'
        if h <= MAX_SRC_H:
            nh = max(1, round(h * TARGET_W / w))
            im2 = im.resize((TARGET_W, nh), Image.LANCZOS)
            fn = os.path.join(OUTDIR, prefix + base + '.jpg')
            im2.save(fn, 'JPEG', quality=QUALITY, optimize=True, progressive=True)
            im2.close(); out.append(fn)
        else:
            parts = (h + MAX_SRC_H - 1) // MAX_SRC_H
            chunk = (h + parts - 1) // parts
            for k in range(parts):
                y0 = k * chunk
                y1 = min(h, y0 + chunk)
                if y0 >= y1: break
                piece = im.crop((0, y0, w, y1))
                nh = max(1, round((y1 - y0) * TARGET_W / w))
                piece = piece.resize((TARGET_W, nh), Image.LANCZOS)
                fn = os.path.join(OUTDIR, f'{prefix}{base}-part{k+1:02d}.jpg')
                piece.save(fn, 'JPEG', quality=QUALITY, optimize=True, progressive=True)
                piece.close(); out.append(fn)
        im.close()
        return (i, out, None)
    except Exception as e:
        return (i, out, f'{p}: {e}')

if __name__ == '__main__':
    t = time.time()
    done = 0
    errors = []
    with ProcessPoolExecutor(max_workers=4) as ex:
        for i, out, err in ex.map(work, items, chunksize=1):
            done += 1
            if err: errors.append(err)
            if done % 20 == 0 or done == len(items):
                print(f'{done}/{len(items)} done in {time.time()-t:.0f}s', flush=True)
    files = sorted(os.listdir(OUTDIR))
    total = sum(os.path.getsize(os.path.join(OUTDIR, f)) for f in files)
    print(f'FILES {len(files)} TOTAL_MB {total/1e6:.1f} ERRORS {len(errors)}', flush=True)
    for e in errors[:10]: print('ERR', e, flush=True)
