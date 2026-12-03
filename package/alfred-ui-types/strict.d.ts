import type { AlfredUI } from './config.js';
import type { ContextualAlfredUI } from './inference.js';
import type { ReferenceRegistry, ReferencedAlfredUI } from './references.js';
import type { Component } from './components.js';
import type { Input } from './values.js';
import type { ExactInput } from './exact.js';

type TemplatesOf<UI> = UI extends { templates: infer T extends Readonly<Record<string, Input<Component>>> }
  ? T : {};
/** ContextualAlfredUI 原本要求模板表；helper 允许不使用或动态加载模板。 */
type WithoutTemplates<C> = C extends unknown ? Omit<C, 'templates'> : never;
type ContextOf<UI> = WithoutTemplates<ContextualAlfredUI<TemplatesOf<UI>>>;

/**
 * defineUI 的编译期检查：结构与额外键、模板参数、父布局、持久化和组件引用。
 * 不读取外部文件，不验证运行时值；继承关联类型的作用域及 20 层递归边界。
 * @example type Checked = StrictAlfredUI<{ window: { root: { type: 'label'; text: 'Hello' } } }>;
 */
export type StrictAlfredUI<UI extends AlfredUI, Additional extends ReferenceRegistry = {}> =
  ExactInput<UI, AlfredUI> & ExactInput<UI, ContextOf<UI> & Pick<AlfredUI, 'templates'>>
  & ReferencedAlfredUI<UI, Additional>;

/**
 * 自动保留内联配置的字面量，并在编译期统一执行严格关联检查。运行时原样返回对象。
 * 已存入变量的内容应使用 as const / satisfies 保留字面量；函数无法恢复被拓宽的信息。
 * 条件参数只在推导后校验；错误配置可能提示缺少参数，不应通过传第二个参数消除错误。
 * 如需属性路径诊断，可将已定义配置与 StrictAlfredUI<typeof config> 做 satisfies 检查。
 * @example const ui = defineUI({ window: { root: { type: 'label', id: 'title', text: 'Hello' } } });
 */
export declare function defineUI<const UI extends AlfredUI>(
  ui: UI,
  ...check: [UI] extends [StrictAlfredUI<UI>] ? [] : [invalidConfiguration: StrictAlfredUI<UI>]
): UI;

/** 显式补充动态或外部组件的类型契约；不产生运行时配置字段。 */
export declare namespace defineUI {
  function withReferences<Additional extends ReferenceRegistry>():
    <const UI extends AlfredUI>(ui: UI,
      ...check: [UI] extends [StrictAlfredUI<UI, Additional>] ? [] : [invalidConfiguration: StrictAlfredUI<UI, Additional>]) => UI;
}
