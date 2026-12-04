# New API Manager

New API 管理员任务日志与产物 CLI 和 Alfred Script Filter。需要 Node.js 24+、pnpm，以及具备相应读取权限的管理员系统访问令牌；Alfred 需要 Powerpack。运行入口使用 `#!/usr/bin/env node`，Node.js 必须位于 Alfred 的 PATH 中。

## 构建

在仓库根目录执行：

```sh
pnpm install
pnpm --filter new-api-manager build
pnpm --filter new-api-manager typecheck
pnpm --filter new-api-manager test
```

运行目录为 `workflow/new-api-manager/workflow/`，包含 `info.plist`、捆绑依赖的可执行 `cli` 和第三方许可证。按仓库现有方式同步此目录到 Alfred；构建不安装工作流，也不重写 `info.plist`。通过 Alfred 导出时选择该运行目录，配置文件 `dev_temp/.env` 位于运行目录外。

## 配置

| 环境变量 | 说明 |
| --- | --- |
| `BASE_URL` | 站点根地址，例如 `https://new-api.example.com`，不包含 `/api` 后缀；支持部署路径前缀 |
| `MANAGE_TOKEN` | 管理员或 Root 的系统访问令牌，可直接填写令牌值，也兼容 `Bearer ` 前缀 |
| `USER_ID` | 可选，仅服务端要求 `New-Api-User` 时填写令牌所属管理员 ID |

在 Alfred 的工作流配置中填写这些值。本地 CLI 可使用环境变量，或通过 `--env-file` 显式读取文件；现有环境变量优先于文件。配置模板见 [.env.example](.env.example)。本地 `.env` 不会自动加载。

系统访问令牌需要 `log:read` 读取管理员任务日志，以及 `usage:read` 读取产物列表。权限不足时，错误提示会指出对应接口需要的范围。

## CLI

以下命令在仓库根目录运行：

```sh
workflow/new-api-manager/workflow/cli \
  --env-file workflow/new-api-manager/dev_temp/.env \
  task list --page 1 --page-size 20 --output-format json

workflow/new-api-manager/workflow/cli \
  --env-file workflow/new-api-manager/dev_temp/.env \
  task list --status FAILURE --page 1 --page-size 20 --output-format alfred

workflow/new-api-manager/workflow/cli task list --help

workflow/new-api-manager/workflow/cli \
  --env-file workflow/new-api-manager/dev_temp/.env \
  task artifacts task_xxx --output-format json

workflow/new-api-manager/workflow/cli \
  --env-file workflow/new-api-manager/dev_temp/.env \
  task artifacts task_xxx --output-format alfred
```

`task list` 支持以下筛选，条件按 AND 组合：

| 参数 | 说明 |
| --- | --- |
| `--output-format json\|alfred` | 默认 `json`，成功时返回 API 响应；`alfred` 返回 Script Filter JSON |
| `--page` / `--page-size` | 默认第 1 页、每页 20 条，条数范围 1–100 |
| `--task-id` | 完整任务 ID，精确匹配；空值表示不筛选 |
| `--status` | 精确匹配，如 `QUEUED`、`IN_PROGRESS`、`SUCCESS`、`FAILURE`；允许新状态 |
| `--platform` / `--action` | 平台或操作类型精确匹配；操作类型可能为空 |
| `--channel-id` | 渠道 ID，正整数 |
| `--start-timestamp` / `--end-timestamp` | 按提交时间筛选，Unix 秒，包含边界；0 表示不限制对应边界 |

结果由服务器按数据库 ID 降序返回。默认仅取第一页，不限制为今天；翻页时再次执行命令。使用 `--debug` 或 `alfred_debug=1` 向 stderr 写入请求方法、路径与 HTTP 状态，不输出凭据或响应体。

所有 API 请求显式携带 `User-Agent: new-api-manager/<version> (Alfred Workflow; fradeet)`，名称与版本从 `package.json` 读取并在构建时打包，运行目录无需附带 `package.json`。更新版本后需重新构建。

请求超时为 10 秒、总预算为 15 秒；网络错误和可重试的 GET 错误最多重试一次。鉴权失败、权限不足及业务失败不会重试。客户端读取并校验实际消费的字段，容忍额外字段、未知状态及空 `action`。

错误退出码为 1。`json` 模式失败时 stdout 为空，错误信息写 stderr；`alfred` 模式另向 stdout 输出一份不可操作的错误反馈 JSON。各级 `--help` 正常退出并输出帮助文本。

`task artifacts <task-id>` 通过 `GET /api/task/{task_id}/artifacts` 查询指定任务的产物，默认 JSON 输出，也支持 `--output-format alfred`。只获取元数据和内容链接，不下载媒体。视频、音频、图片和文件在产物列表中分别展示；同时支持旧视频和旧音乐的兼容结果。没有产物时显示不可操作的提示。

## Alfred

除非特别指定，Alfred 中的界面文案、配置说明、状态标签和错误提示均使用英文；用户名、失败原因等服务端内容保留原文。

输入 `natask` 查看最近 20 条任务；输入 `natask task_xxx` 按完整任务 ID 查询。这是服务端精确搜索，不支持对任务列表的本地模糊过滤。

每条结果的标题依次显示状态 emoji、耗时、插件名和用户名，例如 `🟢 2m 5s · plugin-name · username`。🔴 表示失败，🟢 表示成功，🟡 表示其他状态。模型优先取 `properties.origin_model_name`，缺失或为空时取 `properties.upstream_model_name`，均无值时显示 `Unknown model`。耗时从提交开始，包含排队时间：已完成任务计算到完成时间，未完成任务计算到本次获取列表的时间；时间缺失或异常时显示 `—`。副标题依次显示提交时间、模型名称和非空失败原因。插件名取自 `admin_info.task_plugin.name`，缺失或为空时显示 `Unknown plugin`。Command-L 查看状态、进度、模型、插件、渠道、耗时等任务信息和完整失败原因。时间按运行环境的本地时区显示。空结果与错误提示不能执行。

任务列表回车进入所选任务的产物列表，再回车在浏览器中打开产物；Command-Y 可预览所选产物。任务列表中使用 Command-Return 复制完整任务 ID，或用 Command-C 复制。产物仅在选中任务后查询，不批量预取整页任务的产物。

Script Filter 使用 `/bin/bash` 和 argv 传参，命令如下：

```sh
exec ./cli task list --page 1 --page-size 20 --output-format alfred --task-id "${1:-}"
```

任务列表节点只通过 `arg` 输出任务 ID 字符串，下游产物 Script Filter 使用 `/bin/bash` 接收该 ID 并显式调用 CLI：

```sh
exec ./cli task artifacts "${1:-}" --output-format alfred
```

该节点以 argv 模式接收单个 ID，不依赖 Script Filter 之间传递完整命令参数数组。产物节点将 `content_url` 传给 Open URL 节点，完整保留签名查询参数。带签名的产物链接不写入诊断日志或文件缓存。

列表不缓存、不自动轮询；重新触发关键词可获取新状态。Script Filter 保留服务器排序，关闭 Alfred 本地过滤和排序学习。节点只查询、预览或打开结果，不会提交或修改任务。

## 接口依据与验证

接口定义见 [new-api-openapi.json](new-api-openapi.json)，使用 OpenAPI 3.1 与 JSON Schema 2020-12，包含任务列表和产物列表接口。此前已实测 `GET /api/task?p=1&page_size=1`，仅 Bearer 令牌即可鉴权成功。CLI 同样使用无末尾斜杠的 `/api/task`。补充 `usage:read` 后，成功任务的产物接口返回 HTTP 200，包含 1 个 `video/mp4` 视频产物；未下载媒体。

自动测试覆盖 API 查询参数与鉴权、异常响应、空结果、输入校验、模拟重试、产物权限提示、旧结果和链接格式。Alfred 界面、Quick Look、浏览器与系统剪贴板行为仍需在 Alfred 内确认。

2026-12-03：构建、TypeScript 检查、plist 语法检查及 7 项自动测试通过。新构建的 CLI 已使用现有本地配置读取真实接口的第 1 页、每页 1 条，成功生成包含任务 ID 的 Alfred JSON，stdout 无额外诊断输出。

接入产物后，9 项自动测试、类型检查、plist 与 OpenAPI JSON 引用检查通过。已通过任务列表选中记录查询产物，成功获取 1 个视频产物的打开及预览链接；未启动浏览器或下载视频。Script Filter 间的传参已改为单个任务 ID，自动测试按此契约执行 plist 中的实际命令，并覆盖含空格、引号的 ID。
