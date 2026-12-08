import { test } from 'node:test';
import assert from 'node:assert/strict';
import { elect, applyFailure } from '../engine/election.js';
import { cases, fixtureRound } from './helpers.js';

const graded = (id) => {
  const r = fixtureRound(id);
  return applyFailure(r.topology, r.failure);
};

for (const [id, want] of Object.entries(cases.elections)) {
  test(`elect() matches the hand-worked tree for ${id}`, () => {
    const topo = id.endsWith('-prefall') ? fixtureRound(id.replace('-prefall', '')).topology : graded(id);
    const got = elect(topo);
    assert.equal(got.root, want.root);
    assert.deepEqual(got.rootPathCost, want.rootPathCost);
    assert.deepEqual(got.roles, want.roles);
  });
}

for (const d of cases.deciding) {
  test(`${d.round}: ${d.step} ${d.subject} is decided by ${d.deciding}`, () => {
    const got = elect(graded(d.round));
    const step = got.trace.find((s) => s.step === d.step && s.subject === d.subject);
    assert.ok(step, 'step present in trace');
    assert.equal(step.deciding, d.deciding);
  });
}

test('applyFailure removes a link, or a bridge and all its links', () => {
  const tri = fixtureRound('L4-R1');
  assert.deepEqual(applyFailure(tri.topology, tri.failure).links.map((l) => l.id), ['ab', 'bc']);
  const fall = fixtureRound('L4-R2');
  const after = applyFailure(fall.topology, fall.failure);
  assert.deepEqual(after.bridges.map((b) => b.id).sort(), ['bastion', 'cinder', 'drift']);
  assert.deepEqual(after.links.map((l) => l.id).sort(), ['cb', 'cd', 'db']);
});

test('trace is in election order: root, root ports, then links', () => {
  const steps = elect(graded('L3-R1')).trace.map((s) => s.step);
  assert.equal(steps[0], 'root');
  const lastRootPort = steps.lastIndexOf('rootPort');
  const firstLink = steps.indexOf('designated');
  assert.ok(lastRootPort < firstLink);
});
