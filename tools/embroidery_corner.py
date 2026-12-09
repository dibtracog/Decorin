# Regenerate: python3 tools/embroidery_corner.py snippets/embroidery-corner.liquid
"""Gold embroidery corner: a lace border that hugs the top edge, deepest at the right and tapering
to the left, with a gently waving lower edge.

Everything is built from one base curve (the lace's lower edge). Each band is an exact offset of it
(stacked upwards), and every motif is placed by arc length in that band's own tangent/normal frame,
so nothing drifts. Because the base curve rises towards the left, the upper bands run off the top
of the canvas there, which gives the taper.
"""
import math
import sys

W, H = 640, 250
X0, X1 = 700.0, 20.0     # sample a little past both ends; the viewBox clips


def base_y(x):
    u = 640 - x
    return 152 - 0.27 * u + 7 * math.sin(u / 52)


def band(d, n=700):
    """Offset curve at distance d (negative = upwards), with unit normals (pointing down) and arc length."""
    raw = []
    for i in range(n + 1):
        x = X0 + (X1 - X0) * i / n
        h = 0.5
        y = base_y(x)
        dy = (base_y(x - h) - base_y(x + h)) / (2 * h)   # dy per unit of leftward travel
        tx, ty = -1.0, dy                                # tangent pointing left
        l = math.hypot(tx, ty)
        tx, ty = tx / l, ty / l
        nx, ny = -ty, tx                                  # rotate so the normal points down
        if ny < 0:
            nx, ny = -nx, -ny
        raw.append((x + d * nx, y + d * ny, nx, ny, x))
    out, s = [], 0.0
    for i, p in enumerate(raw):
        if i:
            s += math.hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1])
        out.append((p[0], p[1], p[2], p[3], s, p[4]))
    return out


def at(b, s):
    if s <= 0:
        return b[0][:4]
    for i in range(1, len(b)):
        if b[i][4] >= s:
            a, c = b[i - 1], b[i]
            k = (s - a[4]) / ((c[4] - a[4]) or 1)
            nx, ny = a[2] + k * (c[2] - a[2]), a[3] + k * (c[3] - a[3])
            l = math.hypot(nx, ny)
            return a[0] + k * (c[0] - a[0]), a[1] + k * (c[1] - a[1]), nx / l, ny / l
    return b[-1][:4]


def visible(x, y, pad=30):
    return -pad <= x <= W + pad and -pad <= y <= H + pad


def f(v):
    return f"{v:.1f}".rstrip('0').rstrip('.')


def poly(points, closed=False):
    """Smooth path through the points (Catmull-Rom as cubic Beziers); straight for 2-4 point shapes."""
    if len(points) <= 4:
        return "M" + " L".join(f"{f(x)} {f(y)}" for x, y in points) + ("Z" if closed else "")
    P = points[:-1] if closed and points[0] == points[-1] else points[:]
    n = len(P)
    get = (lambda i: P[i % n]) if closed else (lambda i: P[min(max(i, 0), n - 1)])
    d = f"M{f(P[0][0])} {f(P[0][1])}"
    for i in range(n if closed else n - 1):
        p0, p1, p2, p3 = get(i - 1), get(i), get(i + 1), get(i + 2)
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f"C{f(c1[0])} {f(c1[1])} {f(c2[0])} {f(c2[1])} {f(p2[0])} {f(p2[1])}"
    return d + ("Z" if closed else "")


def curve_path(d):
    b = band(d, 60)
    return poly([(p[0], p[1]) for p in b if visible(p[0], p[1], 14)])


def positions(b, step):
    """Every `step` along the band, aligned so one motif lands where the band meets the right edge."""
    s0 = next((p[4] for p in b if p[0] <= 640), 0.0)
    s = s0 - math.floor(s0 / step) * step
    while s <= b[-1][4]:
        yield s
        s += step


paths, uses = [], []


def stroke(d, w, extra=""):
    # solid lines get pathLength=1 so CSS can draw them in (stroke-dashoffset 1 -> 0, starting at the
    # right because every band is sampled right to left); dotted/dashed ones fade in instead
    kind = ' class="sd"' if 'dasharray' in extra else ' pathLength="1" class="st"'
    paths.append((d, f'stroke-width="{w}"{extra}{kind}'))


def place(ref, b, s, pad=30):
    x, y, nx, ny = at(b, s)
    if not visible(x, y, pad):
        return False
    ux, uy = -ny, nx      # along the band, leftwards
    t = min(1, max(0, (W - x) / W))   # 0 at the right edge, where the stitching starts
    cls = ' class="bd"' if 'bead' in ref else ''
    uses.append(f'<use href="#{ref}"{cls} style="--t:{t:.2f}" transform="matrix({ux:.3f} {uy:.3f} {nx:.3f} {ny:.3f} {f(x)} {f(y)})"/>')
    return True


def arc(rx, ry, n):
    return [(rx * math.cos(math.pi * i / n), ry * math.sin(math.pi * i / n)) for i in range(n + 1)]


def dot(x, y, r):
    return f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" fill="url(#emb-gold)" stroke="none"/>'


# ---- motifs in local coordinates: x along the band, y pointing down (outward of the lace)
tear = [(0, 0)] + [(-3.8 * math.cos(a), 8 + 3.8 * math.sin(a)) for a in [-math.pi * .2 + math.pi * 1.4 * k / 8 for k in range(9)]] + [(0, 0)]
defs = {
    'emb-chain': f'<path d="{poly([(6.5 * math.cos(a), 8 * math.sin(a)) for a in [i * math.pi / 6 for i in range(13)]], True)}" stroke-width=".9"/>',
    'emb-diamond': '<path d="M-9 0L0 11L9 0L0-11Z" stroke-width=".9"/>' + dot(0, 0, 1.4) + dot(9, 12.5, .9) + dot(9, -12.5, .9),
    'emb-scallop': (f'<path d="{poly(arc(13, 24, 10))}" stroke-width="1.3"/>'
                    f'<path d="{poly(arc(7.5, 14, 8))}" stroke-width=".9" stroke-dasharray="2 2.5"/>' + dot(0, 6, 1.6) + dot(13, 16, 1.2)),
    'emb-lace': (f'<path d="{poly(arc(16, 22, 12))}" stroke-width="1.4"/>'
                 f'<path d="{poly(arc(19.5, 25.5, 12))}" stroke-width="1.4" stroke-dasharray="0 4.5"/>'
                 + ''.join(f'<path d="M{f(2.5 * math.sin(a))} 3L{f(12 * math.sin(a))} {f(3 + 12 * math.cos(a))}" stroke-width=".8"/>' for a in (-.55, 0, .55))
                 + dot(16, 5, 1.2)),
    'emb-bead1': dot(0, 30, 1.1) + f'<path d="{poly([(x, y + 35) for x, y in tear], True)}" stroke-width="1"/>',
    'emb-bead3': ''.join(dot(0, 30 + 5 * k, 1.1) for k in range(3)) + f'<path d="{poly([(x, y + 45) for x, y in tear], True)}" stroke-width="1"/>',
}

# ---- bands, from the top of the border down to the lace edge
stroke(curve_path(-120), 1.3)
b = band(-109)
for s in positions(b, 9):
    place('emb-chain', b, s)
stroke(curve_path(-98), 1)
stroke(curve_path(-92), 1.8, ' stroke-dasharray="0 6"')
stroke(curve_path(-86), 1.3)
b = band(-72)
for s in positions(b, 18):
    place('emb-diamond', b, s)
stroke(curve_path(-58), 1.3)
stroke(curve_path(-52), 1, ' stroke-dasharray="3 4"')
stroke(curve_path(-46), 1)
b = band(-46)
for s in positions(b, 26):
    place('emb-scallop', b, s)
stroke(curve_path(-12), 1)
stroke(curve_path(-6), 1.8, ' stroke-dasharray="0 6"')
stroke(curve_path(0), 1.6)
b = band(0)
for i, s in enumerate(positions(b, 32)):
    if place('emb-lace', b, s, 60):
        place('emb-bead3' if i % 2 else 'emb-bead1', b, s, 60)

out = ["""{%- comment -%}
  Gold embroidery corner: a lace border hugging the top edge, deepest at the right and tapering to
  the left (chain stitch, diamond lattice, scallops, lace edge with beads). Generated by
  tools/embroidery_corner.py: every band is an exact offset of one curve, so everything lines up.
  Decorative only; see .embroidery-corner and .emb-anim (stitch-in animation) in base.css. Usage: {% render 'embroidery-corner' %}
{%- endcomment -%}""",
       f'<svg class="embroidery-corner emb-anim" viewBox="0 0 {W} {H}" aria-hidden="true" focusable="false" fill="none" stroke-linecap="round" stroke-linejoin="round">',
       '  <defs>',
       '    <linearGradient id="emb-gold" gradientUnits="userSpaceOnUse" x1="640" y1="0" x2="240" y2="220"><stop offset="0" stop-color="#ecd598"/><stop offset=".5" stop-color="#c9a14a"/><stop offset="1" stop-color="#a07c2e"/></linearGradient>',
       '    <linearGradient id="emb-fade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".32" stop-color="#fff"/></linearGradient>',
       f'    <mask id="emb-mask"><rect width="{W}" height="{H}" fill="url(#emb-fade)"/></mask>']
out += [f'    <g id="{k}">{v}</g>' for k, v in defs.items()]
out.append('  </defs>')
out.append('  <g stroke="url(#emb-gold)" mask="url(#emb-mask)">')
out += [f'    <path d="{d}" {a}/>' for d, a in paths]
out += ['    ' + ''.join(uses[i:i + 6]) for i in range(0, len(uses), 6)]
out.append('  </g>')
out.append('</svg>')
open(sys.argv[1], 'w').write('\n'.join(out) + '\n')
print(len(paths), 'paths', len(uses), 'uses')
