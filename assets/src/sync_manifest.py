"""Add or refresh assets/manifest.json entries for every rendered sprite in assets/src/render-meta.json.

Run from the repository root after render.py:  python3 assets/src/sync_manifest.py [--runtime]
Sprites stay runtime: false until the illustrated board (task T069) uses them; pass --runtime then.
"""
import json
import os
import sys
from datetime import date

CONCEPT = {
    "island": ("A1 floating island = switch (bridge)", "Floating island of warm stone with a moss top and two small trees"),
    "beacon-idle": ("A2 root beacon and crown = root bridge (idle)", "Gold beacon crystal on a stone plinth beneath a floating crown"),
    "beacon-ignite": ("A2 root beacon and crown = root bridge (crowning)", "Glowing gold beacon crystal beneath a floating crown"),
    "gatehouse-neutral": ("A3 gatehouse = port, no role set", "Stone gatehouse with an open dark doorway"),
    "gatehouse-lantern": ("A3 gatehouse with amber lantern = root port (the way home)", "Stone gatehouse with an amber lantern hanging toward its bridge"),
    "gatehouse-pennant": ("A3 gatehouse with teal pennant = designated port", "Stone gatehouse with a teal pennant flying from its roof"),
    "gatehouse-portcullis": ("A3 gatehouse with portcullis down = blocked (alternate) port", "Stone gatehouse with its slate portcullis lowered"),
    "bridge-forwarding": ("A4 rope bridge = link, forwarding", "Tile of wooden planks with glowing ropes"),
    "bridge-idle": ("A4 rope bridge = link, no tree yet", "Tile of greyed wooden planks with ropes"),
    "bridge-snapping": ("A4 rope bridge = link, failed", "Tile of wooden planks with a broken plank and a sagging rope"),
    "bird-flight": ("A6 messenger bird = BPDU (flight cycle sheet)", "Six-frame flight cycle of a small white messenger bird with blue wing tips"),
    "bird-perched": ("A6 messenger bird = BPDU still heard at a blocked port", "Small white messenger bird perched with folded wings"),
    "crumble": ("A8 island fall = bridge (switch) failure, Level 4", "Six-frame sequence of a floating island breaking apart and falling"),
    "clouds-mid": ("A9 sky backdrop, mid cloud layer (tiles horizontally)", "Band of soft lilac low-poly clouds"),
    "clouds-near": ("A9 sky backdrop, near wisp layer (tiles horizontally)", "Thin white low-poly cloud wisps"),
}


def describe(name):
    for key, (concept, alt) in CONCEPT.items():
        if name.startswith(key):
            if key == "island":
                shape, size = name.split("-")[1:3]
                dim = name.endswith("-dim")
                return (concept + (" (dimmed: unreachable)" if dim else ""),
                        f"{alt}, {shape} shape, {size}{', greyed out' if dim else ''}")
            return concept, alt
    raise KeyError(name)


def main():
    runtime = "--runtime" in sys.argv
    meta = json.load(open("assets/src/render-meta.json"))
    manifest = json.load(open("assets/manifest.json"))
    by_file = {a["file"]: a for a in manifest["assets"]}
    for name, m in meta["sprites"].items():
        concept, alt = describe(name)
        entry = by_file.get(m["file"]) or {}
        entry.update({
            "id": name,
            "file": m["file"],
            "bytes": os.path.getsize(m["file"]),
            "runtime": runtime,
            "concept": concept,
            "anchor": m["anchor"],
            "size": {"width": m["width"], "height": m["height"]},
            **({"frames": m["frames"]} if m.get("frames") else {}),
            "alt": alt,
            "licence": "original",
            "provenance": {
                "tool": "Blender",
                "toolVersion": meta["blender"],
                "source": f"assets/src/loopfall.blend#{m['collection']}",
                "prompt": "Procedural model written by an AI coding assistant (Claude Code) from the StarterKit/SPEC.md art direction; reviewed by eye in a concept sheet (assets/src/concept/sheet.html).",
                "script": "assets/src/build_scene.py + assets/src/render.py",
                "date": entry.get("provenance", {}).get("date") or date.today().isoformat(),
                "author": "Claude Code (AI coding assistant)",
                "aiAssisted": True,
            },
        })
        if m["file"] not in by_file:
            manifest["assets"].append(entry)
            by_file[m["file"]] = entry
    json.dump(manifest, open("assets/manifest.json", "w"), indent=2)
    print(f"{len(meta['sprites'])} sprites synced (runtime={runtime})")


main()
