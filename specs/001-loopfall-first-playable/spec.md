# Feature Specification: Loopfall First Playable

**Feature Branch**: none created; spec directory `specs/001-loopfall-first-playable` (work is on `main`)

**Created**: 2026-12-07

**Status**: Draft

**Input**: User description: "Read StarterKit/SPEC.md. Specify this game's first playable version, preserving the learning outcomes, non-goals, and acceptance criteria."

**Source**: `StarterKit/SPEC.md`. Governing principles: `.specify/memory/constitution.md` v1.0.0
(C1–C8). Acceptance criteria AC1–AC13 keep their original IDs; each appears below as an acceptance
scenario and is traced to functional requirements.

## Overview

**Pitch:** You are the Warden of a sky archipelago. Crown the root island and raise the right
bridge gates so that every island has exactly one way home, because any loop you leave open
turns into a storm.

Loopfall teaches the **converged IEEE 802.1D spanning tree election**. Floating islands are
switches (bridges), rope bridges are links, and the gatehouse at each end of a bridge is a port.
In each round the player reads the Bridge IDs, link speeds and costs, and Port IDs, then decides
the root bridge, root ports, or every port role. A correct tree lights up with messenger birds
(BPDUs) flying from the root. A wrong tree shows what it would do (a storm loop, a dark island or
a mismatched gate) together with a written explanation of the first election step that went
wrong. The session ends with a summary after all eight rounds are solved.

**Learners:** network students and early-career engineers studying for entry-level
certifications, plus experienced engineers firming up STP tie-breakers. Assumed knowledge: what a
switch, a link and a MAC address are. No STP experience is needed.

### Learning outcomes (preserved from source)

| ID | After playing, the learner can… | The game asks them to… | Evidence of success |
| --- | --- | --- | --- |
| LO1 | Identify the root bridge from priorities and MAC addresses | Crown one island | The crowned island has the lowest Bridge ID |
| LO2 | Choose each non-root bridge's root port using root path cost and the tie-breakers | Mark one gate per island as "way home" | Every root port matches the evaluator |
| LO3 | Assign Designated or Blocked to every remaining port so the tree has no loop and reaches every island | Open or close every remaining gate | Every port role matches the evaluator |
| LO4 | Predict the new tree after a link or a bridge fails | Rebuild the tree after a fall | Every port role, and the root if it changed, matches the evaluator |

### The technical model (what "correct" means)

1. **Root bridge:** lowest Bridge ID. Priority is compared first (a multiple of 4096 from 0 to
   61440, default 32768), then the MAC address as a whole 48-bit number.
2. **Root port** (one per non-root bridge): lowest root path cost; ties broken by lowest sender
   Bridge ID, then lowest sender Port ID, then lowest local Port ID.
3. **Designated port** (one per link): the end whose bridge has the lower root path cost; ties
   broken by lower Bridge ID, then lower Port ID. Every port on the root bridge is designated.
4. **Blocked:** every other port. It still receives BPDUs but does not forward frames. The game
   says "Blocked" and adds "RSTP calls this an Alternate port".

- **Root path cost** is the sum of link costs along a bridge's best path to the root.
- **Port ID** is port priority (multiple of 16, default 128) followed by port number, shown as
  `128.2`. Lower is better.
- **Default link costs** (802.1D-1998 short values): 10 Mb/s = 100, 100 Mb/s = 19,
  1 Gb/s = 4, 10 Gb/s = 2. Speed and cost are always shown.
- **Simplifications:** point-to-point links only; one VLAN (system ID extension ignored); one
  cost per link in both directions; the topology is converged before the round starts; no
  timers or transitional port states; no shared segments or Backup ports.
- **Excluded behaviour:** timers (hello, max age, forward delay) and the listening and learning
  states; RSTP proposal/agreement, edge ports, PortFast and BPDU Guard; shared segments and Backup
  ports; multiple VLANs (PVST+, MSTP) and the system ID extension; unequal port costs on the two
  ends of a link; Topology Change Notifications and MAC-table flushes.

### Version-one content

Four levels, two rounds each, **eight rounds in total** (constitution: Product Scope). Each round
uses a new topology.

| Level | Name | Player decides | Mistake to expose |
| --- | --- | --- | --- |
| 1 | Crown the Root | The root bridge only | "Highest priority number wins"; comparing MACs by the last byte or as text; "the switch in the middle is root" |
| 2 | Find the Way Home | The root port on each non-root island (root given) | Counting hops instead of adding costs; using your own port number before the sender's Bridge ID |
| 3 | Raise the Gates | Every port role (root given) | Blocking both ends of a link; blocking a port on the root bridge; choosing the designated end by port number; the parallel-link tie-break on the sender's Port ID |
| 4 | Loopfall | The full tree after a failure, including a new root if needed | "A blocked port stays blocked after a failure"; "the root never changes"; "the next root is whoever was closest to the old one" |

| Round | Topology | Key rule |
| --- | --- | --- |
| 1-1 | Three islands: priority 61440 (MAC `…:01`), 4096 (MAC `…:09`), 32768 (MAC `…:05`) | Priority decides before MAC |
| 1-2 | Three islands, all priority 32768. MACs `02:00:00:00:1a:00`, `02:00:00:00:0f:ff`, `02:00:00:00:a0:00` | Compare MACs as whole 48-bit numbers; `…:0f:ff` wins |
| 2-1 | Root Aerie. Aerie–Bastion 100 Mb/s (cost 19); Aerie–Cinder and Bastion–Cinder 1 Gb/s (cost 4) | Bastion's way home is via Cinder (4 + 4 = 8), not the one-hop link (19) |
| 2-2 | Root Ridge (4096). Ridge–Bastion and Ridge–Cinder cost 4. Drift connects to Cinder on `128.1` and to Bastion on `128.2`, both cost 4. Bastion `…:0b`, Cinder `…:0c`, both 32768 | Equal cost 8, lower sender Bridge ID (Bastion) wins: Drift's root port is `128.2` |
| 3-1 | "The Triangle" (see below) | The designated end is chosen by Bridge ID; only one end blocks |
| 3-2 | Two islands, two parallel bridges, both cost 4: Aerie `128.1` ↔ Bastion `128.2`, Aerie `128.2` ↔ Bastion `128.1` | Lowest sender Port ID wins: Bastion's root port is `128.2`; Bastion `128.1` blocks |
| 4-1 | The Triangle, then the Aerie–Cinder bridge collapses | Cinder's blocked `128.2` becomes its root port (cost 8); Bastion `128.2` stays designated |
| 4-2 | "The Fall of Aerie" (see below). Aerie (root, 4096) falls; Bastion has priority 8192; the others 32768 | New election: Bastion is root because it has the lowest remaining Bridge ID, not because of its position |

**The Triangle (round 3-1):** Aerie (4096, `02:00:00:00:00:0a`), Bastion (32768,
`02:00:00:00:00:0b`), Cinder (32768, `02:00:00:00:00:0c`). All links 1 Gb/s, cost 4.
Aerie `128.1` ↔ Bastion `128.1`; Aerie `128.2` ↔ Cinder `128.1`; Bastion `128.2` ↔ Cinder
`128.2`. Elected tree: Aerie root; root ports Bastion `128.1`, Cinder `128.1`; Designated Aerie
`128.1`, Aerie `128.2`, Bastion `128.2`; Blocked Cinder `128.2`.

**The Fall of Aerie (round 4-2):** Aerie (4096, `02:00:00:00:00:0a`), Bastion (8192,
`02:00:00:00:00:0b`), Cinder (32768, `02:00:00:00:00:0c`), Drift (32768, `02:00:00:00:00:0d`).
Links: Aerie `128.1` ↔ Cinder `128.1` (10 Gb/s, cost 2); Aerie `128.2` ↔ Drift `128.1`
(1 Gb/s, cost 4); Cinder `128.2` ↔ Bastion `128.1` (cost 4); Drift `128.2` ↔ Bastion `128.2`
(cost 4); Cinder `128.3` ↔ Drift `128.3` (cost 4). Failure: Aerie and its two links fall.

- **Before the fall (shown, not graded):** Aerie root. Root ports Cinder `128.1` (cost 2), Drift
  `128.1` (cost 4), Bastion `128.1` (cost 2 + 4 = 6, beating 4 + 4 = 8 via Drift). Designated
  Aerie `128.1`, Aerie `128.2`, Cinder `128.2`, Drift `128.2`, Cinder `128.3`. Blocked Bastion
  `128.2`, Drift `128.3`.
- **Elected tree after the fall (graded):** Bastion root (lowest remaining Bridge ID). Root ports
  Cinder `128.2` (cost 4, beating 8 via Drift) and Drift `128.2` (cost 4). Designated Bastion
  `128.1`, Bastion `128.2`, Cinder `128.3` (Cinder–Drift tie at cost 4 goes to the lower Bridge
  ID, Cinder). Blocked Drift `128.3`.
- **Mistakes exposed:** crowning Cinder because it was closest to Aerie; leaving Bastion `128.2`
  Blocked because it was blocked before; keeping Aerie's position as the deciding factor.

## Clarifications

### Session 2026-12-07

- Q: What is the full topology of round 4-2 and its expected tree after Aerie falls? → A: Option A
  — four islands (Aerie 4096, Bastion 8192, Cinder and Drift 32768), Aerie–Cinder cost 2, other
  links cost 4, including a Cinder–Drift link; after the fall Bastion is root and Drift `128.3`
  blocks (full detail under "The Fall of Aerie").
- Q: Do images that show the game (README screenshot, optional listing card) have to follow the
  "no values baked into images" rule? → A: Option A — yes, they are assets and are rendered with
  every value label hidden (FR-039; resolves constitution OC-2 without amendment).
- Q: After opening the worked solution, does the game fill in the answer or only show it? → A:
  Option A — show only, beside the board; the player sets the roles and submits, and the round
  is recorded as solved with assistance (FR-017a).
- Q: Does submitting exactly the same wrong answer again count as another attempt? → A: Option A
  — no; it repeats the feedback and only a changed, valid submission counts (FR-019).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Make and understand a decision (Priority: P1)

As a learner, I want to apply the election to visible values and understand the result. I read a
briefing, inspect the archipelago and its Ledger, make the election decision for the level,
submit, and read an explanation that uses the actual values and names the rule.

**Why this priority**: This is the core learning loop (C2). Without it there is no game.

**Independent Test**: Play The Triangle (3-1) in the plain schematic view: submit the correct tree
and one plausible-wrong tree, and check grading and explanations against the hand-worked cases.

**Acceptance Scenarios**:

1. **(AC1)** **Given** a fresh session, **When** I start, **Then** I see the first briefing
   (Bridge IDs and "lowest wins") before any challenge.
2. **(AC2)** **Given** Level 3 Round 1 ("The Triangle"), **When** I submit Aerie as root; root
   ports Bastion `128.1` and Cinder `128.1`; Designated on Aerie `128.1`, Aerie `128.2` and
   Bastion `128.2`; and Blocked on Cinder `128.2`, **Then** the round is marked correct, the tree
   lights up, and the explanation names the Bridge ID tie-break.
3. **(AC3)** **Given** that round, **When** I submit with Bastion `128.2` Blocked and Cinder
   `128.2` Designated, **Then** the feedback identifies the misconception (the designated end is
   chosen by root path cost and then the lower Bridge ID, not by blocking the "second" bridge),
   completion stays unchanged, and I can retry.
4. **(AC4)** **Given** any phase where a required port has no role, or no island is crowned,
   **When** I submit, **Then** input guidance points to the missing choice, and attempts and
   completion stay unchanged.

---

### User Story 2 - Learn from help and finish the game (Priority: P1)

As a learner, I want help when I'm stuck and a clear view of my progress, through all eight
rounds to a session summary.

**Why this priority**: Honest progress and safe retry (C3) and staged help (C2) are part of the
core loop; without them the game cannot be finished or trusted.

**Independent Test**: Play Level 1 end to end: use a hint, view a worked solution, submit wrong
then right, press Submit again after success, advance, and restart with both Confirm and Cancel;
compare all counters with the expected values.

**Acceptance Scenarios**:

1. **(AC5)** The first hint explains the method (which step of the election applies and what to
   compare). Further help shows a worked solution. Using either is recorded as assistance and does
   not mark the round complete.
2. **(AC6)** Each valid submission counts as one attempt until the round is solved. A correct
   submission completes the round once; submitting again after success has no effect.
3. **(AC7)** A level completes after both of its rounds are solved. Next opens the following round
   or level. After the final round, Next opens a session summary.
4. **(AC8)** Restart asks for confirmation, then clears the session and returns to the first
   briefing. Cancel keeps the session.

---

### User Story 3 - Play with accessible controls (Priority: P1)

As a keyboard user, I want to inspect the challenge, choose, submit, get help and advance without a
mouse.

**Why this priority**: Access is part of the core game (C4), not polish.

**Independent Test**: A teammate completes all eight rounds using only the keyboard and only the
Ledger, then repeats one round with reduced motion enabled and one in a narrow window.

**Acceptance Scenarios**:

1. **(AC9)** All core controls have visible focus and accessible names. The Ledger table supports
   every action without using the map. Keyboard focus reaches islands and gates in a fixed order:
   islands by Bridge ID, then each island's ports by Port ID.
2. **(AC10)** Correct and incorrect feedback includes text, stays on screen to read, and is
   announced to assistive technology. Port roles are shown by shape and text as well as colour.
   With reduced motion enabled, storms, falls and birds become static highlights and captions with
   no loss of information.

---

### User Story 4 - See the consequence (Priority: P2)

As a learner, I want to see what my wrong tree would actually do to the network.

**Why this priority**: It makes misconceptions visible, but the written explanation in US1
already teaches the rule, so the game is usable without it.

**Independent Test**: In The Triangle, submit (a) nothing blocked, (b) a tree that strands an
island, (c) both ends of Bastion–Cinder blocked; check the storm, dark-island and no-storm
outcomes and their text.

**Acceptance Scenarios**:

1. **(AC11)** **When** a submitted tree leaves a forwarding loop, **Then** the loop's bridges show
   a storm and the text names the loop, for example: "Loop: Aerie → Bastion → Cinder → Aerie.
   Broadcast frames would circulate forever."
2. **(AC12)** **When** a submitted tree leaves an island with no forwarding path to the root,
   **Then** that island goes dark, and the text names it and says it is unreachable.
3. **(AC13)** **When** a submitted tree has no loop and reaches every island but differs from the
   elected tree, **Then** there is no storm. The mismatched gates are highlighted and the text
   says "This tree would work, but it isn't the one STP elects."

---

### User Story 5 - Play in the illustrated archipelago (Priority: P3)

As a learner, I want the election shown as a readable fantasy world: crowned islands, lanterns,
pennants, portcullises, messenger birds and storms. If the art is unavailable, I can still play
everything in the plain schematic view.

**Why this priority**: The art illustrates the rules but never changes them (C1, C8). The
schematic view must be complete first (C7: fix teaching before visual effects).

**Independent Test**: Play one round with all illustrations available, toggle to the schematic
view and back, then play one round with every illustration blocked.

**Acceptance Scenarios**:

1. **Given** any round, **When** I switch between illustrated and schematic views, **Then** the
   same answer, values and roles are shown and I can keep playing.
2. **Given** a correct submission in the illustrated view, **When** feedback appears, **Then**
   messenger birds fly from the root along every forwarding bridge and perch on each blocked gate,
   and the controls are usable while they fly.
3. **Given** any illustration is missing or fails to load, **When** a round opens, **Then** the
   game uses the schematic view and the round can be completed.
4. **Given** the illustrated view at 50% zoom, **When** a reviewer inspects any gate, **Then** its
   role is identifiable by shape.

---

### Edge Cases

- **Invalid content:** a round with two islands sharing a Bridge ID, two ports on one island
  sharing a Port ID, a link cost of 0, a disconnected topology (after the failure, for Level 4),
  or more than one correct tree shows a visible content error naming the round. It is never
  graded and changes no progress.
- **Incomplete submission:** no island crowned, or a port that the level requires left without a
  role: input guidance names the missing choice; no attempt is counted.
- **Two root ports on one island** in a level where the player sets root ports: input guidance
  ("each island has exactly one way home"); no attempt is counted.
- **A root port or Blocked role on the root bridge:** graded as wrong; the explanation says every
  port on the root bridge is designated.
- **Wrong root in Level 4:** graded from the root step first; the explanation names the lowest
  remaining Bridge ID.
- **Ports on a failed link** (Level 4): the failed link and its ports are shown as fallen and take
  no role; they are not part of the answer.
- **Several wrong ports:** every wrong port is marked; the explanation covers the first wrong step
  in election order.
- **Submit pressed repeatedly** before or after success: before success, a resubmission with no
  change from the previous graded submission repeats its feedback and adds no attempt (FR-019);
  after success, Submit has no effect.
- **Hint or solution viewed after the round is solved:** recorded as assistance only if viewed
  before the correct submission. Viewing a solution never completes a round and never fills in
  the board; the player still enters and submits the answer (FR-017a).
- **Reload during a session:** progress is lost and the game restarts at the first briefing.
- **Reduced motion turned on mid-session:** subsequent effects use static variants; nothing is
  lost.
- **Narrow window:** the Ledger becomes the main view; dense values scroll inside their own
  labelled area; action buttons stay visible.
- **Animation still running when the player acts:** the action takes effect immediately.

## Requirements *(mandatory)*

### Functional Requirements

**Election and grading (C1, C6)**

- **FR-001**: The game MUST grade every submission against the election result computed from the
  round's topology using the four-step model above. An authored answer key MUST NOT override it.
- **FR-002**: Grading MUST be deterministic: the same topology and submission always produce the
  same verdict and explanation.
- **FR-003**: The game MUST compare MAC addresses as whole 48-bit numbers and Bridge IDs as
  priority then MAC.
- **FR-004**: The game MUST validate each round's content before presenting it and reject the
  cases listed under Edge Cases (Invalid content), showing a content error that names the round.
- **FR-005**: Every authored round MUST have exactly one correct tree. A round whose answer would
  depend on excluded behaviour MUST be rejected as an authoring error.
- **FR-006**: For Level 4, the game MUST apply the failure (remove the listed links or islands and
  their links) and grade against a fresh election on what remains. The pre-failure tree MUST NOT
  affect grading.

**Rounds and phases (C2)**

- **FR-007**: The game MUST provide exactly the eight rounds listed in Version-one content, in four
  levels of two rounds, in the order shown.
- **FR-008**: Each level MUST let the player decide only its step(s): Level 1 the root; Level 2
  each non-root island's root port; Level 3 every port role; Level 4 the root and every port role.
  Earlier steps MUST be shown pre-filled and locked. Later steps MUST NOT be shown before
  submission, because they would reveal the answer.
- **FR-009**: Each level MUST open with a briefing that introduces its election step, its terms
  and a worked example on a different topology, before that step is tested. The first briefing
  MUST state the simplifications that affect what the player can conclude.
- **FR-010**: Every value needed to decide MUST be visible during the round without hover:
  each island's name, priority and MAC; each link's speed and cost; each port's Port ID.
- **FR-011**: The player MUST submit explicitly. Choices MUST NOT be graded before Submit.

**Feedback (C2)**

- **FR-012**: A wrong answer MUST mark every wrong port (or the wrong root) and explain the first
  wrong step in election order, using the actual values, and give a next step. The explanations
  in the Cases table (Success Criteria SC-001) are the reference wording.
- **FR-013**: A correct answer MUST explain why it is correct using the values and name the rule
  or tie-break that decided it. After submission, root path costs are shown.
- **FR-014**: For full-tree submissions (Levels 3 and 4), the game MUST also report consequences:
  any forwarding loop, named by its islands (AC11); any unreachable island, named (AC12); or, if
  neither, that the tree would work but is not the elected one (AC13).
- **FR-015**: Feedback text MUST be technically exact. Flavour text MAY accompany it but MUST NOT
  replace the technical sentence.
- **FR-016**: After a wrong answer, the player's choices MUST stay in place for retry.

**Help and progress (C3)**

- **FR-017**: Hints MUST be available in every round at no cost: the first hint gives the method;
  further help gives a worked solution. Each use MUST be recorded as assistance for that round.
- **FR-017a**: The worked solution MUST be shown beside the board, step by step with values, and
  MUST NOT change the player's choices. To complete the round the player sets the roles and
  submits; the round is then recorded as solved with assistance.
- **FR-018**: A round MUST complete only on a valid, correct submission. Completion MUST be awarded
  at most once per round.
- **FR-019**: Each valid submission before success MUST count as one attempt. Incomplete or
  malformed submissions MUST NOT count. A submission identical to the player's previous graded
  submission in the same round MUST show the same feedback again and MUST NOT count as an
  attempt (refines AC6: an unchanged resubmission is not a new attempt).
- **FR-020**: The game MUST NOT have points, lives, timers, countdowns, speed bonuses,
  leaderboards or streaks.
- **FR-021**: The level summary and the session summary MUST show rounds completed, valid attempts
  and assistance used as separate figures.
- **FR-022**: Next MUST be the only way to advance, and MUST be available only after the round is
  solved. Levels are played in order.
- **FR-023**: Restart MUST ask for confirmation. Confirm clears all progress and returns to the
  first briefing; Cancel changes nothing.
- **FR-024**: Progress MUST last only for the current page session.

**Access (C4)**

- **FR-025**: Every core action (crown, set a port role, hint, solution, submit, next, restart,
  view toggle) MUST be possible by keyboard with visible focus and an accessible name.
- **FR-026**: The Ledger MUST list every island and port with all values, and MUST support every
  action without using the map. The map and the Ledger MUST share one answer.
- **FR-027**: Keyboard order on the map MUST be: islands by Bridge ID, then each island's ports by
  Port ID. After Submit, focus moves to the feedback heading; after Next, to the new briefing
  heading.
- **FR-028**: Feedback MUST be announced to assistive technology and stay on screen until the
  player acts.
- **FR-029**: Roles, success and failure MUST be conveyed by text and shape as well as colour; a
  blocked gate looks closed. Role colours MUST stay distinguishable under common colour-vision
  deficiencies.
- **FR-030**: With reduced motion requested, storms, falls, birds and idle motion MUST become
  static highlights with captions carrying the same information.
- **FR-031**: Animations MUST NOT delay feedback or block controls. Feedback motion lasts 1.5 s or
  less.
- **FR-032**: In a narrow window the Ledger MUST become the main view; dense values MAY scroll
  inside a labelled area; the action buttons MUST stay visible.

**Self-contained play (C5)**

- **FR-033**: The game MUST be playable from the project's static files alone, with no account,
  server-side logic, live device, AI model or API key. No external service decides an answer.

**Art and fallback (C8)**

- **FR-034**: The illustrated view MUST follow the visual metaphor: island = switch, crowned
  island with beacon = root, rope bridge with speed plaque = link, gatehouse = port, lantern =
  root port, pennant = designated port, portcullis closed at one end with an "ear" icon = blocked
  (still hears BPDUs), messenger bird = BPDU, storm = loop, dimmed island = unreachable, snapping
  bridge / crumbling island = Level 4 failure.
- **FR-035**: A plain schematic view MUST be available by a visible toggle, MUST be fully
  playable, and MUST be used automatically when any illustration is missing or fails to load.
- **FR-036**: Technical values MUST be shown as live text, never baked into images.
- **FR-037**: All shipped art MUST be original to this project, and every asset MUST have a
  provenance record (tool, prompt or source file, licence, date, author).
- **FR-038**: Every shipped asset MUST make a rule easier to see or the world easier to read.
- **FR-039**: Images that show the game outside it (the README screenshot and the optional
  listing card) count as shipped assets: they MUST be rendered with every value label hidden,
  and MUST have alternative text and a provenance record like any other asset.
- **FR-040**: Illustrated content MUST stay within the page-weight budget set in the plan, and
  that budget MUST cover the whole page (art, fonts, code and data).

### Key Entities *(include if feature involves data)*

- **Island (bridge)**: name, priority, MAC address, display position. Bridge ID = priority + MAC.
- **Link**: two endpoints (island + port), speed, cost. Belongs to one round's topology.
- **Port**: belongs to one island; Port ID (priority + number); faces exactly one link.
- **Round**: ID (e.g. 3-1), title, level, phase (root / root ports / roles / failure), topology,
  optional failure (links or islands removed), briefing text, hints, worked solution, sources.
- **Level**: number, name, learning outcome, two rounds, briefing.
- **Source**: title, location, section, the claim it supports.
- **Submission**: the player's crowned island and port roles for one round; valid or invalid.
- **Election result**: root, root path cost per island, role per port, and the deciding rule for
  each choice. Computed, never authored.
- **Consequence report**: loops (as ordered island lists), unreachable islands, mismatched ports.
- **Round progress**: completed (yes/no), valid attempts, hint used, solution viewed.
- **Asset record**: ID, file, purpose (concept shown), alternative text, provenance, licence,
  size.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of the hand-worked cases below produce the expected verdict and explanation,
  with expected results recorded separately from the game and confirmed by a second person
  against the references before release.

  | Case | Input | Player action | Expected result |
  | --- | --- | --- | --- |
  | Correct root (1-1) | Round 1-1 | Crown the 4096 island | Correct |
  | Mistake (1-1) | Same | Crown the 61440 island | Incorrect: "Priority is compared first and lower wins. 4096 beats 61440 before the MACs are considered." |
  | Boundary (1-2) | Round 1-2 | Crown `…:0f:ff` | Correct |
  | Mistake (1-2) | Same | Crown `…:1a:00` | Incorrect: "Compare the whole MAC address from the left, not the last byte." |
  | Correct (2-1) | Round 2-1 | Bastion's root port faces Cinder | Correct: root path cost 8 < 19 |
  | Mistake (2-1) | Same | Bastion's root port faces Aerie | Incorrect: "The direct bridge costs 19. Through Cinder it costs 4 + 4 = 8. Root path cost adds costs; it doesn't count hops." |
  | Boundary (2-2) | Round 2-2 | Drift's root port is `128.2` | Correct |
  | Mistake (2-2) | Same | Drift's root port is `128.1` | Incorrect: "Both paths cost 8. Next, compare the sender's Bridge ID: Bastion (…:0b) beats Cinder (…:0c). Your own port number only matters after that." |
  | Correct (3-1) | The Triangle | The roles in AC2 | Correct |
  | Wrong shape (3-1) | The Triangle | Block both ends of Bastion–Cinder | Incorrect, no storm (AC13): "Only one end of a link blocks. Bastion's end is Designated." |
  | Boundary (3-2) | Round 3-2 | Bastion root port `128.2`; Bastion `128.1` Blocked; both Aerie ports Designated | Correct |
  | Mistake (3-2) | Same | Bastion's root port is `128.1` | Incorrect: "Same cost, same sender bridge. Compare the **sender's** Port ID: Aerie `128.1` beats Aerie `128.2`, so your gate facing Aerie `128.1` is the way home." |
  | Correct (4-1) | The Triangle without Aerie–Cinder | Aerie root; Bastion `128.1` root port; Cinder `128.2` root port; Aerie `128.1` and Bastion `128.2` Designated | Correct |
  | Correct (4-2) | The Fall of Aerie | The elected tree after the fall | Correct |
  | Mistake (4-2) | Same | Crown Cinder (closest to the old root) | Incorrect: names Bastion's lower Bridge ID (8192) as the reason it is root, not position |
  | Mistake (4-2) | Same | Correct root and root ports, Bastion `128.2` left Blocked | Incorrect: every port on the root bridge is designated; a port blocked before the failure is re-elected |
  | Loop | The Triangle | Nothing blocked | Incorrect, storm on Aerie → Bastion → Cinder → Aerie (AC11) |
  | Unsupported content | Duplicate Bridge ID, duplicate Port ID, cost 0, or disconnected topology | Open the round | Content error naming the round; no grading, no progress |

- **SC-002**: In a playtest with at least three first-time players, the median first playthrough
  of all eight rounds takes 15 minutes or less (target 10–15 minutes), with no time limit imposed.
- **SC-003**: A teammate completes all eight rounds using only the keyboard and only the Ledger,
  with no pointer input.
- **SC-004**: For each plausible-mistake case in SC-001 (at least one per level), a tester who
  submitted it can name the election step they got wrong after reading the feedback (100%).
- **SC-005**: Feedback text appears within 1 second of Submit in every round, with or without
  motion, and no control is ever unavailable because an animation is playing.
- **SC-006**: Across scripted checks of wrong answer, repeated Submit, hint, solution, level
  completion, summary, Restart-Confirm and Restart-Cancel, the counters for rounds completed,
  attempts and assistance show 0 discrepancies against the expected values.
- **SC-007**: With every illustration blocked, a player completes a full round in the schematic
  view.
- **SC-008**: The game is fully playable from a clean browser session with network access limited
  to the project's own files; 0 answers depend on an external service.
- **SC-009**: Each election rule cites a source and section, and 100% of shipped briefings and
  explanations have a recorded review against those sources.
- **SC-010**: At a 1280×720 laptop viewport and at a 360 CSS-pixel-wide narrow viewport, every
  value can be reached and Submit, Hint and Next are visible without scrolling the page.
- **SC-011**: With reduced motion requested, a reviewer finds 0 cases where information shown by
  motion is missing from the static variant or caption.
- **SC-012**: The asset record matches the shipped files exactly, every asset has complete
  provenance, and the measured page weight is within the plan's budget.

## Assumptions

- **Path-cost scale:** 802.1D-1998 short values (19 / 4 / 2) are used, always shown, with a
  briefing note that newer standards and some platforms use long values (source open decision 1,
  recommended option).
- **Grading granularity:** every wrong port is marked; the explanation covers the first wrong
  step in election order (source open decision 3, recommended option).
- **Level 4 framing:** the old tree is shown, the failure is animated (skippable; static under
  reduced motion), then the roles are cleared for the player to set (source open decision 4,
  recommended option).
- **Island names:** alphabetical names (Aerie, Bastion, Cinder, Drift, plus Ridge) are kept; at
  least one round has the alphabetically first island lose (2-2's root is Ridge; 4-2's root is
  Bastion, not Aerie). (Source open decision 5.)
- **Later steps hidden:** the source says untested steps are "pre-filled and locked". Showing
  later steps (e.g. blocked ports in Level 1) would reveal the answer, so only earlier steps are
  pre-filled; later ones appear after submission (FR-008).
- **References** (802.1D-2004 Clause 17 role selection and priority vectors; path-cost tables in
  802.1D-2004 Clause 17 and 802.1D-1998 Clause 8; Cisco secondary explanation) must have exact
  sections and URLs confirmed before any briefing cites them (source open decision 2).
- **Optional real-switch check** (source open decision 6) is not required for release.
- **Viewports:** "typical laptop" means 1280×720; "narrow" means 360 CSS pixels wide (resolves
  constitution OC-6 at spec level; the plan may add more).
- **Assets:** all shipped art is original (stricter than C8's "or a compatible licence", resolving
  constitution OC-5 for this release). Any illustration failure switches to the schematic view;
  the sky's gradient fallback is the schematic view's background (resolves OC-4).
- **Desktop browser:** a current desktop browser is the target; touch input is not required.
- **Non-goals (preserved):** no user accounts, multiplayer, backend, live switch access, runtime
  AI, leaderboard or level editor; no simulation of STP timers or convergence time, RSTP
  proposal/agreement, PVST+/MSTP or multiple VLANs, BPDU Guard, Root Guard, PortFast, Topology
  Change Notifications or MAC-table behaviour. Also out of scope: saving across reloads, audio,
  character portraits, animated cutscenes, multiple biomes, random topologies. Visual polish must
  fit the existing mechanic.
- **Scope cuts:** the eight rounds are fixed. Cutting round 4-2 needs a constitution amendment
  first (constitution OC-1).

## Release Evidence

- Every acceptance criterion AC1–AC13 and every success criterion has a recorded result (pass /
  fail / not run) with date, environment and evidence.
- All eight rounds and their explanations have been checked against the references.
- A teammate has completed the core flow using only the keyboard and the Ledger.
- The asset record matches the shipped files, and the schematic fallback has been played.
- The README describes the implemented behaviour, the exact run and test commands, and any
  remaining limits.
