// Load → validate → play. Owns the session and re-renders on every change.
import { validate } from './engine/content.js';
import * as S from './engine/state.js';
import { elect } from './engine/election.js';
import { gradedTopology, sameAnswer } from './engine/evaluate.js';
import { explain, consequenceText, workedSolution } from './engine/feedback.js';
import { renderBoard } from './render/board.js';
import { loadArt } from './render/sprites.js';
import { playEffects } from './render/effects.js';
import { renderLedger } from './ui/ledger.js';
import { toolbar, actionBar } from './ui/controls.js';
import * as P from './ui/panels.js';
import { h } from './ui/dom.js';

const app = document.getElementById('app');
const bar = document.getElementById('toolbar');
const live = document.getElementById('live');
const dialog = document.getElementById('restart-dialog');

let session = null;
let templates = null;
let art = null; // sprite id → { file, width, height, anchor, frames }
const ui = { mapShown: window.matchMedia('(min-width: 720px)').matches, focus: null, viewChosen: false, artState: 'loading' };

const ROLE_CYCLE = { rootPorts: [null, 'root'], roles: [null, 'root', 'designated', 'blocked'], failure: [null, 'root', 'designated', 'blocked'] };
const TASK = {
  root: 'Crown the island with the lowest Bridge ID.',
  rootPorts: "Mark each island's way home (its root port). The root is already crowned.",
  roles: 'Set a role for every gate. The root is already crowned.',
  failure: 'Crown the root and set a role for every remaining gate.',
};

function dispatch(fn, focus = null) {
  session = fn(session);
  ui.focus = focus;
  render();
}

async function load() {
  app.replaceChildren(h('p', { id: 'loading' }, 'Loading the archipelago…'));
  let doc;
  try {
    const res = await fetch('./data/levels.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`levels file returned ${res.status}`);
    doc = await res.json();
  } catch (e) {
    app.replaceChildren(P.loadErrorPanel(`The levels file could not be read (${e.message}).`, load));
    return;
  }
  const result = validate(doc);
  const docErrors = result.errors.filter((e) => e.scope === 'document');
  if (docErrors.length) {
    app.replaceChildren(P.loadErrorPanel(`The levels file failed its checks: ${docErrors.map((e) => e.detail).join('; ')}`, load));
    return;
  }
  templates = doc.templates;
  session = S.createSession(doc, result);
  render();
  // Art loads in the background; play never waits for it (C4 / plan Performance Goals).
  loadArt().then((result) => {
    if (result.available) {
      art = Object.fromEntries(
        result.manifest.assets
          .filter((a) => a.runtime && a.anchor && a.size)
          .map((a) => [a.id, { file: a.file, width: a.size.width, height: a.size.height, anchor: a.anchor, frames: a.frames }]),
      );
      session = S.markArtAvailable(session);
      ui.artState = 'available';
      // Switch to the illustrated view once, unless the player has already chosen a view (T068).
      if (!ui.viewChosen) session = S.setView(session, 'illustrated');
    } else {
      console.warn(`Loopfall: illustrations unavailable (${result.reason}); using the schematic view.`);
      session = S.markArtUnavailable(session);
      ui.artState = 'unavailable';
    }
    render();
  });
}

function announce(text) {
  live.textContent = '';
  setTimeout(() => (live.textContent = text), 50);
}

function render() {
  const previous = document.activeElement?.getAttribute?.('data-fid');
  bar.replaceChildren(
    toolbar({
      mapShown: ui.mapShown,
      onToggleMap: () => { ui.mapShown = !ui.mapShown; ui.focus = 'fid:toggle-map'; render(); },
      view: session.view,
      artAvailable: session.artAvailable,
      artNote: { loading: 'Loading illustrations… you can play in the schematic view meanwhile.', unavailable: 'Illustrations unavailable: playing in the schematic view.' }[ui.artState] ?? null,
      onToggleView: () => {
        ui.viewChosen = true;
        dispatch((s) => S.setView(s, s.view === 'illustrated' ? 'schematic' : 'illustrated'), 'fid:toggle-view');
      },
    }),
  );
  const screen = {
    title: () => P.titlePanel(() => dispatch(S.start, 'heading')),
    briefing: () => P.briefingPanel(session.levels.levels[session.levelIndex], session.levelIndex, () => dispatch(S.beginLevel, 'heading')),
    round: roundScreen,
    levelSummary: () => levelSummary(),
    sessionSummary: () => sessionSummary(),
  }[session.screen];
  app.replaceChildren(screen());
  dialog.open !== session.restartPending && toggleDialog(session.restartPending);

  const focus = ui.focus;
  ui.focus = null;
  let target = null;
  if (focus === 'heading') target = document.getElementById('screen-heading');
  else if (focus === 'feedback') target = document.getElementById('feedback-heading');
  else if (focus?.startsWith('fid:')) target = document.querySelector(`[data-fid="${focus.slice(4)}"]`);
  else if (previous) target = document.querySelector(`[data-fid="${previous}"]`);
  if (target) target.focus();
}

function toggleDialog(open) {
  if (open && !dialog.open) dialog.showModal();
  if (!open && dialog.open) dialog.close();
}

function roundScreen() {
  const round = S.currentRound(session);
  const level = session.levels.levels[session.levelIndex];
  if (round.contentError) return P.contentErrorPanel(round, () => location.reload());
  const p = session.progress[round.id];
  const topo = gradedTopology(round);
  const phase = round.phase;
  const ev = p.lastEvaluation;
  const solved = p.completed;
  const prefall = session.stage === 'prefall';
  const isLast = session.levelIndex === session.levels.levels.length - 1;
  const lastRound = session.roundIndex === level.rounds.length - 1;

  const fallen = round.failure
    ? {
        bridges: new Set(round.failure.bridges ?? []),
        links: new Set(round.topology.links.filter((l) => !topo.links.some((k) => k.id === l.id)).map((l) => l.id)),
      }
    : null;

  // What the board and Ledger show.
  let root = p.answer.root;
  let roles = p.answer.roles;
  let showRoles = phase === 'root' ? 'none' : phase === 'rootPorts' ? 'root' : 'all';
  let wrong = new Set();
  let consequences = null;
  if (prefall) {
    const pre = elect(round.topology);
    root = pre.root;
    roles = pre.roles;
    showRoles = 'all';
  } else if (solved) {
    root = ev.expected.root;
    roles = ev.expected.roles;
    showRoles = 'all';
  } else if (ev && ev.status === 'incorrect') {
    // Mark wrong choices (without their expected roles) until the player changes them.
    for (const w of ev.wrong) {
      if (w.kind === 'root' && p.answer.root === ev.answer.root) wrong.add(w.given);
      if (w.kind === 'rootPort') {
        if (w.given && p.answer.roles[w.given] === ev.answer.roles[w.given]) wrong.add(w.given);
        else if (!w.given) wrong.add(w.bridge);
      }
      if (w.kind === 'port' && p.answer.roles[w.subject] === ev.answer.roles[w.subject]) wrong.add(w.subject);
    }
    if (sameAnswer(ev.answer, { root: p.answer.root, roles: p.answer.roles })) consequences = ev.consequences;
  }

  const canPlay = !prefall && !solved;
  const canCrown = canPlay && (phase === 'root' || phase === 'failure');
  const roleOptions = canPlay && phase !== 'root' ? ROLE_CYCLE[phase].filter(Boolean) : [];
  const onCrown = (id) => dispatch((s) => S.choose(s, { root: id }), `fid:island:${id}`);
  const onRole = (key, role) => dispatch((s) => S.choose(s, { port: key, role }));
  const onCycle = (key) => {
    const cycle = ROLE_CYCLE[phase];
    const now = p.answer.roles[key] ?? null;
    dispatch((s) => S.choose(s, { port: key, role: cycle[(cycle.indexOf(now) + 1) % cycle.length] }), `fid:gate:${key}`);
  };

  const boardTopology = round.failure ? round.topology : topo;
  const board = renderBoard({
    topology: boardTopology,
    fallen,
    root,
    roles,
    showRoles,
    canCrown,
    canSetRoles: canPlay && phase !== 'root',
    lit: solved,
    wrong,
    consequences,
    labels: 'shown',
    view: session.view,
    art,
    onCrown,
    onCycle,
  });
  queueMicrotask(() => playEffects(board, { key: round.id, art: session.view === 'illustrated' ? art : null, lit: solved, roles, prefall, fallen }));

  const ledger = renderLedger({
    topology: prefall ? round.topology : topo,
    root,
    roles,
    showRoles,
    canCrown,
    rootLocked: !!round.locked?.root,
    roleOptions,
    wrong,
    statusText: (key) => (wrong.has(key) ? 'Wrong' : prefall ? 'Before the fall' : ''),
    onCrown,
    onRole,
  });

  let fb = null;
  if (ev && !prefall) {
    const ex = explain(ev, templates, topo);
    const cons = ev.status === 'incorrect' && ev.consequences ? consequenceText(ev.consequences, templates, topo, ev.status) : [];
    fb = { kind: ev.status, heading: ex.heading, text: ex.text, lines: ex.lines, consequences: cons, costs: ex.costs };
  }
  const help = P.helpPanel(round, p.hintTier, p.hintTier >= 3 ? workedSolution(elect(topo), templates, topo, phase) : []);

  const failureNote = round.failure
    ? round.failure.bridges
      ? `${round.failure.bridges.map((id) => round.topology.bridges.find((b) => b.id === id).name).join(', ')} crumbles and falls out of the sky.`
      : `The ${round.failure.links.map((id) => { const l = round.topology.links.find((k) => k.id === id); const n = (b) => round.topology.bridges.find((x) => x.id === b).name; return `${n(l.a.bridge)}–${n(l.b.bridge)}`; }).join(', ')} bridge snaps and falls away.`
    : null;

  const head = h(
    'header',
    { class: 'round-head' },
    h('h2', { id: 'screen-heading', tabindex: -1 }, `Level ${session.levelIndex + 1} · Round ${session.roundIndex + 1}: ${round.title}`),
    prefall
      ? h('div', { class: 'prefall' }, h('p', {}, `Before the fall, this was the elected tree. ${failureNote} The fallen parts are marked "Fallen".`), h('button', { class: 'primary', 'data-fid': 'skip-fall', onClick: () => dispatch(S.skipFall, 'heading') }, 'Continue: rebuild the tree'))
      : h('p', { class: 'task' }, failureNote ? `${failureNote} ${TASK[phase]}` : TASK[phase]),
  );

  const actions = actionBar({
    tier: p.hintTier,
    solved,
    blocked: prefall,
    nextLabel: !lastRound ? 'Next round' : isLast ? 'Session summary' : 'Level summary',
    onHint: () => dispatch((s) => S.openHelp(s, p.hintTier + 1), 'fid:hint'),
    onSolution: () => dispatch((s) => S.openHelp(s, 3), 'fid:solution'),
    onSubmit: () => {
      dispatch(S.submit, 'feedback');
      const e = session.progress[round.id].lastEvaluation;
      if (e) {
        const ex = explain(e, templates, topo);
        announce(`${ex.heading}. ${ex.lines.length ? ex.lines.join(' ') : ex.text}`);
      }
    },
    onNext: () => dispatch(S.next, 'heading'),
    onRestart: () => dispatch(S.requestRestart),
  });

  return h(
    'section',
    { class: 'round' },
    head,
    h(
      'div',
      { class: `play ${ui.mapShown ? '' : 'map-hidden'}` },
      ui.mapShown ? h('div', {
        class: `board-wrap ${session.view === 'illustrated' && art ? 'illustrated' : ''}`,
        // The board is rebuilt on every change; a negative delay from a page-wide clock keeps the clouds
        // where they were instead of jumping back to the start (drift period 160 s, style.css).
        style: `animation-delay: -${((performance.now() / 1000) % 160).toFixed(2)}s`,
      }, board) : null,
      h('div', { class: 'side' }, ledger, help),
    ),
    prefall ? null : P.feedbackPanel(fb),
    actions,
  );
}

function totals(rows) {
  return { completed: rows.filter((r) => r.completed).length, attempts: rows.reduce((a, r) => a + r.attempts, 0), assisted: rows.filter((r) => r.assisted).length };
}

function levelSummary() {
  const level = session.levels.levels[session.levelIndex];
  return P.summaryPanel({
    heading: `Level ${session.levelIndex + 1} complete: ${level.title}`,
    rows: S.summaryRows(session, session.levelIndex),
    totals: null,
    button: h('button', { class: 'primary', 'data-fid': 'continue', onClick: () => dispatch(S.next, 'heading') }, `Continue to Level ${session.levelIndex + 2}`),
  });
}

function sessionSummary() {
  const rows = S.summaryRows(session);
  return P.summaryPanel({
    heading: 'The archipelago holds: session summary',
    rows,
    totals: totals(rows),
    button: h('button', { 'data-fid': 'restart', onClick: () => dispatch(S.requestRestart) }, 'Restart'),
  });
}

document.getElementById('restart-confirm').addEventListener('click', (e) => {
  e.preventDefault();
  dispatch(S.confirmRestart, 'heading');
});
document.getElementById('restart-cancel').addEventListener('click', (e) => {
  e.preventDefault();
  dispatch(S.cancelRestart, 'fid:restart');
});
dialog.addEventListener('cancel', (e) => {
  e.preventDefault();
  dispatch(S.cancelRestart, 'fid:restart');
});

load();
