import type { AlfredUI, ChildConstraints, Input, PickerFor, PickerItem } from 'alfred-ui-types/schema';
import type { ContextualAlfredUI, StrictAlfredUI, UIRegistry } from 'alfred-ui-types/context';
import type { AlfredUI as LegacyUI, PickerFor as LegacyPickerFor } from 'alfred-ui-types';

// @ts-expect-error Context 的严格入口不从 Schema 导出。
import type { StrictAlfredUI as SchemaStrict } from 'alfred-ui-types/schema';
// @ts-expect-error Schema 不提供项目 Registry。
import type { UIRegistry as SchemaRegistry } from 'alfred-ui-types/schema';
// @ts-expect-error Schema 没有运行时 helper。
import { defineUI as schemaHelper } from 'alfred-ui-types/schema';
// @ts-expect-error Context 子路径也是纯类型。
import { defineUI as contextHelper } from 'alfred-ui-types/context';

export interface ExtendedUI extends LegacyUI { applicationName: string }
export const ui = { window: { root: {} } } as const satisfies AlfredUI;
export type LocalConstraints = ChildConstraints<'border'>;
export type LocalPicker = PickerFor<readonly [{ value: 'one' }]>;
export type LegacyContext = ContextualAlfredUI<{}>;
export type Strict = StrictAlfredUI<typeof ui>;
export type Registry = UIRegistry<typeof ui>;

type ExpectNever<T extends never> = T;
export type SchemaRuntimeExports = ExpectNever<keyof typeof import('alfred-ui-types/schema')>;
export type ContextRuntimeExports = ExpectNever<keyof typeof import('alfred-ui-types/context')>;

// @ts-expect-error an originally reachable implementation type remains a root-only compatibility export.
import type { UnionKeys as SchemaUnionKeys } from 'alfred-ui-types/schema';
// @ts-expect-error historical implementation aliases are absent from the new Context entry.
import type { StringParams as ContextStringParams } from 'alfred-ui-types/context';
import type { ConstraintProperty, ItemValue, Spec, StringParams, UnionKeys } from 'alfred-ui-types';
export type CompatibilityAliases = [
  ConstraintProperty<'border'>, ItemValue<{ value: 'all' }>, Spec<{}, {}>,
  StringParams<'{param:title}'>, UnionKeys<{ first: 1 } | { second: 2 }>,
];

export function rootPicker<Items extends readonly PickerItem[]>(
  items: Items, selected: Input<ItemValue<Items[number]>>,
): LegacyPickerFor<Items> {
  return { type: 'picker', items, selected };
}

export function schemaPicker<Items extends readonly PickerItem[]>(
  items: Items, selected: Input<ItemValue<Items[number]>>,
): PickerFor<Items> {
  return { type: 'picker', items, selected };
}
