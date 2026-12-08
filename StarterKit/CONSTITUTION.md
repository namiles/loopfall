# Loopfall · Project constitution

**Purpose:** help network learners practice **Spanning Tree Protocol (STP) elections**, meaning how switches pick one root bridge and then decide which ports forward and which block. The player does this by **crowning the root island and setting every bridge gate** in a sky archipelago where loops can fall apart.

**First release:** one core mechanic (assign the spanning-tree outcome for a small topology), **four levels of two rounds each**, played in a desktop browser. There is no fixed time budget. Scope changes only through an agreed update to this constitution and the specification.

## C1 · Technical truth is a release requirement

The game must never reward a technically incorrect spanning tree. Grading must be reproducible from a documented rule and the round's topology. Content that is unsupported or ambiguous is an authoring error. Such a round shows an explanation that it is unavailable and cannot be graded.

**The model being taught:** the converged (stable) result of the IEEE 802.1D spanning tree election, in this order:

1. The root bridge is the one with the lowest Bridge ID (priority, then MAC address).
2. Each non-root bridge has one root port. It is chosen by lowest root path cost, then lowest sender Bridge ID, then lowest sender Port ID, then lowest local Port ID.
3. On each link, one end is designated. It is chosen by lowest root path cost, then lowest Bridge ID, then lowest Port ID.
4. Every other port blocks. RSTP calls these blocked ports *Alternate*.

**Main simplifications:**
- Point-to-point links only.
- One VLAN, so the system ID extension is ignored.
- Each link has a single cost that applies in both directions.
- No timers, port states during convergence (listening/learning), or BPDU timing are modelled.
- No shared segments (hubs), so no Backup ports.

These simplifications must appear in the first briefing and the README wherever they affect what the player can conclude.

**The fantasy world illustrates the rules; it never changes them.** Islands, bridges, messenger birds and storms are a picture of the election. If an animation and the evaluator disagree, the evaluator is right and the animation is a bug.

**Evidence:**
- Expected results for correct, plausible-wrong and boundary cases are worked out by hand and recorded separately from the code being tested.
- Each election rule has a source and section.
- Every shipped briefing and explanation has been reviewed against those sources.
- Optional: one shipped topology is confirmed on a real or virtual switch, with the output kept.

## C2 · Every round teaches through a decision

The player's main action is the election itself: choose a root bridge, a root port or a port role. Introduce each step of the election before testing it, and keep every value needed to decide on screen (priorities, MAC addresses, link costs, Port IDs).

A wrong answer explains which step of the election the player got wrong, using the actual values, and gives a useful next step. A correct answer explains why it works, again using the values.

**Learning sequence:** crown the root (foundation) → find each bridge's way home (application) → raise the gates on the full tree (application) → rebuild after a bridge or island falls (transfer).

Hints reveal a method first, then a worked step. A worked solution is available when a learner is stuck. Viewing one is recorded as assistance, never as independent mastery.

**Evidence:** a teammate can connect each player action to a learning outcome, and can describe what they learned from a deliberately wrong choice.

## C3 · Progress is honest and retry is safe

A round completes only on a valid, correct submission. A wrong answer keeps the round available. An incomplete or malformed submission (for example, a port left without a role) gets input guidance and does not count as an attempt. Pressing Submit again cannot award progress twice.

In this version there are **no lives, countdown or speed bonus**. Hints and retries carry no penalty. Completed rounds, attempts and assistance are shown separately, because completing a round is not proof of independent mastery.

**Evidence:** checks for wrong answers, repeated Submit, hints, completion and reset all match the specification.

## C4 · Access is part of the core game

Every core action must be possible by keyboard, with visible focus, readable labels and a sensible order. The illustrated island map always has a text equivalent, the **Ledger**: a table of every bridge and port in which roles can also be set.

Success, failure and port roles are explained with text and shape as well as colour. A blocked gate looks closed, not just red. Respect the reduced-motion setting: storms, falling islands and birds become static highlights with text. Animation must never delay feedback or controls.

The game must be usable on a typical laptop and in a narrow browser window. Dense technical data may scroll inside its own labelled container, but the action buttons must stay visible.

**Evidence:** a keyboard-only playthrough, a narrow-window check and a reduced-motion check. Record what was actually checked; do not claim full accessibility certification.

## C5 · The first version is deterministic and self-contained

The game ships authored topologies and deterministic election logic. It needs no account, backend, live device connection, AI model or API key.

AI tools (coding agents, Blender MCP, image generation) may help build the code and art during development. Their output gets the same review as any other contribution, and its origin is recorded (see C8).

Runtime AI tutoring, randomly generated topologies and free-text AI grading are stretch work. Adding any of them requires an explicit change to this constitution, the specification and the verification approach before implementation.

**Evidence:** a clean browser session can play using only the project's static files; no external service decides an answer.

## C6 · Content and logic can be reviewed separately

Topologies, briefings, hints, sources and difficulty live in editable data. Election rules are kept separate from rendering, animation and progress tracking. Data is validated before a round is presented.

Feedback must agree with the evaluator's reasoning. A hand-written answer key cannot silently override the election engine.

Adding a new topology that uses an existing mechanic should need only a data change and its checks: no new scoring path and no new screen.

**Evidence:** inspect one round's topology data, trace one answer through the evaluator, and add a trial topology without changing the election engine.

## C7 · Done is demonstrated

Ship only the agreed scope. The requirements, plan, tasks and README must all describe the same game. A feature is complete when its acceptance criteria pass and its actual status is recorded. A screenshot, a ticked task box or the agent saying "done" is not enough on its own.

Fix incorrect teaching and broken core interactions before adding visual effects. Keep failed and untested checks visible.

**Evidence:** run and test commands anyone can repeat, recorded verification results, a playthrough from a fresh start, and a README another attendee can follow.

## C8 · Art serves the lesson and has a known origin

Every asset must make a rule easier to see or the world easier to read. Text labels for values are never baked into images; they are rendered as text so they stay sharp, translatable and accessible.

All shipped art is original to this project or has a compatible licence. Each asset has a provenance record: tool, prompt or source file, licence and date.

A page-weight budget is set in the plan and checked before release. If an asset is missing or fails to load, the game falls back to the plain schematic view, which is still fully playable.

**Evidence:** the asset manifest matches the shipped files, each asset has provenance, the page-weight budget is measured, and a run with assets blocked still completes a round.

## How we change these rules

For any material change, record the reason, update the affected specification and plan, and rerun analysis. A conflict with this constitution is resolved openly. The build agent must not weaken a principle just to make its implementation pass.
