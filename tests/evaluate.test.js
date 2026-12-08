import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, normaliseAnswer } from '../engine/evaluate.js';
import { cases, fixtureRound } from './helpers.js';

for (const c of cases.cases) {
  test(`${c.id}: status ${c.expected.status}${c.expected.reasonCode ? ` / ${c.expected.reasonCode}` : ''}`, () => {
    const result = evaluate(fixtureRound(c.round), c.answer);
    assert.equal(result.status, c.expected.status);
    if (c.expected.reasonCode) assert.equal(result.reasonCode, c.expected.reasonCode);
    if (c.expected.status === 'correct') assert.deepEqual(result.wrong, []);
  });
}

test('invalid input: no root in the root phase', () => {
  const r = evaluate(fixtureRound('L1-R1'), { root: null, roles: {} });
  assert.equal(r.status, 'invalid-input');
  assert.equal(r.guidance.kind, 'no-root');
});

test('invalid input: no root in the failure phase', () => {
  const r = evaluate(fixtureRound('L4-R2'), { root: null, roles: {} });
  assert.equal(r.guidance.kind, 'no-root');
});

test('invalid input: a required port without a role names the port', () => {
  const c = cases.cases.find((x) => x.id === '3-1-correct');
  const roles = { ...c.answer.roles, 'cinder:128.2': null };
  const r = evaluate(fixtureRound('L3-R1'), { root: 'aerie', roles });
  assert.equal(r.status, 'invalid-input');
  assert.equal(r.guidance.kind, 'missing-role');
  assert.deepEqual(r.guidance.subjects, ['cinder:128.2']);
});

test('invalid input: a missing root port in Level 2 names the island', () => {
  const r = evaluate(fixtureRound('L2-R1'), { root: 'aerie', roles: { 'cinder:128.1': 'root' } });
  assert.equal(r.guidance.kind, 'missing-root-port');
  assert.deepEqual(r.guidance.subjects, ['bastion']);
});

test('invalid input: two root ports on one island (X8)', () => {
  const r = evaluate(fixtureRound('L2-R1'), { root: 'aerie', roles: { 'bastion:128.1': 'root', 'bastion:128.2': 'root', 'cinder:128.1': 'root' } });
  assert.equal(r.status, 'invalid-input');
  assert.equal(r.guidance.kind, 'two-root-ports');
  assert.deepEqual(r.guidance.subjects, ['bastion']);
});

test('an unchanged resubmission returns the previous evaluation marked repeated (X6)', () => {
  const c = cases.cases.find((x) => x.id === '3-1-ac3');
  const round = fixtureRound('L3-R1');
  const first = evaluate(round, c.answer);
  const again = evaluate(round, c.answer, { answer: normaliseAnswer(round, c.answer), evaluation: first });
  assert.equal(again.repeated, true);
  assert.equal(again.status, 'incorrect');
  const changed = { ...c.answer, roles: { ...c.answer.roles, 'aerie:128.1': 'blocked' } };
  assert.notEqual(evaluate(round, changed, { answer: normaliseAnswer(round, c.answer), evaluation: first }).repeated, true);
});

test('wrong lists every mismatch; first is the earliest in election order', () => {
  // Root port on Bastion wrong (step 2) and the Bastion–Cinder link wrong (step 3).
  const round = fixtureRound('L3-R1');
  const roles = {
    'aerie:128.1': 'designated', 'aerie:128.2': 'designated', 'bastion:128.1': 'blocked', 'bastion:128.2': 'root',
    'cinder:128.1': 'root', 'cinder:128.2': 'designated',
  };
  const r = evaluate(round, { root: 'aerie', roles });
  assert.equal(r.status, 'incorrect');
  assert.ok(r.wrong.length >= 3);
  assert.equal(r.first.bridge, 'bastion');
  assert.equal(r.evidence.step, 'rootPort');
});

test('a root port marked on the root bridge in Level 2 is wrong (every root-bridge port is Designated)', () => {
  const r = evaluate(fixtureRound('L2-R1'), { root: 'aerie', roles: { 'aerie:128.1': 'root', 'bastion:128.2': 'root', 'cinder:128.1': 'root' } });
  assert.equal(r.status, 'incorrect');
  assert.equal(r.reasonCode, 'rootBridgeAllDesignated');
});

test('ports on failed links are not part of the answer', () => {
  const c = cases.cases.find((x) => x.id === '4-1-correct');
  const roles = { ...c.answer.roles, 'aerie:128.2': 'blocked', 'cinder:128.1': 'blocked' };
  const r = evaluate(fixtureRound('L4-R1'), { root: 'aerie', roles });
  assert.equal(r.status, 'correct');
  assert.ok(!('aerie:128.2' in r.answer.roles));
});

test('consequences only for full-tree phases (X10)', () => {
  const l1 = cases.cases.find((x) => x.id === '1-1-mistake');
  assert.equal(evaluate(fixtureRound('L1-R1'), l1.answer).consequences, null);
  const l2 = cases.cases.find((x) => x.id === '2-1-mistake');
  assert.equal(evaluate(fixtureRound('L2-R1'), l2.answer).consequences, null);
  const l3 = cases.cases.find((x) => x.id === '3-1-loop');
  assert.notEqual(evaluate(fixtureRound('L3-R1'), l3.answer).consequences, null);
});

test('a round with a content error is never graded', () => {
  const r = evaluate({ ...fixtureRound('L3-R1'), contentError: [{ rule: 'x' }] }, { root: 'aerie', roles: {} });
  assert.equal(r.status, 'content-error');
});
