import type {
  View, Label, Button, Checkbox, Picker, TextField, PasswordField, TextArea,
  MarkdownArea, Progress, ImageView, DataView, WebKitView, FileComponent,
  TemplateComponent,
} from './components.js';
import type { BasicDataProviderUpdate } from './data.js';
import type { PickerFunction, TextAreaFunction, DataViewFunction, WebKitViewFunction } from './actions.js';
import type { EventTrigger } from './events.js';
import type { Image, Input, JSONObject } from './values.js';
import type { NativeShape } from './model.js';

/** 分发式更新投影；沿用 ComponentUpdate 的建模边界，并按组件筛选字段。 */
type Updates<C> = C extends unknown ? Partial<Omit<C, 'type' | 'id' | 'data'>> & (
  C extends DataView ? { data?: Input<BasicDataProviderUpdate> } : unknown
) : never;
/** 元信息的内部结构；unknown 表示文档不足，不等同于没有能力。 */
type Spec<C, G, F = never, E = unknown> = {
  config: C;
  update: Updates<C>;
  getters: G;
  functions: F;
  triggers: E;
};

/**
 * 组件协议元信息。getter 来自官方标记，不从配置字段自动生成。
 * update 是类型库的静态投影，并非已实测的原生 setter 支持矩阵。
 * triggers 仅记录组件页明确列出的事件；unknown 保留未确认情况及生命周期事件边界。
 * file / template 是待展开的引用，其能力不能由伪组件类型确定。
 * @see https://www.alfredapp.com/help/alfredui/components/
 * @example type CheckboxValue = ComponentSpecMap['checkbox']['getters']['checked'];
 */
export interface ComponentSpecMap {
  view: Spec<View, Record<never, never>>;
  label: Spec<Label, { text: string }>;
  button: Spec<Button, { text: string; image: NativeShape<Image> | null }, never, 'actioned' | 'mousedown'>;
  checkbox: Spec<Checkbox, { text: string; checked: boolean }, never, 'changed'>;
  picker: Spec<Picker, { selected: { text: string; value: string } }, PickerFunction, 'changed'>;
  textfield: Spec<TextField, { text: string }, never, 'actioned' | 'changed' | 'typingstopped'>;
  passwordfield: Spec<PasswordField, { text: string }>;
  textarea: Spec<TextArea, { text: string }, TextAreaFunction, 'changed' | 'typingstopped'>;
  markdownarea: Spec<MarkdownArea, Record<never, never>>;
  progress: Spec<Progress, { progress: number }>;
  imageview: Spec<ImageView, { image: NativeShape<Image> | null }>;
  dataview: Spec<DataView, { selected: JSONObject | null }, DataViewFunction>;
  webkitview: Spec<WebKitView, { src: string }, WebKitViewFunction, 'changed'>;
  file: { config: FileComponent; update: unknown; getters: unknown; functions: unknown; triggers: unknown };
  template: { config: TemplateComponent; update: unknown; getters: unknown; functions: unknown; triggers: unknown };
}

/** 所有静态组件种类；运行时占位符不属于已知种类。 */
export type ComponentKind = keyof ComponentSpecMap;
/** 按种类查询完整配置类型；不受初始化对象是否显式填写字段影响。 */
export type ComponentConfigFor<K extends ComponentKind> = ComponentSpecMap[K]['config'];
/** 按种类查询更新投影；仍受官方动态属性支持矩阵未完整列出的限制。 */
export type ComponentUpdateFor<K extends ComponentKind> = ComponentSpecMap[K]['update'];
/** 按种类查询 getter 返回值类型，区别于配置写入类型。 */
export type ComponentGettersFor<K extends ComponentKind> = ComponentSpecMap[K]['getters'];
/** 按种类查询文档支持的组件函数名。 */
export type ComponentFunctionsFor<K extends ComponentKind> = ComponentSpecMap[K]['functions'];
/** 已确认事件，未确认时保持通用事件集合；不用于禁止生命周期事件。 */
export type ComponentTriggersFor<K extends ComponentKind> =
  unknown extends ComponentSpecMap[K]['triggers'] ? EventTrigger : ComponentSpecMap[K]['triggers'];
