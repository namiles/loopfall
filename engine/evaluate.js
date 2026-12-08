// Grade a submission against the election. Pure.
import { compareBid, comparePid } from './bridgeid.js';
import { applyFailure, elect, listPorts } from './election.js';
import { analyse } from './consequences.js';

/** The topology the player is graded on (after any failure). */
export function gradedTopology(round) {
  return round.failure ? applyFailure(round.topology, round.failure) : round.topology;
}

/** A blank answer for a round: locked root filled in, every surviving port unset. */
export function emptyAnswer(round) {
  const roles = {};
  for (const p of listPorts(gradedTopology(round))) roles[p.key] = null;
  return { root: round.locked?.root ?? null, roles };
}

/** Fill locked fields and drop ports that are not in the graded topology. */
export function normaliseAnswer(round, answer) {
  const base = emptyAnswer(round);
  const roles = {};
  for (const key of Object.keys(base.roles)) roles[key] = answer?.roles?.[key] ?? null;
  return { root: round.locked?.root ?? answer?.root ?? null, roles };
}

export function sameAnswer(x, y) {
  if (!x || !y || x.root !== y.root) return false;
  const keys = new Set([...Object.keys(x.roles), ...Object.keys(y.roles)]);
  for (const k of keys) if ((x.roles[k] ?? null) !== (y.roles[k] ?? null)) return false;
  return true;
}

function checkInput(phase, answer, ports, expected, topology) {
  if ((phase === 'root' || phase === 'failure') && !answer.root) {
    return { kind: 'no-root', subjects: [] };
  }
  const root = phase === 'root' || phase === 'failure' ? answer.root : expected.root;
  const byBridge = new Map(topology.bridges.map((b) => [b.id, []]));
  for (const p of ports) byBridge.get(p.bridge).push(p);
  const ordered = [...topology.bridges].sort(compareBid).map((b) => b.id);

  if (phase === 'rootPorts') {
    const missing = ordered.filter(
      (b) => b !== root && !byBridge.get(b).some((p) => answer.roles[p.key] === 'root'),
    );
    if (missing.length) return { kind: 'missing-root-port', subjects: missing };
  }
  if (phase === 'roles' || phase === 'failure') {
    const missing = ordered.flatMap((b) =>
      byBridge
        .get(b)
        .filter((p) => !answer.roles[p.key])
        .sort((x, y) => comparePid(x.port, y.port))
        .map((p) => p.key),
    );
    if (missing.length) return { kind: 'missing-role', subjects: missing };
  }
  if (phase !== 'root') {
    const doubled = ordered.filter((b) => byBridge.get(b).filter((p) => answer.roles[p.key] === 'root').length > 1);
    if (doubled.length) return { kind: 'two-root-ports', subjects: doubled };
  }
  return null;
}

const ROOT_PORT_CODES = ['rootPortCostNotHops', 'rootPortSenderBid', 'rootPortSenderPid', 'rootPortLocalPid'];
const DESIGNATED_CODES = { cost: 'designatedByCost', bid: 'designatedByBid', pid: 'designatedByPid' };

function firstDifference(e, g, topology) {
  const byId = new Map(topology.bridges.map((b) => [b.id, b]));
  if (e.total !== g.total) return 0;
  if (compareBid(byId.get(e.sender), byId.get(g.sender)) !== 0) return 1;
  if (comparePid(e.senderPort, g.senderPort) !== 0) return 2;
  return 3;
}

/**
 * @param round    { phase, topology, failure, locked, contentError? }
 * @param answer   { root, roles }
 * @param previous { answer, evaluation } of the last graded submission, or null
 */
export function evaluate(round, answer, previous = null) {
  if (round.contentError) {
    return { status: 'content-error', errors: round.contentError, expected: null, wrong: [], consequences: null };
  }
  const phase = round.phase;
  const topology = gradedTopology(round);
  const expected = elect(topology);
  const ports = listPorts(topology);
  const given = normaliseAnswer(round, answer);

  const guidance = checkInput(phase, given, ports, expected, topology);
  if (guidance) {
    return { status: 'invalid-input', guidance, answer: given, expected: null, wrong: [], consequences: null };
  }
  if (previous && sameAnswer(previous.answer, given)) {
    return { ...previous.evaluation, repeated: true };
  }

  // Every mismatch for the fields this phase grades.
  const wrong = [];
  const portByKey = new Map(ports.map((p) => [p.key, p]));
  if ((phase === 'root' || phase === 'failure') && given.root !== expected.root) {
    wrong.push({ kind: 'root', subject: given.root, expected: expected.root, given: given.root });
  }
  if (phase === 'rootPorts') {
    for (const p of ports) {
      if (p.bridge === expected.root && given.roles[p.key] === 'root') {
        wrong.push({ kind: 'port', subject: p.key, bridge: p.bridge, expected: 'designated', given: 'root' });
      }
    }
    for (const b of Object.keys(expected.rootPort)) {
      if (b === expected.root) continue;
      const chosen = ports.find((p) => p.bridge === b && given.roles[p.key] === 'root')?.key ?? null;
      if (chosen !== expected.rootPort[b]) {
        wrong.push({ kind: 'rootPort', subject: b, bridge: b, expected: expected.rootPort[b], given: chosen });
      }
    }
  }
  if (phase === 'roles' || phase === 'failure') {
    for (const p of ports) {
      if (given.roles[p.key] !== expected.roles[p.key]) {
        wrong.push({ kind: 'port', subject: p.key, bridge: p.bridge, expected: expected.roles[p.key], given: given.roles[p.key] });
      }
    }
  }

  const status = wrong.length === 0 ? 'correct' : 'incorrect';
  const consequences = phase === 'roles' || phase === 'failure' ? analyse(topology, given) : null;
  const preRoles = round.failure ? elect(round.topology).roles : null;
  const result = { status, phase, answer: given, expected, wrong, first: null, reasonCode: null, evidence: null, consequences, preRoles };
  if (status === 'correct') return result;

  // The earliest mismatch in election order.
  const stepIndex = new Map();
  expected.trace.forEach((s, i) => stepIndex.set(s.step === 'root' ? 'root' : `${s.step}:${s.subject}`, i));
  const stepOf = (w) => {
    if (w.kind === 'root') return 'root';
    if (w.kind === 'rootPort') return `rootPort:${w.bridge}`;
    const link = portByKey.get(w.subject).link;
    if (w.bridge === expected.root) return `designated:${link}`;
    if (w.expected === 'root' || w.given === 'root') return `rootPort:${w.bridge}`;
    return `designated:${link}`;
  };
  const ranked = wrong
    .map((w, order) => ({ w, step: stepOf(w), order }))
    .sort((x, y) => stepIndex.get(x.step) - stepIndex.get(y.step) || x.order - y.order);
  const first = ranked[0].w;
  const step = expected.trace[stepIndex.get(ranked[0].step)];
  let reasonCode;
  let evidence;

  if (step.step === 'root') {
    const byId = new Map(topology.bridges.map((b) => [b.id, b]));
    const e = byId.get(expected.root);
    const g = byId.get(given.root);
    reasonCode = phase === 'failure' ? 'failureNewRoot' : e.priority !== g.priority ? 'rootPriorityFirst' : 'rootMacNumeric';
    evidence = { step: 'root', expected: e, given: g };
  } else if (step.step === 'rootPort') {
    const offers = expected.candidates[step.subject];
    const e = offers[0];
    const givenKey = ports.find((p) => p.bridge === step.subject && given.roles[p.key] === 'root')?.key ?? null;
    const g = offers.find((o) => o.key === givenKey && o.key !== e.key) ?? null;
    const other = g ?? offers[1] ?? null;
    reasonCode = other ? ROOT_PORT_CODES[firstDifference(e, other, topology)] : 'rootPortOnly';
    evidence = { step: 'rootPort', bridge: step.subject, expected: e, given: g, other };
  } else {
    const [winner, loser] = step.candidates;
    const givenWinner = given.roles[winner.key];
    const givenLoser = given.roles[loser.key];
    if (givenWinner === 'blocked' && givenLoser === 'blocked') reasonCode = 'oneEndBlocks';
    else if (first.bridge === expected.root) reasonCode = 'rootBridgeAllDesignated';
    else reasonCode = DESIGNATED_CODES[step.deciding];
    evidence = { step: 'designated', link: step.subject, winner, loser, deciding: step.deciding, loserRole: step.loserRole, givenWinner, givenLoser, port: first.subject, root: expected.root };
  }

  // Level 4: a gate left in its pre-failure role.
  if (preRoles && first.kind === 'port' && preRoles[first.subject] === first.given) {
    evidence.baseCode = reasonCode;
    evidence.previousRole = first.given;
    evidence.port = first.subject;
    reasonCode = first.given === 'blocked' ? 'failureUnblock' : 'failureReelect';
  }
  return { ...result, first, reasonCode, evidence };
}
