/** Script Filter JSON: https://www.alfredapp.com/help/workflows/inputs/script-filter/json/ */
export interface ScriptFilter {
  items: ScriptFilterItem[];
  variables?: ScriptFilterVariables;
  cache?: ScriptFilterCache;
  /** 重跑间隔，单位为秒，范围 0.1–5.0；Grid View 不支持。 */
  rerun?: number;
  iconresize?: ScriptFilterIconResize;
  /** 预选项的 uid，仅 Grid View 支持。 */
  preselect?: string;
  /** 默认 false；启用后不再为结果建立新的排序学习记录。 */
  skipknowledge?: boolean;
  /** 默认 false；启用后未定义的修饰键组合无法执行结果。 */
  strictmods?: boolean;
}

export interface ScriptFilterItem {
  /** 稳定的标识符，用于排序学习和重跑时保留选中项。 */
  uid?: string;
  title: string;
  subtitle?: string;
  /** 传给下一个对象的参数；省略时无法执行该结果。 */
  arg?: ScriptFilterArgument;
  icon?: ScriptFilterIcon;
  /** 默认 true。 */
  valid?: boolean;
  match?: string;
  autocomplete?: string;
  /** 默认 default；file:skipcheck 不检查文件是否存在。 */
  type?: 'default' | 'file' | 'file:skipcheck';
  mods?: ScriptFilterModifiers;
  action?: ScriptFilterAction;
  text?: ScriptFilterText;
  quicklookurl?: string;
  variables?: ScriptFilterVariables;
}

export type ScriptFilterArgument = string | string[];

/** 工作流流转与当前会话使用的环境变量。 */
export type ScriptFilterVariables = Record<string, string>;

export type ScriptFilterIconResize = 'fit' | 'fill' | 'stretch' | 'centre';

export interface ScriptFilterIcon {
  path: string;
  type?: 'fileicon' | 'filetype' | null;
  resize?: ScriptFilterIconResize;
}

export type ScriptFilterModifierKey = 'cmd' | 'alt' | 'ctrl' | 'shift' | 'fn';

/** 允许任意顺序的修饰键组合，同一个键只能出现一次。 */
export type ScriptFilterModifierCombination<
  Keys extends string = ScriptFilterModifierKey,
> = {
  [Key in Keys]: Key | `${Key}+${ScriptFilterModifierCombination<Exclude<Keys, Key>>}`;
}[Keys];

export type ScriptFilterModifiers = Partial<
  Record<ScriptFilterModifierCombination, ScriptFilterModifier>
>;

export interface ScriptFilterModifier {
  subtitle?: string;
  arg?: ScriptFilterArgument;
  icon?: ScriptFilterIcon;
  valid?: boolean;
  /** 提供此字段时替换结果项的变量；空对象表示不继承结果项变量。 */
  variables?: ScriptFilterVariables;
}

/** Universal Actions 的内容；对象形式可显式指定内容类型。 */
export type ScriptFilterAction =
  | ScriptFilterArgument
  | {
      text?: ScriptFilterArgument;
      url?: ScriptFilterArgument;
      file?: ScriptFilterArgument;
      auto?: ScriptFilterArgument;
    };

export interface ScriptFilterText {
  copy?: string;
  largetype?: string;
}

export interface ScriptFilterCache {
  /** 缓存有效期，单位为秒；0 禁用缓存，其余取值为 5–86400 的整数。 */
  seconds?: number;
  /** 默认 false；启用后先展示缓存，过期时在后台刷新。 */
  loosereload?: boolean;
}
