# Regenerate: python3 tools/embroidery_footer.py snippets/embroidery-footer.liquid
"""Gold lace band along the top edge of the footer: a full-width wave (diamond lattice and stitched
lines above, lace edge with beads hanging into the footer). Built like tools/embroidery_corner.py:
every band is an exact offset of one wavy curve and every motif is placed along it.
The SVG is drawn wide and cropped from the sides (preserveAspectRatio slice) so motifs never stretch.
"""
import math
import sys

W, H = 2600, 150
X0, X1 = W + 40.0, -40.0     # sample from right to left, a little past both ends


def base_y(x):
    return 70 + 12 * math.sin(2 * math.pi * x / 880)   # one long, gentle swell


def band(d, n=5200):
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
    b = band(d, 200)
    return poly([(p[0], p[1]) for p in b if visible(p[0], p[1], 14)])


def positions(b, step):
    """Every `step` along the band, aligned so one motif lands at the horizontal centre."""
    s0 = next((p[4] for p in b if p[0] <= W / 2), 0.0)   # centred: one motif at the middle
    s = s0 - math.floor(s0 / step) * step
    while s <= b[-1][4]:
        yield s
        s += step


paths, uses = [], []


def stroke(d, w, extra=""):
    paths.append((d, f'stroke-width="{w}"{extra} class="sd"'))


def stitched(dist, w):
    """A solid band as two paths that both start at the centre, so CSS can draw it outwards."""
    pts = [(p[0], p[1]) for p in band(dist, 200) if visible(p[0], p[1], 14)]   # right to left
    c = min(range(len(pts)), key=lambda i: abs(pts[i][0] - W / 2))
    for half in (pts[c::-1], pts[c:]):                # centre -> right, centre -> left
        paths.append((poly(half), f'stroke-width="{w}" pathLength="1" class="st"'))


def place(ref, b, s, pad=30):
    x, y, nx, ny = at(b, s)
    if not visible(x, y, pad):
        return False
    ux, uy = -ny, nx
    t = min(1, abs(x - W / 2) / (W / 2))   # 0 at the centre, where the stitching starts
    cls = ' class="bd"' if 'bead' in ref else ''
    uses.append(f'<use href="#{ref}"{cls} style="--t:{t:.2f}" transform="matrix({ux:.3f} {uy:.3f} {nx:.3f} {ny:.3f} {f(x)} {f(y)})"/>')
    return True


def arc(rx, ry, n):
    return [(rx * math.cos(math.pi * i / n), ry * math.sin(math.pi * i / n)) for i in range(n + 1)]


def dot(x, y, r):
    return f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" fill="url(#embf-gold)" stroke="none"/>'


tear = [(0, 0)] + [(-3.6 * math.cos(a), 7.5 + 3.6 * math.sin(a)) for a in [-math.pi * .2 + math.pi * 1.4 * k / 8 for k in range(9)]] + [(0, 0)]
defs = {
    'embf-diamond': '<path d="M-9 0L0 10L9 0L0-10Z" stroke-width=".9"/>' + dot(0, 0, 1.4) + dot(9, 11.5, .9) + dot(9, -11.5, .9),
    'embf-lace': (f'<path d="{poly(arc(15, 19, 12))}" stroke-width="1.4"/>'
                  f'<path d="{poly(arc(18.5, 22.5, 12))}" stroke-width="1.4" stroke-dasharray="0 4.5"/>'
                  + ''.join(f'<path d="M{f(2.5 * math.sin(a))} 3L{f(10.5 * math.sin(a))} {f(3 + 10.5 * math.cos(a))}" stroke-width=".8"/>' for a in (-.55, 0, .55))
                  + dot(15, 4.5, 1.2)),
    'embf-bead1': dot(0, 27, 1.1) + f'<path d="{poly([(x, y + 31) for x, y in tear], True)}" stroke-width="1"/>',
    'embf-bead3': ''.join(dot(0, 27 + 4.5 * k, 1.1) for k in range(3)) + f'<path d="{poly([(x, y + 40) for x, y in tear], True)}" stroke-width="1"/>',
}

# the footer's colour fills everything below the wave, so its top edge becomes the wave itself
fill_d = curve_path(0) + f"L{X1:.0f} {H}L{X0:.0f} {H}Z"
LOWEST = max(base_y(x / 4) for x in range(0, W * 4))
stitched(-38, 1.1)
b = band(-25)
for s in positions(b, 18):
    place('embf-diamond', b, s)
stitched(-12, 1.3)
stroke(curve_path(-6), 1.8, ' stroke-dasharray="0 6"')
stitched(0, 1.6)
b = band(0)
for i, s in enumerate(positions(b, 30)):
    if place('embf-lace', b, s, 40):
        place('embf-bead3' if i % 2 else 'embf-bead1', b, s, 40)

out = ["""{%- comment -%}
  Gold lace band on the footer's top edge (every page). Generated by tools/embroidery_footer.py.
  Decorative only; see .footer-lace and .emb-anim (stitch-in animation) in base.css.
{%- endcomment -%}""",
       f'<svg class="footer-lace emb-anim" data-emb-centre viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" fill="none" stroke-linecap="round" stroke-linejoin="round">',
       '  <defs>',
       '    <linearGradient id="embf-gold" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="520" y2="0" spreadMethod="reflect"><stop offset="0" stop-color="#a07c2e"/><stop offset=".5" stop-color="#e3c47e"/><stop offset="1" stop-color="#b8913f"/></linearGradient>']
out += [f'    <g id="{k}">{v}</g>' for k, v in defs.items()]
out.append('  </defs>')
out.append(f'  <path d="{fill_d}" style="fill: var(--c-midnight-deep)" stroke="none"/>')
out.append('  <g stroke="url(#embf-gold)">')
out += [f'    <path d="{d}" {a}/>' for d, a in paths]
out += ['    ' + ''.join(uses[i:i + 6]) for i in range(0, len(uses), 6)]
out.append('  </g>')
out.append('</svg>')
open(sys.argv[1], 'w').write('\n'.join(out) + '\n')
print(len(paths), 'paths', len(uses), 'uses', 'lowest wave point', round(LOWEST, 1))
