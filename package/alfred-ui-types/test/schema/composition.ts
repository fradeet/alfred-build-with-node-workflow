import type {
  Action, Button, Component, ComponentConfigFor, ComponentGettersFor, Event, JSONAction,
  JSONActions, LayoutProperties, SchemaAlfredUI, Variables,
} from 'alfred-ui-types/schema';

export const response = {
  update: { ids: { status: { text: 'Done' } } },
} as const satisfies JSONActions;

export const action = { type: 'json', src: response } as const satisfies JSONAction;
export const event = { triggers: 'actioned', action } as const satisfies Event;
export const button = { type: 'button', id: 'run', text: 'Run', events: [event] } as const satisfies Button;
export const layout = { layout: 'inline', direction: 'vertical' } as const satisfies LayoutProperties;
export const variables = { enabled: true } as const satisfies Variables;
export const root = { type: 'view', ...layout, components: [button] } as const satisfies Component;
export const ui = { window: { root }, variables } as const satisfies SchemaAlfredUI;
export const script = { type: 'script', src: './run.js' } satisfies Action;
export type ButtonConfig = ComponentConfigFor<'button'>;
export type CheckboxValue = ComponentGettersFor<'checkbox'>['checked'];
