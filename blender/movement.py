"""Calibre 8800 visto por detras.

Las siluetas estan medidas sobre la vista trasera del reloj. M(px, py) pasa de
pixeles de esa vista a milimetros en coordenadas frontales (X espejada).
Tornillos, barrilete y volante van en negro, como en el original.
"""
import math
from kit import *

K = 59.7


def M(px, py):
    return (-(px - 813) / K, -(py - 834) / K)


def MM(pts):
    return [M(*p) for p in pts]


BALANCE = M(735, 430)
THIRD = M(1172, 775)
FOURTH = M(1243, 655)
ESCAPE = (-2.55, 4.55)
BARREL = (5.1, -4.7)
REV1, REV2 = (-5.3, -4.1), (-1.1, -5.9)


def at(ob, c, z=0.0):
    ob.data.transform(Matrix.Translation((c[0], c[1], z)))
    return ob


def screw(c, r, z_top, ang=0, m="black", h=0.45):
    w = 0.13 * r / 0.8
    a = math.asin(w / r)
    top = arc((0, 0), r, a, math.pi - a, 18)
    bottom = [(x, -y) for x, y in top][::-1]
    out = [extrude("s", lp, z_top, z_top + h * 0.45, (m, m), 0.045, 1) for lp in (top, bottom)]
    out.append(cyl("s", r, z_top + h * 0.45, z_top + h, (m, m), seg=36, bevel=0.01))
    ob = join("screw", out)
    ob.data.transform(Matrix.Translation((c[0], c[1], 0)) @ Matrix.Rotation(math.radians(ang), 4, "Z"))
    return ob


def jewel(c, r, z_top, cup=True, ring="steel_polished"):
    prof = fillet([(r * 0.22, z_top + 0.10), (r * 0.62, z_top + 0.02), (r * 0.98, z_top + 0.05), (r, z_top + 0.4), (r * 0.22, z_top + 0.4)], 0.05, 2)
    out = [lathe("j", prof, ["ruby"], 32),
           lathe("j", [(0, z_top + 0.03), (r * 0.12, z_top + 0.05), (r * 0.2, z_top + 0.12), (r * 0.2, z_top + 0.4), (0, z_top + 0.4)], ["steel_polished"], 20)]
    if cup:
        out.append(lathe("j", fillet([(r * 1.02, z_top + 0.10), (r * 1.3, z_top - 0.02), (r * 1.36, z_top - 0.02), (r * 1.36, z_top + 0.35), (r * 1.02, z_top + 0.35)], 0.03, 2), [ring], 40))
    return at(join("jewel", out), c)


def spiral(name, r0, r1, turns, w, z0, z1, m):
    pts = []
    n = int(turns * 40)
    for i in range(n + 1):
        t = i / n
        a = TAU * turns * t
        r = r0 + (r1 - r0) * t
        pts.append((r * math.cos(a), r * math.sin(a)))
    return extrude(name, stroke(pts, w), z0, z1, (m, m), 0.005, 0)


def pocket(R, c, cut, n0=150, n1=72):
    """Disco de radio R mordido por un circulo de radio cut en c."""
    bx, by = c
    d = math.hypot(bx, by)
    aa = (R * R - cut * cut + d * d) / (2 * d)
    hh = math.sqrt(max(R * R - aa * aa, 0))
    th = math.atan2(by, bx)
    sp = math.atan2(hh, aa)
    outer = arc((0, 0), R, th + sp, th - sp + TAU, n0)
    phi = math.pi - math.atan2(hh, d - aa) if d > aa else math.atan2(hh, aa - d)
    return outer + arc(c, cut, th - phi, th - (TAU - phi), n1)


def build():
    parts = []

    # ---- Platina ------------------------------------------------------------
    prof = fillet([(0.35, 0.92), (13.0, 0.92), (13.0, -0.1), (12.8, -0.35), (0.35, -0.35)], 0.06, 2)
    plate = lathe("plate", prof, ["steel_brushed", "perlage"], 160)
    for p in plate.data.polygons:
        p.material_index = 1 if abs(p.normal.z) > 0.95 else 0
    bits = [plate]
    for c, r in ((M(280, 365), 0.95), (M(1138, 200), 0.95), (M(180, 510), 1.05), (M(1290, 300), 1.05), ((-3.0, -9.6), 1.0), ((10.4, 1.6), 0.8)):
        bits.append(cyl("post", r, -0.35, -1.3, ("steel_brushed", "steel_polished"), c, 36))
    bits.append(cyl("post", 0.6, 0.9, 1.5, ("steel_polished", "steel_polished"), (0, 0), 24, 0.03))
    parts.append(finish(join("mv_plate", bits), 30))

    # ---- Barrilete y tren de ruedas --------------------------------------------
    b = [gear("b", 84, 5.6, 0.22, -0.95, -1.2, "black", 0),
         lathe("b", fillet([(0, -0.95), (5.1, -0.95), (5.1, -0.4), (0, -0.4)], 0.12, 3), ["black"], 96),
         lathe("b", fillet([(0, -1.35), (0.85, -1.35), (0.85, -1.1), (0, -1.1)], 0.05, 2), ["steel_polished"], 36)]
    o = join("mv_barrel", b)
    o.location = (*BARREL, 0)
    parts.append(finish(o, 30, polar=True))

    def wheel(name, c, teeth, r, z0, z1, spokes, pinion=0.5, arbor=(-0.3, -1.4), m="gold", solid=None, rim=0.42, depth=0.16, hub=0.6):
        w = [gear("w", teeth, r, depth, z0, z1, m, spokes, rim=rim, hub=hub)]
        w.append(gear("w", 12, pinion, 0.15, z0, z0 + 0.4, "steel_polished", 0, bevel=0.02))
        w.append(lathe("w", fillet([(0, arbor[0]), (0.16, arbor[0]), (0.16, arbor[1]), (0, arbor[1])], 0.04, 1), ["steel_polished"], 20))
        w.append(lathe("w", fillet([(0, z1 - 0.12), (hub * 0.8, z1 - 0.12), (hub * 0.86, z1), (0, z1)], 0.03, 2), [m], 32))
        ob = join(name, w + (solid or []))
        ob.location = (c[0], c[1], 0)
        return finish(ob, 30, polar=True)

    parts.append(wheel("mv_center_wheel", (0.0, 0.0), 80, 3.9, -0.5, -0.68, 5))
    parts.append(wheel("mv_third_wheel", THIRD, 72, 3.1, -0.82, -0.98, 5))
    parts.append(wheel("mv_fourth_wheel", FOURTH, 66, 2.6, -1.08, -1.22, 5))
    # Rueda de escape Co-Axial: dos niveles de dientes
    parts.append(wheel("mv_escape_wheel", ESCAPE, 8, 1.75, -1.0, -1.16, 4, pinion=0.42, depth=0.5, rim=0.18, hub=0.34, arbor=(-0.3, -1.7),
                       solid=[gear("w", 8, 1.0, 0.36, -1.3, -1.44, "gold", 0)]))

    # ---- Puente principal: anillo inferior y puente con ondas ---------------------
    cut = 5.45
    marks = [stroke(catmull(MM(l), 8), 0.13) for l in ([(1240, 530), (1300, 640), (1332, 760), (1335, 880)], [(297, 715), (287, 800), (288, 890)])]
    holes = [circle(0.34, 24, M(1095, 540)), circle(0.34, 24, M(1370, 760)), circle(0.42, 24, (-2.6, -6.4)), circle(0.42, 24, (3.4, -7.4))]
    low = extrude("br", fillet(pocket(12.85, BALANCE, cut), 0.12, 2), -1.35, -2.0, ("bridge", "steel_polished"), 0.09, 2)
    up = extrude("br", [fillet(pocket(10.55, BALANCE, cut + 0.12), 0.25, 3)] + marks + holes, -1.95, -2.55, ("bridge", "steel_polished"), 0.10, 2)
    bridge = [low, up]
    for c, a in ((M(290, 635), 85), (M(1218, 450), 80), ((-6.8, -6.6), 20), ((7.0, -6.6), -30), ((0.4, -9.4), 60)):
        bridge.append(lathe("br", fillet([(0.70, -2.5), (0.98, -2.5), (0.98, -2.6), (0.90, -2.64), (0.70, -2.6)], 0.02, 1), ["steel_polished"], 48))
        at(bridge[-1], c)
        bridge.append(screw(c, 0.68, -2.78, a))
    for c, r, a, m in ((M(180, 510), 1.0, -55, "steel_polished"), (M(1290, 300), 1.03, 35, "steel_polished"), (M(1500, 600), 0.6, 20, "steel_polished"), (M(1415, 450), 0.66, 50, "black"),
                       ((11.6, -2.6), 0.55, 10, "black"), ((-11.5, -3.4), 0.6, 70, "steel_polished"), ((-7.2, -9.4), 0.66, -20, "black"), ((7.6, -9.0), 0.66, 35, "black")):
        bridge.append(screw(c, r, -2.34, a, m))
    for c in (THIRD, FOURTH, (3.6, -4.6), (-3.6, -8.6)):
        bridge.append(jewel(c, 0.6, -2.7, True, "steel_polished"))
    parts.append(finish(join("mv_bridge", bridge), 30))

    # ---- Volante negro de inercia variable --------------------------------------------
    ro, ri = 4.85, 4.35
    loops = [circle(ro, 140)]
    for i in range(4):
        a0 = math.pi / 4 + i * math.pi / 2 + 0.12
        do, di = math.asin(0.3 / ri), math.asin(0.3 / 0.85)
        loops.append(fillet(arc((0, 0), ri, a0 + do, a0 + math.pi / 2 - do, 26) + arc((0, 0), 0.85, a0 + math.pi / 2 - di, a0 + di, 5), 0.14, 2))
    bal = [extrude("bal", loops, -1.85, -2.35, ("black", "black"), 0.07, 1)]
    for i in range(4):
        a = i * math.pi / 2 + 0.12
        pin = lathe("bal", fillet([(0, 0), (0.2, 0), (0.2, 0.5), (0, 0.5)], 0.04, 1), ["gold"], 16)
        pin.data.transform(Matrix.Rotation(a, 4, "Z") @ Matrix.Translation((0, 3.9, -2.1)) @ Matrix.Rotation(-math.pi / 2, 4, "X"))
        bal.append(pin)
    bal.append(lathe("bal", fillet([(0, -0.3), (0.26, -0.3), (0.32, -1.3), (0.8, -1.6), (0.8, -2.4), (0.3, -2.6), (0.13, -3.1), (0, -3.1)], 0.05, 2), ["steel_polished"], 32))
    o = join("mv_balance", bal)
    o.location = (*BALANCE, 0)
    parts.append(finish(o, 30, polar=True))
    o = spiral("mv_hairspring", 0.5, 2.7, 11, 0.05, -2.62, -2.78, "silicon")
    o.location = (*BALANCE, 0)
    parts.append(finish(o, 40))

    # ---- Puente del volante, apoyado en los dos lados ------------------------------------
    BP = ("bridge", "steel_polished")
    left = MM([(265, 515), (300, 452), (430, 320), (560, 372), (640, 392), (655, 450), (660, 515), (560, 535), (470, 543), (360, 535)])
    right = MM([(818, 352), (890, 310), (945, 215), (1090, 235), (1212, 333), (1130, 392), (1000, 440), (830, 474), (812, 410)])
    pad_l = MM([(190, 395), (350, 235), (385, 262), (440, 325), (310, 465), (245, 500), (188, 430)])
    pad_r = MM([(978, 190), (1020, 100), (1110, 120), (1205, 185), (1218, 225), (1240, 300), (1205, 335), (1085, 245), (955, 222)])
    line = stroke(MM([(395, 515), (450, 455), (530, 392)]), 0.13)
    ck = [extrude("ck", [fillet(left, 0.15, 3), line], -2.92, -3.38, BP, 0.09, 2), extrude("ck", fillet(right, 0.15, 3), -2.92, -3.38, BP, 0.09, 2)]
    for pad, c, a in ((pad_l, M(280, 365), 35), (pad_r, M(1138, 200), -65)):
        ck.append(extrude("ck", fillet(pad, 0.25, 3), -2.86, -3.26, BP, 0.09, 2))
        ck.append(cyl("ck", 0.85, -1.9, -2.9, ("steel_brushed", "steel_polished"), c, 32))
        ck.append(lathe("ck", fillet([(0.70, -3.2), (0.98, -3.2), (0.98, -3.3), (0.90, -3.34), (0.70, -3.3)], 0.02, 1), ["steel_polished"], 48))
        at(ck[-1], c)
        ck.append(screw(c, 0.67, -3.46, a))
    ck.append(at(lathe("ck", fillet([(1.0, -2.9), (1.95, -2.9), (1.95, -3.46), (1.85, -3.52), (1.5, -3.52), (1.42, -3.44), (1.0, -3.44)], 0.04, 2), ["steel_brushed"], 72), BALANCE))
    ck.append(extrude("ck", [fillet(MM([(752, 236), (800, 236), (806, 290), (832, 350), (730, 336), (745, 285)]), 0.12, 2), circle(0.2, 20, M(770, 280))], -3.4, -3.72, ("steel_brushed", "steel_polished"), 0.05, 1))
    ck.append(cyl("ck", 0.16, -3.3, -3.8, ("steel_polished", "steel_polished"), M(785, 212), 20))
    ck.append(at(lathe("ck", fillet([(0.78, -3.4), (0.98, -3.4), (1.0, -3.5), (0.98, -3.58), (0.78, -3.55)], 0.03, 2), ["gold"], 48), BALANCE))
    ck.append(jewel(BALANCE, 0.74, -3.56, False))
    for a in (0.35, 2.45, 3.5, 5.6):
        t = extrude("ck", fillet(rect(0.55, -0.1, 1.2, 0.1), 0.05, 1), -3.5, -3.62, ("steel_polished", "steel_polished"), 0.02, 0)
        t.data.transform(Matrix.Translation((*BALANCE, 0)) @ Matrix.Rotation(a, 4, "Z"))
        ck.append(t)
    parts.append(finish(join("mv_cock", ck), 30))

    # ---- Carga automatica: inversores que aprovechan los dos sentidos ------------------------
    w = [gear("a", 30, 2.05, 0.2, -2.68, -2.92, "steel_polished", 0, hole=1.0)]
    parts.append(finish(join("mv_wind_pinion", w), 30, polar=True))
    for n, c, r, t in (("mv_reverser_a", REV1, 2.6, 48), ("mv_reverser_b", REV2, 1.95, 36)):
        w = [gear("a", t, r, 0.17, -2.68, -2.88, "gold", 5, rim=0.4, hub=0.75),
             lathe("a", fillet([(0, -2.6), (r * 0.42, -2.6), (r * 0.42, -3.0), (r * 0.3, -3.08), (0, -3.08)], 0.05, 2), ["steel_polished"], 48), jewel((0, 0), 0.3, -3.12, False)]
        o = join(n, w)
        o.location = (*c, 0)
        parts.append(finish(o, 30, polar=True))

    # ---- Rotor con rodamiento -----------------------------------------------------------------
    R, H = 12.75, 4.77
    a0 = math.asin(0.69 / R)
    out = arc((0, 0), R, math.pi + a0, TAU - a0, 120)
    side = catmull([(7.4, -0.69), (6.2, -0.4), (5.35, 0.75), (4.55, 2.35), (H * math.cos(0.86), H * math.sin(0.86))], 6)
    hub = arc((0, 0), H, 0.86, math.pi - 0.86, 40)[1:-1]
    body = out + side + hub + [(-x, y) for x, y in side[::-1]]

    def slot(d0, d1, r=5.8, w=0.78):
        a, b = math.radians(d0), math.radians(d1)
        c0, c1 = (r * math.cos(a), r * math.sin(a)), (r * math.cos(b), r * math.sin(b))
        return (arc((0, 0), r + w / 2, a, b, 30) + arc(c1, w / 2, b, b + math.pi, 8)[1:-1] + arc((0, 0), r - w / 2, b, a, 30) + arc(c0, w / 2, a + math.pi, a + TAU, 8)[1:-1])

    rt = [extrude("r", [body, slot(-94, -24), slot(-158, -132), circle(3.72, 72)], -3.62, -4.18, ("rotor", "steel_polished"), 0.08, 2)]
    # Masa del borde
    rim = arc((0, 0), R - 0.02, math.pi + a0 + 0.004, TAU - a0 - 0.004, 100) + arc((0, 0), 11.55, TAU - a0 - 0.004, math.pi + a0 + 0.004, 100)
    rt.append(extrude("r", rim, -3.3, -4.36, ("steel_brushed", "steel_polished"), 0.08, 2))
    rt.append(lathe("r", fillet([(3.72, -3.6), (3.72, -4.22), (3.5, -4.3), (3.35, -4.3), (3.3, -4.2), (2.95, -4.2), (2.9, -4.32), (2.45, -4.32), (2.35, -4.18), (2.35, -3.6)], 0.03, 2), ["steel_polished"], 128))
    rt.append(lathe("r", fillet([(2.35, -4.0), (2.05, -4.0), (2.05, -4.1), (2.35, -4.1)], 0.02, 1), ["black"], 96))
    sl = [fillet(stroke([(0.98 * math.cos(a), 0.98 * math.sin(a)), (1.72 * math.cos(a), 1.72 * math.sin(a))], 0.52), 0.22, 3) for a in [TAU * i / 8 for i in range(8)]]
    rt.append(extrude("r", [circle(2.06, 72)] + sl, -4.02, -4.24, ("steel_brushed", "steel_polished"), 0.04, 1))
    rt.append(lathe("r", fillet([(0.5, -3.0), (0.78, -3.0), (0.78, -4.26), (0.7, -4.32), (0.5, -4.3)], 0.03, 2), ["steel_polished"], 40))
    rt.append(jewel((0, 0), 0.5, -4.3, False))
    parts.append(finish(join("mv_rotor", rt), 30))

    stem = lathe("mv_stem", fillet([(0, 12.2), (0.62, 12.2), (0.62, 13.4), (0.42, 13.6), (0.42, 21.8), (0, 21.8)], 0.05, 2), ["steel_polished"], 28, axis="x")
    stem.data.transform(Matrix.Translation((0, 0, -1.25)))
    parts.append(finish(stem, 30))
    return parts
