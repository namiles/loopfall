# Implementation Plan: Loopfall First Playable

**Branch**: no git branch created; work is on `main`. Spec Kit names the feature
`001-loopfall-first-playable`. | **Date**: 2026-12-07 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-loopfall-first-playable/spec.md` (clarified
2026-12-07), starter plan `StarterKit/PLAN.md`, constitution v1.0.0.

## Summary

Build a static, single-page browser game that teaches the converged IEEE 802.1D spanning tree
election through eight authored rounds in four levels. A pure, deterministic election engine
grades every submission and produces a decision trace. Feedback, hints, the worked solution and
the consequence analysis (loops and unreachable islands) are all derived from that trace, never
from an authored answer key. The board is one SVG: pre-rendered isometric sprites in the
illustrated view, with technical values as live text; with the sprites hidden it becomes the
schematic view, which is also the automatic fallback. An accessible Ledger table provides every
action without the map.

Delivery follows the starter plan's six slices. Correctness comes first: the engine, then one
complete round in schematic mode, then the curriculum, access, art and packaging. Where the
starter plan disagrees with the clarified spec or the constitution, this plan says so and states
the resolution (see **Contradictions resolved**).

## Technical Context

**Language/Version**: HTML5, CSS3, JavaScript (ES2022 native modules; `BigInt` for MAC
comparison). No transpiling.

**Primary Dependencies**: none at runtime. Development only: Node.js 22 LTS or later
(`node --test`), Python 3 (`http.server` for local preview), Blender 4.x for rendering sprites,
plus an image converter for WebP (the version used is recorded in the manifest).

**Storage**: none. Session state lives in memory; a reload starts a new session (FR-024).

**Testing**: `node --test 'tests/*.test.js'` (a bare `tests/` fails on Node 26) for the engine, content, state and assets. `tests/index.html`
runs the same modules in the browser. Both treat zero tests found as a failure. Manual checks
(keyboard, narrow layout, reduced motion, assets blocked, review against sources) are recorded
in `docs/verification.md`.

**Target Platform**: current desktop Chrome, Firefox, Safari and Edge, served as static files,
including from a repository subpath such as GitHub Pages.

**Project Type**: static single-page web game (no backend).

**Performance Goals**: feedback text appears within 1 s of Submit (SC-005); feedback motion
lasts 1.5 s or less (FR-031); a round is playable in the schematic view before the art finishes
loading.

**Constraints**: no network calls except to the project's own files (FR-033, SC-008). Page
weight budget below (resolves constitution OC-3). Viewports 1280×720 and 360 px wide (SC-010).
Respect `prefers-reduced-motion`. No values baked into images (FR-036, FR-039).

**Scale/Scope**: 8 rounds, at most 4 islands and 5 links per round, 1 player, about 15 shipped
sprite assets.

### Page-weight budget (C8; resolves OC-3)

Measured as the total bytes the game requests in a full session, without compression.

| Budget line | Limit | Checked by |
| --- | --- | --- |
| **Whole page** (everything below that the game loads) | **≤ 3.5 MB** | `assets.test.js` (sum of files on disk) and one browser network check recorded in `docs/verification.md` |
| Runtime art (`assets/sprites/`, `assets/icons/`, backdrop) | ≤ 3 MB | `assets.test.js` |
| Any single sprite or sprite sheet | ≤ 500 KB | `assets.test.js` |
| Code, CSS and data (`*.html`, `*.css`, `*.js`, `data/`) | ≤ 300 KB | `assets.test.js` |
| Fonts | 0 KB in v1 (system font stacks); ≤ 150 KB if a licensed web font is added later | `assets.test.js` |
| Not loaded by the game: Arcade card A14 | ≤ 1 MB | `assets.test.js` (separate line) |
| Not loaded by the game: README screenshot | ≤ 500 KB | `assets.test.js` (separate line) |

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design (below).*

| Principle | How this plan complies | Gate |
| --- | --- | --- |
| C1 Technical truth | Pure `elect()` implements the four-step model. Expected results live in the hand-written `tests/fixtures/cases.json`, never computed by the engine. Content validation rejects unsupported rounds. Each rule is cited to a source and section (research R1; must be verified before briefings ship). | Pass; source sections not yet verified (tracked) |
| C2 Teach through a decision | One election step per level; the briefing comes before the step is tested; every value is live text; feedback is generated from the trace using the actual values; hint tiers go method → worked step → worked solution. | Pass |
| C3 Honest progress | State module: invalid input and unchanged resubmission add no attempt; completion at most once; Submit disabled after success; assistance counted separately; no score, lives or timer. | Pass |
| C4 Access | Ledger table with every action; fixed focus order; `aria-live` feedback; role shown by icon, shape and text; static variants under reduced motion; viewports checked at 1280×720 and 360 px. | Pass |
| C5 Deterministic, self-contained | Static files only; no runtime model, account or third-party request; system fonts. AI tools used during the build are recorded in the manifest provenance and in the README. | Pass |
| C6 Content separate from logic | `data/levels.json` holds topologies, briefings, hints, templates and sources; the engine has no DOM access; a trial topology test adds a round by data alone. | Pass |
| C7 Done is demonstrated | Each slice has an evidence gate; `docs/verification.md` records pass, fail or not run for AC1–AC13 and SC-001–SC-012. | Pass |
| C8 Art and origin | Manifest with provenance for every asset; whole-page budget (OC-3 resolved); any asset failure falls back to schematic (OC-4); original art only (OC-5); A14 and the screenshot are rendered with labels hidden (OC-2). | Pass after the resolutions below |

No violations, so **Complexity Tracking** is empty.

## Contradictions resolved

Each row names the conflict, which document governs, and what this plan does. The constitution
outranks the spec, and the spec outranks `StarterKit/PLAN.md`.

| # | StarterKit/PLAN.md says | Spec / constitution says | Resolution in this plan |
| --- | --- | --- | --- |
| X1 | Scope cut order ends with "3. Level 4 Round 2" | Eight rounds are fixed; cutting one needs a constitution amendment (constitution Product Scope, OC-1; spec FR-007) | Round 4-2 is **removed from the cut list**. New order: (1) effects polish (A7 and A8 become static); (2) asset variants (one island shape); (3) the optional Arcade card A14. Anything more needs an amendment. |
| X2 | Budget covers art only: 3 MB total, 500 KB per sheet, A14 1 MB | C8 requires a *page-weight* budget; spec FR-040 requires it to cover art, fonts, code and data | The whole-page budget table above (≤ 3.5 MB), with art kept at ≤ 3 MB as a sub-limit. |
| X3 | Fallback to schematic when the manifest "or any required sprite" fails | C8: any missing asset gives schematic; spec FR-035: any illustration; the sky's gradient is the schematic background | **Every** manifest entry marked `runtime: true` is required. Any load failure switches to schematic, with a visible note. The CSS gradient is part of the schematic view, not a partial fallback. |
| X4 | A14 "rendered from a real game scene"; slice 6 adds "a real screenshot" | FR-039: both are assets and are rendered with every value label hidden | The board gets a `labels: hidden` capture mode used only to make these images. Both are listed in the manifest (`runtime: false`) with alt text and provenance. |
| X5 | `locked`: "values shown but not editable in this phase" (any field) | FR-008: only earlier steps are pre-filled; later steps are hidden until submission | `locked` may contain only steps *before* the round's phase. Validation rejects a later-step lock. After a *correct* submission, the full elected tree is shown; after a wrong one, only the first wrong step is explained (no expected roles shown; ui-contract.md Result display). |
| X6 | "Valid submissions count as attempts only while a round is unsolved" | FR-019 (clarified): an unchanged resubmission is not an attempt | The state module stores the last graded answer per round. An identical valid answer repeats the stored feedback and adds no attempt. AC6 is satisfied as refined in the spec. |
| X7 | `hints: [method, worked-step]` plus `solutionNote` "never used for grading" | FR-017/FR-017a: method, then worked solution shown beside the board without changing choices; C6: feedback must agree with the evaluator | Three help tiers: (1) authored method hint; (2) authored worked step; (3) **worked solution generated from the `elect()` trace** through templates, shown in a side panel, read-only. `solutionNote` is dropped. Any help use is assistance. |
| X8 | `invalid-input` = a missing required role or no root | Spec edge case: two root ports on one island is input guidance; ports on failed links take no role | `invalid-input` also covers more than one root port on an island (root-port and later phases). Ports on failed links or bridges are removed from the answer and shown as fallen. |
| X9 | "IDs, names and MACs are unique" (scope not stated) | Spec rounds reuse Aerie, Bastion and Cinder and their MACs across rounds | Uniqueness is checked **per round topology**. Level, round and source IDs are unique across the file. |
| X10 | `evaluate` always returns `consequences` | FR-014: consequences only for full-tree phases (Levels 3 and 4) | `consequences` is computed only for phases `roles` and `failure`; otherwise `null`. |
| X11 | Feedback example for 2-2: "Both paths home cost 8. … Your own port number only matters if everything before it ties." | SC-001 reference wording: "Both paths cost 8. Next, compare the sender's Bridge ID: …" | **SC-001 wording governs.** Each template must produce the SC-001 sentence for its case. `feedback.test.js` asserts that the rendered text contains it. Extra sentences are allowed. |
| X12 | Typography: "a characterful display face" (spec) with no font source in the plan | C5/SC-008: no third-party requests; spec assumes all art is original | v1 uses system font stacks (`ui-monospace` for values, a serif stack for titles). Adding a web font later requires a self-hosted file with a compatible licence, recorded in the manifest and counted in the budget. |
| X13 | Reason codes cover misconceptions | Round 4-2 mistakes (crown the nearest island; leave Bastion `128.2` blocked) | Add `failureNewRoot` (the root changed; lowest remaining Bridge ID) and use `rootBridgeAllDesignated` for a blocked port on the new root. `failureUnblock` covers a port that was blocked before the failure and must now forward. |
| X14 | Slice 4 records AC9/AC10 manually; viewport not stated | SC-010: 1280×720 and 360 px; spec OC-6 resolution | The slice 4 evidence names both viewports and the browsers used. |

## Architecture

```text
data/levels.json ──► engine/content.js (validate) ──► engine/state.js ◄── ui/* (Ledger, controls, panels)
                                                         │
                     engine/election.js ◄── engine/evaluate.js ──► engine/feedback.js (templates)
                     engine/consequences.js ◄──┘
                                                         ▼
                     render/board.js (SVG) ◄── render/sprites.js (manifest, fallback) ◄── render/effects.js
```

- **Engine** (`engine/`): pure ES modules with no DOM, timers or randomness. Contracts:
  [contracts/engine-api.md](contracts/engine-api.md).
- **Content** (`data/levels.json`): schema and validation in
  [contracts/levels-schema.md](contracts/levels-schema.md); entities in
  [data-model.md](data-model.md).
- **Assets** (`assets/manifest.json`): [contracts/asset-manifest.md](contracts/asset-manifest.md).
- **UI** (focus order, keyboard, live region, view toggle, narrow layout):
  [contracts/ui-contract.md](contracts/ui-contract.md).
- **Session state machine**: in [data-model.md](data-model.md#session-state-machine).

### Election algorithm (from StarterKit/PLAN.md, unchanged)

1. Root = minimum Bridge ID: priority, then MAC as a `BigInt`.
2. Root path costs by Dijkstra from the root (valid because all costs are positive).
3. Root port of a non-root bridge B: the minimum over its ports p (facing neighbour N at port q)
   of `(cost(N) + linkCost, BID(N), PID(q), PID(p))`.
4. For each link X–Y: the lower of `(cost(X), BID(X), PID(x))` and `(cost(Y), BID(Y), PID(y))`
   is Designated; the other end is Root if it is its bridge's root port, otherwise Blocked.
5. The trace records the deciding comparison for each step.
6. Level 4: remove the failed links or bridges, then elect again. The pre-failure tree, computed
   by the same `elect()`, is used only for display and animation.

Unique Bridge IDs per round and unique Port IDs per bridge make every comparison strict, so the
elected tree is always unique; see research R3. Validation therefore enforces those
preconditions instead of searching for a second tree.

## Project Structure

### Documentation (this feature)

```text
specs/001-loopfall-first-playable/
├── plan.md              # This file
├── research.md          # Phase 0: decisions, references to verify
├── data-model.md        # Phase 1: entities, validation, state machine
├── quickstart.md        # Phase 1: run and validation guide
├── contracts/
│   ├── engine-api.md
│   ├── levels-schema.md
│   ├── asset-manifest.md
│   └── ui-contract.md
├── checklists/requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks; not created here)
```

### Source Code (repository root)

```text
index.html                  Page shell, title screen, module entry point
style.css                   Layout, role colours and shapes, focus, reduced motion, narrow layout
main.js                     Load → validate → start; loading and content-error screens
engine/
  bridgeid.js               Parse and compare Bridge IDs (priority + 48-bit MAC) and Port IDs
  election.js               elect(topology) → root, costs, roles, trace
  consequences.js           analyse(topology, answer) → loops, unreachable
  evaluate.js               evaluate(round, answer, previous) → status, wrong, first, reasonCode, evidence
  content.js                validate(levelsDoc) → ok | errors naming the round
  state.js                  Session transitions, attempts, assistance, completion, restart
  feedback.js               reasonCode + evidence → text; trace → worked solution
render/
  board.js                  SVG board: islands, bridges, gatehouses, labels; schematic and capture modes
  sprites.js                Load the manifest; preload runtime assets; fall back to schematic
  effects.js                Birds, storm, dimming, falls; static versions under reduced motion
ui/
  ledger.js                 Accessible table: crown radios, role selects, values
  controls.js               Focus order, keyboard, Submit/Hint/Solution/Next/Restart, view toggle
  panels.js                 Briefing, feedback live region, worked-solution panel, summaries
data/
  levels.json               Sources, briefings, topologies, layout, hints, templates
assets/
  manifest.json             Every asset: file, bytes, runtime flag, provenance, licence, alt, role
  sprites/                  Rendered WebP/PNG sprites and sheets
  icons/                    SVG icons and logotype
  src/                      Blender file, render.py, prompts, concept sheet (never loaded)
docs/
  verification.md           Pass/fail/not-run per AC and SC, with date, environment and evidence
  screenshot.webp           README image, captured with labels hidden (manifest: runtime false)
tests/
  fixtures/cases.json       Hand-verified expected results (spec SC-001), second-person reviewed
  fixtures/trial-round.json Extra topology used to prove "data change only" (C6)
  bridgeid.test.js
  election.test.js
  consequences.test.js
  evaluate.test.js
  feedback.test.js          SC-001 reference sentences appear in rendered feedback
  content.test.js
  state.test.js
  assets.test.js            Manifest ↔ disk, provenance, budget lines
  index.html                Browser runner: totals and failed IDs; zero tests = failure
README.md
```

**Structure Decision**: a single static web project at the repository root, as in the starter
plan, with `docs/` and the two extra test files added for X4, X11 and C6.

## Delivery slices and evidence gates

| Slice | Deliverable | Evidence before the next slice |
| --- | --- | --- |
| 0 · Verify inputs | Research R1 (reference sections and URLs); `tests/fixtures/cases.json` written from SC-001 and reviewed by a second person, including 4-1 and 4-2 | Reviewer name and date recorded in the fixture header |
| 1 · Prove the election | `bridgeid.js`, `election.js`, `consequences.js`, `evaluate.js`, fixtures | Every case passes under `node --test`; expected values come only from fixtures |
| 2 · Complete one round | The Triangle in schematic mode: briefing, board, Ledger, submit, feedback, retry, Next | AC2, AC3 and AC4 observed in the browser; one correct and one wrong path recorded |
| 3 · Add the curriculum | All four phases, eight rounds, validation, three help tiers, summaries, Level 4 flow | Each round matches its reviewed case; content-error case shown; SC-006 state checks pass; trial round added by data only |
| 4 · Make it usable | Keyboard order, Ledger-only play, reduced motion, narrow layout, error states | AC9, AC10, SC-003, SC-010 and SC-011 recorded at 1280×720 and 360 px |
| 5 · Bring the archipelago to life | Assets A1–A13 through the pipeline, sprite board, effects, consequence visuals (AC11–AC13) | Manifest and budget tests pass; assets-blocked run completes a round (SC-007); legibility at 50% zoom and colour-vision review recorded |
| 6 · Package the result | README, label-hidden screenshot, optional A14, optional GitHub Pages | Fresh-checkout run by another person; SC-002 playtest (≥ 3 first-time players) recorded |

Art (slice 5) starts only after slice 2 has proved the board layout and role states with
placeholder shapes. Scope cuts follow X1 only.

## Constitution Check (post-design)

Re-checked against the Phase 1 artifacts:

- **C1**: `engine-api.md` keeps `elect`, `evaluate` and `analyse` pure; fixtures are separate;
  research R1 lists every rule with a candidate source section, marked *unverified* until
  slice 0 is done. Briefings may not cite an unverified section.
- **C2/C6**: worked solutions and feedback are generated from the trace (X7, X11); `levels-schema.md`
  has no field for an authored answer.
- **C3**: the state machine in `data-model.md` covers invalid input, unchanged resubmission,
  completion once, assistance and restart.
- **C4**: `ui-contract.md` fixes focus order, live region, Ledger parity and viewports.
- **C5**: no runtime dependency or third-party request; system fonts (X12).
- **C8**: `asset-manifest.md` requires provenance, licence `original`, `runtime` flag and byte
  counts; whole-page budget defined; fallback rule X3; capture mode X4.

Result: **pass**. Open items carried to tasks: R1 source verification and the second-person
review of `cases.json` (both are slice 0 gates).

## Complexity Tracking

No constitution violations to justify.
