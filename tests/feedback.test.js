import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, gradedTopology } from '../engine/evaluate.js';
import { explain, consequenceText, workedSolution } from '../engine/feedback.js';
import { elect } from '../engine/election.js';
import levels from '../data/levels.json' with { type: 'json' };
import { cases, fixtureRound, normaliseBids } from './helpers.js';

const t = levels.templates;

for (const c of cases.cases.filter((x) => x.expected.referenceText)) {
  test(`${c.id}: feedback contains the SC-001 reference sentence`, () => {
    const round = fixtureRound(c.round);
    const e = evaluate(round, c.answer);
    const text = explain(e, t, gradedTopology(round)).text;
    assert.ok(normaliseBids(text).includes(normaliseBids(c.expected.referenceText)), `\n got: ${text}\nwant: ${c.expected.referenceText}`);
  });
}

test('every wrong-answer explanation fills all placeholders and ends with a next step', () => {
  for (const c of cases.cases.filter((x) => x.expected.status === 'incorrect')) {
    const round = fixtureRound(c.round);
    const text = explain(evaluate(round, c.answer), t, gradedTopology(round)).text;
    assert.ok(!/\{\w+\}/.test(text), `${c.id}: ${text}`);
    assert.ok(text.endsWith(t.nextStep), c.id);
  }
});

test('the correct Triangle explanation names the Bridge ID tie-break (AC2)', () => {
  const c = cases.cases.find((x) => x.id === '3-1-correct');
  const round = fixtureRound('L3-R1');
  const out = explain(evaluate(round, c.answer), t, gradedTopology(round));
  assert.equal(out.heading, t.headingCorrect);
  assert.match(out.text, /Bridge ID tie-break/);
  assert.match(out.costs, /Aerie 0, Bastion 4, Cinder 4/);
});

test('a wrong answer names the expected role of the first wrong step only (D3)', () => {
  // Two wrong ports: Bastion–Cinder link (Bastion end) and Aerie 128.1 blocked.
  const round = fixtureRound('L3-R1');
  const roles = { 'aerie:128.1': 'designated', 'aerie:128.2': 'designated', 'bastion:128.1': 'root', 'cinder:128.1': 'root', 'bastion:128.2': 'blocked', 'cinder:128.2': 'designated' };
  const e = evaluate(round, { root: 'aerie', roles });
  assert.equal(e.wrong.length, 2);
  const out = explain(e, t, gradedTopology(round));
  assert.match(out.text, /Bastion's end is Designated/);
  assert.doesNotMatch(out.text, /Cinder's end is Designated/);
  assert.equal(out.costs, null, 'no full cost table after a wrong answer');
});

test('invalid input guidance names the missing port or island', () => {
  const round = fixtureRound('L3-R1');
  const e = evaluate(round, { root: 'aerie', roles: { 'aerie:128.1': 'designated' } });
  const out = explain(e, t, gradedTopology(round));
  assert.match(out.text, /Aerie 128\.2/);
  const e2 = evaluate(fixtureRound('L2-R1'), { root: 'aerie', roles: { 'cinder:128.1': 'root' } });
  assert.match(explain(e2, t, gradedTopology(fixtureRound('L2-R1'))).text, /Bastion/);
});

test('consequence sentences (AC11–AC13)', () => {
  const round = fixtureRound('L3-R1');
  const topo = gradedTopology(round);
  const loop = evaluate(round, cases.cases.find((x) => x.id === '3-1-loop').answer);
  assert.deepEqual(consequenceText(loop.consequences, t, topo, loop.status), ['Loop: Aerie → Bastion → Cinder → Aerie. Broadcast frames would circulate forever.']);
  const dark = evaluate(round, cases.cases.find((x) => x.id === '3-1-unreachable').answer);
  assert.deepEqual(consequenceText(dark.consequences, t, topo, dark.status), ['Cinder is unreachable: it has no open path to the root.']);
  const works = evaluate(round, cases.cases.find((x) => x.id === '3-1-wrong-shape').answer);
  assert.deepEqual(consequenceText(works.consequences, t, topo, works.status), ["This tree would work, but it isn't the one STP elects."]);
});

test('worked solution steps come from the trace, in election order, with values', () => {
  const r22 = fixtureRound('L2-R2');
  const s22 = workedSolution(elect(gradedTopology(r22)), t, gradedTopology(r22), 'rootPorts');
  assert.equal(s22.length, 3);
  assert.match(s22[2], /Drift's way home is 128\.2/);
  assert.match(s22[2], /Bastion \(32768 · …:0b\) beats Cinder \(32768 · …:0c\)/);

  const r32 = fixtureRound('L3-R2');
  const s32 = workedSolution(elect(gradedTopology(r32)), t, gradedTopology(r32), 'roles');
  assert.match(s32[0], /Bastion's way home is 128\.2/);
  assert.match(s32[0], /Aerie 128\.1 beats Aerie 128\.2/);

  const r42 = fixtureRound('L4-R2');
  const s42 = workedSolution(elect(gradedTopology(r42)), t, gradedTopology(r42), 'failure');
  assert.match(s42[0], /^Bastion is the root/);
  assert.ok(s42.some((l) => /Cinder–Drift bridge: Cinder's end 128\.3 is Designated/.test(l)));
  for (const line of [...s22, ...s32, ...s42]) assert.ok(!/\{\w+\}/.test(line), line);
});

test('"next best" costs never loop back through the island itself', () => {
  // L2-R1: Cinder's alternative is Cinder → Bastion → Aerie = 4 + 19 = 23, not Bastion's advertised 8 + 4 = 12.
  const r21 = fixtureRound('L2-R1');
  const lines = workedSolution(elect(gradedTopology(r21)), t, gradedTopology(r21), 'rootPorts');
  assert.ok(lines.some((l) => /Cinder's way home is 128\.1, root path cost 4 \(the cheapest path; the next best costs 23\)/.test(l)), lines.join('\n'));
  // L4-R1: Bastion's other link leads only to Cinder, whose only way on is back through Bastion.
  const r41 = fixtureRound('L4-R1');
  const l41 = workedSolution(elect(gradedTopology(r41)), t, gradedTopology(r41), 'failure');
  assert.ok(l41.some((l) => /Bastion's way home .*any other path would have to come back through Bastion/.test(l)), l41.join('\n'));
});
