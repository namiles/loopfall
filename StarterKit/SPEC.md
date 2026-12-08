# Loopfall · First playable specification

## The pitch

**You are the Warden of a sky archipelago. Crown the root island and raise the right bridge gates so that every island has exactly one way home, because any loop you leave open turns into a storm.**

The player is the Warden of floating islands (switches) joined by rope bridges (links). Each round shows the islands' banners (Bridge IDs) and the bridges' costs and Port IDs, and asks the player to work out the spanning tree: which island is root, which gate on each island leads home, and which gates must close.

A correct decision shows the tree lighting up, with messenger birds (BPDUs) flying outward from the root. An incorrect decision shows the consequence (a loop's storm, an island cut off and dark, or the mismatched gate highlighted) together with a written explanation of the step that went wrong. The session ends when all eight rounds are solved and the summary appears.

## Who this is for

- **Learner:** network students and early-career engineers studying for entry-level certifications, plus experienced engineers who want to firm up their STP tie-breakers.
- **Assumed knowledge:** what a switch, a link and a MAC address are. No STP experience is needed.
- **What the briefings teach:**
  - Bridge ID (priority + MAC) and "lowest wins".
  - Link cost and root path cost.
  - Port ID (port priority + port number).
  - The three port roles: Root, Designated and Blocked.
  - The tie-break order at each step of the election.
- **Why interaction helps:** learners memorise "lowest Bridge ID wins" but then guess on everything after that. They count hops instead of adding costs, use their own port number instead of the sender's, block both ends of a link, or assume a blocked port stays blocked after a failure. The game makes each of these mistakes visible.
- **Session target:** 10–15 minutes for a first playthrough, with unlimited thinking time.

## Learning outcomes and evidence

| ID | After playing, the learner can… | The game asks them to… | Evidence of success |
| --- | --- | --- | --- |
| LO1 | Identify the root bridge from priorities and MAC addresses | Crown one island | The crowned island has the lowest Bridge ID |
| LO2 | Choose each non-root bridge's root port using root path cost and the tie-breakers | Mark one gate per island as "way home" | Every root port matches the evaluator |
| LO3 | Assign Designated or Blocked to every remaining port so the tree has no loop and reaches every island | Open or close every remaining gate | Every port role matches the evaluator |
| LO4 | Predict the new tree after a link or a bridge fails | Rebuild the tree after a fall | Every port role, and the root if it changed, matches the evaluator |

## The technical model

- **Rule being taught:** the converged IEEE 802.1D spanning tree election.
  1. **Root bridge:** the lowest Bridge ID. Bridge ID compares priority first (a multiple of 4096, from 0 to 61440, default 32768), then the MAC address as a 48-bit number.
  2. **Root port** (one per non-root bridge): the port with the lowest root path cost. Ties are broken by lowest sender Bridge ID, then lowest sender Port ID, then lowest local Port ID.
  3. **Designated port** (one per link): the end whose bridge has the lower root path cost. Ties are broken by lower Bridge ID, then lower Port ID. Every port on the root bridge is designated.
  4. **Blocked:** every port that is neither root nor designated. A blocked port still receives BPDUs; it just doesn't forward frames.
- **Definitions:**
  - Root path cost is the sum of link costs along the bridge's best path to the root.
  - Port ID is the port priority (a multiple of 16, default 128) followed by the port number, shown as `128.2`. Lower is better.
- **Context:** the converged result is the same for classic STP (802.1D-1998) and RSTP (802.1D-2004 / 802.1w) on point-to-point links. The game says "Blocked" and adds "RSTP calls this an Alternate port".
- **Assumptions:**
  - The topology is already converged before the round starts. In Level 4, the challenge asks for the converged tree after the failure.
  - There is one VLAN.
  - Each link has one cost that applies in both directions.
  - The default costs are the 802.1D-1998 short values: 10 Mb/s = 100, 100 Mb/s = 19, 1 Gb/s = 4, 10 Gb/s = 2. A link's cost and speed are always shown.
- **Excluded behaviour:**
  - Timers (hello, max age, forward delay) and the listening and learning states.
  - RSTP proposal/agreement, edge ports, PortFast and BPDU Guard.
  - Shared segments and Backup ports.
  - Multiple VLANs (PVST+, MSTP) and the system ID extension.
  - Unequal port costs on the two ends of a link.
  - Topology Change Notifications (TCN) and the MAC-table flushes they trigger.
- **Authoritative references** (sections must be confirmed before release; see Open decisions):

| Reference | Supports | Status |
| --- | --- | --- |
| IEEE Std 802.1D-2004, Clause 17 (RSTP): priority vectors and port role selection | Election order and tie-breaks, port roles, Port ID format | Section numbers not yet verified |
| IEEE Std 802.1D-2004, Clause 17, recommended Path Cost table; IEEE Std 802.1D-1998, Clause 8, Path Cost table | Short and long path-cost values | Not yet verified |
| Cisco, "Understand and Configure Spanning Tree Protocol (STP) on Catalyst Switches" | Plain-language explanation of the election; secondary source only | URL not yet verified |

The briefings explain these boundaries in plain language. Every authored round must have exactly one correct tree. A topology whose answer would depend on an excluded behaviour is rejected as an authoring error.

## The repeatable game loop

1. **Brief:** introduce one step of the election, its terms, and a worked example on a different topology.
2. **Inspect:** show the archipelago. Every island's banner shows its priority and MAC; every bridge shows its speed, its cost, and the Port ID at each end. The Ledger shows the same values as a table.
3. **Choose:** depending on the level, the player crowns the root, marks root ports, or sets every gate's role, then explicitly submits.
4. **Explain:** show the result, the values involved, and the rule that connects them. On a wrong answer, show what the player's tree actually does (a storm loop, a dark island, or the mismatched gate highlighted) and explain the first step of the election that went wrong.
5. **Retry or advance:** a wrong answer leaves the round playable with the player's choices still in place. A correct answer enables Next.
6. **Reflect:** the level summary shows rounds completed, valid attempts and assistance used.

**Worked interaction (Level 3, Round 1, "The Triangle"):**

The player sees three islands:
- **Aerie:** priority 4096, MAC `02:00:00:00:00:0a`
- **Bastion:** priority 32768, MAC `02:00:00:00:00:0b`
- **Cinder:** priority 32768, MAC `02:00:00:00:00:0c`

Every bridge is 1 Gb/s with cost 4. Each island uses `128.1` for its first bridge in this order and `128.2` for its second:
- Aerie `128.1` ↔ Bastion `128.1`
- Aerie `128.2` ↔ Cinder `128.1`
- Bastion `128.2` ↔ Cinder `128.2`

Aerie is crowned. The player marks Bastion `128.1` and Cinder `128.1` as root ports, but closes Bastion's gate `128.2` because Bastion "came second", and opens Cinder's.

That tree has no loop and every island is reachable, so there is no storm. Instead the Bastion–Cinder bridge is highlighted and the feedback reads:

> "Both ends of the Bastion–Cinder bridge offer root path cost 4, so the tie goes to the lower Bridge ID. Bastion (32768 · …:0b) is lower than Cinder (32768 · …:0c), so Bastion's end is **Designated** and stays open. The gate that closes is on **Cinder's** end. Only one end of a link blocks."

The player opens Bastion `128.2`, closes Cinder `128.2`, and submits. Messenger birds fly from Aerie's beacon across every open bridge and perch on Cinder's closed gate ("Blocked: still hears BPDUs"). Next appears.

## Required stories and acceptance criteria

### US1 · Make and understand a decision — P1

As a learner, I want to apply the election to visible values and understand the result.

- **AC1:** Given a fresh session, when I start, then I see the first briefing (Bridge IDs and "lowest wins") before any challenge.
- **AC2:** Given Level 3 Round 1 ("The Triangle"), when I submit Aerie as root; root ports Bastion `128.1` and Cinder `128.1`; Designated on Aerie `128.1`, Aerie `128.2` and Bastion `128.2`; and Blocked on Cinder `128.2`, then the round is marked correct, the tree lights up, and the explanation names the Bridge ID tie-break.
- **AC3:** Given that round, when I submit with Bastion `128.2` Blocked and Cinder `128.2` Designated, then the feedback identifies the misconception (the designated end is chosen by root path cost and then the lower Bridge ID, not by blocking the "second" bridge), completion stays unchanged, and I can retry.
- **AC4:** Given any phase where a required port has no role, or no island is crowned, when I submit, then input guidance points to the missing choice, and attempts and completion stay unchanged.

### US2 · Learn from help and finish the game — P1

As a learner, I want help when I'm stuck and a clear view of my progress.

- **AC5:** The first hint explains the method (which step of the election applies and what to compare). Further help shows a worked solution. Using either is recorded as assistance and does not mark the round complete.
- **AC6:** Each valid submission counts as one attempt until the round is solved. A correct submission completes the round once; submitting again after success has no effect.
- **AC7:** A level completes after both of its rounds are solved. Next opens the following round or level. After the final round, Next opens a session summary.
- **AC8:** Restart asks for confirmation, then clears the session and returns to the first briefing. Cancel keeps the session.

### US3 · Play with accessible controls — P1

As a keyboard user, I want to inspect the challenge, choose, submit, get help and advance without a mouse.

- **AC9:** All core controls have visible focus and accessible names. The Ledger table supports every action without using the map. Keyboard focus reaches islands and gates in a fixed order: islands by Bridge ID, then each island's ports by Port ID.
- **AC10:** Correct and incorrect feedback includes text, stays on screen to read, and is announced to assistive technology. Port roles are shown by shape and text as well as colour. With reduced motion enabled, storms, falls and birds become static highlights and captions with no loss of information.

### US4 · See the consequence — P2

As a learner, I want to see what my wrong tree would actually do to the network.

- **AC11:** When a submitted tree leaves a forwarding loop, the loop's bridges show a storm and the text names the loop, for example: "Loop: Aerie → Bastion → Cinder → Aerie. Broadcast frames would circulate forever."
- **AC12:** When a submitted tree leaves an island with no forwarding path to the root, that island goes dark, and the text names it and says it is unreachable.
- **AC13:** When a submitted tree has no loop and reaches every island but differs from the elected tree, there is no storm. The mismatched gates are highlighted and the text says "This tree would work, but it isn't the one STP elects."

## Version-one content

**Four levels, two rounds each, eight rounds in total.** Each round uses a new topology. Each level unlocks one more step of the election; the steps it doesn't test are pre-filled and locked so the player can see them.

| Level | Name | Player decides | Prerequisite | Mistake to expose |
| --- | --- | --- | --- | --- |
| 1 | Crown the Root | The root bridge only | None | "Highest priority number wins"; comparing MACs by the last byte or as text; "the switch in the middle is root" |
| 2 | Find the Way Home | The root port on each non-root island (root given) | Level 1 | Counting hops instead of adding costs; using your own port number before the sender's Bridge ID |
| 3 | Raise the Gates | Every port role (root given) | Level 2 | Blocking both ends of a link; blocking a port on the root bridge; choosing the designated end by port number; the parallel-link tie-break on the sender's Port ID |
| 4 | Loopfall | The full tree after a failure, including a new root if needed | Level 3 | "A blocked port stays blocked after a failure"; "the root never changes"; "the next root is whoever was closest to the old one" |

**Rounds:**

| Round | Topology idea | Key rule |
| --- | --- | --- |
| 1-1 | Three islands with priorities 61440, 4096 and 32768. The 61440 island has the lowest MAC. | Priority decides before MAC |
| 1-2 | Three islands, all priority 32768. MACs `02:00:00:00:1a:00`, `02:00:00:00:0f:ff`, `02:00:00:00:a0:00`. | Compare MACs as whole 48-bit numbers. `…:0f:ff` wins even though its last byte is the highest. |
| 2-1 | Root Aerie. Aerie–Bastion is 100 Mb/s (cost 19); Aerie–Cinder and Bastion–Cinder are 1 Gb/s (cost 4). | Bastion's way home is via Cinder (4 + 4 = 8), not the one-hop link (19) |
| 2-2 | Root Ridge (4096). Ridge–Bastion and Ridge–Cinder cost 4. Drift connects to Cinder on `128.1` and to Bastion on `128.2`, both cost 4. Bastion is `…:0b` and Cinder is `…:0c`, both priority 32768. | Both paths cost 8, so the lower sender Bridge ID (Bastion) wins. Drift's root port is `128.2`, not `128.1`. |
| 3-1 | The Triangle (the worked interaction above) | The designated end is chosen by Bridge ID; only one end blocks |
| 3-2 | Two islands with two parallel bridges, both cost 4: Aerie `128.1` ↔ Bastion `128.2`, and Aerie `128.2` ↔ Bastion `128.1` | Lowest sender Port ID wins. Bastion's root port is `128.2`, because it faces Aerie `128.1`. Bastion `128.1` blocks. |
| 4-1 | The Triangle from 3-1, then the Aerie–Cinder bridge collapses | Cinder's blocked `128.2` becomes its root port (cost 8); Bastion `128.2` stays designated |
| 4-2 | Four islands. Aerie (root, 4096) falls out of the sky. Bastion has priority 8192; the others have 32768. | A new election: Bastion becomes root because it has the lowest remaining Bridge ID, not because of its position |

The full topologies for rounds 4-1 and 4-2 are worked out during clarify, and their expected trees are recorded in the cases table before coding.

**Progression:** levels are played in order on the first playthrough, with no penalty for retries. Completion requires a correct submission in every round. Hints are always available. There are no points, lives, timer, leaderboard or streaks in v1.

**Session behaviour:** progress lasts for the current page session; reloading starts again. Saving across reloads is a stretch feature and must be specified before it is added.

## Cases the implementation must satisfy

These expected results are worked out by hand and must be confirmed by a second person against the references before coding.

| Case | Input state | Player action | Expected result | Why / source |
| --- | --- | --- | --- | --- |
| Correct root (1-1) | Priorities 61440 (MAC `…:01`), 4096 (MAC `…:09`), 32768 (MAC `…:05`) | Crown the 4096 island | Correct | Priority is compared before MAC |
| Plausible mistake (1-1) | Same | Crown the 61440 island | Incorrect: "Priority is compared first and lower wins. 4096 beats 61440 before the MACs are considered." | The "MAC first" and "highest number wins" misconceptions |
| Boundary (1-2) | All 32768. MACs `…:1a:00`, `…:0f:ff`, `…:a0:00` | Crown `…:0f:ff` | Correct | As numbers, …0fff < …1a00 < …a000 |
| Plausible mistake (1-2) | Same | Crown `…:1a:00` | Incorrect: "Compare the whole MAC address from the left, not the last byte." | Last-byte misconception |
| Correct (2-1) | Root Aerie. A–B cost 19, A–C cost 4, B–C cost 4 | Bastion's root port is its port toward Cinder | Correct: root path cost 8 < 19 | Root path cost is the sum of link costs |
| Plausible mistake (2-1) | Same | Bastion's root port is its port toward Aerie | Incorrect: "The direct bridge costs 19. Through Cinder it costs 4 + 4 = 8. Root path cost adds costs; it doesn't count hops." | Hop-count misconception |
| Boundary (2-2) | As in the rounds table | Drift's root port is `128.2` (toward Bastion) | Correct | Equal cost, so the lower sender Bridge ID wins |
| Plausible mistake (2-2) | Same | Drift's root port is `128.1` (toward Cinder) | Incorrect: "Both paths cost 8. Next, compare the sender's Bridge ID: Bastion (…:0b) beats Cinder (…:0c). Your own port number only matters after that." | Local Port ID used too early |
| Correct (3-1) | The Triangle | The roles in AC2 | Correct | Designated-port tie-break |
| Wrong shape (3-1) | The Triangle | Block both ends of Bastion–Cinder | Incorrect, no storm (AC13): "Only one end of a link blocks. Bastion's end is Designated." | Blocking both ends |
| Boundary (3-2) | Parallel bridges, as in the rounds table | Bastion's root port is `128.2`; Bastion `128.1` Blocked; both Aerie ports Designated | Correct | Lowest sender Port ID wins before local Port ID |
| Plausible mistake (3-2) | Same | Bastion's root port is `128.1` | Incorrect: "Same cost, same sender bridge. Compare the **sender's** Port ID: Aerie `128.1` beats Aerie `128.2`, so your gate facing Aerie `128.1` is the way home." | Local Port ID misconception |
| Correct (4-1) | The Triangle without Aerie–Cinder | Cinder's root port is `128.2`; Bastion `128.2` Designated; Aerie `128.1` Designated; Bastion `128.1` root | Correct | Re-election on the surviving links |
| Loop (consequence) | The Triangle | Leave every port Designated or root (nothing blocked) | Incorrect, with a storm on Aerie → Bastion → Cinder → Aerie (AC11) | Forwarding-loop analysis |
| Unsupported content | Two islands with the same Bridge ID, two ports on one island with the same Port ID, a cost of 0, or a disconnected topology | Open the round | A visible content error names the round. No grading and no progress. | Authoring error, not a learner failure |

## Experience direction

### Visual metaphor

| Networking concept | In Loopfall |
| --- | --- |
| Switch (bridge) | A floating island with a banner showing its name, priority and MAC |
| Root bridge | The crowned island: a lighthouse beacon and crown, raised slightly above the others |
| Link | A rope-and-plank bridge with a speed plaque and cost |
| Port | A gatehouse at each end of a bridge, labelled with its Port ID |
| Root port | A lantern on the gatehouse pointing toward the root: "the way home" |
| Designated port | A pennant on the gatehouse: this end speaks for the link |
| Blocked port | The gate is closed with a portcullis. It is visibly shut at one end only. A small ear icon shows it still hears BPDUs. |
| BPDU | A messenger bird flying outward from the root |
| Forwarding loop (wrong answer) | A storm cloud circling the loop's bridges, with lightning chasing round |
| Unreachable island (wrong answer) | The island dims, its banner greys out, and it drifts slightly lower |
| Link failure (Level 4) | A bridge snaps and falls away |
| Root failure (Level 4) | The root island crumbles and falls: **the Loopfall** |

### Other direction

- **One memorable moment:** on a correct submission, messenger birds launch from the root's beacon and fly outward along every forwarding bridge. They perch on each blocked gate without passing through it. Seeing the tree "breathe" for the first time is the payoff.
- **Always visible:** every Bridge ID, link speed and cost, and every Port ID. Root path costs appear after submission (and in hints). The Ledger is a toggle beside the map, never hidden behind hover.
- **Feedback voice:** a patient old Warden's tone that is technically exact. Explain the player's actual choice first, then the next step. Flavour text never replaces the technical sentence.
- **Layout:** the map comes first (about 60% of the width on a laptop), with the Ledger and actions beside it and the explanation below. On narrow screens, the Ledger becomes the main view and the map is optional.
- **Schematic view:** a plain toggle switches the illustrated map to a clean diagram with circles, lines and port labels. It is fully playable, and it is the fallback when art fails to load.

## Art direction

- **Mood:** calm, luminous, hand-crafted high fantasy. Think dusk-to-twilight skies, warm lantern light against cool blue-violet clouds, and a slightly stylised, low-poly-with-soft-shading finish. It should feel like a model railway in the clouds: readable and tactile, never gritty.
- **Palette:**
  - Sky: deep indigo to soft lilac, with cloud layers at varying opacity.
  - Islands: warm stone and moss.
  - Root beacon: gold.
  - Root-port lantern: amber.
  - Designated pennant: teal.
  - Blocked portcullis: slate.
  - Storm: desaturated violet with white lightning.
  - The role colours must stay distinguishable by people with common colour-vision deficiencies, and every role also has a distinct shape.
- **Camera:** a fixed isometric (or 30° dimetric) angle, so assets can be rendered once as sprites and arranged freely on a 2D board.
- **Typography:** a characterful display face for titles and island names, and a clean monospaced face for all technical values (Bridge IDs, MACs, costs, Port IDs). Technical values are always live text, never baked into art.
- **Readability rules:**
  - A role must be identifiable at 50% zoom.
  - Labels never overlap bridges; layout data positions them.
  - Islands are at least 96 px across on a laptop.
- **Motion:** gentle idle bobbing of islands (1–2 px) and drifting clouds. Feedback motion lasts 1.5 s or less and never blocks input. All of it is disabled with reduced motion.

## Asset list (v1)

All assets are original. Each one is recorded in the asset manifest with its provenance (see the plan). Technical values are never in the art.

| # | Asset | Variants / states | Purpose | Notes |
| --- | --- | --- | --- | --- |
| A1 | Floating island | 3 shape variants × 2 sizes; normal and dimmed (unreachable) | Switch | Modelled in Blender and rendered as transparent sprites; separate shadow layer |
| A2 | Root beacon and crown | Idle; ignite (crowning) | Root bridge | Overlay sprite placed on any island |
| A3 | Gatehouse | Neutral (no role); root-port lantern; designated pennant; blocked portcullis | Port roles | Must read at small size; 4 directions (or 2 plus mirroring) |
| A4 | Rope bridge | Forwarding; idle (no tree yet); snapping/broken | Link | A repeating segment stretched between any two gatehouses; speed plaque is a separate overlay |
| A5 | Speed plaque | 10 Mb, 100 Mb, 1 Gb, 10 Gb (icon or texture; the number is live text) | Link speed | No numbers in the art |
| A6 | Messenger bird | Flight cycle (6–8 frames); perched | BPDU | Small sprite sheet |
| A7 | Storm loop | Cloud ring segment; lightning arc | Forwarding loop | Tiles along a path; static variant for reduced motion |
| A8 | Island fall | Crumble sequence (sprite sheet or frames) | Root or bridge failure (Level 4) | Static "fallen" marker for reduced motion |
| A9 | Sky backdrop | 2–3 parallax layers (far sky, mid clouds, near wisps) | World | Compressed WebP; CSS gradient fallback |
| A10 | UI frame | Panel border, button states, focus ring style | Ledger and feedback panels | CSS where possible; images only for ornament |
| A11 | Loopfall logotype | Full and compact | Title screen, README | SVG |
| A12 | Icons | Crown, lantern, pennant, portcullis, ear (still hears BPDUs), hint, restart | Ledger and legend | Monochrome SVG; role colour applied in CSS |
| A13 | Favicon | 32 px and 180 px | Browser tab | Made from A11/A12 |
| A14 | Arcade card | 16:9 key art under 1 MB | Arcade listing (optional) | Rendered from a real game scene |
| A15 | Concept sheet | Not shipped | Art-direction reference | Kept in `assets/src/` for provenance |

Out of scope for v1: audio, character portraits, animated cutscenes, multiple biomes.

## Non-goals

No user accounts, multiplayer, backend, live switch access, runtime AI, leaderboard or level editor. The game does not simulate STP timers or convergence time, RSTP proposal/agreement, PVST+/MSTP or multiple VLANs, BPDU Guard, Root Guard, PortFast, Topology Change Notifications, or MAC-table behaviour. Visual polish must fit the existing mechanic.

## Open decisions for clarify

1. **Path-cost scale:** keep the 802.1D-1998 short values (19 / 4 / 2), which most learners see on Cisco gear, or use the 802.1D-2004 long values (200,000 / 20,000 / 2,000)? *Recommendation:* short values, always shown, with a briefing note that newer standards and some platforms use long values.
2. **References:** confirm the exact 802.1D-2004 clause and section numbers for role selection, the priority-vector comparison and the path-cost table, and verify the URL of any secondary source, before any briefing cites them.
3. **Grading granularity:** grade the whole tree and explain only the *first* wrong step in election order, or list every wrong port? *Recommendation:* mark every wrong port in the Ledger, and explain the first one in election order.
4. **Level 4 framing:** show the pre-failure tree, animate the fall, then let the player rebuild? Or show only the post-failure topology? *Recommendation:* show the old tree, animate the fall, then clear the roles for the player to set.
5. **Island names:** names in alphabetical order (Aerie, Bastion, Cinder, Drift) make ties easy to discuss but could suggest "alphabetical wins". *Recommendation:* keep them, and include at least one round where the alphabetically first island loses.
6. **Optional real-switch check:** is it worth confirming one topology (for example 2-1) on a virtual switch lab and keeping the output as evidence?

Record the answer beside each question, then delete this section once resolved.

## Release evidence

- Every required acceptance criterion has a recorded result.
- All eight rounds and their explanations have been checked against the references.
- A teammate has completed the core flow using only the keyboard and the Ledger.
- The asset manifest matches the shipped files, and the schematic fallback has been played.
- The README describes the implemented behaviour, the exact run and test commands, and any remaining limits.
