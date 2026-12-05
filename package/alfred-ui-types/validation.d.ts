import type { ComponentConfigFor, ComponentKind } from './component-spec.js';
import type { UIContract } from './contracts.js';
import type { UIState, StateOf, RegistryOf } from './state.js';
import type { ProcessingStage, ActionContext, ResolveInput, ScriptArgumentsOf, InputContext, PickerChoices, BoundPickerChoices } from './placeholders.js';
import type { Field, Kind, Merge, TypeIssue, IsIssue, Join, StaticID, NativeShape, ContainsNever } from './model.js';
import type { AlfredUI, Window, Pulse } from './config.js';
import type { Component } from './components.js';
import type { MenuItem } from './events.js';
import type { NormalizeTree, Duplicates, TreeIDs } from './tree.js';
import type { PreprocessingText, JSONValue } from './values.js';
import type { DataRowFor, BindingPatchFor, BindingPaths, CellRegistry } from './data-inference.js';
import type { ExactInput } from './exact.js';
import type { TransitionResult, LayoutOf, LayoutValid, Updated } from './transitions.js';
import type { JSONActions, PopupMenuCommand } from './actions.js';
import type { Action } from './actions.js';
import type { ActionFor } from './references.js';
import type { FunctionActionFor } from './references.js';

type Context<C> = InputContext<C>;
type Raw<E> = E extends PreprocessingText ? never : Exclude<E, undefined>;
type ObjectShape<E> = Exclude<NonNullable<E>, PreprocessingText>;
type ItemShape<E> = Extract<ObjectShape<E>, readonly unknown[]> extends infer A
  ? [A] extends [never] ? unknown : A extends readonly (infer I)[] ? I : unknown : unknown;
/** Keep container kind and required keys while leaving field values to their local checks. */
type Shallow<T> = T extends object ? { [K in keyof T]: unknown } : never;
type Container<E, Array extends boolean> = unknown extends E ? unknown
  : Array extends true ? Shallow<Extract<ObjectShape<E>, readonly unknown[]>>
    : Shallow<Exclude<Extract<ObjectShape<E>, object>, readonly unknown[]>>;
/** Non-object alternatives must not erase a known property type in an object union. */
type PropertyShape<E, K extends PropertyKey> = unknown extends E ? unknown
  : Field<Exclude<Extract<ObjectShape<E>, object>, readonly unknown[]>, K, never> extends infer Value
    ? [Value] extends [never] ? unknown : Value : never;
type Placeholder = 'var' | 'value' | 'data' | 'const' | 'file' | 'fileraw' | 'param';
type Resolved<V, E, C, Stage extends ProcessingStage, P extends string> = ResolveInput<Context<C>, V, Stage> extends infer R
  ? [R] extends [never] ? TypeIssue<P, 'Unknown placeholder, invalid getter, or unavailable processing stage'>
    : unknown extends R ? V : [R] extends [NativeShape<Raw<E>>] ? V : TypeIssue<P, 'Resolved value does not match the property type'> : never;
/** Field-local checks complement the basic protocol and ExactInput structural validation. */
export type CheckInput<V, E, C, Stage extends ProcessingStage, P extends string, D extends readonly unknown[] = [], Strict extends boolean = true> =
  D['length'] extends 20 ? V
  : V extends string ? V extends `${string}{${Placeholder}:${string}` ? Strict extends true ? Resolved<V, E, C, Stage, P> : V
    : V extends Raw<E> ? V : TypeIssue<P, 'Value does not match the property type'>
  : V extends readonly unknown[] ? V extends Container<E, true> ? { [K in keyof V]: CheckInput<V[K], ItemShape<E>,
    C, Stage, Join<P, Extract<K, string | number>>, [...D, 0], Strict> } : TypeIssue<P, 'Array does not match the property type'>
  : V extends object ? V extends Container<E, false> ? { [K in keyof V]: CheckInput<V[K], PropertyShape<E, K>, C, Stage,
    Join<P, Extract<K, string | number>>, [...D, 0], Strict> } : TypeIssue<P, 'Object does not match the property type'>
  : V extends Raw<E> ? V : TypeIssue<P, 'Value does not match the property type'>;

/** Resolve once: substituted variables and fileraw contents are native JSON, not fresh input. */
type NativeExact<V, R, E, P extends string, Message extends string> =
  true extends ContainsNever<R> ? TypeIssue<P, 'Unknown placeholder, invalid getter, or unavailable processing stage'>
    : unknown extends R ? V : [R] extends [ExactInput<R, NativeShape<E>>] ? V : TypeIssue<P, Message>;
/** Internal shared exact check for a complete substitution, preserving native returned strings. */
export type ResolvedExact<V, E, S extends UIState, P extends string, Message extends string, Stage extends ProcessingStage = 'initial'> = ResolveInput<Context<S>, V, Stage> extends infer R
  ? NativeExact<V, R, E, P, Message> : never;

/** Initial variables contain raw JSON. Placeholder-looking strings remain literal data. */
type CheckRaw<V, E, P extends string, D extends readonly unknown[] = []> = D['length'] extends 20 ? V
  : V extends readonly unknown[] ? { [K in keyof V]: CheckRaw<V[K], E extends readonly (infer I)[] ? I : unknown,
    Join<P, Extract<K, string | number>>, [...D, 0]> }
  : V extends object ? { [K in keyof V]: CheckRaw<V[K], Field<NonNullable<E>, K, unknown>, Join<P, Extract<K, string | number>>, [...D, 0]> }
  : [V] extends [E] ? V : TypeIssue<P, 'Raw value does not match the variable contract'>;

type Shape<N> = Kind<N> extends infer K extends ComponentKind ? ComponentConfigFor<K> : unknown;
type Stage<C> = C extends { row: never } ? 'event' : C extends { row: unknown } ? 'cell' : 'event';
type Captured<C, A> = C extends { state: infer S extends UIState } ? A extends { variables: infer V }
  ? Merge<C, { state: Merge<S, { variables: Merge<S['variables'], ResolveInput<Context<C>, V, Stage<C>>> }> }> : C : C;
type ScopeState<C> = C extends { state: infer S extends UIState } ? Merge<S, {
  contract: Merge<S['contract'], { references: Merge<Field<S['contract'], 'references'>, Field<C, 'local'>> }>;
  self: Field<C, 'self', never>;
  row: Field<C, 'row', never>;
}> : never;
type VariablesCheck<V, C, P extends string, D extends readonly unknown[], Strict extends boolean> =
  CheckInput<V, C extends { state: infer S extends UIState } ? Partial<Field<S['contract'], 'variables', unknown>> : unknown,
    C, Stage<C>, P, D, Strict> & (Strict extends true ? C extends { state: infer S extends UIState }
      ? S['contract'] extends { variables: infer Vars }
        ? Exclude<keyof V, keyof Vars> extends never ? unknown : TypeIssue<P, 'Unknown variable name'> : unknown : unknown : unknown);
type ScriptCheck<A, C> = C extends { state: infer S extends UIState } ? A extends { type: 'script'; src: infer P extends keyof Field<S['contract'], 'scripts'> }
  ? [ScriptArgumentsOf<C, A>] extends [never] ? TypeIssue<'args', 'Unresolved script parameter'> : Field<S['contract'], 'scripts'>[P] extends infer Script
    ? (Script extends { args: infer Args } ? ScriptArgumentsOf<C, A> extends Args ? true : false : true) extends true
      ? (Script extends { argv: infer Args } ? ScriptArgumentsOf<C, A, 'argv'> extends Args ? true : false : true) extends true
        ? unknown : TypeIssue<'args', 'Script argv does not match its contract'>
      : TypeIssue<'args', 'Script parameters do not match their contract'> : unknown : unknown : unknown;
type ResolvedFunction<A, C> = A extends { src: infer Src } ? { type: 'function'; src: ResolveInput<Context<C>, Src, Stage<C>> }
  & (A extends { args: infer Args } ? { args: ResolveInput<Context<C>, Args, Stage<C>> } : {}) : never;
export type FunctionCheck<A, C, P extends string> = A extends { type: 'function' }
  ? ScopeState<C> extends infer S extends UIState ? A extends ActionFor<RegistryOf<S>, S['templates']>
    ? S['contract'] extends { variables: object } ? ResolvedFunction<A, C> extends FunctionActionFor<RegistryOf<S>>
      ? unknown : TypeIssue<P, 'Resolved function target or name does not match its contract'> : unknown
    : TypeIssue<P, 'Unknown target or unsupported component function'> : unknown : unknown;
type DynamicActionShape<C> = C extends { state: infer S extends UIState }
  ? S['contract'] extends { variables: object } ? Action | readonly Action[] : unknown : unknown;
type CheckAction<A, C, P extends string, D extends readonly unknown[], Strict extends boolean> =
  D['length'] extends 20 ? A : A extends readonly unknown[]
    ? { [K in keyof A]: CheckAction<A[K], C, Join<P, Extract<K, string | number>>, [...D, 0], Strict> }
    : A extends object ? (Strict extends true ? ScriptCheck<A, Captured<C, A>> & FunctionCheck<A, C, P> : unknown) & { [K in keyof A]: K extends 'variables'
      ? VariablesCheck<A[K], C, Join<P, K>, D, Strict>
      : K extends 'args' ? CheckInput<A[K], unknown, Captured<C, A>, Stage<C>, Join<P, K>, D, Strict>
      : K extends 'async' | 'flattenarrayargs' ? CheckInput<A[K], boolean, C, 'initial', Join<P, K>, D, Strict>
      : K extends 'src' ? A extends { type: 'json' } ? CheckJSON<A[K], Captured<C, A>, Join<P, K>, D, Strict>
        : CheckInput<A[K], unknown, C, Stage<C>, Join<P, K>, D, Strict> : A[K] }
    : A extends string ? Strict extends true ? CheckInput<A, DynamicActionShape<C>, C, Stage<C>, P, D, Strict> : A : A;
type CheckJSON<J, C, P extends string, D extends readonly unknown[], Strict extends boolean> = D['length'] extends 20 ? J
  : J extends object ? Strict extends true ? JSONActions extends J ? J
    : TransitionResult<ScopeState<C>, J> extends infer R ? [R] extends [UIState] ? J
      : TypeIssue<P, 'Invalid JSON action transition, placeholder, or target'> : never
  : { [K in keyof J]: K extends 'variables' ? CheckInput<J[K], unknown, C, Stage<C>, Join<P, K>, D, Strict>
    : K extends 'insert' | 'replace' | 'update' | 'sheet' | 'opendialog' | 'popupmenu' ? J[K]
    : CheckInput<J[K], unknown, C, K extends 'finish' ? 'finish' : Strict extends true ? 'json' : Stage<C>,
      Join<P, Extract<K, string>>, D, Strict> } : J;
type CheckEvents<E, C, P extends string, D extends readonly unknown[], Strict extends boolean> = E extends readonly unknown[]
  ? { [K in keyof E]: CheckEvents<E[K], C, Join<P, Extract<K, string | number>>, D, Strict> }
  : E extends object ? { [K in keyof E]: K extends 'action' ? CheckAction<E[K], C, Join<P, K>, [...D, 0], Strict> : E[K] } : E;
type CheckMenu<M, C, P extends string, D extends readonly unknown[], Strict extends boolean, Stage extends ProcessingStage = 'initial'> = D['length'] extends 20 ? M
  : M extends readonly unknown[] ? { [K in keyof M]: CheckMenu<M[K], C, Join<P, Extract<K, string | number>>, [...D, 0], Strict, Stage> }
  : M extends object ? { [K in keyof M]: K extends 'action' ? CheckAction<M[K], C, Join<P, K>, [...D, 0], Strict>
    : K extends 'submenu' ? CheckMenu<M[K], C, Join<P, K>, [...D, 0], Strict, Stage>
    : CheckInput<M[K], Field<MenuItem, K, unknown>, C, Stage, Join<P, Extract<K, string>>, D, Strict> }
  : CheckInput<M, MenuItem | readonly MenuItem[], C, Stage, P, D, Strict>;
type PopupContext<S extends UIState, P> = ActionContext<S, Field<RegistryOf<S>,
  Extract<ResolveInput<InputContext<S>, Field<P, 'src', never>, 'json'>, PropertyKey>, never>>;
/** Menu properties are constructed now; menu callbacks run later in their event context. */
export type CheckPopup<P, S extends UIState, E = PopupMenuCommand> = P extends object ? {
  [K in keyof P]: K extends 'menu' ? CheckMenu<P[K], PopupContext<S, P>, 'popupmenu.menu', [], true, 'json'>
    : CheckInput<P[K], Field<E, K, unknown>, S, 'json', Join<'popupmenu', Extract<K, string>>>
} : CheckInput<P, E, S, 'json', 'popupmenu'>;
type PickerSelected<N, V, S extends UIState, P extends string, Stage extends ProcessingStage = 'initial', Choices = PickerChoices<S, N>> = CheckInput<V, string, S, Stage, P>
  & (ResolveInput<InputContext<S>, V, Stage> extends infer R ? unknown extends R ? V
    : string extends R ? V : [R] extends [Choices] ? V
      : TypeIssue<P, Stage extends 'initial' ? 'Selection is not an initial picker option' : 'Selection is not a post-update picker option'> : never);
type RowBusiness<S extends UIState, N> = N extends { id: infer ID extends keyof Field<S['contract'], 'rows'> }
  ? Field<S['contract'], 'rows'>[ID] : {};
type RootOf<N, S extends UIState> = NormalizeTree<Field<Field<N, 'cell'>, 'root'>, S['templates'], Field<S['contract'], 'files'>>;
type RowOf<N, S extends UIState> = N extends { data: { src: readonly (infer R)[] } }
  ? [R] extends [never] ? JSONValue : R : JSONValue;
type ExpectedRow<N, S extends UIState> = DataRowFor<RootOf<N, S>, Extract<RowBusiness<S, N>, object>>;
type RowBindings<R, N, S extends UIState> = {
  [K in keyof R]: K extends `${keyof CellRegistry<RootOf<N, S>> & string}.${string}` ? K extends BindingPaths<RootOf<N, S>> ? R[K] : never : R[K]
};
type ResolvedRow<V, N, S extends UIState, P extends string> = ResolveInput<Context<S>, V, 'initial'> extends infer R
  ? NativeExact<V, R, keyof RowBusiness<S, N> extends never ? ExpectedRow<N, S> & Readonly<Record<string, unknown>>
    : ExpectedRow<N, S>, P, 'Row does not match its contract'>
    & (unknown extends R ? unknown : [R] extends [RowBindings<R, N, S>] ? unknown : TypeIssue<P, 'Invalid cell binding path'>) : never;
type CheckRow<R, N, S extends UIState, P extends string, D extends readonly unknown[], Strict extends boolean> = R extends object
  ? (keyof RowBusiness<S, N> extends never ? R extends RowBindings<R, N, S> ? unknown : TypeIssue<P, 'Invalid cell binding path'>
    : R extends ExactInput<R, ExpectedRow<N, S>> ? unknown : TypeIssue<P, 'Row does not match its contract'>)
    & CheckInput<R, ExpectedRow<N, S>, S, 'initial', P, D, Strict>
  : Strict extends true ? ResolvedRow<R, N, S, P> : R;
type CheckRows<A extends readonly unknown[], N, S extends UIState, P extends string, D extends readonly unknown[], Strict extends boolean> = {
  [I in keyof A]: CheckRow<A[I], N, S, Join<P, Extract<I, string | number>>, D, Strict>
};
type CheckModify<M, N, S extends UIState, P extends string, D extends readonly unknown[], Strict extends boolean> = M extends object ? {
  [K in keyof M]: K extends 'insert' ? CheckData<M[K], N, S, Join<P, K>, D, Strict>
    : K extends 'replace' ? M[K] extends { srcmap: infer Map } ? { [F in keyof M[K]]: F extends 'srcmap' ? {
      [ID in keyof Map]: CheckRow<Map[ID], N, S, Join<Join<Join<P, 'replace'>, 'srcmap'>, Extract<ID, string>>, D, Strict>
    } : M[K][F] } : M[K] : M[K]
} : M;
type CheckData<Data, N, S extends UIState, P extends string, D extends readonly unknown[], Strict extends boolean> = Data extends object
  ? { [K in keyof Data]: K extends 'src' ? Data[K] extends readonly unknown[]
    ? CheckRows<Data[K], N, S, Join<P, 'src'>, D, Strict>
      : CheckInput<Data[K], readonly ExpectedRow<N, S>[], S, 'initial', Join<P, 'src'>, D, Strict>
    : K extends 'filter' ? Data[K] extends object ? { [F in keyof Data[K]]: F extends 'args'
      ? keyof RowBusiness<S, N> extends never ? Data[K][F]
        : Data[K][F] extends keyof ExpectedRow<N, S> | readonly (keyof ExpectedRow<N, S>)[] ? Data[K][F]
          : TypeIssue<Join<Join<P, 'filter'>, 'args'>, 'Unknown row filter field'>
      : CheckInput<Data[K][F], unknown, S, 'filter', Join<Join<P, 'filter'>, Extract<F, string>>, D, Strict> } : Data[K]
    : K extends 'modify' ? CheckModify<Data[K], N, S, Join<P, 'modify'>, D, Strict> : Data[K] } : Data;
type CellPatch<V, E, S extends UIState, P extends string, D extends readonly unknown[], Strict extends boolean> = V extends string
  ? Strict extends true ? ResolvedExact<V, E, S, P, 'Invalid cell binding path or value'> : V
  : V extends ExactInput<V, E> ? CheckInput<V, E, S, 'initial', P, D, Strict>
    : TypeIssue<P, 'Invalid cell binding path or value'>;
type Cell<N, Owner, S extends UIState, P extends string, D extends readonly unknown[], Strict extends boolean> = N extends object
  ? { [K in keyof N]: K extends 'root' ? CheckNode<RootOf<{ cell: N }, S>, S, Join<P, 'root'>, D, Strict,
      { local: CellRegistry<RootOf<{ cell: N }, S>>; row: keyof RowBusiness<S, Owner> extends never ? RowOf<Owner, S> : ExpectedRow<Owner, S> }>
    : K extends 'init' | 'selected' ? CellPatch<N[K], BindingPatchFor<RootOf<{ cell: N }, S>>, S, Join<P, K>, D, Strict> : N[K] } : N;
/** Validate an expanded tree without treating events, menus or cells as global children. */
type CheckChildren<A extends readonly unknown[], S extends UIState, P extends string, D extends readonly unknown[], Strict extends boolean, Local> = {
  [I in keyof A]: CheckNode<A[I], S, Join<P, Extract<I, string | number>>, D, Strict, Local>
};
export type CheckNode<N, S extends UIState, P extends string = 'root', D extends readonly unknown[] = [], Strict extends boolean = true, Local = {}> =
  D['length'] extends 20 ? N : IsIssue<N> extends true ? never
  : N extends object ? { [K in keyof N]: K extends 'components' ? N[K] extends readonly unknown[]
    ? CheckChildren<N[K], S, Join<P, 'components'>, [...D, 0], Strict, Local> : N[K]
    : K extends 'events' | 'shortcuts' ? CheckEvents<N[K], Merge<ActionContext<S, N>, Local>, Join<P, K>, [...D, 0], Strict>
    : K extends 'menu' ? CheckMenu<N[K], Merge<ActionContext<S, N>, Local>, Join<P, K>, [...D, 0], Strict>
    : K extends 'cell' ? Cell<N[K], N, S, Join<P, K>, [...D, 0], Strict>
    : K extends 'data' ? CheckData<N[K], N, S, Join<P, K>, [...D, 0], Strict>
    : K extends 'selected' ? Kind<N> extends 'picker' ? PickerSelected<N, N[K], S, Join<P, K>>
      : CheckInput<N[K], Field<Shape<N>, K, unknown>, S, 'initial', Join<P, K>, D, Strict>
    : CheckInput<N[K], Field<Shape<N>, K, unknown>, S, 'initial', Join<P, Extract<K, string>>, D, Strict> } : N;

/** Updating handlers retains the target self context; data modifications keep their row contract. */
export type CheckUpdate<Patch, N, S extends UIState, P extends string, Next extends UIState = S> = Patch extends object ? {
  [K in keyof Patch]: K extends 'events' | 'shortcuts' ? CheckEvents<Patch[K], ActionContext<Next, Updated<N, Patch>>, Join<P, K>, [], true>
    : K extends 'menu' ? CheckMenu<Patch[K], ActionContext<Next, Updated<N, Patch>>, Join<P, K>, [], true>
    : K extends 'data' ? CheckData<Patch[K], N, S, Join<P, K>, [], true>
    : K extends 'components' ? UpdateChildren<Patch[K], N, Patch, S, Next, Join<P, K>>
    : K extends 'selected' ? Kind<N> extends 'picker' ? UpdatedPickerSelected<N, Patch, S, Join<P, K>>
      : CheckInput<Patch[K], Field<Shape<N>, K, unknown>, S, 'json', Join<P, K>>
    : CheckInput<Patch[K], Field<Shape<N>, K, unknown>, S, 'json', Join<P, Extract<K, string>>>
} : Patch;
type UpdatedPickerSelected<N, Patch, S extends UIState, P extends string> = 'items' extends keyof Patch
  ? PickerSelected<{ items: Exclude<Field<Patch, 'items'>, undefined> }, Field<Patch, 'selected'>, S, P, 'json'>
    & ({} extends Pick<Patch, Extract<'items', keyof Patch>>
      ? PickerSelected<N, Field<Patch, 'selected'>, S, P, 'json', BoundPickerChoices<S, N>> : unknown)
  : PickerSelected<N, Field<Patch, 'selected'>, S, P, 'json', BoundPickerChoices<S, N>>;
/** Only a newly supplied layout is preprocessed now; an old placeholder must not be re-evaluated. */
type UpdateLayout<N, Patch, S extends UIState> = 'layout' extends keyof Patch
  ? LayoutOf<{ layout: ResolveInput<InputContext<S>, Exclude<Field<Patch, 'layout'>, undefined>, 'initial'> }>
    | ({} extends Pick<Patch, Extract<'layout', keyof Patch>> ? LayoutOf<N> : never)
  : LayoutOf<N>;
type UpdatedChildren<A extends readonly unknown[], N, Patch, S extends UIState, Next extends UIState, P extends string> = {
  [K in keyof A]: A[K]
    & (LayoutValid<A[K], S['templates'], UpdateLayout<N, Patch, S>> extends true ? unknown
      : TypeIssue<Join<Join<P, Extract<K, string | number>>, 'constraints'>, 'Constraints do not satisfy every possible parent layout'>)
    & ExpandedChild<A[K], Next, Join<P, Extract<K, string | number>>>
};
type ExpandedChild<C, S extends UIState, P extends string> = NormalizeTree<C, S['templates'], Field<S['contract'], 'files'>> extends infer N
  ? [N] extends [CheckNode<N, S, P>] ? unknown : CheckNode<N, S, P> : never;
type UpdateChildren<A, N, Patch, S extends UIState, Next extends UIState, P extends string> = A extends readonly unknown[]
  ? UpdatedChildren<A, N, Patch, S, Next, P>
  : CheckInput<A, Field<Shape<N>, 'components', unknown>, S, 'json', P>
    & (ResolveInput<InputContext<S>, A, 'initial'> extends infer R ? R extends readonly unknown[]
      ? [R] extends [UpdatedChildren<R, N, Patch, S, Next, P>] ? unknown
        : TypeIssue<P, 'Resolved children do not satisfy their parent layout'> : unknown : unknown);

type CheckRoot<S extends UIState, Strict extends boolean> =
  S['tree'] extends CheckNode<S['tree'], S, 'window.root', [], Strict> ? [Duplicates<[
    ...TreeIDs<S['tree']>, ...(S['window'] extends { id: infer ID } ? [StaticID<ID>] extends [never] ? [] : [StaticID<ID>] : [])
  ]>] extends [never]
    ? unknown : TypeIssue<'window.root', 'Duplicate component ID'>
  : { window: { root: CheckNode<S['tree'], S, 'window.root', [], Strict> } };
type RootValidation<UI, C extends UIContract, Strict extends boolean> = UI extends { window: { root: unknown } }
  ? StateOf<UI, C> extends infer S extends UIState ? CheckRoot<S, Strict> : never : unknown;
/** Shared by initial Pulse and JSON Pulse updates; only args use the restricted Pulse stage. */
export type CheckPulse<V, S extends UIState, E = Pulse> = V extends object ? {
  [K in keyof V]: CheckInput<V[K], K extends 'args' ? unknown : Field<E, K, unknown>, S,
    K extends 'args' ? 'pulse' : 'initial', Join<'pulse', Extract<K, string>>>
} : CheckInput<V, E, S, 'initial', 'pulse'>;
/** Component files preserve handler processing stages instead of eagerly resolving their bodies. */
type RootInput<V, S extends UIState, D extends readonly unknown[] = []> = D['length'] extends 20 ? V
  : V extends `{file:${infer Path}}` ? Path extends keyof Field<S['contract'], 'files'>
    ? Field<S['contract'], 'files'>[Path] extends infer Source
      ? Source extends string ? [Source] extends [RootInput<Source, S, [...D, 0]>] ? V : TypeIssue<'window.root', 'Invalid component root substitution'>
        : [Source] extends [ExactInput<Source, Component>] ? V : TypeIssue<'window.root', 'Invalid component root substitution'> : never
    : CheckInput<V, Component, S, 'initial', 'window.root'>
  : CheckInput<V, Component, S, 'initial', 'window.root'>;
type CheckWindow<W, S extends UIState> = W extends object ? {
  [K in keyof W]: K extends 'root' ? W[K] extends string ? RootInput<W[K], S> : W[K]
    : CheckInput<W[K], Field<Window, K, unknown>, S, 'initial', Join<'window', Extract<K, string>>>
} : CheckInput<W, Window, S, 'initial', 'window'>;
/** Raw variable settings and uninstantiated templates retain their own processing boundaries. */
type ConfigurationCheck<UI, S extends UIState> = {
  [K in keyof UI]: K extends 'window' ? CheckWindow<UI[K], S> : K extends 'pulse' ? CheckPulse<UI[K], S>
    : K extends 'variables' | 'variablesconfig' | 'bundleid' | 'templates' ? UI[K]
    : CheckInput<UI[K], Field<AlfredUI, K, unknown>, S, 'initial', Extract<K, string>>
};
/** Additional checks for the default entrance preserve its documented open-variable/stage boundary. */
export type StaticUICheck<UI> = RootValidation<UI, {}, false>;
/** Explicit contracts opt into variable types, stage checks and local row contracts. */
export type ContractUICheck<UI, C extends UIContract> = StateOf<UI, C> extends infer S extends UIState ? RootValidation<UI, C, true>
  & (UI extends { variables: infer V } ? { variables: CheckRaw<V, Field<C, 'variables', unknown>, 'variables'> }
    & (C extends { variables: object } ? V extends ExactInput<V, Partial<C['variables']>> ? unknown : TypeIssue<'variables', 'Unknown variable or invalid initial value'> : unknown) : unknown)
  & ConfigurationCheck<UI, S> : never;
