import { createApp, defineComponent, h } from 'vue';
import { icon } from './record-vue.js';
import { NgChecklist } from './ng-vue.js';
import { RevisionList } from './revisions-vue.js';

const PanelScreen = defineComponent({
  name: 'PanelScreen',
  props: { tab: { type: String, required: true }, ng: { type: Object, default: null },
    revisions: { type: Object, default: null } },
  setup(props) {
    return () => h('div', { class: 'panel-screen' }, [
      h('div', { class: 'ptitle' }, [h('h2', 'Panel'),
        h('div', { class: 'seg2', role: 'tablist' }, [['rev', 'Revisions'], ['ng', 'NG checklist']].map(([key, label]) =>
          h('button', { role: 'tab', 'aria-selected': props.tab === key, class: { on: props.tab === key },
            'data-action': 'panelTab', 'data-v': key, key },
          [props.tab === key ? icon('check') : null, label])))]),
      h('div', { id: props.tab === 'ng' ? 'ngChecklist' : 'revisionList' },
        [props.tab === 'ng' ? h(NgChecklist, props.ng) : h(RevisionList, props.revisions)]),
    ]);
  },
});

export function mountPanel(viewModel) {
  const app = createApp(PanelScreen, viewModel);
  app.mount('#panelScreen');
  return () => app.unmount();
}
