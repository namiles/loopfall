// The converged IEEE 802.1D spanning tree election. Pure: no DOM, timers or randomness.
import { compareBid, comparePid, portKey, formatPid } from './bridgeid.js';

/** Remove failed links, or failed bridges and every link touching them. */
export function applyFailure(topology, failure) {
  if (!failure) return topology;
  const goneBridges = new Set(failure.bridges ?? []);
  const goneLinks = new Set(failure.links ?? []);
  return {
    bridges: topology.bridges.filter((b) => !goneBridges.has(b.id)),
    links: topology.links.filter(
      (l) => !goneLinks.has(l.id) && !goneBridges.has(l.a.bridge) && !goneBridges.has(l.b.bridge),
    ),
  };
}

/** Every port in the topology: one per link end. */
export function listPorts(topology) {
  const ports = [];
  for (const link of topology.links) {
    for (const [own, other] of [['a', 'b'], ['b', 'a']]) {
      const end = link[own];
      const far = link[other];
      ports.push({
        key: portKey(end.bridge, end.port),
        bridge: end.bridge,
        port: end.port,
        pid: formatPid(end.port),
        link: link.id,
        neighbour: far.bridge,
        neighbourPort: far.port,
        neighbourKey: portKey(far.bridge, far.port),
        cost: link.cost,
      });
    }
  }
  return ports;
}

function compareVectors(a, b, comparators) {
  for (let i = 0; i < comparators.length; i++) {
    const c = comparators[i](a[i], b[i]);
    if (c !== 0) return { order: c, index: i };
  }
  return { order: 0, index: -1 };
}

const num = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
const ROOT_PORT_STEPS = ['cost', 'senderBid', 'senderPid', 'localPid'];
const DESIGNATED_STEPS = ['cost', 'bid', 'pid'];

/**
 * Run the election.
 * @returns {{root, rootPathCost, rootPort, roles, trace, candidates}}
 */
export function elect(topology) {
  const byId = new Map(topology.bridges.map((b) => [b.id, b]));
  const bid = (id) => byId.get(id);
  const ports = listPorts(topology);

  // 1. Root: lowest Bridge ID.
  const sorted = [...topology.bridges].sort(compareBid);
  const root = sorted[0].id;
  const trace = [
    {
      step: 'root',
      subject: root,
      candidates: sorted.map((b) => ({ bridge: b.id, priority: b.priority, mac: b.mac })),
      deciding: sorted.length > 1 && sorted[0].priority === sorted[1].priority ? 'mac' : 'priority',
      winner: root,
    },
  ];

  // 2. Root path cost: Dijkstra from the root (all costs are positive).
  const cost = Object.fromEntries(topology.bridges.map((b) => [b.id, Infinity]));
  cost[root] = 0;
  const done = new Set();
  while (done.size < topology.bridges.length) {
    let next = null;
    for (const b of topology.bridges) {
      if (!done.has(b.id) && (next === null || cost[b.id] < cost[next])) next = b.id;
    }
    if (next === null || cost[next] === Infinity) break;
    done.add(next);
    for (const p of ports) {
      if (p.bridge === next && cost[next] + p.cost < cost[p.neighbour]) {
        cost[p.neighbour] = cost[next] + p.cost;
      }
    }
  }

  // Cost from each bridge to the root without passing through `avoid`. Used only to explain
  // alternatives honestly (a neighbour's advertised cost may itself run back through `avoid`).
  const costAvoiding = (avoid) => {
    const c = Object.fromEntries(topology.bridges.map((b) => [b.id, Infinity]));
    c[root] = 0;
    const seen = new Set([avoid]);
    for (;;) {
      let next = null;
      for (const b of topology.bridges) if (!seen.has(b.id) && c[b.id] < Infinity && (next === null || c[b.id] < c[next])) next = b.id;
      if (next === null) break;
      seen.add(next);
      for (const p of ports) if (p.bridge === next && p.neighbour !== avoid && c[next] + p.cost < c[p.neighbour]) c[p.neighbour] = c[next] + p.cost;
    }
    return c;
  };

  // 3. Root port per non-root bridge.
  const rootPort = {};
  const candidates = {};
  for (const b of sorted) {
    if (b.id === root) {
      rootPort[b.id] = null;
      continue;
    }
    const avoiding = costAvoiding(b.id);
    const offers = ports
      .filter((p) => p.bridge === b.id)
      .map((p) => ({
        key: p.key,
        pid: p.pid,
        port: p.port,
        link: p.link,
        sender: p.neighbour,
        senderPort: p.neighbourPort,
        senderPid: formatPid(p.neighbourPort),
        senderCost: cost[p.neighbour],
        linkCost: p.cost,
        total: cost[p.neighbour] + p.cost,
        // The same path without coming back through this bridge (explanations only).
        altSenderCost: avoiding[p.neighbour],
        altTotal: avoiding[p.neighbour] + p.cost,
      }));
    const comparators = [num, (x, y) => compareBid(bid(x), bid(y)), comparePid, comparePid];
    const vector = (o) => [o.total, o.sender, o.senderPort, o.port];
    offers.sort((x, y) => compareVectors(vector(x), vector(y), comparators).order);
    candidates[b.id] = offers;
    rootPort[b.id] = offers[0].key;
    let deciding = 'only';
    if (offers.length > 1) {
      deciding = ROOT_PORT_STEPS[compareVectors(vector(offers[0]), vector(offers[1]), comparators).index];
    }
    trace.push({ step: 'rootPort', subject: b.id, candidates: offers, deciding, winner: offers[0].key });
  }

  // 4. Designated end per link; everything else blocks.
  const roles = {};
  const linkSteps = [];
  for (const link of topology.links) {
    const ends = ['a', 'b'].map((side) => {
      const e = link[side];
      return {
        bridge: e.bridge,
        port: e.port,
        pid: formatPid(e.port),
        key: portKey(e.bridge, e.port),
        cost: cost[e.bridge],
      };
    });
    const comparators = [num, (x, y) => compareBid(bid(x), bid(y)), comparePid];
    const vector = (e) => [e.cost, e.bridge, e.port];
    const cmp = compareVectors(vector(ends[0]), vector(ends[1]), comparators);
    const [winner, loser] = cmp.order <= 0 ? ends : [ends[1], ends[0]];
    roles[winner.key] = 'designated';
    roles[loser.key] = rootPort[loser.bridge] === loser.key ? 'root' : 'blocked';
    linkSteps.push({
      step: 'designated',
      subject: link.id,
      candidates: [winner, loser],
      deciding: DESIGNATED_STEPS[cmp.index],
      winner: winner.key,
      loserRole: roles[loser.key],
      _order: winner,
    });
  }
  linkSteps.sort(
    (x, y) => compareBid(bid(x._order.bridge), bid(y._order.bridge)) || comparePid(x._order.port, y._order.port),
  );
  for (const s of linkSteps) {
    delete s._order;
    trace.push(s);
  }

  return { root, rootPathCost: cost, rootPort, roles, trace, candidates };
}
