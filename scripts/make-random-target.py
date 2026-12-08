# Generates a random, abstract tracking target (no relation to the ticket), 1542 x 848 like the ticket,
# so the island fits on it the same way. Greyscale only: prints the same in black and white.
# Built for MindAR: detail at every size (big shapes for far away, small marks for close-ups),
# nothing repeats, no symmetry, strong light/dark edges everywhere, no plain areas.
# Usage: python scripts/make-random-target.py <out.png> [seed]
# After changing it: compile the PNG with MindAR 1.2.5's compiler into src/assets/targets/random.mind.
import math
import random
import sys

import numpy as np
from PIL import Image, ImageDraw

out = sys.argv[1]
rng = random.Random(int(sys.argv[2]) if len(sys.argv) > 2 else 7349)
W, H = 1542, 848
SS = 2  # draw at double size, then shrink: smooth edges
img = Image.new('L', (W * SS, H * SS), 128)
d = ImageDraw.Draw(img)

TONES = [10, 45, 90, 140, 190, 235, 252]


def tone(avoid=None):
    """A grey clearly different from `avoid`."""
    for _ in range(20):
        t = rng.choice(TONES)
        if avoid is None or abs(t - avoid) > 70:
            return t
    return 255 - (avoid or 0)


def blob(cx, cy, r, points=None):
    """Irregular closed shape."""
    n = points or rng.randint(5, 11)
    angles = sorted(rng.uniform(0, 2 * math.pi) for _ in range(n))
    return [(cx + math.cos(a) * r * rng.uniform(0.45, 1.15), cy + math.sin(a) * r * rng.uniform(0.45, 1.15)) for a in angles]


def shape(cx, cy, r, fill, outline=None, width=0):
    kind = rng.random()
    if kind < 0.45:
        d.polygon(blob(cx, cy, r), fill=fill, outline=outline, width=width)
    elif kind < 0.65:
        d.ellipse((cx - r, cy - r * rng.uniform(0.5, 1), cx + r, cy + r * rng.uniform(0.5, 1)), fill=fill, outline=outline, width=width)
    elif kind < 0.85:
        a = rng.uniform(0, math.pi)
        w, h = r * rng.uniform(0.6, 1.3), r * rng.uniform(0.2, 0.7)
        pts = [(-w, -h), (w, -h), (w, h), (-w, h)]
        d.polygon([(cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a)) for x, y in pts], fill=fill, outline=outline, width=width)
    else:
        a0 = rng.uniform(0, 360)
        d.pieslice((cx - r, cy - r, cx + r, cy + r), a0, a0 + rng.uniform(90, 300), fill=fill, outline=outline, width=width)


S = lambda v: v * SS  # noqa: E731

# 1. Background: random Voronoi-like patches (no plain area anywhere).
cells = [(rng.uniform(0, W), rng.uniform(0, H), rng.choice(TONES)) for _ in range(70)]
ys, xs = np.mgrid[0:H * SS, 0:W * SS].astype(np.float32) / SS
cx = np.array([c[0] for c in cells], np.float32)
cy = np.array([c[1] for c in cells], np.float32)
nearest = np.full(xs.shape, np.inf, np.float32)
patch = np.zeros(xs.shape, np.uint8)
for i, c in enumerate(cells):
    dist = (xs - cx[i]) ** 2 + (ys - cy[i]) ** 2
    closer = dist < nearest
    nearest[closer] = dist[closer]
    patch[closer] = c[2]
img.paste(Image.fromarray(patch, 'L'))

# 2. Big shapes (seen from far away).
for _ in range(26):
    cx, cy, r = rng.uniform(0, W), rng.uniform(0, H), rng.uniform(70, 190)
    shape(S(cx), S(cy), S(r), tone(), outline=rng.choice([0, 255]), width=S(rng.choice([3, 5, 8])))

# 3. Bold random strokes across shapes (long edges with corners).
for _ in range(16):
    x, y = rng.uniform(0, W), rng.uniform(0, H)
    pts = [(S(x), S(y))]
    for _ in range(rng.randint(3, 6)):
        x += rng.uniform(-220, 220)
        y += rng.uniform(-160, 160)
        pts.append((S(x), S(y)))
    d.line(pts, fill=rng.choice([0, 255]), width=S(rng.choice([6, 10, 16])), joint='curve')

# 4. Medium shapes.
for _ in range(140):
    cx, cy, r = rng.uniform(0, W), rng.uniform(0, H), rng.uniform(18, 55)
    under = img.getpixel((int(S(cx)), int(S(cy))))
    shape(S(cx), S(cy), S(r), tone(under), outline=0 if under > 128 else 255, width=S(2))

# 5. Small marks everywhere (close-ups): dots, ticks, triangles, little crosses.
for _ in range(2600):
    x, y = rng.uniform(0, W), rng.uniform(0, H)
    under = img.getpixel((int(S(x)), int(S(y))))
    ink = 0 if under > 128 else 255
    r = rng.choice([2, 3, 4, 6])
    k = rng.random()
    if k < 0.35:
        d.ellipse((S(x - r), S(y - r), S(x + r), S(y + r)), fill=ink)
    elif k < 0.6:
        a = rng.uniform(0, math.pi)
        d.line([(S(x - 2 * r * math.cos(a)), S(y - 2 * r * math.sin(a))), (S(x + 2 * r * math.cos(a)), S(y + 2 * r * math.sin(a)))], fill=ink, width=S(2))
    elif k < 0.85:
        a = rng.uniform(0, 2 * math.pi)
        d.polygon([(S(x + 1.6 * r * math.cos(a + i * 2.1 + rng.uniform(-0.3, 0.3))), S(y + 1.6 * r * math.sin(a + i * 2.1))) for i in range(3)], fill=ink)
    else:
        d.line([(S(x - r), S(y)), (S(x + r), S(y))], fill=ink, width=S(2))
        d.line([(S(x), S(y - r)), (S(x), S(y + r))], fill=ink, width=S(2))

# 6. A thick black frame with a white gap: a clear edge for the outline, broken once (not symmetric).
d.rectangle((0, 0, S(W) - 1, S(H) - 1), outline=0, width=S(14))
d.rectangle((S(14), S(14), S(W - 14) - 1, S(H - 14) - 1), outline=255, width=S(5))
d.rectangle((S(W * 0.71), 0, S(W * 0.79), S(19)), fill=255)

img.resize((W, H), Image.LANCZOS).convert('RGB').save(out)
print('wrote', out)
