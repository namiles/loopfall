# Data Model: Loopfall First Playable

Phase 1 output for [plan.md](plan.md). The file format is in
[contracts/levels-schema.md](contracts/levels-schema.md); the engine functions are in
[contracts/engine-api.md](contracts/engine-api.md).

## Authored content (`data/levels.json`)

### LevelsDocument

| Field | Type | Rule |
| --- | --- | --- |
| `schemaVersion` | integer | `1` |
| `costTable` | map speed → cost | `{ "10M": 100, "100M": 19, "1G": 4, "10G": 2 }` (research R8) |
| `sources` | Source[] | IDs unique across the file |
| `templates` | map reasonCode → string | Every reason code used by the engine has a template (X11) |
| `levels` | Level[4] | Exactly four, in order L1–L4 (FR-007) |

### Source

`id`, `title`, `url`, `section`, `claim`, `verifiedBy`, `verifiedOn`. A briefing may cite a source
only if `verifiedBy` and `verifiedOn` are set (C1, research R1).

### Level

`id` (`L1`–`L4`), `title`, `outcome` (`LO1`–`LO4`), `phase` (`root` | `rootPorts` | `roles` |
`failure`), `briefing` { `text`, `sourceIds[]`, `example` (Topology, different from every round in
the level) }, `rounds` (exactly 2).

### Round

| Field | Type | Rule |
| --- | --- | --- |
| `id` | string | `L<level>-R<n>`, unique in the file |
| `title` | string | e.g. "The Triangle", "The Fall of Aerie" |
| `topology` | Topology | Validated before display |
| `failure` | `null` or { `links`: linkId[] } or { `bridges`: bridgeId[] } | Required in phase `failure`, otherwise `null` |
| `locked` | { `root`?: bridgeId, `rootPorts`?: map } | Only steps **before** the phase (X5): `rootPorts` phase may lock `root`; `roles` phase may lock `root`; `failure` locks nothing |
| `hints` | [string, string] | Tier 1 method, tier 2 worked step (X7) |

There is no answer field. Expected results come only from `elect()` (C6).

### Topology

- **Bridge**: `id`, `name`, `priority` (multiple of 4096, 0–61440), `mac` (six lower-case hex
  octets), `pos` {x, y} (layout only), `art` (manifest ID for the island variant).
- **Link**: `id`, `speed` (`10M` | `100M` | `1G` | `10G`), `cost` (positive integer; equals
  `costTable[speed]` unless `customCost: true`), `a` and `b`: { `bridge`, `port`: { `priority`
  (multiple of 16, 0–240), `number` (1–4095) } }.
- **Port** is identified by `<bridgeId>:<priority>.<number>`, for example `bastion:128.2`.

### Validation rules (per round unless stated; X9)

1. Bridge IDs, names and MACs unique within the topology.
2. Bridge IDs (priority + MAC) unique within the topology.
3. Port IDs unique within each bridge; each port on at most one link.
4. Every link joins two different, existing bridges.
5. Costs positive; cost equals the table value unless `customCost`.
6. Topology connected; for `failure`, also connected after the failure is applied.
7. `locked` holds only earlier steps and agrees with `elect()`.
8. All `sourceIds` resolve; cited sources are verified.
9. Level, round and source IDs unique across the file.

Any failure rejects the round with a content error that names it (FR-004). The round is never
graded and changes no progress. See [contracts/engine-api.md](contracts/engine-api.md#enginecontentjs)
for document-level versus round-level errors; progress cannot pass a round with an error.

## Computed results (never authored)

### ElectionResult

`root`, `rootPathCost` {bridgeId → number}, `rootPort` {bridgeId → portKey | null},
`roles` {portKey → `root` | `designated` | `blocked`}, `trace` [TraceEntry].

**TraceEntry**: `step` (`root` | `rootPort` | `designated`), `subject` (bridge or link ID),
`candidates` (compared vectors with values), `deciding` (root: `priority` | `mac`; root port: `only` | `cost` | `senderBid` | `senderPid` |
`localPid`; designated: `cost` | `bid` | `pid`), `winner`.

### Answer

`{ root: bridgeId | null, roles: { portKey: "root" | "designated" | "blocked" | null } }`.
Locked fields are filled in from the round. Ports on failed links or bridges are absent (X8).

### Evaluation

`status` (`correct` | `incorrect` | `invalid-input` | `content-error`), `expected`, `wrong`
[{subject, expected, given}], `first`, `reasonCode`, `evidence`, `consequences`
(`{ loops: bridgeId[][], unreachable: bridgeId[] }` for phases `roles` and `failure`, else
`null`; X10), `guidance` (for `invalid-input`: which choice is missing or doubled).

### ConsequenceReport

A link forwards if neither end is blocked. `loops` are the cycles in the forwarding graph, each
an ordered list of islands; `unreachable` lists bridges with no forwarding path to the elected
root. An answer with no loop and no unreachable island that differs from the elected tree gives
the AC13 message.

## Session state

### RoundProgress (one per round)

| Field | Meaning |
| --- | --- |
| `completed` | true after the first correct submission; never reset except by Restart |
| `attempts` | valid, changed submissions before completion (FR-019) |
| `hintTier` | highest help tier opened before completion: 0, 1, 2 or 3 (3 = worked solution) |
| `assisted` | `hintTier > 0` |
| `lastGraded` | the last graded answer and its evaluation (for unchanged-resubmission detection) |
| `answer` | in-progress choices, kept after a wrong submission (FR-016) |

### Session

`currentLevel`, `currentRound`, `view` (`illustrated` | `schematic`), `artAvailable` (false after
any runtime asset fails: X3), `screen`, `progress` {roundId → RoundProgress}.

### Session state machine

```text
loading ─ok─► title ─► briefing(level) ─► [L4: old tree → failure animation (skippable)] ─► awaiting-answer
loading ─content error─► error(round named) ─retry─► loading

awaiting-answer
  ├─ choose/hint/solution ─────────────► awaiting-answer   (never submits; help raises hintTier)
  ├─ Submit, invalid input ────────────► guidance ─► awaiting-answer   (attempts unchanged)
  ├─ Submit, same as lastGraded ───────► feedback (repeated) ─► awaiting-answer (attempts unchanged)
  ├─ Submit, incorrect ────────────────► feedback (+consequences) ─► awaiting-answer (attempts+1, choices kept)
  └─ Submit, correct ──────────────────► solved (attempts+1, completed=true, Submit disabled)
solved ─Next─► next round | next level briefing (after level summary) | session summary
any ─Restart─► confirm ─Confirm─► title (all progress cleared) | ─Cancel─► previous screen unchanged
```

Rules: Submit after `solved` has no effect (guarded in state, not only by the disabled button).
Help opened after completion does not change `hintTier`. Next is the only way to advance.

### Summaries

- **Level summary** (after both rounds of a level): per round `completed`, `attempts`,
  `assisted`.
- **Session summary** (after round 4-2): the same for all eight rounds plus totals, shown as
  three separate figures (FR-021).

## Fixtures (`tests/fixtures/cases.json`)

Each case: `id`, `round` (or inline topology), `answer`, `expected` {`status`, `reasonCode`,
`referenceText` (the SC-001 sentence), `loops`, `unreachable`, `roles`}. The header records
`reviewedBy` and `reviewedOn`. Written by hand from spec SC-001; never generated by the engine.
