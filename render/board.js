// SVG board: islands, bridges, gatehouses and live-text labels. Schematic mode draws plain shapes;
// labels: "hidden" omits every technical value (used only for README and card captures).
import { compareBid, comparePid, formatPid, portKey } from '../engine/bridgeid.js';
import { roleWord } from '../engine/feedback.js';

const NS = 'http://www.w3.org/2000/svg';
const XLINK = 'http://www.w3.org/1999/xlink';
const UNIT = 190;
// Illustrated view: wider spacing, sprites scaled from their 1× sizes, gates on the island rim.
const ILL = { unit: 250, ySquash: 0.62, padX: 100, padY: 95, island: 1.2, gate: 0.78, beacon: 1.3, rimX: 85, rimY: 41, bridgeH: 22, labelR: 72 };
const ROLE_SPRITE = { root: 'gatehouse-lantern', designated: 'gatehouse-pennant', blocked: 'gatehouse-portcullis' };
const SHAPES = ['round', 'long', 'craggy'];
const PAD = 130;
const ISLAND_R = 40;
const GATE_D = 64;
const SPEED_LABEL = { '10M': '10 Mb/s', '100M': '100 Mb/s', '1G': '1 Gb/s', '10G': '10 Gb/s' };

function el(name, attrs = {}, text) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null && v !== false) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}

function sprite(art, id, x, y, scale = 1, extra = {}) {
  const s = art[id];
  if (!s) return null;
  const node = el('image', {
    href: `./${s.file}`,
    x: x - s.anchor.x * scale,
    y: y - s.anchor.y * scale,
    width: s.width * scale * (s.frames ?? 1),
    height: s.height * scale,
    preserveAspectRatio: 'none',
    'aria-hidden': 'true',
    ...extra,
  });
  node.setAttributeNS(XLINK, 'xlink:href', `./${s.file}`);
  return node;
}

// Label metrics per view (monospace text; the illustrated view's text is larger and has a halo).
// cw: width per character, lh: line height, asc: baseline below the line top,
// half: half the bridge's drawn width, along: how far from a gate its label starts.
const METRICS = {
  illustrated: { cw: 8.9, lh: 16, asc: 12, half: 11, along: 46, minD: 0 },
  schematic: { cw: 7.6, lh: 14, asc: 10, half: 3, along: 26, minD: 22 },
};

/** How far a text block's centre must sit from a line (direction ux, uy) to clear it. */
function clearance(m, lines, ux, uy, margin = 6) {
  const w = Math.max(...lines.map((s) => s.length)) * m.cw;
  const h = lines.length * m.lh;
  return Math.max(m.minD, Math.abs(uy) * (w / 2) + Math.abs(ux) * (h / 2) + margin + m.half);
}

function boxOf(m, lines, cx, cy) {
  const w = Math.max(...lines.map((s) => s.length)) * m.cw + 6;
  const h = lines.length * m.lh + 2;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** Does the segment (a drawn bridge, `half` wide each side) pass through box b? Sampled; good to a few units. */
function crossesBox(s, b) {
  const n = Math.ceil(Math.hypot(s.x2 - s.x1, s.y2 - s.y1) / 6);
  for (let k = 0; k <= n; k++) {
    const x = s.x1 + ((s.x2 - s.x1) * k) / n;
    const y = s.y1 + ((s.y2 - s.y1) * k) / n;
    if (x > b.x - s.half && x < b.x + b.w + s.half && y > b.y - s.half && y < b.y + b.h + s.half) return true;
  }
  return false;
}

/** A centred multi-line text block whose visual centre is (cx, cy). */
function block(m, lines, cx, cy, cls) {
  const t = el('text', { x: cx, y: cy - (lines.length * m.lh) / 2 + m.asc, class: cls, 'text-anchor': 'middle' });
  lines.forEach((s, i) => t.append(el('tspan', { x: cx, dy: i ? m.lh : 0 }, s)));
  return t;
}

function islandShape(id) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SHAPES[h % SHAPES.length];
}

function shapeFor(role) {
  switch (role) {
    case 'root': // lantern: a diamond
      return el('path', { d: 'M0,-11 L10,0 L0,11 L-10,0 Z', class: 'gate-shape role-root' });
    case 'designated': // pennant: a flag
      return el('path', { d: 'M-8,-11 L-8,11 M-8,-11 L10,-5 L-8,1 Z', class: 'gate-shape role-designated' });
    case 'blocked': { // closed portcullis: a square with bars
      const g = el('g', { class: 'gate-shape role-blocked' });
      g.append(el('rect', { x: -10, y: -10, width: 20, height: 20, rx: 2 }));
      for (const x of [-4, 2]) g.append(el('line', { x1: x + 1, y1: -10, x2: x + 1, y2: 10 }));
      g.append(el('line', { x1: -10, y1: 0, x2: 10, y2: 0 }));
      return g;
    }
    default:
      return el('circle', { r: 9, class: 'gate-shape role-none' });
  }
}

const ROLE_SHORT = { root: 'Root', designated: 'Designated', blocked: 'Blocked' };

/**
 * @param opts {
 *   topology, fallen: { links:Set, bridges:Set } | null,
 *   root, roles: { portKey: role|null }, showRoles: 'none'|'root'|'all',
 *   canCrown, canSetRoles, lit, wrong: Set<subject>, consequences, labels: 'shown'|'hidden',
 *   view: 'schematic'|'illustrated', art: { spriteId: { file, width, height, anchor, frames? } } | null,
 *   onCrown(bridgeId), onCycle(portKey)
 * }
 */
export function renderBoard(opts) {
  const { topology } = opts;
  const labels = opts.labels !== 'hidden';
  const art = opts.view === 'illustrated' && opts.art ? opts.art : null;
  const span = Math.max(...topology.bridges.map((b) => b.pos.x)) - Math.min(...topology.bridges.map((b) => b.pos.x));
  const unit = art ? (span >= 3 ? 225 : ILL.unit) : UNIT;
  const byId = new Map(topology.bridges.map((b) => [b.id, b]));
  const xs = topology.bridges.map((b) => b.pos.x);
  const ys = topology.bridges.map((b) => b.pos.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  // Illustrated: the map is squashed vertically to match the sprites' dimetric view, so it fits the viewport.
  const yUnit = art ? unit * (Math.max(...ys) - Math.min(...ys) >= 2 ? 0.8 : ILL.ySquash) : unit;
  const padX = art ? ILL.padX : PAD;
  const padY = art ? ILL.padY : PAD;
  const width = (Math.max(...xs) - minX) * unit + padX * 2;
  const height = (Math.max(...ys) - minY) * yUnit + padY * 2 + (art ? 30 : 0);
  const at = (b) => ({ x: (b.pos.x - minX) * unit + padX, y: (b.pos.y - minY) * yUnit + padY + (art ? 10 : 0) });

  const svg = el('svg', {
    viewBox: `0 0 ${width} ${height}`,
    class: `board ${opts.lit ? 'lit' : ''} ${art ? 'illustrated' : 'schematic'}`,
    role: 'group',
    'aria-label': 'Map of the archipelago',
  });
  const defs = el('defs');
  const linkLayer = el('g', { class: 'links' });
  const islandLayer = el('g', { class: 'islands' });
  const fxLayer = el('g', { class: 'effects', 'aria-hidden': 'true' });
  svg.append(defs, linkLayer, islandLayer, fxLayer);
  if (art) {
    // One repeating plank pattern per bridge state, in the bridge's own (rotated) space.
    for (const state of ['forwarding', 'idle', 'snapping']) {
      const t = art[`bridge-${state}`];
      if (!t) continue;
      const w = (t.width * ILL.bridgeH) / t.height;
      const pat = el('pattern', { id: `plank-${state}`, patternUnits: 'userSpaceOnUse', width: w, height: ILL.bridgeH, y: -ILL.bridgeH / 2 });
      const img = el('image', { href: `./${t.file}`, width: w, height: ILL.bridgeH, preserveAspectRatio: 'none' });
      img.setAttributeNS(XLINK, 'xlink:href', `./${t.file}`);
      pat.append(img);
      defs.append(pat);
    }
  }

  // Parallel bridges between the same pair are offset sideways.
  const pairKey = (l) => [l.a.bridge, l.b.bridge].sort().join('|');
  const groups = new Map();
  for (const l of topology.links) groups.set(pairKey(l), [...(groups.get(pairKey(l)) ?? []), l.id]);

  // Centroid of the map: link labels go on the inside, gate labels on the outside.
  const centre = topology.bridges.map(at).reduce((c, P, _, all) => ({ x: c.x + P.x / all.length, y: c.y + P.y / all.length }), { x: 0, y: 0 });

  const storm = new Set((opts.consequences?.loops ?? []).flatMap((loop) => loopLinks(loop, topology)));
  const dark = new Set(opts.consequences?.unreachable ?? []);
  const gates = new Map(); // bridgeId -> [{ key, x, y, nx, ny, ... }]
  const M = art ? METRICS.illustrated : METRICS.schematic;
  const placed = []; // estimated boxes of labels already placed
  const segs = []; // drawn bridges, as obstacles for gate labels
  // Estimated extent of every label, so the viewBox can grow to keep all text inside it.
  const cw = M.cw;
  const ext = { x0: 0, y0: 0, x1: width, y1: height };
  const grow = (x0, y0, x1, y1) => {
    ext.x0 = Math.min(ext.x0, x0 - 4); ext.y0 = Math.min(ext.y0, y0 - 4);
    ext.x1 = Math.max(ext.x1, x1 + 4); ext.y1 = Math.max(ext.y1, y1 + 4);
  };
  const growText = (x, y, anchor, lines, lineH) => {
    const w = Math.max(...lines.map((s) => s.length)) * cw;
    const x0 = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
    grow(x0, y - 13, x0 + w, y + (lines.length - 1) * lineH + 4);
  };
  const growBox = (b) => grow(b.x, b.y, b.x + b.w, b.y + b.h);

  for (const l of topology.links) {
    const A = at(byId.get(l.a.bridge));
    const B = at(byId.get(l.b.bridge));
    const len = Math.hypot(B.x - A.x, B.y - A.y) || 1;
    const ux = (B.x - A.x) / len;
    const uy = (B.y - A.y) / len;
    // Perpendicular, normalised so the same pair always offsets the same way.
    const flip = l.a.bridge < l.b.bridge ? 1 : -1;
    const px = -uy * flip;
    const py = ux * flip;
    const group = groups.get(pairKey(l));
    // Twin bridges between the same two islands sit far enough apart that each gate is easy to click.
    const offset = (group.indexOf(l.id) - (group.length - 1) / 2) * (art ? 156 : 56);
    const ox = px * offset;
    const oy = py * offset;
    const fallen = opts.fallen?.links.has(l.id);
    const ka = portKey(l.a.bridge, l.a.port);
    const kb = portKey(l.b.bridge, l.b.port);
    const forwarding = !fallen && opts.showRoles !== 'none' && opts.roles[ka] && opts.roles[kb] && opts.roles[ka] !== 'blocked' && opts.roles[kb] !== 'blocked';
    const cls = ['link', fallen ? 'fallen' : '', opts.lit && forwarding ? 'forwarding' : '', storm.has(l.id) ? 'storm' : ''].join(' ');
    const g = el('g', { class: cls, 'data-link': l.id });
    // Rim points (illustrated) or centres (schematic) at each end of this bridge.
    const end = (P, sign) => (art
      ? { x: P.x + ux * sign * ILL.rimX + ox, y: P.y + uy * sign * ILL.rimY + oy * 0.5 }
      : { x: P.x + ox, y: P.y + oy });
    const EA = end(A, 1);
    const EB = end(B, -1);
    // Labels follow the bridge as drawn (rim to rim in the illustrated view, which can differ from centre to centre).
    const dlen = Math.hypot(EB.x - EA.x, EB.y - EA.y) || 1;
    const dux = (EB.x - EA.x) / dlen;
    const duy = (EB.y - EA.y) / dlen;
    const dpx = -duy * flip;
    const dpy = dux * flip;
    {
      // The visible part of the bridge (schematic lines start under the island circles).
      const trim = art ? 0 : ISLAND_R;
      segs.push({ x1: EA.x + dux * trim, y1: EA.y + duy * trim, x2: EB.x - dux * trim, y2: EB.y - duy * trim, half: M.half + 2 });
    }
    if (art) {
      const blen = Math.hypot(EB.x - EA.x, EB.y - EA.y);
      const angle = (Math.atan2(EB.y - EA.y, EB.x - EA.x) * 180) / Math.PI;
      const state = fallen ? 'snapping' : opts.lit && forwarding ? 'forwarding' : 'idle';
      const rope = el('g', { transform: `translate(${EA.x} ${EA.y}) rotate(${angle})`, class: 'rope' });
      rope.append(el('rect', { x: 0, y: -ILL.bridgeH / 2, width: blen, height: ILL.bridgeH, fill: `url(#plank-${state})` }));
      g.append(rope);
      if (storm.has(l.id)) {
        g.append(el('line', { x1: EA.x, y1: EA.y, x2: EB.x, y2: EB.y, class: 'storm-line' }));
        // A7 lightning arc at the bridge's middle (the word "Storm" carries the meaning).
        const sz = art ? 30 : 22;
        g.append(el('image', { href: './assets/icons/storm-arc.svg', x: (EA.x + EB.x) / 2 - sz * 0.375, y: (EA.y + EB.y) / 2 - sz / 2, width: sz * 0.75, height: sz, class: 'storm-arc', 'aria-hidden': 'true' }));
      }
      g.dataset.a = ka;
      g.dataset.b = kb;
      g.dataset.from = `${EA.x},${EA.y}`;
      g.dataset.to = `${EB.x},${EB.y}`;
    } else {
      g.append(el('line', { x1: A.x + ox, y1: A.y + oy, x2: B.x + ox, y2: B.y + oy }));
    }
    // Which perpendicular side faces outward (away from the centre)?
    const outward = px * ((A.x + B.x) / 2 - centre.x) + py * ((A.y + B.y) / 2 - centre.y) >= 0 ? 1 : -1;
    // Parallel bridges label on their own outer side. Single bridges: the link label goes outside
    // the shape (inside, labels of converging bridges meet), gate labels inside.
    const labelSide = group.length > 1 ? Math.sign(offset) || 1 : outward;
    const gateSide = group.length > 1 ? Math.sign(offset) || 1 : -outward;
    if (labels) {
      // Speed and cost (plus any status) as one block, set just far enough off the bridge to clear it.
      const status = fallen ? 'Fallen' : storm.has(l.id) ? 'Storm' : opts.lit && forwarding ? 'Forwarding' : null;
      const lines = [`${SPEED_LABEL[l.speed]} · cost ${l.cost}`, ...(status ? [status] : [])];
      const d = clearance(M, lines, dux, duy);
      const cx = (EA.x + EB.x) / 2 + dpx * d * labelSide;
      const cy = (EA.y + EB.y) / 2 + dpy * d * labelSide;
      placed.push(boxOf(M, lines, cx, cy));
      growBox(boxOf(M, lines, cx, cy));
      const t = block(M, lines, cx, cy, 'link-label');
      if (status) t.lastChild.setAttribute('class', `status-label ${status === 'Storm' ? 'storm-label' : ''}`);
      g.append(t);
    }
    linkLayer.append(g);
    if (fallen) continue;
    for (const [port, far, sign, P, E] of [[l.a, l.b, 1, A, EA], [l.b, l.a, -1, B, EB]]) {
      const gx = art ? E.x : P.x + ux * sign * GATE_D + ox;
      const gy = art ? E.y : P.y + uy * sign * GATE_D + oy;
      gates.set(port.bridge, [
        ...(gates.get(port.bridge) ?? []),
        {
          key: portKey(port.bridge, port.port),
          port: port.port,
          toward: far.bridge,
          x: gx,
          y: gy,
          facesLeft: ux * sign < 0,
          ux: dux * sign,
          uy: duy * sign,
          px: dpx * gateSide,
          py: dpy * gateSide,
          len: Math.hypot(EB.x - EA.x, EB.y - EA.y) - (art ? 0 : 2 * GATE_D),
          lx: art ? gx + ux * sign * 40 + px * 26 * gateSide : P.x + ux * sign * (GATE_D + 4) + ox + px * 24 * gateSide,
          ly: art ? gy + uy * sign * 40 + py * 26 * gateSide + 4 : P.y + uy * sign * (GATE_D + 4) + oy + py * 24 * gateSide + 4,
          flat: Math.abs(uy) < 0.35 && group.length === 1,
          below: py * gateSide > 0,
        },
      ]);
    }
  }

  const ordered = [...topology.bridges].sort(compareBid);
  // Island bodies and names are obstacles for gate labels; gates are drawn after every island.
  for (const b of ordered) {
    const P = at(b);
    placed.push(art ? { x: P.x - 48, y: P.y - 4, w: 96, h: opts.root === b.id ? 48 : 30 } : { x: P.x - ISLAND_R, y: P.y - ISLAND_R, w: 2 * ISLAND_R, h: 2 * ISLAND_R });
  }
  const drawGates = [];
  for (const b of ordered) {
    const P = at(b);
    const fallen = opts.fallen?.bridges.has(b.id);
    const crowned = opts.root === b.id;
    const isWrong = opts.wrong?.has(b.id);
    const island = el('g', {
      class: `island ${crowned ? 'crowned' : ''} ${fallen ? 'fallen' : ''} ${dark.has(b.id) ? 'dark' : ''} ${isWrong ? 'wrong' : ''}`,
      'data-bridge': b.id,
      'data-fid': `island:${b.id}`,
      role: opts.canCrown && !fallen ? 'button' : 'img',
      tabindex: opts.canCrown && !fallen ? 0 : undefined,
      'aria-pressed': opts.canCrown && !fallen ? String(crowned) : undefined,
      'aria-label': `${b.name}, priority ${b.priority}, MAC ${b.mac}${crowned ? ', crowned root' : ''}${fallen ? ', fallen' : ''}${dark.has(b.id) ? ', unreachable' : ''}${isWrong ? ', marked wrong' : ''}`,
    });
    if (art) {
      const img = sprite(art, `island-${islandShape(b.id)}-large${fallen || dark.has(b.id) ? '-dim' : ''}`, P.x, P.y, ILL.island, { class: 'island-sprite', style: `animation-delay: -${(((typeof performance !== 'undefined' ? performance.now() : 0) / 1000 + (b.mac.charCodeAt(16) % 4) * 0.9) % 7.2).toFixed(2)}s` });
      if (img) island.append(img);
      island.append(el('ellipse', { cx: P.x, cy: P.y + 6, rx: ILL.rimX + 8, ry: ILL.rimY + 30, class: 'island-body' }));
      if (isWrong) island.append(el('ellipse', { cx: P.x, cy: P.y, rx: ILL.rimX + 14, ry: ILL.rimY + 12, class: 'wrong-ring' }));
      if (crowned) {
        const beacon = sprite(art, opts.lit ? 'beacon-ignite' : 'beacon-idle', P.x + 2, P.y - 4, ILL.beacon, { class: 'beacon' });
        if (beacon) island.append(beacon);
      }
    } else {
      island.append(el('circle', { cx: P.x, cy: P.y, r: ISLAND_R, class: 'island-body' }));
      if (isWrong) island.append(el('circle', { cx: P.x, cy: P.y, r: ISLAND_R + 8, class: 'wrong-ring' }));
    }
    island.append(el('text', { x: P.x, y: art ? P.y + 16 : P.y + (crowned && labels ? 0 : 5), class: 'island-name', 'text-anchor': 'middle' }, b.name));
    // Put the island's values on the side away from its links, so gate labels never cover them.
    const away = topology.links
      .filter((l) => l.a.bridge === b.id || l.b.bridge === b.id)
      .map((l) => at(byId.get(l.a.bridge === b.id ? l.b.bridge : l.a.bridge)))
      .reduce((acc, Q) => {
        const d = Math.hypot(Q.x - P.x, Q.y - P.y) || 1;
        return { x: acc.x + (Q.x - P.x) / d, y: acc.y + (Q.y - P.y) / d };
      }, { x: 0, y: 0 });
    const R = art ? ILL.labelR : ISLAND_R;
    // Values go above or below (never beside: that widens the viewBox and shrinks the whole map).
    const valuesAbove = away.y > 0.3;
    let vx = P.x;
    let vy = valuesAbove ? P.y - (art ? 62 : R + 26) - (crowned ? 28 : 0) : P.y + (art ? 92 : R + 16);
    let anchor = 'middle';
    if (Math.abs(away.x) > Math.abs(away.y) * 1.2) {
      // Links leave sideways: values sit below the island, shifted away from them.
      vx = P.x + Math.sign(away.x) * (art ? 34 : 24);
      anchor = away.x > 0 ? 'end' : 'start';
    }
    const valueY = vy;
    if (labels) {
      growText(vx, vy, anchor, [String(b.priority), b.mac], art ? 16 : 14);
      {
        const w = b.mac.length * cw;
        const x0 = anchor === 'start' ? vx : anchor === 'end' ? vx - w : vx - w / 2;
        placed.push({ x: x0, y: vy - 13, w, h: (art ? 16 : 14) + 18 });
      }
      const t = el('text', { x: vx, y: vy, class: 'value', 'text-anchor': anchor });
      t.append(el('tspan', { x: vx, dy: 0 }, String(b.priority)), el('tspan', { x: vx, dy: art ? 16 : 14 }, b.mac));
      island.append(t);
    }
    if (crowned && !art) {
      island.append(el('path', { d: `M${P.x - 16},${P.y - ISLAND_R - 6} l4,-16 l8,9 l4,-13 l4,13 l8,-9 l4,16 Z`, class: 'crown' }));
      if (labels) island.append(el('text', { x: P.x, y: P.y + 19, class: 'status-label root-label', 'text-anchor': 'middle' }, 'Root'));
    }
    if (crowned && art && labels) island.append(el('text', { x: P.x, y: P.y + 38, class: 'status-label root-label', 'text-anchor': 'middle' }, 'Root'));
    const status = fallen ? 'Fallen' : dark.has(b.id) ? 'Unreachable' : isWrong ? 'Wrong' : null;
    if (status && labels) {
      const sy = valuesAbove ? valueY - (art ? 18 : 14) : P.y - (art ? 58 : ISLAND_R) - (crowned ? 30 : 10);
      placed.push({ x: P.x - (status.length * cw) / 2, y: sy - 13, w: status.length * cw, h: 17 });
      growText(P.x, sy, 'middle', [status], 14);
      island.append(el('text', { x: P.x, y: sy, class: 'status-label', 'text-anchor': 'middle' }, status));
    }
    if (opts.canCrown && !fallen) bindActivate(island, () => opts.onCrown(b.id));
    islandLayer.append(island);

    const own = (gates.get(b.id) ?? []).sort((x, y) => comparePid(x.port, y.port));
    drawGates.push(() => { for (const gt of own) {
      const role = opts.showRoles === 'all' ? opts.roles[gt.key] : opts.showRoles === 'root' && opts.roles[gt.key] === 'root' ? 'root' : null;
      const gw = opts.wrong?.has(gt.key);
      const pid = formatPid(gt.port);
      const toward = byId.get(gt.toward).name;
      const g = el('g', {
        class: `gate ${gw ? 'wrong' : ''}`,
        transform: `translate(${gt.x} ${gt.y})`,
        'data-port': gt.key,
        'data-fid': `gate:${gt.key}`,
        role: opts.canSetRoles ? 'button' : 'img',
        tabindex: opts.canSetRoles ? 0 : undefined,
        'aria-label': `${b.name} port ${pid} toward ${toward}, ${opts.showRoles === 'none' ? 'role not set in this level' : `role ${roleWord(role)}`}${gw ? ', marked wrong' : ''}`,
      });
      if (art) {
        const id = ROLE_SPRITE[role] ?? 'gatehouse-neutral';
        const img = sprite(art, id, 0, 0, ILL.gate, { class: 'gate-sprite', transform: gt.facesLeft ? 'scale(-1 1)' : undefined });
        if (img) g.append(img);
        g.append(el('circle', { cx: 0, cy: -18, r: 19, class: 'gate-hit' }));
        if (gw) g.append(el('circle', { cx: 0, cy: -18, r: 23, class: 'wrong-ring' }));
        g.dataset.role = role ?? '';
      } else {
        g.append(el('circle', { r: 15, class: 'gate-hit' }));
        if (gw) g.append(el('circle', { r: 17, class: 'wrong-ring' }));
        g.append(shapeFor(role));
      }
      if (opts.canSetRoles) bindActivate(g, () => opts.onCycle(gt.key));
      islandLayer.append(g);
      if (labels) {
        const parts = [pid];
        if (role) parts.push(ROLE_SHORT[role]);
        if (opts.lit && role === 'blocked') parts.push('hears BPDUs');
        if (gw) parts.push('Wrong');
        const cls = `gate-label ${gw ? 'wrong-text' : ''}`;
        // One part per line keeps labels narrow; try each side of the bridge, sliding along it
        // (never past the middle), and take the first spot clear of labels already placed.
        const lines = parts;
        const d = clearance(M, lines, gt.ux, gt.uy) + (art ? 0 : 6);
        const at2 = (a, side) => [gt.x + gt.ux * a + gt.px * d * side, gt.y + gt.uy * a + gt.py * d * side];
        const tries = [];
        for (const side of [1, -1]) for (let a = M.along; a <= Math.max(M.along, gt.len * 0.5); a += 10) tries.push(at2(a, side));
        const area = (c) => placed.reduce((sum, p) => {
          const b = boxOf(M, lines, ...c);
          const w = Math.min(p.x + p.w, b.x + b.w) - Math.max(p.x, b.x);
          const h = Math.min(p.y + p.h, b.y + b.h) - Math.max(p.y, b.y);
          return sum + (w > 0 && h > 0 ? w * h : 0);
        }, 0) + segs.filter((sg) => crossesBox(sg, boxOf(M, lines, ...c))).length * 1e6;
        // A thin leader from the gate to its label, so labels that slid along a bridge still point home.
        const gx0 = gt.x;
        const gy0 = art ? gt.y - 22 : gt.y;
        const r = art ? 20 : 16; // clear of the gatehouse or gate marker
        const leaderFor = (box) => {
          const nx = Math.max(box.x, Math.min(gx0, box.x + box.w));
          const ny = Math.max(box.y, Math.min(gy0, box.y + box.h));
          const gap = Math.hypot(nx - gx0, ny - gy0);
          if (gap <= r + 8) return null;
          const k = r / gap;
          return { x1: gx0 + (nx - gx0) * k, y1: gy0 + (ny - gy0) * k, x2: nx, y2: ny, half: 1 };
        };
        const leaderHits = (c) => {
          const ld = leaderFor(boxOf(M, lines, ...c));
          return ld ? placed.filter((p) => crossesBox({ ...ld, x2: ld.x1 + (ld.x2 - ld.x1) * 0.9, y2: ld.y1 + (ld.y2 - ld.y1) * 0.9 }, p)).length : 0;
        };
        const score = (c) => area(c) + leaderHits(c) * 1e5;
        const spot = tries.find((c) => score(c) === 0) ?? tries.reduce((best, c) => (score(c) < score(best) ? c : best));
        const box = boxOf(M, lines, ...spot);
        placed.push(box);
        growBox(box);
        const ld = leaderFor(box);
        if (ld) {
          segs.push({ ...ld, half: 2 }); // later labels keep clear of this leader
          islandLayer.append(el('line', { x1: ld.x1, y1: ld.y1, x2: ld.x2, y2: ld.y2, class: 'leader', 'aria-hidden': 'true' }));
        }
        islandLayer.append(block(M, lines, ...spot, cls));
      }
    } });
  }
  for (const draw of drawGates) draw();
  svg.setAttribute('viewBox', `${ext.x0} ${ext.y0} ${ext.x1 - ext.x0} ${ext.y1 - ext.y0}`);
  return svg;
}

function loopLinks(loop, topology) {
  const ids = [];
  for (let i = 0; i < loop.length - 1; i++) {
    const x = loop[i];
    const y = loop[i + 1];
    const l = topology.links.find((k) => (k.a.bridge === x && k.b.bridge === y) || (k.a.bridge === y && k.b.bridge === x));
    if (l) ids.push(l.id);
  }
  if (loop.length === 3) {
    // Two-island loop over parallel bridges: every link between the pair.
    return topology.links.filter((k) => [k.a.bridge, k.b.bridge].sort().join() === [loop[0], loop[1]].sort().join()).map((k) => k.id);
  }
  return ids;
}

function bindActivate(node, fn) {
  node.addEventListener('click', fn);
  node.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  });
}
