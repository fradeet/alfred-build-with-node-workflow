import { defineUI, defineActions } from 'alfred-ui-types';
import type {
  StateOf, RegistryOf, ValueOf, ResolveInput, ActionContext, VariablesOf, VariableValuesOf,
  VariableReference, ScriptVariablesOf, PossibleScriptVariablesOf, ScriptEnvironmentOf,
  ApplyJSONActions, ApplyAction, ApplyActions, InsertRegistry, RemoveRegistry, ReplaceRegistry,
  ScriptArgumentsOf, SheetRegistryOf,
} from 'alfred-ui-types';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;
type Contract = { variables: { mode: 'all' | 'favourites'; enabled: boolean } };
const ui = defineUI.withContract<Contract>()({
  variables: { mode: 'all', enabled: false },
  variablesconfig: { mode: { scriptenv: true } },
  window: { id: 'main', root: { id: 'content', components: [
    { type: 'checkbox', id: 'remember', checked: '{var:enabled}' },
    { type: 'label', id: 'status', text: 'Waiting' },
    { id: 'group', components: [{ type: 'label', id: 'child', text: 'Child' }] },
  ] } },
});
type S0 = StateOf<typeof ui, Contract>;
type Names = Assert<Equal<VariablesOf<typeof ui, Contract>, 'mode' | 'enabled'>>;
type Mode = Assert<Equal<VariableValuesOf<typeof ui, Contract>['mode'], 'all' | 'favourites'>>;
type Env = Assert<Equal<ScriptVariablesOf<typeof ui>, 'mode'>>;
type Checked = Assert<Equal<ValueOf<S0, '{value:remember.checked}'>, boolean>>;
type Text = Assert<Equal<ValueOf<S0, '{value:status.text}'>, string>>;
type Wrong = Assert<Equal<ValueOf<S0, '{value:remember.text.invalid}'>, never>>;
type Composite = Assert<Equal<ResolveInput<S0, 'Enabled: {var:enabled}'>, string>>;
type Whole = Assert<Equal<ResolveInput<S0, '{var:enabled}'>, boolean>>;
type Multiple = Assert<Equal<ResolveInput<S0, '{var:mode}/{var:enabled}'>, string>>;
type Missing = Assert<Equal<ResolveInput<S0, '{var:missing}'>, never>>;
type InitialGetter = Assert<Equal<ResolveInput<S0, '{value:remember.checked}', 'initial'>, never>>;
type PulseGetter = Assert<Equal<ResolveInput<S0, '{value:remember.checked}', 'pulse'>, never>>;
type PulseComposite = Assert<Equal<ResolveInput<S0, 'Mode {var:mode}', 'pulse'>, never>>;
type Self = Assert<Equal<ValueOf<ActionContext<S0, { type: 'checkbox' }>, '{value:self.checked}'>, boolean>>;
const ref: VariableReference<typeof ui, Contract> = '{var:mode}';
// @ts-expect-error Declared names are closed when explicitly requested.
const missingRef: VariableReference<typeof ui, Contract> = '{var:missing}';
type DynamicEnv = { variablesconfig: { definite: { scriptenv: true }; possible: { scriptenv: boolean }; absent: {} } };
type DefiniteEnv = Assert<Equal<ScriptVariablesOf<DynamicEnv>, 'definite'>>;
type PossibleEnv = Assert<Equal<PossibleScriptVariablesOf<DynamicEnv>, 'definite' | 'possible'>>;
const environment: ScriptEnvironmentOf<DynamicEnv> = { definite: '1' };

const inserted = defineActions<S0>()({
  // Deliberately reverse JS key order: insert must still run before update.
  update: { ids: { editor: { text: 'Ready' } } },
  insert: { ids: { content: [{ type: 'textarea', id: 'editor', text: '' }] } },
});
type S1 = ApplyJSONActions<S0, typeof inserted>;
type Editor = Assert<Equal<ValueOf<S1, '{value:editor.text}'>, string>>;
type InsertedIDs = Assert<Equal<keyof RegistryOf<S1>, keyof RegistryOf<S0> | 'editor'>>;
// @ts-expect-error The component does not exist in the initial state.
defineActions<S0>()({ update: { ids: { editor: { text: 'Too early' } } } });
// @ts-expect-error Label does not have a caret function.
defineActions<S0>()({ functions: { ids: { status: 'caretend' } } });
const replaced = defineActions<S1>()({
  replace: { ids: { status: { type: 'textarea', text: 'Details' } } },
  functions: { ids: { status: 'caretend' } },
});
type S2 = ApplyJSONActions<S1, typeof replaced>;
type NewKind = Assert<Equal<RegistryOf<S2>['status']['type'], 'textarea'>>;
const removed = defineActions<S2>()({ remove: { ids: 'group' } });
type S3 = ApplyJSONActions<S2, typeof removed>;
type DescendantsGone = Assert<Equal<Extract<keyof RegistryOf<S3>, 'group' | 'child'>, never>>;
// @ts-expect-error A removed descendant cannot be updated.
defineActions<S3>()({ update: { ids: { child: { text: 'Gone' } } } });
// @ts-expect-error remove runs before update in the same commands object.
defineActions<S2>()({ update: { ids: { child: { text: 'Gone' } } }, remove: { ids: 'group' } });
// @ts-expect-error An insert target must be a view.
defineActions<S0>()({ insert: { ids: { status: [{ type: 'label' }] } } });
// @ts-expect-error Reusing an existing ID introduces a duplicate.
defineActions<S0>()({ insert: { ids: { content: [{ type: 'label', id: 'remember' }] } } });
// @ts-expect-error Parent/descendant replacement order is not specified by the protocol.
defineActions<S0>()({ replace: { ids: { group: { type: 'label' }, child: { type: 'label' } } } });
type ExplicitID = ApplyJSONActions<S0, { replace: { ids: { status: { type: 'textarea'; id: 'details' } } } }>;
type Renamed = Assert<Equal<Extract<keyof RegistryOf<ExplicitID>, 'status' | 'details'>, 'details'>>;
type NoRetain = ApplyJSONActions<S0, { replace: { retainids: false; ids: { status: { type: 'label' } } } }>;
type NoOldID = Assert<Equal<Extract<keyof RegistryOf<NoRetain>, 'status'>, never>>;
type ReplaceGroup = ApplyJSONActions<S0, { replace: { ids: { group: { type: 'label' } } } }>;
type OldChildGone = Assert<Equal<Extract<keyof RegistryOf<ReplaceGroup>, 'child'>, never>>;
type InsertProjection = Assert<Equal<keyof InsertRegistry<S0, { ids: { content: readonly [{ type: 'label'; id: 'extra' }] } }>, keyof RegistryOf<S0> | 'extra'>>;
type RemoveProjection = Assert<Equal<Extract<keyof RemoveRegistry<S0, 'group'>, 'group' | 'child'>, never>>;
type ReplaceProjection = Assert<Equal<ReplaceRegistry<S0, 'status', { type: 'textarea' }>['status']['type'], 'textarea'>>;

const border = defineActions<S0>()({ update: { ids: { content: { layout: 'border' } } } });
type BorderState = ApplyJSONActions<S0, typeof border>;
// @ts-expect-error A later insertion sees the updated layout.
defineActions<BorderState>()({ insert: { ids: { content: [{ type: 'label', id: 'edge' }] } } });
defineActions<BorderState>()({ insert: { ids: { content: [{ type: 'label', constraints: { region: 'top' } }] } } });
const finished = defineActions<S3>()({ finish: { args: ['ok'] } });
type Finished = ApplyJSONActions<S3, typeof finished>;
type Ended = Assert<Equal<Finished['phase'], 'finished'>>;
type NoRegistry = Assert<Equal<keyof RegistryOf<Finished>, never>>;
// @ts-expect-error A finished UI cannot process another command.
defineActions<Finished>()({ copy: { src: 'late' } });
type InvalidResult = Assert<Equal<ApplyJSONActions<S0, { update: { ids: { missing: { text: 'x' } } } }>, never>>;

const sheet = defineActions<S0>()({ sheet: { id: 'settings', root: { type: 'label', id: 'sheetTitle', text: 'Settings' } } });
type SheetState = ApplyJSONActions<S0, typeof sheet>;
type SheetScope = Assert<Equal<keyof SheetRegistryOf<SheetState, 'settings'>, 'sheetTitle'>>;
type SheetNotGlobal = Assert<Equal<Extract<keyof RegistryOf<SheetState>, 'sheetTitle'>, never>>;
defineActions<SheetState>()({ sheet: { close: 'settings' } });
// @ts-expect-error No such sheet has been opened.
defineActions<S0>()({ sheet: { close: 'settings' } });

type UnknownScript = ApplyAction<S0, { type: 'script'; src: 'unknown.js' }>;
type UnknownLifecycle = Assert<Equal<UnknownScript['phase'], 'unknown'>>;
type Async = ApplyAction<S0, { type: 'json'; async: true; src: {} }>;
type AsyncLifecycle = Assert<Equal<Async['phase'], 'unknown'>>;
type Sequence = ApplyActions<S0, readonly [
  { type: 'json'; src: { replace: { ids: { status: { type: 'textarea' } } } } },
  { type: 'function'; src: 'status'; args: 'caretend' },
]>;
type SequenceKind = Assert<Equal<RegistryOf<Sequence>['status']['type'], 'textarea'>>;
type ScriptState = StateOf<typeof ui, Contract & { scripts: {
  'load.js': { args: readonly ['load', boolean]; result: { update: { ids: { status: { text: string } } } } };
} }>;
type DeclaredScript = ApplyAction<ScriptState, { type: 'script'; src: 'load.js'; args: readonly ['load', '{var:enabled}'] }>;
type ScriptStillActive = Assert<Equal<DeclaredScript['phase'], 'active'>>;
type InvalidScript = Assert<Equal<ApplyAction<ScriptState, { type: 'script'; src: 'load.js'; args: readonly ['wrong'] }>, never>>;
type Logical = Assert<Equal<ScriptArgumentsOf<S0, { args: readonly ['load', '{var:enabled}'] }>, readonly ['load', boolean]>>;
type Transported = Assert<Equal<ScriptArgumentsOf<S0, { args: readonly ['load', '{var:enabled}'] }, 'argv'>, readonly ['load', string]>>;

void [ui, inserted, replaced, removed, border, finished, sheet, ref, missingRef, environment];
