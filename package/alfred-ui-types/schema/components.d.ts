import type { Event, MenuItem, Shortcut } from './events.js';
import type { Constraints, LayoutProperties } from './layouts.js';
import type { BasicDataProvider, BasicDataProviderUpdate, DataViewBehaviour, DataViewCell } from './data.js';
import type { Colour, Font, Image, ImageResize, Input, JSONObject, OneOrMany } from './values.js';

/**
 * 所有组件共用属性；id 应在 UI 中全局唯一，dataview 单元格内单独使用其局部标识。
 * @see https://www.alfredapp.com/help/alfredui/components/shared-properties/
 * @example const value = { id: 'status', hidden: false } satisfies ComponentBase;
 */
export interface ComponentBase {
  /** 用于 getter、更新、替换等操作的唯一标识；类型库不检查重复。 */
  id?: Input<string>;
  /** 在父布局中的定位约束。 */
  constraints?: Input<Constraints>;
  /** 一个事件或事件数组。 */
  events?: Input<OneOrMany<Input<Event>>>;
  /** 解析时设置初始焦点；应仅对一个组件设置。 */
  focus?: Input<boolean>;
  /** 默认 false；隐藏后仍占据布局空间。 */
  hidden?: Input<boolean>;
  /** 透明度 0–1，默认 1。 */
  opacity?: Input<number>;
  /** 默认 true；false 禁止用户交互。 */
  enabled?: Input<boolean>;
  /** 悬停时显示的提示文本。 */
  tooltip?: Input<string>;
  /** 右键弹出菜单。 */
  menu?: Input<readonly Input<MenuItem>[]>;
  /** 原生按键组合，如 ⌘S；仅 button、checkbox、picker 等可操作控件生效。 */
  shortcut?: Input<string>;
  /** 辅助功能文本。 */
  accessibility?: Input<Accessibility>;
}

/**
 * AppKit 辅助功能描述。
 * @see https://www.alfredapp.com/help/alfredui/components/shared-properties/
 * @example const value = { label: 'Refresh', help: 'Reload the current list.' } satisfies Accessibility;
 */
export interface Accessibility {
  /** 简短标签，建议首字母大写且不用结尾句号。 */
  label?: Input<string>;
  /** 操作说明；仅当标签不足以解释行为时提供，建议完整句子。 */
  help?: Input<string>;
}

/**
 * 视图边框。
 * @see https://www.alfredapp.com/help/alfredui/components/view/
 * @example const value = { width: 1, colour: 'separatorColor' } satisfies ViewBorder;
 */
export interface ViewBorder {
  /** 边框宽度；整数 0–32 像素，默认 0。 */
  width?: Input<number>;
  /** 边框颜色；null 移除边框。 */
  colour?: Input<Colour | null>;
}

/**
 * 容器的公共外观与子组件属性。布局专属属性由 View 联合类型提供。
 * @see https://www.alfredapp.com/help/alfredui/components/view/
 * @example const value = { type: 'view', padding: 8 } satisfies ViewBase;
 */
export interface ViewBase extends ComponentBase {
  /** 默认 view，允许省略以创建空视图。 */
  type?: 'view';
  /** 子组件按顺序交给布局排列。 */
  components?: Input<readonly Input<Component>[]>;
  /** 内边距；整数 0–64 像素，默认 0。 */
  padding?: Input<number>;
  /** 组件间距；整数 0–64 像素，默认 0。 */
  spacing?: Input<number>;
  /** 默认 false，将内容裁剪至视图边界。 */
  cliptobounds?: Input<boolean>;
  /** 圆角；整数 0–32 像素，默认 0。 */
  cornerradius?: Input<number>;
  /** 默认 inherit，继承父视图外观；light / dark 覆盖子树。 */
  appearance?: Input<'inherit' | 'light' | 'dark'>;
  /** 背景颜色；null 移除背景。 */
  background?: Input<Colour | null>;
  /** 叠加在视图内侧的边框。 */
  border?: Input<ViewBorder>;
  /** 默认 false，允许容器自身接受焦点。 */
  focusable?: Input<boolean>;
  /** 焦点位于子树时处理的快捷键，与原生 shortcut 属性不同。 */
  shortcuts?: Input<readonly Input<Shortcut>[]>;
  /** 默认 false；true 禁止此视图触发窗口背景拖动。 */
  vetomovablebybackground?: Input<boolean>;
}

/**
 * 容器视图；省略 type 和 layout 时为 stack 视图。
 * @see https://www.alfredapp.com/help/alfredui/components/view/
 * @example const value = { type: 'view', layout: 'inline', components: [{ type: 'button', text: 'OK' }] } satisfies View;
 */
export type View = ViewBase & LayoutProperties;

/**
 * 单行或多行文本标签的截断与换行方式。
 * @see https://www.alfredapp.com/help/alfredui/components/label/
 * @example const value = 'wordwrap' satisfies LabelLineBreak;
 */
export type LabelLineBreak = 'truncatehead' | 'truncatemiddle' | 'truncatetail'
  | 'wordwrap' | 'charwrap' | 'clip';
/**
 * 文本对齐方式；natural 由文本方向决定。
 * @see https://www.alfredapp.com/help/alfredui/components/label/
 * @example const value = 'centre' satisfies TextAlign;
 */
export type TextAlign = 'left' | 'right' | 'centre' | 'justify' | 'natural';

/**
 * 只读短文本标签。text 是 getter。
 * @see https://www.alfredapp.com/help/alfredui/components/label/
 * @example const value = { type: 'label', text: 'Hello', textalign: 'centre' } satisfies Label;
 */
export interface Label extends ComponentBase {
  /** 标签组件。 */
  type: 'label';
  /** 显示文本；getter 可用 {value:id.text} 读取。 */
  text?: Input<string>;
  /** 文本颜色；null 恢复默认。 */
  colour?: Input<Colour | null>;
  /** 文本字体；null 恢复默认。 */
  font?: Input<Font | null>;
  /** 默认 false，允许选择文本。 */
  selectable?: Input<boolean>;
  /** 默认 truncatetail；truncate* 单行截断，*wrap 换行，clip 直接裁剪。 */
  linebreak?: Input<LabelLineBreak>;
  /** 默认 natural。 */
  textalign?: Input<TextAlign>;
}

/**
 * macOS 26+ 按钮边框形状；auto 由系统决定。
 * @see https://www.alfredapp.com/help/alfredui/components/button/
 * @example const value = 'capsule' satisfies ButtonBorderShape;
 */
export type ButtonBorderShape = 'auto' | 'capsule' | 'roundedrectangle' | 'circle';

/**
 * 原生按钮；触发 actioned 或 mousedown。使用 mousedown 会覆盖原生点击行为。
 * @see https://www.alfredapp.com/help/alfredui/components/button/
 * @example const value = { type: 'button', text: 'Refresh' } satisfies Button;
 */
export interface Button extends ComponentBase {
  /** 按钮组件。 */
  type: 'button';
  /** 按钮图片；getter；null 移除图片。 */
  image?: Input<Image | null>;
  /** 显示文本；getter；默认 Button。 */
  text?: Input<string>;
  /** 文本字体；null 恢复默认。 */
  font?: Input<Font | null>;
  /** 默认 true，显示边框。 */
  bordered?: Input<boolean>;
  /** 默认 auto；macOS 26+，bordered 为 true 时生效。 */
  bordershape?: Input<ButtonBorderShape>;
  /** 默认 default；macOS 26+ 可选 glass。 */
  effect?: Input<'default' | 'glass'>;
  /** bordered 为 false 时的内容着色；null 恢复默认。 */
  contenttintcolour?: Input<Colour | null>;
}

/**
 * 复选框；用户更改勾选状态时触发 changed。
 * @see https://www.alfredapp.com/help/alfredui/components/checkbox/
 * @example const value = { type: 'checkbox', text: 'Enabled', checked: true } satisfies Checkbox;
 */
export interface Checkbox extends ComponentBase {
  /** 复选框组件。 */
  type: 'checkbox';
  /** 推荐提供的右侧标签；getter。 */
  text?: Input<string>;
  /** 默认 false；getter 返回布尔值。 */
  checked?: Input<boolean>;
}

/**
 * picker 的选项或分隔符。
 * @see https://www.alfredapp.com/help/alfredui/components/picker/
 * @example const value = { text: 'All', value: 'all' } satisfies PickerItem;
 */
export interface PickerItem {
  /** 默认 item；separator 为分隔线并忽略 text、value。 */
  type?: Input<'item' | 'separator'>;
  /** 推荐提供的可见标题；省略时可创建空选项。 */
  text?: Input<string>;
  /** 选项标识，应在当前 picker 中唯一。 */
  value?: Input<string>;
}

/**
 * 下拉选择器；选择变化触发 changed。
 * @see https://www.alfredapp.com/help/alfredui/components/picker/
 * @example const value = { type: 'picker', items: [{ text: 'All', value: 'all' }], selected: 'all' } satisfies Picker;
 */
export interface Picker extends ComponentBase {
  /** 下拉选择组件。 */
  type: 'picker';
  /** 选项及分隔符列表。 */
  items?: Input<readonly Input<PickerItem>[]>;
  /** 按 value 设置选择；getter 返回 { value, text } 对象而不是字符串。 */
  selected?: Input<string>;
  /** 文本字体；null 恢复默认。 */
  font?: Input<Font | null>;
  /** 默认 true，显示边框。 */
  bordered?: Input<boolean>;
  /** 默认 auto；macOS 26+，仅 bordered 为 true 时生效；picker 不支持 circle。 */
  bordershape?: Input<'auto' | 'capsule' | 'roundedrectangle'>;
}

/**
 * 文本内边距；默认值由使用它的组件决定。
 * @see https://www.alfredapp.com/help/alfredui/components/textfield/
 * @example const value = { horizontal: 4, vertical: 8 } satisfies TextInsets;
 */
export interface TextInsets {
  /** 水平内边距，整数 0–64 像素。 */
  horizontal?: Input<number>;
  /** 垂直内边距，整数 0–64 像素。 */
  vertical?: Input<number>;
}

/**
 * textfield 与 passwordfield 共享的输入框属性。
 * @see https://www.alfredapp.com/help/alfredui/components/textfield/
 * @example const value = { bordered: true, focusring: false } satisfies TextInputBase;
 */
export interface TextInputBase extends ComponentBase {
  /** 输入框字体；null 恢复默认。 */
  font?: Input<Font | null>;
  /** 默认 true，显示边框。 */
  bordered?: Input<boolean>;
  /** 背景色；null 移除背景。 */
  background?: Input<Colour | null>;
  /** 默认 horizontal: 2、vertical: 4；修改垂直内边距会改变计算高度。 */
  textinsets?: Input<TextInsets>;
  /** 默认 true，焦点时绘制焦点环。 */
  focusring?: Input<boolean>;
}

/**
 * 文本输入框；支持 actioned、changed、typingstopped。
 * @see https://www.alfredapp.com/help/alfredui/components/textfield/
 * @example const value = { type: 'textfield', placeholder: 'Search' } satisfies TextField;
 */
export interface TextField extends TextInputBase {
  /** 文本输入组件。 */
  type: 'textfield';
  /** 默认 false；允许通过 ⌥↩︎ 或 ⇧↩︎ 输入换行。 */
  multiline?: Input<boolean>;
  /** 文本；getter。 */
  text?: Input<string>;
  /** 文本颜色；null 恢复默认。 */
  colour?: Input<Colour | null>;
  /** 占位文本颜色；null 恢复默认。 */
  placeholdercolour?: Input<Colour | null>;
  /** 文本为空时的提示。 */
  placeholder?: Input<string>;
  /** 允许编辑文本；官方未明确默认值。 */
  editable?: Input<boolean>;
  /** 允许选择文本；官方未明确默认值。 */
  selectable?: Input<boolean>;
  /** 默认 scroll，横向滚动；wrap 到边界时换行。 */
  linebreak?: Input<'scroll' | 'wrap'>;
}

/**
 * 密码输入框。text 只作为 getter 提供，配置中不预填密码。
 * @see https://www.alfredapp.com/help/alfredui/components/passwordfield/
 * @example const value = { type: 'passwordfield' } satisfies PasswordField;
 */
export interface PasswordField extends TextInputBase {
  /** 密码输入组件。 */
  type: 'passwordfield';
  /** 密码文本仅作为 getter，初始化或更新配置不得提供该字段。 */
  text?: never;
  /** 文本颜色，默认 textColor；文档未声明可设为 null。 */
  colour?: Input<Colour>;
}

/**
 * 程序设置文本时的合并及滚动行为。
 * @see https://www.alfredapp.com/help/alfredui/components/textarea/
 * @example const value = { mode: 'append', scroll: 'end' } satisfies TextBehaviour;
 */
export interface TextBehaviour {
  /** 默认 replace；append 追加、prepend 前插、replacelast 替换上次设置的片段。 */
  mode?: Input<'replace' | 'append' | 'prepend' | 'replacelast'>;
  /** 默认 none；auto 自动判断，start / end 滚到相应端点。 */
  scroll?: Input<'none' | 'auto' | 'start' | 'end'>;
}

/**
 * textarea 与 markdownarea 共享的文本显示属性。
 * @see https://www.alfredapp.com/help/alfredui/components/textarea/
 * @example const value = { font: { monospaced: true }, behaviour: { mode: 'append' } } satisfies TextAreaBase;
 */
export interface TextAreaBase extends ComponentBase {
  /** 背景色；null 移除背景。 */
  background?: Input<Colour | null>;
  /** 字体；null 恢复默认。 */
  font?: Input<Font | null>;
  /** 文本颜色；null 恢复默认。 */
  colour?: Input<Colour | null>;
  /** 程序添加文本时的行为。 */
  behaviour?: Input<TextBehaviour>;
  /** 默认 true，自动为重叠标题栏调整滚动视图内边距。 */
  autoadjustcontentinsets?: Input<boolean>;
}

/**
 * 文本区域；支持 changed、typingstopped，提供滚动和光标函数。
 * 建议用 constraints.size 设置首选大小。
 * @see https://www.alfredapp.com/help/alfredui/components/textarea/
 * @example const value = { type: 'textarea', text: 'Ready', editable: false } satisfies TextArea;
 */
export interface TextArea extends TextAreaBase {
  /** 文本区域组件。 */
  type: 'textarea';
  /** 默认 none；bezel 为凹槽边框，solid 为实线。 */
  bordertype?: Input<'bezel' | 'solid' | 'none'>;
  /** 允许编辑；官方未明确默认值。 */
  editable?: Input<boolean>;
  /** 允许选择文本；官方未明确默认值。 */
  selectable?: Input<boolean>;
  /** 设置的文本内容；getter。 */
  text?: Input<string>;
  /** 默认 horizontal: 0、vertical: 0。 */
  textinsets?: Input<TextInsets>;
  /** 默认 false；true 禁用智能引号、拼写检查等系统文本替换。 */
  disableallsubstitutions?: Input<boolean>;
}

/**
 * Markdown 文本区域；建议使用 constraints.size 设置首选大小。
 * @see https://www.alfredapp.com/help/alfredui/components/markdownarea/
 * @example const value = { type: 'markdownarea', text: '# Hello' } satisfies MarkdownArea;
 */
export interface MarkdownArea extends TextAreaBase {
  /** Markdown 文本区域组件。 */
  type: 'markdownarea';
  /** 段内行间距，浮点数。 */
  linespacing?: Input<number>;
  /** 自然行高的倍率，浮点数。 */
  lineheightmultiple?: Input<number>;
  /** 段落间距，浮点数。 */
  paragraphspacing?: Input<number>;
  /** 列表项间距，浮点数。 */
  listspacing?: Input<number>;
  /** 默认 http、https；提供时完全覆盖默认值，且仅影响之后解析的内容。 */
  urischemes?: Input<readonly Input<string>[]>;
  /** 待解析的 Markdown 文本，不是文档声明的 getter。 */
  text?: Input<string>;
  /** 加载 Markdown 文本的文件路径，合并方式由 behaviour 决定。 */
  src?: Input<string>;
}

/**
 * 进度显示组件。
 * @see https://www.alfredapp.com/help/alfredui/components/progress/
 * @example const value = { type: 'progress', style: 'round', progress: 0.5 } satisfies Progress;
 */
export interface Progress extends ComponentBase {
  /** 进度组件。 */
  type: 'progress';
  /** 默认 linear；round 显示圆形进度。 */
  style?: Input<'linear' | 'round'>;
  /** 厚度；整数 0–32 像素，默认 0，使用样式的默认厚度。 */
  thickness?: Input<number>;
  /** 完成比例；0–1，默认 0；getter。 */
  progress?: Input<number>;
  /** 前景色；null 恢复默认强调色；采用官方 colour 拼写。 */
  colour?: Input<Colour | null>;
  /** 背景色；null 移除背景。 */
  background?: Input<Colour | null>;
}

/**
 * 图片视图。
 * @see https://www.alfredapp.com/help/alfredui/components/imageview/
 * @example const value = { type: 'imageview', image: { src: './resources/icon.png' }, resize: 'fit' } satisfies ImageView;
 */
export interface ImageView extends ComponentBase {
  /** 图片视图组件。 */
  type: 'imageview';
  /** 图片配置；getter；null 移除图片。 */
  image?: Input<Image | null>;
  /** 默认 fit；fill 铺满裁剪、stretch 拉伸、centre 原尺寸居中。 */
  resize?: Input<ImageResize>;
  /** 背景色；null 移除背景。 */
  background?: Input<Colour | null>;
  /** 支持着色的内容（如 symbol）的色调；null 恢复默认。 */
  contenttintcolour?: Input<Colour | null>;
  /** 视图圆角；整数 0–32 像素，默认 0，不改变图片本身。 */
  cornerradius?: Input<number>;
}

/**
 * 数据视图，按行/网格复用单元格。data 必填；select 为 UID。
 * @see https://www.alfredapp.com/help/alfredui/components/dataview/
 * @example const value = { type: 'dataview', data: { src: [] }, cell: { root: { id: 'title', type: 'label' } } } satisfies DataView;
 */
export interface DataView extends ComponentBase {
  /** 数据视图组件。 */
  type: 'dataview';
  /** 无数据时显示的提示文本。 */
  placeholder?: Input<string>;
  /** 列数；整数 1–16，默认 1；多列时按行排列。 */
  cols?: Input<number>;
  /** 内容内边距；整数 0–64 像素，默认 0。 */
  padding?: Input<number>;
  /** 单元格间距；整数 0–64 像素，默认 0。 */
  spacing?: Input<number>;
  /** 默认 true，自动处理重叠标题栏内边距。 */
  autoadjustcontentinsets?: Input<boolean>;
  /** 可复用的单元格定义。 */
  cell?: Input<DataViewCell>;
  /** 选择行为。 */
  behaviour?: Input<DataViewBehaviour>;
  /** 必填。初始数据源；src 必填。 */
  data: Input<BasicDataProvider>;
  /** 选中数据行的 uid；空或无效值按选择行为重置，并覆盖修改后的自动选择。 */
  select?: Input<string>;
}

/**
 * WebKit 视图；URL 变化触发 changed，支持 back、forward、reload。
 * @see https://www.alfredapp.com/help/alfredui/components/webkitview/
 * @example const value = { type: 'webkitview', src: 'https://www.alfredapp.com' } satisfies WebKitView;
 */
export interface WebKitView extends ComponentBase {
  /** WebKit 组件。 */
  type: 'webkitview';
  /** 默认 false；true 在系统处理器中打开链接，字符串是匹配链接的正则表达式。 */
  openlinksexternally?: Input<boolean | string>;
  /** 直接加载的 HTML 文本。 */
  text?: Input<string>;
  /** URL 或本地文件路径；getter。 */
  src?: Input<string>;
}

/**
 * 外部文件组件；允许父文件提供 id 和 constraints，具体组件在文件中定义。
 * @see https://www.alfredapp.com/help/alfredui/components/file/
 * @example const value = { type: 'file', src: './components/header.json' } satisfies FileComponent;
 */
export interface FileComponent extends ComponentBase {
  /** 外部组件引用。 */
  type: 'file';
  /** 组件 JSON 文件的相对路径。 */
  src: Input<string>;
}

/**
 * 模板实例。实例的 id 和 constraints 会覆盖模板中的相应字段。
 * @see https://www.alfredapp.com/help/alfredui/templates/
 * @example const value = { type: 'template', src: 'heading', params: { title: 'Library' } } satisfies TemplateComponent;
 */
export interface TemplateComponent extends ComponentBase {
  /** 模板引用。 */
  type: 'template';
  /** 内联模板名或模板文件的相对路径。 */
  src: Input<string>;
  /** 模板参数表；实例化时替换 {param:name}，值保留 JSON 类型。 */
  params?: Input<JSONObject>;
}

/** Alfred UI 的所有内置组件与 file / template 伪组件。 */
type StaticComponent = View | Label | Button | Checkbox | Picker | TextField | PasswordField
  | TextArea | MarkdownArea | Progress | ImageView | DataView | WebKitView
  | FileComponent | TemplateComponent;

/**
 * 所有具体组件及运行时才确定种类的组件。
 * @see https://www.alfredapp.com/help/alfredui/components/
 * @example const value = { type: 'button', text: 'OK' } satisfies Component;
 */
export type Component = StaticComponent | DynamicComponent;

/**
 * type 使用预处理占位符的组件。各字段按具体组件的可接受值合并。
 * 无法静态确认实际种类及其必填字段，优先使用明确 type。
 * @see https://www.alfredapp.com/help/alfredui/placeholders/
 * @example const value = { type: '{var:componentType}', text: 'Hello' } satisfies DynamicComponent;
 */
export type DynamicComponent = {
  /** 预处理后应为受支持的组件种类。 */
  type: import('./values.js').PreprocessingText;
} & {
  [K in Exclude<UnionKeys<StaticComponent>, 'type'>]?:
    Exclude<UnionValue<StaticComponent, K>, undefined>;
};

/** 组件更新的字段来源；与初始化定义分开处理数据源的增量更新。 */
type UpdateSource = View | Label | Button | Checkbox | Picker | TextField | PasswordField
  | TextArea | MarkdownArea | Progress | ImageView | DataView | WebKitView;
/** 联合类型所有成员的属性键。 */
type UnionKeys<T> = T extends unknown ? keyof T : never;
/** 从联合类型中提取某个键的全部合法值；避免交叉类型误缩窄同名属性。 */
type UnionValue<T, K extends PropertyKey> = T extends unknown ? K extends keyof T ? T[K] : never : never;

/**
 * 按 ID 更新现有组件的属性集合。目标 ID 的组件种类需要使用方保证。
 * 组件替换使用 replace；数据源可只提交增量修改，不要求初始化时的 src。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/update/
 * @example const value = { text: 'Updated', enabled: true } satisfies ComponentUpdate;
 */
export type ComponentUpdate = {
  [K in Exclude<UnionKeys<UpdateSource>, 'type' | 'id' | 'data' | 'behaviour'>]?:
    Exclude<UnionValue<UpdateSource, K>, undefined>;
} & DataViewUpdateProperties;

/**
 * 更新时的数据视图与布局专属属性；数据源允许仅提交增量修改。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/update/
 * @example const value = { data: { modify: { delete: { uids: ['old'] } } } } satisfies DataViewUpdateProperties;
 */
export interface DataViewUpdateProperties {
  /** 要更新的布局名称，默认 stack。 */
  layout?: Input<import('./layouts.js').Layout>;
  /** inline 布局方向。 */
  direction?: Input<'horizontal' | 'vertical'>;
  /** grid / flex 行数，整数 1–128。 */
  rows?: Input<number>;
  /** grid / flex 列数 1–128，dataview 列数 1–16，均为整数。 */
  cols?: Input<number>;
  /** 新的单元格定义。 */
  cell?: Input<DataViewCell>;
  /** 完整替换数据或仅修改现有数据。 */
  data?: Input<BasicDataProviderUpdate>;
  /** 要选择的数据 uid。 */
  select?: Input<string>;
  /** 文本合并或数据视图选择行为，取决于目标组件。 */
  behaviour?: Input<TextBehaviour | DataViewBehaviour>;
}
