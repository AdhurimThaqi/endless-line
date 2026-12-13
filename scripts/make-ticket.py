# Builds the AR ticket (the MindAR image target) from the illustrated artwork, plus the
# scan-guide preview and the printable A4 page.
#
# Why an illustration: MindAR tracks corners and texture. The old flat ticket (cream background,
# one big ∞, text) gave it about 12 points to follow, so the island shook and got lost when tilted
# or in dim light. The alpine poster has small, non-repeating detail almost everywhere.
# Rules kept here: no QR code and no long text inside the ticket (repeating shapes confuse the
# matcher), the only flat parts are small (the name tag), same 1542 x 848 shape as before so the
# island sits on it the same way.
#
# Usage: python scripts/make-ticket.py
#   in:  src/assets/targets/ticket-artwork.jpg (1920 x 1080 illustration, made with Canva's AI image generator)
#   out: src/assets/targets/ticket.png, ticket-preview.webp, exports/Endless Line - A4.pdf
# Then compile ticket.png into src/assets/targets/ticket.mind with MindAR 1.2.5's compiler
# (online: https://hiukim.github.io/mind-ar-js-doc/tools/compile). The .mind must match the print.
import io

import qrcode
from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

ART = 'src/assets/targets/ticket-artwork.jpg'
TARGETS = 'src/assets/targets'
PDF = 'exports/Endless Line - A4.pdf'
SITE = 'https://adhurimthaqi.github.io/endless-line/'

W, H = 1542, 848        # target shape (unchanged)
S = 2                   # master is drawn at 2x for the print (3084 x 1696 ≈ 420 dpi at 186 mm)
RED, CREAM, INK = (224, 82, 55), (255, 248, 236), (23, 31, 51)
SERIF = 'src/assets/fonts/source-serif-4.woff2'
SANS = 'src/assets/fonts/source-sans-3.woff2'


def font(path, size, weight=None):
    f = ImageFont.truetype(path, size)
    if weight:
        try:
            f.set_variation_by_axes([weight])
        except OSError:
            pass
    return f


def ticket():
    art = Image.open(ART).convert('RGB')
    # Crop to the ticket's shape: take the spare height from the plain sky at the top.
    aw, ah = art.size
    ch = round(aw * H / W)
    art = art.crop((0, ah - ch - 6, aw, ah - 6)).resize((W * S, H * S), Image.LANCZOS)

    img = art.copy()
    d = ImageDraw.Draw(img)
    # Name tag in the sky, top right (the sky is the one area with little detail anyway).
    title = font(SERIF, 54 * S, 700)
    small = font(SANS, 15 * S, 600)
    pad = 20 * S
    tw = d.textlength('Endless Line', font=title)
    sub = 'FAHRKARTE · BILLET · BIGLIETTO · TICKET'
    route = '2. Kl.  ·  Luzern – Luzern  ·  gültig ab 1902'
    rfont = font(SANS, 17 * S, 600)
    sw = max(d.textlength(sub, font=small), d.textlength(route, font=rfont))
    bw = max(tw, sw) + 2 * pad
    x1, y0 = W * S - 26 * S, 22 * S
    x0, y1 = x1 - bw, y0 + 150 * S
    d.rounded_rectangle((x0, y0, x1, y1), radius=14 * S, fill=RED)
    d.text(((x0 + x1) / 2, y0 + 14 * S), 'Endless Line', font=title, fill=CREAM, anchor='mt')
    d.text(((x0 + x1) / 2, y0 + 92 * S), sub, font=small, fill=CREAM, anchor='mt')
    d.line((x0 + pad, y0 + 115 * S, x1 - pad, y0 + 115 * S), fill=CREAM, width=S)
    d.text(((x0 + x1) / 2, y1 - 12 * S), route, font=rfont, fill=CREAM, anchor='mb')

    # Ticket edge: rounded corners and a thin dark outline, white outside (the paper).
    mask = Image.new('L', img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, W * S - 1, H * S - 1), radius=26 * S, fill=255)
    out = Image.new('RGB', img.size, (255, 255, 255))
    out.paste(img, (0, 0), mask)
    ImageDraw.Draw(out).rounded_rectangle((S, S, W * S - 1 - S, H * S - 1 - S), radius=26 * S, outline=INK, width=3 * S)
    return out


def pdf(master):
    c = canvas.Canvas(PDF, pagesize=A4)
    pw, ph = A4
    c.setTitle('Endless Line – ticket')
    red, ink, grey = HexColor('#e05237'), HexColor('#171f33'), HexColor('#5b6170')

    c.setFillColor(red)
    c.rect(0, ph - 26 * mm, pw, 26 * mm, stroke=0, fill=1)
    c.setFillColor(HexColor('#fff8ec'))
    c.setFont('Times-Bold', 22)
    c.drawString(12 * mm, ph - 16 * mm, 'Endless Line')
    c.setFont('Helvetica', 12)
    c.drawRightString(pw - 12 * mm, ph - 16 * mm, 'Ticket · Billet')

    c.setFillColor(ink)
    c.setFont('Times-Bold', 20)
    c.drawCentredString(pw / 2, ph - 42 * mm, '117 years of Swiss rail, driving across one ticket')
    c.setFillColor(grey)
    c.setFont('Helvetica', 10)
    c.drawCentredString(pw / 2, ph - 50 * mm, 'Bring the ticket to life: a train from each era runs the ∞ line over a small alpine island,'.replace('∞', 'endless'))
    c.drawCentredString(pw / 2, ph - 55 * mm, 'from the 1902 steam engine to today.')

    # The ticket: 186 mm wide, as before.
    tw = 186 * mm
    th = tw * H / W
    tx, ty = (pw - tw) / 2, ph - 65 * mm - th
    buf = io.BytesIO()
    master.save(buf, 'PNG')
    c.drawImage(ImageReader(buf), tx, ty, tw, th)
    c.setDash(4, 3)
    c.setStrokeColor(grey)
    c.setLineWidth(0.6)
    c.roundRect(tx - 3 * mm, ty - 3 * mm, tw + 6 * mm, th + 6 * mm, 6 * mm, stroke=1, fill=0)
    c.setDash()
    c.setFont('Helvetica', 7.5)
    c.drawString(tx, ty - 8 * mm, '✂  Cut along the dashed line, or leave the ticket on the page. Keep it flat. Print at 100 %, on matte paper.'.replace('✂  ', ''))

    # How to use: three steps and the QR code (outside the ticket, so it can't confuse tracking).
    top = ty - 22 * mm
    qr = qrcode.make(SITE, border=1).convert('RGB')
    qbuf = io.BytesIO()
    qr.save(qbuf, 'PNG')
    q = 34 * mm
    c.drawImage(ImageReader(qbuf), 14 * mm, top - q, q, q)
    steps = [
        ('1  Scan the code', ['Opens the site in your', 'phone\'s browser.', 'No app needed.']),
        ('2  Tap "Start AR"', ['Allow the camera when', 'asked. The images stay', 'on your phone.']),
        ('3  Point at the ticket', ['Hold the phone 25–40 cm', 'above it, so the whole', 'ticket is in view.']),
    ]
    sx = 56 * mm
    col = (pw - sx - 12 * mm) / 3
    for k, (head, lines) in enumerate(steps):
        x = sx + k * col
        c.setFillColor(red)
        c.setFont('Helvetica-Bold', 11)
        c.drawString(x, top - 6 * mm, head)
        c.setFillColor(ink)
        c.setFont('Helvetica', 8.5)
        for j, line in enumerate(lines):
            c.drawString(x, top - 13 * mm - j * 4.2 * mm, line)

    c.setFillColor(grey)
    c.setFont('Helvetica', 8)
    c.drawString(12 * mm, 20 * mm, 'Best in good light, on matte paper. No ticket? Open the site and tap "No ticket? View in 3D".')
    c.drawString(12 * mm, 14 * mm, f'HSLU · Immersive Technologies · WebXR · HS 2026 · {SITE}')
    c.save()


master = ticket()
target = master.resize((W, H), Image.LANCZOS)
target.save(f'{TARGETS}/ticket.png', optimize=True)
target.resize((480, 264), Image.LANCZOS).save(f'{TARGETS}/ticket-preview.webp', quality=82)
pdf(master)
print('wrote ticket.png, ticket-preview.webp,', PDF)
