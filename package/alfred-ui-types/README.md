# alfred-ui-types

[Alfred UI Toolkit](https://www.alfredapp.com/help/alfredui/) JSON 协议的独立 TypeScript 类型包，提供声明文件、`defineUI()` 配置检查及 `defineActions()` 状态迁移检查，无第三方运行时依赖。当前版本在本仓库中开发，尚未发布到 npm。

## 安装与使用

在需要使用的 workspace 中添加开发依赖：

```sh
pnpm --filter <workspace-name> add -D alfred-ui-types@workspace:*
```

推荐用 `defineUI()` 自动保留内联配置的字面量，并统一检查结构、模板参数、父布局、持久化设置和组件引用：

```ts
import { defineUI } from 'alfred-ui-types';

export const ui = defineUI({
  templates: {
    heading: { type: 'label', text: '{param:title}' },
  },
  window: {
    root: {
      components: [
        { type: 'template', src: 'heading', params: { title: 'Library' } },
        { type: 'picker', id: 'category', items: [{ value: 'all' }] },
        { type: 'button', text: 'Next', events: { action: {
          type: 'function', src: 'category', args: 'selectnext',
        } } },
      ],
    },
  },
});

type CategoryID = typeof ui.window.root.components[1]['id']; // 'category'
```

内联对象不需要额外写 `as const`、`satisfies` 或第二遍引用检查。错误的函数目标、getter 路径、模板参数、缺失的 `border` / `flex` 子约束，以及对象变量或展开中的额外字段都会被检查。开放字典（例如 `variables` 和数据行）仍允许自定义键。

`defineUI()` 运行时只返回原对象，不修改、冻结或遍历配置。它不能校验 `JSON.parse` 得到的数据。已有变量应在定义时用 `as const` / `satisfies` 保留字面量；已经拓宽成 `string` 的信息无法恢复。函数与已有类型共用静态推导边界，详见后文。

动态或外部组件可显式补充引用契约，契约只存在于类型中：

```ts
const defineExternalUI = defineUI.withReferences<{
  browser: { type: 'webkitview' };
}>();

const externalUI = defineExternalUI({
  window: { root: { events: { action: {
    type: 'function', src: 'browser', args: 'reload',
  } } } },
});
```

包入口同时支持 ESM `import { defineUI }` 和 CommonJS `require('alfred-ui-types').defineUI`。声明使用 TypeScript 5.0 的 [`const` 类型参数](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-0.html#const-type-parameters)保留推导结果，因此要求 TypeScript 5.0 或更新版本。

基础字段错误会直接标记对应属性。关联错误也在单个配置参数上诊断：未知组件 ID 标在 `src`，不支持的函数或无效 getter 标在 `args`，缺失的 `constraints` / `params` 标在所属对象上。提示中的 `UIError<路径, 原因>` 帮助定位，例如：

```text
UIError<"window.root.events.action.src", "Unknown component ID \"missing\"">
UIError<"window.root.events.action.args", "Unsupported function \"reload\"">
UIError<"variablesconfig.theme.persist", "persist: true requires bundleid">
```

诊断仅在严格检查失败后计算，保留字面量推导及原来的校验规则。`UIError` 是内部类型提示，不是需要导入或写入配置的字段；TypeScript 仍会在外层显示标准的类型不兼容错误。复杂联合关系可能回退为 `ui: Invalid combination of properties`；也可以继续通过 `config satisfies StrictAlfredUI<typeof config>` 查看完整预期类型。

也可以继续只导入类型，用 `satisfies` 检查配置；配合 `as const` 保留组件 ID、变量值和数组的字面量类型：

```ts
import type { AlfredUI, Button } from 'alfred-ui-types';

const refreshButton = {
  type: 'button',
  id: 'refresh',
  text: '刷新',
  events: [{
    triggers: 'actioned',
    action: {
      type: 'script',
      src: './scripts/refresh.js',
      args: ['{var:category}'],
    },
  }],
} as const satisfies Button;

export const ui = {
  bundleid: 'dev.example.my-ui',
  variables: { category: 'all' },
  window: {
    title: 'My UI',
    root: {
      type: 'view',
      layout: 'inline',
      direction: 'vertical',
      padding: 12,
      components: [refreshButton],
    },
  },
} as const satisfies AlfredUI;

type UI = typeof ui;
type ButtonID = UI['window']['root']['components'][0]['id']; // 'refresh'
```

使用方的构建脚本可自行调用 `JSON.stringify(ui, null, 2)`，写入 `.alfredui/ui.json`。包不提供构建命令、文件读写或 JSON Schema。

`satisfies` 检查对象并保留其推导结果，语义见 [TypeScript 官方说明](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-9.html#the-satisfies-operator)。当前检查使用仓库安装的 TypeScript 版本，见根目录 `package.json`。

## 交互脚本输出

事件的 `Action` 与脚本返回的 `JSONActions` 是不同层次。前者选择脚本、JSON、函数或日志；后者描述实际执行的命令。

```ts
import type { JSONActions } from 'alfred-ui-types';

const response = {
  variables: { refreshed: true },
  update: {
    ids: {
      refresh: { text: '已刷新', enabled: true },
    },
  },
  pulse: { interval: 0 },
} satisfies JSONActions;

console.log(JSON.stringify(response));
```

`ComponentUpdate` 单独描述属性更新，支持 `data.modify` 而不强制重新提供初始数据。改变组件种类使用 `replace`。

## 类型范围

| 范围 | 主要导出 |
| --- | --- |
| 入口和窗口 | `AlfredUI`、`Window`、`Toolbar` |
| 组件 | `Component`、`View`、`Label`、`Button`、`Checkbox`、`Picker`、`TextField`、`PasswordField`、`TextArea`、`MarkdownArea`、`Progress`、`ImageView`、`DataView`、`WebKitView`、`FileComponent`、`TemplateComponent` |
| 布局 | `LayoutProperties`、六种布局属性类型、`Constraints`、`GridConstraints`、`Insets` |
| 公共属性 | `Font`、`Colour`、`Image`、`Size`、`Accessibility` |
| 交互 | `Event`、`EventTrigger`、`Action`、`Shortcut`、`MenuItem`、`Confirmation` |
| JSON 命令 | `JSONActions`、16 种 `*Command`、`ComponentUpdate`、`PulseUpdate` |
| 数据视图 | `BasicDataProvider`、`BasicDataFilter`、`DataViewCell`、`DataModify` 等 |
| 变量与调试 | `Variables`、`VariableConfig`、`Pulse`、`Log`、`Debug` |
| 占位符与数据 | `Input<T>`、各占位符类型、`JSONValue`、`JSONObject`、`OneOrMany<T>` |
| 组件元信息 | `ComponentSpecMap`、`ComponentKind`、`ComponentConfigFor`、`ComponentUpdateFor`、`ComponentGettersFor`、`ComponentFunctionsFor`、`ComponentTriggersFor` |
| 可选关联推导 | `TemplateParameterNames`、`TemplateParameters`、`TypedTemplateParameters`、`TemplateReference`、`PickerFor`、`ChildConstraints`、`ContextualComponent`、`ContextualAlfredUI` |
| 组件引用 | `ComponentRegistry`、`UIRegistry`、`ReferenceRegistry`、`WindowTarget`、`ValueReference`、`FunctionActionFor`、`JSONActionsFor`、`ActionFor`、`CheckedAction`、`ReferencedAlfredUI` |
| 严格入口 | `defineUI`、`StrictAlfredUI` |
| 变量与处理阶段 | `VariablesOf`、`VariableValuesOf`、`VariableReference`、`ScriptVariablesOf`、`PossibleScriptVariablesOf`、`ScriptEnvironmentOf`、`ValueOf`、`ResolveInput`、`ActionContext` |
| 数据关联 | `CellRegistry`、`BindingPaths`、`BindingPatchFor`、`DataRowFor`、`DataReference`、`BasicDataFilterFor`、`DataModifyFor` |
| 状态迁移 | `UIContract`、`StateOf`、`RegistryOf`、`ApplyJSONActions`、`ApplyAction`、`ApplyActions`、`defineActions`、三个 `*Registry` 迁移投影、`SheetRegistryOf` |
| 可选诊断 | `UIDiagnostics`、`UIDiagnostic` |

每个导出类型都有用途说明、示例和官方链接。各字段的 JSDoc 包含用途、文档明确的默认值、数值范围、可空语义、getter 标记及条件限制。官方未明确的默认值不自行补充。来源和文档冲突处理见 [REFERENCE.md](./REFERENCE.md)。

## 占位符

预处理字段通过 `Input<T>` 接受完整的 `{var:...}`、`{const:...}`、`{file:...}`、`{fileraw:...}` 占位符；模板字段也可使用 `{param:...}`。文本字段保持 `string`，字符串枚举也允许含占位符的复合文本；复合文本最终是字符串，不能代替布尔值或数值。

```ts
import type { Button, Component, Input, Font } from 'alfred-ui-types';

const font: Input<Font> = '{var:buttonFont}';
const button = {
  type: 'button',
  font,
  bordered: '{var:hasBorder}',
} satisfies Button;

// 种类也能动态给出，但此时无法静态确认该种类的必填属性。
const dynamic = {
  type: '{var:componentType}',
  text: 'Dynamic',
} satisfies Component;
```

具体组件、动作类型保持明确的 `type` 字面量以支持收窄；`Component` / `Action` 联合另含 `DynamicComponent` / `DynamicAction` 分支处理动态种类。动态布局同理由 `DynamicLayout` 表达。

`bundleid`、`variablesconfig`、`variables`、`args`、`action.src` 和 `data.filter` 按各自处理阶段声明，而不统一套用预处理类型。`{value:...}` 和 `{data:...}` 用于支持它们的动态字段，不能当作普通预处理值使用。详细规则见 [官方占位符文档](https://www.alfredapp.com/help/alfredui/placeholders/)。

## 检查边界

基础类型检查字段结构、基础值类型、枚举、必填属性及已建模的条件关系。`defineUI()` 组合关联与额外键检查，并检查静态 picker 选择、模板展开后的字段和确定元组中的重复 ID。组件树与表达式最多分析 20 层，路径最多展开 8 层。本包不执行运行时校验；显式变量契约通过 `withContract()` 启用，详见后文。

- 不验证数值范围、整数性、索引存在性、颜色格式、正则表达式或文件存在性。普通 `number` 也无法排除 NaN 和 Infinity；官方说明有范围的整数与浮点属性会由 Alfred 限制到相应范围内。
- 基础类型不验证占位符解析结果、变量名、模板参数名、函数与目标组件的对应关系。字符串字段中不支持的占位符用法也无法全部检查。
- 基础类型不检查父布局对子组件的约束要求；`defineUI()` 检查确定元组内的 ID 冲突（包含窗口 ID）。普通数组的成员关系不能证明，单元格与 sheet 分开处理。事件元信息不用于禁止文档未确认的触发器。
- 基础 `ComponentUpdate` 按字段合并可更新值；可选 `JSONActionsFor<Registry>` 按已知目标组件选择更新类型。
- TypeScript 为结构类型系统；新写的对象字面量通过 `satisfies` 可检查多余字段，但不保证拒绝已有变量或对象展开带来的所有额外键。
- `defineUI()` 只对仍保留在输入类型中的信息负责，类型断言、`any` 或预先擦除的字段无法补查。静态模板引用按内联模板表检查；外部模板可使用 `TemplateReference` 或文件契约。`PickerFor` 仍可用于独立组件，完整 UI 入口自动检查静态初始选择。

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
- `PickerFor<Items>` 是独立的选项关联类型；分隔符的 `value` 不贡献选择集合。完整 UI 入口也检查静态初始选择。运行时变更选项通过状态迁移更新，或使用开放的基础 `Picker`。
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

## 变量契约与值推导

默认 `defineUI()` 保留开放变量及原来的 getter 名称检查边界。使用 `withContract()` 显式开启变量类型、处理阶段、DataView 行契约和事件内 JSON 状态迁移检查。契约不附加到返回对象，需要在构造 State 时继续传入同一类型：

```ts
import { defineUI, defineActions } from 'alfred-ui-types';
import type {
  StateOf, VariablesOf, ScriptVariablesOf, ValueOf, ApplyJSONActions,
} from 'alfred-ui-types';

type Contract = {
  variables: { enabled: boolean; mode: 'all' | 'favourites' };
};

const ui = defineUI.withContract<Contract>()({
  variables: { enabled: false, mode: 'all' },
  variablesconfig: { mode: { scriptenv: true } },
  window: { root: { id: 'content', components: [
    { type: 'checkbox', id: 'remember', checked: '{var:enabled}' },
    { type: 'label', id: 'status', text: 'Waiting' },
    { id: 'group', components: [{ type: 'label', id: 'child' }] },
  ] } },
});

type S0 = StateOf<typeof ui, Contract>;
type Names = VariablesOf<typeof ui, Contract>; // 'enabled' | 'mode'
type EnvironmentNames = ScriptVariablesOf<typeof ui>; // 'mode'
type Checked = ValueOf<S0, '{value:remember.checked}'>; // boolean
```

`VariableValuesOf` 让显式契约优先于初始值；无契约时拓宽初始字面量，不能从默认字符串猜测布尔值或业务枚举。名称声明不证明变量已经被事件赋值。启动参数、持久化和外部输入的真实性由使用方验证。

初始 `variables` 按原始 JSON 检查；其中的 `'{var:name}'`、`'{value:id.text}'` 等文本不会被当作引用解析。事件动作和 JSON Actions 中的 variables 仍按各自阶段处理占位符。

`ScriptVariablesOf` 只包含确定设置 `scriptenv: true` 的 UI 变量；`PossibleScriptVariablesOf` 还包含布尔设置中可能导出的名称。`ScriptEnvironmentOf` 的值为可缺失的字符串，不能直接当作逻辑布尔值或 JSON 对象。

`ResolveInput<State, Value, Stage>` 支持 `initial`、`event`、`json`、`filter`、`cell`、`pulse`、`finish`、`template`。完整占位符保留逻辑类型，复合文本得到字符串；无效路径或阶段得到 `never`，缺少文件/常量契约时得到 `unknown`。已提供的文件/常量表会检查名称；`file` 的内容继续处理，`fileraw` 和变量返回的内容不再次处理。`ActionContext<State, Self, Row>` 可为查询补充 self 和数据行。

nullable getter 先验证非空部分的属性路径；不存在的路径得到 `never`，合法路径才保留对应的 null / undefined。对象中包含点号的原始键仍优先于嵌套路径。

`withContract()` 会拒绝 `{var:mode}` 填入 `checked`，也按协议类型检查 window、log、debug、iconpath、colours 等预处理属性。初始 Pulse 和 JSON Pulse 更新的参数均拒绝 getter、复合变量文本，允许普通文本和完整变量占位符。`references`、`rows`、`files`、`constants`、`scripts` 和 `finish` 可按需要补充契约。这里只声明静态承诺，不读取文件或解析输入。

整个 window.root 使用占位符时，契约入口也先检查已知替换值是否符合组件协议；未知外部值可以保留结构不确定性。组件文件中的事件保持事件处理阶段，不能把合法的事件 getter 当作构建期 getter 拒绝。

## 模板与 DataView 的值契约

`TemplateParameters<T>` 保留原来的名称投影；`TypedTemplateParameters<T, Templates>` 根据完整替换位置推导值类型。同名参数的约束取交集，冲突时得到 `never`；复合文本接受 JSON 值。提供模板表时可以推导参数转发，最多分析 20 层。`defineUI()` 另会检查已实例化模板的实际展开结果，拒绝循环实例和错误的替换值，包括用对象或数组替换标量属性、对象缺少必填字段。

```ts
import type {
  TypedTemplateParameters, DataRowFor, BindingPatchFor, DataReference,
} from 'alfred-ui-types';

type ToggleParams = TypedTemplateParameters<{
  type: 'checkbox'; checked: '{param:on}';
}>; // { on: boolean }

const cell = { root: { components: [
  { type: 'label', id: 'title' },
  { type: 'checkbox', id: 'done' },
] } } as const;

type Row = DataRowFor<typeof cell.root, { uid: string; category: string }>;
const row = {
  uid: 'task-1', category: 'work',
  'title.text': 'Review changes', 'done.checked': false,
} satisfies Row;
const selected = { 'title.colour': 'labelColor' } satisfies BindingPatchFor<typeof cell.root>;
const reference: DataReference<Row> = '{data:category}';
```

绑定字段可省略；业务契约的必填字段保持必填，`uid` 不会被无条件强制要求。`BindingPaths` 使用更新投影而非 getter，并支持 `title.constraints.size.width` 等路径；该投影仍受原生 setter 证据范围限制。

`UIContract.rows` 按 DataView ID 声明业务行字段。严格契约入口检查初始数据、filter、增量插入/替换、cell.init / selected 和单元格事件；`BasicDataFilterFor<Row>`、`DataModifyFor<Row>` 也可独立使用。单元格 ID 不进入窗口 Registry。selected 数据保留 `null`，不凭初始数据或 allowempty 推断选择永远存在。UID 集合保持开放，不把初始 UID 当作永久枚举。

cell.init / selected 和完整数据行均可使用占位符。契约入口先解析已知值，再检查绑定路径、字段类型和业务必填字段；未知的开放输入仍可保留。变量或 fileraw 返回的对象不会再次处理内部字符串。普通 `defineUI()` 保留未解析样式和数据行占位符的开放边界。

## 组件树状态迁移

`StateOf` 保留完整主组件树，`RegistryOf` 从当前树派生；没有额外运行时状态对象。沿用前面的 `S0`：

```ts
const addEditor = defineActions<S0>()({
  update: { ids: { editor: { text: 'Ready' } } },
  insert: { ids: { content: [{ type: 'textarea', id: 'editor', text: '' }] } },
});
type S1 = ApplyJSONActions<S0, typeof addEditor>;

const replaceStatus = defineActions<S1>()({
  replace: { ids: { status: { type: 'textarea', text: 'Details' } } },
  functions: { ids: { status: 'caretend' } },
});
type S2 = ApplyJSONActions<S1, typeof replaceStatus>;

const removeGroup = defineActions<S2>()({ remove: { ids: 'group' } });
type S3 = ApplyJSONActions<S2, typeof removeGroup>;
// 此后更新 child 会报错：它已随 group 移除。

const done = defineActions<S3>()({ finish: { args: ['ok'] } });
type Finished = ApplyJSONActions<S3, typeof done>;
// Finished.phase 为 'finished'，不能继续提交 UI 命令。
```

JSON 命令按 Alfred 固定顺序检查，与对象键顺序无关。普通命令需要的 getter 应先捕获到外层动作变量或 JSONActions.variables，再通过 `{var:...}` 使用。`finish` 最后执行，其 args / variables 按执行到 finish 时的状态检查；有无 finish 输出契约均执行引用检查，契约另外约束输出类型。例如：

```ts
const finishWithNewField = defineActions<S0>()({
  insert: { ids: { content: [{ type: 'textfield', id: 'finalText', text: 'Ready' }] } },
  finish: { args: ['{value:finalText.text}'] },
});
```

该新组件在 finish 阶段已经存在；前面被删除的组件不能再引用，替换后的组件按新的 getter 能力检查。整个 finish 使用占位符或复合字符串时，也先检查变量、文件和 getter 引用，再将无法确定的执行结果标记为 unknown。

finish 输出契约检查实际参数列表：单个参数转换为列表，`flattenarrayargs` 为 true 时先递归展开嵌套数组，再匹配 `finish.args`。占位符提供的展开标志会先解析；标志无法确定时，两种参数布局都必须满足契约。

- insert 保留父子关系并检查目标布局；替换使用父布局，处理显式新 ID 和默认 retainids。retainids 占位符先解析为布尔值；无法确定时保留两种身份结果，旧 ID 不保证存在。删除连同后代一起移除。
- update 按组件能力检查，替换 components 时按照 patch 生效后的父布局检查子约束，包括同时修改 layout、可选 layout 和已知动态子数组。后续操作能看到布局、组件树及 picker 选项的变化；不把所有对象更新宣称为原生深合并。DataView 增量更新保留可能数据行的保守联合。
- 同一映射同时操作父节点和后代会被拒绝，避免猜测未规定的映射内部顺序。不同命令之间仍遵循官方阶段顺序。
- insert / update / replace 的动态映射先检查已知目标、静态兄弟条目和占位符引用，再降低组件树的确定性。完整命令、完整 ids 和单个条目中的已知替换值也检查协议类型；已知文件中的 handler 按自己的事件阶段检查。
- picker 在能够确定预处理后的选项集合时检查 selected，未解析的选项不会成为原始占位符文本枚举。`items: []` 是确定的空集合，会拒绝字面量 selected。`closedPickers: true` 可收窄选择值，空集合的选择值为 never；启用后必须让所有选项修改经过状态迁移，选项不确定时 getter 保留 string。选项中的变量按契约允许的值保守推导，后续变量赋值不会被当作已经重新绑定了旧选项。
- picker 更新 selected 时检查本次生效的选项；同时更新 items 时使用新选项，未提供 items 时使用旧绑定。可选 items patch 同时检查保留旧选项的可能性。
- sheet 在独立表中记录，`SheetRegistryOf` 查询其局部 Registry；关闭未知 sheet 会报错。它的 ID 不自动成为主树目标。
- `InsertRegistry<State, Command>`、`RemoveRegistry<State, ID>`、`ReplaceRegistry<State, ID, Component, Retain>` 是迁移后的 Registry 投影，输入需要完整 State。

`defineActions()` 只返回原对象，不重排键、不冻结、不执行命令。纯类型 `ApplyJSONActions` 对非法迁移返回 `never`；helper 将错误定位到字段。现有 `JSONActionsFor<Registry>` 继续提供快照检查。

copy、sound、speak、notification 等命令按对应协议属性检查已知占位符结果，包括嵌套对象和数组。popupmenu 的显示属性在命令构建阶段检查，菜单及子菜单的 action 在事件上下文检查，并使用执行到 popupmenu 时的组件状态。opendialog.multiselect 先解析再推导选择结果；确定为 true 时是字符串数组，false 时是字符串，无法确定时保留两者。

同级组件通过累积遍历检查 ID、收集 Registry 和应用迁移，不逐个增加树深度。回归覆盖 100 个同级组件的创建、更新、删除和重复 ID 检查；嵌套树分析仍保留 20 层边界。

## 脚本、未知状态与可选诊断

`ApplyAction` 处理单个事件动作；`ApplyActions` 折叠确定的同步元组。`UIContract.scripts` 按脚本路径声明逻辑 `args`、可选传输后 `argv` 和 `result`，同步结果才参与迁移。`ScriptArgumentsOf<State, Action, 'logical' | 'argv'>` 区分逻辑 JSON 与传输字符串，并处理 flattenarrayargs。`files` 中已声明的 JSON 动作也可参与推导。

脚本与 finish 复用参数展开推导。`flattenarrayargs` 支持布尔占位符；无法确定时，逻辑参数及 argv 均保留展开和不展开的两种布局。已知的非布尔标志被拒绝，参数契约必须覆盖所有可能布局。

async 占位符按动作预处理上下文解析，缺省为 false；确定为 false 才同步应用脚本结果，可能为 true 时生命周期为 unknown。函数命令本体、ids 映射和函数值也先解析；映射或函数数组中部分值未知时，仍逐项检查已知目标及函数名。已知 window.close 或无法排除窗口关闭的动态映射，会保留生命周期不确定性。

```ts
type ScriptContract = {
  scripts: {
    'load.js': {
      args: readonly ['load', string];
      result: { update: { ids: { status: { text: string } } } };
    };
  };
};
```

业务上的 loading / ready / failed 由 Workflow 自行声明，并映射到相应 State；`finish` 契约可约束下游需要的 args 和 variables。聊天示例的反馈函数已通过 `defineActions<StateOf<typeof ui>>()` 检查实际 UI 目标。

不确定性不会被静默解释成无操作：

- `State.uncertainty` 记录外部组件、动态 ID、数组成员关系和深度边界。
- `RegistryOf` 只保留所有静态分支都保证存在的 ID；普通数组可能为空，其中的成员不成为确定目标。需要更强保证时提供显式 references 契约。原有 UIRegistry 的快照推导行为保持兼容。
- 动态树操作或仅有引用契约的外部目标操作会放弃受影响的树承诺，避免继续保留已删除目标。
- 未声明的脚本输出、异步动作、宽泛/可选命令和延后执行的对话框回调，会使生命周期变为 unknown。窗口 close 也不推断后续工作流完成语义。
- 对话框选中文件的结果按 multiselect 检查；取消时原值可能保留，回调不被当作必然已执行。
- 无效联合分支不会被删除后只保留成功分支。未来 UI 操作需要 active 状态；类型系统不证明运行时已执行成功，也不让旧句柄自动失效。

`UIDiagnostics<UI, Contract>` 提供可选诊断联合，包括确定的重复 ID、分析不完整信息、borderless 窗口工具栏、未启用的圆角，以及部分字面量数值提示。警告不等同于原生解析错误；普通 number、不明确的平台限制和完整数值范围仍不验证。

独立运行时校验器、文件系统扫描、网络响应解析和异步状态版本机制不包含在本包中；它们可由构建或运行模块实现，不改变这些 helper 的运行时行为。

## 开发验证

```sh
pnpm --filter alfred-ui-types typecheck
pnpm --filter alfred-ui-types test
pnpm --filter alfred-ui-types pack --pack-destination /tmp
```

测试覆盖只读配置与字面量推导、全部组件及布局、占位符、脚本输出命令、数据增量修改、类型收窄，以及应被拒绝的误用。另验证真实编译器报错的字段位置、路径和原因，ESM / CommonJS 的类型和函数导入，以及函数保留对象身份与 JSON 输出。发布内容包含声明文件、`index.js`、包元数据、说明文档和许可证。
