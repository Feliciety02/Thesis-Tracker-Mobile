import { createApp, defineComponent, h } from 'vue';
import { icon, recordAttrs, RecordField, RecordTools } from './record-vue.js';

const note = (label, value) => String(value || '').trim() ? h('div', { class: 'record-note' }, [
  h('span', { class: 'note-label' }, label), h('span', { class: 'note-copy' }, value),
]) : null;

const ConsultationCard = defineComponent({
  name: 'ConsultationCard',
  props: { item: { type: Object, required: true }, expanded: { type: Boolean, required: true } },
  setup(props) {
    return () => {
      const item = props.item, done = item.status === 'Done';
      return h('div', { class: ['sc', { sub: done }], style: { '--c': 'var(---leaf)' } }, [
        h('div', { class: 'sc-top' }, [h('b', item.with || '—'),
          h('span', { class: 'small muted' }, item.formattedDate), h('span', { class: 'sp' }),
          h('button', { class: ['tagp', done ? 'ok' : 'warn'], style: { border: 0, cursor: 'pointer' },
            'data-action': 'recSet', 'data-kind': 'consults', 'data-row': item.row,
            'data-field': 'status', 'data-v': done ? 'Open' : 'Done', disabled: !!item.tempId },
          done ? [icon('check'), ' Done'] : 'Open')]),
        h('div', { class: 'sc-sum', style: { cursor: 'default' } }, [
          h('div', { class: 'ttl' }, item.topic || 'Consultation'),
          !props.expanded ? [note('Feedback', item.feedback), note('What we did', item.action)] : null,
        ]),
        props.expanded ? h('div', { class: 'sc-grid', 'data-record-edit': `consults_${item.row}` }, [
          h(RecordField, { kind: 'consults', record: item, field: 'with', label: 'With', list: 'peopleList' }),
          h(RecordField, { kind: 'consults', record: item, field: 'date', label: 'Date', type: 'date' }),
          h(RecordField, { kind: 'consults', record: item, field: 'topic', label: 'Topic' }),
          h('span'),
          h(RecordField, { kind: 'consults', record: item, field: 'feedback', label: 'Feedback', multiline: true }),
          h(RecordField, { kind: 'consults', record: item, field: 'action', label: 'What we did', multiline: true }),
        ]) : null,
        h('div', { class: 'sc-foot' }, [
          h('label', { class: 'ck' }, [h('input', { type: 'checkbox', ...recordAttrs('consults', item.row, 'signed'),
            checked: !!item.signed, disabled: !!item.tempId }), 'Signed']),
          h('span', { class: 'sp' }),
          props.expanded ? h('button', { class: 'iconbtn', 'data-action': 'recDel',
            'data-kind': 'consults', 'data-row': item.row, 'aria-label': 'Delete', title: 'Delete' }, icon('delete')) : null,
          h(RecordTools, { kind: 'consults', record: item, expanded: props.expanded }),
        ]),
      ]);
    };
  },
});

const ConsultationForm = defineComponent({
  name: 'ConsultationForm',
  props: { open: { type: Boolean, required: true }, today: { type: String, required: true },
    adviser: { type: String, required: true } },
  setup(props) {
    return () => h('div', { class: 'addwrap open' }, [
      h('button', { class: ['btn', { ghost: props.open }], style: { width: '100%', marginBottom: '12px' },
        'data-action': 'addRec', 'data-v': 'consults' }, [icon(props.open ? 'close' : 'add'),
        props.open ? ' Cancel' : ' Add consultation']),
      props.open ? h('form', { class: 'card recform', 'data-kind': 'consults' }, [
        h('label', { class: 'fl' }, ['Date', h('input', { type: 'date', name: 'date', value: props.today })]),
        h('label', { class: 'fl' }, ['With', h('input', { type: 'text', name: 'with', list: 'peopleList', value: props.adviser })]),
        h('label', { class: 'fl wide' }, ['Topic', h('input', { type: 'text', name: 'topic',
          placeholder: 'e.g. Objectives, Chapter 3', required: true })]),
        h('label', { class: 'fl wide' }, ['Feedback', h('textarea', { name: 'feedback', placeholder: 'What did they say?' })]),
        h('label', { class: 'fl wide' }, ['What we did', h('textarea', { name: 'action',
          placeholder: 'Fill in later if not done yet' })]),
        h('button', { class: 'btn wide', type: 'submit' }, [icon('add'), ' Add consultation']),
      ]) : null,
    ]);
  },
});

const ConsultationsScreen = defineComponent({
  name: 'ConsultationsScreen',
  props: { items: { type: Array, required: true }, people: { type: Array, required: true },
    adviser: { type: String, required: true }, today: { type: String, required: true },
    openCount: { type: Number, required: true }, addOpen: { type: Boolean, required: true },
    expandedRows: { type: Object, required: true } },
  setup(props) {
    return () => h('div', { class: 'consultations-screen' }, [
      h('div', { class: 'row', style: { marginBottom: '12px' } }, [h('h2', { style: { margin: 0 } }, 'Consultations'),
        h('div', { class: 'sp' }), h('b', `${props.items.length} logged · ${props.openCount} open`)]),
      h('datalist', { id: 'peopleList' }, props.people.map(person => h('option', { value: person }))),
      h(ConsultationForm, { open: props.addOpen, today: props.today, adviser: props.adviser }),
      h('div', { class: 'scards' }, props.items.length
        ? props.items.map(item => h(ConsultationCard, { item, expanded: !!props.expandedRows[item.row],
          key: item.tempId || item.row }))
        : h('div', { class: 'empty', style: { gridColumn: '1/-1' } },
          'No consultations yet. Log each meeting with your adviser or panel here.')),
    ]);
  },
});

export function mountConsultations(viewModel) {
  const app = createApp(ConsultationsScreen, viewModel);
  app.mount('#consultationsScreen');
  return () => app.unmount();
}
