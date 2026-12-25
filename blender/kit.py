"""Herramientas de modelado: tornos, extrusiones biseladas, engranajes y UV.

Todo se mide en milimetros. +X mira a las 3, +Y a las 12 y +Z sale por el cristal.
"""
import math
import os
import bpy
import bmesh
from mathutils import Matrix, Vector

TAU = math.pi * 2


# --------------------------------------------------------------------------
# Escena y materiales
# --------------------------------------------------------------------------
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.unit_settings.system = "METRIC"
    s.unit_settings.length_unit = "MILLIMETERS"
    s.unit_settings.scale_length = 0.001


_PREVIEW = {
    # nombre: (color, metal, rugosidad)
    "steel_brushed": ((0.62, 0.62, 0.63), 1, 0.34),
    "steel_polished": ((0.80, 0.80, 0.81), 1, 0.07),
    "steel_dark": ((0.45, 0.45, 0.47), 1, 0.36),
    "rhodium": ((0.82, 0.82, 0.83), 1, 0.14),
    "bridge": ((0.74, 0.74, 0.75), 1, 0.26),
    "rotor": ((0.74, 0.74, 0.75), 1, 0.26),
    "perlage": ((0.60, 0.60, 0.61), 1, 0.30),
    "gold": ((0.90, 0.62, 0.24), 1, 0.24),
    "ruby": ((0.55, 0.01, 0.16), 0, 0.05),
    "bezel": ((0.010, 0.010, 0.011), 0, 0.10),
    "dial": ((0.008, 0.008, 0.009), 0, 0.10),
    "groove": ((0.045, 0.045, 0.048), 0, 0.7),
    "date": ((0.010, 0.010, 0.011), 0, 0.5),
    "black": ((0.02, 0.02, 0.022), 1, 0.35),
    "red": ((0.62, 0.01, 0.015), 0, 0.3),
    "lume": ((0.86, 0.90, 0.88), 0, 0.7),
    "lume_green": ((0.86, 0.90, 0.86), 0, 0.7),
    "sapphire": ((1, 1, 1), 0, 0.02),
    "caseback": ((0.66, 0.66, 0.67), 1, 0.28),
    "rubber": ((0.02, 0.02, 0.02), 0, 0.8),
    "silicon": ((0.10, 0.12, 0.22), 1, 0.2),
}


def mat(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    color, metal, rough = _PREVIEW[name]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    if name == "sapphire":
        bsdf.inputs["Transmission Weight"].default_value = 1
        bsdf.inputs["IOR"].default_value = 1.77
    return m


# --------------------------------------------------------------------------
# 2D
# --------------------------------------------------------------------------
def fillet(points, radius=0.1, steps=3, closed=True):
    """Redondea esquinas. Cada punto es (x, y) o (x, y, radio)."""
    n = len(points)
    out = []
    for i, p in enumerate(points):
        r = p[2] if len(p) > 2 else radius
        cur = Vector(p[:2])
        if not closed and i in (0, n - 1) or r <= 0:
            out.append(tuple(cur))
            continue
        a = Vector(points[i - 1][:2])
        b = Vector(points[(i + 1) % n][:2])
        va, vb = a - cur, b - cur
        la, lb = va.length, vb.length
        if la < 1e-6 or lb < 1e-6:
            out.append(tuple(cur))
            continue
        va /= la
        vb /= lb
        ang = math.acos(max(-1, min(1, va.dot(vb))))
        if ang > math.pi - 0.03 or ang < 0.02:
            out.append(tuple(cur))
            continue
        d = min(r / math.tan(ang / 2), la * 0.49, lb * 0.49)
        p0, p1 = cur + va * d, cur + vb * d
        for k in range(steps + 1):
            t = k / steps
            q = p0.lerp(cur, t).lerp(cur.lerp(p1, t), t)
            out.append(tuple(q))
    return out


def chaikin(points, it=2):
    pts = [Vector(p) for p in points]
    for _ in range(it):
        nxt = []
        for i, p in enumerate(pts):
            q = pts[(i + 1) % len(pts)]
            nxt += [p.lerp(q, 0.25), p.lerp(q, 0.75)]
        pts = nxt
    return [tuple(p) for p in pts]


def catmull(points, sub=8, closed=False):
    pts = [Vector(p) for p in points]
    n = len(pts)
    out = []
    rng = range(n if closed else n - 1)
    for i in rng:
        if closed:
            p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        else:
            p0, p1 = pts[max(i - 1, 0)], pts[i]
            p2, p3 = pts[i + 1], pts[min(i + 2, n - 1)]
        for k in range(sub):
            t = k / sub
            out.append(tuple(
                0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                       + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)))
    if not closed:
        out.append(tuple(pts[-1]))
    return out


def stroke(points, width):
    """Convierte una linea en banda cerrada de ancho constante."""
    pts = [Vector(p) for p in points]
    left, right = [], []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        nrm = Vector((-d.y, d.x)) * width / 2
        left.append(tuple(p + nrm))
        right.append(tuple(p - nrm))
    return left + right[::-1]


def circle(r, n=48, c=(0, 0), start=0.0):
    return [(c[0] + r * math.cos(start + TAU * i / n), c[1] + r * math.sin(start + TAU * i / n)) for i in range(n)]


def arc(c, r, a0, a1, n=24):
    return [(c[0] + r * math.cos(a0 + (a1 - a0) * i / n), c[1] + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


# --------------------------------------------------------------------------
# Mallas
# --------------------------------------------------------------------------
def new_obj(name, verts, faces, mats, face_mats=None, recalc=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    for m in mats:
        me.materials.append(mat(m))
    if face_mats:
        for poly, idx in zip(me.polygons, face_mats):
            poly.material_index = idx
    if recalc:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def lathe(name, profile, mats, seg=160, axis="z", seg_mats=None):
    """Gira un perfil (r, z) cerrado. seg_mats da el material de cada tramo."""
    n = len(profile)
    verts, faces, fm = [], [], []
    ring = []
    for r, z in [p[:2] for p in profile]:
        if abs(r) < 1e-6:
            ring.append([len(verts)] * seg)
            verts.append((0, 0, z))
        else:
            ids = []
            for k in range(seg):
                a = TAU * k / seg
                ids.append(len(verts))
                verts.append((r * math.cos(a), r * math.sin(a), z))
            ring.append(ids)
    for i in range(n):
        j = (i + 1) % n
        if abs(profile[i][0]) < 1e-6 and abs(profile[j][0]) < 1e-6:
            continue
        for k in range(seg):
            q = [ring[i][k], ring[i][(k + 1) % seg], ring[j][(k + 1) % seg], ring[j][k]]
            q2 = []
            for v in q:
                if v not in q2:
                    q2.append(v)
            if len(q2) >= 3:
                faces.append(q2)
                fm.append(seg_mats[i] if seg_mats else 0)
    ob = new_obj(name, verts, faces, mats, fm)
    if axis == "x":
        ob.data.transform(Matrix.Rotation(math.pi / 2, 4, "Y"))
    return ob


def extrude(name, loops, z0, z1, mats, bevel=0.05, bevel_res=1):
    """Extruye contornos 2D con canto biselado. loops[0] es el exterior y el
    resto son huecos. mats = (cara, canto)."""
    if isinstance(loops[0][0], (int, float)):
        loops = [loops]
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    h = abs(z1 - z0)
    bevel = min(bevel, h * 0.45)
    cu.bevel_depth = bevel
    cu.bevel_resolution = bevel_res
    cu.extrude = max(h / 2 - bevel, 0.0001)
    cu.offset = -bevel
    for lp in loops:
        sp = cu.splines.new("POLY")
        sp.points.add(len(lp) - 1)
        for pt, p in zip(sp.points, lp):
            pt.co = (p[0], p[1], 0, 1)
        sp.use_cyclic_u = True
    tmp = bpy.data.objects.new(name + "_c", cu)
    bpy.context.scene.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp)
    bpy.data.curves.remove(cu)
    me.name = name
    me.transform(Matrix.Translation((0, 0, (z0 + z1) / 2)))
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.materials.clear()
    for m in mats:
        me.materials.append(mat(m))
    if len(mats) > 1:
        for p in me.polygons:
            p.material_index = 0 if abs(p.normal.z) > 0.985 else 1
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def cyl(name, r, z0, z1, mats, c=(0, 0), seg=40, bevel=0.05):
    ob = extrude(name, circle(r, seg), z0, z1, mats, bevel)
    ob.data.transform(Matrix.Translation((c[0], c[1], 0)))
    return ob


def gear(name, teeth, r_out, depth, z0, z1, m="gold", spokes=0, rim=0.5, hub=0.55, spoke_w=0.28, hole=0.0, seg_scale=1.0, bevel=0.03):
    r_root = r_out - depth
    pts = []
    for i in range(teeth):
        a = TAU * i / teeth
        s = TAU / teeth
        for frac, r in ((0.0, r_root), (0.30, r_root), (0.44, r_out - depth * 0.28), (0.55, r_out), (0.75, r_out), (0.86, r_out - depth * 0.28)):
            ang = a + s * frac
            pts.append((r * math.cos(ang), r * math.sin(ang)))
    loops = [pts]
    r_in = r_root - rim
    if spokes:
        for i in range(spokes):
            a0 = TAU * i / spokes
            a1 = TAU * (i + 1) / spokes
            do = math.asin(min(0.9, spoke_w / 2 / r_in))
            di = math.asin(min(0.9, spoke_w / 2 / hub))
            if a1 - di - (a0 + di) < 0.05:
                di = (a1 - a0) / 2 - 0.03
            outer = arc((0, 0), r_in, a0 + do, a1 - do, 14)
            inner = arc((0, 0), hub, a1 - di, a0 + di, 5)
            loops.append(fillet(outer + inner, 0.10, 2))
    if hole:
        loops.append(circle(hole, 20))
    return extrude(name, loops, z0, z1, (m, m), bevel, 0)


def join(name, objs):
    objs = [o for o in objs if o]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    ob.data.name = name
    ob.select_set(False)
    return ob


def letter(ch, cap, x, y, h, mats):
    """Letra de Jost (de la familia de la Futura) como solido de altura h, con la
    mayuscula de alto cap centrada en (x, y) y apoyada en z = 0."""
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../node_modules/@fontsource/jost/files/jost-latin-400-normal.woff2")
    cu = bpy.data.curves.new("k", "FONT")
    cu.body = ch
    cu.font = bpy.data.fonts.load(path, check_existing=True)
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = 0.5
    cu.resolution_u = 10
    tmp = bpy.data.objects.new("k", cu)
    bpy.context.scene.collection.objects.link(tmp)
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    lo = [min(v.co[i] for v in me.vertices) for i in (0, 1)]
    hi = [max(v.co[i] for v in me.vertices) for i in (0, 1)]
    k = cap / (hi[1] - lo[1])
    for v in me.vertices:
        v.co = ((v.co.x - (lo[0] + hi[0]) / 2) * k + x, (v.co.y - (lo[1] + hi[1]) / 2) * k + y, (v.co.z + 0.5) * h)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if any(len(e.link_faces) != 2 for e in bm.edges):
        raise ValueError(f"la letra {ch} no es un solido cerrado")
    bm.to_mesh(me)
    bm.free()
    me.materials.clear()
    for m in mats:
        me.materials.append(mat(m))
    ob = bpy.data.objects.new("k", me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def boolean(ob, cutters, op="DIFFERENCE", material_mode="INDEX"):
    for c in cutters:
        md = ob.modifiers.new("b", "BOOLEAN")
        md.operation = op
        md.object = c
        md.solver = "EXACT"
        md.material_mode = material_mode
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.modifier_apply(modifier=md.name)
        bpy.data.objects.remove(c)
    return ob


def set_origin(ob, x, y, z=0.0):
    ob.data.transform(Matrix.Translation((-x, -y, -z)))
    ob.location = (x, y, z)
    return ob


def shade(ob, angle=32, weighted=True):
    me = ob.data
    me.shade_smooth()
    bm = bmesh.new()
    bm.from_mesh(me)
    lim = math.radians(angle)
    for e in bm.edges:
        e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < lim
    bm.to_mesh(me)
    bm.free()
    if weighted:
        # Las caras grandes mandan: planos limpios y biseles nitidos
        bpy.context.view_layer.objects.active = ob
        md = ob.modifiers.new("wn", "WEIGHTED_NORMAL")
        md.keep_sharp = True
        md.weight = 80
        bpy.ops.object.modifier_apply(modifier="wn")
    return ob


# --------------------------------------------------------------------------
# UV
# --------------------------------------------------------------------------
PLANAR = {
    # material: (radio cubierto, espejo). Las texturas del dorso se dibujan
    # tal y como se ven por detras, de ahi el espejo.
    "dial": (15.6, False),
    "date": (12.6, False),
    "bezel": (20.0, False),
    "caseback": (19.5, True),
    "bridge": (13.2, True),
    "rotor": (13.2, True),
    "perlage": (13.2, True),
}
SCALE = 0.05  # 20 mm de metal por repeticion


def uv(ob, grain="x", polar=False):
    """uv0: planar para las piezas con textura propia y en mm para el metal,
    con U siguiendo la direccion del cepillado."""
    me = ob.data
    layer = me.uv_layers.get("UVMap") or me.uv_layers.new(name="UVMap")
    off = ob.location
    for p in me.polygons:
        name = me.materials[p.material_index].name if me.materials else ""
        n = p.normal
        pl = PLANAR.get(name)
        base = math.atan2(p.center.y, p.center.x)
        for li in p.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            x, y, z = v.x + off.x, v.y + off.y, v.z + off.z
            if pl:
                r, flip = pl
                u = x / (2 * r)
                layer.data[li].uv = (0.5 - u if flip else 0.5 + u, 0.5 + y / (2 * r))
                continue
            if polar:
                r = math.hypot(v.x, v.y)
                a = math.atan2(v.y, v.x)
                a = base + (a - base + math.pi) % TAU - math.pi if r > 1e-5 else base
                w = r if abs(n.z) > 0.5 else z
                layer.data[li].uv = (a / TAU * 2, w * SCALE * 2)
                continue
            if abs(n.z) >= abs(n.x) and abs(n.z) >= abs(n.y):
                a, b = (x, y) if grain == "x" else (y, x)
            elif abs(n.x) >= abs(n.y):
                a, b = y, z
            else:
                a, b = (x, z) if grain == "x" else (z, x)
            layer.data[li].uv = (a * SCALE, b * SCALE)
    return ob


def finish(ob, angle=32, grain="x", polar=False):
    shade(ob, angle)
    uv(ob, grain, polar)
    return ob
