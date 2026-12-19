# Bangumi Search

使用 Alfred UI Toolkit 在 Bangumi.tv 搜索动画条目。左侧为常驻搜索栏与搜索按钮，搜索后在下方显示结果列表（搜索前显示「从上方开始搜索 🔍」占位提示）；点击候选结果后，右侧加载该条目页面 `https://bangumi.tv/subject/<id>`，顶部的「用浏览器打开」按钮与网页一同显示，可在系统默认浏览器中打开当前页面。重新搜索不影响右侧已打开的页面。

界面由 TypeScript 定义，通过 workspace 包 [`alfred-ui-types`](../../package/alfred-ui-types/) 做静态检查并构建为 `.alfredui/ui.json`；搜索逻辑是打包后的 Node.js CLI，stdout 输出 JSON Actions。数据来自 Bangumi 开放 API 的 `POST /v0/search/subjects`（`filter.type` 限定为动画），匿名可用，单页最多 20 条。

## 构建与验证

开发环境需要 Node.js >=24 和仓库指定版本的 pnpm。在仓库根目录执行：

```sh
pnpm install
pnpm --filter bangumi-search build
pnpm --filter bangumi-search test
```

`build` 先执行严格类型检查，再用 esbuild 把 Commander CLI 及依赖打包为可执行的 `scripts/cli.mjs`，并序列化 `ui.json`。测试通过本地模拟接口验证，不需要访问真实服务。

```text
src/
  ui.ts                          # SchemaAlfredUI 窗口入口
  components/search-bar.ts       # 搜索栏：输入框回车与按钮共用同一组动作
  components/results-area.ts     # 占位提示与结果 dataview 的叠放
  components/detail-panel.ts     # 初始空槽位与详情面板（按钮 + webkitview）
  responses.ts                   # 各状态的 JSONActions 组装
  config.ts                      # 可选 BANGUMI_API_ENDPOINT 与 alfred_debug
  api/                           # ky 客户端、zod 校验、搜索调用
  cli.ts                         # Commander 入口
scripts/build.ts
tests/workflow.test.ts
workflow/
  bangumi-search.alfredui/       # 构建产物，已忽略
    ui.json
    scripts/cli.mjs
  THIRD_PARTY_LICENSES.txt       # 构建时生成
```

CLI 公开两个命令，均输出一份 JSON Actions，诊断写 stderr，失败使用非零退出码：

```sh
./workflow/bangumi-search.alfredui/scripts/cli.mjs search -- 'CLANNAD'
./workflow/bangumi-search.alfredui/scripts/cli.mjs open 12
```

## 在 Alfred 中使用

本工作流不生成 `info.plist`；请在 Alfred 中新建工作流并自行维护：

1. 在 Alfred Preferences 新建空白工作流，名称与描述自定。
2. 把构建产物目录 `workflow/bangumi-search.alfredui/`（以及可选的 `THIRD_PARTY_LICENSES.txt`）复制到该工作流的目录中。
3. 添加一个 **Alfred UI** 对象，路径指向 `bangumi-search.alfredui`。
4. 添加一个 Keyword 输入（推荐关键词 `bgm`，无参数）连接到该 Alfred UI 对象。

运行环境需要支持 UI Toolkit 的 Alfred / Powerpack。CLI 通过 `#!/usr/bin/env node` 启动，需要 Alfred 的 PATH 能找到 Node.js >=24，不依赖 shell 初始化或版本管理器自动加载。

`BANGUMI_API_ENDPOINT` 可把接口指向其他地址（默认 `https://api.bgm.tv`），主要用于本地测试；Alfred 调试器开启时 CLI 会在 stderr 输出请求诊断。CLI 以 `NODE_USE_ENV_PROXY=1` 运行（默认开启），在 Workflow Configuration 中设置 `HTTPS_PROXY` 即可让请求走本地代理（如 `http://localhost:10809`）；不设置则直连。
