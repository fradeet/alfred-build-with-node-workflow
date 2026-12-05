import type { Action, JSONActions } from './actions.js';
import type { UIState, RegistryOf, UncertainState, GuaranteedRegistry } from './state.js';
import type { JSONActionsFor, ActionFor, ComponentRegistry, WindowTarget } from './references.js';
import type { ContextualComponent } from './inference.js';
import type { Layout } from './layouts.js';
import type { Field, Merge, TypeIssue, IssuePath, StaticID, ContainsNever } from './model.js';
import type { NormalizeTree, TreeIDs, Duplicates, TreeUncertainty } from './tree.js';
import type { ResolveInput, ScriptArgumentsOf, ResolveBoolean, InputContext, LogicalArguments } from './placeholders.js';
import type { CheckInput, CheckNode, CheckUpdate, FunctionCheck, CheckPulse, CheckPopup, ResolvedExact } from './validation.js';
import type { PulseUpdate } from './config.js';
import type { ActionContext } from './placeholders.js';
import type { ExactInput } from './exact.js';

type Error<P extends string, M extends string> = TypeIssue<P, M>;
type Normalize<S extends UIState, C> = NormalizeTree<C, S['templates'], Field<S['contract'], 'files'>>;
type Children<C> = Field<C, 'components', readonly []>;
type LayoutOf<C> = 'layout' extends keyof C ? Field<C, 'layout'> extends infer L
  ? [Exclude<L, Layout | undefined>] extends [never] ? Extract<L, Layout> | (undefined extends L ? 'stack' : never) : Layout : Layout : 'stack';
type LayoutValid<C, Templates, L extends Layout> = false extends (L extends unknown
  ? C extends ContextualComponent<Templates, L> ? true : false : never) ? false : true;
type ParentLayout<C, ID, L extends Layout = 'stack', D extends readonly unknown[] = []> =
  D['length'] extends 20 ? Layout : C extends { id: ID } ? L : C extends object
    ? Children<C> extends readonly (infer N)[] ? ParentLayout<N, ID, LayoutOf<C>, [...D, 0]> : never : never;
type Retained<Old, New, Retain> = New extends { id: unknown } ? New
  : Retain extends false ? New : Old extends { id: infer ID } ? Merge<New, { readonly id: ID }> : New;
type NormalizeChildren<S extends UIState, A> = A extends readonly unknown[]
  ? { [K in keyof A]: Normalize<S, A[K]> } : readonly [];
type Rows<D> = Field<D, 'src', never> extends infer Src ? Src extends readonly (infer R)[] ? R : never : never;
type AddedRows<D> = Field<D, 'modify', never> extends infer M
  ? Rows<Field<M, 'insert'>> | (Field<M, 'replace'> extends { srcmap: infer Map } ? Map[keyof Map] : never) : never;
/** Incremental data preserves an over-approximation of possible rows, never a UID snapshot. */
type UpdatedData<Old, Patch> = Patch extends { src: unknown } ? Patch
  : Patch extends object ? Merge<Merge<Old, Patch>, { readonly src: readonly (Rows<Old> | Rows<Patch> | AddedRows<Patch>)[] }> : Patch;
/** Optional patch fields may be omitted, so the old value must remain a possibility. */
type PatchMerge<Old, Patch> = Omit<Old, keyof Patch>
  & { [K in Exclude<keyof Patch, OptionalKeys<Patch>>]: Patch[K] }
  & { [K in Extract<OptionalKeys<Patch>, keyof Old>]-?: Old[K] | Exclude<Patch[K], undefined> }
  & { [K in Exclude<OptionalKeys<Patch>, keyof Old>]?: Exclude<Patch[K], undefined> };
type Updated<Old, Patch> = PatchMerge<Old, Patch> extends infer N
  ? Patch extends { data: infer Data } ? Merge<N, { data: UpdatedData<Field<Old, 'data'>, Data> }> : N : never;
/** Shared only with update validation; not part of the package's public API. */
export type { LayoutOf, LayoutValid, Updated };
type WalkChildren<S extends UIState, A, M, Op, Retain, D extends readonly unknown[], Result extends readonly unknown[] = readonly []> =
  A extends readonly [infer H, ...infer R] ? Edit<S, H, M, Op, Retain, D> extends infer N
    ? WalkChildren<S, R, M, Op, Retain, D, [N] extends [never] ? Result : readonly [...Result, N]> : never
  : A extends readonly unknown[] ? number extends A['length'] ? readonly [...Result, ...Edit<S, A[number], M, Op, Retain, D>[]] : Result : A;
type Walk<S extends UIState, C, M, Op, Retain, D extends readonly unknown[]> = C extends object
  ? { [K in keyof C]: K extends 'components' ? WalkChildren<S, C[K], M, Op, Retain, [...D, 0]> : C[K] } : C;
type Edit<S extends UIState, C, M, Op, Retain = true, D extends readonly unknown[] = []> =
  D['length'] extends 20 ? C : C extends { id: infer ID extends keyof M }
    ? Op extends 'remove' ? never
    : Op extends 'replace' ? Normalize<S, Retained<C, M[ID], Retain>>
    : Op extends 'insert' ? Merge<C, { readonly components: readonly [
      ...Extract<Children<C>, readonly unknown[]>, ...Extract<NormalizeChildren<S, M[ID]>, readonly unknown[]>] }>
    : Normalize<S, Updated<C, M[ID]>>
  : Walk<S, C, M, Op, Retain, D>;
type Conflict<S extends UIState, M> = {
  [ID in keyof M & keyof RegistryOf<S>]: Extract<TreeIDs<RegistryOf<S>[ID]>[number], Exclude<keyof M, ID>>
}[keyof M & keyof RegistryOf<S>];
type WithTree<S extends UIState, Tree> = [Duplicates<[...TreeIDs<Tree>,
  ...(S['window'] extends { id: infer ID } ? [StaticID<ID>] extends [never] ? [] : [StaticID<ID>] : [])]>] extends [never]
  ? Merge<S, { readonly tree: Tree; readonly uncertainty: S['uncertainty'] | TreeUncertainty<Tree> }>
  : Error<'ids', 'Duplicate component ID after transition'>;
type Shape<S extends UIState, Op extends keyof JSONActions> = Pick<JSONActionsFor<RegistryOf<S>, S['templates']>, Op>;
type CommandShape<S extends UIState, Op extends keyof JSONActions> = Exclude<NonNullable<Field<Shape<S, Op>, Op>>, string>;
type CommandMap<S extends UIState, Op extends keyof JSONActions> = Exclude<NonNullable<Field<CommandShape<S, Op>, 'ids'>>, string>;
type IsDynamic<V> = V extends string ? V extends `${string}{${string}` ? true : string extends V ? true : false : false;
type HasDynamicMap<M> = M extends string ? true : M extends object
  ? string extends keyof M ? true : [OptionalKeys<M>] extends [never]
    ? true extends { [K in keyof M]: IsDynamic<M[K]> }[keyof M] ? true : false : true : false;
type KnownMap<M> = { [K in keyof M as true extends IsDynamic<M[K]> ? never : K]: M[K] };
type MapOperation = 'insert' | 'replace' | 'update';
type FileMapValid<S extends UIState, M, Op extends MapOperation> = M extends MapExpected<S, M, Op, true> ? true : false;
type FileMapValueValid<S extends UIState, Source, P extends string> = P extends `${infer Op extends MapOperation}.ids.${infer ID}`
  ? FileMapValid<S, { [K in ID]: Source }, Op>
  : P extends `${infer Op extends MapOperation}.ids` ? FileMapValid<S, Source, Op>
  : P extends MapOperation ? Source extends MapMetadata<S, Source, P>
    ? Source extends { ids: infer M } ? FileMapValid<S, M, P> : true : false : false;
/** Files are fresh configuration: preserve handler stages while checking their known map contents. */
type MapSubstitution<S extends UIState, V, E, P extends string> = V extends `{file:${infer Path}}`
  ? Path extends keyof Field<S['contract'], 'files'> ? Field<S['contract'], 'files'>[Path] extends infer Source
    ? unknown extends Source ? V : Source extends object ? Source extends ExactInput<Source, E>
      ? FileMapValueValid<S, Source, P> extends true ? V : Error<P, 'Invalid file map value or callback'>
      : Error<P, 'Invalid file map target or value'>
    : ResolvedExact<V, E, S, P, 'Invalid target, property, or resolved map value', 'json'> : never
  : ResolvedExact<V, E, S, P, 'Invalid target, property, or resolved map value', 'json'>
  : ResolvedExact<V, E, S, P, 'Invalid target, property, or resolved map value', 'json'>;
type NodeCheck<N, S extends UIState, P extends string> = [N] extends [CheckNode<N, S, P>] ? unknown : CheckNode<N, S, P>;
type AfterMap<S extends UIState, M, Op, Retain = true> = Merge<S, { readonly tree: Edit<S, S['tree'], M, Op, Retain> }>;
type CheckInserted<S extends UIState, A extends readonly unknown[], ID, Next extends UIState> = { [I in keyof A]:
  A[I] & (LayoutValid<A[I], S['templates'], LayoutOf<Field<RegistryOf<S>, Extract<ID, PropertyKey>>>> extends true ? unknown
    : Error<`insert.ids.${Extract<ID, string>}.${Extract<I, string>}`, 'Constraints do not satisfy every possible parent layout'>)
    & NodeCheck<Normalize<S, A[I]>, Next, `insert.ids.${Extract<ID, string>}.${Extract<I, string>}`> };
type CheckComponents<S extends UIState, M, Op, Retain = true> = { [ID in keyof M]:
  true extends IsDynamic<M[ID]> ? MapSubstitution<S, M[ID], Field<CommandMap<S, Extract<Op, 'insert' | 'replace'>>, ID, never>, `${Extract<Op, string>}.ids.${Extract<ID, string>}`>
  : Op extends 'insert' ? M[ID] extends readonly unknown[] ? CheckInserted<S, M[ID], ID, AfterMap<S, KnownMap<M>, Op, Retain>> : M[ID]
  : M[ID] & (LayoutValid<M[ID], S['templates'], Extract<ParentLayout<S['tree'], ID>, Layout>> extends true ? unknown
    : Error<`replace.ids.${Extract<ID, string>}`, 'Constraints do not satisfy every possible parent layout'>)
    & NodeCheck<Normalize<S, M[ID]>, AfterMap<S, KnownMap<M>, Op, Retain>, `replace.ids.${Extract<ID, string>}`> };
type CheckUpdates<S extends UIState, M> = { [ID in keyof M]:
  true extends IsDynamic<M[ID]> ? MapSubstitution<S, M[ID], Field<CommandMap<S, 'update'>, ID, never>, `update.ids.${Extract<ID, string>}`>
  : CheckUpdate<M[ID], Field<RegistryOf<S>, ID>, S, `update.ids.${Extract<ID, string>}`, AfterMap<S, KnownMap<M>, 'update'>> };
type MapExpected<S extends UIState, M, Op extends 'insert' | 'replace' | 'update', Retain> = {
  [ID in keyof M]: ID extends keyof CommandMap<S, Op>
    ? M[ID] extends ExactInput<M[ID], CommandMap<S, Op>[ID]>
      ? Op extends 'update' ? CheckUpdates<S, M>[ID] : CheckComponents<S, M, Op, Retain>[ID]
      : ExactInput<M[ID], CommandMap<S, Op>[ID]>
    : Error<`${Op}.ids.${Extract<ID, string>}`, 'Unknown target or unsupported component operation'>
};
type MapError<S extends UIState, J, M, Op extends 'insert' | 'replace' | 'update', Retain> =
  Error<`${Op}.ids`, 'Invalid target, property, component, or placeholder'> & {
    readonly expected: { [K in Op]: Omit<Field<J, K>, 'ids'> & { ids: MapExpected<S, M, Op, Retain> } }
  };
type ExternalTargets<S extends UIState, M> = Exclude<keyof M, keyof GuaranteedRegistry<S['tree']>>;
type RetainFor<S extends UIState, C, Op> = Op extends 'replace'
  ? ResolveBoolean<S, Field<C, 'retainids', true>, true> : true;
type MapMetadata<S extends UIState, C, Op extends 'insert' | 'replace' | 'update'> = {
  [K in keyof C]: K extends 'ids' ? C[K] : CheckInput<C[K], Field<CommandShape<S, Op>, K, unknown>, S, 'json', `${Op}.${Extract<K, string>}`>
};
type MapStep<S extends UIState, J, Op extends 'insert' | 'replace' | 'update'> =
  J extends Record<Op, infer Command> ? true extends IsDynamic<Command>
    ? Command extends MapSubstitution<S, Command, CommandShape<S, Op>, Op> ? UncertainState<S, `dynamic ${Op}`>
      : Error<Op, 'Invalid command substitution'> & { readonly expected: { [K in Op]: MapSubstitution<S, Command, CommandShape<S, Op>, Op> } }
  : [RetainFor<S, Command, Op>] extends [never] ? Error<'replace.retainids', 'Resolved value must be boolean'>
  : Command extends MapMetadata<S, Command, Op> ? Command extends { ids: infer M }
    ? M extends string ? M extends MapSubstitution<S, M, CommandMap<S, Op>, `${Op}.ids`> ? UncertainState<S, `dynamic ${Op} map`>
      : Error<`${Op}.ids`, 'Invalid map substitution'>
    : string extends keyof M ? M extends CheckInput<M, CommandMap<S, Op>, S, 'json', `${Op}.ids`> ? UncertainState<S, `dynamic ${Op} map`>
      : Error<`${Op}.ids`, 'Invalid map substitution'>
    : [Conflict<S, M>] extends [never]
      ? Pick<J, Op> extends Shape<S, Op> ? M extends ExactInput<M, CommandMap<S, Op>>
        ? M extends (Op extends 'update' ? CheckUpdates<S, M> : CheckComponents<S, M, Op, RetainFor<S, Command, Op>>)
          ? true extends HasDynamicMap<M> ? UncertainState<S, `dynamic ${Op} map`>
            : [ExternalTargets<S, M>] extends [never] ? WithTree<S, Edit<S, S['tree'], M, Op, RetainFor<S, Command, Op>>>
            : UncertainState<S, 'external target tree'>
          : MapError<S, J, M, Op, RetainFor<S, Command, Op>>
        : MapError<S, J, M, Op, RetainFor<S, Command, Op>>
      : MapError<S, J, M, Op, RetainFor<S, Command, Op>>
    : Error<`${Op}.ids`, 'Parent and descendant targets have unspecified ordering'> : S
  : Error<Op, 'Invalid command property'> & { readonly expected: { [K in Op]: MapMetadata<S, Command, Op> } } : S;
type RemoveStep<S extends UIState, J> = J extends { remove: infer C }
  ? true extends IsDynamic<C> ? UncertainState<S, 'dynamic remove'>
    : C extends { ids: infer IDs } ? IDs extends readonly unknown[]
      ? number extends IDs['length'] ? UncertainState<S, 'dynamic remove list'>
        : true extends IsDynamic<IDs[number]> ? UncertainState<S, 'dynamic remove ID'> : RemoveTuple<S, IDs>
      : true extends IsDynamic<IDs> ? UncertainState<S, 'dynamic remove ID'> : RemoveIDs<S, IDs> : S : S;
type RemoveTuple<S, IDs extends readonly unknown[]> = IDs extends readonly [infer H, ...infer R]
  ? S extends UIState ? RemoveTuple<RemoveIDs<S, H>, R> : S : S;
type RemoveIDs<S extends UIState, ID> = ID extends unknown ? { remove: { ids: ID } } extends Shape<S, 'remove'>
  ? Exclude<ID, keyof GuaranteedRegistry<S['tree']>> extends never
    ? WithTree<S, Edit<S, S['tree'], { [K in Extract<ID, PropertyKey>]: true }, 'remove'>>
    : UncertainState<S, 'external target tree'>
  : Error<'remove.ids', 'Unknown component ID'> : never;
type VariableStep<S extends UIState, J> = J extends { variables: infer V extends object }
  ? V extends CheckInput<V, Partial<Field<S['contract'], 'variables', unknown>>, S, StateStage<S>, 'variables'>
    ? S['contract'] extends { variables: object }
      ? Exclude<keyof V, keyof S['variables']> extends never
        ? Merge<S, { readonly variables: Merge<S['variables'], ResolveInput<S, V, StateStage<S>>> }>
        : Error<'variables', 'Unknown variable name'>
      : Merge<S, { readonly variables: Merge<S['variables'], ResolveInput<S, V, StateStage<S>>> }>
    : Error<'variables', 'Invalid variable assignment'> : S;
type StateStage<S> = S extends { row: never } ? 'event' : S extends { row: unknown } ? 'cell' : 'event';
type SheetStep<S extends UIState, J> = J extends { sheet: infer C }
  ? true extends IsDynamic<C> ? Merge<S, { readonly sheets: {}; readonly uncertainty: S['uncertainty'] | 'dynamic sheet' }>
    : C extends { close: infer ID } ? ID extends keyof S['sheets']
      ? Merge<S, { readonly sheets: Omit<S['sheets'], ID> }> : Error<'sheet.close', 'Unknown sheet ID'>
    : C extends { root: infer Root } ? Normalize<S, Root> extends SheetExpected<S, Root>
      ? [Duplicates<TreeIDs<Normalize<S, Root>>>] extends [never] ? C extends { id: infer ID extends string }
      ? true extends IsDynamic<ID> ? Merge<S, { readonly uncertainty: S['uncertainty'] | 'dynamic sheet ID' }>
        : Merge<S, { readonly sheets: Merge<S['sheets'], { [K in ID]: Normalize<S, Root> }> }>
      : Merge<S, { readonly uncertainty: S['uncertainty'] | 'anonymous sheet' }>
      : Error<'sheet.root', 'Duplicate sheet component ID'> : Error<'sheet.root', 'Invalid sheet component'> : S : S;
type SheetContext<S extends UIState, Root> = Merge<S, { contract: Merge<S['contract'], {
  references: Merge<Field<S['contract'], 'references'>, ComponentRegistry<Normalize<S, Root>>>
}> }>;
type SheetExpected<S extends UIState, Root> = SheetContext<S, Root> extends infer Scope extends UIState
  ? CheckNode<Normalize<S, Root>, Scope, 'sheet.root'> : never;
type DialogSelection<Flag> = Flag extends true ? readonly string[] : string;
type DialogValue<S extends UIState, C> = DialogSelection<ResolveBoolean<S, Field<C, 'multiselect', false>, false>>;
type DialogVariables<S extends UIState, C> = C extends { setvariable: infer Name extends string }
  ? true extends IsDynamic<Name> ? UncertainState<S, 'dynamic dialog variable', false>
    : S['contract'] extends { variables: infer V }
      ? Name extends keyof V ? DialogValue<S, C> extends V[Name]
        ? Merge<S, { variables: Merge<S['variables'], { [K in Name]: DialogValue<S, C> | Field<S['variables'], K, null> }> }>
        : Error<'opendialog.setvariable', 'Selection type does not match variable contract'>
      : Error<'opendialog.setvariable', 'Unknown variable name'>
    : Merge<S, { variables: Merge<S['variables'], { [K in Name]: DialogValue<S, C> | Field<S['variables'], K, null> }> }> : S;
type DialogCallback<S extends UIState, A> = A extends string ? Merge<UncertainState<S, 'dynamic dialog callback'>, { phase: 'unknown' }>
  : A extends readonly unknown[] ? ApplyActions<S, A> : ApplyAction<S, A>;
type DialogStep<S extends UIState, J> = J extends { opendialog: infer C }
  ? true extends IsDynamic<C> ? Merge<UncertainState<S, 'dynamic open dialog'>, { phase: 'unknown' }>
    : DialogVariables<S, C> extends infer Next ? Next extends UIState
      ? C extends { action: infer A } ? [DialogCallback<Next, A>] extends [never]
        ? Error<'opendialog.action', 'Invalid dialog callback'>
        : Merge<UncertainState<Next, 'deferred dialog callback'>, { phase: 'unknown' }>
      : Next : Next : never : S;
type CouldClose<V> = unknown extends V ? true : V extends readonly unknown[] ? CouldClose<V[number]>
  : V extends string ? string extends V ? true : V extends 'close' | `${string}{${string}` ? true : false : false;
type CloseEffect<S extends UIState, F> = F extends { ids: infer M extends object }
  ? true extends { [K in keyof M]: Field<RegistryOf<S>, K> extends WindowTarget ? CouldClose<M[K]> : false }[keyof M]
    ? Merge<S, { readonly phase: 'unknown'; readonly uncertainty: S['uncertainty'] | 'window close' }> : S
  : F extends string ? Merge<S, { readonly phase: 'unknown'; readonly uncertainty: S['uncertainty'] | 'dynamic functions' }> : S;
type FunctionError<S extends UIState, F> = Error<'functions.ids', 'Unknown target or unsupported function'> & {
  readonly expected: { functions: F extends { ids: infer M } ? Omit<F, 'ids'> & { ids: {
    [K in keyof M]: K extends keyof CommandMap<S, 'functions'> ? M[K] extends CommandMap<S, 'functions'>[K] ? FunctionValues<S, M>[K]
      : Error<`functions.ids.${Extract<K, string>}`, 'Unsupported component function'>
      : Error<`functions.ids.${Extract<K, string>}`, 'Unknown callable component ID'>
  } } : Error<'functions', 'Invalid functions command'> }
};
type FunctionValues<S extends UIState, M> = { [K in keyof M]: M[K] & FunctionCheck<{
  type: 'function'; src: K; args: Exclude<M[K], undefined>;
}, ActionContext<S>, `functions.ids.${Extract<K, string>}`> };
type KnownFunctionsStep<S extends UIState, F> =
  { functions: F } extends Shape<S, 'functions'>
    ? F extends ExactInput<F, NonNullable<Field<Shape<S, 'functions'>, 'functions'>>>
      ? F extends { ids: infer M } ? M extends string ? CloseEffect<S, F>
        : M extends FunctionValues<S, M> ? CloseEffect<S, F> : FunctionError<S, F> : CloseEffect<S, F>
      : FunctionError<S, F>
    : FunctionError<S, F>;
type UnknownFunctions<S extends UIState> = Merge<S, {
  readonly phase: 'unknown'; readonly uncertainty: S['uncertainty'] | 'dynamic functions'
}>;
type UnresolvedFunction<V> = unknown extends V ? true : V extends readonly unknown[] ? UnresolvedFunction<V[number]>
  : V extends string ? string extends V ? true : false : false;
/** Check each element before indexing an array: unknown must not absorb its known siblings. */
type PartialFunctionValue<V, Expected> = unknown extends V ? V : V extends readonly unknown[]
  ? { [I in keyof V]: PartialFunctionValue<V[I], Extract<Expected, readonly unknown[]>[number]> }
  : string extends V ? V : V extends Expected ? V : never;
type PartialFunctionValues<S extends UIState, M extends object> = {
  [K in keyof M]: K extends keyof CommandMap<S, 'functions'> ? PartialFunctionValue<M[K], CommandMap<S, 'functions'>[K]> : never
};
type PartialFunctionMap<S extends UIState, R, M extends object> = true extends {
  [K in keyof M]: UnresolvedFunction<M[K]>
}[keyof M] ? M extends PartialFunctionValues<S, M> ? CloseEffect<S, R> : FunctionError<S, R>
  : KnownFunctionsStep<S, R>;
type FunctionsStep<S extends UIState, J> = J extends { functions: infer F }
  ? ResolveInput<InputContext<S>, F, 'json'> extends infer R
    ? unknown extends R ? UnknownFunctions<S> : R extends object
      ? R extends { ids: infer M } ? unknown extends M ? UnknownFunctions<S>
        : M extends object ? string extends keyof M ? UnknownFunctions<S> : PartialFunctionMap<S, R, M>
          : FunctionError<S, R>
      : KnownFunctionsStep<S, R> : FunctionError<S, R> : never : S;
type PopupStep<S extends UIState, J> = J extends { popupmenu: infer P }
  ? { popupmenu: P } extends Shape<S, 'popupmenu'> ? P extends CheckPopup<P, S, CommandShape<S, 'popupmenu'>> ? S
    : Error<'popupmenu', 'Invalid menu property, callback, or placeholder'> & { readonly expected: { popupmenu: CheckPopup<P, S, CommandShape<S, 'popupmenu'>> } }
  : Error<'popupmenu.src', 'Unknown component ID'> : S;
type FinishPayload<S extends UIState, F> = Merge<ResolveInput<S, F, 'finish'>, { readonly args: LogicalArguments<S, F, 'finish'> }>;
type FinishInput<S extends UIState, F> = CheckInput<F, F extends object ? NonNullable<JSONActions['finish']> : unknown, S, 'finish', 'finish'>;
type FinishStep<S extends UIState, J> = J extends { finish: infer F }
  ? F extends FinishInput<S, F>
    ? true extends IsDynamic<F> ? Merge<S, { readonly phase: 'unknown'; readonly uncertainty: S['uncertainty'] | 'dynamic finish' }>
    : S['contract'] extends { finish: infer Expected }
      ? true extends ContainsNever<FinishPayload<S, F>> ? Error<'finish', 'Unresolved downstream payload'>
        : FinishPayload<S, F> extends Expected ? Merge<S, { readonly phase: 'finished' }>
        : Error<'finish', 'Downstream payload does not match its contract'>
      : Merge<S, { readonly phase: 'finished' }>
    : Error<'finish', 'Invalid finish placeholder or getter'> & { readonly expected: {
      finish: FinishInput<S, F>
    } } : S;
type Step<S, J, Op> = S extends UIState ? Op extends 'variables' ? VariableStep<S, J>
  : Op extends 'remove' ? RemoveStep<S, J> : Op extends 'insert' | 'update' | 'replace' ? MapStep<S, J, Op>
  : Op extends 'sheet' ? SheetStep<S, J> : Op extends 'functions' ? FunctionsStep<S, J>
  : Op extends 'opendialog' ? DialogStep<S, J>
  : Op extends 'popupmenu' ? PopupStep<S, J> : Op extends 'finish' ? FinishStep<S, J> : S : S;
type Steps<S, J, Ops extends readonly unknown[]> = Ops extends readonly [infer H, ...infer R]
  ? Steps<Step<S, J, H>, J, R> : S;
/** Commands run in Alfred's documented order, never JavaScript property insertion order. */
type Run<S extends UIState, J> = Steps<S, J,
  ['variables', 'remove', 'insert', 'update', 'replace', 'sheet', 'opendialog', 'functions', 'popupmenu', 'finish']>;
type Payload<S extends UIState, J> = { [K in keyof J]: K extends 'insert' | 'replace' | 'update' | 'sheet' | 'variables' | 'finish' | 'popupmenu' ? J[K]
  : K extends 'pulse' ? CheckPulse<J[K], S, PulseUpdate>
  : K extends 'functions' ? CheckInput<J[K], unknown, S, 'json', 'functions'>
  : K extends 'opendialog' ? J[K] extends object ? { [F in keyof J[K]]: F extends 'action' ? J[K][F]
    : CheckInput<J[K][F], Field<CommandShape<S, 'opendialog'>, F, unknown>, S, 'json', `opendialog.${Extract<F, string>}`> } : CheckInput<J[K], CommandShape<S, 'opendialog'>, S, 'json', 'opendialog'>
  : CheckInput<J[K], Field<JSONActions, K, unknown>, S, 'json', Extract<K, string>> };
type OptionalKeys<J> = { [K in keyof J]-?: {} extends Pick<J, K> ? K : never }[keyof J];
type OptionalTargets<J> = { [K in keyof J]: K extends 'remove' | 'insert' | 'update' | 'replace' | 'functions'
  ? NonNullable<J[K]> extends object ? 'ids' extends OptionalKeys<NonNullable<J[K]>> ? K : never : never : never }[keyof J];
/** Internal result retains diagnostics. ApplyJSONActions exposes never for an invalid transition. */
export type TransitionResult<S extends UIState, J> = [S] extends [never] ? Error<'commands', 'Cannot operate on an invalid state'> : S extends unknown
  ? S['phase'] extends 'active' ? J extends JSONActions ? J extends ExactInput<J, JSONActions>
    ? [OptionalKeys<J> | OptionalTargets<J>] extends [never] ? J extends Payload<S, J> ? Run<S, J>
      : Error<'commands', 'Invalid placeholder processing stage'> & { readonly expected: Payload<S, J> }
      : Merge<UncertainState<S, 'optional command effects'>, { readonly phase: 'unknown' }>
    : Error<'commands', 'Unknown command or property'> : Error<'commands', 'Invalid JSON Actions'>
  : Error<'commands', 'UI is finished or its lifecycle is unknown'> : never;
/** Expected state on successful execution, not evidence that a runtime action has completed. */
export type ApplyJSONActions<S extends UIState, J> = TransitionResult<S, J> extends infer R
  ? [R] extends [UIState] ? R : never : never;
/** A helper only validates; its runtime implementation returns the same commands object. */
type Project<V, P extends string, E> = V extends object ? {
  [K in keyof V]: K extends string | number ? P extends `${K}` ? E
    : P extends `${K}.${infer Rest}` ? Project<V[K], Rest, E> : V[K] : V[K]
} : E;
type Explain<J, R> = R extends { expected: infer E } ? J extends J & E ? R : E
  : Project<J, IssuePath<R>, R> extends infer E ? J extends J & E ? R : E : R;
type InputCheck<S extends UIState, J> = [TransitionResult<S, J>] extends [UIState] ? unknown
  : Explain<J, Exclude<TransitionResult<S, J>, UIState>>;
export declare function defineActions<S extends UIState>(): <const J extends JSONActions>(
  commands: J & InputCheck<S, J>
) => J;

type ScriptResult<S extends UIState, A> = A extends { src: infer P extends keyof Field<S['contract'], 'scripts'> }
  ? [ScriptArgumentsOf<S, A>] extends [never] ? never : Field<S['contract'], 'scripts'>[P] extends infer C
    ? (C extends { args: infer Args } ? ScriptArgumentsOf<S, A> extends Args ? true : false : true) extends true
      ? (C extends { argv: infer Args } ? ScriptArgumentsOf<S, A, 'argv'> extends Args ? true : false : true) extends true
        ? C extends { result: infer J } ? ApplyJSONActions<S, J> : UncertainState<S, 'unknown script output'>
        : never : never : never
  : Merge<UncertainState<S, 'unknown script output'>, { readonly phase: 'unknown' }>;
type JSONSource<S extends UIState, Source> = Source extends object ? ApplyJSONActions<S, Source>
  : Source extends string ? ResolveInput<S, Source, 'event'> extends infer R
    ? R extends object ? ApplyJSONActions<S, R>
      : R extends keyof Field<S['contract'], 'files'> ? ApplyJSONActions<S, Field<S['contract'], 'files'>[R]>
        : Merge<UncertainState<S, 'external JSON action'>, { readonly phase: 'unknown' }> : never : never;
/** Inline JSON and declared synchronous script results can be analysed. Async results cannot be sequenced as completed. */
type ActionBody<S extends UIState, A, Preprocess extends UIState> = A extends Action
  ? [ResolveBoolean<Preprocess, Field<A, 'async', false>, false>] extends [never] ? never
  : [ResolveBoolean<Preprocess, Field<A, 'flattenarrayargs', false>, false>] extends [never] ? never
  : true extends ResolveBoolean<Preprocess, Field<A, 'async', false>, false> ? Merge<UncertainState<S, 'async action'>, { readonly phase: 'unknown' }>
  : A extends { type: 'json'; src: infer J } ? JSONSource<S, J>
    : A extends { type: 'script' } ? ScriptResult<S, A>
    : A extends { type: 'function'; src: infer ID extends string } ? A extends ActionFor<RegistryOf<S>, S['templates']>
      ? true extends IsDynamic<ID> ? Merge<S, { readonly phase: 'unknown'; readonly uncertainty: S['uncertainty'] | 'dynamic function target' }>
        : CloseEffect<S, { ids: { [K in ID]: Field<A, 'args'> } }> : never
    : A extends { type: 'log' } ? S : Merge<UncertainState<S, 'dynamic action'>, { readonly phase: 'unknown' }>
  : never;
type ActionBranch<S extends UIState, A> = S['phase'] extends 'active'
  ? A extends ExactInput<A, Action> ? A extends CheckInput<A, unknown, S, 'event', 'action'>
    ? VariableStep<S, A> extends infer Captured extends UIState
      ? A extends A & FunctionCheck<A, ActionContext<Captured>, 'action'> ? ActionBody<Captured, A, S> : never : never : never : never : never;
type ActionResults<S extends UIState, A> = S extends unknown ? A extends unknown
  ? ActionBranch<S, A> extends infer R ? [R] extends [never] ? Error<'action', 'Invalid action branch'> : R : never : never : never;
export type ApplyAction<S extends UIState, A> = ActionResults<S, A> extends infer R ? [R] extends [UIState] ? R : never : never;
/** Fold a known synchronous tuple. A general array has unknown effects and ordering. */
export type ApplyActions<S extends UIState, A extends readonly unknown[]> = A extends readonly [infer H, ...infer R]
  ? [ApplyAction<S, H>] extends [never] ? never : ApplyActions<ApplyAction<S, H>, R>
  : number extends A['length'] ? Merge<UncertainState<S, 'dynamic action array'>, { readonly phase: 'unknown' }> : S;
/** Registry convenience projections require a state carrying the complete tree. */
export type InsertRegistry<S extends UIState, C> = RegistryOf<ApplyJSONActions<S, { insert: C }>>;
export type RemoveRegistry<S extends UIState, ID> = RegistryOf<ApplyJSONActions<S, { remove: { ids: ID } }>>;
export type ReplaceRegistry<S extends UIState, ID extends string, C, Retain extends boolean = true> =
  RegistryOf<ApplyJSONActions<S, { replace: { retainids: Retain; ids: { [K in ID]: C } } }>>;
