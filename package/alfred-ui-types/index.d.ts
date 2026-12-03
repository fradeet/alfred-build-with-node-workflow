/** Alfred UI Toolkit 的纯类型入口，无运行时导出。 */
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
