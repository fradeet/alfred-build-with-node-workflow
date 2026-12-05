# alfred-ui-types

[Alfred UI Toolkit](https://www.alfredapp.com/help/alfredui/) 的 TypeScript JSON 协议类型。当前实现核对 Alfred 6.0.5，配套文档核对日期为 2026-12-05。

## 安装

在本仓库使用 workspace 开发依赖。外部项目可以安装本地打包产物。

```sh
pnpm --filter <workspace-name> add -D alfred-ui-types@workspace:*
pnpm add -D /path/to/alfred-ui-types-0.0.0.tgz
```

## 使用

对于新的项目，建议默认使用：

```ts
import type {
  SchemaAlfredUI,
  SchemaComponent,
  JSONActions
} from "alfred-ui-types/schema";

export const ui = {
  window: { root: { type: 'label', text: 'Ready' } },
} as const satisfies SchemaAlfredUI;
```

对于独立组件，再使用其具名类型或查询接口。

原来的根入口主要用于兼容历史代码，以及使用 `defineUI` 的高级场景。

## Level 1 独立 Schema

| Level 1 内部分类       | 使用方式                                 | 用途          |
| ------------------ | ------------------------------------ | ----------- |
| Basic Schema       | `Component`、`AlfredUI`               | 基础协议结构      |
| Specialized Schema | `Button`、`ViewFor<L>`、`PickerFor<T>` | 单个实体的特化约束   |
| Enhanced Schema    | `SchemaComponent`、`SchemaAlfredUI`   | 递归结构及局部关联检查 |

从 `alfred-ui-types/schema` 使用 `import type`。可以独立检查组件、事件、动作及脚本输出，再组合成 `ui.json`。下例的 `status` 由调用方决定，Schema 允许引用在当前文档中未声明的 ID。

```ts
import type {
  Button, Component, Event, JSONAction, JSONActions, LayoutProperties, SchemaAlfredUI, Variables,
} from 'alfred-ui-types/schema';

const response = { update: { ids: { status: { text: 'Done' } } } } as const satisfies JSONActions;
const action = { type: 'json', src: response } as const satisfies JSONAction;
const event = { triggers: 'actioned', action } as const satisfies Event;
const button = { type: 'button', id: 'run', text: 'Run', events: [event] } as const satisfies Button;
const layout = { layout: 'inline', direction: 'vertical' } as const satisfies LayoutProperties;
const variables = { enabled: true } as const satisfies Variables;
const root = { type: 'view', ...layout, components: [button] } as const satisfies Component;
export const ui = { window: { root }, variables } as const satisfies SchemaAlfredUI;
```

`JSONAction` 是 `type: 'json'` 的动作变体，`JSONActions` 是其内联 `src` 或脚本标准输出中的命令集合。输出给 Alfred 的脚本可以将独立的响应直接传给 `JSON.stringify(response)`。修改 DataView 的现有行可用 `data.modify`，初始数据源仍要求 `src`。

## 查询与局部约束

```ts
import type { ComponentConfigFor, ComponentGettersFor, PickerFor, ViewFor } from 'alfred-ui-types/schema';

type ButtonConfig = ComponentConfigFor<'button'>;
type Checked = ComponentGettersFor<'checkbox'>['checked'];

const items = [{ value: 'all' }, { value: 'favourites' }] as const;
const picker = { type: 'picker', items, selected: 'all' } satisfies PickerFor<typeof items>;
const filterPanel = {
  layout: 'border',
  components: [{ ...picker, constraints: { region: 'top' } }],
} as const satisfies ViewFor<'border'>;
```

- `ComponentSpecMap` 统一查询配置、更新、Getter、函数与已确认事件。Getter 可读值与写入值分别定义，例如 `PasswordField.text` 只能读取，`Picker.selected` 写入值为字符串，读取值为包含 `text` 和 `value` 的对象。
- `SchemaAlfredUI` 检查 `persist: true` 是否有 `bundleid`，并用 `SchemaComponent` 检查窗口和模板的内联布局树。`ViewFor<'border'>` 要求 `constraints.region`，`ViewFor<'flex'>` 要求 `constraints.grid`，这也适用于外部引用或动态组件上显式提供的约束对象。布局检查覆盖前 16 条父子边，更深处使用基础协议。可以用 `ViewFor` 分段检查深层 UI。
- `PickerFor<Items>` 校验已知字面量选项。分隔符和缺少 `value` 的选项不贡献可选值，动态值及拓宽的选项数组仍可使用字符串。

## 静态检查边界

Schema 描述 JSON 结构、字面量种类和局部约束。文件内容、模板展开、占位符最终值、目标 ID 和原生执行由 Alfred 决定。普通字符串可携带复合占位符，TypeScript 无法验证全部嵌入语法。数值区间及原生 setter 覆盖范围见 [已知限制](./docs/01-L1-Schema-plan/known-limitations.md)，各 API 的来源和测试见 [覆盖矩阵](./docs/01-L1-Schema-plan/api-coverage.md)。

本包以 TypeScript 5.9.3 为最低支持版本。根、`/schema` 和 `/context` 均通过 5.9.3 与仓库锁定的 7.0.2 的外部消费测试。[验收报告](./docs/01-L1-Schema-plan/verification.md)

## Level 2 和迁移

旧根入口的导入路径保持可用。纯协议类型可迁到 `/schema`，模板推导、引用和严格类型可迁到 `/context`。这两个子路径只供 `import type` 使用。需要 `defineUI` 时仍从根导入，ESM 命名导入与 CommonJS `require` 均可。Context 保留初始 UI 的静态快照，详细用法和边界见 [REFERENCE](./REFERENCE.md)。

```ts
import { defineUI } from 'alfred-ui-types';
import type { StrictAlfredUI } from 'alfred-ui-types/context';

export const ui = defineUI({ window: { root: { type: 'label', text: 'Ready' } } });
ui satisfies StrictAlfredUI<typeof ui>;

const defineExternalUI = defineUI.withReferences<{ browser: { type: 'webkitview' } }>();
export const externalUI = defineExternalUI({
  window: { root: { events: { action: { type: 'function', src: 'browser', args: 'reload' } } } },
});
```

`defineUI` 在运行时原样返回参数。迁移中的有意类型变化包括明确拒绝预设密码、将 DataView 的 `changed` 纳入事件查询，以及保留动态 picker 值。详见 [兼容性记录](./docs/01-L1-Schema-plan/known-limitations.md#兼容性决定)。

## 开发验证

```sh
pnpm --filter alfred-ui-types typecheck
pnpm --filter alfred-ui-types test
pnpm --filter alfred-ui-types pack --pack-destination /tmp
```
