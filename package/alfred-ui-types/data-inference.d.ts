import type { ComponentRegistry } from './references.js';
import type { ComponentUpdateFor, ComponentKind } from './component-spec.js';
import type { At, Kind, Paths } from './model.js';
import type { Input } from './values.js';
import type { BasicDataFilter, DataModify } from './data.js';

/** Local IDs only; templates can be supplied just as for a standalone component tree. */
export type CellRegistry<Root, Templates = {}> = ComponentRegistry<Root, Templates>;
type Updates<C> = Kind<C> extends infer K extends ComponentKind ? ComponentUpdateFor<K> : never;
/** Setter paths, not getter paths. Binding a property does not make it readable as a getter. */
export type BindingPaths<Root, Templates = {}> = {
  [ID in keyof CellRegistry<Root, Templates> & string]: `${ID}.${Paths<Updates<CellRegistry<Root, Templates>[ID]>>}`
}[keyof CellRegistry<Root, Templates> & string];
type BindingValue<R, P extends string> = {
  [ID in keyof R & string]: P extends `${ID}.${infer Path}` ? At<Updates<R[ID]>, Path> : never
}[keyof R & string];
/** All binding fields are optional; explicitly declared business fields keep their modifiers. */
export type BindingPatchFor<Root, Templates = {}> = {
  readonly [P in BindingPaths<Root, Templates>]?: Exclude<BindingValue<CellRegistry<Root, Templates>, P>, undefined>;
};
/** Reserved uid remains optional unless the business contract requires it. */
export type DataRowFor<Root, Business extends object = {}, Templates = {}> = Business
  & { readonly uid?: string } & BindingPatchFor<Root, Templates>;
/** A row placeholder keeps literal dotted keys before considering nested object paths. */
export type DataReference<Row> = `{data:${Paths<Row>}}`;
export type BasicDataFilterFor<Row> = Omit<BasicDataFilter, 'args'> & {
  args: Extract<keyof Row, string> | readonly Extract<keyof Row, string>[];
};
/** Incremental operations preserve the same row contract; UIDs remain open runtime strings. */
export type DataModifyFor<Row> = Omit<DataModify, 'insert' | 'replace'> & {
  insert?: Input<{ position?: Input<'after' | 'before'>; uid?: Input<string>; autoselect?: Input<boolean>;
    src?: Input<readonly Input<Row>[]> }>;
  replace?: Input<{ autoselect?: Input<boolean>; srcmap?: Input<Readonly<Record<string, Input<Row>>>> }>;
};
