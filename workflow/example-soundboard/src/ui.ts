import type { Button, ContextualAlfredUI, TemplateReference } from 'alfred-ui-types';

const soundNames = [
  'Basso', 'Blow', 'Bottle', 'Frog', 'Funk', 'Glass', 'Hero',
  'Morse', 'Ping', 'Pop', 'Purr', 'Sosumi', 'Submarine', 'Tink',
] as const;

const soundButton = {
  type: 'button',
  text: '{param:soundname}',
  events: [{
    triggers: 'actioned',
    action: {
      type: 'json',
      src: { sound: { src: '{param:soundname}' } },
    },
  }],
} as const satisfies Button;

const templates = { soundbutton: soundButton } as const;

export const ui = {
  templates,
  window: {
    size: { height: 400 },
    padding: 8,
    root: {
      type: 'view',
      layout: 'grid',
      spacing: 8,
      rows: 5,
      cols: 3,
      components: soundNames.map((soundname) => ({
        type: 'template',
        src: 'soundbutton',
        params: { soundname },
      } as const satisfies TemplateReference<typeof templates>)),
    },
  },
} as const satisfies ContextualAlfredUI<typeof templates>;
