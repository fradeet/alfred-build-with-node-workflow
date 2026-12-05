/** Internal shared utilities. No values in this module exist at runtime. */
import type { PreprocessingText } from './values.js';

/** Logical native values do not regain preprocessing inside an already substituted object. */
export type NativeShape<T, D extends readonly unknown[] = []> = D['length'] extends 20 ? unknown
  : T extends PreprocessingText ? never : T extends object ? { [K in keyof T]: NativeShape<T[K], [...D, 0]> } : T;
export type Field<T, K extends PropertyKey, F = {}> = T extends unknown ? K extends keyof T ? T[K] : F : never;
export type Merge<A, B> = Omit<A, keyof B> & B;
export type StaticID<S> = S extends string ? string extends S ? never
  : S extends `${string}{${string}` ? never : S : never;
export type Kind<C> = C extends { type: infer K } ? K : C extends object ? 'view' : never;
export type Widen<T, D extends readonly unknown[] = []> = D['length'] extends 20 ? unknown
  : T extends string ? string : T extends number ? number
  : T extends boolean ? boolean : T extends readonly unknown[] ? readonly Widen<T[number], [...D, 0]>[]
  : T extends object ? { [K in keyof T]: Widen<T[K], [...D, 0]> } : T;
export type ContainsNever<T, D extends readonly unknown[] = []> = [T] extends [never] ? true
  : D['length'] extends 20 ? false : T extends readonly unknown[]
    ? true extends { [K in keyof T]: ContainsNever<T[K], [...D, 0]> }[number] ? true : false
  : T extends object ? true extends { [K in keyof T]-?: ContainsNever<T[K], [...D, 0]> }[keyof T] ? true : false : false;
/** Prefer a literal dotted key before interpreting a nested property path. */
type NonNullAt<T, P extends string> = T extends unknown ? P extends keyof T ? T[P] : P extends `${infer H}.${infer R}`
    ? H extends keyof T ? At<T[H], R> : never : never : never;
export type At<T, P extends string> = NonNullAt<NonNullable<T>, P> extends infer V
  ? [V] extends [never] ? never : V | Extract<T, null | undefined> : never;
export type Paths<T, D extends readonly unknown[] = []> = D['length'] extends 8 ? never
  : T extends readonly unknown[] ? never : T extends object ? string extends keyof T ? string : {
    [K in keyof T & string]-?: K | `${K}.${Paths<T[K], [...D, 0]>}`
  }[keyof T & string] : never;
declare const issue: unique symbol;
/** An explanatory type diagnostic, never a property to add to JSON. */
export type TypeIssue<P extends string, M extends string> = { readonly [issue]: `${P}: ${M}` };
export type IsIssue<T> = T extends { readonly [issue]: string } ? true : false;
export type IssuePath<T> = T extends { readonly [issue]: `${infer P}: ${string}` } ? P : never;
export type Join<P extends string, K extends string | number> = P extends '' ? `${K}` : `${P}.${K}`;
