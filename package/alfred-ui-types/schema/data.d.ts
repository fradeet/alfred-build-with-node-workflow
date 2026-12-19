import type { Component } from './components.js';
import type { Input, JSONObject, OneOrMany } from './values.js';

/**
 * 数据源的一行数据。组件绑定可用 id.property 作为键；uid 为 Alfred 保留键。
 * 不推断任意自定义数据键或组件属性路径。
 * @see https://www.alfredapp.com/help/alfredui/components/dataview/providers/basic/
 * @example const value = { uid: 'one', 'title.text': 'First' } satisfies DataRow;
 */
export type DataRow = JSONObject;

/**
 * 复用的 dataview 单元格。每次绑定前先应用 init，再应用数据与选中样式。
 * @see https://www.alfredapp.com/help/alfredui/components/dataview/
 * @example const value = { height: 48, root: { id: 'title', type: 'label' } } satisfies DataViewCell;
 */
export interface DataViewCell {
  /** 单元格高度；整数 12–1024 像素，默认 64。 */
  height?: Input<number>;
  /** 单元格的组件树。 */
  root?: Input<Component>;
  /** 复用前恢复的 id.property → JSON 值映射。 */
  init?: Input<JSONObject>;
  /** 选中时附加的 id.property → JSON 值映射。 */
  selected?: Input<JSONObject>;
}

/**
 * 数据视图交互行为。
 * @see https://www.alfredapp.com/help/alfredui/components/dataview/
 * @example const value = { selection: { wrap: 'vertical' } } satisfies DataViewBehaviour;
 */
export interface DataViewBehaviour {
  /** 选中项移动与空选择设置。 */
  selection?: Input<DataViewSelection>;
}

/**
 * 数据视图选择行为；默认不循环、不允许空选择、不跟随悬停。
 * @see https://www.alfredapp.com/help/alfredui/components/dataview/
 * @example const value = { allowempty: true, hover: false } satisfies DataViewSelection;
 */
export interface DataViewSelection {
  /** 默认 none；vertical 在末尾与开头之间循环。 */
  wrap?: Input<'none' | 'vertical'>;
  /** 默认 false；true 允许没有选中项，此时 changed 的选中数据为 null。 */
  allowempty?: Input<boolean>;
  /** 默认 false；悬停更改选择并触发 changed，可能增加脚本执行次数。 */
  hover?: Input<boolean>;
}

/**
 * Alfred 内置匹配过滤器；filter 在使用时动态处理，args / match 可引用组件 getter。
 * @see https://www.alfredapp.com/help/alfredui/components/dataview/filters/basic/
 * @example const value = { args: 'title.text', match: '{value:search.text}' } satisfies BasicDataFilter;
 */
export interface BasicDataFilter {
  /** 默认 basic。 */
  type?: 'basic';
  /** 必填。一个或多个数据字段名，用于组合匹配。 */
  args: OneOrMany<string>;
  /** 必填。查询文本，常用 {value:searchfield.text}。 */
  match: string;
  /**
   * 默认 exactfromstartorwhitespace，从开头或空白后的词边界匹配。
   * exactfromstart 只从全文开头匹配；wordmatchanyorder 忽略词序；
   * wordmatchsequential 要求查询中的词按顺序出现。
   */
  matchmode?: 'exactfromstartorwhitespace' | 'exactfromstart'
    | 'wordmatchanyorder' | 'wordmatchsequential';
  /** 默认 true；查询为空时显示全部数据。 */
  matchempty?: boolean;
}

/**
 * 初始 basic 数据源；src 是数据行数组，外部文件应通过 {file:...} 引入。
 * @see https://www.alfredapp.com/help/alfredui/components/dataview/providers/basic/
 * @example const value = { type: 'basic', src: [{ uid: 'one', 'title.text': 'First' }] } satisfies BasicDataProvider;
 */
export interface BasicDataProvider {
  /** 默认 basic。 */
  type?: Input<'basic'>;
  /** 必填。数据行；uid 是保留键，用于选择和修改。 */
  src: Input<readonly Input<DataRow>[]>;
  /** 动态过滤设置，不参与普通预处理。 */
  filter?: BasicDataFilter;
  /** 对已有数据进行增量修改。 */
  modify?: Input<DataModify>;
}

/**
 * 更新已有数据源；允许不提供 src，仅提交过滤设置或 modify。
 * @see https://www.alfredapp.com/help/alfredui/components/dataview/providers/basic/
 * @example const value = { modify: { delete: { uids: ['one'] } } } satisfies BasicDataProviderUpdate;
 */
export interface BasicDataProviderUpdate {
  /** 默认 basic。 */
  type?: Input<'basic'>;
  /** 替换全部数据；省略则保留原数据并应用增量修改。 */
  src?: Input<readonly Input<DataRow>[]>;
  /** 更新动态过滤配置。 */
  filter?: BasicDataFilter;
  /** 增量插入、替换和删除配置。 */
  modify?: Input<DataModify>;
}

/**
 * 对 basic 数据源执行的增量修改。
 * @see https://www.alfredapp.com/help/alfredui/components/dataview/providers/basic/
 * @example const value = { insert: { src: [{ uid: 'new', 'title.text': 'New' }] } } satisfies DataModify;
 */
export interface DataModify {
  /** 在指定 uid 前后插入。 */
  insert?: Input<DataInsert>;
  /** 按 uid 替换已有行，忽略不匹配的 uid。 */
  replace?: Input<DataReplace>;
  /** 删除指定 uid 的数据行。 */
  delete?: Input<DataDelete>;
}

/**
 * 数据行插入配置。
 * @see https://www.alfredapp.com/help/alfredui/components/dataview/providers/basic/
 * @example const value = { position: 'before', uid: 'one', src: [{ uid: 'zero', 'title.text': 'Zero' }] } satisfies DataInsert;
 */
export interface DataInsert {
  /** 默认 after；未提供 uid 时，before 插入开头，after 追加末尾。 */
  position?: Input<'after' | 'before'>;
  /** 插入位置参照的数据 uid。 */
  uid?: Input<string>;
  /** 默认 true，选择首个插入行；DataView.select 可覆盖选择。 */
  autoselect?: Input<boolean>;
  /** 要插入的数据行。 */
  src?: Input<readonly Input<DataRow>[]>;
}

/**
 * 按 UID 替换数据行。
 * @see https://www.alfredapp.com/help/alfredui/components/dataview/providers/basic/
 * @example const value = { srcmap: { one: { uid: 'one', 'title.text': 'Updated' } } } satisfies DataReplace;
 */
export interface DataReplace {
  /** 默认 true，选择首个替换行。 */
  autoselect?: Input<boolean>;
  /** uid → 新数据行映射；不存在的 uid 被忽略。 */
  srcmap?: Input<Readonly<Record<string, Input<DataRow>>>>;
}

/**
 * 按 UID 删除数据行。
 * @see https://www.alfredapp.com/help/alfredui/components/dataview/providers/basic/
 * @example const value = { uids: ['one'], autoselect: false } satisfies DataDelete;
 */
export interface DataDelete {
  /** 默认 true，删除后选择同一索引位置的单元格。 */
  autoselect?: Input<boolean>;
  /** 要删除的数据 uid 数组。 */
  uids?: Input<readonly Input<string>[]>;
}
