import type { ComponentGettersFor, ComponentKind } from './component-spec.js';
import type { UIState, RegistryOf } from './state.js';
import type { Field, Kind, At, Widen, Merge, ContainsNever } from './model.js';
import type { JSONObject } from './values.js';
import type { DataRowFor } from './data-inference.js';
import type { NormalizeTree } from './tree.js';

/** Processing contexts deliberately distinguish UI construction, actions, and Pulse. */
export type ProcessingStage = 'initial' | 'event' | 'json' | 'filter' | 'cell' | 'pulse' | 'finish' | 'template';
/** Attach self and row context without adding properties to UI JSON. */
export type ActionContext<S extends UIState, Self = never, Row = never> = { state: S; self: Self; row: Row };
type State<C> = C extends UIState ? C : C extends { state: infer S extends UIState } ? S : never;
type Registry<C> = C extends UIState ? RegistryOf<C>
  : C extends { state: infer S extends UIState } ? Merge<RegistryOf<S>, Field<C, 'local'>> : C;
type Variables<C> = [State<C>] extends [never] ? {} : State<C>['variables'];
type Contract<C> = [State<C>] extends [never] ? {} : State<C>['contract'];
type Open<S extends UIState> = S['contract'] extends { variables: object } ? S
  : Merge<S, { variables: S['variables'] & Readonly<Record<string, unknown>> }>;
/** Internal checks permit undeclared runtime variables only without a closed variable contract. */
export type InputContext<C> = C extends UIState ? Open<C> : C extends { state: infer S extends UIState }
  ? Merge<C, { state: Open<S> }> : C;
type RowFor<C, Node> = Node extends { id: infer ID extends keyof Field<Contract<C>, 'rows'> }
  ? DataRowFor<NormalizeTree<Field<Field<Node, 'cell'>, 'root'>, Field<State<C>, 'templates'>, Field<Contract<C>, 'files'>>,
    Extract<Field<Contract<C>, 'rows'>[ID], object>>
  : Node extends { data: { src: readonly (infer Row)[] } } ? [Row] extends [never] ? JSONObject : Widen<Row> : JSONObject;
type NativePickerValue<I> = I extends object ? Field<I, 'type', 'item'> extends infer K
  ? [K] extends ['separator'] ? never : [K] extends ['item' | undefined]
    ? I extends { value: infer V } ? [V] extends [string] ? V : string : never
    : string : string : string;
type PickerItemValue<C, I> = [I] extends [never] ? never : ResolveInput<InputContext<C>, I, 'initial'> extends infer R
  ? [R] extends [never] ? string : NativePickerValue<R> : string;
/** string denotes an unresolved choice set, rather than a literal placeholder option. */
export type PickerChoices<C, N> = N extends { items: infer A }
  ? A extends readonly unknown[] ? PickerItemValue<C, A[number]>
    : ResolveInput<InputContext<C>, A, 'initial'> extends infer Items
      ? Items extends readonly unknown[] ? NativePickerValue<Items[number]> : string : string : string;
/** Options were bound when built. Later variable writes must not retroactively change them. */
type PickerReadContext<C> = C extends UIState ? Merge<C, {
  variables: C['contract'] extends { variables: infer V extends object } ? V : Readonly<Record<string, unknown>>;
}> : C extends { state: infer S extends UIState } ? Merge<C, { state: PickerReadContext<S> }> : C;
/** Internal projection for options already bound before the current command. */
export type BoundPickerChoices<C, N> = PickerChoices<PickerReadContext<C>, N>;
/** Context-dependent getter values, retaining complete protocol capabilities. */
export type GettersOf<C, Node> = Kind<Node> extends 'dataview' ? { selected: RowFor<C, Node> | null }
  : Kind<Node> extends 'picker' ? { selected: { text: string; value:
    Contract<C> extends { closedPickers: true } ? BoundPickerChoices<C, Node> : string } }
  : Kind<Node> extends infer K extends ComponentKind ? ComponentGettersFor<K> : never;
type Self<C> = C extends { self: infer N } ? N : never;
type Getter<C, Ref extends string> = Ref extends `self.${infer P}` ? At<GettersOf<C, Self<C>>, P> : {
  [ID in keyof Registry<C> & string]: Ref extends `${ID}.${infer P}` ? At<GettersOf<C, Registry<C>[ID]>, P> : never
}[keyof Registry<C> & string];
/** Resolve an entire getter placeholder. Invalid paths are never; nullable values stay nullable. */
export type ValueOf<C, Ref extends string> = [State<C>] extends [never]
  ? Ref extends `{value:${infer P}}` ? Getter<C, P> : never
  : State<C>['phase'] extends 'active' ? Ref extends `{value:${infer P}}` ? Getter<C, P> : never : never;
type DynamicStage<S> = S extends 'event' | 'cell' | 'filter' | 'finish' ? true : false;
type Whole<C, K extends string, P extends string, Stage extends ProcessingStage, D extends readonly unknown[] = []> =
  K extends 'var' ? P extends keyof Variables<C> ? Variables<C>[P] : never
  : K extends 'value' ? DynamicStage<Stage> extends true ? ValueOf<C, `{value:${P}}`> : never
  : K extends 'data' ? Stage extends 'cell' ? C extends { row: infer R } ? At<R, P> : never : never
  : K extends 'const' ? Stage extends 'pulse' ? never : P extends keyof Field<Contract<C>, 'constants'>
    ? Field<Contract<C>, 'constants'>[P] : Contract<C> extends { constants: object } ? never : unknown
  : K extends 'file' | 'fileraw' ? Stage extends 'pulse' ? never : P extends keyof Field<Contract<C>, 'files'>
    ? K extends 'file' ? ResolveInput<C, Field<Contract<C>, 'files'>[P], Stage, [...D, 0]>
      : Field<Contract<C>, 'files'>[P] : Contract<C> extends { files: object } ? never : unknown
  : K extends 'param' ? Stage extends 'template' ? unknown : never : never;
type PlaceholderKind = 'var' | 'value' | 'data' | 'const' | 'file' | 'fileraw' | 'param';
type CheckKind<C, S extends string, K extends PlaceholderKind, Stage extends ProcessingStage, D extends readonly unknown[]> =
  D['length'] extends 20 ? 'unknown' : S extends `${string}{${K}:${infer P}}${infer Tail}`
    ? Stage extends 'pulse' ? false : [Whole<C, K, P, Stage, D>] extends [never] ? false
      : CheckKind<C, Tail, K, Stage, [...D, 0]> : true;
type CompositeChecks<C, S extends string, Stage extends ProcessingStage, D extends readonly unknown[]> = {
  [K in PlaceholderKind]: CheckKind<C, S, K, Stage, D>
}[PlaceholderKind];
type Composite<C, S extends string, Stage extends ProcessingStage, D extends readonly unknown[]> =
  false extends CompositeChecks<C, S, Stage, D> ? never
    : 'unknown' extends CompositeChecks<C, S, Stage, D> ? unknown : string;
type ResolveString<C, S extends string, Stage extends ProcessingStage, D extends readonly unknown[]> =
  string extends S ? string : S extends `{${infer K}:${infer P}}`
    ? K extends PlaceholderKind ? P extends `${string}}${string}` ? Composite<C, S, Stage, D> : Whole<C, K, P, Stage, D>
      : S extends `${string}{${PlaceholderKind}:${string}` ? Composite<C, S, Stage, D> : S
    : S extends `${string}{${PlaceholderKind}:${string}` ? Composite<C, S, Stage, D> : S;
/**
 * Resolve literal placeholders and their processing stage. No runtime values are read.
 * A complete value keeps its logical type; composite text is string. Unknown files/constants
 * are unknown, rather than a claim that the desired property type was proved.
 */
export type ResolveInput<C, V, Stage extends ProcessingStage = 'event', D extends readonly unknown[] = []> =
  D['length'] extends 20 ? unknown : V extends string ? ResolveString<C, V, Stage, D>
  : V extends object ? { [K in keyof V]: ResolveInput<C, V[K], Stage, [...D, 0]> } : V;

/** Omitted flags use their protocol default; unresolved flags preserve both boolean outcomes. */
export type ResolveBoolean<C, V, Default extends boolean> = [Exclude<V, undefined>] extends [never] ? Default
  : ResolveInput<InputContext<C>, Exclude<V, undefined>, 'initial'> extends infer R
    ? [R] extends [never] ? never : unknown extends R ? boolean
      : [R] extends [boolean] ? R | (undefined extends V ? Default : never) : never : never;

type FlatItem<V, D extends readonly unknown[]> = D['length'] extends 20 ? unknown
  : V extends readonly unknown[] ? FlatItem<V[number], [...D, 0]> : V;
type Flatten<A extends readonly unknown[], Result extends unknown[] = [], D extends readonly unknown[] = []> =
  D['length'] extends 20 ? unknown[] : A extends readonly [infer H, ...infer R]
    ? Flatten<R, [...Result, ...(H extends readonly unknown[] ? Flatten<H, [], [...D, 0]> : [H])], D>
    : number extends A['length'] ? [...Result, ...FlatItem<A[number], D>[]] : Result;
type FlattenArgs<A extends readonly unknown[], Flag> = Flag extends true ? Flatten<A> : A;
/** Shared with finish; the flag is preprocessed once and unknown flags preserve both layouts. */
export type LogicalArguments<C, A, Stage extends ProcessingStage> = ResolveBoolean<C, Field<A, 'flattenarrayargs', false>, false> extends infer Flag
  ? [Flag] extends [never] ? never : A extends { args: infer Args }
    ? ResolveInput<C, Args, Stage> extends infer R ? R extends readonly unknown[] ? FlattenArgs<R, Flag> : [R] : never : [] : never;
type LogicalArgs<C, A> = LogicalArguments<C, A, C extends { row: unknown } ? 'cell' : 'event'>;
type Transport<A> = A extends readonly unknown[] ? { [K in keyof A]: A[K] extends string ? A[K] : string } : never;
/** Logical JSON parameters versus transported process argv. Objects/arrays become JSON text. */
export type ScriptArgumentsOf<C, A, Mode extends 'logical' | 'argv' = 'logical'> =
  true extends ContainsNever<LogicalArgs<C, A>> ? never
    : Mode extends 'argv' ? Transport<LogicalArgs<C, A>> : LogicalArgs<C, A>;
