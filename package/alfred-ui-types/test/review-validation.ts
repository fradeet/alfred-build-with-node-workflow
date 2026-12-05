import { defineUI, defineActions } from 'alfred-ui-types';
import type { StateOf, RegistryOf, ApplyJSONActions, ValueOf } from 'alfred-ui-types';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;

// Sibling count must not consume the tree-depth budget, including during edits.
type Labels<Count extends number, A extends readonly unknown[] = []> = A['length'] extends Count ? A
  : Labels<Count, readonly [...A, { type: 'label'; id: `label${A['length']}` }]>;
declare const labels: Labels<100>;
const large = defineUI({ window: { root: { id: 'root', components: labels } } });
type Large = StateOf<typeof large>;
type LastLabel = Assert<Equal<RegistryOf<Large>['label99']['type'], 'label'>>;
const largeUpdate = defineActions<Large>()({ update: { ids: { label99: { text: 'Last' } } } });
type UpdatedLast = Assert<Equal<RegistryOf<ApplyJSONActions<Large, typeof largeUpdate>>['label99']['text'], 'Last'>>;
type LargeRemoval = ApplyJSONActions<Large, { remove: { ids: 'label0' } }>;
type RemovedFirst = Assert<Equal<Extract<keyof RegistryOf<LargeRemoval>, 'label0'>, never>>;
type KeptLast = Assert<Equal<RegistryOf<LargeRemoval>['label99']['type'], 'label'>>;
// @ts-expect-error A duplicate at the end of a large sibling tuple is still detected.
defineUI({ window: { root: { components: [...labels, { type: 'label', id: 'label0' }] } } });
// @ts-expect-error ID checks also compare the last sibling with the window ID.
defineUI({ window: { id: 'label99', root: { components: labels } } });
// @ts-expect-error Large-tree transitions must keep duplicate detection.
defineActions<Large>()({ insert: { ids: { root: [{ type: 'label', id: 'label99' }] } } });

// Cell style placeholders resolve before binding checks; the default entrance stays open.
const cell = { root: { type: 'label', id: 'title' } } as const;
defineUI({ window: { root: { type: 'dataview', data: { src: [] }, cell: { ...cell, init: '{file:init.json}', selected: '{var:selectedStyle}' } } } });
defineUI.withContract<{}>()({ window: { root: { type: 'dataview', data: { src: [] }, cell: { ...cell, init: '{file:init.json}', selected: '{var:selectedStyle}' } } } });
type Styles = {
  files: { 'init.json': { 'title.text': 'Ready' }; 'bad.json': { 'title.checked': true } };
  variables: { style: { 'title.colour': string }; bad: number; literal: { 'title.text': '{var:literalText}' } };
};
defineUI.withContract<Styles>()({ window: { root: { type: 'dataview', data: { src: [] }, cell: { ...cell, init: '{file:init.json}', selected: '{var:style}' } } } });
// Substituted variable strings are not processed a second time.
defineUI.withContract<Styles>()({ window: { root: { type: 'dataview', data: { src: [] }, cell: { ...cell, init: '{var:literal}' } } } });
// @ts-expect-error The resolved patch has an unsupported binding path.
defineUI.withContract<Styles>()({ window: { root: { type: 'dataview', data: { src: [] }, cell: { ...cell, init: '{file:bad.json}' } } } });
// @ts-expect-error A known scalar is not a binding patch.
defineUI.withContract<Styles>()({ window: { root: { type: 'dataview', data: { src: [] }, cell: { ...cell, selected: '{var:bad}' } } } });
// @ts-expect-error A closed file table rejects undeclared names.
defineUI.withContract<Styles>()({ window: { root: { type: 'dataview', data: { src: [] }, cell: { ...cell, init: '{file:missing.json}' } } } });
// @ts-expect-error A closed variable contract rejects undeclared style names.
defineUI.withContract<Styles>()({ window: { root: { type: 'dataview', data: { src: [] }, cell: { ...cell, selected: '{var:missing}' } } } });

// Template expansion checks the destination container kind before its fields.
const templates = { toggle: { type: 'checkbox', checked: '{param:on}' } } as const;
// @ts-expect-error Objects cannot populate a boolean field after substitution.
defineUI({ templates, window: { root: { type: 'template', src: 'toggle', params: { on: { bad: true } } } } });
// @ts-expect-error Arrays cannot populate a boolean field after substitution.
defineUI({ templates, window: { root: { type: 'template', src: 'toggle', params: { on: [true] } } } });
defineUI({ templates, window: { root: { type: 'template', src: 'toggle', params: { on: true } } } });
defineUI({ templates: { picture: { type: 'imageview', image: '{param:img}' } }, window: { root: { type: 'template', src: 'picture', params: { img: { src: 'icon.png' } } } } });
// @ts-expect-error An object still needs the destination's required fields.
defineUI({ templates: { picture: { type: 'imageview', image: '{param:img}' } }, window: { root: { type: 'template', src: 'picture', params: { img: { type: 'file' } } } } });

// Contracts also cover preprocessed configuration outside the component root.
type ConfigVars = { variables: { flag: string; enabled: boolean; count: number } };
// @ts-expect-error A string variable cannot populate a window boolean.
defineUI.withContract<ConfigVars>()({ window: { root: {}, blur: '{var:flag}' } });
// @ts-expect-error Names are checked outside the root too.
defineUI.withContract<ConfigVars>()({ window: { root: {}, blur: '{var:missing}' } });
// @ts-expect-error Nested window properties keep their native value types.
defineUI.withContract<ConfigVars>()({ window: { root: {}, size: { width: '{var:flag}' } } });
// @ts-expect-error Log boolean fields cannot use known strings.
defineUI.withContract<ConfigVars>()({ window: { root: {} }, log: { console: '{var:flag}' } });
// @ts-expect-error Debug boolean fields cannot use known strings.
defineUI.withContract<ConfigVars>()({ window: { root: {} }, debug: { colourful: '{var:flag}' } });
// @ts-expect-error Icon paths cannot use known numbers.
defineUI.withContract<ConfigVars>()({ window: { root: {} }, iconpath: '{var:count}' });
// @ts-expect-error Pulse timing fields use their native number shape.
defineUI.withContract<ConfigVars>()({ window: { root: {} }, pulse: { src: 'pulse.js', interval: '{var:flag}' } });
defineUI.withContract<ConfigVars>()({ window: { root: {}, blur: '{var:enabled}', size: { width: '{var:count}' } },
  log: { console: '{var:enabled}' }, debug: { colourful: '{var:enabled}' }, iconpath: '{var:flag}',
  pulse: { src: 'pulse.js', now: '{var:enabled}', interval: '{var:count}' } });
// Raw settings and template definitions retain their separate processing boundaries.
defineUI.withContract<ConfigVars>()({ bundleid: '{var:literal}', variables: { flag: '{var:literal}' },
  variablesconfig: { flag: { default: '{var:literal}' } }, templates, window: { root: {} } });
defineUI({ window: { root: {}, blur: '{var:external}' }, log: { console: '{var:external}' } });

// Complete row placeholders obey the same contract as inline rows, on every write path.
type ListUI = { window: { root: { type: 'dataview'; id: 'list'; cell: typeof cell; data: { src: readonly [] } } } };
type Rows = { rows: { list: { uid: string; category: string } }; variables: {
  bad: number; incomplete: { uid: 'one' }; good: { uid: 'one'; category: 'work' };
  invalidBinding: { uid: 'one'; category: 'work'; 'title.checked': true };
  literal: { uid: 'one'; category: '{var:literalText}' };
} };
type List = StateOf<ListUI, Rows>;
// @ts-expect-error A resolved row must be an object matching the row contract.
defineActions<List>()({ update: { ids: { list: { data: { modify: { insert: { src: ['{var:bad}'] } } } } } } });
// @ts-expect-error Resolved rows need all required business fields.
defineActions<List>()({ update: { ids: { list: { data: { modify: { insert: { src: ['{var:incomplete}'] } } } } } } });
// @ts-expect-error Complete row references must be declared.
defineActions<List>()({ update: { ids: { list: { data: { modify: { insert: { src: ['{var:missing}'] } } } } } } });
// @ts-expect-error Binding paths are checked in substituted rows too.
defineActions<List>()({ update: { ids: { list: { data: { src: ['{var:invalidBinding}'] } } } } });
// @ts-expect-error Incremental replacement uses the same row checker.
defineActions<List>()({ update: { ids: { list: { data: { modify: { replace: { srcmap: { one: '{var:bad}' } } } } } } } });
defineActions<List>()({ update: { ids: { list: { data: { src: ['{var:good}', '{var:literal}'] } } } } });
defineActions<List>()({ update: { ids: { list: { data: { modify: { insert: { src: ['{var:good}'] } } } } } } });
defineActions<List>()({ update: { ids: { list: { data: { modify: { replace: { srcmap: { one: '{var:good}' } } } } } } } });
// @ts-expect-error Initial rows use the same placeholder validation.
defineUI.withContract<Rows>()({ window: { root: { type: 'dataview', id: 'list', cell, data: { src: ['{var:bad}'] } } } });
defineUI.withContract<Rows>()({ window: { root: { type: 'dataview', id: 'list', cell, data: { src: ['{var:good}'] } } } });
defineUI({ window: { root: { type: 'dataview', cell, data: { src: ['{var:external}'] } } } });
defineActions<StateOf<ListUI>>()({ update: { ids: { list: { data: { src: ['{var:external}'] } } } } });
type OpenRows = StateOf<ListUI, { variables: {
  business: { category: 'work' }; good: { uid: 'one'; category: 'work'; 'title.text': 'Ready' };
  badBinding: { 'title.checked': true }; badUID: { uid: number };
} }>;
defineActions<OpenRows>()({ update: { ids: { list: { data: { src: ['{var:business}', '{var:good}'] } } } } });
// @ts-expect-error Open business fields do not make invalid local binding paths legal.
defineActions<OpenRows>()({ update: { ids: { list: { data: { src: ['{var:badBinding}'] } } } } });
// @ts-expect-error The reserved uid field remains a string without a business contract.
defineActions<OpenRows>()({ update: { ids: { list: { data: { src: ['{var:badUID}'] } } } } });

// Picker selection uses newly supplied options, or the previously bound options if omitted.
type PickerUI = { window: { root: { type: 'picker'; id: 'p'; items: readonly [{ value: 'a' }] } } };
type Picker = StateOf<PickerUI, { closedPickers: true }>;
// @ts-expect-error Selected is checked against the current options.
defineActions<Picker>()({ update: { ids: { p: { selected: 'missing' } } } });
// @ts-expect-error Replacing the options removes the old choice.
defineActions<Picker>()({ update: { ids: { p: { items: [{ value: 'b' }], selected: 'a' } } } });
// @ts-expect-error An empty new choice set cannot select a.
defineActions<Picker>()({ update: { ids: { p: { items: [], selected: 'a' } } } });
defineActions<Picker>()({ update: { ids: { p: { selected: 'a' } } } });
const newChoices = defineActions<Picker>()({ update: { ids: { p: { items: [{ value: 'b' }], selected: 'b' } } } });
type NewChoiceGetter = Assert<Equal<ValueOf<ApplyJSONActions<Picker, typeof newChoices>, '{value:p.selected.value}'>, 'b'>>;
defineActions<Picker>()({ update: { ids: { p: { items: '{var:external}', selected: 'b' } } } });
declare const optionalItems: { items?: readonly [{ value: 'b' }]; selected: 'b' };
// @ts-expect-error Optional items may be omitted, leaving only a available.
defineActions<Picker>()({ update: { ids: { p: optionalItems } } });
type DynamicPicker = StateOf<PickerUI, { variables: { items: readonly [{ value: 'b' }]; choice: 'b' }; closedPickers: true }>;
defineActions<DynamicPicker>()({ update: { ids: { p: { items: '{var:items}', selected: '{var:choice}' } } } });
// @ts-expect-error Known dynamic choices do not permit the old literal selection.
defineActions<DynamicPicker>()({ update: { ids: { p: { items: '{var:items}', selected: 'a' } } } });
type BoundPicker = StateOf<{ window: { root: { type: 'picker'; id: 'p'; items: readonly [{ value: '{var:choice}' }] } } }, {
  variables: { choice: 'a' | 'b' }; closedPickers: true;
}>;
defineActions<BoundPicker>()({ variables: { choice: 'b' }, update: { ids: { p: { selected: 'a' } } } });
// @ts-expect-error New options use the current variable assignment, rather than the old binding.
defineActions<BoundPicker>()({ variables: { choice: 'b' }, update: { ids: { p: { items: [{ value: '{var:choice}' }], selected: 'a' } } } });

// Updated Pulse args use the same restricted stage as initial Pulse args.
type PulseState = StateOf<{ window: { root: { type: 'textfield'; id: 'input' } } }, { variables: { foo: string; enabled: boolean } }>;
// @ts-expect-error Pulse does not support composite variable expressions.
defineActions<PulseState>()({ pulse: { args: ['prefix-{var:foo}'] } });
// @ts-expect-error Pulse does not support getter arguments.
defineActions<PulseState>()({ pulse: { args: ['{value:input.text}'] } });
// @ts-expect-error Pulse does not support undeclared variables.
defineActions<PulseState>()({ pulse: { args: ['{var:missing}'] } });
// @ts-expect-error Other Pulse fields still check their native value types.
defineActions<PulseState>()({ pulse: { now: '{var:foo}' } });
defineActions<PulseState>()({ pulse: { args: ['literal', '{var:foo}'], now: '{var:enabled}' } });
defineActions<PulseState>()({ pulse: { args: '{var:foo}' } });
type InvalidPulse = Assert<Equal<ApplyJSONActions<PulseState, { pulse: { args: readonly ['prefix-{var:foo}'] } }>, never>>;
