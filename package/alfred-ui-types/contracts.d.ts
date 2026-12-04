import type { JSONActions } from './actions.js';
import type { ReferenceRegistry } from './references.js';
import type { JSONValue } from './values.js';

/** Explicit script promises. argv is the transported string tuple, result is JSON Actions. */
export interface ScriptContract {
  args?: readonly JSONValue[];
  argv?: readonly string[];
  result: JSONActions;
}
/**
 * Optional static promises for data not fully described by the initial UI.
 * These declarations do not load files, parse input, or verify runtime values.
 * @example type Contract = { variables: { enabled: boolean }; rows: { results: { uid: string } } };
 */
export interface UIContract {
  variables?: object;
  rows?: Readonly<Record<string, object>>;
  references?: ReferenceRegistry;
  constants?: Readonly<Record<string, JSONValue>>;
  files?: Readonly<Record<string, unknown>>;
  scripts?: Readonly<Record<string, ScriptContract>>;
  /** Required fields of the downstream finish payload, when the workflow declares one. */
  finish?: { args?: readonly JSONValue[]; variables?: object };
  /** Only enable when every items update is checked through state transitions. */
  closedPickers?: boolean;
}
