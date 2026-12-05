import type { UIContract } from './contracts.js';
import type { ComponentRegistry, WindowTarget } from './references.js';
import type { VariableValuesOf } from './variables.js';
import type { Field, Merge, StaticID } from './model.js';
import type { NormalizeTree, TreeUncertainty, UnknownTree, TemplatesFor } from './tree.js';

/** A purely static execution model. It is not a runtime state handle. */
export interface UIState {
  readonly tree: unknown;
  readonly templates: unknown;
  readonly contract: UIContract;
  readonly variables: object;
  readonly window: unknown;
  readonly sheets: object;
  readonly phase: 'active' | 'finished' | 'unknown';
  readonly uncertainty: string;
}
/** Construct an initial tree; contracts are explicit promises and are never written to JSON. */
export type StateOf<UI, C extends UIContract = {}> = {
  readonly tree: NormalizeTree<Field<Field<UI, 'window'>, 'root', UnknownTree>, TemplatesFor<UI, C>, Field<C, 'files'>>;
  readonly templates: TemplatesFor<UI, C>;
  readonly contract: C;
  readonly variables: VariableValuesOf<UI, C>;
  readonly window: Field<UI, 'window'>;
  readonly sheets: {};
  readonly phase: 'active';
  readonly uncertainty: TreeUncertainty<NormalizeTree<Field<Field<UI, 'window'>, 'root', UnknownTree>, TemplatesFor<UI, C>, Field<C, 'files'>>>;
};
type WindowRegistry<W> = W extends { id: infer ID } ? { [K in StaticID<ID>]: WindowTarget } : {};
type IsUnion<T, Whole = T> = T extends unknown ? [Whole] extends [T] ? false : true : never;
type Entry<N> = N extends { id: infer ID } ? [StaticID<ID>] extends [never] ? {}
  : true extends IsUnion<StaticID<ID>> ? {} : { [K in StaticID<ID>]: N } : {};
/** Disjoint IDs can intersect directly; only a collision needs the later-entry override. */
type AppendRegistry<R, Next> = [Extract<keyof R, keyof Next>] extends [never] ? R & Next : Merge<R, Next>;
type ChildRegistry<A, D extends readonly unknown[], R = {}> = A extends readonly unknown[]
  ? number extends A['length'] ? R : A extends readonly [infer H, ...infer Rest]
    ? ChildRegistry<Rest, D, AppendRegistry<R, GuaranteedRegistry<H, D>>> : R : R;
type BranchRegistry<N, D extends readonly unknown[]> = N extends object
  ? Merge<Entry<N>, ChildRegistry<Field<N, 'components', []>, [...D, 0]>> : {};
type CommonRegistry<R, Keys extends keyof R = keyof R> = { [K in Keys]: R[K] };
/** Only IDs present in every static branch are definite; ordinary arrays may be empty. */
export type GuaranteedRegistry<N, D extends readonly unknown[] = []> = D['length'] extends 20 ? {}
  : [N] extends [never] ? {} : CommonRegistry<BranchRegistry<N, D>>;
type GuaranteedWindow<W> = true extends IsUnion<Field<W, 'id', never>> ? {} : CommonRegistry<WindowRegistry<W>>;
/** IDs from the current main tree. Sheet/cell scopes are intentionally separate. */
export type RegistryOf<S extends UIState> = S extends unknown ? S['phase'] extends 'finished' ? {}
  : S['phase'] extends 'unknown' ? {}
    : Merge<Merge<GuaranteedRegistry<S['tree']>, GuaranteedWindow<S['window']>>, Field<S['contract'], 'references'>> : never;
/** Retain the reason for uncertainty instead of asserting a successful no-op. */
export type UncertainState<S extends UIState, Reason extends string, Structure extends boolean = true> =
  Merge<S, { readonly tree: Structure extends true ? UnknownTree : S['tree'];
    readonly contract: Structure extends true ? Omit<S['contract'], 'references'> : S['contract'];
    readonly uncertainty: S['uncertainty'] | Reason }>;
/** Separate local registry for an explicitly known sheet. */
export type SheetRegistryOf<S extends UIState, ID extends keyof S['sheets']> = S['phase'] extends 'active'
  ? ComponentRegistry<S['sheets'][ID]> : {};
