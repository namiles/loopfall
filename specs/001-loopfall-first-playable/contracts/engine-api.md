# Contract: Engine API

All functions are pure ES module exports: the same input gives the same output; no DOM, timers,
network, randomness or state changes. Types are defined in [../data-model.md](../data-model.md).

## `engine/bridgeid.js`

| Export | Signature | Contract |
| --- | --- | --- |
| `parseMac` | `(string) → bigint` | Throws on anything other than six hex octets |
| `compareBid` | `(a, b) → -1 \| 0 \| 1` | Priority first, then MAC as a number |
| `comparePid` | `(a, b) → -1 \| 0 \| 1` | Port priority first, then port number |
| `formatBid` | `(bridge) → "32768 · …:0b"` | Short form used in feedback |

## `engine/election.js`

`elect(topology) → ElectionResult`

- Root: minimum Bridge ID.
- Root path cost: shortest-path sum of link costs from the root.
- Root port per non-root bridge: minimum of `(neighbourCost + linkCost, BID(neighbour),
  PID(neighbour's port), PID(own port))`.
- Designated end per link: minimum of `(cost, BID, PID)` across its two ends; every port on the
  root bridge is designated; all other ports are blocked.
- `trace` has one entry per decision, in election order: root, root ports by Bridge ID, then links
  ordered by their designated end's (BID, PID).

`applyFailure(topology, failure) → Topology` removes the listed links, or the listed bridges and
all their links.

## `engine/consequences.js`

`analyse(topology, answer) → { loops: bridgeId[][], unreachable: bridgeId[] }`

A link forwards if neither end is `blocked`. Each loop is listed once, starting from its lowest
Bridge ID, in traversal order and closing on the start (for example `aerie → bastion → cinder →
aerie`). `unreachable` lists bridges with no forwarding path to the elected root.

## `engine/evaluate.js`

`evaluate(round, answer, previous?) → Evaluation`

| Condition | `status` | Attempt? |
| --- | --- | --- |
| Round failed validation | `content-error` | No |
| No root crowned where the phase requires it; a required port without a role; more than one root port on an island | `invalid-input` with `guidance` | No |
| Answer equals `previous.answer` | the previous evaluation, with `repeated: true` | No |
| Matches the elected result for the phase's fields | `correct` | Yes |
| Otherwise | `incorrect` | Yes |

Graded fields by phase: `root` (root only); `rootPorts` (one root port per non-root bridge);
`roles` (every port role); `failure` (root and every surviving port role).

`first` is the earliest mismatch in election order. `reasonCode` is one of:
`rootPriorityFirst`, `rootMacNumeric`, `rootPortCostNotHops`, `rootPortSenderBid`,
`rootPortSenderPid`, `rootPortLocalPid`, `rootPortOnly`, `designatedByCost`, `designatedByBid`, `designatedByPid`,
`rootBridgeAllDesignated`, `oneEndBlocks`, `failureReelect`, `failureUnblock`, `failureNewRoot`.

`consequences` is set for phases `roles` and `failure` only.

## `engine/feedback.js`

- `explain(evaluation, templates) → { heading, text, values }`: fills the template for
  `reasonCode` from `evidence`. For each SC-001 case, `text` contains the SC-001 reference
  sentence (X11). Matching allows one formatting difference: a Bridge ID may appear in full
  (`32768 · …:0b`) where the reference shows only the MAC (`…:0b`). Correct answers name the deciding rule (for 3-1: the Bridge ID tie-break).
- `consequenceText(report, names) → string[]`: "Loop: A → B → C → A. Broadcast frames would
  circulate forever."; "<Island> is unreachable: it has no open path to the root."; or "This tree
  would work, but it isn't the one STP elects."
- `workedSolution(electionResult, templates) → Step[]`: ordered steps with values, generated from
  the trace (X7).

## `engine/content.js`

`validate(levelsDocument) → { ok: true } | { ok: false, errors: [{ scope, roundId, rule, detail }] }`
using the rules in the data model. Each error has `scope` `document` or `round`:

- **Document-level** (JSON that can't be read, wrong `schemaVersion`, not exactly four levels of
  two rounds, duplicate level, round or source IDs): loading is blocked and the error screen is
  shown.
- **Round-level** (any per-round rule): that round is marked unavailable. When the player reaches
  it, the content-error screen names it, offers Retry loading, grades nothing and counts nothing,
  and Next stays unavailable. Earlier rounds keep their progress. A round with an error is never
  skipped, because the session cannot be completed without all eight rounds.

## `engine/state.js`

`createSession(levels)`, and reducers `choose`, `openHelp(tier)`, `submit`, `next`,
`requestRestart`, `confirmRestart`, `cancelRestart`, `setView`, `markArtUnavailable`. Each returns
a new session; the transitions are those in the data model's state machine.
