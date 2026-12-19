import type { DataView, ViewFor } from 'alfred-ui-types/schema';

export const noticeView = {
  id: 'noticeView',
  type: 'view',
  layout: 'border',
  components: [
    {
      constraints: { region: 'centre', position: 'centre' },
      id: 'noticeContent',
      type: 'view',
      layout: 'inline',
      direction: 'vertical',
      spacing: 8,
      components: [
        { id: 'noticeIcon', type: 'label', text: '🔍', font: { size: 44 }, textalign: 'centre' },
        { id: 'noticeText', type: 'label', text: '从上方开始搜索', colour: 'secondaryLabelColor', textalign: 'centre' },
      ],
    },
  ],
} as const satisfies ViewFor<'border'>;

export const resultsList = {
  id: 'resultsList',
  type: 'dataview',
  hidden: true,
  events: [
    {
      triggers: 'changed',
      action: {
        type: 'script',
        src: 'scripts/cli.mjs',
        args: ['open', '{value:self.selected.uid}'],
      },
    },
  ],
  behaviour: { selection: { allowempty: true } },
  data: { src: [] },
  cell: {
    height: 52,
    init: {
      'resultCell.background': null,
      'resultTitle.colour': 'labelColor',
      'resultSubtitle.colour': 'secondaryLabelColor',
    },
    selected: {
      'resultCell.background': 'alfredSelectedResultBackgroundColor',
      'resultTitle.colour': 'alfredSelectedResultTextColor',
      'resultSubtitle.colour': 'alfredSelectedResultTextColor',
    },
    root: {
      id: 'resultCell',
      type: 'view',
      layout: 'border',
      padding: 8,
      spacing: 4,
      cornerradius: 6,
      components: [
        {
          constraints: { region: 'centre' },
          id: 'resultTitle',
          type: 'label',
          linebreak: 'truncatetail',
        },
        {
          constraints: { region: 'bottom' },
          id: 'resultSubtitle',
          type: 'label',
          colour: 'secondaryLabelColor',
          font: { size: 'small' },
          linebreak: 'truncatetail',
        },
      ],
    },
  },
} as const satisfies DataView;

export const resultsArea = {
  constraints: { region: 'centre' },
  id: 'resultsArea',
  type: 'view',
  layout: 'stack',
  components: [noticeView, resultsList],
} as const satisfies ViewFor<'stack'>;
