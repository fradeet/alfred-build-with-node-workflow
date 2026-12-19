# alfred-types

Alfred 工作流的纯 TypeScript 类型包，无运行时代码或依赖。

在需要使用的 workspace 中添加依赖：

```sh
pnpm --filter <workspace-name> add -D alfred-types@workspace:*
```

```ts
import type { ScriptFilter } from 'alfred-types';

const result = {
  items: [{ title: 'Desktop', arg: '~/Desktop', type: 'file' }],
} satisfies ScriptFilter;

console.log(JSON.stringify(result));
```

也可通过 `alfred-types/script-filter` 导入类型。类型定义依据
[Alfred Script Filter JSON 官方文档](https://www.alfredapp.com/help/workflows/inputs/script-filter/json/)，
包含结果项、修饰键组合、Universal Actions、变量、缓存及顶层选项。
`preselect` 仅用于 Grid View，`rerun` 仅用于 Script Filter。
时间范围与整数约束通过注释说明，类型包不进行运行时校验。

Text View 的 JSON 输出使用 `TextView`，可从根入口或 `alfred-types/text-view` 导入：

```ts
import type { TextView } from 'alfred-types/text-view';

const result = {
  response: 'New content',
  footer: 'Generating…',
  behaviour: { response: 'append', scroll: 'end', inputfield: 'select' },
  variables: { stream_id: 'example' },
  rerun: 0.5,
} satisfies TextView;

console.log(JSON.stringify(result));
```

类型依据 [Text View JSON 官方文档](https://www.alfredapp.com/help/workflows/user-interface/text/json/)。
`response` 必填，其余字段可选。`actionoutput: true` 会关闭视图并自动将 `response` 传给下游对象。
`behaviour` 使用官方拼写，限制文本更新、滚动和输入框处理的可选值；可单独导入 `TextViewBehaviour`。
`TextViewVariables` 为字符串映射，用于下游流转和同一会话内脚本重跑时传回状态。
`rerun` 的范围为 0.1–5.0 秒，仅在视图处于活动状态时触发；类型只约束为 `number`。

普通工作流 JSON 输出使用 `JSONUtility`，可从根入口或 `alfred-types/json-utility` 导入。
该格式可用于 JSON Utility，也可由 Run Script 等输出文本的对象生成：

```ts
import type { JSONUtility } from 'alfred-types/json-utility';

const result = {
  alfredworkflow: {
    arg: '{query}',
    config: { browser: 'com.apple.Safari' },
    variables: { fruit: 'banana' },
  },
} satisfies JSONUtility;

console.log(JSON.stringify(result));
```

类型依据 [JSON Utility JSON 官方文档](https://www.alfredapp.com/help/workflows/utilities/json/json/)。
`alfredworkflow` 包装对象必填，内部的 `arg`、`config`、`variables` 均可选。
`arg` 接受字符串或字符串数组；省略会清空 query，使用 `'{query}'` 保留原值。
`config` 为 JSON 对象，仅覆盖提供的字段；具体字段由下游节点决定，可在画布中右键节点选择
Copy Configuration 获取。类型检查 JSON 值的结构，具体节点的配置字段由消费方约束。
`variables` 为字符串映射，供下游工作流流转使用。
也可单独导入 `JSONUtilityWorkflow`、`JSONUtilityArgument`、`JSONUtilityConfig`、
`JSONUtilityValue` 和 `JSONUtilityVariables`。

预置环境变量类型可从根入口或 `alfred-types/environment` 导入：

```ts
import type { AlfredEnvironment } from 'alfred-types/environment';

const environment = {
  alfred_workflow_cache: '/tmp/example/cache',
  alfred_debug: '1',
  alfred_theme_subtext: '0',
} satisfies AlfredEnvironment;
```

`AlfredEnvironment` 覆盖 [Alfred 官方文档](https://www.alfredapp.com/help/workflows/prepopulated-environment-variables/)
中的 18 个预置变量。字段全部可选，并允许显式赋值 `undefined`，适用于终端运行和测试。
值保持字符串，包括构建号和窗口宽度；`alfred_theme_subtext` 为 `'0' | '1' | '2' | '3'`，
`alfred_debug` 仅在调试面板打开时为 `'1'`，否则不设置。
`alfred_workflow_data` 和 `alfred_workflow_cache` 仅在配置 Bundle ID 后提供，目录需要自行创建；
`alfred_workflow_keyword` 仅 Script Filter 提供。
工作流自定义变量由消费方扩展，Script Filter 输出中的 `ScriptFilterVariables` 仍为任意字符串映射。

需要 `process.env` 补全时，在被项目 tsconfig 包含的 `env.d.ts` 中显式启用：

```ts
import type {} from 'alfred-types/node-env';
```

Node.js 项目需自行配置 `@types/node`。启用后可直接读取预置变量：

```ts
const cacheDir = process.env.alfred_workflow_cache; // string | undefined
const debug = process.env.alfred_debug === '1';
```

该入口通过声明合并扩展 `NodeJS.ProcessEnv`，仅导入普通类型不会启用全局扩展。
全局适配层的 `alfred_debug` 保留 `string | undefined`，兼容终端和测试中的 `'0'` 等值；
其他字段沿用 `AlfredEnvironment` 的类型。类型声明不校验实际环境变量，使用前仍需检查必要配置。
这是纯类型包，请使用上述 `import type`，不要在运行时代码中进行副作用导入。

运行类型检查：

```sh
pnpm --filter alfred-types typecheck
```
