/** Alfred UI Toolkit 的类型入口及可选编译期检查 helper。 */
export { defineUI } from './strict.js';
export type { StrictAlfredUI } from './strict.js';
export type * from './values.js';
export type * from './layouts.js';
export type * from './events.js';
export type * from './config.js';
export type * from './components.js';
export type * from './data.js';
export type * from './actions.js';
export type * from './component-spec.js';
export type * from './inference.js';
export type {
  WindowTarget, ReferenceRegistry, ComponentRegistry, UIRegistry, ValueReference,
  FunctionActionFor, JSONActionsFor, ActionFor, CheckedAction, ReferencedAlfredUI,
} from './references.js';
