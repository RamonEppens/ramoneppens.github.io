# /// script
# requires-python = ">=3.11"
# ///
"""Build the dot-matrix world map used in the Education section.

Source: Natural Earth 1:110m land polygons (public domain).
Writes assets/img/world-dots.svg: one dot per grid cell whose centre is on
land, drawn as a single path (zero-length segments with round caps) so the
file stays small. Dots use currentColor so CSS can theme them.

Run:  uv run scripts/build_world_dots.py
"""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "scripts" / ".cache"
SRC = CACHE / "ne_110m_land.geojson"
OUT = ROOT / "assets" / "img" / "world-dots.svg"
URL = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson"

# Crop: the Americas to Europe. Equirectangular, 1 unit = 1 degree.
LON0, LON1 = -125.0, 45.0
LAT0, LAT1 = -57.0, 72.0
STEP = 2.0


def inside(x: float, y: float, ring: list[list[float]]) -> bool:
    hit = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            hit = not hit
        j = i
    return hit


def main() -> None:
    if not SRC.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        SRC.write_bytes(subprocess.run(["curl", "-sSfL", URL], check=True, capture_output=True).stdout)
    polys = []
    for f in json.loads(SRC.read_text(encoding="utf-8"))["features"]:
        g = f["geometry"]
        rings = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
        for poly in rings:
            outer, holes = poly[0], poly[1:]
            xs = [p[0] for p in outer]; ys = [p[1] for p in outer]
            polys.append((min(xs), max(xs), min(ys), max(ys), outer, holes))

    segs = []
    lat = LAT1 - STEP / 2
    while lat > LAT0:
        lon = LON0 + STEP / 2
        while lon < LON1:
            for x0, x1, y0, y1, outer, holes in polys:
                if x0 <= lon <= x1 and y0 <= lat <= y1 and inside(lon, lat, outer) \
                        and not any(inside(lon, lat, h) for h in holes):
                    segs.append(f"M{lon - LON0:g} {LAT1 - lat:g}h0")
                    break
            lon += STEP
        lat -= STEP

    w, h = LON1 - LON0, LAT1 - LAT0
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:g} {h:g}">'
        f'<path d="{"".join(segs)}" stroke="currentColor" stroke-width="1.1" '
        f'stroke-linecap="round" fill="none"/></svg>\n'
    )
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(svg, encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} ({len(svg):,} bytes, {len(segs):,} dots)")


if __name__ == "__main__":
    main()
