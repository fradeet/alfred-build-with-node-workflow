import type { Action, Button, TextField, ViewFor } from 'alfred-ui-types/schema';

// The inline JSON action disables the controls first so a second click cannot
// race the running search; the script response re-enables them.
const searchActions = [
  {
    type: 'json',
    src: {
      update: {
        ids: {
          searchButton: { text: 'Searching…', enabled: false },
          searchField: { enabled: false },
        },
      },
    },
  },
  {
    type: 'script',
    src: 'scripts/cli.mjs',
    async: true,
    args: ['search', '--', '{value:searchField.text}'],
  },
] as const satisfies readonly Action[];

export const searchField = {
  constraints: { region: 'centre' },
  id: 'searchField',
  type: 'textfield',
  placeholder: 'Search anime',
  focus: true,
  focusring: false,
  events: [{ triggers: 'actioned', action: searchActions }],
} as const satisfies TextField;

export const searchButton = {
  constraints: { region: 'right' },
  id: 'searchButton',
  type: 'button',
  text: 'Search',
  events: [{ triggers: 'actioned', action: searchActions }],
} as const satisfies Button;

export const searchBar = {
  constraints: { region: 'top' },
  type: 'view',
  layout: 'border',
  padding: 12,
  spacing: 8,
  components: [searchField, searchButton],
} as const satisfies ViewFor<'border'>;
