// Briefing, feedback, help, summaries and error panels.
import { h } from './dom.js';

export function titlePanel(onStart) {
  return h(
    'section',
    { class: 'panel title-panel' },
    h('h2', { id: 'screen-heading', tabindex: -1 }, 'The Warden of the Sky Archipelago'),
    h('p', {}, 'Crown the root island and raise the right bridge gates so that every island has exactly one way home. Any loop you leave open turns into a storm.'),
    h('p', {}, 'Four levels, two rounds each. There is no timer, no score and no penalty for retrying or using hints.'),
    h('button', { class: 'primary', 'data-fid': 'start', onClick: onStart }, 'Start'),
  );
}

export function briefingPanel(level, index, onBegin) {
  return h(
    'section',
    { class: 'panel briefing' },
    h('h2', { id: 'screen-heading', tabindex: -1 }, `Level ${index + 1}: ${level.title}`),
    ...level.briefing.text.map((p) => h('p', {}, p)),
    h('div', { class: 'example' }, h('h3', {}, 'Worked example'), h('p', {}, level.briefing.example.text)),
    h('button', { class: 'primary', 'data-fid': 'begin', onClick: onBegin }, `Begin Level ${index + 1}`),
  );
}

export function feedbackPanel(fb) {
  if (!fb) return h('section', { class: 'feedback empty', 'aria-labelledby': 'feedback-heading' }, h('h2', { id: 'feedback-heading', class: 'visually-hidden', tabindex: -1 }, 'Feedback'), h('p', { class: 'muted' }, 'Make your choices, then press Submit.'));
  return h(
    'section',
    { class: `feedback ${fb.kind}`, 'aria-labelledby': 'feedback-heading' },
    h('h2', { id: 'feedback-heading', tabindex: -1 }, fb.heading),
    fb.lines.length ? h('ul', { class: 'steps' }, ...fb.lines.map((l) => h('li', {}, l))) : h('p', {}, fb.text),
    fb.consequences.length ? h('ul', { class: 'consequences' }, ...fb.consequences.map((c) => h('li', {}, c))) : null,
    fb.costs ? h('p', { class: 'value' }, fb.costs) : null,
  );
}

export function helpPanel(round, tier, solution) {
  if (tier === 0) return null;
  return h(
    'aside',
    { class: 'help', 'aria-labelledby': 'help-heading' },
    h('h3', { id: 'help-heading' }, 'Help (recorded as assistance)'),
    h('p', {}, round.hints[0]),
    tier >= 2 ? h('p', {}, round.hints[1]) : null,
    tier >= 3 ? h('div', {}, h('h4', {}, 'Worked solution'), h('ol', { class: 'steps' }, ...solution.map((s) => h('li', {}, s)))) : null,
  );
}

export function summaryPanel({ heading, rows, totals, button }) {
  return h(
    'section',
    { class: 'panel summary' },
    h('h2', { id: 'screen-heading', tabindex: -1 }, heading),
    h(
      'table',
      {},
      h('caption', {}, 'Completed rounds, valid attempts and assistance are counted separately.'),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Round'), h('th', { scope: 'col' }, 'Completed'), h('th', { scope: 'col' }, 'Valid attempts'), h('th', { scope: 'col' }, 'Assistance used'))),
      h(
        'tbody',
        {},
        ...rows.map((r) => h('tr', {}, h('th', { scope: 'row' }, `${r.id.replace('L', 'Level ').replace('-R', ', Round ')}: ${r.title}`), h('td', {}, r.completed ? 'Yes' : 'No'), h('td', {}, String(r.attempts)), h('td', {}, r.assisted ? 'Yes' : 'No'))),
      ),
      totals
        ? h('tfoot', {}, h('tr', {}, h('th', { scope: 'row' }, 'Totals'), h('td', {}, `${totals.completed} of ${rows.length}`), h('td', {}, String(totals.attempts)), h('td', {}, `${totals.assisted} rounds`)))
        : null,
    ),
    button,
  );
}

export function contentErrorPanel(round, onRetry) {
  return h(
    'section',
    { class: 'panel error', role: 'alert' },
    h('h2', { id: 'screen-heading', tabindex: -1 }, `Round ${round.id} (${round.title}) is unavailable`),
    h('p', {}, "This round's data failed its checks, so it cannot be graded and nothing is counted. This is an authoring error, not a mistake of yours."),
    h('ul', {}, ...round.contentError.map((e) => h('li', {}, `${e.rule}: ${e.detail}`))),
    h('button', { onClick: onRetry }, 'Retry loading'),
  );
}

export function loadErrorPanel(message, onRetry) {
  return h(
    'section',
    { class: 'panel error', role: 'alert' },
    h('h2', { id: 'screen-heading', tabindex: -1 }, 'The game could not load'),
    h('p', {}, message),
    h('button', { onClick: onRetry }, 'Retry loading'),
  );
}
