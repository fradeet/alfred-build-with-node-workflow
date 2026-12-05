import { defineUI, defineActions } from 'alfred-ui-types';
import type { StateOf, ApplyAction, ApplyJSONActions, RegistryOf, ScriptArgumentsOf } from 'alfred-ui-types';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;
type UI = { window: { root: { id: 'root'; components: readonly [
  { type: 'label'; id: 'label' }, { type: 'checkbox'; id: 'toggle' },
] } } };
type Open = StateOf<UI>;
type Closed = StateOf<UI, { variables: { bad: number; patch: { text: 'Ready' }; text: string; multi: true } }>;

// Dynamic entries cannot suspend validation of known targets and sibling values.
// @ts-expect-error missing is not a component, even with another unresolved patch.
defineActions<Open>()({ update: { ids: { label: '{var:external}', missing: { text: 'bad' } } } });
// @ts-expect-error A complete patch reference must exist in a closed contract.
defineActions<Closed>()({ update: { ids: { label: '{var:missing}' } } });
// @ts-expect-error A known number cannot replace a component patch.
defineActions<Closed>()({ update: { ids: { label: '{var:bad}' } } });
// @ts-expect-error Known sibling fields obey component capabilities.
defineActions<Open>()({ update: { ids: { label: '{var:external}', toggle: { checked: 'bad' } } } });
// @ts-expect-error Dynamic insert lists still require a view target.
defineActions<Open>()({ insert: { ids: { label: '{var:external}' } } });
// @ts-expect-error Dynamic replacements cannot hide an invalid sibling ID.
defineActions<Open>()({ replace: { ids: { label: '{var:external}', missing: { type: 'label' } } } });
defineActions<Open>()({ update: { ids: { label: '{var:external}', toggle: { checked: true } } } });
defineActions<Closed>()({ update: { ids: { label: '{var:patch}' } } });
// @ts-expect-error Entire command references must also exist.
defineActions<Closed>()({ update: '{var:missing}' });
// @ts-expect-error Entire map references must also exist.
defineActions<Closed>()({ update: { ids: '{var:missing}' } });
type BadMaps = StateOf<UI, { variables: {
  map: { label: { text: 'Good' }; missing: { text: 'Bad' } };
  patch: { text: 'Good'; checked: true };
} }>;
// @ts-expect-error A resolved map checks all target keys, including keys beside a valid target.
defineActions<BadMaps>()({ update: { ids: '{var:map}' } });
// @ts-expect-error A resolved patch rejects unsupported extra fields.
defineActions<BadMaps>()({ update: { ids: { label: '{var:patch}' } } });
// @ts-expect-error Map metadata obeys its protocol type even with unresolved entries.
defineActions<Closed>()({ update: { relayout: '{var:bad}', ids: { label: '{var:patch}' } } });
type FilePatch = StateOf<UI, { variables: { bad: number }; files: {
  'patch.json': { text: 'Ready'; events: { action: { type: 'log'; args: '{value:self.text}' } } };
  'bad.json': { text: '{var:bad}' };
} }>;
defineActions<FilePatch>()({ update: { ids: { label: '{file:patch.json}' } } });
// @ts-expect-error File values are checked in their destination field context.
defineActions<FilePatch>()({ update: { ids: { label: '{file:bad.json}' } } });
type DynamicUpdate = ApplyJSONActions<Open, { update: { ids: { label: '{var:external}' } } }>;
type LostTreeCertainty = Assert<Equal<keyof RegistryOf<DynamicUpdate>, never>>;

// Ordinary commands validate substitutions against their protocol fields.
// @ts-expect-error copy.src requires a string or string array.
defineActions<Closed>()({ copy: { src: '{var:bad}' } });
// @ts-expect-error speak.text requires a string.
defineActions<Closed>()({ speak: { text: '{var:bad}' } });
// @ts-expect-error The known sound path must be a string.
defineActions<Closed>()({ sound: { src: '{var:bad}' } });
// @ts-expect-error Nested notification values have protocol types too.
defineActions<Closed>()({ notification: { post: { title: '{var:bad}' } } });
// @ts-expect-error Protocol validation also covers complete command substitutions.
defineActions<Closed>()({ copy: '{var:bad}' });
defineActions<Closed>()({ copy: { src: '{var:text}' }, speak: { text: '{var:text}' } });
defineActions<Open>()({ copy: { src: '{var:external}' } });

// Whole roots are validated before normalization gives up their structure.
// @ts-expect-error A known scalar cannot be a component root.
defineUI.withContract<{ variables: { bad: number } }>()({ window: { root: '{var:bad}' } });
// @ts-expect-error A closed contract rejects an undeclared root variable.
defineUI.withContract<{ variables: {} }>()({ window: { root: '{var:missing}' } });
defineUI.withContract<{ variables: { component: { type: 'label'; text: string } } }>()({ window: { root: '{var:component}' } });
defineUI.withContract<{}>()({ window: { root: '{var:external}' } });
defineUI.withContract<{ files: { 'root.json': { type: 'button'; events: { action: { type: 'log'; args: '{value:self.text}' } } } } }>()({ window: { root: '{file:root.json}' } });

// Popup callback getters are evaluated in an action context, including nested menus.
defineActions<Open>()({ popupmenu: { src: 'label', menu: [{ text: 'Log', action: { type: 'log', args: '{value:label.text}' } }] } });
defineActions<Open>()({ popupmenu: { src: 'label', menu: [{ text: 'More', submenu: [{ action: { type: 'log', args: '{value:label.text}' } }] }] } });
// @ts-expect-error Moving the callback to an event stage must not allow invalid getters.
defineActions<Open>()({ popupmenu: { src: 'label', menu: [{ action: { type: 'log', args: '{value:label.missing}' } }] } });
// @ts-expect-error Callbacks still check function target capabilities.
defineActions<Open>()({ popupmenu: { src: 'label', menu: [{ action: { type: 'function', src: 'label', args: 'zoom' } }] } });
// @ts-expect-error Menu display text does not run in a getter-enabled event stage.
defineActions<Open>()({ popupmenu: { src: 'label', menu: [{ text: '{value:label.text}' }] } });
defineActions<Open>()({ insert: { ids: { root: [{ type: 'label', id: 'new' }] } },
  popupmenu: { src: 'new', menu: [{ action: { type: 'log', args: '{value:new.text}' } }] } });

// Dialog selection type follows the resolved flag, preserving both outcomes when unknown.
type Dialog<Flag, Selection> = StateOf<UI, { variables: { multi: Flag; selection: Selection } }>;
defineActions<Dialog<true, readonly string[]>>()({ opendialog: { multiselect: '{var:multi}', setvariable: 'selection' } });
// @ts-expect-error A resolved true flag returns an array, not a string.
defineActions<Dialog<true, string>>()({ opendialog: { multiselect: '{var:multi}', setvariable: 'selection' } });
defineActions<Dialog<false, string>>()({ opendialog: { multiselect: '{var:multi}', setvariable: 'selection' } });
// @ts-expect-error A resolved false flag returns a string, not an array.
defineActions<Dialog<false, readonly string[]>>()({ opendialog: { multiselect: '{var:multi}', setvariable: 'selection' } });
defineActions<Dialog<boolean, string | readonly string[]>>()({ opendialog: { multiselect: '{var:multi}', setvariable: 'selection' } });
// @ts-expect-error An uncertain flag cannot promise a string-only result.
defineActions<Dialog<boolean, string>>()({ opendialog: { multiselect: '{var:multi}', setvariable: 'selection' } });
// @ts-expect-error A known non-boolean flag is invalid.
defineActions<Dialog<number, string>>()({ opendialog: { multiselect: '{var:multi}', setvariable: 'selection' } });

// Script logical and transported args share resolved flattening semantics.
type Script<Flag> = StateOf<UI, { variables: { flatten: Flag }; scripts: {
  'flat.js': { args: readonly ['a', 'b']; argv: readonly ['a', 'b']; result: {} };
} }>;
type Args = { args: readonly [readonly ['a', 'b']]; flattenarrayargs: '{var:flatten}' };
type FlatLogical = Assert<Equal<ScriptArgumentsOf<Script<true>, Args>, ['a', 'b']>>;
type FlatArgv = Assert<Equal<ScriptArgumentsOf<Script<true>, Args, 'argv'>, ['a', 'b']>>;
type NestedLogical = Assert<Equal<ScriptArgumentsOf<Script<false>, Args>, readonly [readonly ['a', 'b']]>>;
type UncertainLogical = Assert<Equal<ScriptArgumentsOf<Script<boolean>, Args>, ['a', 'b'] | readonly [readonly ['a', 'b']]>>;
type InvalidFlatten = Assert<Equal<ScriptArgumentsOf<Script<number>, Args>, never>>;
type ScriptRuns = Assert<Equal<ApplyAction<Script<true>, Args & { type: 'script'; src: 'flat.js' }>['phase'], 'active'>>;
type ScriptMismatch = Assert<Equal<ApplyAction<Script<false>, Args & { type: 'script'; src: 'flat.js' }>, never>>;
type ScriptUncertain = Assert<Equal<ApplyAction<Script<boolean>, Args & { type: 'script'; src: 'flat.js' }>, never>>;
defineUI.withContract<{ variables: { flatten: true }; scripts: { 'flat.js': { args: readonly ['a', 'b']; result: {} } } }>()({ window: { root: {
  events: { action: { type: 'script', src: 'flat.js', args: [['a', 'b']], flattenarrayargs: '{var:flatten}' } },
} } });

// Finish contracts describe the effective output args, after recursive flattening.
type FlatFinish = StateOf<UI, { finish: { args: readonly ['a', 'b'] } }>;
defineActions<FlatFinish>()({ finish: { args: [['a', 'b']], flattenarrayargs: true } });
// @ts-expect-error Flattening cannot satisfy a nested output-argument contract.
defineActions<StateOf<UI, { finish: { args: readonly [readonly ['a', 'b']] } }>>()({ finish: { args: [['a', 'b']], flattenarrayargs: true } });
defineActions<StateOf<UI, { variables: { flatten: true }; finish: { args: readonly ['a', 'b'] } }>>()({
  finish: { args: [['a', 'b']], flattenarrayargs: '{var:flatten}' },
});
// @ts-expect-error Unknown flattening must satisfy every possible downstream argument layout.
defineActions<StateOf<UI, { variables: { flatten: boolean }; finish: { args: readonly ['a', 'b'] } }>>()({ finish: { args: [['a', 'b']], flattenarrayargs: '{var:flatten}' } });
defineActions<StateOf<UI, { finish: { args: readonly ['a'] } }>>()({ finish: { args: 'a' } });
