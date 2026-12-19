import type { AlfredUI, VariableConfig, Window } from './config.js';
import type { Component, DynamicComponent, FileComponent, Picker, PickerItem, TemplateComponent, View, ViewBase } from './components.js';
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

type StaticView<L extends Layout, Depth extends readonly unknown[]> = {
  [Parent in L]: Omit<ViewBase, 'components'> & Extract<LayoutProperties, { layout?: Parent }> & {
    components?: Input<readonly Input<LayoutChild<Parent, [...Depth, 0]>>[]>;
  }
}[L];

/** 视图的本地布局检查。省略泛型时可选择任一静态布局，包含缺省 stack。 */
export type ViewFor<L extends Layout = Layout> = StaticView<L, []>;

type DynamicView<Depth extends readonly unknown[]> = Omit<ViewBase, 'components'> & DynamicLayout & {
  components?: Input<readonly Input<ComponentAt<[...Depth, 0]>>[]>;
};
// 检查根下前 16 条父子路径。在边界上保留完整 View 协议，停止展开布局关联。
type LayoutCheckDepth = 16;
type ViewAt<Depth extends readonly unknown[]> = Depth['length'] extends LayoutCheckDepth
  ? View : StaticView<Layout, Depth> | DynamicView<Depth>;
type NativeControl = Exclude<Component, { type?: 'view' } | FileComponent | TemplateComponent | DynamicComponent>;
/** 种类未知时仍可检查显式内联子树，但不能根据包装层推断子组件的布局约束。 */
interface SchemaDynamicComponent<Child> extends Omit<DynamicComponent, 'components'> {
  components?: Input<readonly Input<Child>[]>;
}
type UnresolvedComponent<Depth extends readonly unknown[]> =
  FileComponent | TemplateComponent | SchemaDynamicComponent<Depth['length'] extends LayoutCheckDepth
    ? Component : ComponentAt<[...Depth, 0]>>;
/** 未展开的子组件可能自带 constraints；显式覆盖仍须匹配父布局。 */
type UnresolvedChild<L extends Layout, Depth extends readonly unknown[]> = UnresolvedComponent<Depth> & {
  constraints?: Input<ChildConstraints<L>>;
};
type LayoutChild<L extends Layout, Depth extends readonly unknown[]> = L extends 'border' | 'flex'
  ? ((NativeControl | ViewAt<Depth>) & ConstraintProperty<L>) | UnresolvedChild<L, Depth>
  : ComponentAt<Depth>;
type ComponentAt<Depth extends readonly unknown[]> = NativeControl | UnresolvedComponent<Depth> | ViewAt<Depth>;

/** 检查内联 view 根下前 16 层的布局关联；更深处继续按基础协议检查。 */
export type SchemaComponent = ComponentAt<[]>;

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
  /** 单列旧选择类型，使未具体化的 Items 也能用于原有泛型工厂。 */
  selected?: Input<ItemValue<Items[number]>> | Input<SelectionFor<Items>>;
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
