# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=10"]
# ///
"""Build the hero-map points and the Open Graph image.

Source: NYC Open Data, "NYPD Complaint Data Historic" (dataset qgea-i56i).
Keeps complaints reported in 2025 that have published coordinates and a
start time. Downloads a ~1% server-side sample (complaint IDs ending in "00"),
then draws a fixed-seed random sample of 4,000 from it, and writes:

  assets/data/hero-points.bin   compact binary read by assets/js/hero-map.js
  assets/img/og.png             1200x630 link-preview image

Withheld locations (e.g. sex crimes) have no coordinates in the source and
are therefore never drawn. Only latitude, longitude and start time are
downloaded; no offense, suspect or victim fields.

Binary layout (little-endian):
  4 x float32   bbox: min_lon, min_lat, max_lon, max_lat
  N x 2 uint16  x, y quantized to the bbox (0..65535), y grows northward
  N x uint8     hour of day the complaint started (0..23)
Points are sorted by hour. N = (file_size - 16) / 5.

Run:  uv run scripts/build_hero_points.py
The raw download is cached in scripts/.cache/ (not committed).
"""

from __future__ import annotations

import csv
import json
import math
import random
import struct
import subprocess
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "scripts" / ".cache"
RAW = CACHE / "nypd_complaints_2025_points.csv"
OUT_BIN = ROOT / "assets" / "data" / "hero-points.bin"
OUT_OG = ROOT / "assets" / "img" / "og.png"
FONT = CACHE / "PublicSans.ttf"

YEAR = 2025
SAMPLE_SIZE = 4000
SEED = 2025
API = "https://data.cityofnewyork.us/resource/qgea-i56i.json"

# Generous NYC bounding box; drops the few geocoding outliers.
NYC_BBOX = (-74.27, 40.49, -73.68, 40.92)


def fetch(url: str) -> bytes:
    """GET a URL with curl (ships with Windows 10+, macOS and most Linux).

    curl instead of urllib because some Python builds on Windows abort on HTTPS
    ("OPENSSL_Uplink: no OPENSSL_Applink") in a way try/except cannot catch.
    """
    return subprocess.run(["curl", "-sSfL", "--max-time", "300", url],
                          check=True, capture_output=True).stdout


def download() -> None:
    """Fetch a server-side ~1% sample: complaints whose ID ends in "00".

    Complaint IDs are sequential, so the last two digits are unrelated to place
    or time; this keeps the request to one small query (~20 s) instead of
    paging through ~580K rows (~2 h on this API).
    """
    CACHE.mkdir(parents=True, exist_ok=True)
    where = (
        f"rpt_dt between '{YEAR}-01-01T00:00:00' and '{YEAR}-12-31T23:59:59'"
        " and latitude is not null and cmplnt_fr_tm is not null"
        " and cmplnt_num like '%00'"
    )
    params = {
        "$select": "cmplnt_num,latitude,longitude,cmplnt_fr_tm",
        "$where": where,
        "$order": "cmplnt_num",
        "$limit": 50_000,
    }
    page = json.loads(fetch(API + "?" + urllib.parse.urlencode(params)))
    rows = [(r["latitude"], r["longitude"], r["cmplnt_fr_tm"]) for r in page]
    print(f"  fetched {len(rows):,} rows")
    with RAW.open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["latitude", "longitude", "cmplnt_fr_tm"])
        w.writerows(rows)


def load() -> list[tuple[float, float, int]]:
    pts = []
    with RAW.open() as f:
        for r in csv.DictReader(f):
            try:
                lat = float(r["latitude"])
                lon = float(r["longitude"])
                hour = int(r["cmplnt_fr_tm"][:2])
            except (ValueError, TypeError):
                continue
            if not (NYC_BBOX[0] <= lon <= NYC_BBOX[2] and NYC_BBOX[1] <= lat <= NYC_BBOX[3]):
                continue
            if not 0 <= hour <= 23:
                continue
            pts.append((lon, lat, hour))
    return pts


def write_bin(sample: list[tuple[float, float, int]]) -> None:
    min_lon = min(p[0] for p in sample)
    max_lon = max(p[0] for p in sample)
    min_lat = min(p[1] for p in sample)
    max_lat = max(p[1] for p in sample)
    sample = sorted(sample, key=lambda p: p[2])
    q = lambda v, lo, hi: round((v - lo) / (hi - lo) * 65535)
    buf = bytearray(struct.pack("<4f", min_lon, min_lat, max_lon, max_lat))
    for lon, lat, _ in sample:
        buf += struct.pack("<2H", q(lon, min_lon, max_lon), q(lat, min_lat, max_lat))
    buf += bytes(p[2] for p in sample)
    OUT_BIN.parent.mkdir(parents=True, exist_ok=True)
    OUT_BIN.write_bytes(buf)
    print(f"wrote {OUT_BIN.relative_to(ROOT)} ({len(buf):,} bytes, {len(sample):,} points)")


def write_og(sample: list[tuple[float, float, int]]) -> None:
    from PIL import Image, ImageDraw, ImageFont

    W, H, S = 1200, 630, 2  # draw at 2x, downsample for smooth dots
    bg, ink, muted, dot = (255, 255, 255), (26, 26, 26), (95, 99, 104), (154, 106, 0)
    img = Image.new("RGB", (W * S, H * S), bg)
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    min_lon = min(p[0] for p in sample); max_lon = max(p[0] for p in sample)
    min_lat = min(p[1] for p in sample); max_lat = max(p[1] for p in sample)
    k = math.cos(math.radians((min_lat + max_lat) / 2))
    span_x, span_y = (max_lon - min_lon) * k, max_lat - min_lat
    box_w, box_h = 440 * S, (H - 80) * S  # right side, clear of the text
    scale = min(box_w / span_x, box_h / span_y)
    x0 = W * S - span_x * scale - 48 * S
    y0 = (H * S - span_y * scale) / 2
    r = 1.6 * S
    for lon, lat, _ in sample:
        x = x0 + (lon - min_lon) * k * scale
        y = y0 + (max_lat - lat) * scale
        d.ellipse((x - r, y - r, x + r, y + r), fill=dot + (150,))
    img.paste(layer, (0, 0), layer)

    t = ImageDraw.Draw(img)
    def font(size: int, weight: str) -> ImageFont.FreeTypeFont:
        f = ImageFont.truetype(str(FONT), size * S)
        f.set_variation_by_name(weight)
        return f
    t.text((72 * S, 230 * S), "Ramón Eppens", font=font(76, "SemiBold"), fill=ink)
    t.text((76 * S, 336 * S), "I work with messy public data and turn it", font=font(32, "Regular"), fill=muted)
    t.text((76 * S, 378 * S), "into maps, models and tools people use.", font=font(32, "Regular"), fill=muted)
    t.text((76 * S, 540 * S), f"Dots: sample of NYPD complaints reported in {YEAR}, NYC Open Data",
           font=font(18, "Regular"), fill=muted)

    OUT_OG.parent.mkdir(parents=True, exist_ok=True)
    img.resize((W, H), Image.LANCZOS).save(OUT_OG, optimize=True)
    print(f"wrote {OUT_OG.relative_to(ROOT)}")


def main() -> None:
    if not RAW.exists():
        print(f"downloading {YEAR} complaint locations from NYC Open Data")
        download()
    pts = load()
    print(f"{len(pts):,} usable complaints with coordinates and start time")
    sample = random.Random(SEED).sample(pts, SAMPLE_SIZE)
    write_bin(sample)
    if FONT.exists():
        write_og(sample)
    else:
        print(f"skipped og.png: put Public Sans variable TTF at {FONT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
