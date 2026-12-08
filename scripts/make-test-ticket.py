# Generates the high-contrast test ticket for MindAR (same size as src/assets/targets/ticket.png).
# Usage: python scripts/make-test-ticket.py src/assets/targets/ticket.png <out-dir>
# Keeps the ticket's red header and info column; the main area becomes a low-poly landscape
# (neighbouring triangles differ clearly in brightness). Variants, compared on 08.12.2026:
#   a  landscape only
#   b  + a bold ∞ railway track with sleepers, station labels, year badges
#   c  + small irregular marks in every triangle (detail for close-ups)  <- used: ticket-test.png
# After changing it: compile target-c.png into ticket-test.mind with MindAR 1.2.5's compiler.
import math
import random
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ticket_path, out_dir = sys.argv[1], sys.argv[2]
W, H = 1542, 848
HEADER = 100          # red header band height (kept from the ticket)
COLUMN_X = 1196       # the dashed line: the info column with the QR code starts here
rng = random.Random(1902)

# Palette with a wide spread of brightness (MindAR works on grey values).
PALETTE = [
    (23, 31, 51), (40, 52, 78), (70, 84, 110), (120, 134, 150), (196, 204, 210),
    (250, 244, 230), (224, 82, 55), (150, 40, 30), (60, 110, 70), (120, 160, 90),
    (230, 200, 120), (255, 255, 255), (12, 14, 20),
]


def luma(c):
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def font(size, bold=False):
    names = ['arialbd.ttf', 'segoeuib.ttf'] if bold else ['arial.ttf', 'segoeui.ttf']
    for name in names:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default()


def low_poly(draw, x0, y0, x1, y1):
    """Jittered, uneven grid of triangles; neighbours get clearly different brightness."""
    xs = [x0]
    while xs[-1] < x1:
        xs.append(xs[-1] + rng.choice([55, 70, 90, 120, 150]))
    ys = [y0]
    while ys[-1] < y1:
        ys.append(ys[-1] + rng.choice([50, 65, 85, 110]))
    pts = {}
    for i, x in enumerate(xs):
        for j, y in enumerate(ys):
            edge = i in (0, len(xs) - 1) or j in (0, len(ys) - 1)
            jx = 0 if edge else rng.uniform(-0.38, 0.38) * 70
            jy = 0 if edge else rng.uniform(-0.38, 0.38) * 60
            pts[i, j] = (min(max(x + jx, x0), x1), min(max(y + jy, y0), y1))
    last = None
    for i in range(len(xs) - 1):
        for j in range(len(ys) - 1):
            a, b, c, d = pts[i, j], pts[i + 1, j], pts[i + 1, j + 1], pts[i, j + 1]
            tris = [(a, b, c), (a, c, d)] if rng.random() < 0.5 else [(a, b, d), (b, c, d)]
            for tri in tris:
                for _ in range(10):
                    colour = rng.choice(PALETTE)
                    if last is None or abs(luma(colour) - luma(last)) > 60:
                        break
                last = colour
                draw.polygon(tri, fill=colour, outline=(12, 14, 20))
                if FINE:
                    fine_detail(draw, tri, colour)


FINE = False


def fine_detail(draw, tri, colour):
    """Small, irregular marks inside a triangle (contrasting): detail for close-ups, never a repeating pattern."""
    ink = (12, 14, 20) if luma(colour) > 130 else (250, 244, 230)
    (ax, ay), (bx, by), (cx, cy) = tri
    area = abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) / 2
    for _ in range(int(area / 900)):
        u, v = rng.random(), rng.random()
        if u + v > 1:
            u, v = 1 - u, 1 - v
        x = ax + u * (bx - ax) + v * (cx - ax)
        y = ay + u * (by - ay) + v * (cy - ay)
        kind = rng.random()
        r = rng.choice([3, 4, 6, 8])
        if kind < 0.4:
            draw.ellipse((x - r, y - r, x + r, y + r), fill=ink)
        elif kind < 0.7:
            ang = rng.uniform(0, math.pi)
            draw.line([(x - r * 1.8 * math.cos(ang), y - r * 1.8 * math.sin(ang)), (x + r * 1.8 * math.cos(ang), y + r * 1.8 * math.sin(ang))], fill=ink, width=3)
        else:
            draw.polygon([(x, y - r * 1.4), (x + r * 1.2, y + r), (x - r * 1.2, y + r)], fill=ink)


def infinity_points(cx, cy, a, n=900):
    """Lemniscate of Gerono-like ∞ (wide loops), as points."""
    out = []
    for k in range(n):
        t = 2 * math.pi * k / n
        out.append((cx + a * math.sin(t), cy + a * 0.42 * math.sin(2 * t)))
    return out


def railway(draw, pts):
    """A bold track: white bed, black rails, sleepers of uneven gaps (no repeating rhythm)."""
    draw.line(pts + [pts[0]], fill=(250, 244, 230), width=46, joint='curve')
    acc = 0
    nxt = 0
    for k in range(len(pts)):
        p, q = pts[k], pts[(k + 1) % len(pts)]
        seg = math.dist(p, q)
        acc += seg
        if acc >= nxt:
            nxt = acc + rng.choice([16, 19, 23, 27])
            dx, dy = (q[0] - p[0]) / seg, (q[1] - p[1]) / seg
            nx, ny = -dy, dx
            draw.line([(p[0] + nx * 19, p[1] + ny * 19), (p[0] - nx * 19, p[1] - ny * 19)], fill=(40, 28, 20), width=6)
    for side in (-10, 10):
        rail = []
        for k in range(len(pts)):
            p, q = pts[k], pts[(k + 1) % len(pts)]
            seg = math.dist(p, q) or 1
            nx, ny = -(q[1] - p[1]) / seg, (q[0] - p[0]) / seg
            rail.append((p[0] + nx * side, p[1] + ny * side))
        draw.line(rail + [rail[0]], fill=(12, 14, 20), width=4, joint='curve')


def labels(draw):
    names = ['Luzern', 'Erstfeld', 'Göschenen', 'Airolo', 'Bellinzona', 'Arth-Goldau', 'Flüelen',
             'Amsteg', 'Wassen', 'Biasca', 'Faido', 'Brunnen']
    spots = [(70, 190), (420, 150), (760, 205), (980, 300), (90, 620), (330, 560),
             (690, 640), (930, 560), (520, 360), (250, 420), (860, 430), (600, 230)]
    for name, (x, y) in zip(names, spots):
        f = font(rng.choice([22, 26, 30]), bold=rng.random() < 0.5)
        box = draw.textbbox((x, y), name, font=f)
        draw.rectangle((box[0] - 6, box[1] - 4, box[2] + 6, box[3] + 4), fill=(255, 255, 255), outline=(12, 14, 20), width=2)
        draw.text((x, y), name, font=f, fill=(12, 14, 20))


ticket = Image.open(ticket_path).convert('RGB').resize((W, H))
for variant in ('a', 'b', 'c'):
    rng.seed(1902)
    FINE = variant == 'c'
    img = ticket.copy()
    draw = ImageDraw.Draw(img)
    # Main area: low-poly landscape instead of the cream background, the ∞ and the timeline.
    low_poly(draw, 0, HEADER, COLUMN_X - 14, H)
    if variant in ('b', 'c'):
        railway(draw, infinity_points(585, 470, 400))
        labels(draw)
        # Year markers kept as bold, distinct badges along the bottom (different widths).
        for k, (year, x) in enumerate([(1902, 60), (1919, 300), (1964, 540), (1992, 790), (2019, 1010)]):
            f = font(34 + 4 * k, bold=True)
            box = draw.textbbox((x, 772), str(year), font=f)
            draw.rectangle((box[0] - 10, box[1] - 8, box[2] + 10, box[3] + 8), fill=(12, 14, 20))
            draw.text((x, 772), str(year), font=f, fill=(255, 255, 255))
    # The info column keeps its text and QR; give its cream background some structure too.
    col = Image.new('RGB', (W - COLUMN_X, H - HEADER), (250, 244, 230))
    cd = ImageDraw.Draw(col)
    for k in range(0, H, 34):
        cd.line([(0, k), (W, k - 120)], fill=(214, 206, 190), width=10)
    keep = ticket.crop((COLUMN_X, HEADER, W, H))
    mask = keep.convert('L').point(lambda v: 255 if v < 200 else 0).filter(ImageFilter.MaxFilter(5))
    col.paste(keep, (0, 0), mask)
    img.paste(col, (COLUMN_X, HEADER))
    draw.line([(COLUMN_X - 2, HEADER), (COLUMN_X - 2, H)], fill=(12, 14, 20), width=4)
    img.save(f'{out_dir}/target-{variant}.png')
    print('wrote', f'{out_dir}/target-{variant}.png')
