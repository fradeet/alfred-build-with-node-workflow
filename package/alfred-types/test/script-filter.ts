import type { ScriptFilter, ScriptFilterItem } from 'alfred-types';
import type {
  ScriptFilterAction,
  ScriptFilterIcon,
  ScriptFilterModifierCombination,
} from 'alfred-types/script-filter';

const minimal: ScriptFilter = { items: [{ title: 'Desktop' }] };
const empty: ScriptFilter = { items: [] };
const result: ScriptFilter = {
  variables: { mainview: 'Finder' },
  cache: { seconds: 3600, loosereload: true },
  rerun: 0.1,
  iconresize: 'fit',
  preselect: 'desktop',
  skipknowledge: true,
  strictmods: true,
  items: [{
    uid: 'desktop',
    title: 'Desktop',
    subtitle: '~/Desktop',
    arg: ['~/Desktop', '~/Pictures'],
    icon: { type: 'fileicon', path: '~/Desktop', resize: 'centre' },
    valid: true,
    match: 'desktop folder',
    autocomplete: 'Desktop',
    type: 'file:skipcheck',
    variables: { mainview: 'Safari' },
    mods: {
      alt: { arg: 'alternate', subtitle: 'Alternate', valid: false },
      'cmd+alt': { icon: { path: 'alternate.png' }, variables: {} },
      'fn+shift+ctrl+alt+cmd': { arg: ['one', 'two'] },
      'alt+cmd': { variables: { mainview: 'Firefox' } },
    },
    action: { text: ['one', 'two'], url: 'https://www.alfredapp.com', file: '~/Desktop', auto: '~/Pictures' },
    text: { copy: 'copy', largetype: 'large' },
    quicklookurl: '~/Desktop',
  }],
};
const actions: ScriptFilterAction[] = ['text', ['one', 'two'], { file: ['a', 'b'] }];
const icon: ScriptFilterIcon = { path: 'icon.png', type: null };

// @ts-expect-error A result requires a title.
const missingTitle: ScriptFilterItem = { subtitle: 'Desktop' };
// @ts-expect-error Arguments must be strings or arrays of strings.
const invalidArgument: ScriptFilterItem = { title: 'Desktop', arg: [123] };
// @ts-expect-error Icon paths are required.
const missingPath: ScriptFilterIcon = { type: 'fileicon' };
// @ts-expect-error Unsupported item types are rejected.
const invalidType: ScriptFilterItem = { title: 'Desktop', type: 'url' };
// @ts-expect-error Modifier names are checked.
const invalidModifier: ScriptFilterItem = { title: 'Desktop', mods: { option: {} } };
// @ts-expect-error Repeated modifier keys are rejected.
const duplicateModifier: ScriptFilterModifierCombination = 'cmd+cmd';
// @ts-expect-error Action content must be strings or arrays of strings.
const invalidAction: ScriptFilterAction = { text: 123 };
// @ts-expect-error Session variables are strings.
const invalidVariables: ScriptFilter = { items: [], variables: { count: 1 } };

void [minimal, empty, result, actions, icon, missingTitle, invalidArgument, missingPath,
  invalidType, invalidModifier, duplicateModifier, invalidAction, invalidVariables];
