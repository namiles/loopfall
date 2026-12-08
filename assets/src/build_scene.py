# Loopfall asset scene builder (tasks T062).
# Builds every 3D asset procedurally into a scene named "Loopfall", one collection per asset
# state, with shared role-colour materials. Deterministic: a fixed random seed per asset.
#
# Run inside Blender (Blender 5.3 used), either live through the Blender MCP add-on:
#     exec(open("<repo>/assets/src/build_scene.py").read())
# or headless:
#     blender -b -P assets/src/build_scene.py -- --save assets/src/loopfall.blend
#
# Authored with AI assistance (Claude Code) from the art direction in StarterKit/SPEC.md.
import bpy
import bmesh
import math
import random
import sys

SCENE = "Loopfall"

# Palette (linear-ish sRGB values chosen by eye against the spec's art direction).
PALETTE = {
    "stone": (0.62, 0.55, 0.46),
    "stone_dark": (0.36, 0.31, 0.27),
    "moss": (0.33, 0.47, 0.24),
    "moss_light": (0.47, 0.60, 0.32),
    "wood": (0.42, 0.28, 0.16),
    "rope": (0.70, 0.60, 0.42),
    "roof": (0.38, 0.30, 0.52),
    "gold": (0.95, 0.70, 0.18),    # root beacon
    "amber": (1.00, 0.48, 0.05),   # root-port lantern
    "teal": (0.00, 0.55, 0.50),    # designated pennant
    "slate": (0.62, 0.68, 0.76),   # blocked portcullis (light enough to read against the dark arch)
    "iron": (0.15, 0.16, 0.18),
    "leaf": (0.20, 0.40, 0.22),
}


def srgb_to_linear(c):
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def material(name, rgb, emission=0.0, roughness=0.8, desaturate=False):
    full = "LF_" + name + ("_dim" if desaturate else "") + (f"_e{emission:g}" if emission else "")
    m = bpy.data.materials.get(full) or bpy.data.materials.new(full)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    col = rgb
    if desaturate:
        grey = sum(col) / 3
        col = tuple(0.35 * c + 0.65 * grey * 0.75 for c in col)
    lin = srgb_to_linear(col) + (1.0,)
    bsdf.inputs["Base Color"].default_value = lin
    bsdf.inputs["Roughness"].default_value = roughness
    if emission > 0 and not desaturate:
        bsdf.inputs["Emission Color"].default_value = lin
        bsdf.inputs["Emission Strength"].default_value = emission
    return m


def fresh_scene():
    if SCENE in bpy.data.scenes:
        old = bpy.data.scenes[SCENE]
        for coll in list(old.collection.children_recursive):
            for ob in list(coll.objects):
                bpy.data.objects.remove(ob, do_unlink=True)
            bpy.data.collections.remove(coll)
        bpy.data.scenes.remove(old)
    sc = bpy.data.scenes.new(SCENE)
    if bpy.context.window:
        bpy.context.window.scene = sc
    return sc


def collection(scene, name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c


def link(ob, coll):
    for c in list(ob.users_collection):
        c.objects.unlink(ob)
    coll.objects.link(ob)
    return ob


def mesh_object(name, bm, mat, coll):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = False
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def jitter(bm, rng, amount, z_amount=None, keep_top=None):
    for v in bm.verts:
        if keep_top is not None and v.co.z >= keep_top - 1e-4:
            v.co.x += rng.uniform(-amount, amount) * 0.5
            v.co.y += rng.uniform(-amount, amount) * 0.5
            continue
        v.co.x += rng.uniform(-amount, amount)
        v.co.y += rng.uniform(-amount, amount)
        v.co.z += rng.uniform(-(z_amount or amount), (z_amount or amount))


def cone(rng, r_top, r_bottom, depth, segs, z_top, sx=1.0, sy=1.0, rings=3, wobble=0.18):
    """A faceted rock cone whose top face is at z_top (pointing down)."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r_bottom, radius2=r_top, depth=depth)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 1e-4], cuts=rings - 1)
    for v in bm.verts:
        v.co.z += z_top - depth / 2
        v.co.x *= sx
        v.co.y *= sy
    jitter(bm, rng, wobble, wobble * 0.6, keep_top=z_top)
    return bm


# ---------------------------------------------------------------- A1 island
ISLAND_SHAPES = {
    # name: (x scale, y scale, segments, seed)
    "round": (1.0, 1.0, 9, 11),
    "long": (1.25, 0.82, 10, 23),
    "craggy": (1.05, 0.95, 7, 37),
}
ISLAND_SIZES = {"large": 1.0, "small": 0.78}


def build_island(coll, shape, size, dim):
    sx, sy, segs, seed = ISLAND_SHAPES[shape]
    k = ISLAND_SIZES[size]
    rng = random.Random(seed)
    stone = material("stone", PALETTE["stone"], desaturate=dim)
    stone_dark = material("stone_dark", PALETTE["stone_dark"], desaturate=dim)
    moss = material("moss", PALETTE["moss"], desaturate=dim)
    leaf = material("leaf", PALETTE["leaf"], desaturate=dim)
    wood = material("wood", PALETTE["wood"], desaturate=dim)

    r = 1.55 * k
    # Rock body: an inverted faceted cone, plus a smaller hanging spur.
    body = mesh_object(f"{coll.name}_rock", cone(rng, r, 0.18 * k, 1.9 * k, segs, 0.0, sx, sy), stone, coll)
    spur = mesh_object(
        f"{coll.name}_spur",
        cone(rng, 0.5 * k, 0.06 * k, 0.9 * k, 6, -1.0 * k, 1, 1, rings=2, wobble=0.08),
        stone_dark,
        coll,
    )
    spur.location = (0.35 * k * sx, -0.25 * k * sy, 0)
    # Moss cap: a thin slab slightly larger than the rock top.
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r * 1.04, radius2=r * 0.98, depth=0.22 * k)
    for v in bm.verts:
        v.co.z += 0.11 * k
        v.co.x *= sx
        v.co.y *= sy
    jitter(bm, rng, 0.06 * k, 0.03 * k)
    mesh_object(f"{coll.name}_moss", bm, moss, coll)
    # Two small trees toward the back (+y, away from the camera) so gatehouses at the rim stay visible.
    for i, (tx, ty, th) in enumerate([(-0.45, 0.55, 0.75), (0.15, 0.75, 0.55)]):
        trunk = bmesh.new()
        bmesh.ops.create_cone(trunk, cap_ends=True, segments=5, radius1=0.06 * k, radius2=0.05 * k, depth=0.25 * k)
        for v in trunk.verts:
            v.co.z += 0.22 * k + 0.125 * k
        t = mesh_object(f"{coll.name}_trunk{i}", trunk, wood, coll)
        t.location = (tx * k * sx, ty * k * sy, 0)
        crown = bmesh.new()
        bmesh.ops.create_cone(crown, cap_ends=True, segments=6, radius1=0.28 * k * th / 0.75, radius2=0.0, depth=th * k)
        for v in crown.verts:
            v.co.z += 0.45 * k + th * k / 2
        jitter(crown, rng, 0.03 * k)
        c = mesh_object(f"{coll.name}_tree{i}", crown, leaf, coll)
        c.location = t.location


# ---------------------------------------------------------------- A2 beacon and crown
def build_beacon(coll, ignite):
    gold = material("gold", PALETTE["gold"], emission=1.6 if ignite else 0.2, roughness=0.35)
    stone = material("stone", PALETTE["stone"])
    rng = random.Random(5)
    # Plinth
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.26, radius2=0.2, depth=0.5)
    for v in bm.verts:
        v.co.z += 0.25
    mesh_object(f"{coll.name}_plinth", bm, stone, coll)
    # Beacon crystal
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=6, radius1=0.16, radius2=0.0, depth=0.4)
    for v in bm.verts:
        v.co.z += 0.5 + 0.2 + 0.18
    bm2 = bmesh.new()
    bmesh.ops.create_cone(bm2, cap_ends=False, segments=6, radius1=0.16, radius2=0.0, depth=0.25)
    for v in bm2.verts:
        v.co.z = 0.5 + 0.18 - (v.co.z + 0.125) + 0.0
    mesh_object(f"{coll.name}_crystal", bm, gold, coll)
    mesh_object(f"{coll.name}_crystal_base", bm2, gold, coll)
    # Crown floating above: a ring with five points.
    bm = bmesh.new()
    pts = 5
    ring_r, h, spike = 0.24, 0.09, 0.15
    base_z = 1.28
    verts_bottom, verts_top = [], []
    n = pts * 2
    for i in range(n):
        a = 2 * math.pi * i / n
        verts_bottom.append(bm.verts.new((ring_r * math.cos(a), ring_r * math.sin(a), base_z)))
        top = base_z + h + (spike if i % 2 == 0 else 0)
        verts_top.append(bm.verts.new((ring_r * math.cos(a), ring_r * math.sin(a), top)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((verts_bottom[i], verts_bottom[j], verts_top[j], verts_top[i]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.035)
    mesh_object(f"{coll.name}_crown", bm, gold, coll)
    if ignite:
        light = bpy.data.lights.new(f"{coll.name}_glow", "POINT")
        light.energy = 30
        light.color = PALETTE["gold"]
        lo = bpy.data.objects.new(f"{coll.name}_glow", light)
        lo.location = (0, 0, 0.95)
        coll.objects.link(lo)


# ---------------------------------------------------------------- A3 gatehouse
def build_gatehouse(coll, role):
    """A small stone gate tower. The arch faces -x (toward the bridge). Mirror for the other side."""
    stone = material("stone", PALETTE["stone"])
    roof = material("roof", PALETTE["roof"])
    wood = material("wood", PALETTE["wood"])
    dark = material("arch_dark", (0.08, 0.07, 0.09))
    # Two pillars and a lintel
    for y in (-0.25, 0.25):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co.x *= 0.24
            v.co.y *= 0.14
            v.co.z = (v.co.z + 0.5) * 0.62
            v.co.y += y
        mesh_object(f"{coll.name}_pillar{'L' if y < 0 else 'R'}", bm, stone, coll)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= 0.28
        v.co.y *= 0.62
        v.co.z = 0.62 + (v.co.z + 0.5) * 0.18
    mesh_object(f"{coll.name}_lintel", bm, stone, coll)
    # Dark archway back wall so the opening reads as a gate
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x = v.co.x * 0.03 - 0.05     # just behind the front face so the doorway reads dark
        v.co.y *= 0.38
        v.co.z = (v.co.z + 0.5) * 0.62
    mesh_object(f"{coll.name}_arch", bm, dark, coll)
    # Pyramid roof
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=0.48, radius2=0.0, depth=0.36)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=__import__("mathutils").Matrix.Rotation(math.pi / 4, 3, "Z"))
    for v in bm.verts:
        v.co.x *= 0.62
        v.co.z += 0.8 + 0.18
    mesh_object(f"{coll.name}_roof", bm, roof, coll)

    if role == "lantern":
        amber = material("amber", PALETTE["amber"], emission=2.2, roughness=0.3)
        iron = material("iron", PALETTE["iron"])
        # A large glowing diamond lantern on the roof's tip: it reads against the sky at 50% zoom
        # and echoes the schematic's diamond (T072).
        bm = bmesh.new()
        for sign in (1, -1):
            cone = bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=0.2, radius2=0.0, depth=0.26)
            for v in cone["verts"]:
                v.co.z = 1.46 + sign * (v.co.z + 0.13)
        mesh_object(f"{coll.name}_lantern", bm, amber, coll)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=0.025, radius2=0.025, depth=0.12)
        for v in bm.verts:
            v.co.z += 1.2
        mesh_object(f"{coll.name}_lantern_post", bm, iron, coll)
        light = bpy.data.lights.new(f"{coll.name}_glow", "POINT")
        light.energy = 40
        light.color = PALETTE["amber"]
        lo = bpy.data.objects.new(f"{coll.name}_glow", light)
        lo.location = (-0.35, 0, 1.46)
        coll.objects.link(lo)
    elif role == "pennant":
        teal = material("teal", PALETTE["teal"], roughness=0.6)
        # Pole on the roof with a large swallow-tailed flag
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=0.02, radius2=0.02, depth=0.62)
        for v in bm.verts:
            v.co.z += 1.0 + 0.31
        mesh_object(f"{coll.name}_pole", bm, wood, coll)
        bm = bmesh.new()
        z0, z1, L = 1.2, 1.64, 0.8   # large flag: reads at 50% zoom (T072)
        a = bm.verts.new((0, 0, z1))
        b = bm.verts.new((-L, 0.0, z1 - 0.02))
        c = bm.verts.new((-L * 0.7, 0.0, (z0 + z1) / 2))
        d = bm.verts.new((-L, 0.0, z0 + 0.02))
        e = bm.verts.new((0, 0, z0))
        bm.faces.new((a, b, c, e))
        bm.faces.new((c, d, e))
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.03)
        mesh_object(f"{coll.name}_flag", bm, teal, coll)
    elif role == "portcullis":
        slate = material("portcullis", (0.86, 0.88, 0.93), roughness=0.5)
        # Pale iron grid over the dark arch: high contrast so "closed" reads at 50% zoom (T072)
        for i in range(2):
            y = -0.075 + i * 0.15
            bm = bmesh.new()
            bmesh.ops.create_cube(bm, size=1.0)
            for v in bm.verts:
                v.co.x = v.co.x * 0.06 - 0.14
                v.co.y = v.co.y * 0.05 + y
                v.co.z = (v.co.z + 0.5) * 0.62
            mesh_object(f"{coll.name}_bar{i}", bm, slate, coll)
        for z in (0.2, 0.42):
            bm = bmesh.new()
            bmesh.ops.create_cube(bm, size=1.0)
            for v in bm.verts:
                v.co.x = v.co.x * 0.06 - 0.14
                v.co.y *= 0.36
                v.co.z = v.co.z * 0.045 + z
            mesh_object(f"{coll.name}_rail{z}", bm, slate, coll)


GATE_SCALE = 1.8


def face_camera(coll):
    """Gatehouses are modelled with the gate facing -x; turn them to face +x (front right in the
    dimetric view) and scale them so roles read at 50% zoom. Mirror the sprite for left-facing gates."""
    from mathutils import Matrix
    m = Matrix.Rotation(math.pi, 4, "Z") @ Matrix.Scale(GATE_SCALE, 4)
    for ob in coll.objects:
        if ob.type == "MESH":
            ob.data.transform(m)
        else:
            ob.location = m @ ob.location


# ---------------------------------------------------------------- A4 rope bridge tile
def build_bridge(coll, state):
    """One plank-and-rope segment along +x, 1 unit long. Rendered top-down as a repeating tile."""
    wood = material("wood", PALETTE["wood"], desaturate=(state == "idle"))
    rope = material("rope", PALETTE["rope"], emission=1.5 if state == "forwarding" else 0.0)
    rng = random.Random(77)
    for i in range(4):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        tilt = rng.uniform(-0.04, 0.04) if state != "snapping" else rng.uniform(-0.25, 0.25)
        for v in bm.verts:
            v.co.x = v.co.x * 0.2 + (-0.375 + i * 0.25)
            v.co.y *= 0.5
            v.co.z *= 0.04
        ob = mesh_object(f"{coll.name}_plank{i}", bm, wood, coll)
        ob.rotation_euler = (0, 0, tilt)
        if state == "snapping" and i == 2:
            ob.location = (0.06, 0.08, -0.15)
            ob.rotation_euler = (0.5, 0.2, 0.4)
    for y in (-0.3, 0.3):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.035, radius2=0.035, depth=1.0)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=__import__("mathutils").Matrix.Rotation(math.pi / 2, 3, "Y"))
        for v in bm.verts:
            v.co.y += y
            v.co.z += 0.04
        if state == "snapping" and y > 0:
            for v in bm.verts:
                if v.co.x > 0.15:
                    v.co.z -= (v.co.x - 0.15) * 0.6
        mesh_object(f"{coll.name}_rope{'L' if y < 0 else 'R'}", bm, rope, coll)


# ---------------------------------------------------------------- A6 messenger bird (BPDU)
BIRD_WINGS = [55, 30, 0, -30, -10, 30]   # wing angle per flight frame (degrees, 0 = level)


def build_bird(coll, wing_deg, perched=False):
    """A small low-poly messenger bird facing +x (front right in the dimetric view)."""
    from mathutils import Matrix
    body_m = material("bird", (0.96, 0.94, 0.89))
    tip_m = material("bird_tip", (0.42, 0.47, 0.80))
    beak_m = material("beak", (0.93, 0.80, 0.45))
    # Body: a six-sided spindle along x
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.12, radius2=0.04, depth=0.42)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-math.pi / 2, 3, "Y"))
    mesh_object(f"{coll.name}_body", bm, body_m, coll)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.09)
    for v in bm.verts:
        v.co.x += 0.2
        v.co.z += 0.06
    mesh_object(f"{coll.name}_head", bm, body_m, coll)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=0.035, radius2=0.0, depth=0.09)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "Y"))
    for v in bm.verts:
        v.co.x += 0.32
        v.co.z += 0.05
    mesh_object(f"{coll.name}_beak", bm, beak_m, coll)
    # Tail fan
    bm = bmesh.new()
    a = bm.verts.new((-0.18, 0, 0.0))
    b = bm.verts.new((-0.36, -0.1, 0.04))
    c = bm.verts.new((-0.36, 0.1, 0.04))
    bm.faces.new((a, b, c))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.02)
    mesh_object(f"{coll.name}_tail", bm, tip_m, coll)
    # Wings: hinged at the body's sides, rotated about x
    span = 0.22 if perched else 0.5
    for side in (-1, 1):
        bm = bmesh.new()
        root_a = bm.verts.new((0.1, side * 0.06, 0.03))
        root_b = bm.verts.new((-0.12, side * 0.06, 0.03))
        tip = bm.verts.new((-0.1, side * (0.06 + span), 0.03))
        bm.faces.new((root_a, root_b, tip) if side > 0 else (root_b, root_a, tip))
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.02)
        angle = math.radians(-70 if perched else wing_deg) * side
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, side * 0.06, 0.03), matrix=Matrix.Rotation(angle, 3, "X"))
        ob = mesh_object(f"{coll.name}_wing{'L' if side < 0 else 'R'}", bm, body_m, coll)
        # Blue-violet wing tips
        tbm = bmesh.new()
        t0 = tbm.verts.new((-0.04, side * (0.06 + span * 0.7), 0.035))
        t1 = tbm.verts.new((-0.13, side * (0.06 + span * 0.62), 0.035))
        t2 = tbm.verts.new((-0.1, side * (0.06 + span), 0.035))
        tbm.faces.new((t0, t1, t2) if side > 0 else (t1, t0, t2))
        bmesh.ops.solidify(tbm, geom=tbm.faces[:], thickness=0.025)
        bmesh.ops.rotate(tbm, verts=tbm.verts, cent=(0, side * 0.06, 0.03), matrix=Matrix.Rotation(angle, 3, "X"))
        mesh_object(f"{coll.name}_tip{'L' if side < 0 else 'R'}", tbm, tip_m, coll)
    if perched:
        # Tilt up slightly as if sitting, with two short legs
        for ob in coll.objects:
            ob.data.transform(Matrix.Rotation(math.radians(-12), 4, "Y"))
        for y in (-0.04, 0.04):
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=0.012, radius2=0.012, depth=0.1)
            for v in bm.verts:
                v.co.y += y
                v.co.z -= 0.13
            mesh_object(f"{coll.name}_leg{y}", bm, beak_m, coll)


# ---------------------------------------------------------------- A8 island crumble
CRUMBLE_FRAMES = 6


def build_crumble(coll, frame):
    """The round island breaking apart: pieces drift down and tumble a little more each frame."""
    build_island(coll, "round", "large", dim=(frame >= 3))
    rng = random.Random(91)
    t = frame / (CRUMBLE_FRAMES - 1)
    for i, ob in enumerate(sorted(coll.objects, key=lambda o: o.name)):
        drop = (0.25 + rng.uniform(0, 0.6)) * (t ** 1.6) * 3.0
        ob.location.z -= drop
        ob.location.x += rng.uniform(-0.6, 0.6) * t
        ob.location.y += rng.uniform(-0.6, 0.6) * t
        ob.rotation_euler = (rng.uniform(-0.6, 0.6) * t, rng.uniform(-0.6, 0.6) * t, rng.uniform(-0.3, 0.3) * t)
    stone = material("stone", PALETTE["stone"], desaturate=(frame >= 3))
    for k in range(7):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=rng.uniform(0.12, 0.25))
        jitter(bm, rng, 0.04)
        ob = mesh_object(f"{coll.name}_chunk{k}", bm, stone, coll)
        a = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(0.4, 1.4)
        ob.location = (r * math.cos(a), r * math.sin(a), -0.6 - (rng.uniform(0.2, 1.0) + 2.6 * t) * t)
        ob.hide_render = frame == 0


# ---------------------------------------------------------------- A9 sky cloud layers
CLOUD_TILE = {"mid": 24.0, "near": 24.0}


def build_clouds(coll, layer):
    """A horizontally tileable strip of low-poly clouds, seen from the front (-y)."""
    W = CLOUD_TILE[layer]
    rng = random.Random(301 if layer == "mid" else 302)
    if layer == "mid":
        m = material("cloud_mid", (0.84, 0.80, 0.96), emission=0.35, roughness=1.0)
        count, size, z = 4, (0.45, 0.95), (0.0, 1.8)
    else:
        m = material("cloud_near", (0.97, 0.95, 1.0), emission=0.5, roughness=1.0)
        count, size, z = 3, (0.35, 0.7), (0.0, 0.9)
    for i in range(count):
        cx = -W / 2 + (i + rng.uniform(0.15, 0.85)) * W / count
        cz = rng.uniform(*z)
        puffs = []
        for j in range(rng.randint(3, 5)):
            r = rng.uniform(*size) * (1.0 if j else 1.35)
            puffs.append((cx + rng.uniform(-1.3, 1.3) * size[1] * 1.6, rng.uniform(-0.5, 0.5), cz + rng.uniform(-0.1, 0.35) * size[1], r))
        for k, (x, y, zz, r) in enumerate(puffs):
            for shift in (-W, 0.0, W):           # copies across the edges so the strip tiles seamlessly
                if shift and abs(x + shift) > W / 2 + r:
                    continue
                bm = bmesh.new()
                bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
                for v in bm.verts:
                    v.co.z *= 0.62               # flatter puffs
                jitter(bm, rng, 0.05 * r)
                ob = mesh_object(f"{coll.name}_c{i}_{k}_{int(shift)}", bm, m, coll)
                ob.location = (x + shift, y, zz)


def build_all():
    sc = fresh_scene()
    for shape in ISLAND_SHAPES:
        for size in ISLAND_SIZES:
            for dim in (False, True):
                build_island(collection(sc, f"A1_island_{shape}_{size}{'_dim' if dim else ''}"), shape, size, dim)
    for ignite in (False, True):
        build_beacon(collection(sc, f"A2_beacon_{'ignite' if ignite else 'idle'}"), ignite)
    for role in ("neutral", "lantern", "pennant", "portcullis"):
        c = collection(sc, f"A3_gatehouse_{role}")
        build_gatehouse(c, role)
        face_camera(c)
    for state in ("forwarding", "idle", "snapping"):
        build_bridge(collection(sc, f"A4_bridge_{state}"), state)
    for i, wing in enumerate(BIRD_WINGS):
        build_bird(collection(sc, f"A6_bird-flight_f{i}"), wing)
    build_bird(collection(sc, "A6_bird_perched"), 0, perched=True)
    for f in range(CRUMBLE_FRAMES):
        build_crumble(collection(sc, f"A8_crumble_f{f}"), f)
    for layer in CLOUD_TILE:
        build_clouds(collection(sc, f"A9_clouds_{layer}"), layer)
    return sc


if __name__ == "__main__":
    scene = build_all()
    if "--save" in sys.argv:
        bpy.ops.wm.save_as_mainfile(filepath=sys.argv[sys.argv.index("--save") + 1])
