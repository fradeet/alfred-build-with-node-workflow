# Brain Outsourcing：TypeScript 示例

[Brain Outsourcing](https://alfred.app/workflows/alfredapp/brain-outsourcing/) 的 TypeScript 版本。保留原始聊天界面、关键词、快捷键、配置变量、聊天历史格式和回收站删除操作。

## 构建与验证

开发和运行环境均需要 Node.js >=24，使用仓库指定的 pnpm。在仓库根目录执行：

```sh
pnpm install
pnpm --filter example-brain-outsourcing build
pnpm --filter example-brain-outsourcing test
```

构建先执行严格类型检查，再生成 UI JSON，并用 esbuild 将 Commander CLI 及依赖打包为可执行的 `cli.mjs`。测试通过本地 HTTP 模拟接口验证，不需要真实账户；运行测试的环境需要允许监听 `127.0.0.1`。

`feedback.ts` 使用 `defineActions<StateOf<typeof ui>>()`，从实际界面定义检查反馈目标和组件更新属性；helper 原样返回命令对象。异步流的运行时状态仍由现有会话管理逻辑负责。

```text
original/                        # 保留的原始示例，构建不依赖此目录
src/
  ui.ts                          # AlfredUI 窗口、变量、动作与 pulse
  components/chat-list.ts        # DataView 聊天列表与按钮
  cli.ts                         # Commander 命令与 JSON Actions 输出
  history.ts                     # 历史校验、原子写入及 Markdown
  feedback.ts                    # 开始与结束请求时的界面状态
  stream.ts                      # 后台 curl、SSE 解析与停止处理
scripts/build.ts
tests/workflow.test.ts
workflow/                        # 完整 Alfred 运行目录
  info.plist                     # Alfred 维护；构建不会覆盖
  icon.png
  images/about/
  LICENSE
  THIRD_PARTY_LICENSES.txt
  chatwindow.alfredui/            # 构建产物，已忽略
    ui.json
    scripts/cli.mjs
```

界面使用 workspace 内的 `alfred-ui-types` 做静态检查，脚本返回 `JSONActions`，不是 Script Filter JSON。生成的运行目录不依赖源码或仓库的 `node_modules`。

## 在 Alfred 中使用

沿用仓库现有同步方式，将构建后的 `workflow/` 作为工作流运行目录。使用支持 UI Toolkit 的 Alfred / Powerpack，通过默认关键词 `chat` 或配置的快捷键打开聊天窗口。构建不会自动安装，也不会覆盖 `info.plist` 中的使用说明；安装包可由 Alfred 导出。

在 Alfred 的 Workflow Configuration 中设置：

| 变量 | 用途 |
| --- | --- |
| `api_endpoint` | HTTP(S) Chat Completions 完整地址 |
| `api_key` | API 密钥；为空时使用 `dummy-key` |
| `model_id` | 接口所需的模型标识 |
| `max_context` | 本次请求最多发送的消息数，默认 24，包含当前问题 |
| `timeout_seconds` | 连接与响应停滞超时，默认 10 秒 |
| `chat_keyword`、`launch_external` | 沿用原始关键词和窗口配置 |

CLI 通过 `#!/usr/bin/env node` 启动，需要 Alfred 的 PATH 能找到 Node.js；不依赖 shell 初始化或版本管理器自动加载。后台请求使用 macOS 的 `/usr/bin/curl`。

## 运行逻辑

UI 的提交动作调用 `chat submit <file> <prompt>`。有效输入先保存用户消息，再启动独立后台进程并追加问题；紧随其后的 JSON 动作通过 `submission_followup` 单独追加回答占位符，使后续 `replacelast` 只替换回答。空白输入只提示声音，提交前失败时追加错误提示并保留输入；这两种情况都会将后续动作重置为空，避免追加遗留占位符。后台进程通过 stdin 接收请求配置，调用 curl；密钥和请求内容不出现在进程参数或缓存配置中。

每次请求分配独立 UUID，在 `alfred_workflow_cache/streams/<id>/` 保存流文本、进程状态和 curl 退出状态。聊天记录仍是 `alfred_workflow_data` 下的消息 JSON 数组，可读取原始历史。缓存含响应文本，应按个人聊天数据管理；当前版本保留请求缓存，直至清理 Alfred 工作流缓存。

`pulse` 每 0.1 秒以 delay 模式调用 `chat poll <file> <stream-id>`，只解析完整 SSE 事件。完成、停止、停滞、接口错误和连接失败都会停止 pulse 并恢复按钮；已有部分回答会写入历史。已完成请求的重复 pulse 不重复追加历史。

原来的 JXA 脚本收敛为以下公开命令，均通过 stdout 返回一份 JSON Actions，诊断写入 stderr，失败使用非零退出码：

```sh
./workflow/chatwindow.alfredui/scripts/cli.mjs chat list
./workflow/chatwindow.alfredui/scripts/cli.mjs chat load '<聊天文件>'
./workflow/chatwindow.alfredui/scripts/cli.mjs chat copy '<聊天文件>'
./workflow/chatwindow.alfredui/scripts/cli.mjs chat submit -- '' '新问题'
./workflow/chatwindow.alfredui/scripts/cli.mjs chat poll '<聊天文件>' '<stream-id>'
```

损坏的历史文件会被列表跳过；没有 assistant 消息时复制变量被清空。自动测试覆盖隔离运行目录、最小 PATH、实际 UI 命令绑定、上下文截断、完整与不完整响应、停止、超时、API 错误和连接断开。真实服务及 Alfred 内的窗口交互仍需手动验证。
