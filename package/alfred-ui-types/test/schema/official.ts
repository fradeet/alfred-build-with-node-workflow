import type {
  AlfredUI, Button, DataView, Event, JSONActions, LayoutProperties, PasswordField, Progress,
  SchemaAlfredUI, TextField, ViewFor,
} from 'alfred-ui-types/schema';

// Adapted from the official examples reviewed 2026-12-05.
// https://www.alfredapp.com/help/alfredui/tutorials/sound-board/
export const soundBoard = {
  templates: {
    sound: { type: 'button', text: '{param:name}', events: { action: {
      type: 'json', src: { sound: { src: '{param:name}' } },
    } } },
  },
  window: { root: {
    layout: 'grid', rows: 1, cols: 2, spacing: 8, components: [
      { type: 'template', src: 'sound', params: { name: 'Glass' } },
      { type: 'template', src: 'sound', params: { name: 'Pop' } },
    ],
  } },
} as const satisfies SchemaAlfredUI;

// https://www.alfredapp.com/help/alfredui/layouts/flex/
export const flex = {
  layout: 'flex', cols: 3, rows: 2, padding: 8, spacing: 4,
  components: [
    { type: 'label', constraints: { grid: { row: 0, col: 0, colspan: 3 } } },
    { type: 'label', constraints: { grid: { row: 1, col: 0, colweight: 1 } } },
  ],
} satisfies ViewFor<'flex'>;

// https://www.alfredapp.com/help/alfredui/tutorials/web-browser/
// Correct the tutorial's singular trigger to the field documented by Events.
export const browser = {
  window: { root: {
    layout: 'border', components: [
      { type: 'textfield', constraints: { region: 'top' }, id: 'url', events: {
        triggers: 'actioned',
        action: { type: 'json', variables: { address: '{value:self.text}' },
          src: { update: { ids: { browser: { src: '{var:address}' } } } } },
      } },
      { type: 'webkitview', constraints: { region: 'centre' }, id: 'browser', src: 'https://example.com' },
    ],
  } },
} as const satisfies SchemaAlfredUI;

// https://www.alfredapp.com/help/alfredui/tutorials/speak-the-text/
// Preserve the action but use the canonical triggers field.
export const speak = {
  type: 'button', text: 'Speak',
  events: { triggers: 'actioned', action: {
    type: 'json', variables: { phrase: '{value:input.text}' },
    src: { speak: { text: '{var:phrase}' } },
  } },
} satisfies Button;

// https://www.alfredapp.com/help/alfredui/components/passwordfield/
// The official snippet has trigers. The Events property table uses triggers.
export const password = {
  type: 'passwordfield', events: { triggers: 'actioned', action: { type: 'script', src: 'login.js', args: '{value:self.text}' } },
} satisfies PasswordField;

// https://www.alfredapp.com/help/alfredui/components/progress/
// The property table uses colour even where a snippet uses color.
export const progress = { type: 'progress', progress: 0.3, colour: 'systemBlueColor' } satisfies Progress;

// https://www.alfredapp.com/help/alfredui/components/textfield/
// The property table uses bordered. The unexplained bordertype in a snippet is omitted.
export const field = { type: 'textfield', bordered: true, placeholder: 'Search' } satisfies TextField;

// https://www.alfredapp.com/help/alfredui/actions/json/remove/
// The command table only declares ids. Removal already triggers a layout pass.
export const remove = { remove: { ids: ['temporary'] } } as const satisfies JSONActions;

// https://www.alfredapp.com/help/alfredui/components/dataview/providers/basic/
// SF Symbols Browser also uses file-backed rows and dynamically filtered fields.
export const results = {
  type: 'dataview', data: {
    src: '{fileraw:rows.json}',
    filter: { args: 'title.text', match: '{value:search.text}' },
  },
  cell: { root: { type: 'label', id: 'title' } },
} satisfies DataView;

export const layouts = [
  {}, { layout: 'stack', padding: 2 }, { layout: 'form', spacing: 2 },
  { layout: 'inline', direction: 'horizontal', spacing: 2 },
  { layout: 'grid', rows: 1, cols: 2 }, { layout: 'flex', rows: 1, cols: 2 },
  { layout: 'border' },
] as const satisfies readonly import('alfred-ui-types/schema').View[];
export const dynamicLayout = { layout: '{var:layout}', direction: '{param:direction}' } satisfies LayoutProperties;
export const root = { window: { root: results } } satisfies AlfredUI;

// @ts-expect-error Events documents triggers, including in the corrected tutorials.
export const singularTrigger: Event = { trigger: 'actioned', action: { type: 'log' } };
// @ts-expect-error spacing remains a number even when layout is omitted.
export const wrongSpacing: ViewFor = { spacing: 'compact' };
// @ts-expect-error use the placement literal centre rather than its US spelling.
export const wrongRegion: ViewFor<'border'> = { layout: 'border', components: [{ constraints: { region: 'center' } }] };
