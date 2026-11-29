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

运行类型检查：

```sh
pnpm --filter alfred-types typecheck
```
