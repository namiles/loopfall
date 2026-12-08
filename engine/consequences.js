// What a player's tree would do: forwarding loops and unreachable bridges. Pure.
import { compareBid, portKey } from './bridgeid.js';
import { elect } from './election.js';

/**
 * @param topology the topology being graded (after any failure)
 * @param answer   { roles: { portKey: role } }
 * @returns {{ loops: string[][], unreachable: string[] }}
 */
export function analyse(topology, answer) {
  const byId = new Map(topology.bridges.map((b) => [b.id, b]));
  const order = (x, y) => compareBid(byId.get(x), byId.get(y));
  const roles = answer.roles ?? {};
  const forwarding = topology.links.filter(
    (l) => roles[portKey(l.a.bridge, l.a.port)] !== 'blocked' && roles[portKey(l.b.bridge, l.b.port)] !== 'blocked',
  );

  // Unreachable: no forwarding path to the elected root.
  const root = elect(topology).root;
  const reached = new Set([root]);
  const queue = [root];
  while (queue.length) {
    const at = queue.shift();
    for (const l of forwarding) {
      const other = l.a.bridge === at ? l.b.bridge : l.b.bridge === at ? l.a.bridge : null;
      if (other && !reached.has(other)) {
        reached.add(other);
        queue.push(other);
      }
    }
  }
  const unreachable = topology.bridges.map((b) => b.id).filter((id) => !reached.has(id)).sort(order);

  // Loops: every simple cycle in the forwarding multigraph, each listed once.
  const loops = [];
  const seen = new Set();
  const nodes = [...new Set(forwarding.flatMap((l) => [l.a.bridge, l.b.bridge]))].sort(order);
  const walk = (start, at, path, usedLinks) => {
    for (const l of forwarding) {
      if (usedLinks.includes(l.id)) continue;
      const other = l.a.bridge === at ? l.b.bridge : l.b.bridge === at ? l.a.bridge : null;
      if (!other) continue;
      if (other === start) {
        const linkSet = [...usedLinks, l.id].sort().join(',');
        if (!seen.has(linkSet)) {
          seen.add(linkSet);
          loops.push({ path: [...path, start], links: [...usedLinks, l.id] });
        }
      } else if (!path.includes(other) && order(other, start) > 0) {
        walk(start, other, [...path, other], [...usedLinks, l.id]);
      }
    }
  };
  for (const start of nodes) walk(start, start, [start], []);

  // Report each cycle from its lowest bridge, heading first to the lower-ID neighbour.
  const normalised = loops.map(({ path }) => {
    const inner = path.slice(0, -1);
    const forward = inner;
    const backward = [inner[0], ...inner.slice(1).reverse()];
    const pick = inner.length > 2 && order(backward[1], forward[1]) < 0 ? backward : forward;
    return [...pick, pick[0]];
  });
  normalised.sort((x, y) => x.length - y.length || x.join().localeCompare(y.join()));
  return { loops: normalised, unreachable };
}
