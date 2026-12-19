import type { AlfredUI, Window, VariableConfig } from './config.js';
import type { Component, TemplateComponent, Picker, PickerItem, ViewBase } from './components.js';
import type { Constraints, Layout, LayoutProperties, DynamicLayout } from './layouts.js';
import type { Input, JSONValue } from './values.js';

/** 从字符串提取全部简单 {param:name}；同名参数自动合并。 */
type StringParams<S extends string> = S extends `${string}{param:${infer P}}${infer R}`
  ? P | StringParams<R> : never;
/** 有限递归避免宽泛 Component / JSON 对象触发无限实例化。 */
type ParamsIn<T, D extends readonly unknown[] = []> = D['length'] extends 20 ? never
  : T extends string ? StringParams<T>
  : T extends readonly unknown[] ? ParamsIn<T[number], [...D, 0]>
  : T extends object ? { [K in keyof T]: ParamsIn<T[K], [...D, 0]> }[keyof T]
  : never;

/**
 * 从保留字面量的模板提取参数名；遍历对象值和数组，不解析外部文件或对象键。
 * 最多遍历 20 层；普通 string 丢失占位符信息，不能用于精确推导。
 * @example type Names = TemplateParameterNames<{ text: '{param:title}' }>; // 'title'
 */
export type TemplateParameterNames<T> = Extract<ParamsIn<T>, string>;
/**
 * 模板参数值表。这里只提取名称，不凭参数名称猜测值类型或枚举。
 * @example type Params = TemplateParameters<{ checked: '{param:on}' }>; // { on: JSONValue }
 */
export type TemplateParameters<T> = { [P in TemplateParameterNames<T>]: JSONValue };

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
type ConstraintProperty<L extends Layout> = L extends 'border' | 'flex'
  ? { constraints: Input<ChildConstraints<L>> }
  : { constraints?: Input<ChildConstraints<L>> };
type WithConstraints<C, L extends Layout> = C extends unknown
  ? Omit<C, 'constraints'> & ConstraintProperty<L> : never;
type InstanceConstraints<T, L extends Layout> = T extends { constraints: Input<ChildConstraints<L>> }
  ? { constraints?: Input<ChildConstraints<L>> } : ConstraintProperty<L>;
type InstanceParams<T> = [TemplateParameterNames<T>] extends [never]
  ? { params?: Readonly<Record<string, never>> }
  : { params: TemplateParameters<T> };

/**
 * 内联或显式提供契约的模板引用；src 和 params 保持逐模板关联。
 * Parent 表示实例所在的父布局；模板内已有合法约束时允许实例省略 constraints。
 * 无参数模板可省略 params。外部模板可将路径作为 Templates 的键显式声明。
 * 当前只提取简单参数，不分析模板间转发、动态名称和外部文件内容。
 * @see https://www.alfredapp.com/help/alfredui/templates/
 * @example const c = { type: 'template', src: 'title', params: { text: 'Hi' } } satisfies TemplateReference<{ title: { text: '{param:text}' } }>;
 */
export type TemplateReference<Templates, Parent extends Layout = 'stack'> = {
  [K in keyof Templates & string]: Omit<TemplateComponent, 'src' | 'params' | 'constraints'>
    & { src: K } & InstanceParams<Templates[K]> & InstanceConstraints<Templates[K], Parent>
}[keyof Templates & string];

/** 从选项值提取选择集合；分隔符忽略 text / value，缺省 value 的项目不贡献枚举。 */
type ItemValue<I> = I extends { type: 'separator' } ? never
  : I extends { value: infer V extends string } ? V : never;
/**
 * 根据静态选项约束 selected；动态选项建议使用基础 Picker。
 * @see https://www.alfredapp.com/help/alfredui/components/picker/
 * @example type Fruit = PickerFor<readonly [{ value: 'apple' }, { value: 'banana' }]>;
 */
export type PickerFor<Items extends readonly PickerItem[]> = Omit<Picker, 'items' | 'selected'> & {
  items: Items;
  selected?: Input<ItemValue<Items[number]>>;
};

type Native = Exclude<Component, { type?: 'view' } | { type: 'template' }>;
type StaticView<Templates> = {
  [L in Layout]: Omit<ViewBase, 'components'> & Extract<LayoutProperties, { layout?: L }> & {
    components?: Input<readonly Input<ContextualComponent<Templates, L>>[]>;
  }
}[Layout];
type ContextView<Templates> = StaticView<Templates> | (
  Omit<ViewBase, 'components'> & DynamicLayout & {
    components?: Input<readonly Input<ContextualComponent<Templates>>[]>;
  }
);
/**
 * 关联模板名和父布局的组件类型；其他字段沿用基础协议类型。
 * file、占位符和动态布局的最终内容无法静态确认，不推测其展开结果。
 * picker 的选项关联通过独立的 PickerFor 显式启用。
 * @example type Root = ContextualComponent<{ heading: { type: 'label'; text: '{param:text}' } }>;
 */
export type ContextualComponent<Templates, Parent extends Layout = 'stack'> =
  WithConstraints<Native | ContextView<Templates>, Parent> | TemplateReference<Templates, Parent>;

type Persistence = {
  bundleid: string;
  variablesconfig?: Readonly<Record<string, VariableConfig>>;
} | {
  bundleid?: never;
  variablesconfig?: Readonly<Record<string, Omit<VariableConfig, 'persist'> & { persist?: false }>>;
};
/**
 * 可选的上下文入口：关联模板、递归父布局，并检查持久化所需的 bundleid。
 * 保留基础 AlfredUI，使用方可按需要选择严格入口；不提供运行时函数。
 * Templates 应用 as const satisfies Record<string, Component> 保留字面量。
 * @example type UI = ContextualAlfredUI<{ heading: { type: 'label'; text: '{param:title}' } }>;
 */
export type ContextualAlfredUI<Templates extends Readonly<Record<string, Input<Component>>>> =
  Omit<AlfredUI, 'templates' | 'window' | 'bundleid' | 'variablesconfig'> & Persistence & {
    templates: Templates;
    window: Input<Omit<Window, 'root'> & { root: Input<ContextualComponent<Templates>> }>;
  };
