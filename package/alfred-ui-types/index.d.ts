/** Alfred UI Toolkit 的兼容入口及可选编译期检查 helper。 */
export { defineUI } from './context/strict.js';
export type * from './schema/index.js';
export type * from './context/index.js';

// Preserve aliases reachable through the original declaration wildcard exports.
export type { ConstraintProperty, ItemValue, Persistence, WithConstraints } from './schema/local.js';
export type { StaticComponent, UnionKeys, UnionValue, UpdateSource } from './schema/components.js';
export type { Spec, Updates } from './schema/component-spec.js';
export type {
  ContextView, InstanceConstraints, InstanceParams, Native, ParamsIn, StaticView, StringParams,
} from './context/inference.js';
