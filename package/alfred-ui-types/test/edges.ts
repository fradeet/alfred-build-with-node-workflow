import { defineUI, defineActions } from 'alfred-ui-types';
import type { StateOf, ApplyJSONActions, ApplyAction, RegistryOf, TypedTemplateParameters, JSONActions, ValueOf, UIDiagnostics, ScriptArgumentsOf, ResolveInput } from 'alfred-ui-types';
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;
type S = StateOf<{ window: { id: 'window'; root: { components: readonly [
  { type: 'checkbox'; id: 'toggle' }, { type: 'label'; id: 'label' },
] } } }, { variables: { mode: string; flag: boolean } }>;
// @ts-expect-error Update placeholder results are checked against the actual setter.
defineActions<S>()({ update: { ids: { toggle: { checked: '{var:mode}' } } } });
defineActions<S>()({ update: { ids: { toggle: { checked: '{var:flag}' } } } });
// @ts-expect-error Commands must capture getters into variables before UI mutations.
defineActions<S>()({ update: { ids: { toggle: { checked: '{value:toggle.checked}' } } } });
defineActions<S>()({ variables: { flag: '{value:toggle.checked}' }, update: { ids: { toggle: { checked: '{var:flag}' } } } });
// @ts-expect-error Ordinary JSON copy content is not a getter processing context.
defineActions<S>()({ copy: { src: '{value:label.text}' } });
defineActions<S>()({ update: { ids: { toggle: { events: { action: { type: 'log', args: '{value:self.checked}' } } } } } });
// @ts-expect-error Updating events keeps the target component self type.
defineActions<S>()({ update: { ids: { toggle: { events: { action: { type: 'log', args: '{value:self.progress}' } } } } } });
type BadUnion = Assert<Equal<ApplyJSONActions<S, {} | { update: { ids: { missing: { text: string } } } }>, never>>;
type MixedValue = StateOf<{ window: { root: { type: 'checkbox'; id: 'toggle' } } }, { variables: { mixed: string | boolean } }>;
// @ts-expect-error Every possible resolved value must satisfy the destination setter.
defineActions<MixedValue>()({ update: { ids: { toggle: { checked: '{var:mixed}' } } } });
type RemoveEither = ApplyJSONActions<S, { remove: { ids: 'toggle' | 'label' } }>;
type RemoveEitherKeepsOne = Assert<Equal<RemoveEither extends { tree: { components: readonly [unknown] } } ? true : false, true>>;
type RemoveBoth = ApplyJSONActions<S, { remove: { ids: readonly ['toggle', 'label'] } }>;
type BothGone = Assert<Equal<keyof RegistryOf<RemoveBoth>, 'window'>>;
type OptionalMap = ApplyJSONActions<S, { replace: { ids: { label?: { type: 'textarea' } } } }>;
type OptionalMapNotNoop = Assert<Equal<Extract<keyof RegistryOf<OptionalMap>, 'label'>, never>>;
type OptionalTargets = ApplyJSONActions<S, { remove: { ids?: 'toggle' } }>;
type OptionalTargetsUnknown = Assert<Equal<OptionalTargets['phase'], 'unknown'>>;
type FnState = StateOf<{ window: { root: { type: 'picker'; id: 'picker'; items: readonly [{ value: 'a' }] } } }, {
  variables: { good: 'selectnext' | 'selectfirst'; bad: number };
}>;
type ValidFunctionVariable = Assert<Equal<ApplyAction<FnState, { type: 'function'; src: 'picker'; args: '{var:good}' }>['phase'], 'active'>>;
type InvalidFunctionVariable = Assert<Equal<ApplyAction<FnState, { type: 'function'; src: 'picker'; args: '{var:bad}' }>, never>>;
defineActions<FnState>()({ functions: { ids: { picker: '{var:good}' } } });
// @ts-expect-error JSON functions also check resolved names against their target.
defineActions<FnState>()({ functions: { ids: { picker: '{var:bad}' } } });
type Root = StateOf<{ window: { root: { id: 'root'; layout: 'border' } } }>;
type OptionalLayout = ApplyJSONActions<Root, { update: { ids: { root: { layout?: 'inline' } } } }>;
// @ts-expect-error The old border layout remains possible when the patch is omitted.
defineActions<OptionalLayout>()({ insert: { ids: { root: [{ type: 'label' }] } } });
defineActions<OptionalLayout>()({ insert: { ids: { root: [{ type: 'label', constraints: { region: 'top' } }] } } });
// @ts-expect-error An invalid previous transition cannot be used as a valid empty state.
defineActions<never>()({ copy: { src: 'invalid' } });
type BadActionUnion = Assert<Equal<ApplyAction<S, { type: 'log' } | { type: 'function'; src: 'toggle'; args: 'reload' }>, never>>;
type BroadCommands = ApplyJSONActions<S, JSONActions>;
type BroadUncertain = Assert<Equal<BroadCommands['phase'], 'unknown'>>;
type OptionalCommand = ApplyJSONActions<S, { remove?: { ids: 'toggle' } }>;
type OptionalUncertain = Assert<Equal<OptionalCommand['phase'], 'unknown'>>;
type AsyncFlag = ApplyAction<S, { type: 'json'; src: {}; async: boolean }>;
type PossibleAsync = Assert<Equal<AsyncFlag['phase'], 'unknown'>>;
type Closing = ApplyJSONActions<S, { functions: { ids: { window: 'close' } } }>;
type ClosingUnknown = Assert<Equal<Closing['phase'], 'unknown'>>;
type WindowCloseAction = ApplyAction<S, { type: 'function'; src: 'window'; args: 'close' }>;
type ClosingActionUnknown = Assert<Equal<WindowCloseAction['phase'], 'unknown'>>;
type External = StateOf<{ window: { root: {} } }, { references: { external: { type: 'label' } } }>;
type ExternalRemoved = ApplyJSONActions<External, { remove: { ids: 'external' } }>;
type ExternalNotRetained = Assert<Equal<keyof RegistryOf<ExternalRemoved>, never>>;
type ArrayState = StateOf<{ window: { root: { id: 'root'; components: readonly { type: 'label'; id: 'possible' }[] } } }>;
type ArrayMembership = Assert<Equal<keyof RegistryOf<ArrayState>, 'root'>>;
type ConditionalState = StateOf<{ window: { root: { components: readonly [
  { type: 'label'; id: 'a' } | { type: 'label'; id: 'b' },
  { type: 'label'; id: 'common' } | { type: 'textarea'; id: 'common' },
] } } }>;
type CommonIDs = Assert<Equal<keyof RegistryOf<ConditionalState>, 'common'>>;
// @ts-expect-error Window and main component IDs cannot collide in the same scope.
defineUI({ window: { id: 'same', root: { id: 'same' } } });
// @ts-expect-error Insertion also checks IDs against the window ID.
defineActions<StateOf<{ window: { id: 'window'; root: { id: 'root' } } }>>()({ insert: { ids: { root: [{ type: 'label', id: 'window' }] } } });

type Toggle = { type: 'checkbox'; checked: '{param:on}' };
type ToggleParams = Assert<Equal<TypedTemplateParameters<Toggle>, { on: boolean }>>;
type TextParams = Assert<Equal<TypedTemplateParameters<{ type: 'label'; text: '{param:title}' }>, { title: string }>>;
type Conflicting = TypedTemplateParameters<{ components: readonly [
  { type: 'checkbox'; checked: '{param:p}' }, { type: 'progress'; progress: '{param:p}' },
] }>;
type Impossible = Assert<Equal<Conflicting['p'], never>>;
type Forward = { type: 'template'; src: 'toggle'; params: { on: '{param:checked}' } };
type Forwarded = Assert<Equal<TypedTemplateParameters<Forward, { toggle: Toggle }>, { checked: boolean }>>;

const templatedUI = defineUI({ templates: { label: { type: 'label', text: '{param:text}' } }, window: { root: { id: 'root' } } });
type T = StateOf<typeof templatedUI>;
const templateInsert = defineActions<T>()({ insert: { ids: { root: [{ type: 'template', src: 'label', id: 'new', params: { text: 'Hello' } }] } } });
type TemplateState = ApplyJSONActions<T, typeof templateInsert>;
type TemplateGetter = Assert<Equal<ValueOf<TemplateState, '{value:new.text}'>, string>>;
defineActions<T>()({ sheet: { id: 'sheet', root: { type: 'template', src: 'label', params: { text: 'Hello' } } } });
const finite = defineUI({ templates: { nest: { components: '{param:children}' } }, window: { root: {
  type: 'template', src: 'nest', params: { children: [{ type: 'template', src: 'nest', params: { children: [] } }] },
} } });
type Finite = Assert<Equal<StateOf<typeof finite>['uncertainty'], never>>;

type FileState = StateOf<{ window: { root: { type: 'label'; id: 'old' } } }, {
  files: { 'replace.json': { replace: { ids: { old: { type: 'textarea' } } } } };
}>;
type FileApplied = ApplyAction<FileState, { type: 'json'; src: 'replace.json' }>;
type FileKind = Assert<Equal<RegistryOf<FileApplied>['old']['type'], 'textarea'>>;
type ExternalTemplate = { files: { 'heading.json': { type: 'label'; text: '{param:title}' } } };
const externalUI = defineUI.withContract<ExternalTemplate>()({ window: { root: { id: 'root', components: [
  { type: 'template', src: 'heading.json', id: 'heading', params: { title: 'Hello' } },
] } } });
type ExternalState = StateOf<typeof externalUI, ExternalTemplate>;
type ExternalHeading = Assert<Equal<ValueOf<ExternalState, '{value:heading.text}'>, string>>;
defineActions<ExternalState>()({ insert: { ids: { root: [{ type: 'template', src: 'heading.json', params: { title: 'Next' } }] } } });
type JSONLiteral = Assert<Equal<ResolveInput<S, '{"a": true}'>, '{"a": true}'>>;
type InvalidJSONEmbedded = Assert<Equal<ResolveInput<S, '{"a": "{var:missing}"}'>, never>>;
type MissingArgument = Assert<Equal<ScriptArgumentsOf<S, { args: readonly ['{var:missing}'] }>, never>>;
// @ts-expect-error Variable objects are not preprocessed a second time.
defineUI.withContract<{ variables: { font: { size: '{var:size}' }; size: number } }>()({ window: { root: { type: 'label', font: '{var:font}' } } });
defineUI.withContract<{ variables: { font: { size: number } } }>()({ window: { root: { type: 'label', font: '{var:font}' } } });
type Findings = UIDiagnostics<{ window: { borderless: true; toolbar: {}; root: { type: 'dataview'; cols: 20; data: { src: readonly [] } } } }>;
type WarningCodes = Assert<Equal<Findings['code'], 'ignored-toolbar' | 'dataview-columns'>>;
type NoWarning = Assert<Equal<UIDiagnostics<{ window: { root: { type: 'dataview'; cols: number; data: { src: readonly [] } } } }>, never>>;

const contractUI = defineUI.withContract<{ variables: { captured: boolean } }>()({
  window: { root: { type: 'checkbox', id: 'check', events: { action: {
    type: 'json', variables: { captured: '{value:self.checked}' },
    src: { update: { ids: { check: { checked: '{var:captured}' } } } },
  } } } },
});
defineUI.withContract<{}>()({ window: { root: { id: 'container', events: { action: { type: 'json', src: {
  insert: { ids: { container: [{ type: 'label', id: 'new', text: '' }] } },
  update: { ids: { new: { text: 'Ready' } } },
} } } } } });
// @ts-expect-error Contract mode keeps function target checking without the snapshot checker.
defineUI.withContract<{}>()({ window: { root: { events: { action: { type: 'function', src: 'missing', args: 'reload' } } } } });
// @ts-expect-error Explicit contract checks the JSON command processing stage too.
defineUI.withContract<{}>()({ window: { root: { type: 'checkbox', id: 'check', events: { action: { type: 'json', src: { update: { ids: { check: { checked: '{value:self.checked}' } } } } } } } } });
// @ts-expect-error Contracted script input is checked at its UI call site.
defineUI.withContract<{ scripts: { 'load.js': { args: readonly ['load']; result: {} } } }>()({ window: { root: { events: { action: { type: 'script', src: 'load.js', args: ['wrong'] } } } } });

type Rows = StateOf<{ window: { root: { type: 'dataview'; id: 'results'; cell: { root: { type: 'label'; id: 'title' } }; data: { src: readonly [] } } } }, {
  rows: { results: { uid: string; category: string } };
}>;
// @ts-expect-error Incremental inserts keep business and binding types.
defineActions<Rows>()({ update: { ids: { results: { data: { modify: { insert: { src: [{ uid: 'one', category: 'work', 'title.text': 2 }] } } } } } } });
defineActions<Rows>()({ update: { ids: { results: { data: { modify: { insert: { src: [{ uid: 'one', category: 'work', 'title.text': 'Title' }] } } } } } } });
// @ts-expect-error Replacing a row also requires its business fields.
defineActions<Rows>()({ update: { ids: { results: { data: { modify: { replace: { srcmap: { one: { uid: 'one' } } } } } } } } });

type DialogState = ApplyJSONActions<S, { opendialog: { setvariable: 'mode' } }>;
type DialogActive = Assert<Equal<DialogState['phase'], 'active'>>;
// @ts-expect-error Multi-selection produces an array rather than a string.
defineActions<S>()({ opendialog: { setvariable: 'mode', multiselect: true } });
const callback = defineActions<S>()({ opendialog: { action: { type: 'log', args: '{value:label.text}' } } });
type Deferred = ApplyJSONActions<S, typeof callback>;
type DeferredUnknown = Assert<Equal<Deferred['phase'], 'unknown'>>;
// @ts-expect-error Invalid callback targets are still rejected.
defineActions<S>()({ opendialog: { action: { type: 'function', src: 'missing', args: 'reload' } } });

void [templateInsert, finite, contractUI, callback, externalUI];
