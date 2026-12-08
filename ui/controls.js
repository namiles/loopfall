// Toolbar (map and view toggles) and the round action bar, in the agreed focus order.
import { h } from './dom.js';

export function toolbar({ mapShown, onToggleMap, view, artAvailable, artNote, onToggleView }) {
  return h(
    'div',
    { class: 'toolbar-inner' },
    h('button', { 'data-fid': 'toggle-map', 'aria-pressed': String(mapShown), onClick: onToggleMap }, mapShown ? 'Hide map (Ledger only)' : 'Show map'),
    h(
      'button',
      { 'data-fid': 'toggle-view', 'aria-pressed': String(view === 'illustrated'), disabled: !artAvailable, onClick: onToggleView },
      view === 'illustrated' ? 'Schematic view' : 'Illustrated view',
    ),
    artNote ? h('span', { class: 'muted small' }, artNote) : null,
  );
}

/** Hint → Solution → Submit → Next → Restart. */
export function actionBar({ tier, solved, blocked, onHint, onSolution, onSubmit, onNext, onRestart, nextLabel }) {
  return h(
    'div',
    { class: 'actions', role: 'group', 'aria-label': 'Round actions' },
    h('button', { 'data-fid': 'hint', disabled: solved || blocked || tier >= 2, onClick: onHint }, h('span', { class: 'icon icon-hint', 'aria-hidden': 'true' }), tier === 0 ? 'Hint' : 'Next hint'),
    h('button', { 'data-fid': 'solution', disabled: solved || blocked || tier < 2 || tier >= 3, onClick: onSolution }, 'Worked solution'),
    h('button', { class: 'primary', 'data-fid': 'submit', disabled: solved || blocked, onClick: onSubmit }, 'Submit'),
    h('button', { 'data-fid': 'next', disabled: !solved, onClick: onNext }, nextLabel),
    h('button', { 'data-fid': 'restart', onClick: onRestart }, h('span', { class: 'icon icon-restart', 'aria-hidden': 'true' }), 'Restart'),
  );
}
