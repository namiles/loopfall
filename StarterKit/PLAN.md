# Loopfall · Implementation plan

## Build target

Implement the clarified specification for Loopfall. First deliver **one complete round** (Level 3 Round 1, "The Triangle"), using the schematic view, with correct grading, explanatory feedback, retry and advance. Then add the curriculum, then the illustrated archipelago and its assets, using the same engine throughout.

**Hardest behaviour to get right:** the full election tie-break chain:
- root port: root path cost → sender Bridge ID → sender Port ID → local Port ID
- designated port: root path cost → Bridge ID → Port ID

It must be applied identically in the evaluator, the explanations and the consequence analysis (loops and dark islands).

**First evidence we'll check:** the spec's Triangle case (AC2/AC3), then the parallel-bridge boundary (3-2), which is the case most likely to be implemented wrongly.

## Stack and serving

- Semantic HTML, CSS and native JavaScript modules. No framework, bundler, backend or runtime model.
- **Rendering: an SVG board with pre-rendered sprites.** The board is one `<svg>` that holds:
  - `<image>` sprites for islands, gatehouses, bridges and effects
  - live `<text>` for every technical value
  - real focusable controls placed over islands and gates

  Isometric art comes from Blender renders, so the browser needs no 3D library. This keeps labels sharp, keeps the game accessible and light, and makes the schematic fallback the same SVG with the sprites hidden.
  - *Rejected for v1:* Three.js and a real-time 3D scene. It's heavier, needs a separate accessible view anyway, and adds a dependency to pin. It can be revisited as a stretch goal with a recorded version and loading strategy.
- `data/levels.json` holds authored content and is loaded over HTTP using a relative URL. `assets/manifest.json` describes sprites and their provenance.
- Session state is in memory; reloading starts a fresh session. No persistence in v1.
- Static hosting, including a repository subpath such as GitHub Pages. Use relative asset paths and filenames with the correct case.

Preview from the repository root after implementation creates `index.html`:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open **http://127.0.0.1:8000**. On Windows, use `py` in place of `python3`. Native modules and JSON fetching need a web server; opening the HTML with `file://` is not supported.

Engine tests also run without a browser:

```sh
node --test tests/
```

## Proposed files and responsibilities

```text
index.html                  Page shell, title screen, module entry point
style.css                   Layout, role colours and shapes, focus, reduced motion
main.js                     Load → validate → start; loading and error screens
engine/
  bridgeid.js               Parse and compare Bridge IDs (priority + 48-bit MAC) and Port IDs
  election.js               Pure STP election: root, root path costs, port roles, tie-break trace
  consequences.js           Pure analysis of a player's tree: forwarding loops, unreachable bridges
  evaluate.js               Compare an answer with the election → status, reasonCode, evidence
  content.js                Validate levels.json (IDs, uniqueness, costs, connectivity, ambiguity)
  state.js                  Session transitions, attempts, assistance, completion, restart
  feedback.js               Turn reasonCode + evidence into explanation text using data templates
render/
  board.js                  SVG board: islands, bridges, gatehouses, labels, schematic mode
  sprites.js                Load the asset manifest; fall back to schematic on failure
  effects.js                Birds, storm, dimming, falls; static versions under reduced motion
ui/
  ledger.js                 Accessible table view: every bridge and port, role selects
  controls.js               Keyboard order, focus moves, Submit/Hint/Next/Restart
  panels.js                 Briefing, feedback (live region), level and session summary
data/
  levels.json               Sources, briefings, topologies, layout, hints, explanation templates
assets/
  manifest.json             Every shipped asset: file, size, provenance, licence, alt text, role
  sprites/                  Rendered WebP/PNG sprites and sheets
  icons/                    SVG icons and logotype
  src/                      Blender files, render scripts, prompts, concept sheet (never loaded at runtime)
tests/
  fixtures/cases.json       Hand-verified expected trees from SPEC.md (not computed by the engine)
  bridgeid.test.js          Bridge ID and Port ID ordering, numeric MAC comparison
  election.test.js          Every case in fixtures/cases.json
  consequences.test.js      Loop and unreachable detection on hand-made wrong trees
  evaluate.test.js          correct / incorrect / invalid-input / content-error statuses
  content.test.js           Malformed, duplicate, ambiguous and disconnected topologies are rejected
  state.test.js             Attempts, assistance, duplicate submit, progression, restart/cancel
  assets.test.js            Manifest matches the files on disk; provenance present; budget holds
  index.html                Browser runner: imports the same tests, shows totals and failed IDs
README.md                   Actual run instructions, behaviour, verification evidence, credits
```

Engine modules are pure ES modules with no DOM access, so the same tests run under `node --test` and in the browser runner.

## Data contract

`data/levels.json` is one document with `schemaVersion`, `costTable`, `sources` and `levels`.

```jsonc
{
  "schemaVersion": 1,
  "costTable": { "10M": 100, "100M": 19, "1G": 4, "10G": 2 },   // per clarify decision 1
  "sources": [{ "id": "8021d-2004-17", "title": "...", "url": "...", "section": "...", "claim": "..." }],
  "levels": [{
    "id": "L3", "title": "Raise the Gates", "outcome": "LO3",
    "phase": "roles",                 // "root" | "rootPorts" | "roles" | "failure"
    "briefing": { "text": "...", "sourceIds": ["8021d-2004-17"], "example": { /* topology */ } },
    "rounds": [{
      "id": "L3-R1", "title": "The Triangle",
      "topology": {
        "bridges": [{ "id": "aerie", "name": "Aerie", "priority": 4096, "mac": "02:00:00:00:00:0a",
                      "pos": { "x": 0, "y": 0 }, "art": "island-a" }],
        "links":   [{ "id": "ab", "speed": "1G", "cost": 4,
                      "a": { "bridge": "aerie",   "port": { "priority": 128, "number": 1 } },
                      "b": { "bridge": "bastion", "port": { "priority": 128, "number": 1 } } }]
      },
      "failure": null,                // Level 4: { "links": ["ac"] } or { "bridges": ["aerie"] }
      "locked": { "root": "aerie" },  // values shown but not editable in this phase
      "hints": ["method text", "worked-step text"],
      "solutionNote": "optional human-written note; never used for grading"
    }]
  }]
}
```

**Domain fields:**

| Field | Rule |
| --- | --- |
| `priority` | Integer, multiple of 4096, 0–61440 |
| `mac` | Six lower-case hex octets separated by colons; compared as a 48-bit integer |
| Port `priority` | Multiple of 16, 0–240 |
| Port `number` | Integer, 1–4095 |
| `cost` | Positive integer. Must equal `costTable[speed]` unless the round sets `"customCost": true` and the briefing explains it |
| `pos` | Board coordinates for layout only; never read by the engine |

**Answer representation:** `{ root: bridgeId | null, roles: { "<bridgeId>:<portKey>": "root" | "designated" | "blocked" | null } }`. `portKey` is `priority.number`, for example `128.2`. A phase grades only its own fields; locked fields are filled in from the round.

**Validation rules** (the whole file is rejected, naming the round, if any rule fails):
- IDs, names and MACs are unique.
- Bridge IDs are unique within a round.
- Port IDs are unique within each bridge.
- Every link joins two different, existing bridges.
- Each port appears on at most one link (point-to-point only).
- The topology is connected (after the failure, for Level 4).
- Costs are positive.
- Every `sourceIds` entry resolves.
- The round's phase has at least one decision.
- Locked values must agree with the election, or the round is rejected.

Explanation sentences live in the data as templates keyed by `reasonCode`. For example: `"rootPortSenderBid": "Both paths cost {cost}. Next compare the sender's Bridge ID: {winner} beats {loser}."`. The numbers are filled in from the evaluator's evidence.

## Domain evaluation contract

```text
elect(topology) → {
  root: bridgeId,
  rootPathCost: { bridgeId: number },
  rootPort:     { bridgeId: portKey | null },
  roles:        { "<bridge>:<port>": "root" | "designated" | "blocked" },
  trace:        [ { step, subject, candidates, deciding: "cost"|"senderBid"|"senderPid"|"localPid"|"bid"|"pid", winner } ]
}
```

**Algorithm:**
1. Root = the bridge with the minimum Bridge ID. Compare `priority`, then the MAC as a BigInt.
2. Root path costs are found by Dijkstra from the root. This is valid because all costs are positive.
3. For each non-root bridge B, each port p on a link to neighbour N (at N's port q) offers the vector `(cost(N) + linkCost, BID(N), PID(q), PID(p))`. The root port is the lexicographic minimum.
4. For each link X–Y, compare `(cost(X), BID(X), PID(x))` against `(cost(Y), BID(Y), PID(y))`. The lower end is designated.
5. The other end is root if it is that bridge's root port; otherwise it is blocked. The trace records which comparison decided each step.

**Level 4:** apply `failure` to the topology (remove the listed links, or remove the listed bridges and their links), then run `elect` again. The previous tree is used only for the animation; it never affects grading.

```text
evaluate(round, answer) → {
  status: "correct" | "incorrect" | "invalid-input" | "content-error",
  expected: the elect() result for this phase, or null,
  wrong: [ { subject, expectedRole, givenRole } ],   // every mismatch
  first: the earliest mismatch in election order,      // root → root ports by Bridge ID → links by designated BID/PID
  reasonCode: stable ID for the misconception at `first`,
  evidence: the trace entry and values for `first`,
  consequences: analyse(topology, answer)
}

analyse(topology, answer) → { loops: [[bridgeId...]], unreachable: [bridgeId...] }
```

- A link forwards if neither end is blocked. `loops` are the cycles in the forwarding graph; `unreachable` lists the bridges with no forwarding path to the elected root. The storm, dimming and highlight effects are driven only by this result (AC11–AC13).
- All functions are pure: same inputs, same result. No DOM access, timers, network calls, randomness or score changes.
- `invalid-input` covers a missing required role, or no crowned root in the root phase. It does not count as an attempt.
- `content-error` covers a round that failed validation. It is never graded.
- **Reason codes** (initial set; each maps to a misconception in the spec):
  - `rootPriorityFirst`
  - `rootMacNumeric`
  - `rootPortCostNotHops`
  - `rootPortSenderBid`
  - `rootPortSenderPid`
  - `rootPortLocalPid`
  - `designatedByCost`
  - `designatedByBid`
  - `designatedByPid`
  - `rootBridgeAllDesignated`
  - `oneEndBlocks`
  - `failureReelect`
  - `failureUnblock`
- **Tests** take their expected results from `tests/fixtures/cases.json`, which is written by hand from SPEC.md and reviewed by a second person. Tests never compute expected values by calling `elect`.

**Feedback example:** on round 2-2, the player marks Drift `128.1` (toward Cinder) as the root port. The reason code is `rootPortSenderBid`. The evidence shows both offers cost 8, with senders Bastion `32768 · 02:00:00:00:00:0b` and Cinder `32768 · 02:00:00:00:00:0c`, winner Bastion. The text reads:

> "Both paths home cost 8. Next, compare the sender's Bridge ID: Bastion (32768 · …:0b) beats Cinder (32768 · …:0c). So Drift's way home is **128.2**. Your own port number only matters if everything before it ties."

## Session transitions

```text
loading → title → briefing → awaiting-answer
                             ├─ invalid input → guidance → awaiting-answer
                             ├─ incorrect → feedback (+ consequence) → retry same round, choices kept
                             └─ correct → feedback (+ birds) → Next → next round / level briefing / summary
L4 rounds: briefing → show old tree → failure animation (skippable; static under reduced motion) → awaiting-answer
loading/content failure → error screen (names the round) → retry loading
confirmed Restart → fresh title/briefing
```

The state module owns attempts, assistance, completed round IDs, the current round, the current view and the in-progress answer.
- Selecting a role and opening a hint never submit.
- Valid submissions count as attempts only while a round is unsolved.
- Submit is disabled after success, and the state logic also guards against it.
- The player advances only through an explicit Next.
- Restart needs confirmation; Cancel changes nothing.

## Interaction and visual direction

- **Board:**
  - Islands are SVG groups containing a sprite, a banner (live `<text>` with name, priority and MAC) and a focusable crown target.
  - Each link end has a gatehouse sprite and a focusable role target labelled with its Port ID.
  - Activating a gate cycles its role: unset → root → designated → blocked. The Ledger offers a direct select for each port.
  - Bridges are drawn as a stretched, repeating rope sprite along the line between gatehouses, with an SVG line as fallback.
- **Ledger:** a `<table>` grouped by bridge, with a `<select>` for each port's role and a radio group to crown the root. It is the accessible equivalent of the board and the main view on narrow screens. The map and the Ledger share one answer state.
- **Focus order:** title → map/Ledger toggle → islands by Bridge ID → each island's ports by Port ID → Hint → Submit → Next. After Submit, focus moves to the feedback heading. After Next, it moves to the new briefing heading.
- **Feedback** goes into an `aria-live="polite"` region. A role is shown by shape and icon (lantern, pennant, portcullis) plus text, not by colour alone.
- **Motion:** birds, storm, dimming and falls are CSS or SVG animations of 1.5 s or less, and never block input. Under `prefers-reduced-motion: reduce`, each becomes its static variant plus a caption.
- **Schematic mode** hides the sprites and shows circles, lines and port labels. It is the automatic fallback when `sprites.js` cannot load the manifest or any required sprite.

## Asset pipeline

1. **Concept:** produce a concept sheet (palette, island silhouettes, gatehouse role states) from the SPEC art direction. Generated or hand-drawn concepts are stored in `assets/src/concept/`, with the tool and prompt recorded.
2. **Model:** build A1–A4, A6 and A8 in Blender (optionally via Blender MCP). Keep each asset in its own collection in `assets/src/loopfall.blend`, with a shared material library holding the role colours.
3. **Render:** a committed script, `assets/src/render.py`, renders every asset with one fixed isometric camera and light rig to transparent PNG at 2× scale, including frame sheets for the bird and the fall. Committing it means the sprites can be reproduced.
4. **Optimise:** convert to WebP (keeping PNG only where transparency artefacts appear) and trim the bounds. Record the size of each file.
5. **Manifest:** `assets/manifest.json` lists for each shipped file:
   - `id` and `file`
   - `bytes`
   - `anchor` (the attachment point for layout)
   - `role` (which concept it shows)
   - `alt`
   - `provenance` (tool, version, source file or prompt, date, author)
   - `licence`
6. **Budget:** total shipped assets under **3 MB**, with no single sprite sheet over 500 KB. The Arcade card (A14) is under 1 MB. `assets.test.js` enforces the budget and checks that the manifest matches the files.
7. **Review:** check every asset at 50% zoom for role legibility, and with a colour-vision simulator, before it ships.

## Implementation order

| Slice | Deliverable | Evidence before the next slice |
| --- | --- | --- |
| 1 · Prove the election | `bridgeid.js`, `election.js`, `consequences.js`, `fixtures/cases.json` | Every spec case passes under `node --test`, with expected results from the fixtures only |
| 2 · Complete one round | The Triangle in schematic mode: briefing, board, Ledger, submit, feedback, retry, Next | AC2/AC3/AC4 pass in the browser; one correct and one wrong path observed |
| 3 · Add the curriculum | All four phases, eight rounds, validation, hints, summaries, the Level 4 failure flow | Each shipped round agrees with its reviewed case; the content-error case is shown |
| 4 · Make it usable | Keyboard order, Ledger-only play, reduced motion, narrow layout, error states | Manual checks recorded (AC9/AC10) |
| 5 · Bring the archipelago to life | Assets A1–A13 through the pipeline, sprite board, effects, consequence visuals (AC11–AC13) | Manifest and budget tests pass; the schematic fallback still plays; legibility review recorded |
| 6 · Package the result | README, a real screenshot, optional Arcade card and GitHub Pages | Another person runs the game from a fresh checkout and explains one round |

Generate `tasks.md` from these slices and the actual acceptance criteria. Art (slice 5) starts only after slice 2 has proved the board layout and role states with placeholder shapes. Do not create a large task tree for hypothetical stretch features.

## Verification and reporting

`node --test tests/` runs the engine, content, state and asset tests. `tests/index.html` runs the same modules in the browser and shows totals and the IDs of failed cases. Both treat zero discovered tests as a failure.

| Check | What must be established |
| --- | --- |
| Election cases | Every SPEC case, including the numeric MAC comparison, cost-not-hops, sender Bridge ID, and sender vs local Port ID |
| Consequences | Hand-made wrong trees produce exactly the expected loops and unreachable bridges |
| Input and content failures | Invalid submissions use no attempts; duplicate IDs, zero costs and disconnected graphs are rejected, naming the round |
| State transitions | Retry, hints, duplicate submit, level completion, the Level 4 failure flow, the summary, restart and cancel |
| Source review | Each briefing and explanation agrees with the cited 802.1D section (clarify decision 2) |
| Browser playthrough | Fresh start to summary on the map; a full keyboard playthrough using only the Ledger |
| Layout and motion | Typical laptop, narrow viewport, reduced motion, schematic fallback with assets blocked |
| Assets | Manifest matches disk; provenance complete; budget met; legibility and colour-vision review recorded |
| Hosting, if used | Assets and data load under the published repository path |

For each acceptance criterion, record **pass / fail / not run**, with the date, environment and evidence, in the README or a linked `docs/verification.md`. The test runner checks code behaviour; a human still reviews the teaching content, the art's legibility and the actual interaction.

## Scope controls

v1 has no persistence, multiplayer, runtime AI, random topology generator, level editor, audio or real-time 3D. If scope must shrink, cut in this order:
1. Effects polish (A7 and A8 become static).
2. Asset variants (one island shape).
3. Level 4 Round 2.

Never cut correctness, feedback or the Ledger. Never hide skipped checks or silently weaken correctness.
