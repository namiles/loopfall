# Contract: `assets/manifest.json`

Every image the project ships, runtime or not, has one entry (C8, FR-037).

```jsonc
{
  "budget": { "pageBytes": 3670016, "runtimeArtBytes": 3145728, "sheetBytes": 512000,
              "codeDataBytes": 307200, "fontBytes": 0, "cardBytes": 1048576, "screenshotBytes": 512000 },
  "assets": [{
    "id": "gatehouse-blocked",
    "file": "assets/sprites/gatehouse-blocked.webp",
    "bytes": 18234,
    "runtime": true,                     // false for A14 card, README screenshot
    "concept": "A3 blocked port",        // which rule or world element it shows (FR-038)
    "anchor": { "x": 32, "y": 58 },
    "alt": "Gatehouse with portcullis lowered",
    "licence": "original",               // v1: only "original" is accepted (spec, OC-5)
    "provenance": {
      "tool": "Blender", "toolVersion": "4.x", "source": "assets/src/loopfall.blend#Gatehouse",
      "prompt": null, "script": "assets/src/render.py", "date": "2026-12-07", "author": "…",
      "aiAssisted": false
    }
  }]
}
```

## Checks (`tests/assets.test.js`)

1. Every file under `assets/sprites/`, `assets/icons/` and `docs/*.webp|png` has exactly one
   entry, and every entry's file exists (manifest ↔ disk).
2. `bytes` equals the file size on disk.
3. Every provenance field is present; `licence` is `original`; AI-assisted entries record the
   tool and prompt.
4. Budget lines from plan.md hold: whole page, runtime art, any sheet, code and data, fonts, card,
   screenshot.
5. No `.svg` icon contains a `<text>` element with a technical value (FR-036).

## Fallback rule (X3)

`render/sprites.js` preloads every `runtime: true` entry. If the manifest or **any** of them fails
to load, the session sets `artAvailable = false`, switches to the schematic view and shows a short
note. The game stays fully playable.
