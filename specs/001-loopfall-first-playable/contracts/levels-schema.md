# Contract: `data/levels.json`

Authored content format. Entity rules and validation are in
[../data-model.md](../data-model.md#validation-rules-per-round-unless-stated-x9).

```jsonc
{
  "schemaVersion": 1,
  "costTable": { "10M": 100, "100M": 19, "1G": 4, "10G": 2 },
  "sources": [{
    "id": "8021d-2004-17-roles", "title": "IEEE Std 802.1D-2004", "url": "…",
    "section": "…", "claim": "Port role selection", "verifiedBy": null, "verifiedOn": null
  }],
  "templates": {
    "rootPortSenderBid": "Both paths cost {cost}. Next, compare the sender's Bridge ID: {winner} beats {loser}. Your own port number only matters after that."
    // one entry per reason code, plus solution-step and consequence templates
  },
  "levels": [{
    "id": "L3", "title": "Raise the Gates", "outcome": "LO3", "phase": "roles",
    "briefing": { "text": "…", "sourceIds": ["8021d-2004-17-roles"], "example": { /* Topology */ } },
    "rounds": [{
      "id": "L3-R1", "title": "The Triangle",
      "topology": {
        "bridges": [
          { "id": "aerie",   "name": "Aerie",   "priority": 4096,  "mac": "02:00:00:00:00:0a", "pos": { "x": 0, "y": 0 }, "art": "island-a" },
          { "id": "bastion", "name": "Bastion", "priority": 32768, "mac": "02:00:00:00:00:0b", "pos": { "x": 1, "y": 1 }, "art": "island-b" },
          { "id": "cinder",  "name": "Cinder",  "priority": 32768, "mac": "02:00:00:00:00:0c", "pos": { "x": -1, "y": 1 }, "art": "island-c" }
        ],
        "links": [
          { "id": "ab", "speed": "1G", "cost": 4, "a": { "bridge": "aerie", "port": { "priority": 128, "number": 1 } }, "b": { "bridge": "bastion", "port": { "priority": 128, "number": 1 } } },
          { "id": "ac", "speed": "1G", "cost": 4, "a": { "bridge": "aerie", "port": { "priority": 128, "number": 2 } }, "b": { "bridge": "cinder",  "port": { "priority": 128, "number": 1 } } },
          { "id": "bc", "speed": "1G", "cost": 4, "a": { "bridge": "bastion", "port": { "priority": 128, "number": 2 } }, "b": { "bridge": "cinder", "port": { "priority": 128, "number": 2 } } }
        ]
      },
      "failure": null,
      "locked": { "root": "aerie" },
      "hints": ["Method: …", "Worked step: …"]
    }]
  }]
}
```

Changes from `StarterKit/PLAN.md`: `solutionNote` removed (X7); `templates` moved to the top
level; `locked` limited to earlier steps (X5); `sources` gain `verifiedBy` and `verifiedOn` (R1).
Phase `failure` rounds have no `locked` root, because the player crowns the new root.

Round 4-2 ("The Fall of Aerie") uses `failure: { "bridges": ["aerie"] }`; round 4-1 uses
`failure: { "links": ["ac"] }`. Topologies are exactly as in spec.md.

**Compatibility**: a change to this format increments `schemaVersion` and updates
`content.test.js`. Adding a round of an existing phase needs no code change (C6), which is proved
by `tests/fixtures/trial-round.json`.
