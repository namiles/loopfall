// Validate data/levels.json before any round is shown. Pure.
import { parseMac, compareBid, portKey } from './bridgeid.js';
import { applyFailure, elect } from './election.js';

const SPEEDS = ['10M', '100M', '1G', '10G'];
const PHASES = ['root', 'rootPorts', 'roles', 'failure'];
const PHASE_ORDER = { root: 0, rootPorts: 1, roles: 2, failure: 3 };
const LOCK_STEP = { root: 0, rootPorts: 1 };

function connected(topology) {
  if (topology.bridges.length === 0) return false;
  const seen = new Set([topology.bridges[0].id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const l of topology.links) {
      if (seen.has(l.a.bridge) !== seen.has(l.b.bridge)) {
        seen.add(l.a.bridge);
        seen.add(l.b.bridge);
        grew = true;
      }
    }
  }
  return seen.size === topology.bridges.length;
}

/** Topology rules 1–6 (data-model.md). Returns a list of { rule, detail }. */
export function checkTopology(topology, costTable) {
  const problems = [];
  const add = (rule, detail) => problems.push({ rule, detail });
  if (!topology || !Array.isArray(topology.bridges) || !Array.isArray(topology.links)) {
    add('shape', 'topology needs bridges and links arrays');
    return problems;
  }
  const ids = new Set();
  const names = new Set();
  const macs = new Set();
  for (const b of topology.bridges) {
    if (ids.has(b.id)) add('unique-id', `bridge id "${b.id}" is used twice`);
    if (names.has(b.name)) add('unique-name', `name "${b.name}" is used twice`);
    if (macs.has(b.mac)) add('unique-mac', `MAC ${b.mac} is used twice`);
    ids.add(b.id);
    names.add(b.name);
    macs.add(b.mac);
    if (!Number.isInteger(b.priority) || b.priority % 4096 !== 0 || b.priority < 0 || b.priority > 61440) {
      add('priority', `${b.name}: priority must be a multiple of 4096, 0–61440`);
    }
    try {
      parseMac(b.mac);
    } catch {
      add('mac', `${b.name}: MAC must be six lower-case hex octets`);
    }
  }
  const bridges = topology.bridges;
  for (let i = 0; i < bridges.length; i++) {
    for (let j = i + 1; j < bridges.length; j++) {
      try {
        if (compareBid(bridges[i], bridges[j]) === 0) {
          add('unique-bridge-id', `${bridges[i].name} and ${bridges[j].name} have the same Bridge ID`);
        }
      } catch {
        /* reported above */
      }
    }
  }
  const usedPorts = new Set();
  const linkIds = new Set();
  for (const l of topology.links) {
    if (linkIds.has(l.id)) add('unique-link', `link id "${l.id}" is used twice`);
    linkIds.add(l.id);
    if (!SPEEDS.includes(l.speed)) add('speed', `link ${l.id}: speed must be one of ${SPEEDS.join(', ')}`);
    if (!Number.isInteger(l.cost) || l.cost <= 0) add('cost', `link ${l.id}: cost must be a positive integer`);
    else if (!l.customCost && costTable && costTable[l.speed] !== l.cost) {
      add('cost-table', `link ${l.id}: cost ${l.cost} does not match ${l.speed} = ${costTable[l.speed]}`);
    }
    if (l.a?.bridge === l.b?.bridge) add('self-link', `link ${l.id} joins ${l.a?.bridge} to itself`);
    for (const end of [l.a, l.b]) {
      if (!end || !ids.has(end.bridge)) {
        add('link-end', `link ${l.id}: unknown bridge "${end?.bridge}"`);
        continue;
      }
      const p = end.port ?? {};
      if (!Number.isInteger(p.priority) || p.priority % 16 !== 0 || p.priority < 0 || p.priority > 240) {
        add('port-priority', `link ${l.id}: port priority must be a multiple of 16, 0–240`);
      }
      if (!Number.isInteger(p.number) || p.number < 1 || p.number > 4095) {
        add('port-number', `link ${l.id}: port number must be 1–4095`);
      }
      const key = portKey(end.bridge, p);
      if (usedPorts.has(key)) add('unique-port', `port ${key} is used twice`);
      usedPorts.add(key);
    }
  }
  if (problems.length === 0 && !connected(topology)) add('connected', 'topology is not connected');
  return problems;
}

/**
 * Validate the whole levels document.
 * @returns {{ ok: boolean, errors: Array<{scope:'document'|'round', roundId, rule, detail}> }}
 */
export function validate(doc) {
  const errors = [];
  const docError = (rule, detail) => errors.push({ scope: 'document', roundId: null, rule, detail });
  if (!doc || typeof doc !== 'object') {
    docError('shape', 'levels file is not an object');
    return { ok: false, errors };
  }
  if (doc.schemaVersion !== 1) docError('schemaVersion', 'schemaVersion must be 1');
  if (!doc.costTable || SPEEDS.some((s) => !Number.isInteger(doc.costTable[s]))) {
    docError('costTable', 'costTable needs 10M, 100M, 1G and 10G');
  }
  const sources = new Map();
  for (const s of doc.sources ?? []) {
    if (sources.has(s.id)) docError('unique-source', `source "${s.id}" is used twice`);
    sources.set(s.id, s);
  }
  if (!Array.isArray(doc.levels) || doc.levels.length !== 4) {
    docError('levels', 'there must be exactly four levels');
    return { ok: false, errors };
  }
  const levelIds = new Set();
  const roundIds = new Set();
  for (const level of doc.levels) {
    if (levelIds.has(level.id)) docError('unique-level', `level "${level.id}" is used twice`);
    levelIds.add(level.id);
    if (!PHASES.includes(level.phase)) docError('phase', `${level.id}: phase must be one of ${PHASES.join(', ')}`);
    if (!Array.isArray(level.rounds) || level.rounds.length !== 2) {
      docError('rounds', `${level.id}: each level needs exactly two rounds`);
      continue;
    }
    for (const id of level.briefing?.sourceIds ?? []) {
      const src = sources.get(id);
      if (!src) docError('source-missing', `${level.id}: briefing cites unknown source "${id}"`);
      else if (!src.verifiedBy || !src.verifiedOn) {
        docError('source-unverified', `${level.id}: briefing cites "${id}", which has not been verified`);
      }
    }
    for (const round of level.rounds) {
      if (roundIds.has(round.id)) docError('unique-round', `round "${round.id}" is used twice`);
      roundIds.add(round.id);
    }
  }
  if (errors.length) return { ok: false, errors };

  for (const level of doc.levels) {
    for (const round of level.rounds) {
      const roundError = (rule, detail) => errors.push({ scope: 'round', roundId: round.id, rule, detail });
      for (const p of checkTopology(round.topology, doc.costTable)) roundError(p.rule, p.detail);
      if (!Array.isArray(round.hints) || round.hints.length !== 2 || round.hints.some((h) => typeof h !== 'string')) {
        roundError('hints', 'hints must be exactly two strings (method; worked step)');
      }
      if (level.phase === 'failure' && !round.failure) roundError('failure', 'a failure round needs a failure');
      if (level.phase !== 'failure' && round.failure) roundError('failure', 'only Level 4 rounds have a failure');
      const locked = round.locked ?? {};
      for (const step of Object.keys(locked)) {
        if (level.phase === 'failure' || !(step in LOCK_STEP) || LOCK_STEP[step] >= PHASE_ORDER[level.phase]) {
          roundError('locked-step', `"${step}" cannot be locked in phase ${level.phase}: only earlier steps`);
        }
      }
      if (errors.some((e) => e.roundId === round.id)) continue;
      let graded = round.topology;
      if (round.failure) {
        graded = applyFailure(round.topology, round.failure);
        if (!connected(graded)) {
          roundError('connected-after-failure', 'topology is not connected after the failure');
          continue;
        }
      }
      const result = elect(graded);
      if (locked.root && locked.root !== result.root) {
        roundError('locked-agrees', `locked root "${locked.root}" disagrees with the election (${result.root})`);
      }
      if (locked.rootPorts) {
        for (const [b, key] of Object.entries(locked.rootPorts)) {
          if (result.rootPort[b] !== key) roundError('locked-agrees', `locked root port for ${b} disagrees`);
        }
      }
    }
  }
  return { ok: errors.length === 0, errors };
}
