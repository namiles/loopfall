# Loopfall sprite renderer (task T063). Blender 5.3.0.
# One fixed 2:1 dimetric orthographic camera (60° tilt, 45° turn) and one light rig for every
# asset; a fixed scale of PPU sprite pixels per Blender unit (sprites are 2× for crisp display).
# Renders each asset collection of the "Loopfall" scene alone to a transparent WebP in
# assets/sprites/, and writes anchors and sizes to assets/src/render-meta.json.
#
# Live (Blender MCP):  exec(open("<repo>/assets/src/render.py").read(), {"__name__": "__main__", "REPO": "<repo>"})
# Headless:            blender -b assets/src/loopfall.blend -P assets/src/render.py -- --repo .
#
# Authored with AI assistance (Claude Code).
import bpy
import json
import re
import numpy as np
import math
import os
import sys
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

PPU = 64            # sprite pixels per Blender unit (2×)
PAD = 0.12          # padding around each asset, in units
TILT = math.radians(60)
TURN = math.radians(45)
CLOUD_W = 24.0      # sky layer tile width in units (matches build_scene.CLOUD_TILE)


def compose(scene, paths, w, h, out_path):
    """Lay frames left to right into one sheet and save it with the scene's WebP settings."""
    sheet = np.zeros((h, w * len(paths), 4), dtype=np.float32)
    for i, p in enumerate(paths):
        im = bpy.data.images.load(p, check_existing=False)
        px = np.empty(im.size[0] * im.size[1] * 4, dtype=np.float32)
        im.pixels.foreach_get(px)
        sheet[:, i * w:(i + 1) * w] = px.reshape(im.size[1], im.size[0], 4)
        bpy.data.images.remove(im)
    out = bpy.data.images.new("lf_sheet", width=w * len(paths), height=h, alpha=True)
    out.pixels.foreach_set(sheet.ravel())
    out.save_render(out_path, scene=scene)
    bpy.data.images.remove(out)


def repo_root():
    if "REPO" in globals():
        return globals()["REPO"]
    if "--repo" in sys.argv:
        return os.path.abspath(sys.argv[sys.argv.index("--repo") + 1])
    return os.path.abspath(os.path.join(os.path.dirname(bpy.data.filepath), "..", ".."))


def setup(scene):
    for engine in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
        try:
            scene.render.engine = engine
            break
        except TypeError:
            continue
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.render.resolution_percentage = 100
    img = scene.render.image_settings
    img.file_format = "WEBP"
    img.color_mode = "RGBA"
    img.quality = 90

    rig = bpy.data.collections.get("Rig") or bpy.data.collections.new("Rig")
    if rig.name not in scene.collection.children:
        scene.collection.children.link(rig)
    cam_data = bpy.data.cameras.get("LF_Camera") or bpy.data.cameras.new("LF_Camera")
    cam_data.type = "ORTHO"
    cam = bpy.data.objects.get("LF_Camera") or bpy.data.objects.new("LF_Camera", cam_data)
    if cam.name not in rig.objects:
        rig.objects.link(cam)
    scene.camera = cam

    sun_data = bpy.data.lights.get("LF_Sun") or bpy.data.lights.new("LF_Sun", "SUN")
    sun_data.energy = 3.2
    sun_data.color = (1.0, 0.93, 0.82)       # warm key light from the upper left
    sun_data.angle = math.radians(8)
    sun = bpy.data.objects.get("LF_Sun") or bpy.data.objects.new("LF_Sun", sun_data)
    if sun.name not in rig.objects:
        rig.objects.link(sun)
    sun.rotation_euler = (math.radians(50), math.radians(-20), math.radians(-30))

    fill_data = bpy.data.lights.get("LF_Fill") or bpy.data.lights.new("LF_Fill", "SUN")
    fill_data.energy = 0.45
    fill_data.color = (0.72, 0.70, 1.0)      # cool lilac sky fill from the other side
    fill = bpy.data.objects.get("LF_Fill") or bpy.data.objects.new("LF_Fill", fill_data)
    if fill.name not in rig.objects:
        rig.objects.link(fill)
    fill.rotation_euler = (math.radians(60), math.radians(25), math.radians(150))

    world = scene.world or bpy.data.worlds.new("LF_World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.60, 0.56, 0.62, 1.0)
    bg.inputs["Strength"].default_value = 0.45
    return cam


def bounds(objs):
    pts = []
    for ob in objs:
        if ob.type != "MESH":
            continue
        if ob.hide_render:
            continue
        pts += [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    return pts


FRONT = Matrix.Rotation(math.radians(90), 3, "X")   # camera looking along +y (for the sky layers)


def frame(scene, cam, objs, top_down=False, tile_x=None, front=False):
    """Point the camera at the objects; return pixel size and the pixel position of the origin."""
    rot = FRONT if front else Matrix.Identity(3) if top_down else (Matrix.Rotation(TURN, 3, "Z") @ Matrix.Rotation(TILT, 3, "X"))
    scene.view_layers[0].update()   # objects built in this session need current world matrices
    pts = bounds(objs)
    inv = rot.transposed()
    local = [inv @ p for p in pts]
    xs = [p.x for p in local]
    ys = [p.y for p in local]
    if tile_x is not None:
        x0, x1 = -tile_x / 2, tile_x / 2          # exact tile width so the segment repeats seamlessly
    else:
        x0, x1 = min(xs) - PAD, max(xs) + PAD
    y0, y1 = min(ys) - PAD, max(ys) + PAD
    w, h = x1 - x0, y1 - y0
    centre_local = Vector(((x0 + x1) / 2, (y0 + y1) / 2, 50.0))
    cam.matrix_world = Matrix.Translation(rot @ centre_local) @ rot.to_4x4()
    cam.data.ortho_scale = max(w, h)
    scene.render.resolution_x = max(2, round(w * PPU))
    scene.render.resolution_y = max(2, round(h * PPU))
    bpy.context.view_layer.update()
    o = world_to_camera_view(scene, cam, Vector((0, 0, 0)))
    anchor = {"x": round(o.x * scene.render.resolution_x / 2, 1), "y": round((1 - o.y) * scene.render.resolution_y / 2, 1)}
    return scene.render.resolution_x, scene.render.resolution_y, anchor


def render_all(only=None):
    scene = bpy.data.scenes["Loopfall"]
    if bpy.context.window:
        bpy.context.window.scene = scene
    cam = setup(scene)
    root = repo_root()
    out_dir = os.path.join(root, "assets", "sprites")
    os.makedirs(out_dir, exist_ok=True)
    layer = scene.view_layers[0].layer_collection
    assets = [c for c in scene.collection.children if c.name.startswith("A")]
    # Collections named <asset>_f<n> are frames of one sprite sheet.
    groups = {}
    for c in assets:
        m = re.match(r"^(.*)_f(\d+)$", c.name)
        key = m.group(1) if m else c.name
        groups.setdefault(key, []).append(c)
    meta = {}
    for key, colls in groups.items():
        if only and not any(key.startswith(p) for p in only):
            continue
        colls.sort(key=lambda c: int(re.search(r"(\d+)$", c.name).group(1)) if re.search(r"_f\d+$", c.name) else 0)
        name = key.split("_", 1)[1].replace("_", "-")
        bridge = key.startswith("A4_")
        sky = key.startswith("A9_")
        objs = [o for c in colls for o in c.objects]
        for lc in layer.children:
            lc.exclude = lc.name not in [c.name for c in colls] + ["Rig"]
        w, h, anchor = frame(scene, cam, objs, top_down=bridge, tile_x=1.0 if bridge else (CLOUD_W if sky else None), front=sky)
        path = os.path.join(out_dir, f"{name}.webp")
        entry = {"collection": key, "file": f"assets/sprites/{name}.webp", "width": w // 2, "height": h // 2, "anchor": anchor}
        if len(colls) == 1 and not re.search(r"_f\d+$", colls[0].name):
            scene.render.filepath = path
            bpy.ops.render.render(write_still=True)
        else:
            frames = []
            for i, c in enumerate(colls):
                for lc in layer.children:
                    lc.exclude = lc.name not in (c.name, "Rig")
                tmp = os.path.join(bpy.app.tempdir, f"lf_{name}_{i}.png")
                scene.render.image_settings.file_format = "PNG"
                scene.render.filepath = tmp
                bpy.ops.render.render(write_still=True)
                frames.append(tmp)
            scene.render.image_settings.file_format = "WEBP"
            compose(scene, frames, w, h, path)
            entry["frames"] = len(frames)
        meta[name] = entry
    for lc in layer.children:
        lc.exclude = False
    meta_path = os.path.join(root, "assets", "src", "render-meta.json")
    sprites = json.load(open(meta_path)).get("sprites", {}) if os.path.exists(meta_path) else {}
    sprites.update(meta)
    json.dump({"blender": bpy.app.version_string, "ppu": PPU, "sprites": dict(sorted(sprites.items()))}, open(meta_path, "w"), indent=2)
    return meta


if __name__ == "__main__":
    render_all()
