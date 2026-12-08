<!--
Sync Impact Report (scratch for amendment review; remove before committing)
- Version change: (unfilled template) → 1.0.0
- Source: StarterKit/CONSTITUTION.md, adopted as written; principles C1–C8 keep their IDs.
- Modified principles: template placeholders 1–5 replaced by eight principles:
  C1 Technical Truth Is a Release Requirement
  C2 Every Round Teaches Through a Decision
  C3 Progress Is Honest and Retry Is Safe
  C4 Access Is Part of the Core Game
  C5 The First Version Is Deterministic and Self-Contained
  C6 Content and Logic Can Be Reviewed Separately
  C7 Done Is Demonstrated
  C8 Art Serves the Lesson and Has a Known Origin
- Added sections: Product Scope (First Release); Development Workflow and Quality Gates;
  Governance → Open Conflicts.
- Removed sections: none.
- Wording changes from source (no weakening):
  - C6: "should need only a data change" → "MUST need only a data change", matching its
    Evidence line, which already tests it as a requirement.
  - Each principle gains a short Rationale line taken from the starter spec's intent.
- Templates: not modified. This command does not edit templates.
- Deferred TODOs: none for placeholders. Conflicts OC-1 to OC-6 under Governance need decisions.
-->

# Loopfall Constitution

**Purpose:** help network learners practice **Spanning Tree Protocol (STP) elections**, meaning
how switches pick one root bridge and then decide which ports forward and which block. The
player does this by **crowning the root island and setting every bridge gate** in a sky
archipelago where loops can fall apart.

## Core Principles

### C1 · Technical Truth Is a Release Requirement

The game MUST NOT reward a technically incorrect spanning tree. Grading MUST be reproducible
from a documented rule and the round's topology. Unsupported or ambiguous content is an
authoring error. Such a round MUST show an explanation that it is unavailable, and it MUST NOT
be graded.

**The model being taught:** the converged (stable) result of the IEEE 802.1D spanning tree
election, in this order:

1. The root bridge is the one with the lowest Bridge ID (priority, then MAC address).
2. Each non-root bridge has one root port. It is chosen by lowest root path cost, then lowest
   sender Bridge ID, then lowest sender Port ID, then lowest local Port ID.
3. On each link, one end is designated. It is chosen by lowest root path cost, then lowest
   Bridge ID, then lowest Port ID.
4. Every other port blocks. RSTP calls these blocked ports *Alternate*.

**Main simplifications:**

- Point-to-point links only.
- One VLAN, so the system ID extension is ignored.
- Each link has a single cost that applies in both directions.
- No timers, port states during convergence (listening/learning), or BPDU timing are modelled.
- No shared segments (hubs), so no Backup ports.

These simplifications MUST appear in the first briefing and in the README wherever they affect
what the player can conclude.

**The fantasy world illustrates the rules; it never changes them.** Islands, bridges, messenger
birds and storms are a picture of the election. If an animation and the evaluator disagree, the
evaluator is right and the animation is a bug.

**Evidence:**

- Expected results for correct, plausible-wrong and boundary cases are worked out by hand and
  recorded separately from the code being tested.
- Each election rule has a source and section.
- Every shipped briefing and explanation has been reviewed against those sources.
- Optional: one shipped topology is confirmed on a real or virtual switch, with the output kept.

**Rationale:** a teaching game that rewards a wrong tree teaches the wrong tree.

### C2 · Every Round Teaches Through a Decision

The player's main action MUST be the election itself: choose a root bridge, a root port or a
port role. Each step of the election MUST be introduced before it is tested. Every value needed
to decide MUST stay on screen (priorities, MAC addresses, link costs, Port IDs).

A wrong answer MUST explain which step of the election the player got wrong, using the actual
values, and give a useful next step. A correct answer MUST explain why it works, again using the
values.

**Learning sequence:** crown the root (foundation) → find each bridge's way home (application)
→ raise the gates on the full tree (application) → rebuild after a bridge or island falls
(transfer).

Hints MUST reveal a method first, then a worked step. A worked solution MUST be available when a
learner is stuck. Viewing one is recorded as assistance, never as independent mastery.

**Evidence:** a teammate can connect each player action to a learning outcome, and can describe
what they learned from a deliberately wrong choice.

**Rationale:** learners memorise "lowest Bridge ID wins" and guess the rest; only a decision
with explained consequences exposes the later steps.

### C3 · Progress Is Honest and Retry Is Safe

A round completes only on a valid, correct submission. A wrong answer keeps the round available.
An incomplete or malformed submission (for example, a port left without a role) gets input
guidance and MUST NOT count as an attempt. Pressing Submit again MUST NOT award progress twice.

In this version there are **no lives, countdown or speed bonus**. Hints and retries carry no
penalty. Completed rounds, attempts and assistance MUST be shown separately, because completing a
round is not proof of independent mastery.

**Evidence:** checks for wrong answers, repeated Submit, hints, completion and reset all match
the specification.

**Rationale:** penalties push learners to guess instead of reason; merged counters misreport
what was learned.

### C4 · Access Is Part of the Core Game

Every core action MUST be possible by keyboard, with visible focus, readable labels and a
sensible order. The illustrated island map MUST always have a text equivalent, the **Ledger**: a
table of every bridge and port in which roles can also be set.

Success, failure and port roles MUST be conveyed with text and shape as well as colour. A blocked
gate looks closed, not just red. The reduced-motion setting MUST be respected: storms, falling
islands and birds become static highlights with text. Animation MUST NOT delay feedback or
controls.

The game MUST be usable on a typical laptop and in a narrow browser window. Dense technical data
may scroll inside its own labelled container, but the action buttons MUST stay visible.

**Evidence:** a keyboard-only playthrough, a narrow-window check and a reduced-motion check.
Record what was actually checked; do not claim full accessibility certification.

**Rationale:** a learner who cannot operate or perceive the map cannot practise the election.

### C5 · The First Version Is Deterministic and Self-Contained

The game ships authored topologies and deterministic election logic. It MUST NOT need an
account, backend, live device connection, AI model or API key.

AI tools (coding agents, Blender MCP, image generation) may help build the code and art during
development. Their output gets the same review as any other contribution, and its origin is
recorded (see C8).

Runtime AI tutoring, randomly generated topologies and free-text AI grading are stretch work.
Adding any of them requires an explicit change to this constitution, the specification and the
verification approach before implementation.

**Evidence:** a clean browser session can play using only the project's static files; no
external service decides an answer.

**Rationale:** C1 needs reproducible grading, which an external or non-deterministic decider
cannot guarantee.

### C6 · Content and Logic Can Be Reviewed Separately

Topologies, briefings, hints, sources and difficulty MUST live in editable data. Election rules
MUST be kept separate from rendering, animation and progress tracking. Data MUST be validated
before a round is presented.

Feedback MUST agree with the evaluator's reasoning. A hand-written answer key MUST NOT silently
override the election engine.

Adding a new topology that uses an existing mechanic MUST need only a data change and its checks:
no new scoring path and no new screen.

**Evidence:** inspect one round's topology data, trace one answer through the evaluator, and add
a trial topology without changing the election engine.

**Rationale:** reviewers of teaching content and reviewers of election logic are often different
people; each must be able to check their part alone.

### C7 · Done Is Demonstrated

Ship only the agreed scope. The requirements, plan, tasks and README MUST all describe the same
game. A feature is complete when its acceptance criteria pass and its actual status is recorded.
A screenshot, a ticked task box or the agent saying "done" is not enough on its own.

Incorrect teaching and broken core interactions MUST be fixed before visual effects are added.
Failed and untested checks MUST stay visible.

**Evidence:** run and test commands anyone can repeat, recorded verification results, a
playthrough from a fresh start, and a README another attendee can follow.

**Rationale:** claims of completion are cheap; repeatable evidence is what another person can
trust.

### C8 · Art Serves the Lesson and Has a Known Origin

Every asset MUST make a rule easier to see or the world easier to read. Text labels for values
MUST NOT be baked into images; they are rendered as text so they stay sharp, translatable and
accessible.

All shipped art MUST be original to this project or have a compatible licence. Each asset MUST
have a provenance record: tool, prompt or source file, licence and date.

A page-weight budget MUST be set in the plan and checked before release. If an asset is missing
or fails to load, the game MUST fall back to the plain schematic view, which is still fully
playable.

**Evidence:** the asset manifest matches the shipped files, each asset has provenance, the
page-weight budget is measured, and a run with assets blocked still completes a round.

**Rationale:** art that hides values or fails to load must never cost the learner the lesson,
and AI-assisted art (C5) needs a traceable origin before it ships.

## Product Scope (First Release)

- **One core mechanic:** assign the spanning-tree outcome for a small topology.
- **Four levels of two rounds each** (eight rounds), played in a desktop browser.
- There is no fixed time budget.
- Scope changes only through an agreed update to this constitution and the specification.
- Stretch work named in C5 (runtime AI tutoring, random topologies, free-text AI grading) is out
  of scope until this constitution is amended.

## Development Workflow and Quality Gates

- Work follows the Spec Kit sequence: constitution → specify → clarify → plan → tasks → analyze
  → implement. Planning inputs are `StarterKit/SPEC.md` and `StarterKit/PLAN.md`.
- Each principle's **Evidence** line is a release gate. A gate is recorded as pass, fail or not
  run, with date, environment and evidence; "not run" is never reported as a pass (C7).
- Order of priority when time runs short: correctness and feedback (C1, C2) and the Ledger (C4)
  are never cut. Visual effects are cut before core interactions (C7).
- `/speckit-analyze` checks spec, plan and tasks against this constitution. A constitution
  conflict it reports is resolved openly under Governance, not worked around.

## Governance

This constitution takes precedence over the specification, plan and tasks. Where they conflict,
the conflict is resolved openly and recorded; it is never resolved by quietly editing the lower
document or the code.

**Amendment procedure:** for any material change, record the reason, update the affected
specification and plan, and rerun analysis. The build agent MUST NOT weaken a principle just to
make its implementation pass.

**Versioning policy:** semantic versioning.

- MAJOR: a principle is removed or redefined in a way that permits something it forbade.
- MINOR: a principle or section is added, or guidance is materially expanded.
- PATCH: clarifications, wording and typo fixes with no change in meaning.

**Compliance review:** every plan and tasks file includes a constitution check against C1–C8.
Before release, each Evidence gate has a recorded result.

### Open Conflicts

These were found while adopting the starter constitution. The principle stands as written until
each one is resolved by an amendment or a change to the lower document.

- **OC-1 · Scope cut vs. fixed scope (Product Scope, C7).** PLAN.md "Scope controls" allows
  cutting Level 4 Round 2. That would ship seven rounds, against "four levels of two rounds
  each". Cutting it requires an amendment first; the plan cannot authorise it alone.
- **OC-2 · Arcade card and screenshot vs. no baked values (C8).** A14 is "rendered from a real
  game scene", and slice 6 adds a README screenshot. Both would bake Bridge IDs, MACs and costs
  into an image. Decide whether such marketing and documentation images are outside "assets", or
  render them with value labels hidden.
- **OC-3 · Page weight vs. asset budget (C8).** C8 requires a *page-weight* budget. PLAN.md sets
  budgets only for art (3 MB total, 500 KB per sprite sheet, 1 MB for A14). Fonts (a display face
  and a monospaced face), JS, CSS and JSON are not budgeted. The plan must set a whole-page
  figure.
- **OC-4 · Partial fallback vs. schematic fallback (C8).** C8 says a missing asset triggers the
  schematic view. PLAN.md applies this to "any required sprite", and SPEC.md gives the sky
  backdrop (A9) a CSS gradient fallback instead. The spec must list which assets are "required";
  any partial fallback must still keep the game fully playable.
- **OC-5 · "Compatible licence" is undefined (C8).** The repository is Apache-2.0, while
  SPEC.md says all assets are original (stricter than C8). State which licences count as
  compatible, or adopt the spec's original-only rule.
- **OC-6 · Unmeasured terms (C4).** "Typical laptop" and "narrow browser window" have no figures.
  The plan must name the viewports checked (for example, a laptop width and a narrow width in
  CSS pixels) so the C4 evidence is repeatable.

**Version**: 1.0.0 | **Ratified**: 2026-12-07 | **Last Amended**: 2026-12-07
