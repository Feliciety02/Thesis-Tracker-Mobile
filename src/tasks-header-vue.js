import { createApp, defineComponent, h } from 'vue';
import { icon } from './record-vue.js';

const TaskHeader = defineComponent({
  name: 'TaskHeader',
  props: { members: { type: Array, required: true }, member: { type: String, required: true },
    status: { type: String, required: true }, query: { type: String, required: true },
    addOpen: { type: Boolean, required: true }, lists: { type: Object, required: true },
    defaultMember: { type: String, required: true } },
  setup(props) {
    return () => h('div', { class: 'tasks-header' }, [
      h('div', { class: 'row', style: { marginBottom: '14px' } }, [
        h('h2', { style: { margin: 0 } }, 'Tasks'), h('div', { class: 'sp' }),
        h('span', { class: 'searchwrap' }, [
          h('input', { type: 'search', id: 'q', placeholder: 'Search tasks', value: props.query,
            style: { width: '220px' }, 'aria-label': 'Search tasks' }),
          h('button', { type: 'button', class: 'clr', id: 'qClear', 'data-action': 'clearSearch',
            'aria-label': 'Clear search', hidden: !props.query }, icon('close')),
        ]),
      ]),
      h('div', { class: ['addwrap', { open: props.addOpen }] }, [
        h('button', { class: ['btn', 'addtoggle', { ghost: props.addOpen }], 'data-action': 'toggleAddTask' },
          [icon(props.addOpen ? 'close' : 'add'), props.addOpen ? ' Cancel' : ' Add task']),
        h('form', { class: 'add card', id: 'addForm', style: { padding: '12px' } }, [
          h('label', { class: 'fl wide' }, ['Task', h('input', { type: 'text', name: 'task',
            placeholder: 'What needs doing?', enterkeyhint: 'next', required: true })]),
          h('label', { class: 'fl' }, ['For', h('select', { name: 'tab', value: props.defaultMember },
            props.members.map(person => h('option', { value: person.tab, key: person.tab }, person.tab)))]),
          h('label', { class: 'fl' }, ['Due', h('input', { type: 'date', name: 'due' })]),
          h('label', { class: 'fl' }, ['Category', h('select', { name: 'category', value: 'DA RCPC' },
            props.lists.categories.map(category => h('option', { value: category, key: category }, category)))]),
          h('label', { class: 'fl' }, ['Priority', h('select', { name: 'priority', value: 'Medium' },
            props.lists.priorities.map(priority => h('option', { value: priority, key: priority }, priority)))]),
          h('button', { class: 'btn wide', type: 'submit' }, [icon('add'), ' Add task']),
        ]),
      ]),
      h('div', { class: 'row filters taskfilters' }, [
        h('div', { class: 'chips' }, [
          h('button', { class: ['chip', { on: props.member === 'All' }],
            'data-action': 'member', 'data-v': 'All' }, 'Everyone'),
          ...props.members.map(person => h('button', { class: ['chip', { on: props.member === person.tab }],
            style: { '--c': person.color }, 'data-action': 'member', 'data-v': person.tab, key: person.tab },
          [h('span', { class: 'dot' }), person.tab])),
        ]),
        h('select', { class: 'ownsel', 'data-change': 'taskStatus', 'aria-label': 'Which tasks', value: props.status },
          [['Open', 'Open'], ['Done', 'Done'], ['All', 'All tasks']].map(([key, label]) =>
            h('option', { value: key, key }, label))),
      ]),
    ]);
  },
});

export function mountTasksHeader(viewModel) {
  const app = createApp(TaskHeader, viewModel);
  app.mount('#tasksHeader');
  return () => app.unmount();
}
