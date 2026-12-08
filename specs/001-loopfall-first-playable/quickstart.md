# Quickstart: Run and Validate Loopfall

A guide to running the game and proving each behaviour once the slices in [plan.md](plan.md) are
implemented. Record each result (pass, fail or not run, with date, browser and OS, and commit) in
`docs/verification.md`. A check that has not run is never reported as a pass (C7).

## Prerequisites

- Python 3 (local static server)
- Node.js 22 LTS or later (engine, state and asset tests)
- A current desktop browser; a second browser for the cross-check

## Run

From the repository root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1    # Windows: py -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000. Opening `index.html` with `file://` is not supported.

## Automated checks

```sh
node --test 'tests/*.test.js'
```

(Node 26 no longer accepts a bare directory argument, so the plan's `node --test tests/` fails
with "Cannot find module"; the quoted glob works on Node 22 and later.)

Expected: every test passes and the count is above zero. The browser runner at
http://127.0.0.1:8000/tests/ shows the same totals and lists failed case IDs (asset tests show as
"Node only").

| Suite | Proves |
| --- | --- |
| `election.test.js`, `evaluate.test.js` | Every SC-001 case, including 4-1 and the three 4-2 cases (SC-001) |
| `feedback.test.js` | SC-001 reference sentences appear in the feedback (X11) |
| `consequences.test.js` | Loop and unreachable detection (AC11–AC13) |
| `content.test.js` | Duplicate Bridge ID, duplicate Port ID, cost 0, disconnected topology and a later-step lock are rejected with the round named; the trial round loads by data only (C6) |
| `state.test.js` | Invalid input and unchanged resubmission add no attempt; completion once; help is recorded; Next and Restart/Cancel (AC4–AC8, SC-006) |
| `assets.test.js` | Manifest ↔ disk, provenance, licence, every budget line (SC-012) |

## Manual scenarios

1. **Fresh start (AC1)**: load the page and press Start. The first briefing (Bridge IDs and
   "lowest wins") appears before any challenge.
2. **The Triangle, correct (AC2)**: in round 3-1, set the roles from AC2 and submit. Expect
   "Correct", the tree lit, an explanation naming the Bridge ID tie-break, and Next enabled.
3. **The Triangle, wrong (AC3, AC13)**: set Bastion `128.2` Blocked and Cinder `128.2`
   Designated; submit. Expect no storm, the Bastion–Cinder bridge highlighted, the misconception
   explained, and attempts +1. Submit again unchanged: the same feedback, attempts unchanged.
4. **Loop (AC11)**: leave nothing blocked; expect a storm and "Loop: Aerie → Bastion → Cinder →
   Aerie."
5. **Incomplete (AC4)**: clear one role; submit. Expect guidance naming the port, attempts
   unchanged.
6. **Help (AC5, FR-017a)**: open Hint twice, then Worked solution. The board choices are
   unchanged; the summary shows the round as assisted.
7. **Level 4 (round 4-2)**: watch (or skip) the fall of Aerie; crown Cinder and submit. Expect
   feedback naming Bastion's lower Bridge ID. Then submit the elected tree from spec.md.
8. **Finish and restart (AC7, AC8)**: complete all rounds to the session summary; press Restart,
   then Cancel (nothing changes), then Restart → Confirm (back to the first briefing).
9. **Keyboard and Ledger only (AC9, SC-003)**: complete all eight rounds without a pointer, using
   only the Ledger. Note the focus order.
10. **Reduced motion (AC10, SC-011)**: enable reduced motion in the OS; repeat scenarios 3, 4 and
    7. Each effect is static with a caption carrying the same information.
11. **Viewports (SC-010)**: at 1280×720 and at 360 px wide, Submit, Hint and Next are visible
    without scrolling the page; the Ledger is the main view at 360 px.
12. **Assets blocked (SC-007, X3)**: block `assets/` in the browser's developer tools (request
    blocking) and reload. The schematic view appears with a note; complete one round.
13. **Self-contained (SC-008)**: with the network panel open, play a round. Every request is to
    the project's own origin.
14. **Page weight (C8)**: after a full session, the network panel's total resource size is within
    the whole-page budget in plan.md.
15. **Fresh checkout (C7)**: another person clones the repo and follows README only.
16. **Feedback within 1 second (SC-005)**: in the browser's performance panel, record Submit →
    feedback text visible, for a correct and a wrong answer in every level, both with and without
    reduced motion. Every measurement is ≤ 1 s. Controls respond while effects play.

## Reviews (human)

- Second-person review of `tests/fixtures/cases.json` against the references (slice 0).
- Source sections verified (research R1) before any briefing cites them (SC-009).
- Legibility at 50% zoom and a colour-vision simulation for every role sprite (slice 5).
- Playtest with at least three first-time players; median time recorded (SC-002) and whether each
  could name the step behind a deliberate mistake (SC-004).
