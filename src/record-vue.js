import { defineComponent, h } from 'vue';

export const icon = name => h('svg', { class: 'ic', 'aria-hidden': 'true' }, [h('use', { href: `#i-${name}` })]);
export const recordAttrs = (kind, row, field) => ({ 'data-change': 'rec', 'data-kind': kind, 'data-row': row, 'data-field': field });

export const RecordField = defineComponent({
  name: 'RecordField',
  props: { kind: { type: String, required: true }, record: { type: Object, required: true },
    field: { type: String, required: true }, label: { type: String, required: true },
    type: { type: String, default: 'text' }, list: { type: String, default: '' },
    multiline: { type: Boolean, default: false } },
  setup(props) {
    return () => h('label', { class: props.multiline ? 'wide' : null }, [props.label,
      props.multiline
        ? h('textarea', { ...recordAttrs(props.kind, props.record.row, props.field),
          disabled: !!props.record.tempId, value: props.record[props.field] ?? '' })
        : h('input', { type: props.type, ...recordAttrs(props.kind, props.record.row, props.field),
          disabled: !!props.record.tempId, value: props.record[props.field] ?? '',
          ...(props.list ? { list: props.list } : {}),
          ...(props.type === 'number' ? { step: 'any', inputmode: 'decimal' } : {}) }),
    ]);
  },
});

export const RecordTools = defineComponent({
  name: 'RecordTools',
  props: { kind: { type: String, required: true }, record: { type: Object, required: true },
    expanded: { type: Boolean, required: true } },
  setup(props) {
    return () => props.record.tempId
      ? h('span', { class: 'qchip' }, [icon('hourglass_empty'), ' waiting to sync'])
      : h('button', { class: 'morebtn', 'data-action': 'toggleCard',
        'data-v': `${props.kind}_${props.record.row}` },
        [props.expanded ? 'Less ' : 'Edit ', icon(props.expanded ? 'keyboard_arrow_up' : 'keyboard_arrow_down')]);
  },
});
