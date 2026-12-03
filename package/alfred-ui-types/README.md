# alfred-ui-types

[Alfred UI Toolkit](https://www.alfredapp.com/help/alfredui/) JSON 协议的独立 TypeScript 类型包。只发布声明文件，无运行时代码或依赖。当前版本在本仓库中开发，尚未发布到 npm。

## 安装与使用

在需要使用的 workspace 中添加开发依赖：

```sh
pnpm --filter <workspace-name> add -D alfred-ui-types@workspace:*
```

通过包入口导入类型，用 `satisfies` 检查配置；配合 `as const` 保留组件 ID、变量值和数组的字面量类型：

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

类型库不改变配置对象。使用方的构建脚本可自行调用 `JSON.stringify(ui, null, 2)`，写入 `.alfredui/ui.json`。包不提供构建命令、`defineUI()`、文件读写或 JSON Schema。

`satisfies` 检查对象并保留其推导结果，语义见 [TypeScript 官方说明](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-9.html#the-satisfies-operator)。声明入口使用 TypeScript 5.0 引入的 `export type *` 语法；当前检查使用仓库安装的 TypeScript 版本，见根目录 `package.json`。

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

基础类型检查字段结构、基础值类型、枚举、必填属性及已建模的条件关系。可选关联类型进一步检查模板和父布局；本包不执行运行时校验，也不跨对象推导组件 ID 或变量名的合法集合。

- 不验证数值范围、整数性、索引存在性、颜色格式、正则表达式或文件存在性。普通 `number` 也无法排除 NaN 和 Infinity；官方说明有范围的整数与浮点属性会由 Alfred 限制到相应范围内。
- 基础类型不验证占位符解析结果、变量名、模板参数名、函数与目标组件的对应关系。字符串字段中不支持的占位符用法也无法全部检查。
- 基础类型不检查父布局对子组件的约束要求；所有入口暂不检查全局 ID 唯一性或组件是否实际响应某事件。
- `ComponentUpdate` 按字段合并可更新值，无法知道某个目标 ID 的具体组件种类。
- TypeScript 为结构类型系统；新写的对象字面量通过 `satisfies` 可检查多余字段，但不保证拒绝已有变量或对象展开带来的所有额外键。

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
- 动态布局保留基础约束，不猜测解析结果。本阶段不展开嵌套模板，不验证参数替换后的组件种类、getter、变量类型或系统版本。

`ComponentSpecMap` 统一提供各静态组件的 `config`、`update`、`getters`、`functions`、`triggers`。读取类型单独维护，例如 picker 的 `selected` 是对象，passwordfield 的 `text` 仅提供 getter。更新投影沿用现有包的建模边界，并非实测的完整 setter 支持矩阵。事件元信息仅收录组件页明确列出的事件；`unknown` 表示未确认，不表示组件没有事件。它目前不用于禁止事件或生命周期触发器。

## 开发验证

```sh
pnpm --filter alfred-ui-types typecheck
pnpm --filter alfred-ui-types pack --pack-destination /tmp
```

测试覆盖只读配置与字面量推导、全部组件及布局、占位符、脚本输出命令、数据增量修改、类型收窄，以及应被拒绝的误用。已使用 TypeScript 5.0.4 和 7.0.2 验证 ESM 与 CommonJS 的类型导入。发布内容仅包含声明文件、包元数据、说明文档和许可证。
