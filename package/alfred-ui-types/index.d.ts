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
export type { TypedTemplateParameters } from './template-inference.js';
export type { UIContract, ScriptContract } from './contracts.js';
export type { VariablesOf, VariableValuesOf, VariableReference, ScriptVariablesOf, PossibleScriptVariablesOf, ScriptEnvironmentOf } from './variables.js';
export type { UIState, StateOf, RegistryOf, SheetRegistryOf } from './state.js';
export type { ProcessingStage, ActionContext, ValueOf, ResolveInput, ScriptArgumentsOf } from './placeholders.js';
export type { CellRegistry, BindingPaths, BindingPatchFor, DataRowFor, DataReference, BasicDataFilterFor, DataModifyFor } from './data-inference.js';
export type { UIDiagnostic, UIDiagnostics } from './inspection.js';
export { defineActions } from './transitions.js';
export type { ApplyJSONActions, ApplyAction, ApplyActions, InsertRegistry, RemoveRegistry, ReplaceRegistry } from './transitions.js';
export type {
  WindowTarget, ReferenceRegistry, ComponentRegistry, UIRegistry, ValueReference,
  FunctionActionFor, JSONActionsFor, ActionFor, CheckedAction, ReferencedAlfredUI,
} from './references.js';
