# alfred-ui-types

[Alfred UI Toolkit](https://www.alfredapp.com/help/alfredui/) JSON 协议的独立 TypeScript 类型包，提供声明文件和可选的 `defineUI()` 编译期检查函数，无第三方运行时依赖。当前版本在本仓库中开发，尚未发布到 npm。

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
| 可选关联推导 | `TemplateParameterNames`、`TemplateParameters`、`TemplateReference`、`PickerFor`、`ChildConstraints`、`ContextualComponent`、`ContextualAlfredUI` |
| 组件引用 | `ComponentRegistry`、`UIRegistry`、`ReferenceRegistry`、`WindowTarget`、`ValueReference`、`FunctionActionFor`、`JSONActionsFor`、`ActionFor`、`CheckedAction`、`ReferencedAlfredUI` |
| 严格入口 | `defineUI`、`StrictAlfredUI` |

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

基础类型检查字段结构、基础值类型、枚举、必填属性及已建模的条件关系。可选关联类型进一步检查模板、父布局和已知组件引用；`defineUI()` 自动组合这些检查，并递归检查额外键，最多检查 20 层。本包不执行运行时校验，也不推导变量名的合法集合。

- 不验证数值范围、整数性、索引存在性、颜色格式、正则表达式或文件存在性。普通 `number` 也无法排除 NaN 和 Infinity；官方说明有范围的整数与浮点属性会由 Alfred 限制到相应范围内。
- 基础类型不验证占位符解析结果、变量名、模板参数名、函数与目标组件的对应关系。字符串字段中不支持的占位符用法也无法全部检查。
- 基础类型不检查父布局对子组件的约束要求；所有入口暂不检查全局 ID 唯一性或组件是否实际响应某事件。
- 基础 `ComponentUpdate` 按字段合并可更新值；可选 `JSONActionsFor<Registry>` 按已知目标组件选择更新类型。
- TypeScript 为结构类型系统；新写的对象字面量通过 `satisfies` 可检查多余字段，但不保证拒绝已有变量或对象展开带来的所有额外键。
- `defineUI()` 只对仍保留在输入类型中的信息负责，类型断言、`any` 或预先擦除的字段无法补查。静态模板引用按内联模板表检查；外部模板可继续使用 `TemplateReference` 显式声明契约。picker 的初始选项与 selected 关联仍使用独立的 `PickerFor`。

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

## 开发验证

```sh
pnpm --filter alfred-ui-types typecheck
pnpm --filter alfred-ui-types test
pnpm --filter alfred-ui-types pack --pack-destination /tmp
```

测试覆盖只读配置与字面量推导、全部组件及布局、占位符、脚本输出命令、数据增量修改、类型收窄，以及应被拒绝的误用。另验证真实编译器报错的字段位置、路径和原因，ESM / CommonJS 的类型和函数导入，以及函数保留对象身份与 JSON 输出。发布内容包含声明文件、`index.js`、包元数据、说明文档和许可证。
