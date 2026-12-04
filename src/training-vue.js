import { createApp, defineComponent, h } from 'vue';
import { icon, RecordField, RecordTools } from './record-vue.js';

const shown = value => value === '' || value == null ? '—' : String(value);

const BestRuns = defineComponent({
  name: 'BestRuns',
  props: { items: { type: Array, required: true }, metrics: { type: Array, required: true } },
  setup(props) {
    return () => h('div', { class: 'card', style: { marginBottom: '14px', padding: '14px 16px' } }, [
      h('h3', { style: { margin: 0 } }, 'Best run per model'),
      h('div', { class: 'tscroll' }, [h('table', { class: 'mtable' }, [
        h('thead', [h('tr', [h('th', 'Model'), h('th', 'Run'),
          ...props.metrics.map(([, label, unit]) => h('th', label + (unit.trim() === '%' ? ' %' : unit)))])]),
        h('tbody', props.items.map(item => h('tr', { key: item.model || item.row }, [
          h('td', [h('b', item.model || '—')]), h('td', item.run || ''),
          ...props.metrics.map(([key]) => h('td', shown(item[key]))),
        ]))),
      ])]),
      h('div', { class: 'bestcards' }, props.items.map(item => h('div', { class: 'bc', key: item.model || item.row }, [
        h('b', item.model || '—'), h('span', { class: 'small muted' }, ` · ${item.run || ''}`),
        h('dl', props.metrics.map(([key, label, unit]) => h('div', { key }, [h('dt', label),
          h('dd', shown(item[key]) + (shown(item[key]) === '—' ? '' : unit.trim() === '%' ? '%' : unit))]))),
      ]))),
      h('div', { class: 'row', style: { marginTop: '10px' } }, [
        h('button', { class: 'btn', 'data-action': 'copyCompare' }, [icon('content_copy'), ' Copy table for Chapter 4']),
        h('span', { class: 'small muted' }, 'Paste into Google Docs. It becomes a table.'),
      ]),
    ]);
  },
});

const TrainingForm = defineComponent({
  name: 'TrainingForm',
  props: { open: { type: Boolean, required: true }, today: { type: String, required: true },
    metrics: { type: Array, required: true } },
  setup(props) {
    return () => h('div', { class: 'addwrap open' }, [
      h('button', { class: ['btn', { ghost: props.open }], style: { width: '100%', marginBottom: '12px' },
        'data-action': 'addRec', 'data-v': 'training' }, [icon(props.open ? 'close' : 'add'),
        props.open ? ' Cancel' : ' Add training run']),
      props.open ? h('form', { class: 'card recform', 'data-kind': 'training' }, [
        h('label', { class: 'fl' }, ['Date', h('input', { type: 'date', name: 'date', value: props.today })]),
        h('label', { class: 'fl wide' }, ['Model', h('input', { type: 'text', name: 'model', list: 'modelList',
          placeholder: 'Baseline or Enhanced EfficientNetB0', required: true })]),
        h('label', { class: 'fl' }, ['Run name', h('input', { type: 'text', name: 'run', placeholder: 'e.g. coord-attn-2' })]),
        h('label', { class: 'fl' }, ['Dataset / split', h('input', { type: 'text', name: 'dataset', placeholder: 'e.g. 80/20' })]),
        h('label', { class: 'fl' }, ['Epochs', h('input', { type: 'number', name: 'epochs', min: '0', inputmode: 'numeric' })]),
        ...props.metrics.map(([key, label, unit]) => h('label', { class: 'fl', key }, [
          `${label} (${unit.trim()})`, h('input', { type: 'number', step: 'any', min: '0', name: key, inputmode: 'decimal' }),
        ])),
        h('label', { class: 'fl wide' }, ['Notes', h('input', { type: 'text', name: 'notes',
          placeholder: 'What changed in this run?' })]),
        h('button', { class: 'btn wide', type: 'submit' }, [icon('add'), ' Add training run']),
      ]) : null,
    ]);
  },
});

const TrainingCard = defineComponent({
  name: 'TrainingCard',
  props: { item: { type: Object, required: true }, metrics: { type: Array, required: true },
    expanded: { type: Boolean, required: true } },
  setup(props) {
    return () => {
      const item = props.item;
      return h('div', { class: 'sc', style: { '--c': 'var(--brand)' } }, [
        h('div', [h('b', item.model || 'Model'),
          h('div', { class: 'small muted' }, [item.run, item.formattedDate, item.dataset].filter(Boolean).join(' · '))]),
        h('div', { class: 'metrics' }, [
          ...props.metrics.filter(([key]) => item[key] !== '' && item[key] != null).map(([key, label, unit]) =>
            h('span', { class: 'tagp', key }, `${label} ${item[key]}${unit}`)),
          item.epochs ? h('span', { class: 'tagp' }, `${item.epochs} epochs`) : null,
        ]),
        !props.expanded && item.notes ? h('div', { class: 'record-note' }, [
          h('span', { class: 'note-label' }, 'Notes'), h('span', { class: 'note-copy' }, item.notes),
        ]) : null,
        props.expanded ? h('div', { class: 'sc-grid', 'data-record-edit': `training_${item.row}` }, [
          h(RecordField, { kind: 'training', record: item, field: 'model', label: 'Model', list: 'modelList' }),
          h(RecordField, { kind: 'training', record: item, field: 'run', label: 'Run name' }),
          h(RecordField, { kind: 'training', record: item, field: 'date', label: 'Date', type: 'date' }),
          h(RecordField, { kind: 'training', record: item, field: 'dataset', label: 'Dataset / split' }),
          h(RecordField, { kind: 'training', record: item, field: 'epochs', label: 'Epochs', type: 'number' }),
          ...props.metrics.map(([key, label, unit]) => h(RecordField, { kind: 'training', record: item,
            field: key, label: `${label} (${unit.trim()})`, type: 'number', key })),
          h(RecordField, { kind: 'training', record: item, field: 'notes', label: 'Notes', multiline: true }),
        ]) : null,
        h('div', { class: 'sc-foot' }, [
          h('span', { class: 'small muted' }, item.by ? `Added by ${item.by}` : ''), h('span', { class: 'sp' }),
          props.expanded ? h('button', { class: 'iconbtn', 'data-action': 'recDel', 'data-kind': 'training',
            'data-row': item.row, 'aria-label': 'Delete run', title: 'Delete' }, icon('delete')) : null,
          h(RecordTools, { kind: 'training', record: item, expanded: props.expanded }),
        ]),
      ]);
    };
  },
});

const TrainingScreen = defineComponent({
  name: 'TrainingScreen',
  props: { items: { type: Array, required: true }, best: { type: Array, required: true },
    metrics: { type: Array, required: true }, models: { type: Array, required: true },
    today: { type: String, required: true }, addOpen: { type: Boolean, required: true },
    expandedRows: { type: Object, required: true } },
  setup(props) {
    return () => h('div', { class: 'training-screen' }, [
      h('h2', { style: { margin: '0 0 12px' } }, 'Training runs'),
      h('datalist', { id: 'modelList' }, props.models.map(model => h('option', { value: model }))),
      props.best.length ? h(BestRuns, { items: props.best, metrics: props.metrics }) : null,
      h(TrainingForm, { open: props.addOpen, today: props.today, metrics: props.metrics }),
      h('div', { class: 'scards' }, props.items.length
        ? props.items.map(item => h(TrainingCard, { item, metrics: props.metrics,
          expanded: !!props.expandedRows[item.row], key: item.tempId || item.row }))
        : h('div', { class: 'empty', style: { gridColumn: '1/-1' } },
          'No runs yet. Add each training run here, baseline and enhanced, so Chapter 4 can compare them.')),
    ]);
  },
});

export function mountTraining(viewModel) {
  const app = createApp(TrainingScreen, viewModel);
  app.mount('#trainingScreen');
  return () => app.unmount();
}
