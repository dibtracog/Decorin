# Regenerate: python3 tools/embroidery_corner.py snippets/embroidery-corner.liquid
"""Generate the gold embroidery corner as an SVG snippet.

Every band is an exact offset of one base ellipse hugging the top-right corner, and every motif is
placed by arc length along its band, in the band's own tangent/normal frame, so nothing drifts.
"""
import math, sys

W, H = 640, 250
CX, CY = 640.0, 0.0          # corner
RX, RY = 250.0, 34.0         # base ellipse
T0, T1 = math.radians(78), math.radians(192)   # a little past both edges (clipped by the viewBox)


def base(t):
    x = CX + RX * math.cos(t)
    y = CY + RY * math.sin(t)
    # outward normal from the gradient of (x/RX)^2 + (y/RY)^2
    nx, ny = (x - CX) / RX**2, (y - CY) / RY**2
    l = math.hypot(nx, ny)
    return x, y, nx / l, ny / l


def band(d, n=900):
    """Points of the offset curve at distance d, with normals, tangents and cumulative length."""
    pts = []
    for i in range(n + 1):
        t = T0 + (T1 - T0) * i / n
        x, y, nx, ny = base(t)
        pts.append([x + d * nx, y + d * ny, nx, ny, t])
    s = 0.0
    out = []
    for i, p in enumerate(pts):
        if i:
            s += math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])
        out.append((p[0], p[1], p[2], p[3], s, p[4]))
    return out


def s_at_t(b, t):
    for x, y, nx, ny, s, tt in b:
        if tt >= t:
            return s
    return b[-1][4]


def at(b, s):
    """Interpolated point/normal at arc length s."""
    if s <= 0:
        p = b[0]
        return p[0], p[1], p[2], p[3]
    for i in range(1, len(b)):
        if b[i][4] >= s:
            a, c = b[i - 1], b[i]
            f = (s - a[4]) / ((c[4] - a[4]) or 1)
            nx, ny = a[2] + f * (c[2] - a[2]), a[3] + f * (c[3] - a[3])
            l = math.hypot(nx, ny)
            return a[0] + f * (c[0] - a[0]), a[1] + f * (c[1] - a[1]), nx / l, ny / l
    p = b[-1]
    return p[0], p[1], p[2], p[3]


def visible(x, y, pad=30):
    return -pad <= x <= W + pad and -pad <= y <= H + pad


def f(v):
    return f"{v:.1f}".rstrip('0').rstrip('.')


def poly(points, closed=False):
    """Smooth path through the points (Catmull-Rom as cubic Beziers); straight for 2-4 point shapes."""
    if len(points) <= 4:
        d = "M" + " L".join(f"{f(x)} {f(y)}" for x, y in points)
        return d + ("Z" if closed else "")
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
    b = band(d, 46)
    return poly([(p[0], p[1]) for p in b if visible(p[0], p[1], 6)])


def frame(b, s):
    """Local frame at arc length s: origin, unit tangent (u), unit outward normal (v)."""
    x, y, nx, ny = at(b, s)
    # tangent: rotate normal by +90deg so u runs right-to-left along the fan (direction of growing t)
    ux, uy = -ny, nx
    return lambda u, v: (x + u * ux + v * nx, y + u * uy + v * ny)


def positions(b, step, phase=0.0):
    """Arc-length positions every `step`, aligned so one lands exactly on the right edge (t=90deg)."""
    s0 = s_at_t(b, math.radians(90)) + phase
    total = b[-1][4]
    k = math.floor(s0 / step)
    s = s0 - k * step
    while s <= total:
        yield s
        s += step



paths, dots, uses = [], [], []


def stroke(d, w, extra=""):
    paths.append((d, f'stroke-width="{w}"{extra}'))


def mat(b, s, du=0.0):
    x, y, nx, ny = at(b, s + du)
    ux, uy = -ny, nx
    return x, y, f"matrix({ux:.3f} {uy:.3f} {nx:.3f} {ny:.3f} {f(x)} {f(y)})"


def place(ref, b, s, pad=30):
    x, y, m = mat(b, s)
    if visible(x, y, pad):
        uses.append(f'<use href="#{ref}" transform="{m}"/>')
        return True
    return False


def arc(rx, ry, n, a0=0.0, a1=math.pi, cy=0.0):
    return [(rx * math.cos(a0 + (a1 - a0) * i / n), cy + ry * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def dot(x, y, r):
    return f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" fill="url(#emb-gold)" stroke="none"/>'


# ---- motifs in local coordinates: x runs along the band, y points outward
tear = [(0, 0)] + [(-3.8 * math.cos(a), 8 + 3.8 * math.sin(a)) for a in [-math.pi * .2 + math.pi * 1.4 * k / 8 for k in range(9)]] + [(0, 0)]
defs = {
    'emb-chain': f'<path d="{poly([(6.5 * math.cos(a), 8 * math.sin(a)) for a in [i * math.pi / 6 for i in range(13)]], True)}" stroke-width=".9"/>',
    'emb-scallop': (f'<path d="{poly(arc(13, 24, 10))}" stroke-width="1.3"/>'
                    f'<path d="{poly(arc(7.5, 14, 8))}" stroke-width=".9" stroke-dasharray="2 2.5"/>' + dot(0, 6, 1.6)),
    'emb-joint': (f'<path d="M0 2V22" stroke-width=".9"/>'
                  f'<path d="M0 23L3.2 28L0 33L-3.2 28Z" stroke-width="1"/>'),
    'emb-diamond': (f'<path d="M-9 0L0 11L9 0L0-11Z" stroke-width=".9"/>' + dot(0, 0, 1.4) + dot(9, 12.5, .9) + dot(9, -12.5, .9)),
    'emb-lace': (f'<path d="{poly(arc(16, 22, 12))}" stroke-width="1.4"/>'
                 f'<path d="{poly(arc(19.5, 25.5, 12))}" stroke-width="1.4" stroke-dasharray="0 4.5"/>'
                 + ''.join(f'<path d="M{f(2.5 * math.sin(a))} 3L{f(12 * math.sin(a))} {f(3 + 12 * math.cos(a))}" stroke-width=".8"/>' for a in (-.55, 0, .55))
                 + dot(16, 5, 1.2)),
    'emb-bead1': dot(0, 30, 1.1) + f'<path d="{poly([(x, y + 35) for x, y in tear], True)}" stroke-width="1"/>',
    'emb-bead3': ''.join(dot(0, 30 + 5 * k, 1.1) for k in range(3)) + f'<path d="{poly([(x, y + 45) for x, y in tear], True)}" stroke-width="1"/>',
}

# ---- corner rosette and rays
for r, w, extra in [(16, 1.2, ""), (24, 1.8, ' stroke-dasharray="0 5"'), (31, 1, "")]:
    stroke(poly([(CX + r * math.cos(math.radians(a)), CY + r * math.sin(math.radians(a))) for a in range(86, 186, 8)]), w, extra)
for k in range(8):
    a = math.radians(90 + 11.25 + k * 11.25)
    stroke(poly([(CX + 4 * math.cos(a - .5), CY + 4 * math.sin(a - .5)), (CX + 14 * math.cos(a), CY + 14 * math.sin(a)), (CX + 4 * math.cos(a + .5), CY + 4 * math.sin(a + .5))]), 1)
b0 = band(0)
for i, s in enumerate(positions(b0, 13)):
    x, y, nx, ny = at(b0, s)
    vx, vy = x - CX, y - CY
    L = math.hypot(vx, vy)
    if not visible(x, y, 0) or L < 44:
        continue
    stroke(f"M{f(CX + vx * 36 / L)} {f(CY + vy * 36 / L)}L{f(x - vx * 6 / L)} {f(y - vy * 6 / L)}", .9 if i % 2 else .7, '' if i % 2 else ' stroke-dasharray="2 3"')
    if i % 2:
        dots.append((x - vx * 10 / L, y - vy * 10 / L, 1.3))

# ---- bands
stroke(curve_path(0), 1.6)
stroke(curve_path(6), 1.8, ' stroke-dasharray="0 6"')
stroke(curve_path(12), 1)
b = band(23)
for s in positions(b, 9):
    place('emb-chain', b, s)
stroke(curve_path(34), 1.3)
stroke(curve_path(40), 1, ' stroke-dasharray="3 4"')
stroke(curve_path(46), 1)
b = band(46)
for s in positions(b, 26):
    if place('emb-scallop', b, s):
        place('emb-joint', b, s + 13)
stroke(curve_path(86), 1.3)
stroke(curve_path(90), 1)
b = band(106)
for s in positions(b, 18):
    place('emb-diamond', b, s)
stroke(curve_path(122), 1.3)
stroke(curve_path(128), 1.8, ' stroke-dasharray="0 6"')
stroke(curve_path(134), 1)
b = band(134)
for i, s in enumerate(positions(b, 32)):
    place('emb-bead3' if i % 2 else 'emb-bead1', b, s, 60) and place('emb-lace', b, s, 60)

out = ["""{%- comment -%}
  Gold embroidery corner: a lace fan unfolding from the top-right corner (rosette, chain stitch,
  scallops, diamond lattice, lace edge with beads). Generated by a script: every band is an exact
  offset of one base curve and every motif is placed along it, so everything lines up.
  Decorative only; see .embroidery-corner in base.css. Usage: {% render 'embroidery-corner' %}
{%- endcomment -%}""",
       f'<svg class="embroidery-corner" viewBox="0 0 {W} {H}" aria-hidden="true" focusable="false" fill="none" stroke-linecap="round" stroke-linejoin="round">',
       '  <defs>',
       '    <linearGradient id="emb-gold" gradientUnits="userSpaceOnUse" x1="640" y1="0" x2="300" y2="250"><stop offset="0" stop-color="#ecd598"/><stop offset=".55" stop-color="#c9a14a"/><stop offset="1" stop-color="#a07c2e"/></linearGradient>']
for k, v in defs.items():
    out.append(f'    <g id="{k}">{v}</g>')
out.append('  </defs>')
out.append('  <g stroke="url(#emb-gold)">')
out += [f'    <path d="{d}" {a}/>' for d, a in paths]
out += ['    ' + ''.join(uses[i:i + 6]) for i in range(0, len(uses), 6)]
out.append('    ' + ''.join(dot(x, y, r) for x, y, r in dots if visible(x, y, 0)))
out.append('  </g>')
out.append('</svg>')
open(sys.argv[1], 'w').write('\n'.join(out) + '\n')
print(len(paths), 'paths', len(uses), 'uses')
