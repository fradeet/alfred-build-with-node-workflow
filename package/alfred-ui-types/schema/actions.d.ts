import type { Component, ComponentUpdate } from './components.js';
import type { PulseUpdate } from './config.js';
import type { MenuItem } from './events.js';
import type { Input, JSONValue, OneOrMany, Variables } from './values.js';

/**
 * 动作公共参数；getter / data 占位符在动作触发时求值。
 * @see https://www.alfredapp.com/help/alfredui/actions/
 * @example const value = { async: true, variables: { query: '{value:search.text}' } } satisfies ActionBase;
 */
export interface ActionBase {
  /** 动作局部变量；可用 {var:}、{value:}、{data:}，在执行前求值。 */
  variables?: Variables;
  /** 默认 false，递归展开参数中的嵌套数组。 */
  flattenarrayargs?: Input<boolean>;
  /** 默认 false；true 后台执行，返回时界面可能已变化。 */
  async?: Input<boolean>;
}

/**
 * 动作参数：单个字符串或 JSON 参数数组，支持动态占位符。
 * @see https://www.alfredapp.com/help/alfredui/actions/
 * @example const value = ['{value:self.text}', 'literal'] satisfies ActionArguments;
 */
export type ActionArguments = string | readonly JSONValue[];

/**
 * 动作判别联合；src、args 的意义由 type 决定。
 * @see https://www.alfredapp.com/help/alfredui/actions/
 * @example const value = { type: 'script', src: './scripts/run.js' } satisfies Action;
 */
export type Action = LogAction | ScriptAction | JSONAction | FunctionAction | DynamicAction;

/**
 * 以 info 级别记录 args；src 被忽略。
 * @see https://www.alfredapp.com/help/alfredui/actions/
 * @example const value = { type: 'log', args: 'Ready' } satisfies LogAction;
 */
export interface LogAction extends ActionBase {
  /** 日志动作。 */
  type: 'log';
  /** 该动作不使用源，若提供则忽略。 */
  src?: JSONValue;
  /** 日志内容。 */
  args?: ActionArguments;
}

/**
 * 运行脚本；其标准输出按 JSON Actions 解析。
 * @see https://www.alfredapp.com/help/alfredui/actions/
 * @example const value = { type: 'script', src: './scripts/run.js', async: true } satisfies ScriptAction;
 */
export interface ScriptAction extends ActionBase {
  /** 脚本动作。 */
  type: 'script';
  /** 必填。相对 .alfredui 根目录的脚本路径或绝对路径；使用时动态处理。 */
  src: string;
  /** 传给脚本的参数。数组和对象在传递时会转为 JSON，除非展开数组。 */
  args?: ActionArguments;
}

/**
 * 直接执行 JSON 命令，或加载包含命令的文件。
 * @see https://www.alfredapp.com/help/alfredui/actions/
 * @example const value = { type: 'json', src: { sound: { src: 'Glass' } } } satisfies JSONAction;
 */
export interface JSONAction extends ActionBase {
  /** JSON 动作。 */
  type: 'json';
  /** 必填。命令对象或 JSON 文件路径；不做普通预处理，使用时处理。 */
  src: string | JSONActions;
  /** 此动作忽略 args。 */
  args?: ActionArguments;
}

/**
 * 对 src 标识的组件执行函数；函数是否适用于目标组件由调用方保证。
 * @see https://www.alfredapp.com/help/alfredui/actions/
 * @example const value = { type: 'function', src: 'browser', args: 'reload' } satisfies FunctionAction;
 */
export interface FunctionAction extends ActionBase {
  /** 组件函数动作。 */
  type: 'function';
  /** 必填。组件或窗口 ID。 */
  src: string;
  /** 一个或多个函数名；也支持使用时解析的完整动态占位符。 */
  args?: OneOrMany<ComponentFunction | import('./values.js').DynamicArgument>;
}

/**
 * 动作种类由预处理占位符提供；必填字段只能在解析后确定。
 * @see https://www.alfredapp.com/help/alfredui/placeholders/
 * @example const value = { type: '{var:actionType}', src: './scripts/run.js' } satisfies DynamicAction;
 */
export interface DynamicAction extends ActionBase {
  /** 运行时解析为 log、script、json 或 function。 */
  type: import('./values.js').PreprocessingText;
  /** 按解析后的动作种类解释，普通作者配置建议使用明确的 type。 */
  src?: string | JSONActions;
  /** 按解析后的动作种类解释。 */
  args?: ActionArguments;
}

/**
 * picker 的选择移动函数。
 * @see https://www.alfredapp.com/help/alfredui/components/picker/
 * @example const value = 'selectnext' satisfies PickerFunction;
 */
export type PickerFunction = 'selectfirst' | 'selectlast' | 'selectprevious' | 'selectnext';
/**
 * textarea 的滚动与光标函数。
 * @see https://www.alfredapp.com/help/alfredui/components/textarea/
 * @example const value = 'caretend' satisfies TextAreaFunction;
 */
export type TextAreaFunction = 'scrolltop' | 'scrollbottom' | 'caretstart' | 'caretend';
/**
 * dataview 的过滤、滚动、选择移动和清空选择函数。
 * @see https://www.alfredapp.com/help/alfredui/components/dataview/
 * @example const value = 'filterdata' satisfies DataViewFunction;
 */
export type DataViewFunction = PickerFunction | 'filterdata' | 'scrolltop' | 'scrollbottom'
  | 'selectup' | 'selectdown' | 'selectleft' | 'selectright' | 'selectnone';
/**
 * WebKit 的历史导航和刷新函数。
 * @see https://www.alfredapp.com/help/alfredui/components/webkitview/
 * @example const value = 'reload' satisfies WebKitViewFunction;
 */
export type WebKitViewFunction = 'back' | 'forward' | 'reload';
/**
 * 窗口关闭、缩放和最小化函数；Alfred 内结束界面建议使用 finish。
 * @see https://www.alfredapp.com/help/alfredui/window/
 * @example const value = 'close' satisfies WindowFunction;
 */
export type WindowFunction = 'close' | 'zoom' | 'minimise';
/**
 * 官方组件与窗口函数名的集合，不检查与目标 ID 的对应关系。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/functions/
 * @example const value = 'scrolltop' satisfies ComponentFunction;
 */
export type ComponentFunction = PickerFunction | TextAreaFunction | DataViewFunction
  | WebKitViewFunction | WindowFunction;

/**
 * 内联或脚本返回的 JSON 命令集合；可同时提供多个命令。
 * 命令按官方顺序处理，而非对象键的插入顺序。
 * 需要读取 UI getter 时，先在外层 Action.variables 中捕获，再通过 {var:} 使用。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/
 * @example const value = { update: { ids: { status: { text: 'Done' } } } } satisfies JSONActions;
 */
export interface JSONActions {
  /** 更新上下文变量；此处可携带 {var:} / {value:} 占位符。 */
  variables?: Variables;
  /** 重新设置后台 Pulse，例如 { interval: 0 } 禁用。 */
  pulse?: Input<PulseUpdate>;
  /** 第 1 步：移除组件，成功后重新布局。 */
  remove?: Input<RemoveCommand>;
  /** 第 2 步：追加组件，成功后重新布局。 */
  insert?: Input<InsertCommand>;
  /** 第 3 步：更新现有组件，是否重新布局由 relayout 决定。 */
  update?: Input<UpdateCommand>;
  /** 第 4 步：替换组件，成功后重新布局。 */
  replace?: Input<ReplaceCommand>;
  /** 第 5 步：显示或关闭模态 sheet。 */
  sheet?: Input<SheetCommand>;
  /** 第 6 步：系统分享面板。 */
  share?: Input<ShareCommand>;
  /** 第 7 步：播放声音。 */
  sound?: Input<SoundCommand>;
  /** 第 8 步：朗读文本。 */
  speak?: Input<SpeakCommand>;
  /** 第 9 步：复制到剪贴板。 */
  copy?: Input<CopyCommand>;
  /** 第 10 步：系统打开文件或 URL。 */
  open?: Input<OpenCommand>;
  /** 第 11 步：选择文件或文件夹。 */
  opendialog?: Input<OpenDialogCommand>;
  /** 第 12 步：调整窗口尺寸。 */
  window?: Input<WindowCommand>;
  /** 第 13 步：发送或移除系统通知。 */
  notification?: Input<NotificationCommand>;
  /** 第 14 步：按 ID 执行组件函数。 */
  functions?: Input<FunctionsCommand>;
  /** 第 15 步：在组件上显示弹出菜单。 */
  popupmenu?: Input<PopupMenuCommand>;
  /** 第 16 步：关闭 UI，并向工作流返回参数和变量。 */
  finish?: Input<FinishCommand>;
}

/**
 * 删除组件。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/remove/
 * @example const value = { ids: ['obsolete'] } satisfies RemoveCommand;
 */
export interface RemoveCommand {
  /** 一个或多个要删除的组件 ID。成功删除后自动重新布局。 */
  ids?: Input<OneOrMany<Input<string>>>;
}

/**
 * 追加子组件。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/insert/
 * @example const value = { ids: { container: [{ type: 'label', text: 'New' }] } } satisfies InsertCommand;
 */
export interface InsertCommand {
  /** 父 view ID → 追加到其 components 末尾的组件数组。 */
  ids?: Input<Readonly<Record<string, Input<readonly Input<Component>[]>>>>;
}

/**
 * 更新组件。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/update/
 * @example const value = { relayout: true, ids: { title: { text: 'Changed' } } } satisfies UpdateCommand;
 */
export interface UpdateCommand {
  /** 默认 false；更改尺寸相关属性时可设为 true 以重算布局。 */
  relayout?: Input<boolean>;
  /** 组件 ID → 属性更新，不替换组件种类。 */
  ids?: Input<Readonly<Record<string, Input<ComponentUpdate>>>>;
}

/**
 * 替换组件。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/replace/
 * @example const value = { retainids: true, ids: { title: { type: 'textarea', text: 'Details' } } } satisfies ReplaceCommand;
 */
export interface ReplaceCommand {
  /** 默认 true；新组件未提供 ID 时保留旧组件 ID。 */
  retainids?: Input<boolean>;
  /** 旧组件 ID → 新组件。 */
  ids?: Input<Readonly<Record<string, Input<Component>>>>;
}

/**
 * 模态 sheet 配置；closeonescape 为 false 时必须提供 id 以便关闭。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/sheet/
 * @example const value = { id: 'settings', root: { type: 'label', text: 'Settings' } } satisfies SheetCommand;
 */
export type SheetCommand = ShowSheetCommand | CloseSheetCommand;

/**
 * 创建模态 sheet 的根配置。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/sheet/
 * @example const value = { root: { type: 'label', text: 'Settings' } } satisfies SheetContent;
 */
export interface SheetContent {
  /** 模态 UI 根组件。 */
  root: Input<Component>;
}

/**
 * 显示 sheet；显式禁用 Escape 关闭时强制提供 ID。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/sheet/
 * @example const value = { id: 'settings', closeonescape: false, root: {} } satisfies ShowSheetCommand;
 */
export type ShowSheetCommand = SheetContent & (
  | {
      /** sheet 标识，用于稍后关闭。 */
      id: Input<string>;
      /** 默认 true；是否允许 Escape 关闭。 */
      closeonescape?: Input<boolean>;
    }
  | {
      /** 未禁用 Escape 时可省略标识。 */
      id?: Input<string>;
      /** 默认 true；使用动态值时无法静态确认，调用方须确保可关闭。 */
      closeonescape?: Input<true>;
    }
);

/**
 * 关闭已打开的 sheet。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/sheet/
 * @example const value = { close: 'settings' } satisfies CloseSheetCommand;
 */
export interface CloseSheetCommand {
  /** 要关闭的 sheet ID。 */
  close: Input<string>;
}

/**
 * 系统分享。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/share/
 * @example const value = { type: 'url', src: 'https://example.com' } satisfies ShareCommand;
 */
export interface ShareCommand {
  /** 必填。按文件路径或 URL 解释 src。 */
  type: Input<'file' | 'url'>;
  /** 一个或多个分享目标。 */
  src?: Input<OneOrMany<Input<string>>>;
}

/**
 * 播放声音。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/sound/
 * @example const value = { src: 'Glass' } satisfies SoundCommand;
 */
export interface SoundCommand {
  /** 本地声音文件路径，或系统声音名，如 Glass（可省略扩展名）。 */
  src?: Input<string>;
}

/**
 * 朗读文本。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/speak/
 * @example const value = { text: 'Hello' } satisfies SpeakCommand;
 */
export interface SpeakCommand {
  /** 必填。要朗读的文本。 */
  text: Input<string>;
}

/**
 * 剪贴板操作。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/copy/
 * @example const value = { type: 'text', src: 'Hello' } satisfies CopyCommand;
 */
export interface CopyCommand {
  /** 默认 text；file 为文件引用，url 为 URL 数据。 */
  type?: Input<'text' | 'file' | 'url'>;
  /** 必填。要复制的数据；数组可传多个文件路径。 */
  src: Input<OneOrMany<Input<string>>>;
}

/**
 * 系统打开文件或 URL。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/open/
 * @example const value = { type: 'url', src: 'https://example.com' } satisfies OpenCommand;
 */
export interface OpenCommand {
  /** 必填。按文件路径或 URL 解释 src。 */
  type: Input<'file' | 'url'>;
  /** 一个或多个目标。 */
  src?: Input<OneOrMany<Input<string>>>;
}

/**
 * 文件选择对话框。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/opendialog/
 * @example const value = { filetypes: ['public.image'], setvariable: 'image' } satisfies OpenDialogCommand;
 */
export interface OpenDialogCommand {
  /** 默认 true，允许选择文件。 */
  canchoosefiles?: Input<boolean>;
  /** 默认 false，允许选择文件夹。 */
  canchoosefolders?: Input<boolean>;
  /** 可选 UTI 列表，如 public.image；也接受官方示例中的单字符串形式。 */
  filetypes?: Input<OneOrMany<Input<string>>>;
  /** 初始文件夹。 */
  folder?: Input<string>;
  /** 主操作按钮文本。 */
  prompt?: Input<string>;
  /** 对话框顶部提示。 */
  message?: Input<string>;
  /** 默认 false；true 允许多选。 */
  multiselect?: Input<boolean>;
  /** 保存选择结果的变量名；多选结果为数组，否则为字符串。 */
  setvariable?: Input<string>;
  /** 用户确认选择后执行的一个或多个动作。 */
  action?: Input<OneOrMany<Input<Action>>>;
}

/**
 * 窗口操作。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/window/
 * @example const value = { resize: { width: 800, height: 'auto' } } satisfies WindowCommand;
 */
export interface WindowCommand {
  /** 按内容区大小调整窗口，不含工具栏尺寸。 */
  resize?: Input<WindowResize>;
}

/**
 * 窗口内容区尺寸；省略或 null 保留当前值，auto 按内容计算。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/window/
 * @example const value = { width: 'auto', height: null } satisfies WindowResize;
 */
export interface WindowResize {
  /** 宽度，整数像素、auto 或 null。 */
  width?: Input<number | 'auto' | null>;
  /** 高度，整数像素、auto 或 null。 */
  height?: Input<number | 'auto' | null>;
}

/**
 * 通知内容。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/notification/
 * @example const value = { uid: 'done', title: 'Complete', text: 'Finished' } satisfies Notification;
 */
export interface Notification {
  /** 默认随机 UUID；相同 UID 的旧通知会被替换。 */
  uid?: Input<string>;
  /** 通知标题。 */
  title?: Input<string>;
  /** 通知正文。 */
  text?: Input<string>;
}

/**
 * 通知中心操作。独立 UI 位于前台时不弹出通知，但仍加入通知中心。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/notification/
 * @example const value = { post: { uid: 'done', title: 'Complete' } } satisfies NotificationCommand;
 */
export interface NotificationCommand {
  /** 一条或多条要发送的通知。 */
  post?: Input<OneOrMany<Input<Notification>>>;
  /** 一条或多条要移除的通知 UID。 */
  remove?: Input<OneOrMany<Input<string>>>;
}

/**
 * 组件函数调用。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/functions/
 * @example const value = { ids: { editor: 'caretend' } } satisfies FunctionsCommand;
 */
export interface FunctionsCommand {
  /** 组件 ID → 一个或多个函数名；不检查函数与目标组件种类是否对应。 */
  ids?: Input<Readonly<Record<string, Input<OneOrMany<Input<ComponentFunction>>>>>>;
}

/**
 * 动态弹出菜单。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/popupmenu/
 * @example const value = { src: 'button', menu: [{ text: 'Copy', action: { type: 'json', src: { copy: { src: 'Hello' } } } }] } satisfies PopupMenuCommand;
 */
export interface PopupMenuCommand {
  /** 要显示菜单的组件 ID。 */
  src?: Input<string>;
  /** 菜单项数组。 */
  menu?: Input<readonly Input<MenuItem>[]>;
}

/**
 * 结束 UI。
 * @see https://www.alfredapp.com/help/alfredui/actions/json/finish/
 * @example const value = { args: ['{value:search.text}'], variables: { completed: true } } satisfies FinishCommand;
 */
export interface FinishCommand {
  /** 默认 false，递归展开参数中的嵌套数组。 */
  flattenarrayargs?: Input<boolean>;
  /** 交给下游工作流对象的参数，支持变量及 getter 占位符。 */
  args?: ActionArguments;
  /** 合并到下游工作流流变量中的值，支持变量及 getter 占位符。 */
  variables?: Variables;
}
