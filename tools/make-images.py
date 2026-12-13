# Makes assets/og.png (1200x630) and assets/icon-180.png. Run once: python tools/make-images.py
# Needs Pillow. The outputs are committed, so the nightly build does not need Python.
# Our own plug mark only. No app or assistant logos, on purpose.
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
GREEN, MINT, WHITE, DARK = (11, 110, 82), (159, 227, 200), (255, 255, 255), (13, 21, 18)


def font(size, bold=False):
    for name in (["segoeuib.ttf", "arialbd.ttf"] if bold else ["segoeui.ttf", "arial.ttf"]):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default()


def icon(size):
    s = 4  # draw big, then shrink for smooth edges
    u = size * s / 32.0
    im = Image.new("RGBA", (size * s, size * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, size * s - 1, size * s - 1], radius=int(8 * u), fill=GREEN)
    w = int(2.6 * u)
    for x in (12, 20):
        d.line([(x * u, 6 * u), (x * u, 12 * u)], fill=WHITE, width=w)
        d.ellipse([x * u - w / 2, 6 * u - w / 2, x * u + w / 2, 6 * u + w / 2], fill=WHITE)
    d.rectangle([9 * u, 12 * u, 23 * u, 16 * u], fill=WHITE)
    d.pieslice([9 * u, 9 * u, 23 * u, 23 * u], 0, 180, fill=WHITE)
    d.line([(16 * u, 23 * u), (16 * u, 27 * u)], fill=MINT, width=w)
    d.ellipse([16 * u - w / 2, 27 * u - w / 2, 16 * u + w / 2, 27 * u + w / 2], fill=MINT)
    return im.resize((size, size), Image.LANCZOS)


def og():
    w, h = 1200, 630
    im = Image.new("RGB", (w, h), DARK)
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, w, 14], fill=GREEN)
    mark = icon(132)
    im.paste(mark, (90, 110), mark)
    d.text((250, 128), "AI Plug Guide", font=font(84, True), fill=WHITE)
    d.text((92, 300), "Connect your apps to", font=font(64, True), fill=WHITE)
    d.text((92, 380), "your AI assistant", font=font(64, True), fill=MINT)
    d.text((92, 500), "Setup steps from the makers' own docs. Checked every night.", font=font(32), fill=(155, 176, 166))
    return im


if __name__ == "__main__":
    out = ROOT / "assets"
    out.mkdir(exist_ok=True)
    og().save(out / "og.png", optimize=True)
    icon(180).convert("RGB").save(out / "icon-180.png", optimize=True)
    print("wrote", out / "og.png", "and", out / "icon-180.png")
