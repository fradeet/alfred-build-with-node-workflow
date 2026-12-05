# Alfred UI Types — Level 1 Schema 独立化实施计划

> 面向代码助手的可执行任务规范。目标是实现并验收 Level 1，不是重新实现整个类型系统。

- 基准分支：`feat-workflow-new-api-manager`
- 仓库：<https://github.com/fradeet/alfred-build-with-node-workflow/tree/feat-workflow-new-api-manager/package/alfred-ui-types>
- 工作目录：`package/alfred-ui-types`
- 调研日期：2026-12-05
- 交付名称：Level 1 Schema Release Ready（不要求发布 npm）
- 优先级：P0 必须完成；P1 在 P0 完成后实施，已承诺的验收项不能仅因 P1 而跳过；P2 不在本次范围。

## 0. 给执行助手的指令

在指定分支的现有工作树上增量实现本计划。先阅读仓库内 AGENTS.md（如存在）、工作区配置、现有实现、测试、README 与 REFERENCE；记录实际 HEAD，不假设远端分支内容与本计划永远一致。不得切换掉用户未提交的修改、覆盖无关代码、擅自提交/推送/发布包、升级工具链或引入生产依赖。已有类型和 Context 功能原则上保留；不为追求纯类型而直接删除 `defineUI`。所有代码修改必须附带相应测试。发现官方规范与计划不一致时，保留证据，调整方案并在交付报告说明，不通过虚构 API、宽化到 `any`、断言、`@ts-ignore` 或 `skipLibCheck` 解决问题。先做保持行为的重构，再做有意的类型行为增强。

完成每阶段后运行相关测试；最终执行全部验收命令，报告真实退出码和未完成项。如果环境或依赖无法运行，保留已完成的修改并报告阻塞，不能声称通过。不要把生成设计文档当作任务完成。

## 1. 范围与架构约束（P0）

### 1.1 Level 1 的定义

Level 1 描述目标 Alfred UI 版本的 JSON 协议：原始值、预处理占位符、共享属性、对象结构、已知组件种类、事件、函数、Getter、布局、变量、DataView、Action、JSON 命令、窗口、根文档，以及不依赖外部实体解析的局部语义约束。允许泛型、映射/条件/模板字面量类型、递归，以及显式提供的组件种类、父布局、单实体字面量（例如 PickerFor）。

Level 1 不负责从整个 UI 提取 ID、解析模板定义与引用关系、推导项目变量表、检查引用目标是否存在、模拟运行时状态、执行 Action 或验证外部文件内容。动态输入语法属于协议，必须保留；动态项目推导不属于 Schema。静态检查不等于运行时校验。

### 1.2 层级依赖规则

```text
legacy root ──► schema (L1)
    │          ▲
    ├────────► context (L2) ──► internal/shared
    └────────► runtime helper (defineUI)

schema ──► internal/shared（仅纯类型通用工具，可选）
schema ──X──► context / strict / diagnostics / runtime / project code
```

- `schema` 对外只提供类型；不要求任何运行时函数、Builder、Context 泛型或外部状态。
- `context` 仅隔离现有实现，允许单向依赖 schema。保持现有静态快照语义与递归边界；不扩大功能。
- `internal` 是通用纯类型实现，不可反向依赖 context 或运行时代码；不默认公开。
- `defineUI` 继续通过旧根入口提供，运行时保持原样返回对象；不得把它作为 Schema 使用或验收的前提。
- 允许 Schema 内协议递归形成合理的类型引用环（Component→Event→Action→Component）；禁止跨层反向依赖，不以“消除一切循环”为目标。
- Level 3 本次不新增目录、状态机或占位实现。

### 1.3 当前分支基线（调研结果，执行前复核）

根 `package.json` 声明 pnpm 10.34.5、Node >=24、TypeScript ^7.0.2；子包 README 声称支持 TS 5.0+，这只是声明兼容目标，不能视为已测试。子包的 `typecheck` 为 `tsc -p tsconfig.json`，`test` 先运行 typecheck 再用 Node test runner。现有 strict、exactOptionalPropertyTypes、noEmit、skipLibCheck:false、NodeNext 必须保留。根类型入口混合所有层级；子包 exports 只有 `.`，files 仅覆盖根声明文件、index.js、LICENSE、REFERENCE.md。移动文件必须同步修改发布白名单和 tsconfig include。

注意名称：`AlfredUI` 是根配置；`JSONAction` 是 `type: 'json'` 的 Action 变体；`JSONActions` 是脚本 stdout/内联 src 的命令集合。不要混用或为统一命名进行破坏性重命名。

## 2. Phase 0 — 建立现状与回归基线（P0）

- [ ] 执行 `git status --short --branch`、`git rev-parse HEAD`，确认分支、未提交内容、仓库指南、锁文件、工作区脚本、当前实际 TypeScript/Node/pnpm 版本。
- [ ] 使用 `git ls-files package/alfred-ui-types` 枚举完整文件、测试、fixtures；建立现有公开类型和值导出的清单，记录泛型签名、接口/类型别名、根入口、CJS/ESM、深路径（若存在）。
- [ ] 搜索所有消费者：`rg -n 'alfred-ui-types|defineUI|StrictAlfredUI|ContextualAlfredUI|UIRegistry|JSONActionsFor' --glob '!pnpm-lock.yaml'`；核对 workspace workflow、示例、测试与相对文件导入，尤其是 Sound Board 与 SF Symbols Browser（若存在）。
- [ ] 依现有锁文件安装或复用依赖，若需安装优先 `pnpm install --frozen-lockfile`；不得自动改锁文件。
- [ ] 运行 `pnpm --filter alfred-ui-types typecheck`、`pnpm --filter alfred-ui-types test`；记录基线错误并区分已存在与新增错误。
- [ ] 记录现有 `pnpm pack` 文件清单及根入口消费行为，检查 `.d.ts` 的 import/export 路径；以同环境记录编译性能（见 Phase 5）。
- [ ] 建立 `docs/01-L1-Schema-plan/schema-audit.md`：实际 HEAD、基线命令结果、文件/符号清单、消费者、已知缺陷、目标版本与官方文档核对日期。

验收：有可复查基线；现有失败不能被误记为本次引入，也不能被静默忽略。基线失败仍可继续隔离工作，但最终需明确阻塞项。

## 3. Phase 1 — 纯架构迁移（P0）

### 3.1 文件归属与目标目录

| 现有文件 | 目标 | 处理 |
|---|---|---|
| values.d.ts | schema/values.d.ts | 保留协议动态值 |
| layouts.d.ts | schema/layouts.d.ts | 保留布局与属性 |
| events.d.ts | schema/events.d.ts | 保留 Event、Menu、Shortcut |
| config.d.ts | schema/config.d.ts | 保留根、窗口、变量、Pulse、Log、Debug |
| components.d.ts | schema/components.d.ts | 保留所有配置及更新类型 |
| data.d.ts | schema/data.d.ts | 保留 DataView 协议 |
| actions.d.ts | schema/actions.d.ts | 保留 Action / JSONActions / 命令 |
| component-spec.d.ts | schema/component-spec.d.ts | 保留元信息、查询、更新投影 |
| inference.d.ts | schema/local.d.ts + context/inference.d.ts | 拆分局部与上下文逻辑 |
| references.d.ts | context/references.d.ts | 迁移 Registry 与引用推导 |
| strict.d.ts | context/strict.d.ts | 迁移高级检查及旧 helper 声明 |
| diagnostics.d.ts | context/diagnostics.d.ts | 迁移上下文诊断 |
| exact.d.ts | internal/exact.d.ts | 保留纯类型工具 |
| index.d.ts | index.d.ts | 兼容旧根导出 |
| index.js | index.js | 保留现有 CJS helper |

建议目录（名称可依现有规范调整，不强制空目录）：

```text
package/alfred-ui-types/
  schema/
    index.d.ts
    values.d.ts
    layouts.d.ts
    events.d.ts
    config.d.ts
    components.d.ts
    data.d.ts
    actions.d.ts
    component-spec.d.ts
    local.d.ts
  context/
    index.d.ts
    inference.d.ts
    references.d.ts
    strict.d.ts
    diagnostics.d.ts
  internal/
    exact.d.ts
  index.d.ts
  index.js
  package.json
  tsconfig.json
  test/
    schema/
    context/
    architecture/
    consumer/
    performance/
    language-service/
  docs/01-L1-Schema-plan/
    schema-audit.md
    api-coverage.md
    known-limitations.md
  README.md
  REFERENCE.md
```

### 3.2 inference.d.ts 精细拆分

| 符号 | 层级 | 处理 |
|---|---|---|
| ChildConstraints<L> | L1 | 移至 schema/local 或 layouts |
| ConstraintProperty<L>, WithConstraints<C,L> | L1 | 提取可复用的纯布局逻辑，必要时 internal，不强制公开 |
| ItemValue<I>, PickerFor<Items> | L1 | 移至 schema/local 或 components |
| Persistence | L1 | 移至 schema/config 或 local，保持现有规则 |
| StringParams, ParamsIn, TemplateParameterNames, TemplateParameters | L2 | 保留 context |
| InstanceParams, InstanceConstraints, TemplateReference | L2 | 关联模板源及实例约束，仍依赖具体模板 |
| Native, StaticView, ContextView | 混合 | 现有带 Templates 泛型部分保留 L2；纯布局逻辑下沉 L1，避免两份独立规则 |
| ContextualComponent, ContextualAlfredUI | L2 | 保留原签名和行为，复用 L1 布局/持久化类型 |

先移动后增强；不要在同一提交改写算法、改变错误行为及搬文件。`references` 的 WindowTarget、ReferenceRegistry、ComponentRegistry、UIRegistry、ValueReference、FunctionActionFor、JSONActionsFor、ActionFor、CheckedAction、ReferencedAlfredUI 保持不变；StrictAlfredUI、DiagnoseUI、ExactInput 同样保持既有语义。只更改 import/export 所需路径，并保持 .js 说明符与 NodeNext 声明解析习惯。

### 3.3 公共入口

- 新增 `alfred-ui-types/schema`：type-only 导出八个基础模块以及 ChildConstraints、PickerFor；不导出任何 context 符号或 defineUI。
- 新增 `alfred-ui-types/context`：type-only 导出原有 context 公共类型（含 StrictAlfredUI），不导出 defineUI 的值。避免直接 `export type *` 暴露过去未公开的内部类型。
- 根入口：重新导出 schema 和既有 context 公共符号，并保留原有 `defineUI` 值。不要引入同名冲突；保留原有泛型、接口等公共契约。必要时保留旧文件的薄 re-export 以兼容已有相对导入，但避免两份实际声明。
- `context/strict.d.ts` 暂时同时包含 helper 声明是可以接受的，只要 schema 不可达该文件且 context 公共入口不暴露值；如果进一步分离 helper 声明，必须保持原有命名空间合并及 CJS/ESM API。

参考包配置（合并现有其他字段，不要整体覆盖）：

```json
{
  "types": "./index.d.ts",
  "main": "./index.js",
  "exports": {
    ".": { "types": "./index.d.ts", "default": "./index.js" },
    "./schema": { "types": "./schema/index.d.ts" },
    "./context": { "types": "./context/index.d.ts" }
  },
  "files": ["*.d.ts", "schema/**/*.d.ts", "context/**/*.d.ts", "internal/**/*.d.ts", "index.js", "LICENSE", "REFERENCE.md", "README.md", "docs/01-L1-Schema-plan/known-limitations.md", "docs/01-L1-Schema-plan/api-coverage.md"]
}
```

这是类型子路径，不承诺 JS import/require。根仍是混合兼容包，不可宣称整个包没有 JS；Schema 本身零运行时代码/依赖。不要加入 dummy JS 来伪装类型子路径为运行时模块。按实际 pack 结果修正 glob。`tsconfig.json` 的 include 补齐 schema/context/internal 与所有测试；不要误将生成 fixture 或 node_modules 纳入。现有 NodeNext、strict 与 exactOptionalPropertyTypes 保持。

### 3.4 迁移阶段验收

- [ ] 原有根公共 API、CJS/ESM helper、所有原有类型测试和消费者仍然工作。
- [ ] 独立 schema 入口能解析且不能导入 StrictAlfredUI、UIRegistry、defineUI 等；context 入口能解析原 Context 公共类型。
- [ ] 通过 TypeScript AST + 实际模块解析检查从 schema/index.d.ts 出发的本包传递依赖（import、export、import type 表达式、triple-slash 等）；不得可达 context、根入口、运行时模块或业务源码。内部共享工具同样满足依赖方向。将检查加入 CI/test；不能只检查一层 import 字符串。
- [ ] 以 schema-only 文件集合或独立临时副本进行编译（不把 context 作为 root files），证明非 L1 模块不参与编译；另以完整配置测试兼容性。
- [ ] `pnpm pack` 后验证所有实际声明路径和入口文件存在。

建议提交边界（仅供实际提交时使用，未经用户要求不自动 commit）：`test(types): capture existing type contracts` → `refactor(types): isolate schema and context modules`。

## 4. Phase 2 — Schema 完整性与局部语义（P0）

以官方技术文档的 API 项目为分母，而不是现有类型数量。不要默认 REFERENCE 中的“完成”代表 L1 已验收。对每项 API 审查字段拼写、必填性、默认值、可空语义、枚举、动态输入、嵌套类型、初始化与更新差异、平台/执行阶段限制及 JSDoc。官方示例与属性表冲突时先登记证据；未经原生验证不得把推测写成协议事实。

### 4.1 各领域任务

| 模块 | 必做事项 | 典型验证 |
|---|---|---|
| values | 核对 JSONValue/JSONObject、Input、占位符、动态参数、颜色、字体、图片、尺寸；开放字典仅在协议允许时开放 | boolean 及合法占位符、只读 JSON；拒绝错误原始类型、函数、BigInt；数值有限性记录边界 |
| layouts | 核对六种 layout、各自字段、默认 stack、Constraints、动态 layout | inline.direction、grid/flex rows/cols、border.region、flex.grid；动态布局保留 |
| components | 核对 Component 全部变体（包括 file/template 和默认 view）、共享/特有属性、嵌套组件、独立命名类型 | Button.text/bordered、Checkbox.checked、PasswordField getter 非初始配置、递归只读组件树、合法外部引用 |
| component-spec | 核对 config/update/getters/functions/triggers 与实际种类一致；保留未知能力的显式语义 | Checkbox getter boolean、WebKitView reload、file/template 能力未知；不误拒生命周期事件 |
| events | 核对触发器、默认 actioned、单值/数组、confirm、menu、shortcut | 合法单/多事件、必填 action、未知 trigger 拒绝、submenu 忽略 action 不视作语法非法 |
| actions | 核对 log/script/json/function/dynamic 变体及全部 JSONActions 命令；按命令区分 src/args/ids 等 | script src 必填、json 内联或路径、多个命令并存、update/insert/replace/remove、functions、回调 |
| data | 核对 DataView 的 provider/filter/row/cell/behaviour/modify；初始化与增量更新分开 | 初始 BasicDataProvider 需要 src、update 可仅 modify；数据行自定义键；不推导项目行契约 |
| config | 核对 AlfredUI/Window/Toolbar/VariableConfig/Pulse/PulseUpdate/Log/Debug；持久化依赖 | window.root 必填、变量配置、动态 window、Pulse 初始 src 必填而更新可省略、persist/bundleid |

每个修复至少一个最小正向测试；对于文档明确非法且 TypeScript 可表达的输入补负向测试；对于默认值与 ignored 字段用合法示例及 JSDoc，不把默认值强制填入，也不把运行时忽略一律视作非法。

### 4.2 局部约束：父布局与子组件

现有 `View = ViewBase & LayoutProperties` 不直接约束子组件布局字段，而 `ContextualComponent` 做了递归约束。将与模板解析无关的规则下沉 L1：

1. 保留 ChildConstraints<L>，把 border 要求 region、flex 要求 grid 的逻辑集中在一个定义。对可直接确定的原生子组件，提供布局相关的配置类型（如内部 ChildFor<L> / 公开 ViewFor<L>，名称可调整），能在静态 border/flex 的 view 中识别缺失约束；默认 stack 不要求它们。
2. 原生 view 的局部子树递归使用相同规则，而不是读取整个项目、维护 Registry 或提取模板表。
3. file/template、动态布局、整体 components/constraints 占位符的最终内容未知，不能强制其显式提供可能由外部组件或模板内继承的约束。允许合法未解析分支，交由 L2/运行时处理；防止宽泛分支吞掉明确原生组件的错误。
4. ContextualComponent / TemplateReference 复用 L1 的布局规则；保持模板覆盖与旧严格检查。
5. 优先让 schema 的 View、Component、AlfredUI 直接获得可证明的局部约束；但不得为追求严格而破坏合法输入或已有接口。若直接增强会引入兼容问题或递归爆炸，保留基础类型，并新增明确命名的纯类型特化入口（如 ViewFor<L>），说明未自动检查的范围，测试基础与特化入口。此退路必须有理由、测试证据和文档，不可悄悄降低验收要求。

测试矩阵：border/flex 有与无正确 constraints；stack/inline 无特殊 constraints；嵌套 border 在 stack 内；已声明 template 无实例 constraints；file 引用；动态 layout 与完整占位符；`as const` 数组；Layout 联合参数和递归复杂度。

官方依据：<https://www.alfredapp.com/help/alfredui/layouts/constraints/>、<https://www.alfredapp.com/help/alfredui/templates/>。

### 4.3 局部约束：变量持久化

提取现有 Persistence 联合分支：提供 bundleid 时允许持久化；缺少 bundleid 时 variablesconfig 不应包含明确的 persist:true。变量名仍是任意字符串，不需要项目 Context；保留 false/省略等合法形式。

优先在 L1 根文档中表达，且 ContextualAlfredUI 复用该定义。注意现有 AlfredUI 是 interface：改为联合别名可能破坏 interface extends、declaration merging 以及非分发式 Omit/Pick。不要无审计直接替换。若有消费者依赖原接口，保留 AlfredUI 的原有接口契约并新增显式严格局部根类型（例如 SchemaAlfredUI），或采用经过验证的等价兼容策略；文档明确基础入口与增强入口的差异。Context 的现有约束不可退化。

测试：无 bundleid/无 persist；persist:false；persist:true+bundleid；缺 bundleid+persist:true；拓宽 boolean 且无 bundleid 的不确定情况；可选字段 exactOptionalPropertyTypes；变量名自定义。bundleid 非空、有效 ID 格式等不凭猜测添加约束。

官方依据：<https://www.alfredapp.com/help/alfredui/ui-json/>。

### 4.4 局部约束：事件、Getter、Function、Update

- ComponentSpecMap 是已有 API 种类映射，保持为公共查询入口，不新造一套平行 ComponentMap。
- Getter 返回类型与配置写入类型分离；不要用 keyof Component 生成 Getter。PasswordField.text 是 Getter，不允许作为预设字段。file/template 的能力未知，保留 unknown。
- 现有 ComponentTriggersFor<K> 仅是已确认的组件事件能力，未确认时回退通用 EventTrigger，不能直接将它作为排除所有其他事件的白名单。核对 lifecycle、鼠标事件、组件事件的实际适用规则；若文档只表明事件被忽略/不触发，保留通用协议并提供查询/JSDoc，不误将其认定为非法 JSON。若有官方明确的局部非法组合，再考虑可选的 EventForKind<K> 或局部约束。
- ComponentUpdateFor<K> 与 ComponentUpdate 沿用初始化配置投影的建模边界；排除 type/id，保留 DataView 增量更新。不能宣称所有投影字段都是已验证的原生 setter。比较两类投影并记录差异，减少重复规则时必须有正负测试。
- FunctionAction 保持通用目标 ID；组件种类已知时可以查询 ComponentFunctionsFor<K>。不能让 L1 按 ID 查组件。WindowFunction 保持窗口独立种类语义。
- 保留 PickerFor<Items> 的显式单实体推导；测试选项值、separator、缺省 value、宽泛 items 与动态输入。不要隐式全局遍历 Picker，更不能因推导结果为 never 拒绝合法动态场景。任何现有语义修正单独登记。

### 4.5 动态数据不是 Context

保留 Input<T>、VariablePlaceholder、ConstantPlaceholder、FilePlaceholder、RawFilePlaceholder、ParameterPlaceholder、ValuePlaceholder、DataPlaceholder、PreprocessingPlaceholder、PreprocessingText、DynamicArgument、OneOrMany、DynamicAction、DynamicLayout 等协议定义。按官方规定核对各字段的阶段限制，但不能因为普通 string 类型允许嵌入不合法语法就宣称已完成字符串语法验证。字符串通用值与占位符完整值区分；对无法以普通目标类型表达的任意字符串排除、数值区间、运行时解析、文件内容等登记限制，不引入全局解析器。

### 4.6 API 覆盖矩阵（必须交付）

`docs/01-L1-Schema-plan/api-coverage.md` 逐项记录：API 模块、对象/属性/枚举/规则、官方 URL、声明位置、正向测试、负向/边界测试、状态、备注。至少区分：Implemented+tested、Documented limitation、Needs runtime confirmation、Missing。对每个官方 API 条目都要登记；所有 L1 可表达、证据明确且在目标范围内的必需项须实现并测试；Missing 为 0。记录限制不是把它算成完整实现。`known-limitations.md` 单列不确定的 setter、文档冲突、外部模板、动态 ID、值域/平台、预处理阶段及 TypeScript 结构类型局限。

## 5. Phase 3 — 公共 API 与可组合性（P0）

保持现有命名，不要求将 Button 改为 ButtonComponent，不强行将所有类型变为泛型或 Map。对于核心协议实体提供独立命名和 `import type`；已存在者直接复用。`Layout` 当前是布局名集合，`LayoutProperties` 才是配置对象；`JSONAction` 和 `JSONActions` 不同。对外类型至少覆盖 AlfredUI、Window、Toolbar、Component、各具名组件、Layout/LayoutProperties/Constraints、Event、Action/各变体、JSONActions/各命令、Variables/VariableConfig、Pulse/PulseUpdate、Font/Colour/Image、DataView 相关声明、ComponentSpecMap/Kind/各 For 查询类型、ChildConstraints/PickerFor。

允许增加有实际价值且不与现有名字冲突的别名，但不为形式统一增加 Component<K>、Action<K> 等冗余泛型。若增加新查询入口，须以现有元信息为事实来源并说明为何需要。Schema 中所有可构造数据都能直接使用 satisfies，不需要运行时 helper。查询工具不要求可构造。内部通用工具默认不导出；现有根已公开类型保留兼容。

验收 fixture（按实际类型调整，但不得把错误改成断言）：

```ts
import type {
  AlfredUI, Component, Button, Event, Action, JSONAction, JSONActions,
  ComponentConfigFor, ComponentGettersFor, LayoutProperties, Variables,
} from 'alfred-ui-types/schema';

const response = {
  update: { ids: { status: { text: 'Done' } } },
} as const satisfies JSONActions;

const action = { type: 'json', src: response } as const satisfies JSONAction;
const event = { triggers: 'actioned', action } as const satisfies Event;
const button = { type: 'button', id: 'run', text: 'Run', events: [event] } as const satisfies Button;
const layout = { layout: 'inline', direction: 'vertical' } as const satisfies LayoutProperties;
const variables = { enabled: true } as const satisfies Variables;
const root = { type: 'view', ...layout, components: [button] } as const satisfies Component;
const ui = { window: { root }, variables } as const satisfies AlfredUI;
const script = { type: 'script', src: './run.js' } satisfies Action;

type ButtonConfig = ComponentConfigFor<'button'>;
type CheckboxValue = ComponentGettersFor<'checkbox'>['checked'];
```

上例中的 `as const` 是保留字面量而不是断言成目标类型。`status` 未在 UI 声明仍应被 Schema 接受，证明未混入引用检查。实际项目可直接 `console.log(JSON.stringify(response))`，不依赖 defineUI。Context 的专有类型/值应无法从 schema 导入；根入口的旧调用必须继续工作。

## 6. Phase 4 — 隔离非 Level 1（P0，不扩展）

- Context 保留：模板参数名称/参数表/引用约束，ContextualComponent/ContextualAlfredUI，ReferenceRegistry、ComponentRegistry、UIRegistry、ValueReference、FunctionActionFor、JSONActionsFor、ActionFor、CheckedAction、ReferencedAlfredUI、StrictAlfredUI；相关诊断留在 context。
- shared 保留：ExactInput 及纯通用辅助类型；不强制基础声明遍历对象值。禁止从 schema 调用 DiagnoseUI 或 Registry。
- runtime 保留：根入口的 defineUI/withReferences；原样返回输入且不遍历、冻结、改写。不提供 schema 子路径 JS，不添加任何运行时依赖。
- 对旧根入口的 API 兼容性建立回归测试，覆盖已有 Context 严格校验及错误诊断。现有测试如果直接相对 import 旧文件，更新到新归属或兼容转发；不可删除负向测试来让重构通过。
- 不实现新增 Context 算法，不修补已超出本次目标的 Registry/变量推导、DataView 行契约、跨文件扫描、全局重复 ID、状态转换。若迁移引起回归必须修复；已有缺陷记录到后续任务，不把它们提升为 L1 阻塞（除非造成 L1 协议错误）。
- 现有 `REFERENCE.md` 的后续阶段 4–6 与本次 L1 计划分开标注；不能将历史阶段状态当作新分层验收状态。

## 7. Phase 5 — 测试、编译性能、发布包（P0）

### 7.1 类型测试组织

复用当前 tsc 和 node:test，不默认新增 tsd/其他框架。允许按现有测试文件组织，不要求为目录而拆目录。所有正负测试进入真实编译范围；负向测试使用最小、单一预期错误的 `@ts-expect-error`，确保没有依靠无关错误通过，必要时用 Compiler API 验证诊断 code/位置。不要使用 `as SomeType` 伪造通过。为查询结果写 `Expect<Equal<A,B>>` 或可靠双向可赋值测试，覆盖 never/unknown、联合与只读边界；不要把简单结构相等工具用于其无法可靠比较的交叉/重载场景。

| 测试组 | 最低覆盖 |
|---|---|
| schema/positive | 所有核心实体、所有已登记组件/布局/Action/JSON 命令、官方合法示例、独立组合、动态协议输入 |
| schema/negative | 错误字段/枚举/值类型、缺必填、局部组合、getter vs config、初始化 vs update |
| schema/query | Kind、config、getter、function、trigger、update 查询；联合与 unknown 回退；PickerFor |
| schema/boundaries | 外部模板/file、动态占位符、未知 ID、开放字典、预处理限制、结构类型额外属性边界 |
| context regression | 全部既有 Context/strict/diagnostics/helper 用例，不新增功能 |
| architecture | schema 不可达 context、schema-only 编译、公开入口符号检查 |
| consumer | workspace 与打包产物的 NodeNext ESM/CJS 类型解析；根 helper 的 JS 兼容 |
| official fixtures | 官方文档及现有仓库教程；注明来源、日期、原文冲突及最小修正 |

TypeScript 对 fresh object literal 会进行额外属性检查，但对变量、spread、开放字典、部分联合的精确性不同。不要承诺普通 satisfies 可以拒绝所有未知键；通过具体组件类型检查已知非法字段，在通用联合发生漏检时评估明确的局部排斥字段或特化类型，不强行接入全局 ExactInput。

### 7.2 IDE / Language Service 验收

使用当前工作区 TypeScript Language Service（`getCompletionsAtPosition`、`getQuickInfoAtPosition` 或相应可用 API）建立少量确定性 fixture。若当前编译器不提供所需服务，采用兼容版本或手动 VS Code 记录，明确实际测试版本与限制；不得仅凭截图宣称通过。

- 组件 type 完成、Button 属性与枚举提示、layout 区分、嵌套组件、嵌套 Event/Action、JSONActions 命令及其字段；检查文档/类型 hover。
- 动态分支与缺省 view 不应让提示退化成任意字符串；对已确认的局部类型优先验证具体类型入口。
- 不强求 IDE 完全隐藏每个无关候选（语言服务实现可能不同），以合法候选可发现、关键错误可定位且不存在因库设计造成的大面积无意义提示为指标。记录自动/手动结果。

### 7.3 性能

同一机器、同一锁定编译器与配置，比较重构前后的普通 Schema 消费场景。记录 10/100/500/1000 个组件、适度深度嵌套及 Action 组合；fixture 在生成后固定，保持编译 roots 和配置可比。使用 `tsc --noEmit --extendedDiagnostics`（当前编译器若不支持则使用其等价诊断选项并记录）；收集 check/total time、内存、Types/Instantiations（若可用），至少重复三次取中位数。分别测完整包与独立 Schema，不能把不同编译根集直接当作同一基线。目标：无新增 TS2589/TS2590、无明显 IDE/编译退化。建议警戒线：同类 fixture 检查时间或实例化次数增加超过 20% 时分析原因、优化或明确接受理由；这是建议门槛，不是官方指标，也不保证绝对毫秒数。保持 Context 原有递归限制，不通过增大编译器上限解决问题。

### 7.4 打包与外部消费

- `pnpm --filter alfred-ui-types typecheck`、`pnpm --filter alfred-ui-types test`。
- 在子包目录运行 `pnpm pack --pack-destination <临时目录>`，列出 tarball 内容，检查 schema/context/internal 与 README/REFERENCE 等声明依赖均已打包。
- 在 workspace 之外创建临时消费项目，只安装 tarball（及选定 TypeScript 开发工具），不得通过 monorepo 源码别名解析；NodeNext 分别测试 `.mts` / `.cts`，按项目支持情况附加 bundler 解析测试。
- 检查根、schema、context 三个类型入口；验证从 schema 导入 defineUI 或 UIRegistry 出错；验证纯类型消费 emit 后无 alfred-ui-types 的 JS import；用 Node 验证现有根 ESM 命名导入与 CJS require，以及 defineUI.withReferences。
- 按 README 的最低 TS 5.0+ 与仓库锁定编译器分别验证声明解析与典型测试，不能以仓库较新编译器通过证明最低版本支持。若无法获得该版本，明确未验证；若不兼容先修复或记录待用户决策，不擅自改变最低版本。
- 验证 package.json 无新增 dependencies，发布清单无意外源码/构建文件，schema-only 声明不需要运行时代码。只 pack，不 publish。

## 8. Phase 6 — 文档与交付（P0）

README 顺序调整：安装 → Level 1 独立类型示例 → 组件/事件/Action/JSONActions 组合 → 查询与局部特化 → 明确的能力限制 → Level 2 可选能力及旧根兼容 helper。不要再把 defineUI 作为使用 Schema 的推荐必经入口。所有示例进入编译测试或与 fixture 同源。REFERENCE 更新各声明路径与来源、现有 Context 能力的独立边界；增加覆盖矩阵与限制文档。

迁移指南说明旧根 import 不必改；仅需协议类型的消费者可迁到 `/schema`；上下文类型可迁到 `/context`；defineUI 仍从根导入。明确类型子路径不能用于运行时 import。记录任何有意变严的类型约束、受影响消费者、迁移方法及兼容性决定。尽量不改变公共签名；若确实需破坏性变更且没有兼容方案，保留已有 API 并提供可选的新入口，或将问题列为未决事项，未经用户批准不得隐式破坏。

## 9. 最终验收门槛（Definition of Done）

| 门槛 | 必须具备的证据 |
|---|---|
| G1 架构独立 | schema 传递依赖图无 context/runtime；独立编译通过；独立类型导出成功 |
| G2 API 完整 | 官方 API 逐项登记 100%；可表达的必需项全部实现与测试；无法表达/不确定项单列，不虚报覆盖率 |
| G3 局部正确 | 布局/持久化规则已下沉到 L1 并有无 Context 的验收；组件种类与 Getter/函数/事件查询正确；动态分支没有误拒 |
| G4 可组合 | 独立实体 satisfies 并组合成完整 AlfredUI；脚本输出 satisfies JSONActions；无 Builder、无项目 Context |
| G5 类型测试 | 正向、负向、查询、边界、官方 fixture 全部通过；既有 Context/Helper 无回归 |
| G6 开发体验 | IDE/Language Service 完成、hover、诊断验证报告；示例可编译 |
| G7 性能 | 同条件对比报告，无新增类型复杂度错误；异常回归有解释/解决方案 |
| G8 交付包 | 实际 tarball 外部消费通过，根兼容、schema/context 类型子路径工作；零新增运行时依赖 |
| G9 文档 | README/REFERENCE/覆盖矩阵/限制/迁移指南已更新；兼容决策及未验证行为明确 |

每个门槛按 Pass / Fail / Blocked / Not applicable（说明理由）报告，不能把未运行视为 Pass。所有必需门槛通过才可称 Level 1 Release Ready。如果存在未决的兼容性、原生行为或最低版本验证问题，明确其影响和结论的限定范围；不得把 L2 未完成功能误判为 L1 失败。

## 10. 不做事项（P2）

不新增 InferContext/ApplyAction/Typestate，不追踪 Insert/Remove/Replace 执行后的状态，不实现项目业务状态机，不解析 Alfred Variables 实时值，不写全局 Registry，不增加运行时 JSON validator、Builder、代码生成器或依赖。既有 Context 不删除、不重写、不扩展。除本包及为验证兼容性确有必要的最小消费者修复外，不修改其他 workspace。

## 11. 交付报告模板

```text
Baseline: branch / HEAD / Node / pnpm / TS / Alfred UI target / docs date
Changes: phase-by-phase actual changed files and symbols
Architecture: exports / dependency graph / schema-only evidence
API coverage: registered / implemented+tested / limitations / missing
Compatibility: old API / downstream / ESM+CJS / min TS / intentional changes
Tests: command / exit code / actual summary / fixture coverage
IDE: tool/version / checks / results
Performance: baseline vs after, same environment, repeats, regressions
Packaging: tarball list / external consumer results
Gates: G1–G9 Pass/Fail/Blocked with evidence
Decisions & limitations: sources, unresolved questions, risks, follow-up L2
Conclusion: Level 1 Release Ready or not, with reasons
```

## 12. 参考资料与调研边界

### 当前分支源文件

Raw URL 基准：<https://raw.githubusercontent.com/fradeet/alfred-build-with-node-workflow/feat-workflow-new-api-manager/package/alfred-ui-types/>（将文件名附于末尾）。重点复核 package.json、index.d.ts、index.js、tsconfig.json、REFERENCE.md、README.md、config.d.ts、components.d.ts、layouts.d.ts、events.d.ts、values.d.ts、actions.d.ts、component-spec.d.ts、inference.d.ts、references.d.ts、strict.d.ts、diagnostics.d.ts、exact.d.ts。根配置：<https://raw.githubusercontent.com/fradeet/alfred-build-with-node-workflow/feat-workflow-new-api-manager/package.json>。

### 官方规范

- Alfred UI Toolkit 总入口：<https://www.alfredapp.com/help/alfredui/>（从 Technical Documentation 进入全部子页，以执行时目标版本为准）
- ui.json：<https://www.alfredapp.com/help/alfredui/ui-json/>
- Components：<https://www.alfredapp.com/help/alfredui/components/>
- Layouts / Constraints：<https://www.alfredapp.com/help/alfredui/layouts/>、<https://www.alfredapp.com/help/alfredui/layouts/constraints/>
- Templates：<https://www.alfredapp.com/help/alfredui/templates/>
- Properties / Getters：<https://www.alfredapp.com/help/alfredui/properties/>、<https://www.alfredapp.com/help/alfredui/properties/getters/>
- Placeholders：<https://www.alfredapp.com/help/alfredui/placeholders/>
- Events / Actions / JSON Actions：<https://www.alfredapp.com/help/alfredui/events/>、<https://www.alfredapp.com/help/alfredui/actions/>、<https://www.alfredapp.com/help/alfredui/actions/json/>
- Variables / Pulse：<https://www.alfredapp.com/help/alfredui/variables/>、<https://www.alfredapp.com/help/alfredui/pulse/>
- TypeScript satisfies：<https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-9.html>
- TypeScript 模块解析：<https://www.typescriptlang.org/docs/handbook/modules/reference.html>
- TypeScript 性能：<https://github.com/microsoft/TypeScript/wiki/Performance>

调研已通过 GitHub Raw 核对主要入口、配置、基础与关联声明及文档；GitHub API 目录枚举未成功，未完整核对全部测试、下游、每一官方属性，也未克隆或运行当前分支。计划不是实现或通过验收的证明。文件目录、子路径、兼容策略、测试门槛是本次推荐设计，需由 Phase 0 实际工作树和测试结果复核；原生 macOS 行为无法仅靠 TypeScript 测试确认。
