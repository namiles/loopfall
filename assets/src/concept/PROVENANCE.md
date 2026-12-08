# Concept sheet provenance (A15, not shipped)

- **What:** `sheet.html` shows the palette, the four gatehouse roles at 1× and 50% zoom, all island
  variants (normal and dimmed), the beacon states and the bridge tiles. It loads the live renders
  listed in `../render-meta.json`, so it always shows the current art.
- **Tool:** Blender 5.3.0 (`build_scene.py`, `render.py`), viewed in a Chromium browser.
- **Source:** the art direction in `StarterKit/SPEC.md` ("Art direction" and "Asset list (v1)").
- **Author:** Claude Code (AI coding assistant), 2026-12-07, at the project owner's request during
  `/speckit-implement`. All geometry is procedural; no external images, models or textures.
- **Review notes (2026-12-07):** first renders failed the 50% readability rule (portcullis hidden on
  the far side, gatehouses too small); fixed by turning the gate toward the camera, scaling
  gatehouses 1.8× and lightening the slate. Not yet checked with a colour-vision simulator (T072).
