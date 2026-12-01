# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=10"]
# ///
"""Build assets/img/og.png, the 1200x630 link-preview image.

Matches the site: deep navy, a sparse starfield, and the four background
chart shapes (bars, trend, scatter, donut) in the site's chart palette, with
the name and the intro line on the left.

Needs the Public Sans variable TTF (OFL); downloaded to scripts/.cache/ on
first run (curl). Run:  uv run scripts/build_og.py
"""

from __future__ import annotations

import random
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FONT = ROOT / "scripts" / ".cache" / "PublicSans.ttf"
FONT_URL = "https://github.com/google/fonts/raw/main/ofl/publicsans/PublicSans%5Bwght%5D.ttf"
OUT = ROOT / "assets" / "img" / "og.png"

W, H, S = 1200, 630, 2  # draw at 2x, downsample for smooth edges
BG = (7, 12, 24)
TEXT = (232, 236, 244)
TEXT_2 = (138, 148, 168)
AMBER, BLUE, VIOLET, TEAL = (242, 178, 51), (91, 155, 255), (167, 139, 250), (52, 211, 180)
CHART_ALPHA = 0.22  # stronger than on the site, so the shapes survive a small preview


def font(size: int, weight: str) -> ImageFont.FreeTypeFont:
    if not FONT.exists():
        FONT.parent.mkdir(parents=True, exist_ok=True)
        FONT.write_bytes(subprocess.run(["curl", "-sSfL", FONT_URL], check=True, capture_output=True).stdout)
    f = ImageFont.truetype(str(FONT), size * S)
    f.set_variation_by_name(weight)
    return f


def rgba(c: tuple[int, int, int], a: float) -> tuple[int, int, int, int]:
    return (*c, round(255 * a))


def main() -> None:
    img = Image.new("RGB", (W * S, H * S), BG)
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    rnd = random.Random(2026)

    # Starfield
    for _ in range(140):
        x, y = rnd.uniform(0, W) * S, rnd.uniform(0, H) * S
        r = rnd.uniform(0.6, 1.1) * S
        col = rnd.choice([AMBER, BLUE]) if rnd.random() < 0.12 else TEXT
        d.ellipse((x - r, y - r, x + r, y + r), fill=rgba(col, rnd.uniform(0.15, 0.55)))

    a = CHART_ALPHA
    # Bars (top right): six rounded bars
    bx, base = 760, 250
    for i, (h, c) in enumerate(zip([90, 60, 130, 80, 110, 150], [AMBER, BLUE, VIOLET, TEAL, AMBER, BLUE])):
        x0 = bx + i * 52
        d.rounded_rectangle(((x0) * S, (base - h) * S, (x0 + 38) * S, base * S), radius=6 * S, fill=rgba(c, a))

    # Donut (bottom right)
    cx, cy, R = 1040, 460, 92
    d.ellipse(((cx - R) * S, (cy - R) * S, (cx + R) * S, (cy + R) * S), outline=rgba(BLUE, a * 0.45), width=28 * S)
    d.arc(((cx - R) * S, (cy - R) * S, (cx + R) * S, (cy + R) * S), -90, 47, fill=rgba(AMBER, a), width=28 * S)
    r2 = 54
    d.arc(((cx - r2) * S, (cy - r2) * S, (cx + r2) * S, (cy + r2) * S), 120, 214, fill=rgba(TEAL, a), width=18 * S)

    # Trend line + dashed line (bottom middle-right)
    pts = [(700, 560), (760, 520), (810, 535), (870, 470), (930, 430)]
    d.line([(x * S, y * S) for x, y in pts], fill=rgba(AMBER, a), width=5 * S, joint="curve")
    for x, y in pts[-2:]:
        d.ellipse(((x - 7) * S, (y - 7) * S, (x + 7) * S, (y + 7) * S), fill=rgba(TEAL if x == 930 else AMBER, a))
    dx0, dy0, dx1, dy1 = 700, 580, 930, 500
    for k in range(0, 20, 2):
        t0, t1 = k / 20, (k + 1) / 20
        d.line(((dx0 + (dx1 - dx0) * t0) * S, (dy0 + (dy1 - dy0) * t0) * S,
                (dx0 + (dx1 - dx0) * t1) * S, (dy0 + (dy1 - dy0) * t1) * S), fill=rgba(BLUE, a), width=3 * S)

    # Scatter (top far right) with thin connecting line
    sp = [(1080, 200), (1100, 170), (1118, 182), (1136, 140), (1152, 150), (1168, 110), (1184, 92)]
    d.line([(x * S, y * S) for x, y in sp], fill=rgba(VIOLET, a * 0.8), width=2 * S)
    for i, (x, y) in enumerate(sp):
        r = (5 + (i % 3) * 2) * S
        d.ellipse((x * S - r, y * S - r, x * S + r, y * S + r), fill=rgba([VIOLET, BLUE, TEAL][i % 3], a))

    img.paste(layer, (0, 0), layer)

    t = ImageDraw.Draw(img)
    t.text((72 * S, 214 * S), "Ramón Eppens", font=font(80, "SemiBold"), fill=TEXT)
    t.text((76 * S, 330 * S), "I turn messy public data into maps,", font=font(34, "Regular"), fill=TEXT_2)
    t.text((76 * S, 376 * S), "models and tools people use.", font=font(34, "Regular"), fill=TEXT_2)
    t.rounded_rectangle((76 * S, 456 * S, 82 * S, 504 * S), radius=3 * S, fill=AMBER)
    t.text((98 * S, 464 * S), "ramoneppens.github.io", font=font(24, "Medium"), fill=TEXT)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.resize((W, H), Image.LANCZOS).save(OUT, optimize=True)
    print(f"wrote {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
