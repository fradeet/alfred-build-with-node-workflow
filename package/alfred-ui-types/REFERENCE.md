# 协议依据与覆盖范围

核对日期为 2026-12-05，目标为 Alfred 6.0.5。依据为 [Alfred UI Toolkit 官方文档](https://www.alfredapp.com/help/alfredui/)，保留 JSON 字段名及其英式拼写。

## 来源

| 声明文件 | 官方依据 |
| --- | --- |
| `schema/config.d.ts` | [ui.json](https://www.alfredapp.com/help/alfredui/ui-json/)、[Window](https://www.alfredapp.com/help/alfredui/window/)、[Variables](https://www.alfredapp.com/help/alfredui/variables/)、[Pulse](https://www.alfredapp.com/help/alfredui/pulse/)、[Log](https://www.alfredapp.com/help/alfredui/log/)、[Debug](https://www.alfredapp.com/help/alfredui/debug/) |
| `schema/values.d.ts` | [Properties](https://www.alfredapp.com/help/alfredui/properties/)、[Colour](https://www.alfredapp.com/help/alfredui/properties/colour/)、[Font](https://www.alfredapp.com/help/alfredui/properties/font/)、[Image](https://www.alfredapp.com/help/alfredui/properties/image/)、[Placeholders](https://www.alfredapp.com/help/alfredui/placeholders/) |
| `schema/layouts.d.ts` | [六种 Layouts](https://www.alfredapp.com/help/alfredui/layouts/)、[Constraints](https://www.alfredapp.com/help/alfredui/layouts/constraints/) |
| `schema/components.d.ts` | [Components 及各组件子页](https://www.alfredapp.com/help/alfredui/components/)、[Shared Properties](https://www.alfredapp.com/help/alfredui/components/shared-properties/)、[File](https://www.alfredapp.com/help/alfredui/components/file/)、[Templates](https://www.alfredapp.com/help/alfredui/templates/) |
| `schema/events.d.ts` | [Events](https://www.alfredapp.com/help/alfredui/events/)、[Shortcut](https://www.alfredapp.com/help/alfredui/properties/shortcut/)、[Menu](https://www.alfredapp.com/help/alfredui/properties/menu/) |
| `schema/actions.d.ts` | [Actions](https://www.alfredapp.com/help/alfredui/actions/)、[JSON Actions 及全部命令子页](https://www.alfredapp.com/help/alfredui/actions/json/) |
| `schema/data.d.ts` | [DataView](https://www.alfredapp.com/help/alfredui/components/dataview/)、[Basic Provider](https://www.alfredapp.com/help/alfredui/components/dataview/providers/basic/)、[Basic Filter](https://www.alfredapp.com/help/alfredui/components/dataview/filters/basic/) |

## 文档不一致的处理

- 顶层 `ui.json` 属性表未列出 `window`；Window 文档和完整教程均将其作为顶层对象，故定义 `AlfredUI.window`，其中 `root` 必填。
- `variablesconfig.default` 的属性类型为 STRING，但默认值写为 null；采用 `string | null`。初始 `variables` 与模板参数保留任意 JSON 值，不套用 Script Filter 的字符串变量限制。
- `ui.json.variables` 的脚本环境说明与 Variables 页的 `scriptenv: false` 默认值表述不同；变量配置采用专门 Variables 页声明的默认值。
- Menu 示例出现 `Separator`，但属性枚举为小写 `separator`；采用小写。
- TextField 示例出现未列入其属性表的 `bordertype`；该字段按属性表只用于 TextArea，TextField 使用 `bordered`。
- Progress 示例出现 `color`，属性表为 `colour`；采用 `colour`。
- PasswordField 示例有 `trigers` 拼写错误；采用 Events 属性表中的 `triggers`。
- PasswordField 的 `text` 被明确描述为 getter，并要求不要预设；它不作为配置字段导出，动作中仍可通过 `{value:id.text}` 读取。
- Remove 示例出现未列入属性表的 `relayout`；删除成功本就自动重新布局，声明只包含文档列出的 `ids`。
- OpenDialog 属性表将 `filetypes` 定义为数组，官方多个示例使用单字符串；兼容两种形式，尚未在 Alfred 原生界面中验证。
- PopupMenu 的 `menu` 属性写作 MENU，但其示例和公共菜单属性均为数组；采用菜单项数组。
- Font.size 属性标作 ENUM，但列出像素数并有数字示例；接受数字与系统字号字面量。
- DataView 的说明文字提及 `behaviour.allowemptyselection`、`modifydata`，正式属性表定义为 `behaviour.selection.allowempty`、`data.modify`；采用属性表路径。
- Window 的 `dark` 外观描述误写为 light；类型保留明确的 `dark` 枚举，注释按其含义说明。

## 初始配置与更新

初始 `BasicDataProvider.src` 必填；运行时使用 `BasicDataProviderUpdate`，可仅提交 `modify`。初始 `Pulse.src` 必填；运行时 `PulseUpdate` 可仅设置 `interval`。这些区别依据官方数据修改及禁用 Pulse 的用例。

`Colour` 的 `{ dark, light }` 对象形式依据仓库中导入的 SF Symbols Browser 示例（`workflow/example-sf-browsers/original/symbolsbrowser.alfredui/ui.json`）；在线 Colour 文档尚未列出这一形式。图片 `src` 仍按在线文档声明为必填；迁移示例对后续动态赋值的图片显式使用空字符串初始化。

`ComponentUpdate` 合并各组件属性的合法值，排除组件身份字段 `type` / `id`；组件种类变更通过 `replace` 表达。这是本包对更新与替换用途的建模边界，官方 Update 页面没有逐项列出动态属性支持矩阵。目标组件是否接受某个更新字段仍由 Alfred 决定。

## 后续维护标准

新增字段时同时核对类型、必填性、默认值、可空语义、数值约束、占位符阶段、getter 和平台条件，并补充对应 JSDoc。新增组件或动作时补充正向示例与有意义的错误用例。文档无法确定的行为先记录依据与局限，不通过任意字符串或 `any` 绕过检查。

## Level 1 与 Context 入口

| 入口 | 声明路径 | 用途 |
| --- | --- | --- |
| `alfred-ui-types/schema` | `schema/index.d.ts` | JSON 协议与局部类型 |
| `alfred-ui-types/context` | `context/index.d.ts` | 既有模板与 Registry 推导、严格类型 |
| `alfred-ui-types` | `index.d.ts`、`index.js` | 原有符号和运行时 helper |

详见 [API 覆盖矩阵](./docs/01-L1-Schema-plan/api-coverage.md) 和 [已知限制](./docs/01-L1-Schema-plan/known-limitations.md)。

## 历史 Context 实施进度

下表沿用关联类型的历史阶段编号。Level 1 的 Phase 0–6 与 G1–G9 见 [验收报告](./docs/01-L1-Schema-plan/verification.md)。

2026-12-03：新增纯声明的 `schema/component-spec.d.ts` 和 `context/inference.d.ts`（`ChildConstraints` 与 `PickerFor` 已提取到 `schema/local.d.ts`）。元信息重新核对各组件页的 getter、函数和事件标记；未列出的事件能力保留 unknown，不据此拒绝输入。更新类型按完整协议组件投影，排除 type / id，DataView.data 使用增量更新类型；这不扩展原生 setter 的证据范围。

父布局约束依据 [Constraints](https://www.alfredapp.com/help/alfredui/layouts/constraints/)；模板实例省略约束的规则依据 [Templates](https://www.alfredapp.com/help/alfredui/templates/) 的覆盖行为。持久化依赖依据 [ui.json](https://www.alfredapp.com/help/alfredui/ui-json/) 的 bundleid 要求。参数暂保留 JSONValue，不推断参数值类型，也不展开模板间转发。

| 阶段 | 状态 | 内容 |
| --- | --- | --- |
| 1. 组件元信息 | 完成 | 统一配置、更新投影、getter、函数和已确认事件；正反类型测试 |
| 2. 局部关联 | 完成 | 模板名与参数、独立 picker 选项推导、递归父布局约束、persist → bundleid；Sound Board 接入 |
| 3. 组件引用 | 完成 | ID Registry、getter 路径与 self、按目标组件约束操作；纯类型二次检查入口 |
| 4. DataView | 待实施 | 单元格局部作用域、绑定、行契约与过滤、增量操作 |
| 5. 变量与处理阶段 | 待实施 | 显式变量契约、占位符值类型、作用域与 Pulse 检查 |
| 6. 全局诊断 | 待实施 | 唯一性、窗口条件、布局和范围诊断；独立运行时校验模块 |

基础协议声明保持兼容。`defineUI()` 提供编译期检查和原样返回配置的函数，不执行运行时校验，也不把动态 UI 的初始结构视为全生命周期状态。边界行为未确认时采用提示或记录，不将其提升为原生解析错误。

第三阶段新增 `context/references.d.ts`：按 [Getters](https://www.alfredapp.com/help/alfredui/properties/getters/)、[Functions](https://www.alfredapp.com/help/alfredui/actions/json/functions/)、[Insert](https://www.alfredapp.com/help/alfredui/actions/json/insert/)、[Replace](https://www.alfredapp.com/help/alfredui/actions/json/replace/) 关联静态目标，更新仍沿用组件元信息的投影边界。Registry 解析已知内联模板的参数和 id / constraints 覆盖，不扫描未执行动作中的未来组件或 DataView 单元格；文件与动态 ID 需要显式契约。窗口 ID 单独映射到函数目标。

`ReferencedAlfredUI` 是已定义对象的第二遍纯类型检查，检查嵌套事件/菜单/快捷键及 JSON 回调。getter 名称检查与占位符处理阶段、值类型检查分开；后两者属于第五阶段。动态状态、重复 ID 与超过递归上限的结构仍不保证。API、限制与使用示例见下文的“组件 ID 与动作引用”。

2026-12-03：新增 `defineUI()` 和 `StrictAlfredUI`，组合基础协议、上下文和引用检查；从同一输入推导模板表与 Registry，递归检查保留在输入类型中的额外键。`const` 类型参数保留字面量，单个配置参数先用 `StrictAlfredUI` 判断是否有效，仅在失败后投影 `UIError<路径, 原因>` 到错误字段；无法细分的联合关系保留整体错误，不能因诊断投影丢失信息而接受非法配置。`defineUI.withReferences<Additional>()` 允许补充外部引用契约。包附带无依赖的 CommonJS `index.js`，同时支持 ESM 命名导入；运行时原样返回配置。此入口的覆盖范围为基础协议、静态上下文和引用检查。

## 可选关联推导

关联类型保持纯声明，不需要运行时 helper。先定义保留字面量的模板，再将其类型传给引用或整份配置：

```ts
import type {
  Component, ContextualAlfredUI, TemplateReference, PickerFor,
} from 'alfred-ui-types';

const templates = {
  heading: { type: 'label', text: '{param:title}' },
} as const satisfies Record<string, Component>;

const heading = {
  type: 'template', src: 'heading', params: { title: 'Library' },
} as const satisfies TemplateReference<typeof templates>;

const ui = {
  templates,
  window: { root: { type: 'view', components: [heading] } },
} as const satisfies ContextualAlfredUI<typeof templates>;

const items = [{ value: 'all' }, { value: 'favourites' }] as const;
const picker = {
  type: 'picker', items, selected: 'all',
} satisfies PickerFor<typeof items>;
```

- `TemplateReference<T>` 将 `src` 与各模板的参数名关联；递归提取对象值、数组中的简单 `{param:name}`，深度上限为 20 层。必须保留字面量；已经拓宽成 `string` 的内容无法恢复参数信息。只检查直接声明的参数，不解析模板转发或外部文件。
- 参数值接受 `JSONValue`，不把参数名称当作类型声明。无参数模板可省略 `params`，对象字面量不能添加未知参数。需要外部模板时，可将文件路径作为模板契约的键，单独使用 `TemplateReference`。
- `ContextualComponent<T>` 和 `ContextualAlfredUI<T>` 递归关联模板名与父布局：`border` 的直接子组件要求 `region`，`flex` 要求 `grid`。模板内已有合法约束时，实例可以省略；显式覆盖仍须满足父布局。未知文件和占位符的内容无法验证。
- `ContextualAlfredUI<T>` 要求提供模板表（不使用模板时可传 `{}`），并在有变量启用 `persist` 时要求 `bundleid`。它不会自动从同一对象的模板字段进行自引用推导。
- `PickerFor<Items>` 是独立的选项关联类型；分隔符的 `value` 不贡献选择集合。需要先单独检查 picker，再放入 UI。运行时新增或替换选项时可继续使用基础 `Picker`。
- 动态布局保留基础约束，不猜测解析结果。`ContextualAlfredUI` 不展开嵌套模板，也不验证 getter、变量类型或系统版本；组件引用入口可另外解析已知模板实例。

`ComponentSpecMap` 统一提供各静态组件的 `config`、`update`、`getters`、`functions`、`triggers`。读取类型单独维护，例如 picker 的 `selected` 是对象，passwordfield 的 `text` 仅提供 getter。更新投影沿用现有包的建模边界，并非实测的完整 setter 支持矩阵。事件元信息仅收录组件页明确列出的事件；`unknown` 表示未确认，不表示组件没有事件。它目前不用于禁止事件或生命周期触发器。

## 组件 ID 与动作引用

使用 `UIRegistry` 从完整 UI 提取 ID，或用 `ComponentRegistry<Root, Templates>` 从独立组件树提取。Registry 保留布局信息；getter、更新和函数能力按 `ComponentSpecMap` 中的完整协议类型查询，不限于初始化时显式填写的字段。

支持通过只读名称数组的 `map` 生成组件：即使节点的 id 类型是联合类型，每个已知 ID 仍关联对应的组件种类；宽泛的 string ID 不参与该映射。

```ts
import type {
  AlfredUI, UIRegistry, ValueReference, JSONActionsFor, ReferencedAlfredUI,
} from 'alfred-ui-types';

const ui = {
  window: {
    root: {
      components: [
        { type: 'checkbox', id: 'remember' },
        { type: 'picker', id: 'fruit', items: [{ value: 'apple' }] },
        { type: 'button', events: { action: {
          type: 'function', src: 'fruit', args: 'selectnext',
        } } },
      ],
    },
  },
} as const satisfies AlfredUI;

// 第二遍检查现有配置，避免在变量初始化器中自引用 typeof ui。
ui satisfies ReferencedAlfredUI<typeof ui>;

type Registry = UIRegistry<typeof ui>;
const getter: ValueReference<Registry> = '{value:remember.checked}';
const response = {
  update: { ids: { remember: { checked: true } } },
  functions: { ids: { fruit: 'selectnext' } },
} satisfies JSONActionsFor<Registry>;
```

- `ValueReference<Registry, SelfKind>` 提供合法 getter 的联合类型，包括 `selected.value` 等路径；传入当前组件种类后才包含 `self`。getter 路径最多展开 8 层。它不会把所有配置属性当成 getter，也不会把 picker 的初始选择限制成唯一可读值。
- `FunctionActionFor<Registry>` / `ActionFor<Registry, Templates>` 将静态函数目标和函数名关联。`JSONActionsFor<Registry, Templates>` 进一步关联更新、插入、替换、删除和弹出菜单目标。`insert` 只接受 view，并按目标布局要求子约束；默认省略 type 的 view 同样支持。窗口 ID 仅参与函数调用，不参与普通组件更新或删除。
- 普通 `string` 无法排除错误 getter。因此 `ActionFor` 本身不检查任意字符串中的 getter；单独的字面量动作可用 `action satisfies CheckedAction<typeof action, Registry, 'checkbox', Templates>` 再检查，整份配置则使用 `ReferencedAlfredUI`。
- 整份引用检查覆盖组件事件、菜单、子菜单、快捷键、JSON 动作内的回调，以及 insert / replace / sheet 内容中的事件。更新事件时 `self` 按更新目标的种类检查，替换内容中的 `self` 按新组件检查。它只检查 getter 的名称和路径，不证明占位符处理阶段或替换值类型合法。
- copy、speak、notification 等普通 JSON 命令内容也检查 getter 文本，包括对象、数组和复合字符串。嵌套组件或动作仍使用专门的上下文检查，避免混用 self；检查通过不表示该字段在运行时会解析 getter，阶段合法性仍需另行检查。
- Registry 仅收集初始树的 `components`，不把事件内未来插入的组件或未实例化模板当成已存在目标。DataView 的 `cell.root` 保留独立作用域，本阶段不扫描单元格事件；后续增加局部作用域联动。
- 内联模板实例会进行已知参数替换，再收集 ID；实例的 id / constraints 覆盖模板值。模板定义本身不变。引用检查会检查实际继承的模板事件，未使用模板不参与检查；未知外部文件不会被读取。
- 动态或外部组件可显式补充契约，例如 `ReferencedAlfredUI<typeof ui, { externalTitle: Label }>`；`UIRegistry` 和 `ComponentRegistry` 也提供 Additional 参数。契约可覆盖同 ID 的未知文件组件，不验证文件内容或目标在某个时间点是否真的存在。
- 动态函数 src / args 以及整个 JSON 命令或 ids 表保留占位符入口；静态 ids 映射中的键必须已知，尚不支持根据运行时占位符计算映射键。已拓宽为 string 的 getter 文本无法检查。组件树、模板展开和动作递归最多处理 20 层，超出部分不继续检查。
- 引用检查是静态快照：不模拟 remove / insert / replace 的执行顺序，不检查重复 ID，也不根据替换操作自动更新 Registry。运行时新增 ID、替换后的种类和窗口目标可用额外契约显式声明（窗口用 `WindowTarget`），其真实性由调用方保证。
