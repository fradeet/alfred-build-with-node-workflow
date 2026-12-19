import type { Component } from './components.js';
import type { Colour, Input, Size, Variables } from './values.js';

/**
 * ui.json 入口配置。window.root 定义界面，推荐使用 view 作为根组件。
 * @see https://www.alfredapp.com/help/alfredui/ui-json/
 * @see https://www.alfredapp.com/help/alfredui/window/
 * @example const value = { window: { root: { type: 'label', text: 'Hello' } } } satisfies AlfredUI;
 */
export interface AlfredUI {
  /** 界面窗口及根组件。 */
  window: Input<Window>;
  /** 推荐设置；变量持久化需要该标识。此字段不参与预处理。 */
  bundleid?: string;
  /** 以变量名为键的启动和持久化设置；此字段不参与预处理。 */
  variablesconfig?: Readonly<Record<string, VariableConfig>>;
  /** 初始变量值，不等同于变量默认值；保留 JSON 类型，不参与预处理。 */
  variables?: Variables;
  /** 独立运行时的 Dock 图标路径。 */
  iconpath?: Input<string>;
  /** 日志输出设置。 */
  log?: Input<Log>;
  /** 布局与重新加载调试设置。 */
  debug?: Input<Debug>;
  /** 以模板名为键的组件定义；优先于外部模板文件。 */
  templates?: Input<Readonly<Record<string, Input<Component>>>>;
  /** 以常量名为键的颜色表。 */
  colours?: Input<Readonly<Record<string, Input<Colour>>>>;
  /** 定期运行脚本的配置。 */
  pulse?: Input<Pulse>;
}

/**
 * 窗口配置，多数装饰属性针对独立运行的 UI。
 * @see https://www.alfredapp.com/help/alfredui/window/
 * @example const value = { title: 'Example', root: { type: 'view', layout: 'stack' } } satisfies Window;
 */
export interface Window {
  /** 必填。根组件，推荐使用 view。 */
  root: Input<Component>;
  /** 可被函数动作引用的窗口标识。 */
  id?: Input<string>;
  /** 推荐设置的窗口标题。 */
  title?: Input<string>;
  /** 默认 true，使用模糊窗口背景。 */
  blur?: Input<boolean>;
  /** 独立运行默认 false，Alfred 内默认 true；view 可否决背景拖动。 */
  movablebybackground?: Input<boolean>;
  /** AppKit NSWindowLevel，整数，默认 0。 */
  level?: Input<number>;
  /** 默认 automatic；light / dark 强制整棵视图树的外观。 */
  appearance?: Input<'automatic' | 'light' | 'dark'>;
  /** 独立运行默认 800×600；各边整数 50–10000。Alfred 内按主题和内容计算。 */
  size?: Input<Size>;
  /** 窗口最小宽高，整数像素。 */
  minsize?: Input<Size>;
  /** 窗口最大宽高，整数像素。 */
  maxsize?: Input<Size>;
  /** 默认 false；true 移除标题栏、禁用工具栏并允许设置窗口圆角。 */
  borderless?: Input<boolean>;
  /** 默认 true，允许关闭。保留官方 closeable 拼写。 */
  closeable?: Input<boolean>;
  /** 默认 true，允许最小化。 */
  minimisable?: Input<boolean>;
  /** 默认 true，允许调整尺寸。保留官方 resizeable 拼写。 */
  resizeable?: Input<boolean>;
  /** 默认 true，允许全屏。 */
  fullscreenable?: Input<boolean>;
  /** 默认 false；内容延伸至工具栏后方。 */
  fullsizecontentview?: Input<boolean>;
  /** 默认 false；独立运行时按 .alfredui 路径保存窗口位置及尺寸。 */
  frameautosave?: Input<boolean>;
  /** 默认 true，显示标题文本。 */
  titlevisibility?: Input<boolean>;
  /** 默认 false，标题栏或工具栏透明。 */
  titlebarappearstransparent?: Input<boolean>;
  /** 提供此字段会创建工具栏；无边框窗口不支持。 */
  toolbar?: Input<Toolbar>;
  /** 内容内边距；整数 0–32 像素，默认 0。 */
  padding?: Input<number>;
  /** 窗口圆角；整数 0–128 像素，默认 0；仅 borderless 生效。 */
  cornerradius?: Input<number>;
}

/**
 * 窗口工具栏设置。
 * @see https://www.alfredapp.com/help/alfredui/window/
 * @example const value = { type: 'unifiedcompact' } satisfies Toolbar;
 */
export interface Toolbar {
  /** 默认 unified；unifiedcompact 使用紧凑样式。 */
  type?: Input<'unified' | 'unifiedcompact'>;
}

/**
 * 每个变量的启动及持久化设置；此对象不做占位符预处理。
 * @see https://www.alfredapp.com/help/alfredui/variables/
 * @example const value = { default: 'all', persist: true, src: 'variable' } satisfies VariableConfig;
 */
export interface VariableConfig {
  /** 默认 null；变量设为 null 时使用该默认值。官方将非空值定义为字符串。 */
  default?: string | null;
  /** 默认 false；保存不同于默认值的值，下次启动恢复；要求 bundleid。 */
  persist?: boolean;
  /** 默认 false，将此变量传入脚本环境。 */
  scriptenv?: boolean;
  /** args 为全部启动参数；args[n] 为指定参数；variable 为同名工作流变量。 */
  src?: 'args' | `args[${bigint}]` | 'variable';
}

/**
 * 定时后台脚本；输出 JSON 时按 JSON Actions 执行。
 * @see https://www.alfredapp.com/help/alfredui/pulse/
 * @example const value = { src: './scripts/pulse.js', interval: 1 } satisfies Pulse;
 */
export interface Pulse {
  /** 必填。脚本路径，支持相对路径。 */
  src: Input<string>;
  /** 字符串或参数数组；只支持普通文本和完整变量占位符，不支持 getter 或复合变量文本。 */
  args?: string | readonly string[];
  /** 默认 false，在事件线程末尾立即触发一次，不影响定时节奏。 */
  now?: Input<boolean>;
  /** 默认 delay：上次完成后等待；regular 尽量按固定间隔触发。 */
  intervalmode?: Input<'delay' | 'regular'>;
  /** 秒；0 禁用，其余范围 0.1–1000；默认 0。 */
  interval?: Input<number>;
}

/**
 * 运行时修改 Pulse 配置；src 可省略以沿用现有脚本。
 * @see https://www.alfredapp.com/help/alfredui/pulse/
 * @example const value = { interval: 0 } satisfies PulseUpdate;
 */
export interface PulseUpdate {
  /** 新脚本路径，省略时保留。 */
  src?: Input<string>;
  /** 替换参数；限制同 Pulse.args。 */
  args?: string | readonly string[];
  /** 立即执行一次；默认 false。 */
  now?: Input<boolean>;
  /** delay 等待上次完成，regular 尽量按固定节奏。 */
  intervalmode?: Input<'delay' | 'regular'>;
  /** 秒；0 禁用，其余范围 0.1–1000。 */
  interval?: Input<number>;
}

/**
 * 日志配置。
 * @see https://www.alfredapp.com/help/alfredui/log/
 * @example const value = { level: 'warning', internal: true } satisfies Log;
 */
export interface Log {
  /** 日志路径；相对路径位于 AlfredUI 共享日志目录。 */
  path?: Input<string>;
  /** 默认 none；越靠后的级别包含越多信息。 */
  level?: Input<'none' | 'error' | 'warning' | 'info' | 'debug' | 'verbose' | 'all'>;
  /** 默认 false，记录时间戳。 */
  timestamp?: Input<boolean>;
  /** 默认 false；仅文件日志使用 ANSI 颜色。 */
  colourful?: Input<boolean>;
  /** 默认 false，写入 macOS 控制台。 */
  console?: Input<boolean>;
  /** 默认 false，写入 Alfred 工作流调试器；仅 Alfred 内运行时生效。 */
  internal?: Input<boolean>;
}

/**
 * 界面开发调试配置。
 * @see https://www.alfredapp.com/help/alfredui/debug/
 * @example const value = { colourful: true, reloadshortcut: '⌘R' } satisfies Debug;
 */
export interface Debug {
  /** 随机着色以查看布局区域。 */
  colourful?: Input<boolean>;
  /** 重新加载快捷键，如 ⌘R；仅独立运行时生效。 */
  reloadshortcut?: Input<string>;
}
