# Loopfall sprite trim pass (task T064). Blender 5.3.0, headless:
#   blender -b --factory-startup -P assets/src/trim.py -- --repo .
# Crops every rendered sprite to its visible pixels plus a small margin and moves its anchor to
# match, in assets/src/render-meta.json. Sprite sheets are cropped by the union of their frames,
# so every frame keeps the same size. Bridge tiles and sky layers are not cropped across their
# repeat direction. Running it again changes nothing. Then: python3 assets/src/sync_manifest.py --runtime
#
# Authored with AI assistance (Claude Code).
import bpy
import json
import numpy as np
import os
import sys

MARGIN = 4  # sprite pixels (2×) kept around the visible pixels


def settings(scene):
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0
    scene.view_settings.gamma = 1
    scene.display_settings.display_device = "sRGB"
    s = scene.render.image_settings
    s.file_format = "WEBP"
    s.color_mode = "RGBA"
    s.quality = 90


def trim(scene, root, name, m):
    path = os.path.join(root, m["file"])
    im = bpy.data.images.load(path, check_existing=False)
    W, H = im.size
    px = np.empty(W * H * 4, dtype=np.float32)
    im.pixels.foreach_get(px)
    bpy.data.images.remove(im)
    img = px.reshape(H, W, 4)[::-1]          # row 0 = top
    n = m.get("frames", 1)
    fw = W // n
    seen = (img[:, :, 3] > 0.004)
    per = seen.reshape(H, n, fw).any(axis=1)  # union of frames: H × fw
    ys, xs = np.nonzero(per)
    tile = name.startswith("bridge-") or name.startswith("clouds-")
    x0, x1 = (0, fw) if tile else (max(0, xs.min() - MARGIN), min(fw, xs.max() + 1 + MARGIN))
    y0, y1 = max(0, ys.min() - MARGIN), min(H, ys.max() + 1 + MARGIN)
    # Keep even pixel edges so the 1× size and anchor stay whole or half units.
    x0, y0 = x0 - x0 % 2, y0 - y0 % 2
    x1, y1 = min(fw, x1 + x1 % 2), min(H, y1 + y1 % 2)
    if (x0, y0, x1, y1) == (0, 0, fw, H):
        return None
    out = np.concatenate([img[y0:y1, i * fw + x0:i * fw + x1] for i in range(n)], axis=1)
    h, w = out.shape[:2]
    o = bpy.data.images.new("lf_trim", width=w, height=h, alpha=True)
    o.pixels.foreach_set(out[::-1].ravel())
    o.save_render(path, scene=scene)
    bpy.data.images.remove(o)
    m["width"], m["height"] = w // n // 2, h // 2
    m["anchor"] = {"x": round(m["anchor"]["x"] - x0 / 2, 1), "y": round(m["anchor"]["y"] - y0 / 2, 1)}
    return (W, H, w, h)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    root = os.path.abspath(argv[argv.index("--repo") + 1]) if "--repo" in argv else os.getcwd()
    scene = bpy.context.scene
    settings(scene)
    meta_path = os.path.join(root, "assets", "src", "render-meta.json")
    meta = json.load(open(meta_path))
    for name, m in meta["sprites"].items():
        r = trim(scene, root, name, m)
        print(f"TRIM {name}: " + (f"{r[0]}x{r[1]} -> {r[2]}x{r[3]}" if r else "unchanged"))
    json.dump(meta, open(meta_path, "w"), indent=2)


main()
