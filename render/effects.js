// Feedback motion for the illustrated board (T071). Every effect is ≤ 1.5 s, never blocks input,
// and is replaced by its static variant under prefers-reduced-motion. Idle bobbing, cloud drift
// and the storm pattern are CSS (style.css) and are switched off there for reduced motion.
const NS = 'http://www.w3.org/2000/svg';
const XLINK = 'http://www.w3.org/1999/xlink';
const FLIGHT_S = 1.3;
const CRUMBLE_S = 1.2;

const played = new Set(); // one-shot effects already shown, by `${kind}:${key}`
const firstTime = (k) => (played.has(k) ? false : (played.add(k), true));

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function el(name, attrs = {}) {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) n.setAttribute(k, v);
  return n;
}

function img(s, attrs) {
  const i = el('image', { href: `./${s.file}`, preserveAspectRatio: 'none', ...attrs });
  i.setAttributeNS(XLINK, 'xlink:href', `./${s.file}`);
  return i;
}

/** Run step(t in 0..1) each frame for `seconds`, then done(). Stops early if `node` leaves the page. */
function animate(node, seconds, step, done) {
  const t0 = performance.now();
  const tick = (now) => {
    const t = Math.min(1, (now - t0) / (seconds * 1000));
    if (!node.isConnected) return;
    step(t);
    if (t < 1) requestAnimationFrame(tick);
    else done?.();
  };
  requestAnimationFrame(tick);
}

/** A sprite-sheet clip: a window one frame wide over the strip; show(i) selects frame i. */
function sheet(s, scale) {
  const w = s.width * scale;
  const h = s.height * scale;
  const box = el('svg', { x: -s.anchor.x * scale, y: -s.anchor.y * scale, width: w, height: h, viewBox: `0 0 ${w} ${h}`, overflow: 'hidden' });
  const strip = img(s, { width: w * s.frames, height: h });
  box.append(strip);
  return { box, frames: s.frames, show: (i) => strip.setAttribute('x', -Math.min(i, s.frames - 1) * w) };
}

const point = (s) => s.split(',').map(Number);

/**
 * @param svg the board from renderBoard (illustrated view only)
 * @param o { key (round id), art, lit, roles, prefall, fallen: { bridges:Set } }
 */
export function playEffects(svg, o) {
  if (!o.art || !svg.classList.contains('illustrated')) return;
  const fx = svg.querySelector('.effects');
  const still = reduced();

  if (o.lit) {
    // Perched birds on every blocked gate: it still hears BPDUs (static, so also shown under reduced motion).
    const perched = o.art['bird-perched'];
    for (const g of svg.querySelectorAll('.gate[data-role="blocked"]')) {
      const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(g.getAttribute('transform'));
      if (!m || !perched) continue;
      fx.append(img(perched, { x: +m[1] - perched.width * 0.45, y: +m[2] - 62 - perched.height * 0.9, width: perched.width * 0.9, height: perched.height * 0.9, class: 'bird-perched' }));
    }
    // Messenger birds fly every forwarding bridge, from its Designated end toward the root port.
    const flight = o.art['bird-flight'];
    if (flight && !still && firstTime(`birds:${o.key}`)) {
      for (const link of svg.querySelectorAll('.link.forwarding')) {
        let from = point(link.dataset.from);
        let to = point(link.dataset.to);
        if (o.roles[link.dataset.a] === 'root') [from, to] = [to, from];
        const bird = el('g', { class: 'bird' });
        const flip = el('g', { transform: to[0] < from[0] ? 'scale(-1 1)' : null });
        const clip = sheet(flight, 0.8);
        flip.append(clip.box);
        bird.append(flip);
        fx.append(bird);
        const lift = 30;
        animate(bird, FLIGHT_S, (t) => {
          const e = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2; // ease in-out
          const x = from[0] + (to[0] - from[0]) * e;
          const y = from[1] + (to[1] - from[1]) * e - lift - Math.sin(Math.PI * t) * 12;
          bird.setAttribute('transform', `translate(${x} ${y})`);
          clip.show(Math.floor(t * FLIGHT_S / 0.07) % clip.frames);
        }, () => bird.remove());
      }
    }
  }

  // Unreachable islands (AC12) dim and drift a few units away once; the dim sprite and "Unreachable" stay.
  const dark = [...svg.querySelectorAll('.island.dark .island-sprite')];
  if (dark.length && !still && firstTime(`drift:${o.key}:${dark.map((n) => n.closest('.island').dataset.bridge).join()}`)) {
    for (const n of dark) {
      n.animate([{ transform: 'translate(0, 0)', opacity: 1 }, { transform: 'translate(0, 6px)', opacity: 0.8 }], { duration: 1400, easing: 'ease-out' });
    }
  }

  // Level 4: fallen bridges sag and fade once before the fall view settles.
  if (o.prefall && !still && firstTime(`snap:${o.key}`)) {
    for (const rope of svg.querySelectorAll('.link.fallen .rope rect')) {
      rope.animate([{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0.55, transform: 'translateY(8px)' }], { duration: 1200, easing: 'ease-in' });
    }
  }

  if (o.prefall && !still && firstTime(`crumble:${o.key}`)) {
    // The fallen island crumbles once, then its static "fallen" sprite remains.
    const crumble = o.art.crumble;
    for (const id of o.fallen?.bridges ?? []) {
      const island = svg.querySelector(`.island[data-bridge="${id}"]`);
      const sprite = island?.querySelector('.island-sprite');
      if (!island || !sprite || !crumble) continue;
      // Both sprites share one render scale, so the crumble sits on the island sprite's anchor.
      const base = o.art[(sprite.getAttribute('href') ?? '').match(/([^/]+)\.webp$/)?.[1]];
      if (!base) continue;
      const box = sprite.getBBox();
      const scale = box.width / base.width;
      const cx = box.x + base.anchor.x * scale;
      const cy = box.y + base.anchor.y * scale;
      const wrap = el('g', { transform: `translate(${cx} ${cy})`, class: 'crumble' });
      const clip = sheet(crumble, scale);
      wrap.append(clip.box);
      sprite.after(wrap); // inside the island group, so its name and values stay drawn on top
      sprite.style.visibility = 'hidden';
      animate(wrap, CRUMBLE_S, (t) => clip.show(Math.floor(t * clip.frames)), () => {
        wrap.remove();
        sprite.style.visibility = '';
      });
    }
  }
}
