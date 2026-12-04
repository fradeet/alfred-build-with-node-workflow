import { defineUI, defineActions } from 'alfred-ui-types';
import type {
  StateOf, ValueOf, ResolveInput, DataRowFor, DataReference, BindingPatchFor, BindingPaths,
  CellRegistry, BasicDataFilterFor, DataModifyFor, ApplyJSONActions, RegistryOf,
} from 'alfred-ui-types';
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;

type Vars = { variables: { enabled: boolean; mode: 'all' | 'favourites'; input: string } };
const define = defineUI.withContract<Vars>();
define({ variables: { enabled: true }, window: { root: { type: 'checkbox', checked: '{var:enabled}' } } });
// @ts-expect-error A known string variable cannot populate a boolean property.
define({ window: { root: { type: 'checkbox', checked: '{var:mode}' } } });
// @ts-expect-error Declared variable names are checked.
define({ window: { root: { type: 'checkbox', checked: '{var:missing}' } } });
// @ts-expect-error UI getters cannot be used while constructing initial properties.
define({ window: { root: { type: 'checkbox', checked: '{value:self.checked}' } } });
// @ts-expect-error Initial variable values obey the explicit contract.
define({ variables: { enabled: 'yes' }, window: { root: {} } });
// @ts-expect-error Contract also checks extra variable names.
define({ variables: { typo: true }, window: { root: {} } });
// @ts-expect-error Pulse does not read UI getters.
define({ window: { root: { type: 'textfield', id: 'input' } }, pulse: { src: 'pulse.js', args: ['{value:input.text}'] } });
// @ts-expect-error Pulse does not support composite variable text.
define({ window: { root: {} }, pulse: { src: 'pulse.js', args: ['prefix-{var:input}'] } });
define({ window: { root: {} }, pulse: { src: 'pulse.js', args: ['literal', '{var:input}'] } });
// @ts-expect-error An initial static picker selection must be one of its non-separator items.
defineUI({ window: { root: { type: 'picker', items: [{ value: 'apple' }], selected: 'missing' } } });
defineUI({ window: { root: { type: 'picker', items: [{ value: 'apple' }], selected: 'apple' } } });
// @ts-expect-error A separator's value is not a choice.
defineUI({ window: { root: { type: 'picker', items: [{ type: 'separator', value: 'line' }], selected: 'line' } } });
// @ts-expect-error Duplicate IDs are detected before the registry loses multiplicity.
defineUI({ window: { root: { components: [{ type: 'label', id: 'same' }, { type: 'progress', id: 'same' }] } } });
// @ts-expect-error A substituted parameter must still satisfy the component protocol.
defineUI({ templates: { toggle: { type: 'checkbox', checked: '{param:on}' } }, window: { root: { type: 'template', src: 'toggle', params: { on: 'yes' } } } });
defineUI({ templates: { toggle: { type: 'checkbox', checked: '{param:on}' } }, window: { root: { type: 'template', src: 'toggle', params: { on: true } } } });
defineUI({ templates: { title: { type: 'label', text: 'Count: {param:value}' } }, window: { root: { type: 'template', src: 'title', params: { value: 3 } } } });
// @ts-expect-error Reusing a parameter at incompatible full-value sites is rejected.
defineUI({ templates: { pair: { components: [{ type: 'checkbox', checked: '{param:v}' }, { type: 'progress', progress: '{param:v}' }] } }, window: { root: { type: 'template', src: 'pair', params: { v: true } } } });
// @ts-expect-error Circular template expansion cannot produce a valid component.
defineUI({ templates: { loop: { type: 'template', src: 'loop' } }, window: { root: { type: 'template', src: 'loop' } } });

const cell = { root: { components: [
  { type: 'label', id: 'title' }, { type: 'checkbox', id: 'done' },
] } } as const;
type Row = DataRowFor<typeof cell.root, { uid: string; category: string }>;
const row = { uid: 'one', category: 'work', 'title.text': 'First', 'done.checked': false } satisfies Row;
const partialRow = { uid: 'two', category: 'work' } satisfies Row;
// @ts-expect-error Binding values use setter types.
const badRow = { uid: 'one', category: 'work', 'done.checked': 'yes' } satisfies Row;
// @ts-expect-error No checked setter exists on a label.
const badBinding = { uid: 'one', category: 'work', 'title.checked': true } satisfies Row;
const patch = { 'title.colour': 'labelColor', 'done.hidden': true } satisfies BindingPatchFor<typeof cell.root>;
const nestedPatch = { 'title.constraints.size.width': 20 } satisfies BindingPatchFor<typeof cell.root>;
type NoUndefinedPath = Assert<Equal<Extract<BindingPaths<typeof cell.root>, `${string}.undefined`>, never>>;
type LocalIDs = Assert<Equal<keyof CellRegistry<typeof cell.root>, 'title' | 'done'>>;
const dataRef: DataReference<Row> = '{data:category}';
// @ts-expect-error Only known business or binding keys are available.
const badDataRef: DataReference<Row> = '{data:missing}';
const filter = { args: ['category', 'title.text'], match: 'query' } satisfies BasicDataFilterFor<Row>;
// @ts-expect-error Filter field must exist in the row contract.
const badFilter = { args: 'missing', match: 'query' } satisfies BasicDataFilterFor<Row>;
const modify = { insert: { src: [row] }, replace: { srcmap: { one: row } } } satisfies DataModifyFor<Row>;
// @ts-expect-error Inserted data obeys the same business contract.
const badModify = { insert: { src: [{ category: 'work' }] } } satisfies DataModifyFor<Row>;

type RowsContract = { rows: { results: { uid: string; category: string } } };
const listUI = defineUI.withContract<RowsContract>()({ window: { root: {
  type: 'dataview', id: 'results', cell: {
    ...cell,
    init: { 'done.hidden': false }, selected: { 'title.colour': 'labelColor' },
  },
  data: { src: [row], filter: { args: ['category', 'title.text'], match: 'query' } },
} } });
type ListState = StateOf<typeof listUI, RowsContract>;
type Selected = ValueOf<ListState, '{value:results.selected}'>;
type EmptySelection = Assert<Equal<Extract<Selected, null>, null>>;
type Category = Assert<Equal<ValueOf<ListState, '{value:results.selected.category}'>, string | null>>;
type NoGlobalCells = Assert<Equal<Extract<keyof RegistryOf<ListState>, 'title' | 'done'>, never>>;
// @ts-expect-error Known cell IDs do not allow arbitrary binding paths.
defineUI({ window: { root: { type: 'dataview', cell, data: { src: [{ 'title.checked': true }] } } } });
// @ts-expect-error Cell style patches reject unknown properties.
defineUI({ window: { root: { type: 'dataview', cell: { ...cell, init: { 'title.checked': true } }, data: { src: [] } } } });
// @ts-expect-error Explicit business rows require uid.
defineUI.withContract<RowsContract>()({ window: { root: { type: 'dataview', id: 'results', cell, data: { src: [{ category: 'work' }] } } } });
// @ts-expect-error Contract filter keys are checked.
defineUI.withContract<RowsContract>()({ window: { root: { type: 'dataview', id: 'results', cell, data: { src: [], filter: { args: 'missing', match: '' } } } } });
defineUI.withContract<RowsContract>()({ window: { root: {
  type: 'dataview', id: 'results', data: { src: [] }, cell: { root: {
    type: 'button', id: 'copy', text: 'Copy', events: { action: { type: 'script', src: 'copy.js', args: ['{data:category}', '{value:self.text}'] } },
  } },
} } });
// @ts-expect-error A cell event sees its declared business row contract.
defineUI.withContract<RowsContract>()({ window: { root: { type: 'dataview', id: 'results', data: { src: [] }, cell: { root: { type: 'button', events: { action: { type: 'script', src: 'copy.js', args: '{data:missing}' } } } } } } });

type Files = StateOf<{ window: { root: {} }; variables: { name: 'Hello'; raw: '{var:name}' } }, {
  files: { 'message.json': { text: '{var:name}' } }; constants: { count: 3 };
}>;
type ParsedFile = Assert<Equal<ResolveInput<Files, '{file:message.json}', 'initial'>, { text: string }>>;
type RawFile = Assert<Equal<ResolveInput<Files, '{fileraw:message.json}', 'initial'>, { text: '{var:name}' }>>;
type VarOnce = Assert<Equal<ResolveInput<Files, '{var:raw}', 'initial'>, string>>;
type UnknownConstant = Assert<Equal<ResolveInput<Files, '{const:missing}', 'initial'>, never>>;
type Closed = StateOf<{ window: { root: { type: 'picker'; id: 'picker'; items: readonly [{ value: 'a' }, { value: 'b' }] } } }, { closedPickers: true }>;
type ClosedChoices = Assert<Equal<ValueOf<Closed, '{value:picker.selected.value}'>, 'a' | 'b'>>;
type NewChoices = ApplyJSONActions<Closed, { update: { ids: { picker: { items: readonly [{ value: 'c' }] } } } }>;
type UpdatedChoices = Assert<Equal<ValueOf<NewChoices, '{value:picker.selected.value}'>, 'c'>>;

const modeUI = define({ variables: { mode: 'all' }, window: { root: {} } });
type ModeState = StateOf<typeof modeUI, Vars>;
const favourite = defineActions<ModeState>()({ variables: { mode: 'favourites' } });
type Favourites = ApplyJSONActions<ModeState, typeof favourite>;
defineActions<Favourites>()({ variables: { mode: 'all' } });
// @ts-expect-error Current values may change, but remain inside their declared contract.
defineActions<Favourites>()({ variables: { mode: 'missing' } });

void [row, partialRow, badRow, badBinding, patch, nestedPatch, dataRef, badDataRef, filter, badFilter, modify, badModify, listUI];
