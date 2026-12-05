import type {
  AlfredUI, Button, ChildConstraints, Component, PickerFor, PickerItem, SchemaAlfredUI,
  SchemaComponent, View, ViewFor,
} from 'alfred-ui-types/schema';

const border = {
  layout: 'border',
  components: [
    { type: 'label', constraints: { region: 'top' } },
    { type: 'button', constraints: '{var:constraints}' },
    { type: 'template', src: 'heading' },
    { type: 'file', src: 'body.json' },
    { type: '{var:componentType}' },
    '{file:extra.json}',
  ],
} as const satisfies ViewFor<'border'>;

const flex = {
  layout: 'flex', components: [{ constraints: { grid: { row: 1, col: 0 } } }],
} as const satisfies ViewFor<'flex'>;

const borderOverrides = {
  layout: 'border',
  components: [
    { type: 'template', src: 'heading', constraints: { region: 'top' } },
    { type: 'template', src: 'heading', constraints: '{var:headingConstraints}' },
    { type: 'file', src: 'body.json', constraints: { region: 'centre' } },
    { type: '{var:kind}', constraints: '{param:constraints}' },
  ],
} as const satisfies ViewFor<'border'>;

const flexOverrides = {
  layout: 'flex',
  components: [
    { type: 'template', src: 'heading' },
    { type: 'template', src: 'heading', constraints: { grid: {} } },
    { type: 'file', src: 'body.json', constraints: '{file:constraints.json}' },
    { type: '{var:kind}', constraints: { grid: { row: 1 } } },
  ],
} as const satisfies SchemaComponent;

const nested = {
  components: [
    border, flex, borderOverrides, flexOverrides, { layout: 'inline', direction: 'vertical' },
    { layout: '{var:layout}', components: [{ type: 'button' }] },
    { layout: 'border', components: '{file:children.json}' },
    { layout: 'border', components: [{ layout: '{param:layout}', constraints: { region: 'centre' } }] },
  ],
} as const satisfies SchemaComponent;

export const localUI = {
  window: { root: nested },
  variablesconfig: { 'dark mode': { persist: false }, filter: { default: null } },
} satisfies SchemaAlfredUI;

const persisted = {
  bundleid: 'dev.example.ui', window: '{file:window.json}',
  variablesconfig: { 'dark mode': { persist: true } },
} satisfies SchemaAlfredUI;
const basicRoot = { window: { root: {} } } satisfies SchemaAlfredUI;
declare const persist: boolean;
const widenWithBundle = {
  bundleid: 'dev.example.ui', window: { root: {} }, variablesconfig: { flag: { persist } },
} satisfies SchemaAlfredUI;

// @ts-expect-error border requires a region for a known native child.
const missingRegion: ViewFor<'border'> = { layout: 'border', components: [{ type: 'button' }] };
// @ts-expect-error a grid key does not satisfy border.
const wrongRegion: ViewFor<'border'> = { layout: 'border', components: [{ constraints: { grid: {} } }] };
// @ts-expect-error flex requires grid even when there are other constraints.
const missingGrid: ViewFor<'flex'> = { layout: 'flex', components: [{ constraints: { region: 'top' } }] };
// @ts-expect-error an explicit template override must supply region, even when the template could supply one.
const templateWithoutRegion: ViewFor<'border'> = { layout: 'border', components: [{ type: 'template', src: 'heading', constraints: { position: 'centre' } }] };
// @ts-expect-error an explicit template override under flex must supply grid.
const templateWithoutGrid: SchemaComponent = { layout: 'flex', components: [{ type: 'template', src: 'heading', constraints: { region: 'top' } }] };
// @ts-expect-error a resolved template's constraints cannot make up for an incomplete explicit override.
const invalidOverride: SchemaAlfredUI = { window: { root: { layout: 'border', components: [{ type: 'template', src: 't', constraints: {} }] } }, templates: { t: { type: 'label', constraints: { region: 'top' } } } };
// @ts-expect-error constraints explicitly written next to a file reference must supply region.
const fileWithoutRegion: ViewFor<'border'> = { layout: 'border', components: [{ type: 'file', src: 'body.json', constraints: {} }] };
// @ts-expect-error a dynamic kind does not make an explicitly provided constraints object dynamic.
const dynamicWithoutGrid: ViewFor<'flex'> = { layout: 'flex', components: [{ type: '{var:kind}', constraints: { region: 'centre' } }] };
// @ts-expect-error the inner border must be checked even with a default stack parent.
const invalidNested: SchemaComponent = { components: [{ layout: 'border', components: [{ type: 'label' }] }] };
// @ts-expect-error the root applies the view check.
const invalidRoot: SchemaAlfredUI = { window: { root: { layout: 'flex', components: [{ type: 'button' }] } } };
// @ts-expect-error a template definition can contain a locally invalid view.
const invalidDefinition: SchemaAlfredUI = { window: { root: {} }, templates: { bad: { layout: 'border', components: [{}] } } };
// @ts-expect-error persist:true requires bundleid.
const missingBundle: SchemaAlfredUI = { window: { root: {} }, variablesconfig: { flag: { persist: true } } };
// @ts-expect-error a widened boolean could enable persistence.
const unknownPersist: SchemaAlfredUI = { window: { root: {} }, variablesconfig: { flag: { persist } } };
// @ts-expect-error exact optional properties distinguish an omitted field from undefined.
const undefinedBundle: SchemaAlfredUI = { window: { root: {} }, bundleid: undefined };
// @ts-expect-error Layout unions still require one of the selected layouts.
const ignoredLayout: ViewFor<'border' | 'flex'> = { layout: 'stack' };
const childUnion: ChildConstraints<'border' | 'flex'> = { grid: { col: 0 } };

// Existing code can use the broad protocol directly via a typed component list.
const legacyChild: Button = { type: 'button' };
const legacyView: View = { layout: 'border', components: [legacyChild] };
const legacyUI: AlfredUI = { window: { root: legacyView }, variablesconfig: { flag: { persist: true } } };
const compatibility: Component = nested;

const options = [{ value: 'one' }, { type: 'separator', value: 'divider' }, { text: 'Empty' }] as const;
const picker = { type: 'picker', items: options, selected: 'one' } satisfies PickerFor<typeof options>;
const dynamicSelection = { type: 'picker', items: options, selected: '{var:choice}' } satisfies PickerFor<typeof options>;
// @ts-expect-error separators never contribute a selectable value.
const separator = { type: 'picker', items: options, selected: 'divider' } satisfies PickerFor<typeof options>;
// @ts-expect-error an omitted value does not contribute its title.
const missingValue = { type: 'picker', items: options, selected: 'Empty' } satisfies PickerFor<typeof options>;
const unknownItems: readonly PickerItem[] = [{ value: 'one' }];
const openSelection = { type: 'picker', items: unknownItems, selected: 'resolved' } satisfies PickerFor<typeof unknownItems>;
const placeholderItems = { type: 'picker', items: '{file:items.json}', selected: 'resolved' } satisfies PickerFor<'{file:items.json}'>;
const placeholderItem = { type: 'picker', items: ['{var:item}'], selected: 'resolved' } as const satisfies PickerFor<readonly ['{var:item}']>;
const dynamicItems = [{ value: 'item-{var:id}' }] as const;
const templateSelection = { type: 'picker', items: dynamicItems, selected: 'item-42' } satisfies PickerFor<typeof dynamicItems>;

void [persisted, basicRoot, widenWithBundle, missingRegion, wrongRegion, missingGrid, invalidNested,
  templateWithoutRegion, templateWithoutGrid, invalidOverride, fileWithoutRegion, dynamicWithoutGrid,
  invalidRoot, invalidDefinition, missingBundle, unknownPersist, undefinedBundle, ignoredLayout, childUnion,
  legacyUI, compatibility, picker, dynamicSelection, separator, missingValue, openSelection,
  placeholderItems, placeholderItem, templateSelection];
