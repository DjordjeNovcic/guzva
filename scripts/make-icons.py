# Pravi ikonice aplikacije (PWA / Google Play) iz istog izgleda kao logo: „L!“ na tamnoj podlozi.
#   python3 scripts/make-icons.py
from PIL import Image, ImageDraw, ImageFont

BG = (255, 210, 63)   # žuta iz teme „stiker“
INK = (17, 17, 24)
TEXT = (255, 230, 0)
ACCENT = (255, 45, 45)
HOT = (255, 79, 139)
FONT = '/usr/share/fonts/opentype/inter/Inter-Black.otf'


def draw(size, scale=1.0, rounded=True):
    big = 1024
    img = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # gradijent iz teme „kviz-šou“: ljubičasta → roze
    grad = Image.new('RGBA', (big, big))
    gp = grad.load()
    A, B = (23, 70, 209), (15, 47, 150)
    for y in range(big):
        for x in range(big):
            t = (x * 0.35 + y * 0.65) / big
            gp[x, y] = tuple(int(A[i] + (B[i] - A[i]) * t) for i in range(3)) + (255,)
    mask = Image.new('L', (big, big), 0)
    md = ImageDraw.Draw(mask)
    if rounded:
        md.rounded_rectangle([0, 0, big, big], radius=220, fill=255)
    else:
        md.rectangle([0, 0, big, big], fill=255)
    img.paste(grad, (0, 0), mask)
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
# iPhone aplikacija (App Store): 1024×1024, kvadrat bez providnosti — iOS sam zaobli ivice.
import os
ios_icon = 'app/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'
if os.path.isdir(os.path.dirname(ios_icon)):
    draw(1024, rounded=False).convert('RGB').save(ios_icon)
print('ikonice napravljene')
