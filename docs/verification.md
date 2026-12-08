# Loopfall verification record

Results are **pass**, **fail**, **partial** or **not run**. An unrun check is never reported as a pass.

**Last checked:** 2026-12-07, uncommitted working tree on `main` (after `6d83ef3`).
**Environment:** macOS (Darwin 27.2), Node v26.3.0, Brave Browser (Chromium) in headless mode, driven over
the DevTools protocol from a local script; then Brave 158 (Chromium) in a normal window at 1496×695, driven
through the Claude in Chrome extension with real mouse clicks and key presses. **Both runs use the same
engine (Chromium).** On 2026-12-08 the browser tests and the smoke test also ran in **Firefox 161 (Gecko)**,
headless, driven over WebDriver BiDi from a local script. **Safari (WebKit) was not run.** No checks were run by a human tester. Every browser result below comes
from scripted, automated checks, not from a person playing the game.

## How to rerun

```sh
node --test 'tests/*.test.js'                     # engine, content, state, consequences, feedback, assets
python3 -m http.server 8000 --bind 127.0.0.1
# then open http://127.0.0.1:8000/tests/          (same engine tests in the browser)
#      and  http://127.0.0.1:8000/tests/smoke.html (UI playthrough through the Ledger)
```

`node --test tests/`, the command in the plan, fails on Node 26 with "Cannot find module …/tests".
Use the quoted glob above.

## Automated results

| Suite | Result | Notes |
| --- | --- | --- |
| `node --test 'tests/*.test.js'` | **pass**: 121 tests, 0 failed | bridgeid, election, content, evaluate, consequences, feedback, state, assets (now also: every runtime sprite has an anchor and size; the board's sprites exist; every sprite ≤ 500 KB), zero-tests guard |
| `tests/index.html` (headless Chromium; Brave 158 window) | **pass**: 114 tests, 0 failed | Same modules without the 5 asset tests and the guard, which need `node:fs` |
| `tests/smoke.html` (headless Chromium, 1280×720) | **pass**: 75 checks, 0 failed (4 runs in a row) | Plays all 8 rounds through the Ledger only, with one invalid and one wrong submission, Hint, Restart Cancel and Confirm. Now also: the illustrated view loads, the toggle switches both ways and keeps focus, islands ≥ 96 px in every round, and no board label overlaps another label, a bridge or the board's edge (every round unsolved and solved, plus the wrong answer) |
| `tests/index.html` and `tests/smoke.html` in headless Firefox 161 (rerun 2026-12-08 after T064–T075) | **pass**: 114 tests; 75 checks, 0 failed | Illustrated view, smallest island 100 px, all label checks clear. Screenshots of L4-R2 solved and the L3-R1 loop answer match Chromium. Not run in Firefox: art blocked, reduced motion |
| `tests/smoke.html` with `*/assets/sprites/*` blocked | **pass**: 71 checks, 0 failed | Schematic view, toggle disabled with a note; the same label checks pass in the schematic view. See SC-007 |
| `tests/smoke.html` in a Brave 158 window | **pass** earlier (53 checks), **not rerun** after the illustrated view | |

## Hands-on session (Brave 158 window, real input)

Played Level 1 and Level 2 Round 1 with real mouse clicks and keys:

- L1-R1: crowned Aerie (lowest MAC, wrong) → "Not yet", "Priority is compared first and lower wins. 4096 beats 61440…", Aerie marked Wrong on the map and in the Ledger. Crowned Bastion → Correct, tree lit, root path costs shown.
- Keyboard only: from the feedback heading, Tab → Next round, Enter → L1-R2 with focus on the round heading; Tab visits islands in Bridge ID order (Cinder …0f:ff first); Space crowned Cinder; Tab → Aerie → Bastion → crown radios → Ledger → Hint → Submit; Enter → Correct, focus on the feedback heading.
- Restart → dialog → Escape: dialog closed, session unchanged.
- Level 1 summary: Round 1 with 2 valid attempts, Round 2 with 1, no assistance.
- L2-R1: marked Bastion's direct link (cost 19) as its root port → the "costs, not hops" explanation; fixed by clicking gates → Correct.

Defects found and fixed in this session (rechecked in the same window):

1. The worked-solution "next best costs" figure could be a path that loops back through the island itself (L2-R1 Cinder showed 12; the real alternative is 4 + 19 = 23). Explanations now use the cheapest path that does not pass back through the island, or say that every other path comes back through it. The election itself is unchanged. Covered by a new test in `tests/feedback.test.js`.
2. Focus was lost after cancelling Restart (Escape or Cancel); it now returns to the Restart button.
3. The crowned island's "Root" label overlapped a gate label; it now sits inside the island.
4. Briefing examples said "Worked example" twice (heading and text).

## Illustrated view (T069, T071), 2026-12-07

Checked in the Brave 158 window and headless Chromium:

- Every round, unsolved, solved and after each of the 12 wrong-answer fixtures, in both views: no label overlaps another label, and none is clipped. (A temporary in-page script, the same check as the smoke test's; removed afterwards.)
- Smallest island at 1280×720: **correction (2026-12-08)**: the 100 px recorded here on 2026-12-07 measured the sprite's box, including transparent padding. After the trim pass (T064) the same measure gives the visible island: it was 70 px, below the 96 px requirement. Islands were enlarged; the smallest is now **98 px** (L2-R2 and L4-R2), in Chromium and Firefox.
- Effects, measured: birds fly every forwarding bridge from the Designated end to the root port and are gone after 1.3 s; a perched bird sits on each blocked gate; the Level 4 crumble steps through 6 frames in 1.2 s; fallen bridges sag (1.2 s); unreachable islands drift (1.4 s); islands bob; clouds drift. With `prefers-reduced-motion: reduce`: 0 animations, no birds in flight, no crumble; the perched bird (static) stays.
- Requests: 49, all to `http://127.0.0.1:8000`.

Defects found and fixed while building it:

1. The SMIL `<animate>` on dynamically created sprite sheets never advanced in Chromium; effects now use `requestAnimationFrame` and the Web Animations API.
2. Value labels placed beside islands extended past the viewBox. They were not cut off at 1280×720 only because the board was height-limited; on a width-limited board they would have been. Values now go above or below the island, and the viewBox grows to cover every label. This changed the **schematic** view too.
3. Schematic labels overlapped in solved boards ("Forwarding" on gate labels; the twin bridges' gate labels ran together). Both views now use one placement method: the link label outside the shape, gate labels inside, each set off its bridge by a computed clearance and slid along it until clear of other labels, islands and bridges.
4. Intermittent smoke failures: one dropped sprite request disabled all art (each sprite now gets one retry, and the reason is logged when art is unavailable), and the first screen could take over 3 s with a cold cache (the test now waits up to 15 s).

Readability fix (2026-12-08): on the triangle, four gate labels used to share one row above the bottom bridge, so a player could pair a label with the wrong gate. Every label that sits away from its gate now has a thin dotted leader to that gate, in both views. Placement avoids leaders crossing labels, and later labels keep clear of earlier leaders; the smoke test checks that no leader crosses a label.

## Remaining US5 art (T064–T066, T074, T075), 2026-12-08

- Trim pass, icons, storm arc, favicons, panel ornament, screenshot and card: smoke 75/75 (Chromium, Firefox), 71/71 with sprites blocked, browser tests 114/114, Node 121/121.
- Reduced motion on the loop board (three storm arcs): 0 animations.
- Icons were checked by screenshot in the Ledger (crown, lantern, pennant, speed bars) and on Hint and Restart, in Chromium and Firefox. They are decorative (`aria-hidden`); the text beside each carries the meaning. The colour-vision review (T072) was not repeated for the new icons.
- `docs/screenshot.webp` 29,496 bytes (≤ 500 KB) and `docs/arcade-card.webp` 53,002 bytes (≤ 1 MB), both with every value label hidden.

## Board fixes from play feedback, 2026-12-08

- Clouds no longer jump back when the board redraws: drift and island bobbing follow a page-wide clock. In the Brave 158 window, three real island clicks redrew the backdrop; the largest frame-to-frame cloud move was 0.09 px.
- No focus box after a mouse click on the map; Tab still shows the board's own ring (checked in the Brave window).
- Twin Bridges (L3-R2): the two bridges were about 17 units apart and their gatehouses overlapped. Now the smallest gap between two gates' click areas is 34 px (illustrated) and 26 px (schematic); real clicks in the Brave window each set the intended gate.
- Every round now uses the same game area (720×504 px at 1280×720 in both views, before: 189–504 px); the map is scaled to fit and centred. Smoke 75/75, 71/71 with sprites blocked.

## Colour-vision review (T072), 2026-12-07

Method: the board in the Brave 158 window with SVG `feColorMatrix` filters (Machado, Oliveira & Fernandes 2009, severity 1.0: protanopia, deuteranopia, tritanopia; plus greyscale), at 100% and at 50% zoom (CSS `zoom: 0.5` on the board). States: L3-R1 with the AC3 mistake (Wrong rings), L3-R1 solved (all three roles, perched bird) and the loop answer (Storm).

| Check | 100% | 50%, before | 50%, after fix |
| --- | --- | --- | --- |
| Root port (lantern) vs neutral gate | pass | **fail**: the lantern beside the door was about 6 px and lost | pass: a large glowing diamond on the roof, matching the schematic diamond |
| Designated (pennant) | pass (flag shape; it turns grey under protan/deutan) | pass | pass (larger flag) |
| Blocked (portcullis) | pass | **fail**: grey bars on a dark arch blurred into a panel | pass: pale two-bar, two-rail grid on the dark arch |
| Wrong marks | pass: red becomes olive under protan/deutan and grey in greyscale, but the dashed ring and the word "Wrong" remain | pass | pass |
| Storm, Forwarding, Fallen, Unreachable | pass: all are words; storm also a dashed line | pass | pass |

Every role is also written as text beside its gate in both views, so no role depends on colour or on the sprite alone. Not done: a review by a person with a colour-vision deficiency.

Note: `python3 -m http.server` lets the browser cache modules. After editing files, reload with the cache bypassed, or results may come from old code (one browser-test run showed 113/114 for this reason; it passed on reload).

## Acceptance criteria

| ID | Result | Evidence |
| --- | --- | --- |
| AC1 first briefing | **pass** (automated) | smoke: Start opens the Level 1 briefing, which explains the Bridge ID and the simplifications |
| AC2 Triangle correct, lit, tie-break named | **pass** (automated) | feedback.test "names the Bridge ID tie-break"; smoke: L3-R1 graded Correct, `.board.lit` present, text contains "Bridge ID tie-break" |
| AC3 misconception explained, retry | **pass** (automated) | evaluate/feedback fixtures `3-1-ac3`, `3-1-wrong-shape`; smoke: "Not yet", "Only one end of a link blocks", Wrong markers, Next disabled, then a correct retry |
| AC4 guidance for missing input, no attempt | **pass** (automated) | evaluate.test invalid-input cases; state.test "invalid input leaves attempts unchanged"; smoke: empty submit gives "Almost ready…", summary shows 2 attempts for L3-R1 |
| AC5 hint tiers | **pass** (automated) | state.test help tiers; smoke opens Hint. Hint *wording* has not been reviewed against sources (see SC-009) |
| AC6 attempts, duplicate Submit | **pass** (automated) | state.test "correct completes once", "unchanged resubmission adds nothing" |
| AC7 progression and summaries | **pass** (automated) | state.test full playthrough; smoke: level summaries, then the session summary with 8 completed rounds |
| AC8 Restart confirm/cancel | **pass** (automated) | state.test; smoke: dialog opens, Cancel keeps the summary, Confirm returns to the Level 1 briefing |
| AC9 focus and accessible names | **partial** | Real key presses in a Brave window: a full L1-R2 round played by keyboard (see Hands-on session). Real Tab presses (CDP) in L3-R1: map toggle → gates in Bridge ID/Port ID order → Ledger selects → Hint → Submit → Restart; disabled controls are skipped. Enter and Space cycle a gate's role and keep focus. Not checked with a screen reader. The Ledger sits between the board ports and Hint in the tab order (the spec's order has no Ledger position) |
| AC10 feedback text, persistence | **partial** | Feedback is text with a heading and stays until the next action; focus moves to the feedback heading (smoke). The polite live region was not checked with a screen reader |
| AC11 loop | **pass** (engine and text, automated); both views **checked by screenshot** | consequences.test, feedback.test exact sentence; screenshots show the Storm label and dashed storm line on all three Triangle bridges (illustrated and schematic) |
| AC12 unreachable | **pass** (engine and text, automated) | consequences.test `3-1-unreachable`; in both views the `3-1-unreachable` board was label-checked (no overlaps); the dimmed sprite and drift were measured but not judged by a person |
| AC13 works but wrong | **pass** (automated) | feedback.test exact sentence; visible in the L3-R1 and L3-R2 screenshots |

## Success criteria

| ID | Result | Evidence |
| --- | --- | --- |
| SC-001 hand-worked cases | **partial** | All 20 cases in `tests/fixtures/cases.json` pass (election, verdict, reason code, reference text). `reviewedBy` is `null`: the **second-person review (T011) has not been done**, and the IEEE/Cisco references were not verified (T009) |
| SC-002 median playthrough ≤ 15 min | **not run** | Needs three first-time players (T082) |
| SC-003 keyboard and Ledger only, all 8 rounds | **partial** | The smoke test completes all 8 rounds through Ledger controls only, but with scripted events, not real key presses. Keyboard focus order was checked in one round (AC9) |
| SC-004 testers name the election step | **not run** | Playtest (T082) |
| SC-005 feedback within 1 s | **pass** (automated) | smoke: 2–4 ms from Submit to feedback in every round, headless Chromium on a laptop. The L3-R1 figure is unreliable: an earlier "Not yet" heading was already on screen when timing began |
| SC-006 counter checks | **pass** (automated) | state.test: wrong, repeated, invalid, hint, solution, help after completion, level completion, restart |
| SC-007 playable with art blocked | **pass** (automated) | smoke passes (71 checks) with `*/assets/sprites/*` blocked: the game stays in the schematic view, the toggle is disabled and a note says why. With art available it switches to the illustrated view (75 checks) |
| SC-008 self-contained | **pass** (automated) | Every request in the smoke run went to the local server (49 requests with the illustrated view). No fonts or CDNs |
| SC-009 sources cited, content reviewed | **fail / not done** | Sources in `data/levels.json` have `verifiedBy: null`, URLs and sections are marked "TODO: confirm (task T009)", and every briefing has `sourceIds: []`. No content review has been done (T080) |
| SC-010 1280×720 and 360 px | **partial** | Screenshots at 1280×720 (L2-R2, L3-R1, L3-R2, L4-R2): actions, Ledger and feedback are visible without page scroll when the feedback is short. With the worked solution or long feedback, the page scrolls; the action bar is sticky, so it stays visible. At 360×740 the Ledger is the default, has no horizontal scroll after the fix, and the action bar is visible. Only one browser was checked |
| SC-011 reduced motion | **pass** (automated) | With `prefers-reduced-motion: reduce` emulated, `document.getAnimations()` is 0 in the illustrated view after a correct answer (4 without it, plus 2 birds in flight) and in the Level 4 pre-fall view (7 without it, plus the crumble). No information is carried only by motion: "Forwarding", "Storm", "Fallen" and "Unreachable" are static text, and the perched bird is static |
| SC-012 asset record | **pass** (automated) | assets.test: manifest ↔ disk, bytes, provenance, budgets, anchors and sizes. 46 assets: 26 sprites (176 KB), 18 icons and favicons, the README screenshot and the Arcade card |

## Constitution evidence gates

| Gate | Result | Notes |
| --- | --- | --- |
| C1 correctness evidence | **partial** | Hand-worked cases pass; sources not verified (T009); second review not done (T011); no real-switch check |
| C2 action → outcome mapping | **not run** | Needs a teammate (T081). Implemented mapping: crown → LO1, root port → LO2, Designated/Blocked → LO3, rebuild after a fall → LO4, hint/solution → assistance |
| C3 feedback explains, never just reveals | **pass** (automated) | feedback.test: after a wrong answer only the first wrong step's role is named, and no cost table is shown; the full tree is shown only after a correct answer or in the worked solution (counted as assistance) |
| C4 accessible, playable without art | **partial** | See AC9, AC10, SC-007, SC-010, SC-011. No screen-reader test or human keyboard run |
| C5 no scores, timers or penalties | **pass** (by inspection) | No points, lives, timers or streaks in the UI; the summary shows completed, attempts and assistance separately |
| C6 static, self-contained | **pass** | SC-008 |
| C7 docs agree; fresh checkout | **partial** | README written from the implemented behaviour; fresh-checkout run by another person not done (T083) |
| C8 art budget and provenance | **pass** (automated) | Budgets and provenance pass for all 46 assets; screenshot and card are rendered with labels hidden (OC-2). The colour-vision review covered the board sprites, not the new Ledger icons |

## Not done in this pass

- T009 source verification, T011 second-person fixture review, T080 content review, T081 teammate evidence review, T082 playtest and T083 fresh checkout all need people.
- The illustrated view was checked in Chromium and Firefox, not Safari.
- T084 GitHub Pages: not published.
