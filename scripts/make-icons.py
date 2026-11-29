# Pravi ikonice aplikacije (PWA / Google Play) iz istog izgleda kao logo: „L!“ na tamnoj podlozi.
#   python3 scripts/make-icons.py
from PIL import Image, ImageDraw, ImageFont

BG = (255, 210, 63)   # žuta iz teme „stiker“
INK = (27, 19, 64)
TEXT = (255, 255, 255)
ACCENT = (255, 61, 127)
HOT = (255, 79, 139)
FONT = '/usr/share/fonts/opentype/inter/Inter-Black.otf'


def draw(size, scale=1.0, rounded=True):
    big = 1024
    img = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if rounded:
        d.rounded_rectangle([0, 0, big, big], radius=220, fill=BG)
    else:
        d.rectangle([0, 0, big, big], fill=BG)
    # Logo na posebnom sloju da može da se nakrivi kao na sajtu.
    layer = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    font = ImageFont.truetype(FONT, int(640 * scale))
    parts = [('L', TEXT), ('!', ACCENT)]
    widths = [ld.textlength(t, font=font) for t, _ in parts]
    x = (big - sum(widths)) / 2
    top = big / 2 - font.getbbox('L')[3] / 2 - font.getbbox('L')[1] / 2
    shadow = int(28 * scale)
    stroke = int(22 * scale)
    for (t, color), w in zip(parts, widths):
        ld.text((x + shadow, top + shadow), t, font=font, fill=INK, stroke_width=stroke, stroke_fill=INK)
        ld.text((x, top), t, font=font, fill=color, stroke_width=stroke, stroke_fill=INK)
        x += w
    layer = layer.rotate(4, resample=Image.BICUBIC, center=(big / 2, big / 2))
    img.alpha_composite(layer)
    return img.resize((size, size), Image.LANCZOS)


draw(192).save('icons/icon-192.png')
draw(512).save('icons/icon-512.png')
draw(512, scale=0.72, rounded=False).save('icons/maskable-512.png')  # Android sam seče oblik
draw(180, rounded=False).convert('RGB').save('icons/apple-touch-icon.png')
draw(48).save('icons/favicon-48.png')
print('ikonice napravljene')
