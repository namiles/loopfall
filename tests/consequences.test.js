import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyse } from '../engine/consequences.js';
import { applyFailure } from '../engine/election.js';
import { cases, fixtureRound } from './helpers.js';

for (const c of cases.cases.filter((x) => x.expected.loops || x.expected.unreachable)) {
  test(`${c.id}: loops and unreachable islands match the hand-worked result`, () => {
    const r = fixtureRound(c.round);
    const report = analyse(applyFailure(r.topology, r.failure), c.answer);
    assert.deepEqual(report.loops, c.expected.loops ?? []);
    assert.deepEqual(report.unreachable, c.expected.unreachable ?? []);
  });
}

test('parallel bridges with neither end blocked form a two-island loop', () => {
  const r = fixtureRound('L3-R2');
  const roles = { 'aerie:128.1': 'designated', 'aerie:128.2': 'designated', 'bastion:128.2': 'root', 'bastion:128.1': 'designated' };
  assert.deepEqual(analyse(r.topology, { roles }).loops, [['aerie', 'bastion', 'aerie']]);
});

test('the correct Triangle tree has no loop and reaches every island', () => {
  const c = cases.cases.find((x) => x.id === '3-1-correct');
  const report = analyse(fixtureRound('L3-R1').topology, c.answer);
  assert.deepEqual(report, { loops: [], unreachable: [] });
});
