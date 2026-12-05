import type { AlfredUI, VariableConfig, Window } from './config.js';
import type { Component, DynamicComponent, FileComponent, Picker, PickerItem, TemplateComponent, ViewBase } from './components.js';
import type { Constraints, DynamicLayout, Layout, LayoutProperties } from './layouts.js';
import type { Input, PreprocessingPlaceholder, PreprocessingText } from './values.js';

/**
 * 父布局对直接子组件的约束要求；动态布局使用基础 Constraints。
 * @see https://www.alfredapp.com/help/alfredui/layouts/constraints/
 * @example type BorderChild = ChildConstraints<'border'>;
 */
export type ChildConstraints<L extends Layout> = Constraints & (
  L extends 'border' ? { region: NonNullable<Constraints['region']> }
  : L extends 'flex' ? { grid: NonNullable<Constraints['grid']> }
  : unknown
);
export type ConstraintProperty<L extends Layout> = L extends 'border' | 'flex'
  ? { constraints: Input<ChildConstraints<L>> }
  : { constraints?: Input<ChildConstraints<L>> };
export type WithConstraints<C, L extends Layout> = C extends unknown
  ? Omit<C, 'constraints'> & ConstraintProperty<L> : never;

/** 视图的本地布局检查。省略泛型时可选择任一静态布局，包含缺省 stack。 */
export type ViewFor<L extends Layout = Layout> = {
  [Parent in L]: Omit<ViewBase, 'components'> & Extract<LayoutProperties, { layout?: Parent }> & {
    components?: Input<readonly Input<LayoutChild<Parent>>[]>;
  }
}[L];

type DynamicView = Omit<ViewBase, 'components'> & DynamicLayout & {
  components?: Input<readonly Input<SchemaComponent>[]>;
};
type NativeControl = Exclude<Component, { type?: 'view' } | FileComponent | TemplateComponent | DynamicComponent>;
type UnresolvedComponent = FileComponent | TemplateComponent | DynamicComponent;
type LayoutChild<L extends Layout> = L extends 'border' | 'flex'
  ? ((NativeControl | ViewFor | DynamicView) & ConstraintProperty<L>) | UnresolvedComponent
  : SchemaComponent;

/** 递归检查内联 view 的直接子组件；保留动态种类、文件和模板。 */
export type SchemaComponent = NativeControl | ViewFor | DynamicView | UnresolvedComponent;

/** 旧根导出的静态选项值查询。 */
export type ItemValue<I> = I extends { type: 'separator' } ? never
  : I extends { value: infer V extends string } ? V : never;

/** 从静态选项或动态选项推导 selected 可接收的值。 */
type SelectionValue<I> = I extends { type: 'separator' } ? never
  : I extends PreprocessingPlaceholder ? string
  : I extends PickerItem ? 'value' extends keyof I
    ? Extract<I['value'], PreprocessingText> extends never ? Exclude<I['value'], undefined> : string
    : never : never;
type PickerItems = NonNullable<Picker['items']>;
type SelectionFor<Items extends PickerItems> =
  Items extends readonly Input<PickerItem>[] ? SelectionValue<Items[number]> : string;

/**
 * 根据单个 picker 的静态选项值约束 selected；动态选项保留 string。
 * @see https://www.alfredapp.com/help/alfredui/components/picker/
 * @example type Fruit = PickerFor<readonly [{ value: 'apple' }, { value: 'banana' }]>;
 */
export type PickerFor<Items extends PickerItems> = Omit<Picker, 'items' | 'selected'> & {
  items: Items;
  selected?: Input<SelectionFor<Items>>;
};

export type Persistence = {
  bundleid: string;
  variablesconfig?: Readonly<Record<string, VariableConfig>>;
} | {
  bundleid?: never;
  variablesconfig?: Readonly<Record<string, Omit<VariableConfig, 'persist'> & { persist?: false }>>;
};

/** 纯 Schema 根入口，检查窗口和模板树的局部布局及 persist 所需的 bundleid。 */
export type SchemaAlfredUI =
  Omit<AlfredUI, 'window' | 'templates' | 'bundleid' | 'variablesconfig'> & Persistence & {
    window: Input<Omit<Window, 'root'> & { root: Input<SchemaComponent> }>;
    templates?: Input<Readonly<Record<string, Input<SchemaComponent>>>>;
  };
