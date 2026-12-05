import type {
  AlfredUI, Component, DynamicComponent, SchemaAlfredUI, SchemaComponent, ViewFor,
} from 'alfred-ui-types/schema';

export const withoutChildren = { type: '{var:kind}', text: 'Unresolved' } satisfies SchemaComponent;
export const unresolvedLayout = {
  type: '{var:kind}', layout: 'border', components: [{ type: 'button' }],
} as const satisfies SchemaComponent;

const border = {
  layout: 'border', components: [{ type: 'button', constraints: { region: 'centre' } }],
} as const;
const flex = {
  layout: 'flex', components: [{ type: 'label', constraints: { grid: { row: 1 } } }],
} as const;
const nested = {
  type: '{var:outer}',
  layout: '{param:layout}',
  components: [
    { type: '{param:inner}', components: [border, '{file:component.json}'] },
    { type: '{const:inner}', components: [flex] },
    { type: '{var:inner}', components: '{file:children.json}' },
  ],
} as const satisfies SchemaComponent;

export const document = {
  window: { root: nested },
  templates: { dynamic: nested, external: '{file:template.json}' },
} as const satisfies SchemaAlfredUI;
export const wholeComponent = { window: { root: '{var:root}' } } satisfies SchemaAlfredUI;
export const placed = {
  layout: 'border', components: [
    nested,
    { ...nested, constraints: '{var:constraints}' },
    { ...nested, constraints: { region: 'top' } },
  ],
} as const satisfies ViewFor<'border'>;

export function asBase(component: SchemaComponent): Component {
  return component;
}

const missingRegion = { type: '{var:kind}', components: [
  { layout: 'border', components: [{ type: 'button' }] },
] } as const;
const missingGrid = {
  type: '{var:outer}', components: [{
    type: '{param:inner}', layout: '{var:layout}', components: [
      { layout: 'flex', components: [{ type: 'button' }] },
    ],
  }],
} as const;

// Base declarations intentionally accept a shape whose local constraints are unchecked.
export const baseDynamic = missingRegion satisfies DynamicComponent;
export const base = missingRegion satisfies Component;
export const baseDocument = { window: { root: missingRegion } } satisfies AlfredUI;

// @ts-expect-error The inner native button needs region.
export const invalidRoot = { window: { root: missingRegion } } satisfies SchemaAlfredUI;
// @ts-expect-error The inner native button needs grid, including through two dynamic wrappers.
export const invalidNested = missingGrid satisfies SchemaComponent;
// @ts-expect-error Omitting the unresolved wrapper's constraints cannot bypass its descendants.
export const invalidPlaced = { layout: 'border', components: [missingRegion] } satisfies ViewFor<'border'>;
// @ts-expect-error Template definitions use the same recursive Schema check.
export const invalidTemplate = { window: { root: {} }, templates: { invalid: missingGrid } } satisfies SchemaAlfredUI;
