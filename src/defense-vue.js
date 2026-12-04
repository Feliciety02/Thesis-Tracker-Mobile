import { createApp, defineComponent, h } from 'vue';
import { icon, recordAttrs, RecordField, RecordTools } from './record-vue.js';

const DefenseItem = defineComponent({
  name: 'DefenseItem',
  props: { record: { type: Object, required: true }, owners: { type: Array, required: true },
    expanded: { type: Boolean, required: true } },
  setup(props) {
    return () => {
      const item = props.record;
      return h('div', { class: ['drow', { done: !!item.done }] }, [
        h('input', { type: 'checkbox', ...recordAttrs('defense', item.row, 'done'), checked: !!item.done,
          disabled: !!item.tempId, 'aria-label': 'Done' }),
        h('div', { style: { flex: 1, minWidth: 0 } }, [
          h('div', { class: 'ditem' }, item.item || ''),
          h('div', { class: 'small muted' }, [item.owner || '', item.done && item.doneBy ? [
            ' · ', h('span', { class: 'doneby' }, [icon('check'), ' ', item.doneBy]),
          ] : null]),
          !props.expanded && item.notes ? h('div', { class: 'record-note' }, [
            h('span', { class: 'note-label' }, 'Notes'), h('span', { class: 'note-copy' }, item.notes),
          ]) : null,
          props.expanded ? [
            h('div', { class: 'sc-grid', style: { marginTop: '8px' }, 'data-record-edit': `defense_${item.row}` }, [
              h(RecordField, { kind: 'defense', record: item, field: 'item', label: 'Item' }),
              h('label', ['Owner', h('select', { ...recordAttrs('defense', item.row, 'owner'), disabled: !!item.tempId,
                value: item.owner || '' }, props.owners.map(owner => h('option', { value: owner }, owner)))]),
              h(RecordField, { kind: 'defense', record: item, field: 'notes', label: 'Notes', multiline: true }),
            ]),
            h('div', { class: 'row', style: { marginTop: '8px' } }, [h('button', {
              class: 'btn ghost', style: { color: 'var(--red)' }, 'data-action': 'recDel',
              'data-kind': 'defense', 'data-row': item.row,
            }, [icon('delete'), ' Delete'])]),
          ] : null,
        ]),
        h(RecordTools, { kind: 'defense', record: item, expanded: props.expanded }),
      ]);
    };
  },
});

const DefenseScreen = defineComponent({
  name: 'DefenseScreen',
  props: { items: { type: Array, required: true }, owners: { type: Array, required: true },
    currentUser: { type: String, required: true }, expandedRows: { type: Object, required: true },
    addOpen: { type: Boolean, required: true }, defenseDate: { type: String, default: '' },
    daysLeft: { type: Number, default: null }, done: { type: Number, required: true },
    percent: { type: Number, required: true } },
  setup(props) {
    return () => h('div', { class: 'defense-screen' }, [
      h('div', { class: 'stats', style: { gridTemplateColumns: 'repeat(2,minmax(0,1fr))', marginBottom: '14px' } }, [
        h('div', { class: 'stat hot' }, [h('div', { class: 'k' }, 'Final defense'),
          h('div', { class: 'v', style: { fontSize: '22px' } }, props.defenseDate
            ? props.daysLeft > 0 ? `${props.daysLeft} days left` : props.daysLeft === 0 ? 'Today' : ['Done ', icon('school')]
            : 'Set the date'),
          h('input', { type: 'date', 'data-change': 'setting', 'data-field': 'defenseDate',
            value: props.defenseDate, 'aria-label': 'Final defense date' })]),
        h('div', { class: 'stat' }, [h('div', { class: 'k' }, 'Checklist'),
          h('div', { class: 'v' }, [String(props.done), h('span', { class: 'muted', style: { fontSize: '16px' } }, ` / ${props.items.length}`)]),
          h('div', { class: 'bar', style: { margin: '8px 0 0' } }, [h('i', { style: { width: `${props.percent}%` } })])]),
      ]),
      h('div', { class: 'addwrap open' }, [
        h('button', { class: ['btn', { ghost: props.addOpen }], style: { width: '100%', marginBottom: '12px' },
          'data-action': 'addRec', 'data-v': 'defense' }, [icon(props.addOpen ? 'close' : 'add'), props.addOpen ? ' Cancel' : ' Add item']),
        props.addOpen ? h('form', { class: 'card recform', 'data-kind': 'defense' }, [
          h('label', { class: 'fl wide' }, ['Item', h('input', { type: 'text', name: 'item', required: true,
            placeholder: 'e.g. Print 4 copies of the manuscript' })]),
          h('label', { class: 'fl' }, ['Owner', h('select', { name: 'owner', value: props.currentUser },
            props.owners.map(owner => h('option', { value: owner }, owner)))]),
          h('button', { class: 'btn wide', type: 'submit' }, [icon('add'), ' Add item']),
        ]) : null,
      ]),
      props.items.length ? props.items.map(item => h(DefenseItem, {
        record: item, owners: props.owners, expanded: !!props.expandedRows[item.row], key: item.tempId || item.row,
      })) : h('div', { class: 'empty' }, 'No checklist items yet.'),
    ]);
  },
});

export function mountDefense(viewModel) {
  const app = createApp(DefenseScreen, viewModel);
  app.mount('#defenseScreen');
  return () => app.unmount();
}
