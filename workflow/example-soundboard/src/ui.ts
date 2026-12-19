import type { AlfredUI, Button, TemplateComponent } from 'alfred-ui-types';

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

export const ui = {
  templates: { soundbutton: soundButton },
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
      } as const satisfies TemplateComponent)),
    },
  },
} as const satisfies AlfredUI;
