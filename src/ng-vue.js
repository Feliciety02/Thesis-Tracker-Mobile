import { defineComponent, h } from 'vue';
import { icon, recordAttrs, RecordField, RecordTools } from './record-vue.js';

const NgItem = defineComponent({
  name: 'NgItem',
  props: { item: { type: Object, required: true } },
  setup(props) {
    return () => {
      const item = props.item;
      return h('div', { class: ['drow', { done: !!item.done }] }, [
        h('input', { type: 'checkbox', ...recordAttrs('ng', item.row, 'done'),
          checked: !!item.done, disabled: !!item.tempId, 'aria-label': 'Done' }),
        h('div', { style: { flex: 1, minWidth: 0 } }, [
          h('div', { class: 'ditem' }, item.item || ''),
          h('div', { class: 'small muted' }, [
            h('span', { class: 'who', style: { '--c': item.color } }, [h('i'), item.who || 'Team']),
            item.done && item.doneBy ? [' · ', h('span', { class: 'doneby' }, [icon('check'), ' ', item.doneBy])] : null,
          ]),
          !item.expanded && item.notes ? h('div', { class: 'record-note' }, [
            h('span', { class: 'note-label' }, 'Notes'), h('span', { class: 'note-copy' }, item.notes),
          ]) : null,
          item.expanded ? h('div', { class: 'sc-grid', style: { marginTop: '8px' },
            'data-record-edit': `ng_${item.row}` }, [h(RecordField, {
              kind: 'ng', record: item, field: 'notes', label: 'Notes', multiline: true,
            })]) : null,
        ]),
        h(RecordTools, { kind: 'ng', record: item, expanded: !!item.expanded }),
      ]);
    };
  },
});

export const NgChecklist = defineComponent({
  name: 'NgChecklist',
  props: { sections: { type: Array, required: true }, done: { type: Number, required: true },
    total: { type: Number, required: true }, percent: { type: Number, required: true },
    adviser: { type: String, required: true }, filter: { type: String, required: true } },
  setup(props) {
    const filters = [['All', 'All'], ['Todo', 'To do'], ['Mine', 'Mine + team']];
    return () => h('div', { class: 'ng-checklist' }, [
      h('div', { class: 'card revsum' }, [
        h('div', { class: 'row', style: { alignItems: 'baseline', gap: '8px' } }, [
          h('b', { class: 'big' }, `${props.done} of ${props.total}`), h('span', { class: 'muted' }, 'done'),
        ]),
        h('div', { class: 'bar', style: { margin: '10px 0 8px' } },
          [h('i', { style: { width: `${props.percent}%` } })]),
        h('div', { class: 'small muted' },
          `NG & Grade Processing · Thesis and Capstone Project 1 · Adviser: ${props.adviser}`),
      ]),
      h('div', { class: 'row filters' }, [h('div', { class: 'chips' }, filters.map(([key, label]) =>
        h('button', { class: ['chip', { on: props.filter === key }], 'data-action': 'ngFilter',
          'data-v': key, key }, label)))]),
      props.sections.length ? props.sections.map(section => [
        h('div', { class: 'ngsec', key: section.key }, [
          h('h3', section.title), section.description ? h('p', { class: 'small muted' }, section.description) : null,
        ]),
        ...section.items.map(item => h(NgItem, { item, key: item.tempId || item.row })),
      ]) : h('div', { class: 'empty' }, props.total
        ? 'Nothing to show for this filter.' : 'Run setupTracker in the sheet to add the checklist.'),
    ]);
  },
});

