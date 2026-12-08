# Research: Loopfall First Playable

Phase 0 output for [plan.md](plan.md). The Technical Context has no NEEDS CLARIFICATION items.
The research below records the decisions behind it, plus one verification task (R1) that has to
be finished before any briefing cites a source.

## R1 · Authoritative references (verification task; status: NOT VERIFIED)

- **Decision**: Each election rule is cited in `data/levels.json` `sources` with title, URL,
  section and the claim it supports. The candidates below come from the starter spec and from
  memory. **None has been checked against the text yet.** Slice 0 confirms each one, or corrects
  it, and records who checked it and when.

  | Rule | Candidate source and section | Status |
  | --- | --- | --- |
  | Bridge ID and priority-vector comparison | IEEE Std 802.1D-2004, Clause 17 (RSTP), priority vector subclause (candidate 17.5–17.6) | Not verified |
  | Port role selection (root, designated, alternate) | IEEE Std 802.1D-2004, Clause 17, port role assignment (candidate 17.7) | Not verified |
  | Port ID format (priority + number) | IEEE Std 802.1D-2004, Clause 9 or 17 encoding of Port Identifier | Not verified |
  | Short path-cost values (100 / 19 / 4 / 2) | IEEE Std 802.1D-1998, Clause 8, path cost table (candidate Table 8-5) | Not verified |
  | Long path-cost values (note in briefing) | IEEE Std 802.1D-2004, Clause 17, recommended Port Path Cost table | Not verified |
  | Plain-language secondary explanation | Cisco, "Understand and Configure Spanning Tree Protocol (STP) on Catalyst Switches" (cisco.com support document; exact URL to confirm) | Not verified |

- **Rationale**: C1 requires a source and section for every rule, and SC-009 requires a recorded
  review. Section numbers from memory are not evidence.
- **Alternatives considered**: citing only the Cisco document (rejected: secondary source);
  citing the 802.1Q-2018/2022 consolidation (acceptable alternative if 802.1D-2004 is not
  available to the reviewer; record which edition was used).

## R2 · Bridge ID and MAC comparison

- **Decision**: Parse MAC as six hex octets into a `BigInt`; compare `(priority, macBigInt)`
  lexicographically. Port ID compares `(priority, number)`.
- **Rationale**: Guarantees whole-number comparison (spec FR-003, round 1-2). String compares fail
  on mixed case or formatting; a JavaScript `Number` holds 48 bits exactly but `BigInt` makes the
  intent explicit and is safe under any later change.
- **Alternatives considered**: zero-padded lowercase string comparison (correct only if the format
  is enforced everywhere; rejected as fragile).

## R3 · Uniqueness of the elected tree

- **Decision**: Validation enforces unique Bridge IDs per round, unique Port IDs per bridge, no
  self-links, positive costs and a connected topology. It does not search for alternative trees.
- **Rationale**: With those preconditions every comparison is strict. The root is unique because
  Bridge IDs differ. Two ports on the same bridge always differ in their own Port ID, the last
  element of the root-port vector. The two ends of a link are on different bridges, so they
  differ in Bridge ID. So exactly one tree exists, which satisfies FR-005 ("exactly one correct
  tree") without a separate ambiguity search.
- **Alternatives considered**: enumerating spanning trees to detect ties (unnecessary given the
  proof; adds code that could disagree with the engine).

## R4 · Rendering approach

- **Decision**: One SVG board with pre-rendered isometric sprites as `<image>`, live `<text>`
  for every value, and real focusable controls over islands and gates. Schematic view = the same
  SVG with sprites hidden and plain shapes shown.
- **Rationale**: Sharp, accessible labels (C4, C8); no 3D library (C5, budget); the fallback is
  the same DOM, so it cannot drift from the illustrated view.
- **Alternatives considered**: Three.js real-time scene (rejected for v1, as in the starter
  plan: heavier, needs a separate accessible view, adds a pinned dependency); Canvas 2D (rejected:
  text and focus targets would have to be duplicated in the DOM).

## R5 · Fonts (resolves contradiction X12)

- **Decision**: System font stacks in v1: `ui-monospace, SFMono-Regular, Menlo, Consolas,
  monospace` for technical values; a system serif stack for titles and island names.
- **Rationale**: No third-party request (SC-008), no licence question, 0 KB of budget. The
  characterful look comes from the logotype (A11, original SVG).
- **Alternatives considered**: a self-hosted OFL display font (allowed later if recorded in the
  manifest and budget); a web-font CDN (rejected: external request).

## R6 · Tests shared between Node and the browser

- **Decision**: Engine and state tests use `node:test` and `node:assert` imports under Node. The
  browser runner maps `node:test` and `node:assert/strict` to small shims with an import map, so the same files load unchanged; both report
  totals and treat zero tests as failure. Asset tests read the file system and run in Node only;
  the browser runner lists them as "Node only".
- **Rationale**: One set of tests, two ways to run it (starter plan); no test framework
  dependency.
- **Alternatives considered**: a test framework such as Vitest (rejected: adds a dependency and
  a bundler-like tool chain).

## R7 · Page-weight budget (resolves OC-3 / contradiction X2)

- **Decision**: Whole page ≤ 3.5 MB; runtime art ≤ 3 MB; any sheet ≤ 500 KB; code, CSS and data
  ≤ 300 KB; fonts 0 KB. A14 (≤ 1 MB) and the README screenshot (≤ 500 KB) are not loaded by the
  game and are budgeted separately.
- **Rationale**: Keeps the starter plan's art limit and adds the parts C8 and FR-040 require.
  3.5 MB is about 1 s on a 30 Mb/s connection; the schematic view is playable before the art
  arrives, so the budget limits waiting for the illustrations, not for play.
- **Alternatives considered**: measuring compressed transfer size (rejected for the gate: it
  depends on the host; uncompressed bytes on disk are reproducible).

## R8 · Path-cost scale

- **Decision**: 802.1D-1998 short values (10 Mb/s = 100, 100 Mb/s = 19, 1 Gb/s = 4,
  10 Gb/s = 2) in `costTable`, always shown, with a briefing note about long values.
- **Rationale**: Spec assumption (source open decision 1); all authored rounds use these values.
- **Alternatives considered**: 802.1D-2004 long values (rejected for v1; noted in the briefing).

## R9 · Worked solution generation (resolves contradiction X7)

- **Decision**: `feedback.js` turns the `elect()` trace into ordered steps (root, then each root
  port by Bridge ID, then each link) using templates in `levels.json`. Shown read-only in a side
  panel; never writes to the answer.
- **Rationale**: C6 (feedback agrees with the evaluator; no authored answer key) and FR-017a.
- **Alternatives considered**: an authored solution per round (rejected: could disagree with the
  engine).

## R10 · Label-hidden capture mode (resolves OC-2 / contradiction X4)

- **Decision**: `board.js` accepts a `labels: "hidden"` option that omits value `<text>` and
  banners. It is used only to capture the README screenshot and A14. Each image is recorded in the
  manifest with `runtime: false`.
- **Rationale**: FR-039 (clarified): these images are assets and must not contain value text.
- **Alternatives considered**: blurring labels after capture (rejected: still bakes partial
  text).

## R11 · Hosting under a subpath

- **Decision**: All URLs relative (`./data/levels.json`, `./assets/...`); file names in lower
  case; no root-absolute paths.
- **Rationale**: GitHub Pages serves from `/<repo>/`; case-sensitive hosts break mixed-case
  names.
- **Alternatives considered**: a `<base>` element (rejected: easy to misconfigure locally).
