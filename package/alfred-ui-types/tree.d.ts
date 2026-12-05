import type { Field, StaticID, Merge, TypeIssue } from './model.js';
import type { SubstituteParameters } from './references.js';
import type { Component } from './components.js';
import type { Input } from './values.js';

/** Internal marker for structure that cannot be established statically. */
export interface UnknownTree { readonly __unknownTree: true }
type ComponentFiles<F> = { [K in keyof F as F[K] extends Input<Component> ? K : never]: Extract<F[K], Input<Component>> };
/** Inline templates override same-named file promises; unrelated JSON files are not templates. */
export type TemplatesFor<UI, C> = Merge<ComponentFiles<Field<C, 'files'>>,
  UI extends { templates: infer T extends Readonly<Record<string, Input<Component>>> } ? T : {}>;
type Instance<Base, C> = Merge<Base, Pick<C, Extract<keyof C, 'id' | 'constraints'>>>;
type SeenInstance<Seen extends readonly unknown[], C> = Seen extends readonly [infer H, ...infer R]
  ? [C] extends [H] ? [H] extends [C] ? true : SeenInstance<R, C> : SeenInstance<R, C> : false;
type Key<C> = Pick<C, Extract<keyof C, 'type' | 'src' | 'params'>>;
type NormalizeArray<A extends readonly unknown[], T, F, Seen extends readonly unknown[], D extends readonly unknown[]> = {
  [I in keyof A]: NormalizeTree<A[I], T, F, Seen, D>
};
/** Expand only components; events and data rows are separate scopes, not children. */
export type NormalizeTree<C, T = {}, F = {}, Seen extends readonly unknown[] = [], D extends readonly unknown[] = []> =
  D['length'] extends 20 ? UnknownTree
  : C extends string ? C extends `{file:${infer P}}` ? P extends keyof F
    ? NormalizeTree<F[P], T, F, Seen, [...D, 0]> : UnknownTree : UnknownTree
  : C extends { type: 'template'; src: infer S extends string } ? string extends S ? C : SeenInstance<Seen, Key<C>> extends true
    ? TypeIssue<'template', `Circular template "${S}"`>
    : S extends keyof T ? NormalizeTree<Instance<SubstituteParameters<T[S], Field<C, 'params'>>, C>, T, F, [...Seen, Key<C>], [...D, 0]>
    : S extends keyof F ? NormalizeTree<Instance<SubstituteParameters<F[S], Field<C, 'params'>>, C>, T, F, [...Seen, Key<C>], [...D, 0]> : C
  : C extends { type: 'file'; src: infer S extends keyof F }
    ? string extends S ? C : SeenInstance<Seen, Key<C>> extends true ? TypeIssue<'file', 'Circular component file'>
      : NormalizeTree<Instance<SubstituteParameters<F[S], Field<C, 'params'>>, C>, T, F, [...Seen, Key<C>], [...D, 0]>
  : C extends object ? { [K in keyof C]: K extends 'components' ? C[K] extends readonly unknown[]
    ? NormalizeArray<C[K], T, F, Seen, [...D, 0]> : UnknownTree : C[K] } : UnknownTree;

type ChildrenIDs<C, D extends readonly unknown[], IDs extends readonly unknown[] = []> = C extends readonly unknown[] ? number extends C['length'] ? IDs
  : C extends readonly [infer H, ...infer R]
  ? ChildrenIDs<R, D, [...IDs, ...TreeIDs<H, D>]> : IDs : IDs;
export type TreeIDs<C, D extends readonly unknown[] = []> = D['length'] extends 20 ? []
  : C extends object ? [...(C extends { id: infer ID } ? [StaticID<ID>] extends [never] ? [] : [StaticID<ID>] : []),
    ...ChildrenIDs<Field<C, 'components', []>, [...D, 0]>] : [];
export type Duplicates<IDs extends readonly unknown[], Seen = never, Found = never> = IDs extends readonly [infer H, ...infer R]
  ? Duplicates<R, Seen | H, Found | Extract<H, Seen>> : Found;
export type TreeUncertainty<C, D extends readonly unknown[] = []> = D['length'] extends 20 ? 'depth'
  : C extends UnknownTree ? 'structure' : C extends { type: 'file' | 'template' } ? 'external component'
  : C extends { type: infer K extends string } ? string extends K ? 'component kind'
    : K extends `${string}{${string}` ? 'component kind' : NodeUncertainty<C, D>
  : C extends object ? NodeUncertainty<C, D> : 'structure';
type NodeUncertainty<C, D extends readonly unknown[]> = (C extends { id: infer ID extends string }
  ? string extends ID ? 'id' : ID extends `${string}{${string}` ? 'id' : never : never)
  | (C extends { components: infer A } ? A extends readonly unknown[]
    ? (number extends A['length'] ? 'array membership' : never) | TreeUncertainty<A[number], [...D, 0]> : 'children' : never);
