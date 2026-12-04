import type { UIContract } from './contracts.js';
import type { Field, Widen } from './model.js';

/** Declared names, not proof that an event has already assigned a variable. */
export type VariablesOf<UI, C extends UIContract = {}> = Extract<
  keyof Field<UI, 'variables'> | keyof Field<UI, 'variablesconfig'> | keyof Field<C, 'variables'>, string>;
/** A complete variable placeholder using a declared name. */
export type VariableReference<UI, C extends UIContract = {}> = `{var:${VariablesOf<UI, C>}}`;
type ConfigValue<V> = V extends { src: 'args' } ? readonly string[] | null
  : V extends { default: string } ? string : string | null;
/** Explicit contracts win; otherwise widen initial literals and conservatively model input. */
export type VariableValuesOf<UI, C extends UIContract = {}> = {
  readonly [K in VariablesOf<UI, C>]: K extends keyof Field<C, 'variables'> ? Field<C, 'variables'>[K]
    : K extends keyof Field<UI, 'variables'> ? Widen<Field<UI, 'variables'>[K]>
    : K extends keyof Field<UI, 'variablesconfig'> ? ConfigValue<Field<UI, 'variablesconfig'>[K]> : never;
};
/** UI variables definitely exported to a script; excludes unrelated host environment variables. */
export type ScriptVariablesOf<UI> = {
  [K in keyof Field<UI, 'variablesconfig'>]: Field<UI, 'variablesconfig'>[K] extends { scriptenv: true } ? K : never
}[keyof Field<UI, 'variablesconfig'>] & string;
/** Names possibly exported when scriptenv is a boolean rather than the literal true. */
export type PossibleScriptVariablesOf<UI> = {
  [K in keyof Field<UI, 'variablesconfig'>]: true extends Field<Field<UI, 'variablesconfig'>[K], 'scriptenv', false> ? K : never
}[keyof Field<UI, 'variablesconfig'>] & string;
/** Transported environment values must be parsed before using their logical JSON type. */
export type ScriptEnvironmentOf<UI> = { readonly [K in PossibleScriptVariablesOf<UI>]?: string };
