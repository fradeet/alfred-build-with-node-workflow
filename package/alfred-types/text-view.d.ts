/** Text View JSON: https://www.alfredapp.com/help/workflows/user-interface/text/json/ */
export interface TextView {
  /** 要在视图中展示的文本。 */
  response: string;
  /** 窗口底部的说明文本。 */
  footer?: string;
  /** 默认 false；为 true 时关闭视图，并自动将 response 传给下一个对象。 */
  actionoutput?: boolean;
  /** 脚本重跑后的视图更新方式。 */
  behaviour?: TextViewBehaviour;
  variables?: TextViewVariables;
  /** 重跑间隔，单位为秒，范围 0.1–5.0；仅在视图处于活动状态时触发。 */
  rerun?: number;
}

export interface TextViewBehaviour {
  /** 默认 replace；替换全部、追加到底部、插入到顶部或替换上一次响应。 */
  response?: 'replace' | 'append' | 'prepend' | 'replacelast';
  /** 默认 auto，滚动到新响应的起始位置；start/end 滚动到整个视图的顶部/底部。 */
  scroll?: 'auto' | 'start' | 'end';
  /** 默认 clear；执行操作后清空或选中输入框中的文本。 */
  inputfield?: 'clear' | 'select';
}

/** 传给下游对象的环境变量，也会在同一会话内的脚本重跑时传回。 */
export type TextViewVariables = Record<string, string>;
