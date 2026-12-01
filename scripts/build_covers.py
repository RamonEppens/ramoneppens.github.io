# /// script
# requires-python = ">=3.11"
# ///
"""Build the six illustrated project covers (inline SVG) and inject them into
index.html and projects/index.html, between <!-- cover:SLUG --> markers.

Visual system shared by all covers:
  - 16:10 frame, viewBox 320x200, content inside 24px margins
  - flat geometric shapes; outlines 2px, fine lines 1px
  - colors only from CSS variables (site.css, "Project covers"), so every
    cover follows the dark/light theme
  - one hover animation per cover that tells the project's idea; it plays
    once per hover and is off with prefers-reduced-motion

Data (see scripts/data/README.md):
  nyc-crime-map              borough outlines (via the 311 team repo) + 2025 NYPD sample
  commercial-prioritization  illustrative rows only, no client data
  la-nacion                  generic newspaper page, no branding; illustrative blocks
  deputies-topics            seat counts from the published prevalence figures
  boardgame-ratings          stars fill to the median hold-out prediction (~7.0 / 10)
  nyc-311                    monthly NYC 311 complaints 2010-2024 (team repo CSV)

Run:  uv run scripts/build_covers.py
"""

from __future__ import annotations

import csv
import json
import math
import random
import re
import statistics
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "scripts" / "data"
PAGES = [ROOT / "index.html", ROOT / "projects" / "index.html", *sorted((ROOT / "projects").glob("*/index.html"))]
W, H, M = 320, 200, 24
HOVER = ".tile:is(:hover,:focus-within) .cover"


def n(v: float) -> str:
    return f"{v:.1f}".rstrip("0").rstrip(".")


def frame(slug: str, body: str, label: str, style: str = "") -> str:
    # Decorative (the card title names the project); data-label documents the drawing.
    st = f"<style>{style}</style>" if style else ""
    return (f'<svg class="cover cover--{slug}" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice" '
            f'aria-hidden="true" focusable="false" data-label="{label}">{st}'
            f'<rect class="cv-bg" width="{W}" height="{H}"/>{body}</svg>')


# ---------------------------------------------------------------- NYC Crime Map

def crime() -> str:
    boros = json.load(open(DATA / "nyc_boroughs_simplified.json"))
    pts = [(float(r["lon"]), float(r["lat"])) for r in csv.DictReader(open(DATA / "nypd_complaints_2025_sample.csv"))]
    rings = [r for rs in boros.values() for r in rs]
    lo0 = min(x for r in rings for x, _ in r); lo1 = max(x for r in rings for x, _ in r)
    la0 = min(y for r in rings for _, y in r); la1 = max(y for r in rings for _, y in r)
    k = math.cos(math.radians((la0 + la1) / 2))
    bx0, bx1, by0, by1 = 150, W - M, M, H - M
    s = min((bx1 - bx0) / ((lo1 - lo0) * k), (by1 - by0) / (la1 - la0))
    ox = bx0 + ((bx1 - bx0) - (lo1 - lo0) * k * s) / 2
    oy = by0 + ((by1 - by0) - (la1 - la0) * s) / 2

    def P(lon, lat):
        return ox + (lon - lo0) * k * s, oy + (la1 - lat) * s

    shapes = "".join(
        '<path class="cv-boro" d="'
        + "".join(("M" if i == 0 else "L") + f"{n(x)} {n(y)}" for i, (x, y) in enumerate(P(*p) for p in r))
        + 'Z"/>' for r in rings)
    dots = "".join(f"M{n(x)} {n(y)}h0" for x, y in (P(*p) for p in random.Random(3).sample(pts, 520)))
    # The pin drops on a real sample point in central Brooklyn.
    tx, ty = P(*min(pts, key=lambda p: (p[0] + 73.945) ** 2 + (p[1] - 40.675) ** 2))
    body = (
        shapes
        + f'<path class="cv-dots" d="{dots}"/>'
        + f'<circle class="cv-hl" cx="{n(tx)}" cy="{n(ty)}" r="15"/>'
        + f'<g transform="translate({n(tx)} {n(ty)})"><g class="cv-pin">'
          '<path class="cv-fill-amber" d="M0 0C-5 -8 -8 -11 -8 -15.5A8 8 0 1 1 8 -15.5C8 -11 5 -8 0 0Z"/>'
          '<circle class="cv-fill-bg" cy="-15.5" r="3"/></g></g>'
        # search pill + result skeleton
        + '<rect class="cv-paper" x="24" y="30" width="138" height="26" rx="13"/>'
        + '<circle class="cv-stroke" cx="40" cy="42.5" r="4.5"/><path class="cv-stroke" d="M43.5 46l3.5 3.5"/>'
        + '<text class="cv-text" x="53" y="46.5" data-i18n="cover.search">Search an address</text>'
        + '<rect class="cv-skel" x="32" y="68" width="104" height="4" rx="2"/>'
        + '<rect class="cv-skel" x="32" y="78" width="82" height="4" rx="2"/>'
        + '<rect class="cv-skel" x="32" y="88" width="94" height="4" rx="2"/>'
    )
    return frame("nyc-crime-map", body, "NYC boroughs with complaint dots and an address search; a pin drops on a block")


# ------------------------------------------------------------ Thesis (illustrative)

SHOP = '<path class="cv-stroke" d="M-7 -1h14M-6 -1v8h12v-8M-7 -1l2 -6h10l2 6M-2 7v-4h4v4"/>'
BOX = '<path class="cv-stroke" d="M-6 -6h12v12h-12zM-6 -2h12M0 -6v4"/>'


def thesis() -> str:
    # Illustrative values only: five clients in revenue order, then margin-at-risk order.
    clients = [  # (icon, revenue, margin at risk)
        (SHOP, 1.00, 0.45), (BOX, 0.84, 0.30), (SHOP, 0.70, 0.92), (BOX, 0.56, 0.26), (SHOP, 0.42, 0.78),
    ]
    by_risk = sorted(range(5), key=lambda i: -clients[i][2])
    top_risk = set(by_risk[:2])
    rh, y0, bx, bmax = 27, 32, 58, 176
    rows = ""
    for i, (icon, rev, risk) in enumerate(clients):
        dy = (by_risk.index(i) - i) * rh
        cls = "cv-row cv-row--risk" if i in top_risk else "cv-row"
        rows += (f'<g transform="translate(0 {y0 + i * rh})"><g class="{cls}" style="--dy:{dy}px;--k:{risk / rev:.3f}">'
                 f'<rect class="cv-paper" x="24" y="0" width="{W - 2 * M - 52}" height="21" rx="5"/>'
                 f'<g transform="translate(41 10.5)">{icon}</g>'
                 f'<rect class="cv-bar" x="{bx}" y="7" width="{n(rev * bmax)}" height="7" rx="3.5"/></g></g>')
    truck = ('<g transform="translate(262 146)">'
             '<path class="cv-fill-blue" d="M0 0h20v14H0zM20 4h7l5 5v5H20z"/>'
             '<circle class="cv-wheel" cx="7" cy="16" r="3.5"/><circle class="cv-wheel" cx="25" cy="16" r="3.5"/>'
             '<path class="cv-road" d="M-8 24h44"/></g>')
    return frame("commercial-prioritization", rows + truck,
                 "Illustrative ranked list of client shops that reorders from revenue to margin at risk")


# ---------------------------------------------------------------- LA NACION (generic)

def lanacion() -> str:
    px, py, pw, ph = 72, 24, 176, 152
    page = (f'<rect class="cv-paper" x="{px}" y="{py}" width="{pw}" height="{ph}" rx="3"/>'
            f'<rect class="cv-fill-ink" x="{px + 12}" y="{py + 10}" width="{pw - 24}" height="6" rx="1"/>'
            f'<path class="cv-thin" d="M{px + 12} {py + 22}H{px + pw - 12}M{px + 12} {py + 24.5}H{px + pw - 12}"/>'
            f'<rect class="cv-fill-text" x="{px + 12}" y="{py + 31}" width="{pw - 40}" height="5" rx="1"/>'
            f'<rect class="cv-fill-text" x="{px + 12}" y="{py + 40}" width="{pw - 84}" height="5" rx="1"/>')
    for i, w in enumerate([60, 64, 58, 62, 50, 64, 60, 56, 62, 40]):
        page += f'<rect class="cv-skel" x="{px + 12}" y="{py + 54 + i * 8}" width="{w}" height="2.5" rx="1"/>'
    # embedded city-block map (illustrative intensities)
    mx, my, cols, rows, bw, bh, g = px + 86, py + 54, 5, 5, 13, 13, 3.5
    page += f'<rect class="cv-map" x="{mx - 4}" y="{my - 4}" width="{cols * (bw + g) - g + 8}" height="{rows * (bh + g) - g + 8}" rx="2"/>'
    rnd = random.Random(147)
    hot = (3, 1)
    for r in range(rows):
        for c in range(cols):
            a = 0.25 + 0.6 * math.exp(-((c - hot[0]) ** 2 + (r - hot[1]) ** 2) / 4.5) + rnd.uniform(-0.08, 0.08)
            x, y = mx + c * (bw + g), my + r * (bh + g)
            if (c, r) == hot:
                hx, hy = x + bw / 2, y + bh / 2
                page += f'<rect class="cv-block cv-hot" x="{n(x)}" y="{n(y)}" width="{bw}" height="{bh}" rx="2"/>'
            else:
                page += f'<rect class="cv-block" style="--a:{min(a, 0.85):.2f}" x="{n(x)}" y="{n(y)}" width="{bw}" height="{bh}" rx="2"/>'
    lens = (f'<g transform="translate({n(hx + 2)} {n(hy + 2)})"><g class="cv-lens">'
            '<circle class="cv-lens__glass" r="11"/><path class="cv-lens__handle" d="M8 8l8 8"/></g></g>')
    car = ('<g transform="translate(28 146) rotate(-9)">'
           '<path class="cv-fill-blue" d="M0 6h34v9H0zM6 6l5 -7h12l5 7z"/>'
           '<circle class="cv-fill-ink" cx="8" cy="16" r="3.5"/><circle class="cv-fill-ink" cx="26" cy="16" r="3.5"/></g>'
           '<path class="cv-road" d="M24 172H66"/>')
    bin_ = ('<g transform="translate(264 134)">'
            '<path class="cv-fill-teal" d="M2 8h22l-2.5 30h-17z"/>'
            '<rect class="cv-fill-teal" x="0" y="3" width="26" height="4" rx="1.5"/>'
            '<path class="cv-bin-lines" d="M9 14v18M13 14v18M17 14v18"/></g>')
    return frame("la-nacion", page + lens + car + bin_,
                 "Generic newspaper page with a city-block map, a badly parked car and a trash bin")


# ---------------------------------------------------- Chamber of Deputies (published figures)
# Source-turn prevalence from GeronimoFretes/argentine-deputies-discursive-distance
# (docs/FINAL_PROJECT_STATE.md, docs/final_evidence_ledger.csv). Pensions (amber)
# uses its period value; other topics appear only in the years they peaked.
FRAMES = [
    ("2008", [("amber", 3.20)]),
    ("2013", [("amber", 2.50), ("blue", 6.66)]),                   # justice peak
    ("2018", [("amber", 3.77), ("violet", 9.53)]),                 # rights / gender peak
    ("2021", [("amber", 4.41), ("teal", 6.56), ("blue", 5.17)]),   # budget and taxes peaks
    ("2025", [("amber", 5.51)]),
]
REST = 3  # frame shown when not hovered: 2021 (pensions, budget and taxes all published)
KEYS = ["0%,15%", "22%,37%", "44%,59%", "66%,81%", "88%,100%"]
WINDOWS = [(0, 15), (22, 37), (44, 59), (66, 81), (88, 100)]


def deputies() -> str:
    cx, cy = 160, 160
    seats = []
    for r in range(48, 136, 15):
        k = round(math.pi * r / 11.5)
        for j in range(k):
            a = math.pi - (j + 0.5) / k * math.pi
            seats.append((a, cx + r * math.cos(a), cy - r * math.sin(a)))
    seats.sort(key=lambda s: -s[0])  # left to right
    N = len(seats)
    seq = [[] for _ in range(N)]
    for _, parts in FRAMES:
        colors = ["muted"] * N
        amber = next(round(p / 100 * N) for c, p in parts if c == "amber")
        for i in range(N - amber, N):  # pensions: right wing
            colors[i] = "amber"
        start = 0
        for c, p in parts:
            if c != "amber":
                cnt = round(p / 100 * N)
                for i in range(start, start + cnt):  # peak topics: left wing
                    colors[i] = c
                start += cnt
        for i in range(N):
            seq[i].append(colors[i])
    classes, base, anim = {}, [], []
    for sq in seq:
        t = tuple(sq)
        if t in classes:
            continue
        name = f"cvs{len(classes)}"
        classes[t] = name
        base.append(f".cover .{name}{{fill:var(--cv-{t[REST]})}}")
        kf = "".join(f"{k}{{fill:var(--cv-{c})}}" for k, c in zip(KEYS, t))
        anim.append(f"@keyframes {name}{{{kf}}}{HOVER} .{name}{{animation:{name} 4.2s linear both}}")
    dots = "".join(f'<circle class="{classes[tuple(seq[i])]}" cx="{n(x)}" cy="{n(y)}" r="4.2"/>'
                   for i, (_, x, y) in enumerate(seats))
    years = ""
    for i, (label, _) in enumerate(FRAMES):
        a, b = WINDOWS[i]
        last = i == len(FRAMES) - 1
        steps = ["0%{opacity:0}"] if a else []
        steps.append(f"{a}%,{b}%{{opacity:1}}")
        if not last:
            steps.append(f"{min(b + 4, 100)}%,100%{{opacity:0}}")
        anim.append(f"@keyframes cvy{i}{{{''.join(steps)}}}{HOVER} .cvy{i}{{animation:cvy{i} 4.2s linear both}}")
        years += (f'<text class="cv-year cvy{i}" x="{cx}" y="{cy + 3}" text-anchor="middle" '
                  f'style="opacity:{1 if i == REST else 0}">{label}</text>')
    css = "".join(base) + "@media (prefers-reduced-motion:no-preference){" + "".join(anim) + "}"
    rostrum = f'<rect class="cv-paper" x="{cx - 24}" y="{cy + 9}" width="48" height="7" rx="2"/>'
    return frame("deputies-topics", dots + years + rostrum,
                 "Hemicycle of seats colored by the topic share of debate, 2008 to 2025", css)


# ---------------------------------------------------------------- Board-game ratings

MEEPLE = ("M12 0c2.4 0 4.2 1.8 4.2 4.1 0 1.1-.4 2.1-1.1 2.9l6 2.1c1.8.7 2.7 1.9 2.3 3.2-.3 1.2-1.7 1.8-3.3 1.7l-2.4-.2"
          " 2.9 7.3c.4 1.2-.3 2.2-1.6 2.2h-3.5l-3.5-5.1-3.5 5.1H3.5c-1.3 0-2-1-1.6-2.2l2.9-7.3-2.4.2"
          "c-1.6.1-3-.5-3.3-1.7-.4-1.3.5-2.5 2.3-3.2l6-2.1c-.7-.8-1.1-1.8-1.1-2.9C7.8 1.8 9.6 0 12 0z")


def star(cx: float, cy: float, R: float) -> str:
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        rr = R if i % 2 == 0 else R * 0.45
        pts.append(f"{n(cx + rr * math.cos(a))} {n(cy + rr * math.sin(a))}")
    return "M" + "L".join(pts) + "Z"


def bgg() -> str:
    preds = [float(r["pred"]) for r in csv.DictReader(open(DATA / "bgg_holdout_pred_sample.csv"))]
    median10 = statistics.median(preds)  # BGG scale 1-10; five stars = 10
    frac = median10 / 10
    die = ('<g transform="translate(70 72)"><g class="cv-die">'
           '<rect class="cv-paper cv-paper--strong" x="-28" y="-28" width="56" height="56" rx="11"/>'
           + "".join(f'<circle class="cv-fill-amber" cx="{x}" cy="{y}" r="4.6"/>'
                     for x, y in [(-13, -13), (13, -13), (0, 0), (-13, 13), (13, 13)])
           + "</g></g>")
    meeples = (f'<g transform="translate(136 34) scale(2.3)"><path class="cv-fill-blue" d="{MEEPLE}"/></g>'
               f'<g transform="translate(204 48) scale(1.9)"><path class="cv-fill-violet" d="{MEEPLE}"/></g>')
    sx0, sy, R, gap = 64, 152, 14, 42
    outline = "".join(f'<path class="cv-star" d="{star(sx0 + i * gap, sy, R)}"/>' for i in range(5))
    filled = "".join(f'<path d="{star(sx0 + i * gap, sy, R)}"/>' for i in range(5))
    x0, x1 = sx0 - R, sx0 + 4 * gap + R
    clip = (f'<clipPath id="cv-stars-clip"><rect class="cv-stars__fill" x="{x0}" y="{sy - R}" '
            f'width="{n((x1 - x0) * frac)}" height="{2 * R}"/></clipPath>')
    stars = f'<defs>{clip}</defs><g class="cv-fill-amber" clip-path="url(#cv-stars-clip)">{filled}</g>{outline}'
    return frame("boardgame-ratings", die + meeples + stars,
                 f"A die, two meeples and five stars filled to the median predicted rating ({median10:.1f} of 10)")


# ---------------------------------------------------------------- NYC 311

def nyc311() -> str:
    rows = [(r["year_month"], int(r["total_complaints"])) for r in csv.DictReader(open(DATA / "nyc311_monthly.csv"))]
    rnd = random.Random(311)
    sky, x = "", 112
    while x < W - M - 8:
        if 200 <= x <= 214:
            sky += f'<path class="cv-sky" d="M{x} 106V46h4v-8h2v-10h2v10h2v8h4V106Z"/>'  # a spire
            x += 18
            continue
        w = rnd.choice([10, 12, 14, 16])
        h = rnd.choice([22, 30, 38, 46, 54])
        sky += f'<rect class="cv-sky" x="{x}" y="{106 - h}" width="{w}" height="{h}"/>'
        x += w + 2
    phone = ('<g transform="translate(56 66)"><g class="cv-phone">'
             '<rect class="cv-paper cv-paper--strong" x="-20" y="-38" width="40" height="74" rx="8"/>'
             '<rect class="cv-screen" x="-15" y="-30" width="30" height="52" rx="3"/>'
             '<path class="cv-stroke" d="M-5 29h10"/>'
             '<path class="cv-fill-amber" d="M-7 -12c0 9 5 16 13 19l3-4-4-3-2 2c-3-2-5-5-6-8l2-2-3-4z"/></g>'
             '<path class="cv-wave" d="M27 -20a14 14 0 0 1 0 20M33 -26a22 22 0 0 1 0 32"/></g>')
    bubble = ('<g transform="translate(86 24)">'
              '<path class="cv-fill-amber" d="M8 0h40a8 8 0 0 1 8 8v12a8 8 0 0 1-8 8H18l-9 7 2-7H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8z"/>'
              '<text class="cv-text cv-text--on" x="28" y="18.5" text-anchor="middle">311</text></g>')
    lx0, lx1, ly0, ly1 = M, W - M, 124, 176
    vmax = max(v for _, v in rows) * 1.04
    def X(i): return lx0 + i / (len(rows) - 1) * (lx1 - lx0)
    def Y(v): return ly1 - v / vmax * (ly1 - ly0)
    line = "".join(f"{'M' if i == 0 else 'L'}{n(X(i))} {n(Y(v))}" for i, (_, v) in enumerate(rows))
    ci = next(i for i, (k, _) in enumerate(rows) if k == "2020-03")
    chart = (f'<path class="cv-axis" d="M{lx0} {ly1}H{lx1}"/>'
             f'<path class="cv-line cv-draw" pathLength="1" d="{line}"/>'
             f'<g class="cv-covid" style="--at:{ci / (len(rows) - 1):.3f}">'
             f'<path class="cv-covid__line" d="M{n(X(ci))} {ly0 - 6}V{ly1}"/>'
             f'<circle class="cv-covid__dot" cx="{n(X(ci))}" cy="{ly0 - 6}" r="2.6"/></g>')
    return frame("nyc-311", sky + phone + bubble + chart,
                 "A phone calling 311 over a city skyline, with monthly NYC 311 complaints 2010 to 2024 and the March 2020 break")


COVERS = {
    "nyc-crime-map": crime,
    "commercial-prioritization": thesis,
    "la-nacion": lanacion,
    "deputies-topics": deputies,
    "boardgame-ratings": bgg,
    "nyc-311": nyc311,
}


def inject(page: Path, svgs: dict[str, str]) -> None:
    s = page.read_text(encoding="utf-8")
    for slug, svg in svgs.items():
        s = re.sub(r"<!-- cover:" + re.escape(slug) + r" -->.*?<!-- /cover -->",
                   lambda m, slug=slug, svg=svg: f"<!-- cover:{slug} -->{svg}<!-- /cover -->", s, flags=re.S)
    page.write_text(s, encoding="utf-8")
    print(f"{page.relative_to(ROOT)}: {sum(f'<!-- cover:{k} -->' in s for k in svgs)} covers")


def main() -> None:
    svgs = {slug: fn() for slug, fn in COVERS.items()}
    for slug, svg in svgs.items():
        print(f"  {slug}: {len(svg):,} bytes")
    for page in PAGES:
        inject(page, svgs)


if __name__ == "__main__":
    main()
