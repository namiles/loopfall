# Loopfall

**Crown the root island, raise the right gates, and learn how Spanning Tree elects a loop-free network.**

Loopfall is a browser game for networking students who have met switches but not yet the Spanning Tree Protocol. You play as the Warden of a sky archipelago, where each floating island is a switch (a bridge) and each rope bridge is a link. You decide which island is the root and which gates stay open so that every island has exactly one way home. Each round explains the result, so you can use what you learned in the next challenge.

![Loopfall's illustrated map: four floating islands, Ridge crowned as the root, joined by rope bridges with gatehouses, one gate closed](docs/screenshot.webp)

A project from **NAF AC6 — Loop Engineering, Spec-Driven Development & the Future of VibeOps**.

| Project | Details |
| --- | --- |
| Status | Playable prototype: all 8 rounds play in an illustrated view (original Blender art) with a schematic fallback; content not yet source-reviewed (see Verification) |
| Networking topic | IEEE 802.1D Spanning Tree election: Bridge ID, root path cost, root ports, designated and blocked ports, re-election after a failure |
| Typical session | About 15 minutes (target; not yet playtested) |
| Live demo | Not published yet |
| Built by | [YOUR NAME / GITHUB HANDLE] |

## The challenge

In "The Triangle", three islands are joined by 1 Gb/s bridges (cost 4 each). Aerie (4096 · 02:00:00:00:00:0a) is already crowned root. Bastion and Cinder both reach it for cost 4. You set a role on every gate: Root (way home), Designated or Blocked. If you block Bastion's end of the Bastion–Cinder bridge, the game explains that both ends tie on cost, that Bastion's lower Bridge ID wins the tie, and that only one end of a link blocks. It marks the gates to check, without giving away their roles. Leave every gate open and the three bridges turn into a storm: "Loop: Aerie → Bastion → Cinder → Aerie."

## What you'll learn

| By the end, you can… | You'll practice by… |
| --- | --- |
| Pick the root bridge by comparing priority, then MAC (LO1) | Crowning one island in Level 1 |
| Choose each bridge's root port by cost, then sender Bridge ID, sender Port ID and own Port ID (LO2) | Marking each island's way home in Level 2 |
| Decide which end of each link is Designated and which ports block (LO3) | Setting every gate's role in Level 3 |
| Re-run the election after a link or bridge fails (LO4) | Rebuilding the tree after a fall in Level 4 |

**Before playing:** no STP knowledge needed. The first briefing teaches the basics. It helps to know what a switch and a MAC address are.

## Play locally

Download this repository or clone it using the URL from GitHub's **Code** button, then open a terminal in the project root.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

On Windows with the Python launcher:

```powershell
py -m http.server 8000 --bind 127.0.0.1
```

Open **http://127.0.0.1:8000** in your browser. Keep the terminal running; **Ctrl+C** stops the server. If port 8000 is busy, use 8001 in both the command and URL.

The game loads JavaScript modules and JSON over HTTP, so opening `index.html` directly from disk will not work. [Why modules need serving](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules).

## How to play

1. Read the level briefing and its worked example, then press **Begin**.
2. Inspect the islands (priority and MAC) and bridges (speed and cost) on the map or in the **Ledger** table.
3. Crown the root and set gate roles, then press **Submit**.
4. Read the explanation. A wrong answer marks the choices to check and lets you retry; a correct answer lights the tree and enables **Next**.
5. Use **Hint** (two tiers) or **Worked solution** when you need help. Help is recorded as assistance, separately from completion.
6. Finish 4 levels of 2 rounds each to reach the session summary. In Level 4 you first see the old tree and what fell, then press **Continue** to rebuild.

| Control | Action |
| --- | --- |
| Click an island | Crown it as root (Levels 1 and 4) |
| Click a gate | Cycle its role: not set → Root → Designated → Blocked (Level 2 cycles not set ↔ Root) |
| Tab / Shift+Tab, Enter or Space | Move between islands, gates, Ledger and buttons; Enter or Space crowns an island or cycles a gate |
| Ledger | Radio buttons to crown and a drop-down per gate: every action works without the map |
| Hide map / Show map | Ledger-only view (the default below 720 px wide) |
| Hint / Worked solution | Hint 1 explains the method, Hint 2 gives a worked step, then the worked solution lists every election step beside the board |
| Restart | Asks for confirmation; Confirm clears all progress and returns to the first briefing; Cancel or Escape changes nothing |

**Progress:** A round completes on the first correct submission. Each valid submission counts as one attempt until then. Submissions with missing choices, and unchanged resubmissions, are not counted. Hints and the worked solution are recorded as assistance. Progress lives only in the open page: reloading starts a new session.

## What this game models

The settled (converged) result of the IEEE 802.1D spanning-tree election. The lowest Bridge ID (priority, then MAC) is root. Each other bridge's root port is the lowest of (root path cost, sender Bridge ID, sender Port ID, own Port ID). On each link, the end with the lower (root path cost, Bridge ID, Port ID) is Designated, and every other port blocks (RSTP calls it Alternate). Link costs use the 802.1D-1998 short values: 10 Mb/s = 100, 100 Mb/s = 19, 1 Gb/s = 4, 10 Gb/s = 2.

Assumptions: point-to-point links only, one VLAN (the system ID extension is ignored), one cost per link in both directions, and a converged network.

**Outside the model:** timers and the listening and learning states, BPDU timing, shared segments and Backup ports, per-VLAN or multiple spanning trees, PortFast and other vendor features, and long path-cost values (mentioned in a briefing only).

| Reference | What it supports |
| --- | --- |
| IEEE Std 802.1D-2004, Clause 17: priority vectors and port role selection (section numbers not yet confirmed) | Election order and tie-breaks |
| IEEE Std 802.1D-1998, Clause 8: Path Cost table (not yet confirmed) | Short cost values |
| Cisco, "Understand and Configure Spanning Tree Protocol (STP) on Catalyst Switches" (URL not yet confirmed) | Plain-language explanation |

These references have **not yet been checked against the source text**. See `docs/verification.md`.

## How it was built

The project follows the workshop's Spec Kit workflow: **constitution → specify → clarify → plan → tasks → analyze → implement**. The verification section below records which behaviours have actually been checked.

- **Stack:** HTML, CSS and native JavaScript modules; SVG for the board. No libraries, no build step.
- **Build tools:** Claude Code with GitHub Spec Kit; Node's built-in test runner for the engine tests.
- **Runtime:** static files only. No model, no API key, no external requests, no web fonts.
- **Planning inputs:** `StarterKit/CONSTITUTION.md`, `StarterKit/SPEC.md`, `StarterKit/PLAN.md`.
- **Working artifacts:** `.specify/memory/constitution.md`, `specs/001-loopfall-first-playable/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, `tasks.md`).
- **One useful design decision:** Analysis found that one remediation would have shown "Expected: Designated" after a wrong answer, revealing the answer and breaking the constitution's rule that feedback explains rather than reveals. Wrong answers now mark the choices to check, and explain only the first wrong election step.

## Verification

**Last checked:** 2026-12-07, macOS, Node 26.3, Brave 158 (Chromium) headless and in a normal window; uncommitted working tree after `6d83ef3`. Full record: [`docs/verification.md`](docs/verification.md).

```sh
node --test 'tests/*.test.js'
```

Then, with the server running, open **http://127.0.0.1:8000/tests/** (engine tests in the browser) and **http://127.0.0.1:8000/tests/smoke.html** (a scripted playthrough of all eight rounds through the Ledger).

| Check | Result | Evidence / notes |
| --- | --- | --- |
| Correct, incorrect, and boundary cases | Pass (automated) | 121/121 Node tests, 114/114 browser tests; all 20 hand-worked cases. Second-person review of the cases not done |
| Briefings and explanations checked against sources | Not run | Sources not yet verified; no content review |
| Retry, hint, duplicate Submit, completion, restart | Pass (automated) | State tests and the 75-check smoke playthrough (71 checks with art blocked) |
| Keyboard-only core playthrough | Partial | One full round played by keyboard in a Brave window, plus Tab order and Enter/Space on gates in Level 3; not all eight rounds, no screen reader |
| Narrow layout and reduced motion | Partial | Screenshots at 1280×720 and 360 px in one browser; reduced motion stops all animations (automated) |
| Fresh checkout run instructions | Not run | |
| Published demo, if used | Not run | |

## Known limitations and next steps

- **Known limitation:** the illustrated view has been checked in Chromium and Firefox but not Safari, and its colour-vision review used simulations, not testers.
- **Known limitation:** sources and teaching text have not been checked against IEEE 802.1D by a reviewer, and no playtest has been run.
- **Next improvement:** verify the references and review every briefing and explanation against them, because accurate explanations matter more to learning than art.

Found an incorrect answer or unclear explanation? Open an issue with the level/round, input values, your choice, expected result, actual result, and a reference if available.

## Credits

Created by [YOUR NAME / GITHUB HANDLE]. Workshop by John Capobianco, Joksan Flores, and Elliot Conner. Adapted from the [NAF AC6 workshop materials](https://github.com/automateyournetwork/NAF_AC6) and [Networking Video Game Starter Kit](https://github.com/automateyournetwork/NetworkingVideoGameStarterKit), using [GitHub Spec Kit](https://github.com/github/spec-kit).

**Assets and dependencies:** no third-party code or assets. The favicon and logotype are original SVGs, the sprites are original Blender renders (`assets/src/`), and the README screenshot and Arcade card are captures of the game's own board with labels hidden (`assets/src/capture.html`), all made with AI assistance; provenance is in `assets/manifest.json`.

**License:** Apache License 2.0. See [LICENSE](LICENSE).
