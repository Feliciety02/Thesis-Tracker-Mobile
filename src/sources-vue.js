import { createApp, defineComponent, h } from 'vue';
import { icon, recordAttrs, RecordField, RecordTools } from './record-vue.js';

const SourceTable = defineComponent({
  name: 'SourceTable',
  props: { items: { type: Array, required: true }, classes: { type: Array, required: true },
    totals: { type: Array, required: true }, grand: { type: Number, required: true } },
  setup(props) {
    return () => h('div', { class: 'card', style: { marginBottom: '14px', padding: '14px 16px' } }, [
      h('h3', { style: { margin: 0 } }, 'Images per source'),
      h('div', { class: 'tscroll' }, [h('table', { class: 'mtable srctable' }, [
        h('thead', [h('tr', [h('th', 'Source'), h('th', 'Type'),
          ...props.classes.map(([, label]) => h('th', label)), h('th', 'Total')])]),
        h('tbody', props.items.map(item => h('tr', { key: item.tempId || item.row }, [
          h('td', item.link ? h('a', { class: 'btn ghost compact', href: item.link,
            target: '_blank', rel: 'noopener' }, [item.name || 'Source', ' ', icon('open_in_new')]) : item.name || 'Source'),
          h('td', item.type || ''),
          ...props.classes.map(([key]) => h('td', String(+item[key] || 0))),
          h('td', [h('b', String(item.total))]),
        ]))),
        h('tfoot', [h('tr', [h('td', 'Total'), h('td'),
          ...props.totals.map(total => h('td', String(total))), h('td', String(props.grand))])]),
      ])]),
      h('div', { class: 'row', style: { marginTop: '10px' } }, [
        h('button', { class: 'btn', 'data-action': 'copySources' }, [icon('content_copy'), ' Copy table for the paper']),
        h('span', { class: 'small muted' }, 'Paste into Google Docs. It becomes a table.'),
      ]),
    ]);
  },
});

const SourceCard = defineComponent({
  name: 'SourceCard',
  props: { item: { type: Object, required: true }, classes: { type: Array, required: true },
    types: { type: Array, required: true }, expanded: { type: Boolean, required: true } },
  setup(props) {
    return () => {
      const item = props.item;
      return h('div', { class: 'sc', style: { '--c': 'var(--leaf)' } }, [
        h('div', [h('b', item.name || 'Source'),
          h('div', { class: 'small muted' }, [item.type, item.formattedDate, item.license].filter(Boolean).join(' · '))]),
        h('div', { class: 'metrics' }, [
          ...props.classes.filter(([key]) => +item[key]).map(([key, label]) => h('span', { class: 'tagp' }, `${label} ${+item[key]}`)),
          h('span', { class: 'tagp ok' }, `Total ${item.total}`),
        ]),
        item.link ? h('a', { class: 'btn ghost compact', href: item.link, target: '_blank', rel: 'noopener' },
          [icon('link'), ' Open source'])
          : h('span', { class: 'small', style: { color: 'var(--red)' } }, [icon('warning'), ' Add the link or Drive folder']),
        !props.expanded && item.notes ? h('div', { class: 'record-note' }, [
          h('span', { class: 'note-label' }, 'Notes'), h('span', { class: 'note-copy' }, item.notes),
        ]) : null,
        props.expanded ? h('div', { class: 'sc-grid', 'data-record-edit': `sources_${item.row}` }, [
          h(RecordField, { kind: 'sources', record: item, field: 'name', label: 'Name' }),
          h(RecordField, { kind: 'sources', record: item, field: 'link', label: 'Link or Drive folder', type: 'url' }),
          h('label', ['Type', h('select', { ...recordAttrs('sources', item.row, 'type'),
            disabled: !!item.tempId, value: item.type || '' },
          props.types.map(type => h('option', { value: type }, type)))]),
          ...props.classes.map(([key, label]) => h(RecordField, {
            kind: 'sources', record: item, field: key, label, type: 'number', key,
          })),
          h(RecordField, { kind: 'sources', record: item, field: 'license', label: 'License / how to cite' }),
          h(RecordField, { kind: 'sources', record: item, field: 'date', label: 'Date downloaded', type: 'date' }),
          h(RecordField, { kind: 'sources', record: item, field: 'notes', label: 'Notes', multiline: true }),
        ]) : null,
        h('div', { class: 'sc-foot' }, [
          h('span', { class: 'small muted' }, item.by ? `Added by ${item.by}` : ''), h('span', { class: 'sp' }),
          props.expanded ? h('button', { class: 'iconbtn', 'data-action': 'recDel',
            'data-kind': 'sources', 'data-row': item.row, 'aria-label': 'Delete source', title: 'Delete' }, icon('delete')) : null,
          h(RecordTools, { kind: 'sources', record: item, expanded: props.expanded }),
        ]),
      ]);
    };
  },
});

const SourceForm = defineComponent({
  name: 'SourceForm',
  props: { open: { type: Boolean, required: true }, classes: { type: Array, required: true },
    types: { type: Array, required: true }, today: { type: String, required: true } },
  setup(props) {
    return () => h('div', { class: 'addwrap open' }, [
      h('button', { class: ['btn', { ghost: props.open }], style: { width: '100%', marginBottom: '12px' },
        'data-action': 'addRec', 'data-v': 'sources' }, [icon(props.open ? 'close' : 'add'), props.open ? ' Cancel' : ' Add dataset source']),
      props.open ? h('form', { class: 'card recform', 'data-kind': 'sources' }, [
        h('label', { class: 'fl wide' }, ['Source / dataset name', h('input', { type: 'text', name: 'name', required: true,
          placeholder: 'e.g. Banana Leaf Disease Images' })]),
        h('label', { class: 'fl wide' }, ['Link or Drive folder', h('input', { type: 'url', name: 'link', placeholder: 'https://' })]),
        h('label', { class: 'fl' }, ['Type', h('select', { name: 'type' },
          props.types.map(type => h('option', { value: type }, type)))]),
        h('label', { class: 'fl' }, ['Date downloaded', h('input', { type: 'date', name: 'date', value: props.today })]),
        ...props.classes.map(([key, label]) => h('label', { class: 'fl', key }, [
          `${label} images`, h('input', { type: 'number', min: '0', name: key, inputmode: 'numeric', placeholder: '0' }),
        ])),
        h('label', { class: 'fl wide' }, ['License / how to cite', h('input', { type: 'text', name: 'license',
          placeholder: 'e.g. CC BY 4.0 · cite the authors' })]),
        h('label', { class: 'fl wide' }, ['Notes', h('input', { type: 'text', name: 'notes',
          placeholder: 'e.g. which classes were removed and why' })]),
        h('button', { class: 'btn wide', type: 'submit' }, [icon('add'), ' Add dataset source']),
      ]) : null,
    ]);
  },
});

const SourcesScreen = defineComponent({
  name: 'SourcesScreen',
  props: { items: { type: Array, required: true }, classes: { type: Array, required: true },
    types: { type: Array, required: true }, totals: { type: Array, required: true },
    grand: { type: Number, required: true }, today: { type: String, required: true },
    addOpen: { type: Boolean, required: true }, expandedRows: { type: Object, required: true } },
  setup(props) {
    return () => h('div', { class: 'sources-screen' }, [
      h('div', { class: 'row', style: { marginBottom: '12px' } }, [
        h('h2', { style: { margin: 0 } }, 'Dataset sources'), h('div', { class: 'sp' }),
        h('b', `${props.grand} images · ${props.items.length} source${props.items.length === 1 ? '' : 's'}`),
      ]),
      h('p', { class: 'small muted', style: { margin: '-4px 0 12px' } },
        'Every online dataset used, with its link and how many images per class came from it.'),
      props.items.length ? h(SourceTable, { items: props.items, classes: props.classes,
        totals: props.totals, grand: props.grand }) : null,
      h(SourceForm, { open: props.addOpen, classes: props.classes, types: props.types, today: props.today }),
      h('div', { class: 'scards' }, props.items.length
        ? props.items.map(item => h(SourceCard, { item, classes: props.classes, types: props.types,
          expanded: !!props.expandedRows[item.row], key: item.tempId || item.row }))
        : h('div', { class: 'empty', style: { gridColumn: '1/-1' } },
          'No sources yet. Rho: add each online dataset with its link or Drive folder and image counts.')),
    ]);
  },
});

export function mountSources(viewModel) {
  const app = createApp(SourcesScreen, viewModel);
  app.mount('#sourcesScreen');
  return () => app.unmount();
}
