import type { AlfredUI } from './config.js';
import type { ContextualAlfredUI } from './inference.js';
import type { ReferenceRegistry, ReferencedAlfredUI } from './references.js';
import type { ExactInput } from './exact.js';
import type { DiagnoseUI } from './diagnostics.js';
import type { UIContract } from './contracts.js';
import type { StaticUICheck, ContractUICheck } from './validation.js';
import type { TemplatesFor } from './tree.js';

/** ContextualAlfredUI 原本要求模板表；helper 允许不使用或动态加载模板。 */
type WithoutTemplates<C> = C extends unknown ? Omit<C, 'templates'> : never;
type ContextOf<UI, C extends UIContract = {}> = WithoutTemplates<ContextualAlfredUI<TemplatesFor<UI, C>>>;

/**
 * defineUI 的编译期检查：结构与额外键、模板参数、父布局、持久化和组件引用。
 * 不读取外部文件，不验证运行时值；继承关联类型的作用域及 20 层递归边界。
 * @example type Checked = StrictAlfredUI<{ window: { root: { type: 'label'; text: 'Hello' } } }>;
 */
type BaseUI<UI extends AlfredUI, C extends UIContract = {}> =
  ExactInput<UI, AlfredUI> & ExactInput<UI, ContextOf<UI, C> & Pick<AlfredUI, 'templates'>>
  & StaticUICheck<UI>;
export type StrictAlfredUI<UI extends AlfredUI, Additional extends ReferenceRegistry = {}> =
  BaseUI<UI> & ReferencedAlfredUI<UI, Additional>;

/** 结构检查已化为 never 时，从原始上下文恢复必填属性等诊断信息。 */
type ContextShape<UI> = ContextOf<UI> & Pick<AlfredUI, 'templates'>;
type DiagnosticContext<UI> = UI extends { bundleid: string }
  ? Extract<ContextShape<UI>, { bundleid: string }>
  : Exclude<ContextShape<UI>, { bundleid: string }>;
type CheckedInput<UI extends AlfredUI, Additional extends ReferenceRegistry = {}> =
  [UI] extends [StrictAlfredUI<UI, Additional>] ? unknown
    : [StrictAlfredUI<UI, Additional>] extends [never]
      ? DiagnoseUI<UI, DiagnosticContext<UI>, Additional>
      : DiagnoseUI<UI, StrictAlfredUI<UI, Additional>, Additional>;
type ContractInput<UI extends AlfredUI, C extends UIContract> = [UI] extends [BaseUI<UI, C> & ContractUICheck<UI, C>]
  ? unknown : ContractUICheck<UI, C> & CheckedBase<UI, C>;
type CheckedBase<UI extends AlfredUI, C extends UIContract> = [UI] extends [BaseUI<UI, C>] ? unknown
  : DiagnoseUI<UI, BaseUI<UI, C>>;

/**
 * 自动保留内联配置的字面量，并在编译期统一执行严格关联检查。运行时原样返回对象。
 * 已存入变量的内容应使用 as const / satisfies 保留字面量；函数无法恢复被拓宽的信息。
 * 错误配置在对应字段显示 UIError<路径, 原因>；不存在的必填属性标在所属对象上。
 * 诊断标记只存在于类型中，不应添加到配置。复杂关联可能回退为整体错误。
 * @example const ui = defineUI({ window: { root: { type: 'label', id: 'title', text: 'Hello' } } });
 */
export declare function defineUI<const UI extends AlfredUI>(ui: UI & CheckedInput<UI>): UI;

/** 显式补充动态或外部组件的类型契约；不产生运行时配置字段。 */
export declare namespace defineUI {
  function withReferences<Additional extends ReferenceRegistry>():
    <const UI extends AlfredUI>(ui: UI & CheckedInput<UI, Additional>) => UI;
  /** Contract promises only affect compilation; the original object is returned unchanged. */
  function withContract<C extends UIContract>(): <const UI extends AlfredUI>(
    ui: UI & ContractInput<UI, C>
  ) => UI;
}
