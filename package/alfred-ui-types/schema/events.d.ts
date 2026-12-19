import type { Action } from './actions.js';
import type { Input, OneOrMany } from './values.js';

/**
 * 事件触发名称。组件只响应与自身相关的触发器。
 * preload 构建后显示前触发，launched 启动后触发，quit 退出前触发。
 * actioned 为组件原生操作；changed 为内容变化；typingstopped 为停止输入。
 * 其他值对应鼠标按下、松开、单击与双击。
 * @see https://www.alfredapp.com/help/alfredui/events/
 * @example const value = 'typingstopped' satisfies EventTrigger;
 */
export type EventTrigger = 'preload' | 'launched' | 'quit' | 'actioned' | 'changed'
  | 'typingstopped' | 'mousedown' | 'mouseup' | 'clicked' | 'doubleclicked';

/**
 * 组件事件。同步动作在事件线程上执行，应及时返回或使用 async。
 * @see https://www.alfredapp.com/help/alfredui/events/
 * @example const value = { triggers: 'actioned', action: { type: 'script', src: './scripts/run.js' } } satisfies Event;
 */
export interface Event {
  /** 单个或多个触发器；默认 actioned。 */
  triggers?: Input<OneOrMany<Input<EventTrigger>>>;
  /** 必填。一个动作或作为整体执行的动作数组。 */
  action: Input<OneOrMany<Input<Action>>>;
  /** 动作执行前显示确认对话框。 */
  confirm?: Input<Confirmation>;
}

/**
 * 事件执行前的确认对话框。
 * @see https://www.alfredapp.com/help/alfredui/events/
 * @example const value = { message: 'Remove this entry?', confirmbuttontext: 'Remove' } satisfies Confirmation;
 */
export interface Confirmation {
  /** 对话框主消息。 */
  message?: Input<string>;
  /** 图标路径。 */
  iconpath?: Input<string>;
  /** 附加说明文字。 */
  informativetext?: Input<string>;
  /** 确认按钮文本，默认 Confirm。 */
  confirmbuttontext?: Input<string>;
  /** 取消按钮文本，默认 Cancel。 */
  cancelbuttontext?: Input<string>;
}

/**
 * view 内的快捷键；焦点位于其子树时生效。
 * @see https://www.alfredapp.com/help/alfredui/properties/shortcut/
 * @example const value = { shortcut: '⌘R', action: { type: 'function', src: 'browser', args: 'reload' } } satisfies Shortcut;
 */
export interface Shortcut {
  /** 按键组合，如 ⌘S；可组合 ⌘ ⇧ ⌃ ⌥ ↩︎。 */
  shortcut?: Input<string>;
  /** 快捷键对应的一个或多个动作。 */
  action?: Input<OneOrMany<Input<Action>>>;
}

/**
 * 菜单项；submenu 存在时忽略 action，separator 忽略文本。
 * @see https://www.alfredapp.com/help/alfredui/properties/menu/
 * @example const value = { text: 'Copy', action: { type: 'json', src: { copy: { src: 'Hello' } } } } satisfies MenuItem;
 */
export interface MenuItem {
  /** 默认 text；separator 显示分隔线。 */
  type?: Input<'text' | 'separator'>;
  /** 菜单显示文本。 */
  text?: Input<string>;
  /** 默认 off；on 为勾选，mixed 为横线。 */
  state?: Input<'off' | 'on' | 'mixed'>;
  /** 子菜单；提供此字段时 action 被忽略。 */
  submenu?: Input<readonly Input<MenuItem>[]>;
  /** 选择此项时执行的一个或多个动作。 */
  action?: Input<OneOrMany<Input<Action>>>;
}
