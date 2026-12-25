"""Omega Seamaster Diver 300M, 42 mm (210.30.42.20.01.001).

Uso:  blender -b --factory-startup -P blender/watch.py
Genera blender/seamaster.blend con cada pieza como objeto independiente.
Cotas de la ficha de Omega: 42 mm, 49,90 de asa a asa, 13,56 de grosor y 20
entre asas. El resto esta medido sobre fotos del propio reloj.
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from kit import *  # noqa: E402,F403
import movement  # noqa: E402

Z_CROWN = -1.25
BEZEL_R = 20.9


# --------------------------------------------------------------------------
# Logotipo
# --------------------------------------------------------------------------
def omega_outline(height=1.0):
    def bez(p0, p1, p2, p3, n=10):
        out = []
        for i in range(n):
            t = i / n
            u = 1 - t
            out.append(tuple(u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d for a, b, c, d in zip(p0, p1, p2, p3)))
        return out
    p = []
    p += bez((572, 216), (548, 216), (524, 216), (500, 216), 3)
    p += bez((500, 216), (497, 205), (490, 195), (484, 186), 4)
    p += [(492, 183)]
    p += bez((492, 183), (500, 195), (510, 198), (528, 196), 5)[1:]
    p += bez((528, 196), (503, 175), (490, 150), (490, 117))
    p += bez((490, 117), (490, 60), (535, 25), (595, 25))
    p += bez((595, 25), (655, 25), (700, 60), (700, 117))
    p += bez((700, 117), (700, 150), (687, 175), (662, 196))
    p += bez((662, 196), (680, 198), (690, 195), (698, 183), 5)
    p += [(698, 183), (706, 186)]
    p += bez((706, 186), (700, 195), (693, 205), (690, 216), 4)[1:]
    p += bez((690, 216), (666, 216), (642, 216), (618, 216), 3)
    p += [(618, 210)]
    p += bez((618, 210), (642, 195), (664, 165), (664, 120))
    p += bez((664, 120), (664, 72), (640, 42), (595, 42))
    p += bez((595, 42), (550, 42), (526, 72), (526, 120))
    p += bez((526, 120), (526, 165), (548, 195), (572, 210))
    p += [(572, 210)]
    k = height / 191
    return [((x - 595) * k, (120.5 - y) * k) for x, y in p]


# --------------------------------------------------------------------------
# Caja
# --------------------------------------------------------------------------
def interp(table, y):
    for (y0, x0), (y1, x1) in zip(table, table[1:]):
        if y <= y1:
            t = (y - y0) / (y1 - y0)
            return x0 + (x1 - x0) * t
    return table[-1][1]


def smooth_table(pts):
    return [(p[0], p[1]) for p in catmull(pts, 12)]


TIP = 24.95
LEFT = smooth_table([(0, 20.75), (3, 20.6), (6, 19.95), (9, 18.75), (14, 16.3), (19, 14.3), (TIP - 0.55, 13.0)])
RIGHT = smooth_table([(0, 22.35), (3.2, 22.35), (4.6, 22.3), (5.7, 21.95), (7.2, 20.75), (9.5, 18.95), (12, 17.3), (16, 15.3), (20, 13.95), (TIP - 0.55, 13.0)])
Z_TOP, Z_LOW = 2.1, -4.7


def z_top(x, y):
    ay = abs(y)
    base = Z_TOP - 0.05 * max(0, math.hypot(x, min(ay, 14)) - 19.6) ** 2
    return base - 3.5 * (max(0, ay - 13.0) / 12.0) ** 1.7


def z_bot(y):
    return Z_LOW - 1.0 * (max(0, abs(y) - 14) / 11.0) ** 1.6


def facet(y):
    """Ancho y caida del bisel pulido que se ensancha hacia la punta del asa."""
    t = min(1, max(0, (abs(y) - 3) / (TIP - 3.5)))
    return 0.55 + 2.2 * t ** 1.35, 0.6 + 1.5 * t ** 1.25


def build_case():
    GR = BEZEL_R + 0.08
    y_gap = lambda x: math.sqrt(GR * GR - x * x)
    RS = 17.4

    def quarter(table, sx, sy, right):
        out = []
        seat_a = math.asin(10.05 / RS)
        for i in range(10):
            x = 10.05 * i / 10
            out.append((x, y_gap(x), math.pi / 2 - math.asin(x / RS), 0.0, 0.0, "gap"))
        y0 = y_gap(10.05)
        for i in range(8):
            y = y0 + (TIP - y0) * i / 8
            out.append((10.05, y, math.pi / 2 - seat_a - 0.02 * i / 8, 0.0, 0.0, "in"))
        x_end, y_end = table[-1][1], table[-1][0]
        for i in range(6):
            t = i / 6
            out.append((10.05 + (x_end - 10.05) * t, TIP + (y_end - TIP) * t, math.pi / 2 - seat_a - 0.02 - 0.05 * t, t, t, "tip"))
        n = 72
        a0 = math.pi / 2 - seat_a - 0.07
        for i in range(n + 1):
            y = y_end * (1 - i / n)
            out.append((interp(table, y), y, a0 * (1 - i / n), 1, 1, "guard" if right and y < 6.6 else "side"))
        return [(sx * p[0], sy * p[1], math.atan2(sy * math.sin(p[2]), sx * math.cos(p[2])), *p[3:]) for p in out]

    tr, br = quarter(RIGHT, 1, 1, True), quarter(RIGHT, 1, -1, True)
    bl, tl = quarter(LEFT, -1, -1, False), quarter(LEFT, -1, 1, False)
    pts = tr + br[::-1][1:] + bl[1:] + tl[::-1][1:-1]
    n = len(pts)

    def inward(i):
        x, y, a, w, d, tag = pts[i]
        wid, _ = facet(y)
        if tag in ("gap", "in"):
            return x, y
        s = 1 if y >= 0 else -1
        sx = 1 if x >= 0 else -1
        if tag == "tip":
            return sx * (10.05 + (abs(x) - 10.05) * 0.06), y - s * 0.10 * w
        nx, ny = x, y * 0.35
        ln = math.hypot(nx, ny)
        px, py = x - nx / ln * wid, y - ny / ln * wid
        px = sx * max(abs(px), 10.17) if abs(py) > y_gap(10.05) - 0.4 else px
        return px, py

    rings = []
    seat = [(RS * math.cos(p[2]), RS * math.sin(p[2])) for p in pts]
    inner = [inward(i) for i in range(n)]
    rings.append([(x, y, Z_TOP) for x, y in seat])
    for t in (0.33, 0.66):
        r = []
        for (sx, sy), (ix, iy) in zip(seat, inner):
            x, y = sx + (ix - sx) * t, sy + (iy - sy) * t
            r.append((x, y, z_top(x, y)))
        rings.append(r)
    rings.append([(x, y, z_top(x, y)) for x, y in inner])
    edge = []
    for i, p in enumerate(pts):
        _, dep = facet(p[1])
        edge.append((p[0], p[1], z_top(*inner[i]) - dep * p[4]))
    rings.append(edge)
    rings.append([(p[0], p[1], z_bot(p[1]) + 0.4) for p in pts])
    rings.append([(p[0] * 0.982, p[1] * 0.99, z_bot(p[1])) for p in pts])
    r = []
    BR = 20.0
    for p in pts:
        sx, sy = BR * math.cos(p[2]), BR * math.sin(p[2])
        if p[5] == "gap":
            sx = p[0] * 0.955
            sy = math.copysign(math.sqrt(BR * BR - sx * sx), p[1])
        r.append(((sx + p[0] * 0.982) / 2, (sy + p[1] * 0.99) / 2, (z_bot(p[1]) + Z_LOW) / 2))
    rings.append(r)
    for rad, z in ((BR, Z_LOW), (BR, -4.4), (17.9, -4.4), (17.9, -3.4), (16.4, -3.4), (16.4, 1.2), (RS, 1.2)):
        rings.append([(rad * math.cos(p[2]), rad * math.sin(p[2]), z) for p in pts])

    verts = [v for r in rings for v in r]
    faces, fm = [], []
    m = len(rings)
    for i in range(m):
        j = (i + 1) % m
        for k in range(n):
            k2 = (k + 1) % n
            faces.append((i * n + k, i * n + k2, j * n + k2, j * n + k))
            fm.append(1 if i in (3, 5, 6, 7) or i >= 8 or (i == 4 and pts[k][5] == "guard") else 0)
    ob = new_obj("case", verts, faces, ["steel_brushed", "steel_polished"], fm)

    bpy.context.view_layer.objects.active = ob
    bv = ob.modifiers.new("bv", "BEVEL")
    bv.width = 0.09
    bv.segments = 2
    bv.limit_method = "ANGLE"
    bv.angle_limit = math.radians(38)
    bv.use_clamp_overlap = True
    bv.material = 1
    bpy.ops.object.modifier_apply(modifier="bv")

    # Los protectores abrazan la corona: hueco cilindrico a su medida
    cut = lathe("k", fillet([(0, 21.0), (3.45, 21.0), (3.7, 23.5), (0, 23.5)], 0.02, 1), ["steel_polished"], 72, axis="x")
    cut.data.transform(Matrix.Translation((0, 0, Z_CROWN)))
    boolean(ob, [cut])

    extra = []
    tube = lathe("tube", fillet([(1.0, 17.6), (2.1, 17.6), (2.1, 21.4), (1.0, 21.4)], 0.06, 2), ["steel_polished"], 40, axis="x")
    tube.data.transform(Matrix.Translation((0, 0, Z_CROWN)))
    extra.append(tube)
    tube = lathe("tube", fillet([(0.9, 17.6), (2.35, 17.6), (2.35, 20.75), (1.9, 20.95), (0.9, 20.95)], 0.08, 2), ["steel_polished"], 48, axis="x")
    tube.data.transform(Matrix.Rotation(math.radians(150), 4, "Z"))
    tube.data.transform(Matrix.Translation((0, 0, Z_CROWN)))
    extra.append(tube)
    return finish(join("case", [ob] + extra), 30, grain="y")


# --------------------------------------------------------------------------
# Esfera: placa ceramica con las olas vaciadas de verdad
# --------------------------------------------------------------------------
INDEX_R = 11.67


def wave_y(x, y0):
    return y0 - 0.65 * (1 - math.cos(TAU * x / 13.15))


def waves():
    """Tramos de ola, interrumpidos donde hay texto, indices o fecha."""
    boxes = [(-1.12, 6.55, 1.12, 8.35), (-3.18, 5.15, 3.22, 6.5), (-3.8, 3.35, 3.85, 5.05), (-3.8, 2.55, 3.8, 3.3), (-1.62, -2.55, 1.62, -1.4),
             (-2.3, -4.45, 2.3, -3.7), (-4.45, -5.5, 4.45, -4.6), (-3.4, -6.55, 3.4, -5.5), (-1.42, -12.05, 1.42, -8.55),
             (-1.95, 9.1, 1.95, 13.3), (9.1, -0.92, 13.4, 0.92), (-13.4, -0.92, -9.1, 0.92), (-0.95, -13.5, 0.95, -12.1)]
    dots = [(INDEX_R * math.sin(TAU * i / 12), INDEX_R * math.cos(TAU * i / 12)) for i in range(12) if i % 3]
    H = 0.36

    def free(x, y):
        if math.hypot(x, y) > 12.95 or math.hypot(x, y) < 1.25:
            return False
        if any(math.hypot(x - a, y - b) < 1.36 + H for a, b in dots):
            return False
        return not any(a - 0.02 < x < c + 0.02 and b - H < y < d + H for a, b, c, d in boxes)

    out = []
    for k in range(-6, 18):
        y0 = -6.97 + 1.29 * k
        run = []
        for i in range(-267, 268):
            x = i * 0.05
            y = wave_y(x, y0)
            if free(x, y):
                run.append((x, y))
            elif run:
                out.append(run)
                run = []
        if run:
            out.append(run)
    res = []
    for r in out:
        if len(r) < 24:
            continue
        step = max(1, round(len(r) / max(3, len(r) * 0.05 / 0.3)))
        q = r[::step]
        if q[-1] != r[-1]:
            q[-1] = r[-1]
        res.append(fillet(stroke(q, 0.33), 0.03, 1))
    return res


def build_dial():
    zt = 1.75
    window = fillet(rect(-1.3, -11.96, 1.3, -8.7), 0.06, 2)
    plate = extrude("dial", [circle(15.25, 200), circle(0.95, 40), window] + waves(), 1.42, zt, ("dial", "dial"), 0.035, 1)
    base = extrude("dial", [circle(15.25, 160), circle(0.95, 40), rect(-1.05, -11.72, 1.05, -8.94)], 1.3, 1.5, ("groove", "groove"), 0.01, 0)
    # Marco hundido de la fecha, en bisel
    o, i = fillet(rect(-1.29, -11.95, 1.29, -8.71), 0.05, 1), fillet(rect(-1.03, -11.69, 1.03, -8.97), 0.05, 1)
    n = len(o)
    fr = new_obj("dial", [(x, y, zt - 0.01) for x, y in o] + [(x, y, 1.36) for x, y in i], [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)], ["groove"])
    dial = finish(join("dial", [plate, base, fr]), 24)

    metal, lume = [], []

    def applied(outer, inner, z1=2.42):
        metal.append(extrude("m", [outer, inner], 1.6, z1, ("rhodium", "rhodium"), 0.06, 2))
        lume.append(extrude("l", inner, 1.7, z1 - 0.03, ("lume", "lume"), 0.07, 2))

    for i in range(12):
        a = -TAU * i / 12
        if i % 3:
            c = (INDEX_R * math.sin(-a), INDEX_R * math.cos(a))
            applied(circle(1.32, 56, c), circle(1.13, 52, c))
    for s in (-1, 1):
        x0, x1 = sorted((s * 0.15, s * 1.8))
        applied(fillet(rect(x0, 9.22, x1, 13.15), 0.05, 2), fillet(rect(x0 + 0.17, 9.39, x1 - 0.17, 12.98), 0.05, 2))
        x0, x1 = sorted((s * 9.2, s * 13.2))
        applied(fillet(rect(x0, -0.78, x1, 0.78), 0.05, 2), fillet(rect(x0 + 0.17, -0.61, x1 - 0.17, 0.61), 0.05, 2))
    applied(fillet(rect(-0.83, -13.35, 0.83, -12.2), 0.05, 2), fillet(rect(-0.64, -13.16, 0.64, -12.39), 0.05, 2))
    return [dial, finish(join("dial_metal", metal), 40), finish(join("dial_lume", lume), 50)]


def build_date():
    d = lathe("date_disc", fillet([(7.6, 0.98), (12.35, 0.98), (12.35, 1.16), (7.6, 1.16)], 0.03, 1), ["date"], 180)
    ring = gear("d", 31, 7.62, 0.0001, 0.98, 1.1, "steel_brushed", hole=7.0)
    return [finish(join("date_disc", [d, ring]), 30)]


# --------------------------------------------------------------------------
# Agujas esqueletadas
# --------------------------------------------------------------------------
def build_hands():
    M, L = "rhodium", "lume"

    def mirror(p):
        return [(-x, y) for x, y in p][::-1]

    out = []
    # Horas: punta de diamante con punto de lumen
    z = 2.62
    body = [(0.34, 0), (0.34, 1.5), (0.74, 1.6), (1.37, 7.75), (0, 8.8)]
    body = body + [(-x, y) for x, y in body[::-1][1:]]
    gap = fillet([(-0.15, 2.15), (0.15, 2.15), (0.47, 5.95), (-0.47, 5.95)], 0.04, 1)
    slot = fillet([(0.36, 2.25), (0.63, 2.25), (0.98, 6.1), (0.71, 6.1)], 0.04, 1)
    dot = circle(0.86, 40, (0, 7.2))
    parts = [extrude("h", [fillet(body, 0.04, 1), gap, slot, mirror(slot), dot], z, z + 0.2, (M, M), 0.05, 1)]
    parts += [extrude("h", s, z + 0.03, z + 0.17, (L, L), 0.02, 0) for s in (slot, mirror(slot), dot)]
    parts.append(lathe("h", fillet([(0.7, z - 0.12), (1.12, z - 0.12), (1.12, z + 0.24), (1.02, z + 0.32), (0.7, z + 0.32)], 0.05, 2), [M], 56))
    out.append(finish(join("hand_hour", parts), 32))

    # Minutos: flecha ancha
    z = 3.1
    body = [(0.32, 0), (0.32, 1.65), (0.6, 1.75), (1.62, 10.6), (0, 13.05)]
    body = body + [(-x, y) for x, y in body[::-1][1:]]
    gap = fillet([(-0.13, 2.35), (0.13, 2.35), (0.68, 9.75), (-0.68, 9.75)], 0.04, 1)
    slot = fillet([(0.27, 2.5), (0.53, 2.5), (1.28, 9.95), (0.93, 9.95)], 0.04, 1)
    tri = fillet([(-1.12, 10.78), (1.12, 10.78), (0, 12.5)], 0.05, 1)
    parts = [extrude("m", [fillet(body, 0.04, 1), gap, slot, mirror(slot), tri], z, z + 0.2, (M, M), 0.05, 1)]
    parts += [extrude("m", s, z + 0.03, z + 0.17, ("lume_green", "lume_green"), 0.02, 0) for s in (slot, mirror(slot), tri)]
    parts.append(lathe("m", fillet([(0.5, z - 0.12), (0.98, z - 0.12), (0.98, z + 0.24), (0.9, z + 0.3), (0.5, z + 0.3)], 0.05, 2), [M], 56))
    out.append(finish(join("hand_minute", parts), 32))

    # Segundero: piruleta y punta roja
    z = 3.56
    arm = [(0.1, 0), (0.07, 8.2), (-0.07, 8.2), (-0.1, 0), (-0.19, -5.2), (0, -5.35), (0.19, -5.2)]
    parts = [extrude("s", arm, z, z + 0.13, (M, M), 0.03, 1),
             extrude("s", [circle(0.94, 48, (0, 9.0)), circle(0.7, 44, (0, 9.0))], z - 0.01, z + 0.16, (M, M), 0.04, 1),
             extrude("s", circle(0.7, 44, (0, 9.0)), z + 0.02, z + 0.13, (L, L), 0.02, 0),
             extrude("s", [(-0.11, 9.86), (0.11, 9.86), (0.06, 14.35), (-0.06, 14.35)], z, z + 0.13, ("red", "red"), 0.03, 1),
             lathe("s", fillet([(0, z - 0.2), (0.8, z - 0.2), (0.8, z + 0.16), (0.7, z + 0.24), (0.3, z + 0.24), (0.27, z + 0.18), (0, z + 0.18)], 0.05, 2), [M], 48),
             lathe("s", fillet([(0, z), (0.2, z), (0.2, z + 0.26), (0.08, z + 0.32), (0, z + 0.32)], 0.05, 2), ["steel_polished"], 28)]
    out.append(finish(join("hand_second", parts), 32))
    return out


# --------------------------------------------------------------------------
# Cristal y bisel
# --------------------------------------------------------------------------
def dome(r0, z0, z1, n=22):
    h = z1 - z0
    R = (r0 * r0 + h * h) / (2 * h)
    a = math.asin(r0 / R)
    return [(R * math.sin(a * (1 - i / n)), z1 - R + R * math.cos(a * (1 - i / n))) for i in range(n + 1)]


def build_crystal():
    prof = [(15.22, 2.5)] + fillet([(15.22, 2.5), (15.22, 5.0), (14.95, 5.15)], 0.08, 3, closed=False)[1:] + dome(14.9, 5.17, 6.0) + dome(14.4, 3.75, 4.4)[::-1] + [(14.5, 2.5)]
    c = lathe("crystal", prof, ["sapphire"], 192)
    shade(c, 50, False)
    uv(c)
    ring = lathe("rehaut", fillet([(15.0, 1.72), (15.6, 1.72), (15.6, 2.55), (15.3, 4.75), (15.25, 4.75), (15.24, 2.4)], 0.02, 1), ["steel_dark"], 200)
    finish(ring, 30, polar=True)
    return [c, ring]


def build_bezel():
    ring = lathe("bezel_ring", fillet([(15.3, 2.2), (20.6, 2.2), (BEZEL_R, 2.5, 0.2), (BEZEL_R, 3.3, 0.3), (20.05, 4.62, 0.12), (19.86, 4.62, 0.04), (19.84, 4.2, 0.02), (15.42, 4.55, 0.02), (15.42, 5.0, 0.04), (15.3, 5.0, 0.03)], 0.06, 3),
                 ["steel_polished"], 288)
    cut = []
    for i in range(12):
        # Rebaje concavo inclinado: hondo arriba, nada en la base
        c = lathe("k", [(0, -9), (12.3, -9), (12.3, 9), (0, 9)], ["steel_brushed"], 160)
        c.data.transform(Matrix.Rotation(math.radians(-22), 4, "Y"))
        c.data.transform(Matrix.Translation((19.92 + 12.3 / math.cos(math.radians(22)), 0, 4.62)))
        c.data.transform(Matrix.Rotation(math.radians(15 + 30 * i), 4, "Z"))
        cut.append(c)
    boolean(ring, cut)
    finish(ring, 26, polar=True)
    ins = lathe("bezel_insert", fillet([(15.44, 4.56), (19.82, 4.22), (19.82, 4.5, 0.06), (15.44, 4.98, 0.08)], 0.04, 2), ["bezel"], 256)
    finish(ins, 30)
    zp = 4.98 - (18.2 - 15.44) / 4.38 * 0.48
    pip = lathe("bezel_pip", fillet([(0.62, -0.1), (0.8, -0.1), (0.8, 0.12), (0.72, 0.22), (0.62, 0.2)], 0.03, 2), ["steel_polished"], 48)
    dot = lathe("bezel_pip", fillet([(0, -0.1), (0.62, -0.1), (0.62, 0.15), (0.3, 0.24), (0, 0.26)], 0.03, 2), ["lume_green"], 40)
    pip = join("bezel_pip", [pip, dot])
    pip.data.transform(Matrix.Rotation(math.radians(-6.2), 4, "X"))
    pip.data.transform(Matrix.Translation((0, 18.2, zp)))
    return [ring, ins, finish(pip, 40)]


# --------------------------------------------------------------------------
# Corona, valvula de helio y tapa
# --------------------------------------------------------------------------
def fluted(name, teeth, r0, r1, x0, x1, depth=0.3, m="steel_polished"):
    """Tambor acanalado con radio distinto en cada extremo, a lo largo de +X."""
    prof = []
    for i in range(teeth):
        a, s = TAU * i / teeth, TAU / teeth
        for f, d in ((0.0, 0), (0.12, 0.06), (0.5, 0.08), (0.62, 0), (0.72, 0.85), (0.81, 1), (0.9, 0.85)):
            prof.append((a + s * f, d))
    n = len(prof)
    st = [(x0, r0 - 0.3), (x0 + 0.12, r0 - 0.06), (x0 + 0.35, r0)] + [(x0 + 0.35 + (x1 - x0 - 0.85) * t, r0 + (r1 - r0) * t) for t in (0.5, 1)] + [(x1 - 0.16, r1 - 0.1), (x1, r1 - 0.42)]
    verts, faces = [], []
    for j, (x, r) in enumerate(st):
        for a, d in prof:
            q = r - depth * d if 0 < j < len(st) - 1 else min(r, r - depth * d * 0.4)
            verts.append((x, q * math.cos(a), q * math.sin(a)))
    for j in range(len(st) - 1):
        for i in range(n):
            faces.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    faces.append(tuple(range(n))[::-1])
    faces.append(tuple((len(st) - 1) * n + i for i in range(n)))
    return new_obj(name, verts, faces, [m])


UPRIGHT = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def build_crown():
    body = fluted("crown", 26, 3.05, 3.05, 21.3, 24.35, 0.27)
    cap = lathe("crown", fillet([(0, 24.2), (2.45, 24.2), (2.45, 24.5), (2.2, 24.75), (1.2, 24.93), (0, 24.98)], 0.1, 3), ["steel_polished"], 72, axis="x")
    om = extrude("crown", omega_outline(2.15), 24.7, 25.06, ("steel_brushed", "steel_polished"), 0.05, 1)
    om.data.transform(UPRIGHT)
    ob = join("crown", [body, cap, om])
    ob.location = (0, 0, Z_CROWN)
    return finish(ob, 30)


def build_valve():
    body = fluted("valve", 18, 2.2, 2.78, 20.75, 24.0, 0.32)
    cap = lathe("valve", fillet([(0, 23.8), (2.3, 23.8), (2.3, 24.1), (2.05, 24.28), (0, 24.36)], 0.08, 3), ["steel_polished"], 64, axis="x")
    stem = lathe("valve", fillet([(0, 17.4), (0.85, 17.4), (0.85, 20.9), (0, 20.9)], 0.05, 2), ["steel_brushed"], 32, axis="x")
    H = [rect(-1.15, -0.72, -0.85, 0.72), rect(-0.35, -0.72, -0.05, 0.72), rect(-0.9, -0.14, -0.3, 0.14)]
    e = stroke([(0.32, -0.18), (1.1, -0.18)] + arc((0.71, -0.24), 0.42, 0.15, math.radians(318), 18), 0.22)
    marks = [extrude("valve", s, 24.18, 24.46, ("steel_brushed", "steel_polished"), 0.03, 0) for s in H + [e]]
    for o in marks:
        o.data.transform(UPRIGHT)
    ob = join("valve", [body, cap, stem] + marks)
    ob.rotation_euler = (0, 0, math.radians(150))
    ob.location = (0, 0, Z_CROWN)
    return finish(ob, 30)


def build_caseback():
    # Disco pulido con 16 ondas sobre un escalon satinado
    disc = lathe("caseback", fillet([(13.55, -5.2), (13.55, -6.35, 0.05), (13.85, -6.62, 0.08), (17.3, -6.62, 0.03), (19.05, -5.72, 0.02), (19.05, -5.2)], 0.03, 2), ["caseback", "steel_polished"], 288)
    for p in disc.data.polygons:
        r = math.hypot(p.center.x, p.center.y)
        p.material_index = 0 if 13.8 < r < 17.32 and p.normal.z < -0.9 else 1
    cut = []
    for i in range(16):
        c = lathe("k", [(0, -9), (9.0, -9), (9.0, -4), (0, -4)], ["steel_polished"], 160)
        c.data.transform(Matrix.Translation((17.72 + 9.0, 0, 0)))
        c.data.transform(Matrix.Rotation(TAU * i / 16 + math.pi / 2, 4, "Z"))
        cut.append(c)
    boolean(disc, cut)
    base = lathe("caseback", fillet([(13.55, -5.5), (19.2, -5.5, 0.02), (19.3, -5.62, 0.06), (19.55, -5.62, 0.1), (19.95, -5.0, 0.2), (19.95, -4.5), (17.85, -4.5), (17.85, -3.7), (16.7, -3.7), (16.7, -4.9), (13.55, -4.9)], 0.05, 2), ["steel_dark", "steel_polished"], 224)
    for p in base.data.polygons:
        r = math.hypot(p.center.x, p.center.y)
        p.material_index = 0 if r < 19.2 and p.normal.z < -0.9 else 1
    ob = finish(join("caseback", [disc, base]), 24)
    glass = lathe("glass_back", [(13.45, -5.0)] + [(r, -z) for r, z in fillet([(13.5, 5.0), (13.5, 6.4), (13.2, 6.62)], 0.05, 2, closed=False)] + [(r, -z) for r, z in dome(13.1, 6.64, 7.56)] + [(r, -z) for r, z in dome(13.0, 5.0, 5.6)[::-1]], ["sapphire"], 160)
    shade(glass, 50, False)
    uv(glass)
    gasket = lathe("gasket", [(17.3 + 0.28 * math.cos(TAU * i / 12), -3.95 + 0.28 * math.sin(TAU * i / 12)) for i in range(12)], ["rubber"], 160)
    finish(gasket, 60)
    ring = lathe("mv_ring", fillet([(13.15, -1.6), (16.2, -1.6), (16.2, 0.2), (15.8, 0.2), (15.8, 0.95), (13.15, 0.95)], 0.08, 2), ["steel_brushed"], 160)
    finish(ring, 30, polar=True)
    return [ob, glass, gasket, ring]


# --------------------------------------------------------------------------
# Brazalete
# --------------------------------------------------------------------------
PITCH = 8.6
LEAD = PITCH / 2  # las bandas finas se articulan medio paso por delante


def bar(x0, x1, length, thick, m, cy=0.0, cz=0.0, power=3.6, end=0.16):
    prof = []
    n = 44
    for i in range(n):
        a = TAU * i / n
        c, s = math.cos(a), math.sin(a)
        prof.append((math.copysign(abs(c) ** (2 / power), c) * length / 2, math.copysign(abs(s) ** (2 / power), s) * thick / 2))
    ob = extrude("bar", prof, x0, x1, m, end, 2)
    ob.data.transform(Matrix(((0, 0, 1, 0), (1, 0, 0, cy), (0, 1, 0, cz), (0, 0, 0, 1))))
    for p in ob.data.polygons:
        p.material_index = 1 if abs(p.normal.x) > 0.3 else 0
    return ob


B, P = "steel_brushed", "steel_polished"
SPLIT = []
for a, b, m, lead, th in ((-9.97, -6.56, B, 0, 3.3), (-6.5, -5.73, P, 1, 3.12), (-5.69, -3.83, B, 1, 3.0), (-3.79, -3.02, P, 1, 3.12), (-2.96, 0, B, 0, 3.3)):
    SPLIT.append((a, -a if b == 0 else b, m, lead, th))
    if b:
        SPLIT.append((-b, -a, m, lead, th))


def build_bracelet():
    out = []
    for k, name in enumerate(("link_row", "link_band")):
        row = [bar(a, b, PITCH - 0.12, th, (m, P), 0, 0, 3.6 if m == B else 4.2, 0.2 if m == B else 0.16) for a, b, m, ld, th in SPLIT if ld == k]
        out.append(finish(join(name, row), 40, grain="y"))

    for s, name in ((1, "endlink_top"), (-1, "endlink_bottom")):
        segs = []
        for a, b, m, ld, th in SPLIT:
            y1 = 25.9 + LEAD * ld
            dz = -0.1 if m == B and ld else 0
            drop = 1.15 * ld
            prof = fillet([(17.5, 1.95 + dz, 0.2), (21.6, 1.75 + dz, 1.4), (y1 - 1.2, 0.5 + dz - drop, 1.4), (y1, -0.95 - drop, 0.9), (y1 - 0.2, -2.6 - drop, 0.7), (y1 - 1.5, -3.45 - drop, 0.5), (22.5, -3.6, 0.8), (17.5, -3.6, 0.2)], 0.3, 5)
            o = extrude("e", prof, a, b, (m, P), 0.14, 2)
            o.data.transform(UPRIGHT)
            for p in o.data.polygons:
                p.material_index = 1 if abs(p.normal.x) > 0.3 else 0
            segs.append(o)
        ob = join(name, segs)
        # El frente sigue la curva del bisel
        k = lathe("k", [(0, -9), (BEZEL_R + 0.14, -9), (BEZEL_R + 0.14, 9), (0, 9)], [P], 224)
        boolean(ob, [k])
        if s < 0:
            ob.data.transform(Matrix.Rotation(math.pi, 4, "Z"))
        out.append(finish(ob, 36, grain="y"))

    # Cierre desplegable en Z, como en las fotos: la tapa, colgada de la mitad de las 12;
    # una horquilla de dos varillas que gira dentro de su extremo libre; y una hoja central
    # que encaja entre ellas y termina en la mitad de las 6. Las tres se modelan plegadas y
    # en las coordenadas de la tapa. Los ejes H1, H2 y H3 estan tambien en src/watch.js
    L, W = 30.0, 9.55
    CROWN, ARCH = 2.35, 2.0  # punto mas alto y caida hacia los extremos
    roof = lambda y: CROWN - ARCH * (y / (L / 2)) ** 2
    span = lambda y0, y1, n=26: [y0 + (y1 - y0) * i / n for i in range(n + 1)]

    def slab(name, prof, x0, x1, bevel=0.12, res=2):
        """Perfil (y, z) extruido a lo ancho: caras cepilladas y cantos pulidos."""
        o = extrude(name, prof, x0, x1, (B, P), bevel, res)
        o.data.transform(UPRIGHT)
        for p in o.data.polygons:
            p.material_index = 1 if abs(p.normal.x) > 0.3 else 0
        return o

    def pin(name, r, x0, x1, y, z):
        o = cyl(name, r, x0, x1, (P, P), seg=28, bevel=0.08)
        o.data.transform(Matrix.Translation((0, y, z)) @ Matrix.Rotation(math.pi / 2, 4, "Y"))
        return o

    ys = span(-L / 2, L / 2)
    plate = slab("clasp", fillet([(y, roof(y)) for y in ys] + [(y, roof(y) - 4.1) for y in ys[::-1]], 0.35, 3), -W, W, 0.3, 3)
    ys = span(-L / 2 - 2, L / 2 + 2)
    hollow = slab("k", [(y, roof(y) - 1.1) for y in ys] + [(y, roof(y) - 7) for y in ys[::-1]], -W + 0.7, W - 0.7, 0.05, 1)
    for p in hollow.data.polygons:
        p.material_index = 0
    boolean(plate, [hollow])
    # Extremos en arco, como la chapa real
    for s in (1, -1):
        c = lathe("k", [(0, -9), (28, -9), (28, 9), (0, 9)], [P], 256)
        c.data.transform(Matrix.Translation((0, s * (L / 2 - 28 - 0.1), 0)))
        boolean(plate, [c], "INTERSECT")
    inner = []
    for s in (1, -1):
        b = extrude("clasp", fillet(rect(-2.15, -1.15, 2.15, 1.15), 0.9, 5), W - 0.4, W + 1.35, (P, P), 0.25, 2)
        b.data.transform(UPRIGHT)
        if s < 0:
            b.data.transform(Matrix.Scale(-1, 4, (1, 0, 0)))
            b.data.flip_normals()
        b.data.transform(Matrix.Translation((0, 6.6, 0.1)))
        # Corredera del pulsador: la uña que sujeta el pasador de la hoja
        inner += [b, slab("clasp", [(5.0, roof(5.0) - 1.0), (10.6, roof(10.6) - 1.0), (10.6, roof(10.6) - 2.2), (5.0, roof(5.0) - 2.2)], min(s * 1.0, s * (W - 0.5)), max(s * 1.0, s * (W - 0.5)), 0.1, 1)]

    H1, H2, H3 = 12.6, -12.2, 14.0
    mid = lambda y: roof(y) - 3.2

    def leaf(name, y0, y1, x0, x1, r=0.85, t=1.15):
        """Varilla curva con un ojo redondo en cada extremo."""
        up = [(y, mid(y) + t / 2) for y in span(y0 + 1.0, y1 - 1.0, 20)]
        dn = [(y, mid(y) - t / 2) for y in span(y0 + 1.0, y1 - 1.0, 20)]
        cap = lambda y, a0, a1: [(y + r * math.cos(math.radians(a)), mid(y) + r * math.sin(math.radians(a))) for a in range(a0, a1 - 1, -20)]
        return slab(name, up + cap(y1, 40, -40) + dn[::-1] + cap(y0, -140, -220), x0, x1)

    fork = [leaf("clasp_fork", H2, H1, 3.0, 6.7), leaf("clasp_fork", H2, H1, -6.7, -3.0), pin("clasp_fork", 0.5, -6.85, 6.85, H2, mid(H2))]
    fork += [pin("clasp_fork", 0.5, min(s * 6.0, s * 8.95), max(s * 6.0, s * 8.95), H1, mid(H1)) for s in (1, -1)]
    blade = [leaf("clasp_blade", H2, H3, -2.8, 2.8), cyl("clasp_blade", 0.5, mid(9.8), roof(9.8) - 1.5, (P, P), c=(0, 9.8), seg=28), cyl("clasp_blade", 0.92, roof(9.8) - 1.75, roof(9.8) - 1.3, (P, P), c=(0, 9.8), seg=32, bevel=0.14)]
    out += [finish(join("clasp_fork", fork), 34, grain="y"), finish(join("clasp_blade", blade), 34, grain="y")]
    # Omega y OMEGA grabados: Futura fina, medida letra a letra sobre la foto. Cada
    # cortador sigue la curva de la chapa para que todos queden igual de hondos
    DEEP, INK = 0.09, ("steel_dark", "steel_dark")
    def engrave(ob, y0):
        z, slope = CROWN - ARCH * (y0 / (L / 2)) ** 2, -2 * ARCH * y0 / (L / 2) ** 2
        ob.data.transform(Matrix.Translation((0, 0, z - DEEP)))
        for v in ob.data.vertices:
            v.co.z += slope * (v.co.y - y0)
        boolean(plate, [ob], material_mode="TRANSFER")
    engrave(extrude("k", [(x, y + 2.75) for x, y in omega_outline(3.35)], 0, 1, INK, 0.001, 0), 2.75)
    # La E y la A de la fuente llevan contornos superpuestos y no sirven de cortador
    h, t = 1.06, 0.235
    def e_shape(x):
        l, r, m = -0.6, 0.6, 0.03
        pts = [(l, -h), (r, -h), (r, -h + t), (l + t, -h + t), (l + t, m - t / 2), (r - 0.06, m - t / 2), (r - 0.06, m + t / 2), (l + t, m + t / 2), (l + t, h - t), (r, h - t), (r, h), (l, h)]
        return [[(x + px, py - 0.95) for px, py in pts]]
    def a_shape(x):
        w, tip, bar = 1.08, 0.12, -h + 0.52
        k = (w - tip) / (2 * h)
        hx = t * math.hypot(1, k)
        inner = lambda y: w - k * (y + h) - hx  # medio hueco entre las patas a la altura y
        top = (w - hx) / k - h
        out = [(-w, -h), (-w + hx, -h), (-inner(bar), bar), (inner(bar), bar), (w - hx, -h), (w, -h), (tip, h), (-tip, h)]
        hole = [(-inner(bar + t), bar + t), (inner(bar + t), bar + t), (0, top)]
        return [[(x + px, py - 0.95) for px, py in lp] for lp in (out, hole)]
    strokes = {"E": e_shape, "A": a_shape}
    for ch, x in zip("OMEGA", (-5.2, -2.29, 0.2, 2.71, 5.29)):
        engrave(extrude("k", strokes[ch](x), 0, 1, INK, 0.001, 0) if ch in strokes else letter(ch, 2.12, x, -0.95, 1, INK), -0.95)
    out.append(finish(join("clasp", [plate] + inner), 34, grain="y"))
    return out


# --------------------------------------------------------------------------
def main():
    reset()
    parts = [build_case()]
    parts += build_bezel()
    parts += build_crystal()
    parts += build_dial()
    parts += build_date()
    parts += build_hands()
    parts += [build_crown(), build_valve()]
    parts += build_caseback()
    parts += build_bracelet()
    parts += movement.build()
    tot = 0
    for p in parts:
        p.data.calc_loop_triangles()
        t = len(p.data.loop_triangles)
        tot += t
        d = p.dimensions
        print(f"{p.name:22s} {t:7d} tris  {d.x:6.2f} x {d.y:6.2f} x {d.z:6.2f}")
    print("TOTAL", tot)
    lo = min((p.matrix_world @ v.co).z for p in parts if p.name == "glass_back" for v in p.data.vertices)
    hi = max((p.matrix_world @ v.co).z for p in parts if p.name == "crystal" for v in p.data.vertices)
    print(f"GROSOR {hi - lo:.2f} mm")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "seamaster.blend"), compress=True)


main()
