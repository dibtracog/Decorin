# Regenerate: python3 tools/embroidery_corner.py snippets/embroidery-corner.liquid
"""Gold embroidery corner: two flowing ribbons sweeping in from the top-right corner.

Each ribbon is one smooth curve; its stitched echo is an exact offset of it, and every motif
(diamonds, scrolls, hanging bead chains) is placed by arc length in the curve's own frame, so
nothing floats off its line. Abstract ornament only.
"""
import math
import sys

W, H = 640, 250


def f(v):
    return f"{v:.1f}".rstrip('0').rstrip('.')


def ribbon(fn, x0, x1, n=400):
    """Sample y = fn(x) from x0 (right) to x1 (left): points with arc length and unit normal (pointing down)."""
    pts = []
    s = 0.0
    prev = None
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        y = fn(x)
        if prev:
            s += math.hypot(x - prev[0], y - prev[1])
        pts.append([x, y, s])
        prev = (x, y)
    out = []
    for i, (x, y, s) in enumerate(pts):
        a = pts[max(i - 1, 0)]
        b = pts[min(i + 1, n)]
        tx, ty = b[0] - a[0], b[1] - a[1]
        l = math.hypot(tx, ty)
        tx, ty = tx / l, ty / l          # tangent, running right-to-left
        nx, ny = ty, -tx                 # normal: rotate so it points down (+y) for a leftward tangent
        if ny < 0:
            nx, ny = -nx, -ny
        out.append((x, y, s, tx, ty, nx, ny))
    return out


def at(r, s):
    s = max(0.0, min(s, r[-1][2]))
    for i in range(1, len(r)):
        if r[i][2] >= s:
            a, b = r[i - 1], r[i]
            k = (s - a[2]) / ((b[2] - a[2]) or 1)
            return tuple(a[j] + k * (b[j] - a[j]) for j in range(7))
    return r[-1]


def smooth(points, closed=False):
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


def line(r, off=0.0, s0=0.0, s1=None, step=12):
    s1 = r[-1][2] if s1 is None else s1
    pts = []
    s = s0
    while s < s1:
        x, y, _, _, _, nx, ny = at(r, s)
        pts.append((x + off * nx, y + off * ny))
        s += step
    x, y, _, _, _, nx, ny = at(r, s1)
    pts.append((x + off * nx, y + off * ny))
    return smooth(pts)


def frame(r, s):
    """matrix() mapping local x (along the ribbon, leftward) and y (normal, downward) onto the page."""
    x, y, _, tx, ty, nx, ny = at(r, s)
    return f"matrix({tx:.3f} {ty:.3f} {nx:.3f} {ny:.3f} {f(x)} {f(y)})"


def dot(x, y, r):
    return f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" fill="url(#emb-gold)" stroke="none"/>'


# ---- the two ribbons (right edge -> left), gently waving and drifting down as they go
upper = ribbon(lambda x: 26 + 0.105 * (640 - x) + 11 * math.sin((640 - x) / 46), 646, 150)
lower = ribbon(lambda x: 116 + 0.16 * (640 - x) + 9 * math.sin((640 - x) / 38 + 1.2), 646, 420)

# ---- motifs in local coordinates (x along the ribbon, y downward from it)
# end curl: the ribbon carries on a little, then winds down into a spiral
curl = [(0, 0), (10, -0.5)] + [(18 + (9 - 1.0 * t) * math.sin(t), 9.5 - (9 - 1.0 * t) * math.cos(t)) for t in [k * 0.32 for k in range(1, 25)]]
tear = [(0, 0)] + [(-3.6 * math.cos(a), 8 + 3.6 * math.sin(a)) for a in [-math.pi * .2 + math.pi * 1.4 * k / 8 for k in range(9)]] + [(0, 0)]
defs = {
    # stitched diamond sitting on the line, with a knot inside
    'emb-diamond': '<path d="M-9 0L0-7L9 0L0 7Z" stroke-width="1.3"/>'
                   '<path d="M-14 0L0-11L14 0L0 11Z" stroke-width="1.6" stroke-dasharray="0 4.6"/>' + dot(0, 0, 1.5),
    # an abstract scroll rising off the line
    'emb-curl': f'<path d="{smooth(curl)}" stroke-width="1.5"/>',
    # three knots above the ribbon
    'emb-knots': dot(0, -9, 1.4) + dot(-4.5, -15, 1.2) + dot(4.5, -15, 1.2),
    # hanging chain of stitches ending in a bead
    'emb-chain-s': '<path d="M0 20V30" stroke-width="2" stroke-dasharray="0 5.5"/>' + f'<path d="{smooth([(x, y + 34) for x, y in tear], True)}" stroke-width="1.2"/>' + dot(0, 46, 1.4),
    'emb-chain-l': '<path d="M0 20V52" stroke-width="2" stroke-dasharray="0 5.5"/><path d="M-4 30H4" stroke-width="1"/>' + f'<path d="{smooth([(x, y + 56) for x, y in tear], True)}" stroke-width="1.2"/>' + dot(0, 68, 1.4),
}

paths, uses, extra = [], [], []

# ---- corner medallion where the ribbons begin
MX, MY = 606, 30
for r, w, dash in [(10, 1.3, ''), (17, 1.8, ' stroke-dasharray="0 5"'), (24, 1.2, '')]:
    paths.append((smooth([(MX + r * math.cos(t), MY + r * math.sin(t)) for t in [k * math.pi / 8 for k in range(17)]], True), w, dash))
for k in range(8):
    a = k * math.pi / 4
    paths.append((f"M{f(MX + 3 * math.cos(a))} {f(MY + 3 * math.sin(a))}L{f(MX + 8 * math.cos(a))} {f(MY + 8 * math.sin(a))}", 1, ''))
    b = a + math.pi / 8
    extra.append(dot(MX + 29 * math.cos(b), MY + 29 * math.sin(b), 1.3))

# ---- ribbons: main line, stitched echo below, thin echo above
def s_at_x(r, x):
    for p in r:
        if p[0] <= x:
            return p[2]
    return r[-1][2]


up_start = s_at_x(upper, MX - 26)          # the upper ribbon leaves the medallion's edge
for r, start in ((upper, up_start), (lower, 0)):
    L = r[-1][2]
    paths.append((line(r, 0, start, L - 24), 1.7, ''))
    paths.append((line(r, 13, start + 10, L - 44), 1, ' stroke-dasharray="2 5"'))
    uses.append(f'<use href="#emb-curl" transform="{frame(r, L - 24)}"/>')


def hang(ref, r, s, length):
    """Chains hang straight down from the ribbon (gravity), not along its normal."""
    x, y = at(r, s)[:2]
    lx, ly = at(lower, 0)[:2], None
    # keep clear of the lower ribbon
    if r is upper and lower[-1][0] - 10 <= x <= W:
        below = min((p for p in lower), key=lambda p: abs(p[0] - x))[1]
        if y + length + 12 > below:
            return False
    uses.append(f'<use href="#{ref}" transform="translate({f(x)} {f(y)})"/>')
    uses.append(f'<use href="#emb-knots" transform="{frame(r, s)}"/>')
    return True

# upper ribbon motifs: diamonds every 96, chains and scrolls between them
L = upper[-1][2]
s = up_start + 40
i = 0
while s < L - 60:
    uses.append(f'<use href="#emb-diamond" transform="{frame(upper, s)}"/>')
    mid = s + 50
    if mid < L - 70:
        long_ = i % 2 == 1
        if not hang('emb-chain-l' if long_ else 'emb-chain-s', upper, mid, 74 if long_ else 52):
            hang('emb-chain-s', upper, mid, 52)
    s += 100
    i += 1

# lower ribbon: two diamonds, one long chain
L2 = lower[-1][2]
for s in (56, 156):
    uses.append(f'<use href="#emb-diamond" transform="{frame(lower, s)}"/>')
hang('emb-chain-l', lower, 106, 74)

out = ["""{%- comment -%}
  Gold embroidery corner: two flowing ribbons sweeping in from the top-right corner, with stitched
  diamonds, knots, end spirals and hanging bead chains. Generated by tools/embroidery_corner.py (every motif
  is placed exactly on its ribbon). Decorative only; see .embroidery-corner in base.css.
  Usage: {% render 'embroidery-corner' %}
{%- endcomment -%}""",
       f'<svg class="embroidery-corner" viewBox="0 0 {W} {H}" aria-hidden="true" focusable="false" fill="none" stroke-linecap="round" stroke-linejoin="round">',
       '  <defs>',
       '    <linearGradient id="emb-gold" gradientUnits="userSpaceOnUse" x1="640" y1="0" x2="200" y2="200"><stop offset="0" stop-color="#ecd598"/><stop offset=".5" stop-color="#c9a14a"/><stop offset="1" stop-color="#a07c2e"/></linearGradient>',
       '    <linearGradient id="emb-fade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff"/></linearGradient>',
       f'    <mask id="emb-mask"><rect width="{W}" height="{H}" fill="url(#emb-fade)"/></mask>']
out += [f'    <g id="{k}">{v}</g>' for k, v in defs.items()]
out.append('  </defs>')
out.append('  <g stroke="url(#emb-gold)" mask="url(#emb-mask)">')
out += [f'    <path d="{d}" stroke-width="{w}"{dash}/>' for d, w, dash in paths]
out += ['    ' + ''.join(uses[i:i + 4]) for i in range(0, len(uses), 4)]
out.append('    ' + ''.join(extra))
out.append('  </g>')
out.append('</svg>')
open(sys.argv[1], 'w').write('\n'.join(out) + '\n')
print(len(paths), 'paths', len(uses), 'uses')
