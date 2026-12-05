import { defineUI, defineActions } from 'alfred-ui-types';
import type { StateOf, RegistryOf, ApplyJSONActions, ApplyAction, ApplyActions, ValueOf, ResolveInput } from 'alfred-ui-types';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;

// 1. Membership is checked only when preprocessing leaves a definite choice set.
defineUI({ variables: { choice: 'apple' }, window: { root: {
  type: 'picker', items: [{ value: '{var:choice}' }], selected: 'apple',
} } });
defineUI({ window: { root: { type: 'picker', items: [{ value: '{var:external}' }], selected: 'apple' } } });
defineUI.withContract<{ variables: { choice: 'apple' } }>()({ window: { root: {
  type: 'picker', items: [{ value: '{var:choice}' }], selected: 'apple',
} } });
// @ts-expect-error Fully known choices still reject a missing selection.
defineUI.withContract<{ variables: { choice: 'apple' } }>()({ window: { root: { type: 'picker', items: [{ value: '{var:choice}' }], selected: 'pear' } } });
type Picker = { window: { root: { type: 'picker'; id: 'pick'; items: readonly [{ value: '{var:choice}' }] } } };
type KnownChoices = Assert<Equal<ValueOf<StateOf<Picker, { variables: { choice: 'apple' }; closedPickers: true }>, '{value:pick.selected.value}'>, 'apple'>>;
type UnknownChoices = Assert<Equal<ValueOf<StateOf<Picker, { closedPickers: true }>, '{value:pick.selected.value}'>, string>>;
type MixedChoices = StateOf<{ window: { root: { type: 'picker'; id: 'pick'; items: readonly [
  { value: 'known' }, { value: '{var:external}' },
] } } }, { closedPickers: true }>;
type OpenMixedChoices = Assert<Equal<ValueOf<MixedChoices, '{value:pick.selected.value}'>, string>>;
// @ts-expect-error Resolved selection values are checked when both sides are known.
defineUI.withContract<{ variables: { choice: 'pear' } }>()({ window: { root: { type: 'picker', items: [{ value: 'apple' }], selected: '{var:choice}' } } });
type LiteralPlaceholderChoice = StateOf<Picker, { variables: { choice: '{var:literal}' }; closedPickers: true }>;
type NoSecondProcessing = Assert<Equal<ValueOf<LiteralPlaceholderChoice, '{value:pick.selected.value}'>, '{var:literal}'>>;
type ChangingChoice = StateOf<Picker, { variables: { choice: 'apple' | 'pear' }; closedPickers: true }>;
type ChoiceChanged = ApplyJSONActions<ChangingChoice, { variables: { choice: 'pear' } }>;
type FrozenOptionBinding = Assert<Equal<ValueOf<ChoiceChanged, '{value:pick.selected.value}'>, 'apple' | 'pear'>>;

// 2. Initial variables are raw JSON, even when strings look like placeholders.
defineUI.withContract<{ variables: { literal: string; nested: { values: readonly string[] } } }>()({
  variables: { literal: '{var:notAReference}', nested: { values: ['{value:missing.text}', '{file:missing.json}'] } },
  window: { root: {} },
});
// @ts-expect-error Literal placeholder text is still a string, not a boolean.
defineUI.withContract<{ variables: { flag: boolean } }>()({ variables: { flag: '{var:flag}' }, window: { root: {} } });
// @ts-expect-error Ordinary raw values still obey the declared contract.
defineUI.withContract<{ variables: { count: number } }>()({ variables: { count: 'wrong' }, window: { root: {} } });

type RootUI = { window: { id: 'main'; root: { id: 'root'; components: readonly [{ type: 'label'; id: 'old' }] } } };
type Base = StateOf<RootUI>;
type Loading<Flag> = StateOf<RootUI, { variables: { background: Flag }; scripts: {
  'load.js': { result: { insert: { ids: { root: readonly [{ type: 'label'; id: 'later' }] } } } };
} }>;

// 3. A placeholder flag must not make an asynchronous result appear completed.
type Async = ApplyAction<Loading<true>, { type: 'script'; src: 'load.js'; async: '{var:background}' }>;
type AsyncPhase = Assert<Equal<Async['phase'], 'unknown'>>;
// @ts-expect-error The async script has not completed the insertion.
defineActions<Async>()({ update: { ids: { later: { text: 'Too early' } } } });
type Sync = ApplyAction<Loading<false>, { type: 'script'; src: 'load.js'; async: '{var:background}' }>;
type SyncPhase = Assert<Equal<Sync['phase'], 'active'>>;
type SyncID = Assert<Equal<Extract<keyof RegistryOf<Sync>, 'later'>, 'later'>>;
type MaybeAsync = ApplyAction<Loading<boolean>, { type: 'script'; src: 'load.js'; async: '{var:background}' }>;
type MaybeAsyncPhase = Assert<Equal<MaybeAsync['phase'], 'unknown'>>;
type DefaultSync = ApplyAction<Loading<true>, { type: 'script'; src: 'load.js' }>;
type DefaultSyncPhase = Assert<Equal<DefaultSync['phase'], 'active'>>;
type InvalidAsync = Assert<Equal<ApplyAction<Loading<number>, { type: 'script'; src: 'load.js'; async: '{var:background}' }>, never>>;
type UnknownAsync = ApplyAction<Base, { type: 'json'; src: {}; async: '{var:external}' }>;
type UnknownAsyncPhase = Assert<Equal<UnknownAsync['phase'], 'unknown'>>;
type PrematureSequence = Assert<Equal<ApplyActions<Loading<true>, readonly [
  { type: 'script'; src: 'load.js'; async: '{var:background}' },
  { type: 'json'; src: { update: { ids: { later: { text: 'Too early' } } } } },
]>, never>>;

// 4. finish reads the state after insert/remove/replace, independently of its output contract.
const finishInserted = defineActions<Base>()({
  insert: { ids: { root: [{ type: 'textfield', id: 'new', text: 'New' }] } },
  finish: { args: ['{value:new.text}'] },
});
type Finished = Assert<Equal<ApplyJSONActions<Base, typeof finishInserted>['phase'], 'finished'>>;
// @ts-expect-error old no longer exists at the finish step.
defineActions<Base>()({ remove: { ids: 'old' }, finish: { args: ['{value:old.text}'] } });
type WithFinishContract = StateOf<RootUI, { finish: { args: readonly string[] } }>;
defineActions<WithFinishContract>()(finishInserted);
// @ts-expect-error A finish contract does not change reference legality.
defineActions<WithFinishContract>()({ remove: { ids: 'old' }, finish: { args: ['{value:old.text}'] } });
defineActions<Base>()({ replace: { ids: { old: { type: 'progress', progress: 0.5 } } }, finish: { args: ['{value:old.progress}'] } });
// @ts-expect-error The replacement has progress getters rather than label getters.
defineActions<Base>()({ replace: { ids: { old: { type: 'progress' } } }, finish: { args: ['{value:old.text}'] } });
defineActions<Base>()({ variables: { saved: '{value:old.text}' }, remove: { ids: 'old' }, finish: { args: ['{var:saved}'] } });

// 5. Nullability is preserved only after establishing that a path exists.
type List = StateOf<{ window: { root: { type: 'dataview'; id: 'list'; data: { src: readonly [] } } } }, {
  rows: { list: { uid: string; category: string; extra?: { title: string }; 'literal.key': number } };
}>;
type Missing = Assert<Equal<ValueOf<List, '{value:list.selected.missing}'>, never>>;
type Category = Assert<Equal<ValueOf<List, '{value:list.selected.category}'>, string | null>>;
type OptionalTitle = Assert<Equal<ValueOf<List, '{value:list.selected.extra.title}'>, string | null | undefined>>;
type OptionalMissing = Assert<Equal<ValueOf<List, '{value:list.selected.extra.missing}'>, never>>;
type Dotted = Assert<Equal<ValueOf<List, '{value:list.selected.literal.key}'>, number | null>>;
// @ts-expect-error null cannot make an invalid path legal.
defineActions<List>()({ finish: { args: ['{value:list.selected.missing}'] } });

// 6. An unknown retain flag keeps both identity outcomes; explicit new IDs always win.
type Retain<Flag> = StateOf<RootUI, { variables: { retain: Flag } }>;
type Replace = { replace: { retainids: '{var:retain}'; ids: { old: { type: 'textarea' } } } };
type NoRetain = ApplyJSONActions<Retain<false>, Replace>;
type GoneID = Assert<Equal<Extract<keyof RegistryOf<NoRetain>, 'old'>, never>>;
// @ts-expect-error A false retain flag removes the old ID.
defineActions<Retain<false>>()({ replace: { retainids: '{var:retain}', ids: { old: { type: 'textarea' } } }, functions: { ids: { old: 'caretend' } } });
type YesRetain = ApplyJSONActions<Retain<true>, Replace>;
type KeptID = Assert<Equal<RegistryOf<YesRetain>['old']['type'], 'textarea'>>;
type MaybeRetain = ApplyJSONActions<Retain<boolean>, Replace>;
type NoGuaranteedID = Assert<Equal<Extract<keyof RegistryOf<MaybeRetain>, 'old'>, never>>;
type UnknownRetain = ApplyJSONActions<Base, Replace>;
type NoUnknownGuarantee = Assert<Equal<Extract<keyof RegistryOf<UnknownRetain>, 'old'>, never>>;
type InvalidRetain = Assert<Equal<ApplyJSONActions<Retain<number>, Replace>, never>>;
type ExplicitID = ApplyJSONActions<Retain<false>, { replace: { retainids: '{var:retain}'; ids: { old: { type: 'textarea'; id: 'new' } } } }>;
type NewID = Assert<Equal<Extract<keyof RegistryOf<ExplicitID>, 'old' | 'new'>, 'new'>>;

// 7. Resolving the ids object must not hide a window close.
type Calls = StateOf<RootUI, { variables: { closers: { main: 'close' }; harmless: { main: 'zoom' }; command: { ids: { main: 'close' } } } }>;
const close = defineActions<Calls>()({ functions: { ids: '{var:closers}' } });
type Closed = ApplyJSONActions<Calls, typeof close>;
type ClosedPhase = Assert<Equal<Closed['phase'], 'unknown'>>;
// @ts-expect-error A possibly closed UI is not an active state.
defineActions<Closed>()({ update: { ids: { old: { text: 'Too late' } } } });
type Zoom = ApplyJSONActions<Calls, { functions: { ids: '{var:harmless}' } }>;
type ZoomPhase = Assert<Equal<Zoom['phase'], 'active'>>;
type EntireCommand = ApplyJSONActions<Calls, { functions: '{var:command}' }>;
type EntireCommandPhase = Assert<Equal<EntireCommand['phase'], 'unknown'>>;
type UnknownMap = ApplyJSONActions<Base, { functions: { ids: '{var:external}' } }>;
type UnknownMapPhase = Assert<Equal<UnknownMap['phase'], 'unknown'>>;
type WidenedMap = StateOf<RootUI & { variables: { closers: { main: 'close' } } }>;
type WidenedClosed = ApplyJSONActions<WidenedMap, { functions: { ids: '{var:closers}' } }>;
type WidenedClosedPhase = Assert<Equal<WidenedClosed['phase'], 'unknown'>>;
type BadMap = StateOf<RootUI, { variables: { bad: { main: 'not-a-function' } } }>;
type RejectedMap = Assert<Equal<ApplyJSONActions<BadMap, { functions: { ids: '{var:bad}' } }>, never>>;

// 8. Replacement children use the effective post-update layout, including optional patches.
type Border = StateOf<{ window: { root: { id: 'panel'; layout: 'border'; components: readonly [] } } }>;
// @ts-expect-error A border child needs region even when supplied through update.
defineActions<Border>()({ update: { ids: { panel: { components: [{ type: 'label' }] } } } });
defineActions<Border>()({ update: { ids: { panel: { components: [{ type: 'label', constraints: { region: 'top' } }] } } } });
defineActions<Border>()({ update: { ids: { panel: { layout: 'inline', components: [{ type: 'label' }] } } } });
type Inline = StateOf<{ window: { root: { id: 'panel'; layout: 'inline' } } }>;
// @ts-expect-error The new layout, not the old inline layout, controls child requirements.
defineActions<Inline>()({ update: { ids: { panel: { layout: 'border', components: [{ type: 'label' }] } } } });
// @ts-expect-error A flex child needs grid.
defineActions<Inline>()({ update: { ids: { panel: { layout: 'flex', components: [{ type: 'label' }] } } } });
defineActions<Inline>()({ update: { ids: { panel: { layout: 'flex', components: [{ type: 'label', constraints: { grid: { row: 0, col: 0 } } }] } } } });
declare const optionalLayout: { layout?: 'inline'; components: readonly [{ type: 'label' }] };
// @ts-expect-error Omitting the optional layout patch leaves the old border layout possible.
defineActions<Border>()({ update: { ids: { panel: optionalLayout } } });
type DynamicChildren = StateOf<{ window: { root: { id: 'panel'; layout: 'border' } } }, {
  variables: { children: readonly [{ type: 'label' }] };
}>;
// @ts-expect-error Known children supplied by a variable obey the same parent constraints.
defineActions<DynamicChildren>()({ update: { ids: { panel: { components: '{var:children}' } } } });
type DynamicLayout = StateOf<{ window: { root: { id: 'panel'; layout: 'border' } } }, {
  variables: { layout: 'inline' };
}>;
defineActions<DynamicLayout>()({ update: { ids: { panel: { layout: '{var:layout}', components: [{ type: 'label' }] } } } });

void [finishInserted, close];
