// The Ledger: an accessible table of every island and gate. It supports every action without the map.
import { compareBid, comparePid, formatPid, portKey } from '../engine/bridgeid.js';
import { roleWord } from '../engine/feedback.js';
import { h } from './dom.js';

const SPEED = { '10M': '10 Mb/s', '100M': '100 Mb/s', '1G': '1 Gb/s', '10G': '10 Gb/s' };
// A12/A5 icons (decorative; every role and speed is also written as text).
const ROLE_ICON = { root: 'lantern', designated: 'pennant', blocked: 'portcullis' };
const icon = (name) => (name ? h('span', { class: `icon icon-${name}`, 'aria-hidden': 'true' }) : null);

/**
 * @param o { topology, root, roles, showRoles, canCrown, rootLocked, roleOptions: string[] (empty = not editable),
 *            wrong: Set, statusText(portKey|bridgeId) → string, onCrown(id), onRole(key, role) }
 */
export function renderLedger(o) {
  const bridges = [...o.topology.bridges].sort(compareBid);
  const byId = new Map(bridges.map((b) => [b.id, b]));

  const crown = h(
    'fieldset',
    { class: 'crown-field' },
    h('legend', {}, o.rootLocked ? 'Root (already crowned in this level)' : 'Crown the root'),
    ...bridges.map((b) =>
      h(
        'label',
        { class: 'crown-option' },
        h('input', {
          type: 'radio',
          name: 'crown',
          value: b.id,
          'data-fid': `crown:${b.id}`,
          checked: o.root === b.id,
          disabled: !o.canCrown,
          onChange: () => o.onCrown(b.id),
        }),
        ` ${b.name} `,
        h('span', { class: 'value' }, `${b.priority} · ${b.mac}`),
        o.wrong.has(b.id) ? h('strong', { class: 'wrong-text' }, ' Wrong') : null,
      ),
    ),
  );

  const ports = [];
  for (const l of o.topology.links) {
    for (const [end, far] of [[l.a, l.b], [l.b, l.a]]) {
      ports.push({ bridge: end.bridge, port: end.port, key: portKey(end.bridge, end.port), toward: far.bridge, towardPort: formatPid(far.port), link: l });
    }
  }

  const tbodies = bridges.map((b) => {
    const own = ports.filter((p) => p.bridge === b.id).sort((x, y) => comparePid(x.port, y.port));
    return h(
      'tbody',
      {},
      h(
        'tr',
        { class: `island-row ${o.wrong.has(b.id) ? 'wrong' : ''}` },
        h('th', { scope: 'rowgroup', colspan: 3 }, `${b.name} `, h('span', { class: 'value' }, `${b.priority} · ${b.mac}`), o.root === b.id ? [' · ', icon('crown'), 'Root'] : '', o.wrong.has(b.id) ? h('strong', { class: 'wrong-text' }, ' · Wrong') : null),
      ),
      ...own.map((p) => {
        const role = o.roles[p.key] ?? null;
        const shown = o.showRoles === 'all' ? role : o.showRoles === 'root' && role === 'root' ? 'root' : null;
        const label = `Role for ${b.name} port ${formatPid(p.port)}`;
        const cell = o.roleOptions.length
          ? h(
              'select',
              { 'aria-label': label, 'data-fid': `role:${p.key}`, onChange: (e) => o.onRole(p.key, e.target.value || null) },
              h('option', { value: '', selected: !role }, 'Not set'),
              ...o.roleOptions.map((r) => h('option', { value: r, selected: role === r }, roleWord(r))),
            )
          : h('span', {}, o.showRoles === 'none' ? 'Not decided in this level' : [icon(ROLE_ICON[shown]), roleWord(shown)]);
        const status = o.statusText(p.key);
        return h(
          'tr',
          { class: o.wrong.has(p.key) ? 'wrong' : '' },
          h('th', { scope: 'row', class: 'value' }, formatPid(p.port)),
          h('td', {}, `${byId.get(p.toward).name} `, h('span', { class: 'value' }, p.towardPort), h('br'), h('span', { class: 'value muted' }, icon(`speed-${p.link.speed.toLowerCase()}`), `${SPEED[p.link.speed]} · cost ${p.link.cost}`)),
          h('td', {}, o.roleOptions.length ? icon(ROLE_ICON[role]) : null, cell, status ? h('div', { class: status === 'Wrong' ? 'wrong-text' : 'muted small' }, /hears/.test(status) ? icon('ear') : null, status) : null),
        );
      }),
    );
  });

  const table = h(
    'table',
    { class: 'ledger' },
    h('caption', { id: 'ledger-caption' }, 'Ledger: every island and gate'),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Port'), h('th', { scope: 'col' }, 'Toward · speed · cost'), h('th', { scope: 'col' }, 'Role'))),
    ...tbodies,
  );
  return h('div', { class: 'ledger-wrap' }, crown, h('div', { class: 'table-scroll', role: 'region', 'aria-labelledby': 'ledger-caption', tabindex: 0 }, table));
}
