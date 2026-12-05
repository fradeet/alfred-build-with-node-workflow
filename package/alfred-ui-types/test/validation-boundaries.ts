import { defineUI, defineActions } from 'alfred-ui-types';
import type { StateOf, ApplyJSONActions, ValueOf } from 'alfred-ui-types';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;

type UI = { window: { id: 'main'; root: { id: 'root'; components: readonly [{ type: 'textarea'; id: 'editor' }] } } };
type Open = StateOf<UI>;

// Unknown values do not disable capability checks for known map entries or array elements.
// @ts-expect-error zoom is unsupported by textarea, regardless of the other entry.
defineActions<Open>()({ functions: { ids: { main: '{var:external}', editor: 'zoom' } } });
// @ts-expect-error A known array element is checked even alongside an unknown element.
defineActions<Open>()({ functions: { ids: { editor: ['{var:external}', 'zoom'] } } });
// @ts-expect-error Known arrays are still checked when another map entry is unknown.
defineActions<Open>()({ functions: { ids: { main: '{var:external}', editor: ['scrolltop', 'zoom'] } } });
// @ts-expect-error An unresolved function does not allow unknown target IDs.
defineActions<Open>()({ functions: { ids: { missing: '{var:external}' } } });
defineActions<Open>()({ functions: { ids: { main: '{var:external}', editor: 'scrolltop' } } });
defineActions<Open>()({ functions: { ids: { editor: ['{var:external}', 'scrolltop'] } } });
type PartialClose = ApplyJSONActions<Open, { functions: { ids: { main: '{var:external}'; editor: 'scrolltop' } } }>;
type UnknownWindowLifecycle = Assert<Equal<PartialClose['phase'], 'unknown'>>;
type PartialEditor = ApplyJSONActions<Open, { functions: { ids: { editor: readonly ['{var:external}', 'scrolltop'] } } }>;
type ActiveEditorLifecycle = Assert<Equal<PartialEditor['phase'], 'active'>>;
type InvalidPartial = Assert<Equal<ApplyJSONActions<Open, {
  functions: { ids: { editor: readonly ['{var:external}', 'zoom'] } };
}>, never>>;
type Contracted = StateOf<UI, { variables: { external: string; allowed: 'scrolltop'; bad: 'zoom' } }>;
// @ts-expect-error A broad contracted function does not excuse a known unsupported name.
defineActions<Contracted>()({ functions: { ids: { editor: ['{var:external}', '{var:bad}'] } } });
defineActions<Contracted>()({ functions: { ids: { editor: ['{var:external}', '{var:allowed}'] } } });

// Dynamic finish commands validate references at the final state before becoming uncertain.
type Closed = StateOf<UI, {
  variables: { payload: { args: readonly ['ok'] } };
  files: { 'known.json': { args: readonly ['ok'] } };
}>;
// @ts-expect-error The closed variable contract has no missing variable.
defineActions<Closed>()({ finish: '{var:missing}' });
// @ts-expect-error The declared file table has no missing.json.
defineActions<Closed>()({ finish: '{file:missing.json}' });
// @ts-expect-error Composite finish inputs must validate every getter.
defineActions<Closed>()({ finish: '{var:payload} / {value:editor.missing}' });
// @ts-expect-error finish runs after remove, including when its input is dynamic text.
defineActions<Closed>()({ remove: { ids: 'editor' }, finish: '{var:payload} / {value:editor.text}' });
defineActions<Closed>()({ finish: '{var:payload}' });
defineActions<Closed>()({ finish: '{file:known.json}' });
defineActions<Open>()({ finish: '{var:external}' });
defineActions<Closed>()({
  insert: { ids: { root: [{ type: 'textfield', id: 'new' }] } },
  finish: '{var:payload} / {value:new.text}',
});
type InvalidFinish = Assert<Equal<ApplyJSONActions<Closed, { finish: '{var:missing}' }>, never>>;
type UnknownFinish = Assert<Equal<ApplyJSONActions<Open, { finish: '{var:external}' }>['phase'], 'unknown'>>;

// An empty choice set is known, unlike an unresolved runtime choice set.
// @ts-expect-error A picker with no choices cannot initially select apple.
defineUI({ window: { root: { type: 'picker', items: [], selected: 'apple' } } });
// @ts-expect-error An empty picker cannot select even an empty string.
defineUI({ window: { root: { type: 'picker', items: [], selected: '' } } });
// @ts-expect-error Explicit contracts preserve the same empty-set validation.
defineUI.withContract<{}>()({ window: { root: { type: 'picker', items: [], selected: 'apple' } } });
defineUI({ window: { root: { type: 'picker', items: [] } } });
defineUI({ window: { root: { type: 'picker', items: [{ value: '{var:external}' }], selected: 'apple' } } });
type EmptyUI = { window: { root: { type: 'picker'; id: 'pick'; items: readonly [] } } };
type EmptyClosed = Assert<Equal<ValueOf<StateOf<EmptyUI, { closedPickers: true }>, '{value:pick.selected.value}'>, never>>;
type EmptyOpen = Assert<Equal<ValueOf<StateOf<EmptyUI>, '{value:pick.selected.value}'>, string>>;
type ExternalUI = { window: { root: { type: 'picker'; id: 'pick'; items: '{var:items}' } } };
type ResolvedEmpty = StateOf<ExternalUI, { variables: { items: readonly [] }; closedPickers: true }>;
type ResolvedEmptyChoice = Assert<Equal<ValueOf<ResolvedEmpty, '{value:pick.selected.value}'>, never>>;
type UnresolvedChoices = Assert<Equal<ValueOf<StateOf<ExternalUI, { closedPickers: true }>, '{value:pick.selected.value}'>, string>>;
