import type { UIContract } from './contracts.js';
import type { StateOf } from './state.js';
import type { Field } from './model.js';
import type { TreeIDs, Duplicates } from './tree.js';

/** Optional static findings. Warnings describe ignored/clamped values, not native parser errors. */
export interface UIDiagnostic {
  readonly path: string;
  readonly severity: 'error' | 'warning' | 'info';
  readonly code: string;
  readonly message: string;
}
type Finding<P extends string, S extends UIDiagnostic['severity'], C extends string, M extends string> = {
  readonly path: P; readonly severity: S; readonly code: C; readonly message: M;
};
type WindowFindings<W> = (W extends { borderless: true; toolbar: unknown }
  ? Finding<'window.toolbar', 'warning', 'ignored-toolbar', 'A borderless window does not support a toolbar'> : never)
  | (W extends { cornerradius: number } ? W extends { borderless: true } ? never
    : W extends { borderless: false } ? Finding<'window.cornerradius', 'warning', 'inactive-radius', 'cornerradius only applies to borderless windows'>
      : 'borderless' extends keyof W ? never : Finding<'window.cornerradius', 'warning', 'inactive-radius', 'cornerradius requires borderless'> : never);
type KnownNumber<N, P extends string, Integer extends boolean = false> = N extends number ? number extends N ? never
  : Integer extends true ? `${N}` extends `${bigint}` ? never
    : Finding<P, 'warning', 'integer-property', 'This property is documented as an integer'> : never : never;
type Columns<N, P extends string> = N extends number ? number extends N ? never
  : N extends 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 ? never
    : Finding<P, 'warning', 'dataview-columns', 'Alfred clamps dataview cols to the range 1–16'> : never;
type NodeFindings<N, P extends string, D extends readonly unknown[] = []> = D['length'] extends 20
  ? Finding<P, 'info', 'analysis-depth', 'Analysis stopped at the documented depth limit'>
  : N extends object ? (N extends { type: 'dataview' } ? Columns<Field<N, 'cols', never>, `${P}.cols`>
    | KnownNumber<Field<Field<N, 'cell'>, 'height', never>, `${P}.cell.height`, true>
    | NodeFindings<Field<Field<N, 'cell'>, 'root', never>, `${P}.cell.root`, [...D, 0]> : never)
    | (N extends { components: infer A extends readonly unknown[] } ? ChildrenFindings<A, `${P}.components`, [...D, 0]> : never)
    : never;
type ChildrenFindings<A extends readonly unknown[], P extends string, D extends readonly unknown[]> =
  number extends A['length'] ? NodeFindings<A[number], `${P}.${number}`, D>
  : { [K in keyof A]: NodeFindings<A[K], `${P}.${Extract<K, string>}`, D> }[number];
/**
 * Opt-in diagnostic union for known static facts. It does not execute validation or emit warnings.
 * Unknown numeric values and unconfirmed native restrictions are intentionally not rejected.
 * @example type Findings = UIDiagnostics<{ window: { borderless: true; toolbar: {}; root: {} } }>;
 * @see https://www.alfredapp.com/help/alfredui/window/
 */
export type UIDiagnostics<UI, C extends UIContract = {}> = WindowFindings<Field<UI, 'window'>>
  | NodeFindings<StateOf<UI, C>['tree'], 'window.root'>
  | ([Duplicates<TreeIDs<StateOf<UI, C>['tree']>>] extends [never] ? never
    : Finding<'window.root', 'error', 'duplicate-id', 'Duplicate component ID in a statically known tuple'>)
  | ([StateOf<UI, C>['uncertainty']] extends [never] ? never
    : Finding<'window.root', 'info', 'partial-structure', 'Some structure or array membership is not statically known'>);
