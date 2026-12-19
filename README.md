# alfred-build-with-node-workflow

使用 pnpm 管理的 monorepo。

## 目录结构

```text
.
├── package/              # Node.js 包的分组目录
├── workflow/             # 正式维护的 Alfred workflow（目前为 kikoeru）
├── garage/               # 随手编写、实验性质的 Alfred workflow
├── package.json          # 根项目配置
├── pnpm-workspace.yaml   # Workspace 配置
└── pnpm-lock.yaml        # 统一依赖锁文件
```

`package/*`、`workflow/*` 和 `garage/*` 下的每个直接子目录是独立 workspace，分别维护自己的 `package.json`。这三个分组目录本身不作为 workspace。

已有包：

- [`alfred-types`](package/alfred-types)：Alfred Script Filter JSON 的 TypeScript 类型定义。
- [`alfred-ui-types`](package/alfred-ui-types)：Alfred UI Toolkit 的独立类型包，覆盖界面配置、组件、事件与 JSON Actions，并提供 `defineUI()` 编译期检查。

已有工作流：

- [`jtokener-manager`](garage/jtokener-manager)：按日期区间查看 JT、MYU、ME 三个渠道的消费、退款／冲正与人民币净支出，支持选择渠道导入 CSV，使用 Alfred 原生 UI 和 Kysely / PostgreSQL。
- [`new-api-manager`](garage/new-api-manager)：New API 管理员任务日志与产物 CLI、Script Filter，支持分页筛选、查看产物和复制任务 ID。
- [`kikoeru`](workflow/kikoeru)：Kikoeru 收藏列表与 DLsite 跳转，使用 Commander.js、ky 和 Zod。
- [`example-sf-browsers`](garage/example-sf-browsers)：使用 TypeScript 和 `alfred-ui-types` 定义 SF Symbols Browser 界面，构建为工作流内的 `.alfredui` 配置与资源。
- [`example-brain-outsourcing`](garage/example-brain-outsourcing)：使用 TypeScript 定义聊天界面，以 Node.js CLI 和后台 curl 实现流式对话与历史记录。

- [`example-try-alfred-ui`](garage/example-try-alfred-ui)：使用 TypeScript 定义 JSON 编辑与预览界面，并构建独立 JXA 脚本，保留原生剪贴板和宽松 JSON 解析。

- [`bangumi-search`](garage/bangumi-search)：Bangumi.tv 动画搜索的 Alfred UI 窗口，TypeScript 界面加 Node.js CLI 调用开放 API，点击结果在右侧打开条目页。

## 开始使用

安装 Node.js 和 pnpm（版本见根目录 `package.json` 的 `packageManager`），在仓库根目录执行：

```sh
pnpm install
```

为指定 workspace 添加依赖：

```sh
pnpm --filter <workspace-name> add <dependency>
```

为根项目添加共享开发依赖：

```sh
pnpm add -Dw <dependency>
```

后续在各 workspace 的 `package.json` 中添加脚本，通过 `pnpm --filter <workspace-name> <script>` 运行。
