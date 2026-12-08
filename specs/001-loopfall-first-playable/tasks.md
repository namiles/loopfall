---
description: "Task list for Loopfall First Playable"
---

# Tasks: Loopfall First Playable

**Input**: Design documents from `specs/001-loopfall-first-playable/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Included. The plan, the constitution (C1, C7) and the spec (SC-001, SC-006, SC-012)
require automated tests. Expected values come only from `tests/fixtures/cases.json`, never from
`elect()`. Within each phase, write the tests first and confirm they fail.

**Organization**: Tasks are grouped by user story. A static single project sits at the repository
root (plan.md, Project Structure). References like "X5" point to plan.md "Contradictions
resolved"; "R3" points to research.md.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1–US5 from spec.md
- `data/levels.json` is one file: tasks that edit it are never [P] with each other

---

## Constitution Check (C1–C8 → tasks)

Required by the constitution's Governance section. Each principle's Evidence line is recorded in
`docs/verification.md` (T007).

| Principle | Tasks that satisfy it |
| --- | --- |
| C1 Technical truth | T009, T010, T011, T012–T020, T028 (simplifications in the first briefing), T076 (simplifications in README), T080 |
| C2 Teach through a decision | T025, T027, T028, T032, T039, T040, T043, T081 |
| C3 Honest progress | T021, T022, T035, T038, T044, T046 |
| C4 Access | T029, T030, T047–T053 |
| C5 Self-contained | T002, T003 (system fonts), T067 (AI provenance), T076, T079 |
| C6 Content separate from logic | T018, T026, T037, T039 (solution generated from the trace), T081 |
| C7 Done is demonstrated | T007, T020, T034, T046, T053, T059, T073, T077, T078, T083 |
| C8 Art and origin | T060, T067, T068, T072, T073, T074, T075 |

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project skeleton and a test runner that fails on zero tests

- [X] T001 Create the directories from plan.md Project Structure: `engine/`, `render/`, `ui/`, `data/`, `assets/sprites/`, `assets/icons/`, `assets/src/`, `docs/`, `tests/fixtures/`, each with a `.gitkeep` where it would otherwise be empty
- [X] T002 [P] Create `index.html`: page shell with `<main>` landmarks for title, briefing, round (board region, Ledger region, action bar, feedback region with `aria-live="polite"`), summary and error screens; one `<script type="module" src="./main.js">`; relative URLs only (R11)
- [X] T003 [P] Create `style.css` with system font stacks (`ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` for values; a system serif stack for titles; X12, R5), role colour custom properties (gold root beacon, amber root port, teal designated, slate blocked), a visible focus outline of at least 2 px with 3:1 contrast, and an empty `@media (prefers-reduced-motion: reduce)` block
- [X] T004 [P] Create `tests/index.html` browser runner with an import map that maps `node:test` and `node:assert/strict` to `tests/shim/test.js` and `tests/shim/assert.js` (R6); it imports every engine and state test file, shows totals and failed test names, lists `assets.test.js` as "Node only", and shows FAIL when zero tests ran
- [X] T005 [P] Create `tests/shim/test.js` and `tests/shim/assert.js` implementing `test`, `describe`, `assert.equal`, `assert.deepEqual`, `assert.ok`, `assert.throws` for the browser runner
- [X] T006 [P] Create `tests/zero-tests.guard.js` that `node --test tests/` picks up and that fails if fewer than one test file other than itself is found in `tests/`
- [X] T007 [P] Create `docs/verification.md` with one row per AC1–AC13, per SC-001–SC-012, and per constitution Evidence gate: C1 (hand-worked cases; source and section per rule; briefing review; optional real-switch check), C2 (action → outcome mapping; learning from a deliberate mistake), C3 (wrong answer, repeated Submit, hints, completion, reset), C4 (keyboard-only, narrow window, reduced motion), C5 (clean session on static files), C6 (inspect topology data; trace one answer; trial topology), C7 (repeatable commands; fresh-start playthrough; README), C8 (manifest, provenance, budget, assets-blocked round); columns Result (pass / fail / not run), Date, Environment (browser, OS, viewport), Commit, Evidence; every row starts as "not run"
- [X] T008 [P] Create `main.js` that loads `./data/levels.json` with `fetch`, shows a loading screen, and on fetch or parse failure shows the error screen with a Retry button (engine wiring added later)

---

## Phase 2: Foundational (Blocking Prerequisites; plan slices 0 and 1)

**Purpose**: Verified inputs and a proven election engine. Every user story depends on this.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

### Verified inputs (slice 0)

- [ ] T009 Verify each reference in research.md R1 against the actual text (IEEE Std 802.1D-2004 Clause 17 priority vectors and port role selection; Port Identifier format; IEEE Std 802.1D-1998 Clause 8 path-cost table; 802.1D-2004 long path-cost table; the Cisco "Understand and Configure Spanning Tree Protocol (STP) on Catalyst Switches" URL). Update research.md R1 rows from "Not verified" to the confirmed section and URL, with verifier and date; record any correction
- [X] T010 Write `tests/fixtures/cases.json` by hand from spec.md SC-001: one entry per row (1-1 correct and mistake, 1-2 boundary and mistake, 2-1 correct and mistake, 2-2 boundary and mistake, 3-1 correct and wrong shape, 3-2 boundary and mistake, 4-1 correct, 4-2 correct and both mistakes, loop, unsupported content), each with `id`, `round`, `answer`, and `expected` {`status`, `reasonCode`, `referenceText`, `roles`, `loops`, `unreachable`}; header fields `reviewedBy: null`, `reviewedOn: null`. Use these full topologies, which add values the spec leaves open: **1-1** Aerie 61440 `02:00:00:00:00:01`, Bastion 4096 `02:00:00:00:00:09`, Cinder 32768 `02:00:00:00:00:05`, chain Aerie `128.1`–Cinder `128.1` and Cinder `128.2`–Bastion `128.1`, 1G cost 4 (Cinder is in the middle; Bastion is root); **1-2** Aerie `02:00:00:00:1a:00`, Bastion `02:00:00:00:a0:00`, Cinder `02:00:00:00:0f:ff`, all 32768, triangle as in 3-1, 1G cost 4 (Cinder is root); **2-1** Aerie 4096 `…:0a`, Bastion 32768 `…:0b`, Cinder 32768 `…:0c`, Aerie `128.1`–Bastion `128.1` 100M cost 19, Aerie `128.2`–Cinder `128.1` 1G cost 4, Bastion `128.2`–Cinder `128.2` 1G cost 4 (Bastion root port `128.2`, cost 8); **2-2** Ridge 4096 `02:00:00:00:00:0e`, Bastion 32768 `…:0b`, Cinder 32768 `…:0c`, Drift 32768 `…:0d`, Ridge `128.1`–Bastion `128.1`, Ridge `128.2`–Cinder `128.1`, Drift `128.1`–Cinder `128.2`, Drift `128.2`–Bastion `128.2`, all 1G cost 4 (Drift root port `128.2`); 3-1, 3-2, 4-1 and 4-2 exactly as in spec.md
- [ ] T011 Second-person review of `tests/fixtures/cases.json` against the references verified in T009: work every expected tree by hand, set `reviewedBy` and `reviewedOn`, and copy the four new topologies from T010 into spec.md "Version-one content" so spec and fixtures agree (C1; plan slice 0 gate)

### Engine tests first

- [X] T012 [P] Write `tests/bridgeid.test.js`: `parseMac` rejects anything that is not "six lower-case hex octets"; `compareBid` compares priority first then MAC as a number (`…:0f:ff` < `…:1a:00` < `…:a0:00`); `comparePid` compares port priority then number; `formatBid` returns `32768 · …:0b`
- [X] T013 [P] Write `tests/election.test.js`: for every fixture with a topology, `elect()` gives the fixture's root, root ports and roles; 4-1 and 4-2 use `applyFailure`; the trace's `deciding` value is `senderBid` for 2-2 Drift, `senderPid` for 3-2 Bastion, `bid` for the 3-1 Bastion–Cinder link and for the 4-2 Cinder–Drift link
- [X] T014 [P] Write `tests/content.test.js`: rejects, naming the round, a duplicate Bridge ID, a duplicate Port ID on one bridge, a port on two links, a self-link, cost 0, cost not equal to `costTable[speed]` without `customCost: true`, a disconnected topology, a `failure` round disconnected after the failure, a `locked` field for a step at or after the round's phase (X5), an unresolved `sourceIds` entry, and a briefing citing a source without `verifiedBy`; accepts the same island names and MACs reused in different rounds (X9); a round-level error leaves the other rounds valid, and a wrong level count is a document-level error (contracts/engine-api.md)
- [X] T015 [P] Write `tests/evaluate.test.js`: every fixture gives its `status` and `reasonCode`; `invalid-input` (with `guidance`) for no root in phase `root` or `failure`, a required port without a role, and more than one root port on one island (X8); an answer equal to `previous.answer` returns the previous evaluation with `repeated: true` (X6); `wrong` lists every mismatch and `first` is the earliest in election order; ports on failed links are not graded

### Engine implementation

- [X] T016 [P] Implement `engine/bridgeid.js` per contracts/engine-api.md: `parseMac` (string → `BigInt`; throws unless six lower-case hex octets separated by colons), `compareBid` (priority, then MAC), `comparePid` (port priority, then number), `formatBid`, plus `portKey(bridgeId, port)` → `"<bridgeId>:<priority>.<number>"`
- [X] T017 Implement `engine/election.js` `elect(topology)`: root = minimum Bridge ID; root path cost by Dijkstra; root port = minimum of `(neighbourCost + linkCost, BID(neighbour), PID(neighbour port), PID(own port))`; designated end per link = minimum of `(cost, BID, PID)`; every root-bridge port designated; the rest blocked; `trace` entries `{ step, subject, candidates, deciding, winner }` in election order (root, root ports by Bridge ID, links by designated end's BID then PID). Also `applyFailure(topology, failure)` removing listed links, or listed bridges and all their links (depends on T016)
- [X] T018 Implement `engine/content.js` `validate(doc)` with the nine rules in data-model.md "Validation rules", including: `priority` "multiple of 4096, 0–61440"; `mac` "six lower-case hex octets"; port `priority` "multiple of 16, 0–240"; port `number` "1–4095"; `speed` one of `10M`, `100M`, `1G`, `10G`; `cost` "positive integer; equals `costTable[speed]` unless `customCost: true`"; `phase` one of `root`, `rootPorts`, `roles`, `failure`; exactly four levels and two rounds per level; `hints` exactly two strings; `failure` required in phase `failure` and `null` otherwise; `locked` only earlier steps and agreeing with `elect()`. Returns `{ ok }` or `{ ok: false, errors: [{ roundId, rule, detail }] }` (depends on T017); classify each error as `document` or `round` scope per contracts/engine-api.md
- [X] T019 Implement `engine/evaluate.js` `evaluate(round, answer, previous)` per contracts/engine-api.md: status table (content-error, invalid-input with `guidance`, repeated, correct, incorrect); graded fields per phase; `wrong`, `first`, `reasonCode` from the 14 codes listed in the contract, `evidence` from the trace; `consequences: null` for now (filled in US4) (depends on T017, T018)
- [X] T020 Run `node --test tests/` and record the engine results (counts and any failure) in `docs/verification.md` under SC-001; all fixtures must pass before Phase 3

### Shared state and rendering base

- [X] T021 [P] Write `tests/state.test.js` core cases: `createSession` starts on `title`; `choose` updates the answer only; `submit` with `invalid-input` leaves `attempts` unchanged; incorrect adds 1 and keeps choices; an unchanged resubmission adds nothing (X6); correct sets `completed` and adds 1; `submit` after completion changes nothing; `next` is rejected before completion
- [X] T022 Implement `engine/state.js` per data-model.md "Session state" and contracts/engine-api.md: `RoundProgress` {`completed`, `attempts`, `hintTier`, `assisted`, `lastGraded`, `answer`}, `Session` {`currentLevel`, `currentRound`, `view`, `artAvailable`, `screen`, `progress`}, and the reducers `createSession`, `choose`, `submit`, `next` (pure; each returns a new session) (depends on T019, T021)
- [X] T023 [P] Implement `render/board.js` schematic mode: one `<svg>` drawn from `topology` and `pos`: circles for islands with live `<text>` (name, priority, MAC), lines for links with speed and cost text, a gate marker at each link end with its Port ID text; role shown by shape and text (lantern = root port, pennant = designated, closed portcullis bar = blocked, crown = root); options `{ view, labels }` where `labels: "hidden"` omits every value `<text>` (R10, X4); emits `select-island` and `cycle-gate` events; never reads engine internals; plus a `lit` state: after a correct submission, forwarding links are drawn solid and heavier with a "Forwarding" label, the root shows its crown, and each blocked end shows "Blocked, still hears BPDUs" (static; satisfies AC2 "the tree lights up" in the schematic view; birds in T071 add to it)

**Checkpoint**: The engine passes every fixture; state and schematic board exist. User stories can begin.

---

## Phase 3: User Story 1 - Make and understand a decision (Priority: P1) 🎯 MVP

**Goal**: The Triangle (3-1) is playable in the schematic view: briefing, board, Ledger, submit, explanation, retry, Next.

**Independent Test**: Play round 3-1 in the schematic view; submit the AC2 tree and the AC3 tree, and compare grading and explanations with `tests/fixtures/cases.json`.

### Tests for User Story 1

- [X] T024 [P] [US1] Write `tests/feedback.test.js`: for the 3-1 correct case, `explain()` names the Bridge ID tie-break; for the 3-1 wrong-shape and AC3 cases, the text contains the fixture `referenceText` (a Bridge ID may appear in full where the reference shows the MAC only; contracts/engine-api.md); for `invalid-input`, the guidance names the missing port or island

### Implementation for User Story 1

- [X] T025 [US1] Implement `engine/feedback.js` `explain(evaluation, templates)` → `{ heading, text, values }`, filling the template for `reasonCode` from `evidence`; correct answers name the deciding rule; after a correct submission include root path costs per island (FR-013); after a wrong submission show only the costs the first-step explanation compares (SC-001 wording), never the full table
- [ ] T026 [US1] Create `data/levels.json` with `schemaVersion: 1`, `costTable` `{ "10M": 100, "100M": 19, "1G": 4, "10G": 2 }`, the `sources` verified in T009 (with `verifiedBy`, `verifiedOn`), `templates` for `designatedByBid`, `oneEndBlocks`, `rootBridgeAllDesignated` and the correct-answer text, and level L3 with round `L3-R1` "The Triangle" exactly as in contracts/levels-schema.md, `locked: { "root": "aerie" }`, and two hints (method; worked step) (depends on T011)
- [ ] T027 [US1] Write the L3 briefing in `data/levels.json`: port roles Root, Designated and Blocked ("RSTP calls this an Alternate port"), the designated-port tie-break, a worked example on a topology different from both L3 rounds, `sourceIds` citing verified sources only
- [X] T028 [US1] Write the first briefing (L1) in `data/levels.json` and render it before any challenge (AC1): Bridge ID = priority + MAC, "lowest wins", and the simplifications from spec.md (point-to-point links, one VLAN, one cost per link, converged topology, no timers or transitional states, no shared segments or Backup ports; FR-009)
- [X] T029 [P] [US1] Implement `ui/ledger.js`: a `<table>` with a caption, grouped by island, values in monospace; a crown radio group (disabled when the root is locked) and a role `<select>` per port (unset, Root, Designated, Blocked); locked values shown read-only; later steps not shown before submission (FR-008, X5); shares the session answer with the board
- [X] T030 [P] [US1] Implement `ui/panels.js` briefing panel and feedback panel: the feedback region is the `aria-live="polite"` element from T002, with a heading ("Correct" / "Not yet"), the explanation and root path costs; it stays until the player acts (FR-028)
- [X] T031 [US1] Implement `ui/controls.js` action bar: Submit (disabled after success), Next (enabled only after success), and board gate cycling (unset → root → designated → blocked); after Submit focus moves to the feedback heading, after Next to the new briefing heading (depends on T029, T030); on a correct evaluation, switch the board to the `lit` state
- [X] T032 [US1] After an incorrect submission, mark every entry in `evaluation.wrong` (FR-012) without revealing expected roles (C2, C3): in `render/board.js` outline each wrong gate (or the wrongly crowned island) with a dashed "Check this gate" marker and a live text label "Wrong", and highlight its link; in `ui/ledger.js` add a status cell "Wrong" on each wrong row; only the explanation of `evaluation.first` names a correct role, using the SC-001 wording (e.g. "Bastion's end is Designated"); `wrong[].expected` is never rendered, and correct roles appear only in the worked solution, which is recorded as assistance; text and shape, never colour alone; the marking clears when the player changes that choice; add a case to `tests/feedback.test.js` asserting that, for an answer with two or more wrong ports, the rendered feedback and labels name the expected role of `first` only
- [X] T033 [US1] Wire `main.js`: load → `validate` → `createSession` → title → L1 briefing → round view (board + Ledger + actions); show the content-error screen naming the round when validation fails (FR-004); in this phase Next after L1's briefing jumps to `L3-R1`, marked as temporary (removed in T041) (depends on T022, T023, T025, T031)
- [ ] T034 [US1] Validate in the browser and record in `docs/verification.md`: AC1 (first briefing), AC2 (correct tree lit and Bridge ID tie-break named), AC3 (misconception explained, completion unchanged, retry possible), AC4 (empty port gives guidance, attempts unchanged), each with date, browser and commit

**Checkpoint**: One complete round works in the schematic view: the MVP.

---

## Phase 4: User Story 2 - Learn from help and finish the game (Priority: P1)

**Goal**: All eight rounds in order, three help tiers, honest counters, summaries, Restart.

**Independent Test**: Play Level 1 end to end: hint, worked solution, wrong then right, Submit again after success, Next, Restart with Cancel and Confirm; the counters match expected values (SC-006).

### Tests for User Story 2

- [X] T035 [P] [US2] Extend `tests/state.test.js`: `openHelp(1)`, `openHelp(2)` and `openHelp(3)` raise `hintTier` and set `assisted` but never change the answer or `completed` (FR-017a); help after completion does not change `hintTier`; level completes after both rounds; `next` after the last round goes to the session summary; `requestRestart` + `cancelRestart` leaves the session identical; `confirmRestart` clears all progress and returns to the title/first briefing
- [X] T036 [P] [US2] Extend `tests/feedback.test.js`: `workedSolution(elect(topology), templates)` returns ordered steps (root, root ports by Bridge ID, links) whose values match the trace for 2-2, 3-2 and 4-2; every SC-001 mistake case's `referenceText` appears in `explain()` output
- [X] T037 [P] [US2] Add `tests/fixtures/trial-round.json` (a fifth `roles` topology not used in the game) and a test in `tests/content.test.js` that loads it as an extra round, validates it, and grades a correct and a wrong answer without any code change (C6)

### Implementation for User Story 2

- [X] T038 [US2] Add to `engine/state.js` the reducers `openHelp(tier)`, `requestRestart`, `confirmRestart`, `cancelRestart`, level completion, and the screens `levelSummary` and `sessionSummary` per the data-model state machine (depends on T035)
- [X] T039 [US2] Add `workedSolution(electionResult, templates)` to `engine/feedback.js`, generated from the trace only (X7, R9), plus templates for every remaining reason code: `rootPriorityFirst`, `rootMacNumeric`, `rootPortCostNotHops`, `rootPortSenderBid`, `rootPortSenderPid`, `rootPortLocalPid`, `designatedByCost`, `designatedByPid`, `failureReelect`, `failureUnblock`, `failureNewRoot` in `data/levels.json`
- [X] T040 [US2] Author levels L1, L2 and L4 and round `L3-R2` in `data/levels.json` using the topologies in `tests/fixtures/cases.json` (T010/T011): L1 phase `root` (rounds 1-1, 1-2; nothing locked); L2 phase `rootPorts` (2-1, 2-2; `locked.root`); L3-R2 parallel bridges (3-2); L4 phase `failure` (4-1 with `failure: { "links": ["ac"] }`, 4-2 "The Fall of Aerie" with `failure: { "bridges": ["aerie"] }`; nothing locked). Each level gets a briefing with a worked example on a different topology, verified `sourceIds`, and a note on long path-cost values in L2. Each round gets two hints (method; worked step). Every round uses the alphabetical names, and at least one round has the alphabetically first island lose (1-1, 1-2, 2-2, 4-2)
- [X] T041 [US2] Remove the temporary jump from T033 and wire progression in `main.js`: levels in order, two rounds each, Next only after success, level summary after each level, session summary after 4-2 (AC7)
- [X] T042 [US2] Implement the Level 4 flow in `main.js` and `render/board.js`: after the briefing, show the pre-failure tree computed by `elect()` on the original topology (display only), then show the failed links or island as fallen (schematic: dashed and greyed with a "fallen" caption; a Skip button); then clear all roles for the player; ports on failed links take no role (X8)
- [X] T043 [US2] Add Hint and Worked solution buttons to `ui/controls.js` and the read-only worked-solution side panel to `ui/panels.js`: Hint shows tier 1, then tier 2; Worked solution (tier 3) lists the steps from `workedSolution()` beside the board and never changes the answer (FR-017a)
- [X] T044 [US2] Add the level and session summaries to `ui/panels.js`: per round, completed, valid attempts and assisted, as three separate columns, plus session totals (FR-021); no points, lives, timers or streaks anywhere (FR-020)
- [X] T045 [US2] Add Restart to `ui/controls.js` with a confirmation dialog (Confirm / Cancel; Escape = Cancel) (AC8)
- [ ] T046 [US2] Validate in the browser and record in `docs/verification.md`: AC5–AC8, SC-006 (scripted counter checks), every round matching its reviewed case (SC-001), and the content-error case shown by loading a deliberately broken copy of `data/levels.json`

**Checkpoint**: The full game is playable in the schematic view from title to session summary.

---

## Phase 5: User Story 3 - Play with accessible controls (Priority: P1)

**Goal**: Every action by keyboard; the Ledger alone is enough; feedback is announced; reduced motion and narrow layout work.

**Independent Test**: A teammate completes all eight rounds using only the keyboard and the Ledger, then repeats one round with reduced motion and one at 360 px wide.

- [X] T047 [US3] Make board targets focusable in `render/board.js`: each island's crown target and each gate are real focusable controls with accessible names ("Aerie, priority 4096, MAC 02:00:00:00:00:0a, crowned root"; "Bastion port 128.2 toward Cinder, role Designated"); Enter or Space crowns or cycles (contracts/ui-contract.md)
- [X] T048 [US3] Enforce the focus order in `ui/controls.js`: title → map/Ledger toggle → view toggle → islands by Bridge ID → each island's ports by Port ID → Hint → Solution → Submit → Next → Restart (AC9, FR-027)
- [X] T049 [P] [US3] Add a map/Ledger toggle to `ui/controls.js`; the Ledger is the default view below 720 px wide (ui-contract.md Layout)
- [X] T050 [P] [US3] Narrow and laptop layouts in `style.css`: at 1280×720 the map takes about 60% of the width with the Ledger and actions beside it and feedback below, and Submit, Hint and Next are visible without scrolling the page; at 360 px wide the Ledger is the main view, dense values scroll inside a labelled region, and the action bar stays visible (SC-010)
- [X] T051 [P] [US3] Make roles distinguishable without colour in `style.css` and `render/board.js`: every role has an icon, a shape and a text label (lantern, pennant, portcullis with ear "still hears BPDUs"); a blocked gate looks closed
- [X] T052 [US3] Reduced motion in `style.css` and `render/board.js`: under `prefers-reduced-motion: reduce`, the Level 4 fall and any schematic highlight transitions become static with a caption carrying the same information; no animation delays feedback or blocks input (FR-030, FR-031)
- [ ] T053 [US3] Validate and record in `docs/verification.md`: AC9, AC10, SC-003 (keyboard plus Ledger only, all eight rounds), SC-010 at 1280×720 and 360 px, SC-011 (reduced motion), naming the browsers and OS used; state what was checked, with no claim of accessibility certification (C4)

**Checkpoint**: All P1 stories done; the game is fully playable and accessible in the schematic view.

---

## Phase 6: User Story 4 - See the consequence (Priority: P2)

**Goal**: Wrong full trees show storms, dark islands or highlighted gates with matching text.

**Independent Test**: In round 3-1, submit (a) nothing blocked, (b) a tree that strands an island, (c) both ends of Bastion–Cinder blocked, and check the storm, dark-island and no-storm outcomes and their text.

- [X] T054 [P] [US4] Write `tests/consequences.test.js`: on the Triangle, nothing blocked gives `loops: [["aerie","bastion","cinder","aerie"]]` (listed once, starting from the lowest Bridge ID); a tree blocking both Cinder ports gives `unreachable: ["cinder"]`; both ends of Bastion–Cinder blocked gives no loops and no unreachable islands; 4-2 hand-made wrong trees give the expected results from fixtures
- [X] T055 [US4] Implement `engine/consequences.js` `analyse(topology, answer)`: a link forwards if neither end is `blocked`; detect cycles in the forwarding graph and bridges with no forwarding path to the elected root (depends on T054)
- [X] T056 [US4] Set `consequences` in `engine/evaluate.js` for phases `roles` and `failure` only, and `null` otherwise (X10); extend `tests/evaluate.test.js` to assert this
- [X] T057 [US4] Add `consequenceText(report, names)` to `engine/feedback.js`: "Loop: Aerie → Bastion → Cinder → Aerie. Broadcast frames would circulate forever." (AC11); "<Island> is unreachable: it has no open path to the root." (AC12); "This tree would work, but it isn't the one STP elects." when no loop, nothing unreachable and the tree differs (AC13); extend `tests/feedback.test.js`
- [X] T058 [US4] Show consequences in the schematic view in `render/board.js` and `ui/panels.js`: loop links outlined with a storm pattern and a "Storm" label; unreachable islands dimmed with a greyed banner and an "Unreachable" label; the AC13 case reuses the wrong-port marking from T032; all with text, not colour alone
- [ ] T059 [US4] Validate and record AC11, AC12 and AC13 in `docs/verification.md`

**Checkpoint**: US1–US4 complete in the schematic view.

---

## Phase 7: User Story 5 - Play in the illustrated archipelago (Priority: P3)

**Goal**: Original isometric art for every concept, with provenance and a budget, and automatic fallback to the schematic view.

**Independent Test**: Play one round with all art, toggle to the schematic view and back, then play one round with `assets/` blocked.

**Starts only after US1's board layout and role states are proven with placeholder shapes (plan.md).**

### Tests for User Story 5

- [X] T060 [P] [US5] Write `tests/assets.test.js` per contracts/asset-manifest.md: every file in `assets/sprites/`, `assets/icons/` and `docs/*.webp|png` has exactly one manifest entry and every entry's file exists; `bytes` equals the size on disk; all provenance fields present; `licence` is `original`; AI-assisted entries record tool and prompt; budget lines hold (whole page ≤ 3.5 MB, runtime art ≤ 3 MB, any sheet ≤ 500 KB, code and data ≤ 300 KB, fonts 0 KB, card ≤ 1 MB, screenshot ≤ 500 KB); no `.svg` contains a `<text>` element with a technical value

### Implementation for User Story 5

- [X] T061 [P] [US5] Create the concept sheet (A15) in `assets/src/concept/` from spec.md art direction (palette, island silhouettes, gatehouse role states); record tool, prompt or source, date and author in `assets/src/concept/PROVENANCE.md`
- [X] T062 [US5] Model A1 (island, 3 shapes × 2 sizes, normal and dimmed), A2 (root beacon and crown, idle and ignite), A3 (gatehouse: neutral, lantern, pennant, portcullis; 2 directions plus mirroring), A4 (rope bridge: forwarding, idle, snapping), A6 (bird flight cycle 6–8 frames and perched) and A8 (island crumble frames) in `assets/src/loopfall.blend`, one collection per asset, shared role-colour materials (depends on T061)
- [X] T063 [US5] Write `assets/src/render.py`: one fixed isometric camera and light rig; renders every asset to transparent PNG at 2× into `assets/sprites/`, including the bird and crumble frame sheets; record the Blender version in the script header
- [X] T064 [US5] Optimise the renders in `assets/sprites/`: convert to WebP (keep PNG only where transparency artefacts appear), trim bounds; record each file's bytes
- [X] T065 [P] [US5] Create the SVG assets in `assets/icons/`: A5 speed-plaque icons (10 Mb, 100 Mb, 1 Gb, 10 Gb as icons; numbers stay live text), A7 storm segment and lightning arc with a static variant, A11 logotype (full and compact), A12 monochrome icons (crown, lantern, pennant, portcullis, ear, hint, restart; colour applied in CSS), A13 favicons (32 px and 180 px)
- [X] T066 [P] [US5] Add A9 sky backdrop (2–3 parallax layers, WebP) to `assets/sprites/` and A10 UI ornament (CSS where possible) in `style.css`; the schematic view's background is the CSS gradient (X3)
- [X] T067 [US5] Write `assets/manifest.json` per contracts/asset-manifest.md: one entry per shipped file with `id`, `file`, `bytes`, `runtime`, `concept` (the rule or world element it shows, FR-038), `anchor`, `alt`, `licence: "original"`, and `provenance` {`tool`, `toolVersion`, `source`, `prompt`, `script`, `date`, `author`, `aiAssisted`}, plus the `budget` block; run `node --test tests/` until `assets.test.js` passes
- [X] T068 [US5] Implement `render/sprites.js`: load the manifest and preload every `runtime: true` entry without blocking play; the round opens at once in the schematic view; when every runtime asset has loaded, switch to the illustrated view unless the player has chosen the schematic view, keeping the answer and focus; if the manifest or any asset fails, set `artAvailable = false` via `markArtUnavailable`, stay in the schematic view and show a short note (X3, FR-035); record in `docs/verification.md` that a round can be submitted before preloading finishes (plan: Performance Goals)
- [X] T069 [US5] Illustrated mode in `render/board.js`: islands, gatehouses and bridges as `<image>` sprites at their manifest anchors, the rope bridge as a stretched repeating segment with an SVG line fallback, banners and Port IDs as live `<text>`; islands at least 96 px across at 1280×720; labels positioned from layout data so they never overlap bridges
- [X] T070 [US5] Add the view toggle (illustrated ↔ schematic) to `ui/controls.js`, sharing one answer; forced to schematic when `artAvailable` is false (US5 scenario 1)
- [X] T071 [US5] Implement `render/effects.js`: messenger birds from the root's beacon along every forwarding bridge, perching on each blocked gate (correct answer); storm ring on loop bridges (AC11); dimming and drifting for unreachable islands (AC12); bridge snap and island crumble for Level 4; idle bobbing (1–2 px) and drifting clouds; each ≤ 1.5 s, never blocking input, and replaced by its static variant plus caption under reduced motion
- [X] T072 [US5] Review every role sprite at 50% zoom and through a colour-vision simulator (protanopia, deuteranopia, tritanopia); fix failures; record the review in `docs/verification.md`
- [ ] T073 [US5] Validate and record in `docs/verification.md`: US5 scenarios 1–4, SC-007 (complete a round with `assets/` blocked in the browser's request blocking), SC-012 (manifest test passes and measured page weight is within budget)

**Checkpoint**: All five user stories are complete.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Packaging, release evidence and the checks that span stories

- [X] T074 [P] Capture the README screenshot to `docs/screenshot.webp` using `render/board.js` with `labels: "hidden"` (FR-039, X4); add it to `assets/manifest.json` with `runtime: false`, alt text and provenance; ≤ 500 KB
- [X] T075 [P] Optional (first to cut, plan X1): render the A14 Arcade card (16:9, ≤ 1 MB) from a real game scene with `labels: "hidden"` into `docs/arcade-card.webp`; add it to the manifest with `runtime: false`
- [X] T076 Write `README.md` from the root README template: the pitch, what you'll learn (LO1–LO4), the exact run and test commands from quickstart.md, controls, progress rules, the technical model with its simplifications and excluded behaviour (C1), the verified references from T009, how it was built (stack, Spec Kit, AI tools used and where their origin is recorded), the verification table linking to `docs/verification.md`, known limitations, credits and licence; remove every placeholder and the attendee block
- [ ] T077 Check that spec.md, plan.md, tasks.md and README.md describe the same game (C7); fix any drift in the document that is wrong
- [ ] T078 Run every scenario in quickstart.md (1–16, including SC-005 feedback timing) in two browsers and record each result in `docs/verification.md` (pass, fail or not run; never report an unrun check as a pass)
- [X] T079 SC-008 self-contained check: play a round with the network panel open; confirm every request goes to the project's own origin; record it
- [ ] T080 Content review: check every shipped briefing, hint template and explanation against the verified sources (SC-009) and record reviewer and date per level in `docs/verification.md`
- [ ] T081 Constitution evidence review by a teammate who did not implement the engine. C2: map each player action to LO1–LO4 (crown → LO1; mark a root port → LO2; set Designated or Blocked → LO3; rebuild after a fall → LO4; hint and solution → assistance) and describe what a deliberate mistake in round 2-2 taught. C6: trace one answer (round 2-2, Drift `128.1`) from `data/levels.json` through `elect()` and `evaluate()` (`reasonCode: rootPortSenderBid`, evidence values) to the rendered feedback text. Record both under C2 and C6 in `docs/verification.md`; before release, every C1–C8 row has a result
- [ ] T082 Playtest with at least three first-time players: record the median first playthrough time (target ≤ 15 minutes, SC-002) and whether each tester could name the election step behind a deliberate mistake (SC-004)
- [ ] T083 Fresh-checkout run: another person clones the repository and follows only README.md to run the game and the tests; record the outcome (C7)
- [ ] T084 [P] Optional: publish on GitHub Pages and record in `docs/verification.md` that data and assets load under the repository subpath (R11)

---

## Dependencies & Execution Order

### Phase dependencies

- **Setup (Phase 1)**: none.
- **Foundational (Phase 2)**: depends on Setup. T009 → T010 → T011 must finish before T026 and T040 (content) and before any briefing cites a source. Engine tests T012–T015 come before T016–T019. T020 gates Phase 3.
- **US1 (Phase 3)**: depends on Phase 2. This is the MVP.
- **US2 (Phase 4)**: depends on US1 (it extends `data/levels.json`, `engine/state.js`, `engine/feedback.js` and `main.js`).
- **US3 (Phase 5)**: depends on US1; best done after US2 so the keyboard check covers all eight rounds (SC-003).
- **US4 (Phase 6)**: depends on Phase 2 and US1; independent of US2 and US3 except for shared files (`engine/evaluate.js`, `engine/feedback.js`, `render/board.js`).
- **US5 (Phase 7)**: depends on US1 (board layout and role states proven with placeholder shapes); effects T071 also need US4 (consequence results).
- **Polish (Phase 8)**: depends on every story to be shipped.

### Story completion order

US1 → US2 → US3 → US4 → US5 → Polish. US4 can run in parallel with US2 or US3 if a second person takes it, coordinating on the shared files.

### Within each story

Tests first, confirmed failing → engine → data → UI → browser validation recorded in `docs/verification.md`.

---

## Parallel Examples

```text
# Phase 1: after T001
T002 index.html | T003 style.css | T004 tests/index.html | T005 tests/shim/* | T006 tests/zero-tests.guard.js | T007 docs/verification.md | T008 main.js

# Phase 2 tests together
T012 bridgeid.test.js | T013 election.test.js | T014 content.test.js | T015 evaluate.test.js

# US1 UI pieces once T025 is done
T029 ui/ledger.js | T030 ui/panels.js

# US2 tests together
T035 state.test.js | T036 feedback.test.js | T037 trial-round.json + content.test.js

# US3 styling
T049 map/Ledger toggle | T050 layouts | T051 role shapes

# US5 art tracks
T061 concept sheet | T065 SVG icons | T066 backdrop | T060 assets.test.js
```

---

## Implementation Strategy

### MVP first (US1)

1. Phase 1 Setup.
2. Phase 2 Foundational, including the slice 0 gates (verified references, reviewed fixtures).
3. Phase 3 US1: The Triangle playable in the schematic view.
4. **Stop and validate** AC1–AC4; record the results.

### Incremental delivery

1. US2 → full eight-round game in the schematic view (plan slice 3).
2. US3 → accessible and responsive (slice 4).
3. US4 → consequences (part of slice 5's consequence visuals, done first in the schematic view).
4. US5 → illustrated archipelago (slice 5).
5. Polish → README, evidence, playtest (slice 6).

### Scope cuts (plan X1; never cut correctness, feedback or the Ledger)

1. Effects polish: A7 and A8 become static (T071 reduced to static variants).
2. Asset variants: one island shape (T062).
3. The optional Arcade card (T075).

Round 4-2 cannot be cut without a constitution amendment.

---

## Notes

- [P] = different files with no dependency on unfinished tasks.
- Expected values in tests come from `tests/fixtures/cases.json` only.
- Keep failed and unrun checks visible in `docs/verification.md` (C7).
- Commit after each task or logical group.

## Implementation notes (2026-12-07)

- Test command: `node --test tests/` fails on Node 26 ("Cannot find module"). Use `node --test 'tests/*.test.js'` (quickstart.md and plan.md updated).
- File names differ from T005/T006: the shims are `tests/shim/node-test.js` and `tests/shim/node-assert.js`, and the guard is `tests/zero-tests.guard.test.js`, so that the Node runner's file patterns pick up the guard and skip the shims.
- Added `tests/smoke.html`: a scripted UI playthrough of all eight rounds through the Ledger (53 checks), used for the partial browser evidence in `docs/verification.md`.
- Added reason code `rootPortOnly` and the trace `deciding` values `priority`, `mac` and `only` (contracts/engine-api.md and data-model.md updated).
- T026 and T027 left open: `data/levels.json` ships unverified sources (`verifiedBy: null`) and briefings with `sourceIds: []` until T009 is done.
- T034, T046, T053, T059, T073 and T078 left open: automated checks ran in one headless Chromium only; see `docs/verification.md` for what passed and what was not run.
- US5 art (2026-12-07, Blender 5.3.0 via the Blender MCP add-on; the plan said 4.x): `assets/src/build_scene.py` builds A1 (3 shapes × 2 sizes, normal and dimmed), A2 (idle, ignite), A3 (neutral, lantern, pennant, portcullis; one direction, mirrored in SVG), A4 (forwarding, idle, snapping tiles), A6 (6-frame flight sheet, perched), A8 (6-frame crumble sheet) and A9 (two tileable cloud layers; the sky gradient is CSS). `assets/src/render.py` renders them straight to WebP; collections named `*_f<n>` become one horizontal sprite sheet. 26 sprites, 180 KB, all `runtime: true`.
- T069: the illustrated board squashes the map vertically to match the dimetric sprites, puts gates on the island rims, tiles the plank sprite along each bridge and keeps every value as live text. Labels in both views are placed by computed clearance from their bridge and slid along it until clear of other labels, islands and bridges; the viewBox grows to fit every label. The smoke test checks this in every round (unsolved, solved and one wrong answer) in both views. Smallest island at 1280×720: 100 px.
- T071: birds (Designated end to root port, 1.3 s), perched birds on blocked gates (static, kept under reduced motion), crumble (1.2 s), bridge snap (1.2 s), unreachable drift (1.4 s), storm dash (1.4 s), bobbing and cloud drift. One-shot effects play once per round; all motion stops under reduced motion (0 animations measured).
- T072: the colour-vision review failed at 50% zoom (lantern and portcullis unreadable); the lantern became a roof-top diamond and the portcullis a pale grid. Results in `docs/verification.md`.
- 2026-12-08: gate labels away from their gate get a dotted leader (both views). Browser tests and smoke also pass in headless Firefox 161; Safari not run.
- 2026-12-08, T064: `assets/src/trim.py` (headless Blender) crops each sprite to its visible pixels plus 4 px and moves its anchor to match; sheets are cropped by the union of their frames; bridge tiles and sky layers keep their repeat width. All WebP; no PNG needed. 180 KB → 176 KB. Trimming showed that the earlier "smallest island 100 px" counted transparent padding (the visible island was 70 px), so the islands, gate rims, gates and beacon were enlarged (island scale 0.86 → 1.2): smallest visible island now 98 px.
- T065: A5 speed plaques (1–4 bars, number stays text), A7 lightning arc (on loop bridges; flickers only when motion is allowed) and cloud segment (made, unused), A11 compact logotype (unused), A12 icons (crown, lantern, pennant, portcullis, ear, hint, restart) as CSS masks coloured in CSS, A13 favicons at 32 and 180 px (PNG, from the SVG). Icons sit in the Ledger and on Hint and Restart; the board's speed labels have no plaque.
- T066: A10 is CSS only: gilt inner rule and corner studs on panels, hover and pressed button states; the focus ring was already set.
- T074/T075: `assets/src/capture.html` draws a real solved round with `labels: 'hidden'`; captured in headless Brave to `docs/screenshot.webp` (30 KB, L2-R2) and `docs/arcade-card.webp` (53 KB, 1600×900, L4-R1 with the logotype), both `runtime: false` in the manifest.
