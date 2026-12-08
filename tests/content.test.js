import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../engine/content.js';
import { evaluate } from '../engine/evaluate.js';
import { applyFailure } from '../engine/election.js';
import levels from '../data/levels.json' with { type: 'json' };
import trial from './fixtures/trial-round.json' with { type: 'json' };
import { cases } from './helpers.js';

const clone = (x) => structuredClone(x);
const roundOf = (doc, id) => doc.levels.flatMap((l) => l.rounds).find((r) => r.id === id);
const roundErrors = (result, id) => result.errors.filter((e) => e.roundId === id);

test('the shipped levels file is valid', () => {
  const result = validate(levels);
  assert.deepEqual(result.errors, []);
  assert.equal(result.ok, true);
});

test('every shipped round uses exactly the reviewed fixture topology (SC-001)', () => {
  for (const level of levels.levels) {
    for (const round of level.rounds) {
      const f = cases.rounds[round.id];
      assert.ok(f, `fixture for ${round.id}`);
      const strip = (t) => ({ bridges: t.bridges.map(({ pos, art, ...b }) => b), links: t.links });
      assert.deepEqual(strip(round.topology), f.topology, round.id);
      assert.equal(level.phase, f.phase, round.id);
      assert.deepEqual(round.failure, f.failure, round.id);
      assert.deepEqual(round.locked ?? {}, f.locked, round.id);
    }
  }
});

const breakers = {
  'duplicate bridge id': (r) => { r.topology.bridges[1].id = r.topology.bridges[0].id; },
  'duplicate Bridge ID (same priority and MAC)': (r) => { r.topology.bridges[1].priority = r.topology.bridges[0].priority; r.topology.bridges[1].mac = r.topology.bridges[0].mac; },
  'duplicate Port ID on one bridge': (r) => { r.topology.links[1].a.port.number = r.topology.links[0].a.port.number; },
  'self-link': (r) => { r.topology.links[0].b.bridge = r.topology.links[0].a.bridge; },
  'cost 0': (r) => { r.topology.links[0].cost = 0; },
  'cost not matching the table': (r) => { r.topology.links[0].cost = 5; },
  'disconnected topology': (r) => { r.topology.links = r.topology.links.slice(0, 1); },
  'priority not a multiple of 4096': (r) => { r.topology.bridges[0].priority = 1000; },
  'upper-case MAC': (r) => { r.topology.bridges[0].mac = '02:00:00:00:00:0A'; },
  'port priority not a multiple of 16': (r) => { r.topology.links[0].a.port.priority = 100; },
  'three hints': (r) => { r.hints = ['a', 'b', 'c']; },
};

for (const [name, breakIt] of Object.entries(breakers)) {
  test(`a round with ${name} is rejected, naming the round, and other rounds stay valid`, () => {
    const doc = clone(levels);
    breakIt(roundOf(doc, 'L3-R1'));
    const result = validate(doc);
    assert.equal(result.ok, false);
    const errs = roundErrors(result, 'L3-R1');
    assert.ok(errs.length > 0, 'error names L3-R1');
    assert.ok(errs.every((e) => e.scope === 'round'));
    assert.deepEqual(result.errors.filter((e) => e.roundId !== 'L3-R1'), []);
  });
}

test('a port on two links is rejected', () => {
  const doc = clone(levels);
  const r = roundOf(doc, 'L3-R1');
  r.topology.links[2].a = clone(r.topology.links[0].a);
  assert.ok(roundErrors(validate(doc), 'L3-R1').some((e) => e.rule === 'unique-port' || e.rule === 'connected'));
});

test('a failure round that is disconnected after the failure is rejected', () => {
  const doc = clone(levels);
  const r = roundOf(doc, 'L4-R1');
  r.failure = { links: ['ab', 'ac'] };
  assert.ok(roundErrors(validate(doc), 'L4-R1').some((e) => e.rule === 'connected-after-failure'));
});

test('a lock for a step at or after the phase is rejected (X5)', () => {
  const doc = clone(levels);
  roundOf(doc, 'L1-R1').locked = { root: 'bastion' };
  roundOf(doc, 'L4-R2').locked = { root: 'bastion' };
  const result = validate(doc);
  assert.ok(roundErrors(result, 'L1-R1').some((e) => e.rule === 'locked-step'));
  assert.ok(roundErrors(result, 'L4-R2').some((e) => e.rule === 'locked-step'));
});

test('a lock that disagrees with the election is rejected', () => {
  const doc = clone(levels);
  roundOf(doc, 'L3-R1').locked = { root: 'bastion' };
  assert.ok(roundErrors(validate(doc), 'L3-R1').some((e) => e.rule === 'locked-agrees'));
});

test('a briefing citing an unknown or unverified source is a document-level error', () => {
  const doc = clone(levels);
  doc.sources.push({ id: 'unverified-x', title: 't', url: 'u', section: 's', claim: 'c', verifiedBy: null, verifiedOn: null });
  doc.levels[0].briefing.sourceIds = ['unverified-x', 'nope'];
  const result = validate(doc);
  assert.ok(result.errors.some((e) => e.scope === 'document' && e.rule === 'source-unverified'));
  assert.ok(result.errors.some((e) => e.scope === 'document' && e.rule === 'source-missing'));
});

test('a wrong level count is a document-level error', () => {
  const doc = clone(levels);
  doc.levels.pop();
  const result = validate(doc);
  assert.equal(result.ok, false);
  assert.ok(result.errors.every((e) => e.scope === 'document'));
});

test('island names and MACs may repeat across rounds (X9)', () => {
  const names = levels.levels.flatMap((l) => l.rounds).flatMap((r) => r.topology.bridges.map((b) => b.name));
  assert.ok(names.filter((n) => n === 'Aerie').length > 1);
  assert.equal(validate(levels).ok, true);
});

test('a trial round of an existing phase loads and grades by data alone (C6)', () => {
  const doc = clone(levels);
  const extra = clone(trial.round);
  extra.id = 'L3-R9';
  doc.levels[2].rounds[1] = extra;
  assert.deepEqual(validate(doc).errors, []);
  const round = { ...extra, phase: doc.levels[2].phase };
  assert.equal(evaluate(round, trial.correctAnswer).status, 'correct');
  assert.equal(evaluate(round, trial.wrongAnswer).status, 'incorrect');
  assert.ok(applyFailure(extra.topology, null).bridges.length === 4);
});
