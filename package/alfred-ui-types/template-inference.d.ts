import type { TemplateParameterNames } from './inference.js';
import type { JSONValue, PreprocessingText } from './values.js';
import type { ComponentConfigFor, ComponentKind } from './component-spec.js';
import type { Field } from './model.js';

type ParamShape<T, E, Templates, D extends readonly unknown[]> = T extends { type: 'template'; src: infer S extends keyof Templates }
  ? Omit<ComponentConfigFor<'template'>, 'params'> & { params: TypedParams<Templates[S], Templates, [...D, 0]> }
  : T extends { type: infer K extends ComponentKind } ? ComponentConfigFor<K> : E;
type ParamRaw<E> = unknown extends E ? JSONValue : Exclude<E, PreprocessingText | undefined>;
type ParamItem<E> = Extract<ParamRaw<E>, readonly unknown[]> extends readonly (infer I)[] ? I : JSONValue;
type CompositeUse<S extends string> = [TemplateParameterNames<S>] extends [never] ? never
  : { name: TemplateParameterNames<S>; value: JSONValue };
type ParamUses<T, E, Templates, D extends readonly unknown[]> = D['length'] extends 20 ? never
  : T extends string ? T extends `{param:${infer P}}` ? P extends `${string}}${string}`
    ? CompositeUse<T> : { name: P; value: ParamRaw<E> }
    : CompositeUse<T>
  : T extends readonly unknown[] ? ParamUses<T[number], ParamItem<E>, Templates, [...D, 0]>
  : T extends object ? { [K in keyof T]: ParamUses<T[K], Field<ParamShape<T, E, Templates, D>, K, JSONValue>, Templates, [...D, 0]> }[keyof T] : never;
type Intersect<U> = (U extends unknown ? (value: U) => void : never) extends (value: infer I) => void ? I : never;
type ParamValue<Uses, P> = [Intersect<Extract<Uses, { name: P }>>] extends [never] ? never
  : Intersect<Extract<Uses, { name: P }>> extends { value: infer V } ? V : JSONValue;
type TypedParams<T, Templates, D extends readonly unknown[]> = D['length'] extends 20 ? Record<TemplateParameterNames<T>, JSONValue> : {
  [P in TemplateParameterNames<T>]: ParamValue<ParamUses<T, ComponentConfigFor<'view'>, Templates, D>, P>
};
/**
 * Complete substitutions use destination types; composite text accepts JSON values.
 * Repeated incompatible uses produce never. Supply Templates to follow parameter forwarding.
 * TemplateParameters retains its original name-only contract; defineUI also checks instances.
 * @example type P = TypedTemplateParameters<{ type: 'checkbox'; checked: '{param:on}' }>; // { on: boolean }
 * @see https://www.alfredapp.com/help/alfredui/templates/
 */
export type TypedTemplateParameters<T, Templates = {}> = TypedParams<T, Templates, []>;
