import { defineComponent, h } from 'vue';
import { icon } from './record-vue.js';

const RevisionItem = defineComponent({
  name: 'RevisionItem',
  props: { item: { type: Object, required: true }, selecting: { type: Boolean, required: true },
    selected: { type: Boolean, required: true } },
  setup(props) {
    return () => {
      const item = props.item;
      return h('div', { class: ['ritem', item.status, { sel: props.selecting }] }, [
        props.selecting ? h('input', { type: 'checkbox', class: 'pick', 'data-change': 'revsel',
          'data-row': item.row, checked: props.selected, 'aria-label': 'Select item' }) : null,
        h('div', { class: 'rbody' }, [
          h('div', { class: item.warn ? 'warn' : null }, [item.warn ? [icon('warning'), ' '] : null, item.comment]),
          h('div', { class: 'small muted' }, [item.section, ' · ',
            h('span', { class: 'own', style: { color: item.color } }, item.owner),
            item.status === 'C' && item.doneBy ? [' · ', h('span', { class: 'doneby' },
              [icon('check'), ' ', item.doneBy])] : null,
          ]),
          item.notes ? h('div', { class: 'record-note' }, [h('span', { class: 'note-label' }, 'Notes'),
            h('span', { class: 'note-copy' }, item.notes)]) : null,
          h('div', { class: 'seg rseg', role: 'group', 'aria-label': 'Status' },
            [['C', 'Complied'], ['NC', 'Not yet'], ['NA', 'N/A']].map(([status, label]) =>
              h('button', { class: [status, { on: item.status === status }], 'data-action': 'rev',
                'data-row': item.row, 'data-v': status, 'aria-pressed': item.status === status, key: status },
              status === 'C' ? [icon('check'), ' ', label] : label))),
          item.status === 'C' ? h('div', { class: 'rmore2', 'data-record-edit': `revision_${item.row}` }, [
            h('label', { class: 'pgl' }, ['Page no.', h('input', { type: 'text', inputmode: 'numeric',
              placeholder: 'e.g. 12', value: item.page || '', 'data-change': 'rev',
              'data-row': item.row, 'data-field': 'page' })]),
            h('label', { class: 'ck' }, [h('input', { type: 'checkbox', checked: !!item.signed,
              'data-change': 'rev', 'data-row': item.row, 'data-field': 'signed' }), 'Signed by adviser']),
          ]) : null,
        ]),
      ]);
    };
  },
});

export const RevisionList = defineComponent({
  name: 'RevisionList',
  props: { summary: { type: Object, required: true }, filters: { type: Array, required: true },
    owners: { type: Array, required: true }, owner: { type: String, required: true },
    status: { type: String, required: true }, groups: { type: Array, required: true },
    selecting: { type: Boolean, required: true }, selectedRows: { type: Object, required: true },
    selectedCount: { type: Number, required: true }, filteredCount: { type: Number, required: true } },
  setup(props) {
    return () => h('div', { class: 'revision-list' }, [
      h('div', { class: 'card revsum' }, [
        h('div', { class: 'row', style: { alignItems: 'baseline', gap: '8px' } }, [
          h('b', { class: 'big' }, `${props.summary.done} of ${props.summary.total}`),
          h('span', { class: 'muted' }, 'complied'), h('span', { class: 'sp' }),
          props.summary.ready ? h('span', { class: 'tagp ok' }, [icon('check_circle'), ' Ready for endorsement']) : null,
        ]),
        h('div', { class: 'bar', style: { margin: '10px 0 8px' } },
          [h('i', { style: { width: `${props.summary.percent}%` } })]),
        h('div', { class: 'small muted' },
          `${props.summary.withPage} with page no. · ${props.summary.signed} signed by adviser · To do: ${props.summary.openBy}`),
      ]),
      h('div', { class: 'row filters revfilters' }, [
        h('div', { class: 'chips' }, props.filters.map(filter => h('button', {
          class: ['chip', { on: props.status === filter.key }], 'data-action': 'revStatus',
          'data-v': filter.key, key: filter.key,
        }, `${filter.label} ${filter.count}`))),
        h('select', { class: 'ownsel', 'data-change': 'revOwnerSel', 'aria-label': 'Whose items', value: props.owner },
          props.owners.map(option => h('option', { value: option.key, key: option.key }, option.label))),
        h('button', { class: 'btn text', 'data-action': 'revSelecting' }, props.selecting ? 'Cancel' : 'Select'),
      ]),
      props.selecting ? h('div', { class: 'bulk' }, [
        h('b', `${props.selectedCount} selected`), h('span', { class: 'sp' }),
        props.selectedCount ? [
          h('button', { class: 'btn', 'data-action': 'revBulk', 'data-v': 'C' }, [icon('check'), ' Complied (by me)']),
          h('button', { class: 'btn ghost', 'data-action': 'revBulk', 'data-v': 'NC' }, 'Not yet'),
        ] : null,
        h('button', { class: 'btn ghost', 'data-action': 'revSelAll' }, `All ${props.filteredCount}`),
        h('button', { class: 'btn ghost', 'data-action': 'revSelecting' }, 'Done'),
      ]) : null,
      props.groups.length ? props.groups.map(group => h('div', { class: 'rgroup', key: group.key }, [
        h('div', { class: 'rhead' }, [h('span', { class: 'rnum' }, group.item),
          h('h3', { style: { margin: 0 } }, group.title)]),
        ...group.rows.map(item => h(RevisionItem, { item, selecting: props.selecting,
          selected: !!props.selectedRows[item.row], key: item.row })),
      ])) : h('div', { class: 'empty' }, props.status === 'NC'
        ? 'Nothing left to do here.' : 'No items match these filters.'),
    ]);
  },
});

