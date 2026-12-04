import { createApp, defineComponent, h } from 'vue';
export { mountDefense } from './defense-vue.js';
export { mountSources } from './sources-vue.js';
export { mountConsultations } from './consults-vue.js';
export { mountTraining } from './training-vue.js';
export { mountPanel } from './panel-vue.js';
export { mountTasksHeader } from './tasks-header-vue.js';

const ProgressBar = defineComponent({
  name: 'ProgressBar',
  props: { percent: { type: Number, required: true }, color: { type: String, default: '' } },
  setup(props) {
    return () => h('div', { class: 'bar', style: props.color ? { '--c': props.color } : null },
      [h('i', { style: { width: `${props.percent}%` } })]);
  },
});

const TeamProgress = defineComponent({
  name: 'TeamProgress',
  props: { members: { type: Array, required: true }, currentUser: { type: String, required: true } },
  setup(props) {
    return () => props.members.map(member => h('div', {
      class: 'tm tap', style: { '--c': member.color }, 'data-action': 'goto',
      'data-v': member.tab, role: 'button', tabindex: '0', key: member.tab,
    }, [
      h('span', { class: 'av' }, member.tab.charAt(0)),
      h('div', { class: 'tm-main' }, [
        h('div', { class: 'tm-top' }, [
          h('b', [member.tab, member.tab === props.currentUser ? ' ' : null,
            member.tab === props.currentUser ? h('span', { class: 'you' }, 'You') : null]),
          h('span', { class: 'small muted' }, `${member.done}/${member.total}`),
          member.overdue ? h('span', { class: 'tagp bad' }, `${member.overdue} overdue`) : null,
          h('span', { class: 'sp' }), h('b', `${member.percent}%`),
        ]),
        h(ProgressBar, { percent: member.percent }),
        h('div', { class: 'small muted' }, member.role + (member.nextDue ? ` · next due ${member.nextDue}` : '')),
      ]),
    ]));
  },
});

const Milestones = defineComponent({
  name: 'Milestones',
  props: { items: { type: Array, required: true } },
  setup(props) {
    return () => props.items.map(item => h('div', { class: 'ms', key: item.label }, [
      h('div', [
        h('b', { style: { textAlign: 'left', display: 'block' } }, item.label),
        h('span', { class: 'small muted' }, item.detail),
      ]),
      h(ProgressBar, { percent: item.percent, color: item.color }),
      h('b', `${item.percent}%`),
    ]));
  },
});

export function mountOverview({ members, milestones, currentUser }) {
  const team = createApp(TeamProgress, { members, currentUser });
  const progress = createApp(Milestones, { items: milestones });
  team.mount('#overviewTeam');
  progress.mount('#overviewMilestones');
  return () => { team.unmount(); progress.unmount(); };
}

const LinkCard = defineComponent({
  name: 'LinkCard',
  props: { item: { type: Object, required: true } },
  setup(props) {
    return () => h('a', { class: 'lnk', href: props.item.url, target: '_blank', rel: 'noopener' }, [
      h('div', { class: 'ic' }, [h('svg', { class: 'ic', 'aria-hidden': 'true' },
        [h('use', { href: `#i-${props.item.icon}` })])]),
      h('div', { style: { minWidth: 0 } }, [h('b', props.item.title), h('span', props.item.subtitle)]),
    ]);
  },
});

const LinksScreen = defineComponent({
  name: 'LinksScreen',
  props: { resources: { type: Array, required: true }, people: { type: Array, required: true } },
  setup(props) {
    return () => [
      h('div', { class: 'links' }, props.resources.map((item, i) => h(LinkCard, { item, key: i }))),
      h('div', { class: 'section' }, [
        h('h2', 'Team'),
        h('div', { class: 'links' }, props.people.map((item, i) => h(LinkCard, { item, key: i }))),
      ]),
    ];
  },
});

export function mountLinks(viewModel) {
  const app = createApp(LinksScreen, viewModel);
  app.mount('#linksScreen');
  return () => app.unmount();
}
