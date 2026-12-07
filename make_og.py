#!/usr/bin/env python3
"""AniMint OG image: 1200x630, near-black canvas, electric violet brand."""
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
img = Image.new("RGB", (W, H), (10, 10, 15))
d = ImageDraw.Draw(img)
VIOLET = (191, 0, 255)
WHITE = (244, 242, 250)
MUTED = (167, 163, 184)

# AniMint logo mark in a rounded square: violet tile, bold white "A", mint crossbar
box = (90, 215, 290, 415)
d.rounded_rectangle(box, radius=42, fill=VIOLET)
MINT = (61, 255, 156)
s = 200 / 64  # mark viewBox 64 -> 200px tile
def P(x, y):
    return (90 + x * s, 215 + y * s)
d.polygon([P(32, 11), P(52, 53), P(42, 53), P(32, 30.5), P(22, 53), P(12, 53)], fill=(255, 255, 255))
d.rounded_rectangle([P(24, 41), P(40, 46.5)], radius=3, fill=MINT)

def font(size, bold=True):
    path = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    return ImageFont.truetype(path, size)

d.text((340, 238), "Ani", font=font(120), fill=WHITE)
w = d.textlength("Ani", font=font(120))
d.text((340 + w, 238), "Mint", font=font(120), fill=VIOLET)
d.text((344, 392), "Seasonal charts · Episode countdowns · Watch orders · Quiz", font=font(34, bold=False), fill=MUTED)
img.save("/home/hatch/workspace/animint/og-image.png")
print("og-image.png written")
