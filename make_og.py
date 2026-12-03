#!/usr/bin/env python3
"""AniMint OG image: 1200x630, near-black canvas, electric violet brand."""
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
img = Image.new("RGB", (W, H), (10, 10, 15))
d = ImageDraw.Draw(img)
VIOLET = (191, 0, 255)
WHITE = (244, 242, 250)
MUTED = (167, 163, 184)

# violet star mark in a rounded square
box = (90, 215, 290, 415)
d.rounded_rectangle(box, radius=42, fill=VIOLET)
cx, cy, r = 190, 315, 74
import math
pts = []
for i in range(10):
    ang = -math.pi / 2 + i * math.pi / 5
    rad = r if i % 2 == 0 else r * 0.48
    pts.append((cx + rad * math.cos(ang), cy + rad * math.sin(ang)))
d.polygon(pts, fill=(255, 255, 255))

def font(size, bold=True):
    path = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    return ImageFont.truetype(path, size)

d.text((340, 238), "Ani", font=font(120), fill=WHITE)
w = d.textlength("Ani", font=font(120))
d.text((340 + w, 238), "Mint", font=font(120), fill=VIOLET)
d.text((344, 392), "Seasonal charts · Episode countdowns · Watch orders · Quiz", font=font(34, bold=False), fill=MUTED)
img.save("/home/hatch/workspace/animint/og-image.png")
print("og-image.png written")
