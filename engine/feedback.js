// Turn evaluations and election traces into text, using templates from data/levels.json. Pure.
import { formatBid, compareBid } from './bridgeid.js';

/** Replace {name} placeholders. Unknown placeholders are left visible so authoring mistakes show. */
export function fill(template, values) {
  if (typeof template !== 'string') throw new Error('Missing feedback template');
  return template.replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m));
}

function namer(topology) {
  const byId = new Map(topology.bridges.map((b) => [b.id, b]));
  const name = (id) => byId.get(id)?.name ?? id;
  const label = (id) => `${name(id)} (${formatBid(byId.get(id))})`;
  const port = (key) => {
    const [b, pid] = key.split(':');
    return `${name(b)} ${pid}`;
  };
  const pid = (key) => key.split(':')[1];
  const link = (id) => {
    const l = topology.links.find((x) => x.id === id);
    return l ? `${name(l.a.bridge)}–${name(l.b.bridge)}` : id;
  };
  return { byId, name, label, port, pid, link };
}

const ROLE_WORDS = { root: 'Root (way home)', designated: 'Designated', blocked: 'Blocked' };
export const roleWord = (role) => ROLE_WORDS[role] ?? 'no role';

function pathPhrase(offer, root, n, self) {
  if (offer.sender === root) return `The direct bridge costs ${offer.total}.`;
  // Use the path that does not loop back through this bridge.
  const senderCost = offer.altSenderCost ?? offer.senderCost;
  if (!Number.isFinite(senderCost)) return `Through ${n.name(offer.sender)}, every path to the root comes back through ${n.name(self)}.`;
  const sum = `${senderCost} + ${offer.linkCost} = ${senderCost + offer.linkCost}`;
  return `Through ${n.name(offer.sender)} it costs ${sum}.`;
}

/** Cheapest alternative to the winning offer that does not loop back through this bridge. */
function nextBest(offers) {
  const alts = offers.slice(1).map((o) => o.altTotal ?? o.total).filter(Number.isFinite);
  return alts.length ? Math.min(...alts) : null;
}

function loserSentence(ev, n, t) {
  return ev.loserRole === 'blocked'
    ? fill(t.loserBlocked, { loserName: n.name(ev.loser.bridge) })
    : fill(t.loserRoot, { loserName: n.name(ev.loser.bridge) });
}

function reasonValues(code, ev, n, t) {
  switch (code) {
    case 'rootPriorityFirst':
      return { expectedPriority: ev.expected.priority, givenPriority: ev.given.priority, expectedName: ev.expected.name };
    case 'rootMacNumeric':
      return { priority: ev.expected.priority, expectedName: ev.expected.name, expectedMac: ev.expected.mac, givenName: ev.given.name, givenMac: ev.given.mac };
    case 'failureNewRoot':
      return { expected: n.label(ev.expected.id), given: n.label(ev.given.id) };
    case 'rootPortCostNotHops':
    case 'rootPortSenderBid':
    case 'rootPortSenderPid':
    case 'rootPortLocalPid':
    case 'rootPortOnly': {
      const e = ev.expected;
      const o = ev.other;
      const root = ev.root ?? null;
      return {
        bridgeName: n.name(ev.bridge),
        expectedPort: e.pid,
        cost: e.total,
        givenPath: o ? pathPhrase(o, ev.rootId, n, ev.bridge) : '',
        expectedPath: pathPhrase(e, ev.rootId, n, ev.bridge),
        winner: n.label(e.sender),
        loser: o ? n.label(o.sender) : '',
        sender: n.name(e.sender),
        winnerPid: e.senderPid,
        loserPid: o ? o.senderPid : '',
        ownWinnerPid: e.pid,
        ownLoserPid: o ? o.pid : '',
        root,
      };
    }
    default: {
      // Designated-step codes.
      return {
        link: n.link(ev.link),
        cost: ev.winner.cost,
        winner: n.label(ev.winner.bridge),
        loser: n.label(ev.loser.bridge),
        winnerName: n.name(ev.winner.bridge),
        loserName: n.name(ev.loser.bridge),
        winnerCost: ev.winner.cost,
        loserCost: ev.loser.cost,
        winnerPort: ev.winner.pid,
        loserPort: ev.loser.pid,
        loserSentence: loserSentence(ev, n, t),
        rootName: n.name(ev.root),
        port: ev.port ? n.pid(ev.port) : '',
        previousRole: ev.previousRole ? roleWord(ev.previousRole) : '',
      };
    }
  }
}

/** Text for an invalid (incomplete) submission. */
export function guidanceText(guidance, templates, topology) {
  const n = namer(topology);
  const list = (ids, f) => ids.map(f).join(', ');
  switch (guidance.kind) {
    case 'no-root':
      return templates.guidanceNoRoot;
    case 'missing-root-port':
      return fill(templates.guidanceMissingRootPort, { names: list(guidance.subjects, n.name) });
    case 'missing-role':
      return fill(templates.guidanceMissingRole, { ports: list(guidance.subjects, n.port) });
    case 'two-root-ports':
      return fill(templates.guidanceTwoRootPorts, { names: list(guidance.subjects, n.name) });
    default:
      return templates.guidanceNoRoot;
  }
}

/**
 * Explanation for an evaluation.
 * @returns {{ heading: string, text: string, lines: string[], costs: string|null }}
 */
export function explain(evaluation, templates, topology) {
  const n = namer(topology);
  if (evaluation.status === 'invalid-input') {
    return { heading: templates.headingInvalid, text: guidanceText(evaluation.guidance, templates, topology), lines: [], costs: null };
  }
  if (evaluation.status === 'content-error') {
    return { heading: templates.headingContentError, text: templates.contentError, lines: [], costs: null };
  }
  if (evaluation.status === 'correct') {
    const lines = solutionLines(evaluation.expected, templates, topology, evaluation.phase);
    const costs = costLine(evaluation.expected, templates, topology);
    return { heading: templates.headingCorrect, text: lines.join(' '), lines, costs };
  }
  const ev = { ...evaluation.evidence, rootId: evaluation.expected.root, root: evaluation.expected.root };
  const base = ev.baseCode ?? evaluation.reasonCode;
  let text = fill(templates[base], reasonValues(base, ev, n, templates));
  if (ev.baseCode) text += ' ' + fill(templates[evaluation.reasonCode], { previousRole: roleWord(ev.previousRole) });
  text += ' ' + templates.nextStep;
  const heading = evaluation.repeated ? `${templates.headingIncorrect} ${templates.headingRepeated}` : templates.headingIncorrect;
  return { heading, text, lines: [], costs: null };
}

/** "Root path costs: Aerie 0, Bastion 4, Cinder 4." (shown after a correct submission only). */
export function costLine(expected, templates, topology) {
  const n = namer(topology);
  const items = [...topology.bridges]
    .sort(compareBid)
    .map((b) => `${b.name} ${expected.rootPathCost[b.id]}`)
    .join(', ');
  return fill(templates.rootPathCosts, { costs: items });
}

/** Consequence sentences for a full-tree submission (AC11–AC13). */
export function consequenceText(report, templates, topology, status) {
  if (!report) return [];
  const n = namer(topology);
  const out = [];
  for (const loop of report.loops) out.push(fill(templates.consequenceLoop, { path: loop.map(n.name).join(' → ') }));
  for (const id of report.unreachable) out.push(fill(templates.consequenceUnreachable, { name: n.name(id) }));
  if (out.length === 0 && status === 'incorrect') out.push(templates.consequenceWorksButWrong);
  return out;
}

/**
 * Ordered, value-filled steps of the election for a phase, generated from the trace (never authored).
 * Used for the correct-answer explanation and the worked solution.
 */
export function solutionLines(expected, templates, topology, phase) {
  const n = namer(topology);
  const lines = [];
  for (const s of expected.trace) {
    if (s.step === 'root' && (phase === 'root' || phase === 'failure' || phase === 'all')) {
      const b = n.byId.get(s.winner);
      const runner = s.candidates[1];
      const why =
        s.deciding === 'priority'
          ? fill(templates.solutionRootByPriority, { priority: b.priority })
          : fill(templates.solutionRootByMac, { priority: b.priority, mac: b.mac });
      lines.push(fill(templates.solutionRoot, { name: b.name, bid: `${b.priority} · ${b.mac}`, why, runner: runner ? n.name(runner.bridge) : '' }));
    }
    if (s.step === 'rootPort' && phase !== 'root') {
      const [e, o] = s.candidates;
      const whyTemplates = {
        only: templates.solutionWhyOnly,
        cost: templates.solutionWhyCost,
        senderBid: templates.solutionWhySenderBid,
        senderPid: templates.solutionWhySenderPid,
        localPid: templates.solutionWhyLocalPid,
      };
      const other = nextBest(s.candidates);
      const whyTemplate = s.deciding === 'cost' && other === null ? templates.solutionWhyNoOther : whyTemplates[s.deciding];
      const why = fill(whyTemplate, {
        bridgeName: n.name(s.subject),
        cost: e.total,
        otherCost: other ?? '',
        winner: n.label(e.sender),
        loser: o ? n.label(o.sender) : '',
        winnerPid: `${n.name(e.sender)} ${e.senderPid}`,
        loserPid: o ? `${n.name(o.sender)} ${o.senderPid}` : '',
      });
      lines.push(fill(templates.solutionRootPort, { bridgeName: n.name(s.subject), port: e.pid, cost: e.total, why }));
    }
    if (s.step === 'designated' && (phase === 'roles' || phase === 'failure' || phase === 'all')) {
      const [w, l] = s.candidates;
      const why =
        w.bridge === expected.root
          ? templates.solutionWhyRootBridge
          : fill(s.deciding === 'cost' ? templates.solutionWhyLinkCost : s.deciding === 'bid' ? templates.solutionWhyLinkBid : templates.solutionWhyLinkPid, {
              winnerCost: w.cost,
              loserCost: l.cost,
              cost: w.cost,
              winner: n.label(w.bridge),
              loser: n.label(l.bridge),
              winnerPort: w.pid,
              loserPort: l.pid,
            });
      lines.push(
        fill(templates.solutionLink, {
          link: n.link(s.subject),
          winnerName: n.name(w.bridge),
          winnerPort: w.pid,
          loserName: n.name(l.bridge),
          loserPort: l.pid,
          loserRole: roleWord(s.loserRole),
          why,
        }),
      );
    }
  }
  return lines;
}

/** The worked solution: every step up to and including the round's phase. */
export function workedSolution(expected, templates, topology, phase) {
  return solutionLines(expected, templates, topology, phase === 'rootPorts' ? 'rootPorts' : phase);
}
