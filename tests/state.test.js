import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../engine/state.js';
import { validate } from '../engine/content.js';
import levels from '../data/levels.json' with { type: 'json' };
import { cases } from './helpers.js';

const fresh = () => S.createSession(levels, validate(levels));
const answerOf = (id) => cases.cases.find((c) => c.id === id).answer;

function toRound(session, roundId) {
  let s = session;
  for (let li = 0; li < levels.levels.length; li++) {
    const ri = levels.levels[li].rounds.findIndex((r) => r.id === roundId);
    if (ri >= 0) {
      s = { ...s, screen: 'round', stage: 'play', levelIndex: li, roundIndex: ri };
      return s;
    }
  }
  throw new Error(roundId);
}
function enter(s, answer) {
  if (answer.root) s = S.choose(s, { root: answer.root });
  for (const [port, role] of Object.entries(answer.roles)) s = S.choose(s, { port, role });
  return s;
}
const prog = (s, id) => s.progress[id];

test('a new session starts on the title; start opens the first briefing (AC1)', () => {
  let s = fresh();
  assert.equal(s.screen, 'title');
  s = S.start(s);
  assert.equal(s.screen, 'briefing');
  assert.equal(S.currentRound(s).id, 'L1-R1');
});

test('choose updates only the answer', () => {
  let s = toRound(fresh(), 'L1-R1');
  s = S.choose(s, { root: 'aerie' });
  assert.equal(prog(s, 'L1-R1').answer.root, 'aerie');
  assert.equal(prog(s, 'L1-R1').attempts, 0);
  assert.equal(prog(s, 'L1-R1').lastEvaluation, null);
});

test('invalid input leaves attempts unchanged (AC4)', () => {
  let s = toRound(fresh(), 'L3-R1');
  s = S.submit(s);
  assert.equal(prog(s, 'L3-R1').attempts, 0);
  assert.equal(prog(s, 'L3-R1').lastEvaluation.status, 'invalid-input');
});

test('wrong answer adds one attempt and keeps choices; unchanged resubmission adds nothing (X6)', () => {
  let s = enter(toRound(fresh(), 'L3-R1'), answerOf('3-1-ac3'));
  s = S.submit(s);
  assert.equal(prog(s, 'L3-R1').attempts, 1);
  assert.equal(prog(s, 'L3-R1').completed, false);
  assert.equal(prog(s, 'L3-R1').answer.roles['bastion:128.2'], 'blocked');
  s = S.submit(s);
  assert.equal(prog(s, 'L3-R1').attempts, 1);
  assert.equal(prog(s, 'L3-R1').lastEvaluation.repeated, true);
});

test('correct completes once; Submit after success changes nothing (AC6)', () => {
  let s = enter(toRound(fresh(), 'L3-R1'), answerOf('3-1-correct'));
  s = S.submit(s);
  assert.equal(prog(s, 'L3-R1').completed, true);
  assert.equal(prog(s, 'L3-R1').attempts, 1);
  const after = S.submit(s);
  assert.deepEqual(after, s);
  assert.deepEqual(S.choose(s, { port: 'cinder:128.2', role: 'designated' }), s);
});

test('next is refused before the round is solved', () => {
  const s = toRound(fresh(), 'L1-R1');
  assert.deepEqual(S.next(s), s);
});

test('help raises hintTier and assistance without changing the answer or completion (AC5, FR-017a)', () => {
  let s = enter(toRound(fresh(), 'L3-R1'), answerOf('3-1-ac3'));
  const before = prog(s, 'L3-R1').answer;
  for (const tier of [1, 2, 3]) {
    s = S.openHelp(s, tier);
    assert.equal(prog(s, 'L3-R1').hintTier, tier);
    assert.equal(prog(s, 'L3-R1').assisted, true);
    assert.deepEqual(prog(s, 'L3-R1').answer, before);
    assert.equal(prog(s, 'L3-R1').completed, false);
  }
});

test('help opened after completion is not recorded', () => {
  let s = enter(toRound(fresh(), 'L1-R1'), answerOf('1-1-correct'));
  s = S.submit(s);
  s = S.openHelp(s, 3);
  assert.equal(prog(s, 'L1-R1').hintTier, 0);
  assert.equal(prog(s, 'L1-R1').assisted, false);
});

test('a full playthrough: rounds, level summaries, Level 4 pre-fall view, session summary (AC7)', () => {
  let s = S.start(fresh());
  const solve = {
    'L1-R1': '1-1-correct', 'L1-R2': '1-2-boundary', 'L2-R1': '2-1-correct', 'L2-R2': '2-2-boundary',
    'L3-R1': '3-1-correct', 'L3-R2': '3-2-boundary', 'L4-R1': '4-1-correct', 'L4-R2': '4-2-correct',
  };
  const screens = [];
  for (let level = 0; level < 4; level++) {
    s = S.beginLevel(s);
    for (let r = 0; r < 2; r++) {
      const round = S.currentRound(s);
      if (round.failure) {
        assert.equal(s.stage, 'prefall');
        assert.deepEqual(S.submit(s), s, 'no grading during the pre-fall view');
        s = S.skipFall(s);
      }
      s = enter(s, answerOf(solve[round.id]));
      s = S.submit(s);
      assert.equal(prog(s, round.id).completed, true, round.id);
      s = S.next(s);
      screens.push(s.screen);
    }
    if (s.screen === 'levelSummary') {
      assert.equal(S.summaryRows(s, level).every((row) => row.completed), true);
      s = S.next(s);
    }
  }
  assert.deepEqual(screens, ['round', 'levelSummary', 'round', 'levelSummary', 'round', 'levelSummary', 'round', 'sessionSummary']);
  const rows = S.summaryRows(s);
  assert.equal(rows.length, 8);
  assert.ok(rows.every((r) => r.completed && r.attempts === 1 && !r.assisted));
});

test('Restart: Cancel leaves the session identical; Confirm clears progress and returns to the first briefing (AC8)', () => {
  let s = enter(toRound(fresh(), 'L1-R1'), answerOf('1-1-correct'));
  s = S.submit(s);
  const before = s;
  s = S.cancelRestart(S.requestRestart(s));
  assert.deepEqual(s, before);
  s = S.confirmRestart(S.requestRestart(s));
  assert.equal(s.screen, 'briefing');
  assert.equal(s.levelIndex, 0);
  assert.equal(prog(s, 'L1-R1').completed, false);
  assert.equal(prog(s, 'L1-R1').attempts, 0);
});

test('art unavailable forces the schematic view', () => {
  let s = fresh();
  s = S.setView(s, 'illustrated');
  assert.equal(s.view, 'schematic');
  s = S.markArtAvailable(s);
  s = S.setView(s, 'illustrated');
  assert.equal(s.view, 'illustrated');
  s = S.markArtUnavailable(s);
  assert.equal(s.view, 'schematic');
});

test('a round with a content error cannot be graded or passed', () => {
  const broken = structuredClone(levels);
  broken.levels[0].rounds[0].topology.links[0].cost = 0;
  let s = S.createSession(broken, validate(broken));
  s = { ...s, screen: 'round', stage: 'play', levelIndex: 0, roundIndex: 0 };
  assert.ok(S.currentRound(s).contentError);
  assert.deepEqual(S.submit(s), s);
  assert.deepEqual(S.next(s), s);
});
