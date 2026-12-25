"""Hornea la oclusion ambiental en un atlas y exporta el GLB.

Uso:  blender -b blender/seamaster.blend -P blender/bake.py -- [muestras] [px]
"""
import os
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAMPLES = int(argv[0]) if argv else 64
SIZE = int(argv[1]) if len(argv) > 1 else 4096
t0 = time.time()

scene = bpy.context.scene
objs = [o for o in scene.objects if o.type == "MESH"]
# Piezas sin oclusion propia util o con miles de islas (dientes de engranaje)
SKIP = {"crystal", "glass_back", "hand_hour", "hand_minute", "hand_second", "dial_lume", "bezel_pip", "gasket", "date_disc", "crown", "valve",
        "mv_hairspring", "mv_barrel", "mv_stem", "mv_balance", "mv_reverser_a", "mv_reverser_b", "mv_wind_pinion"} | {o.name for o in objs if o.name.endswith("_wheel")}
FINE = {o.name for o in objs if o.name.startswith("mv_")}

bake = [o for o in objs if o.name not in SKIP]
for o in objs:
    layer = o.data.uv_layers.new(name="AO")
    o.data.uv_layers.active = layer
    layer.active_render = False
    if o.name in SKIP:
        for d in layer.data:
            d.uv = (0.999, 0.999)

bpy.ops.object.select_all(action="DESELECT")
for o in bake:
    o.select_set(True)
bpy.context.view_layer.objects.active = bake[0]
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0, scale_to_bounds=False)
bpy.ops.uv.average_islands_scale()
bpy.ops.object.mode_set(mode="OBJECT")
for o in bake:  # mas resolucion para el calibre
    if o.name in FINE:
        for d in o.data.uv_layers["AO"].data:
            d.uv = d.uv * 1.7
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.select_all(action="SELECT")
bpy.ops.uv.pack_islands(shape_method="AABB", rotate=True, margin=0.0016, margin_method="FRACTION")
bpy.ops.object.mode_set(mode="OBJECT")
for o in bake:  # libera la esquina blanca
    for d in o.data.uv_layers["AO"].data:
        d.uv = d.uv * 0.992
print("uv", round(time.time() - t0, 1))

img = bpy.data.images.new("ao", SIZE, SIZE, alpha=False, float_buffer=False)
img.colorspace_settings.name = "Non-Color"
for m in bpy.data.materials:
    n = m.node_tree.nodes.new("ShaderNodeTexImage")
    n.image = img
    m.node_tree.nodes.active = n

# Cada pieza se aparta para que solo se ocluya a si misma
home = {o.name: o.location.copy() for o in objs}
for i, o in enumerate(objs):
    o.location.x += 200 * i
extra = []
row, band = bpy.data.objects["link_row"], bpy.data.objects["link_band"]
band.location = row.location  # eslabones y bandas se dan sombra entre si
band.location.y += 4.3
for o in (row, band):
    for s in (-1, 1):
        c = o.copy()
        scene.collection.objects.link(c)
        c.location.y += s * 8.6
        extra.append(c)

scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "OPTIX"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "OPTIX"
scene.cycles.device = "GPU"
scene.cycles.samples = SAMPLES
if not scene.world:
    scene.world = bpy.data.worlds.new("w")
scene.world.light_settings.distance = 3.2
bpy.ops.object.select_all(action="DESELECT")
for o in bake:
    o.select_set(True)
bpy.context.view_layer.objects.active = bake[0]
bpy.ops.object.bake(type="AO", margin=6, use_clear=True, target="IMAGE_TEXTURES")
img.filepath_raw = os.path.join(OUT, "ao.png")
img.file_format = "PNG"
img.save()
print("bake", round(time.time() - t0, 1))

for c in extra:
    bpy.data.objects.remove(c)
for o in objs:
    o.location = home[o.name]
for m in bpy.data.materials:
    for n in [n for n in m.node_tree.nodes if n.type == "TEX_IMAGE"]:
        m.node_tree.nodes.remove(n)
for o in objs:
    o.data.uv_layers.active = o.data.uv_layers["UVMap"]
    o.data.uv_layers["UVMap"].active_render = True

bpy.ops.export_scene.gltf(
    filepath=os.path.join(OUT, "watch.glb"), export_format="GLB", export_yup=False, export_apply=False,
    export_normals=True, export_tangents=False, export_animations=False, export_skins=False, export_morph=False,
    export_cameras=False, export_lights=False, export_materials="EXPORT", export_image_format="NONE")
print("glb", round(time.time() - t0, 1), os.path.getsize(os.path.join(OUT, "watch.glb")) // 1024, "KB")
