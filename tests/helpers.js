// Shared test helpers (no expected values are computed here).
import cases from './fixtures/cases.json' with { type: 'json' };

export { cases };

/** A round object as the engine sees it, built from a fixture round. */
export function fixtureRound(id) {
  const r = cases.rounds[id];
  return { id, phase: r.phase, topology: r.topology, failure: r.failure, locked: r.locked };
}

/** SC-001 sentences may show a Bridge ID as "…:0b" where the game shows "32768 · …:0b". */
export function normaliseBids(text) {
  return text.replace(/\d+ · …:/g, '…:');
}
