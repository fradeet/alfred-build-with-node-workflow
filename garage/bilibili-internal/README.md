# Bilibili Internal

Node.js >=24。使用已有的 `BI_BILIBILI_COOKIES`，仅通过 `Cookie` 头认证；不发送签名、Authorization、Origin 或 Referer。所有请求附带包名和版本组成的 User-Agent。

`src/schemas.ts` 对关注接口的完整响应建模：主播条目、分页与统计数据、成功响应以及非零业务码的错误响应，并导出相应的推导类型。成功请求按完整模型校验，额外字段允许存在。`never_lived_faces` 在提供的响应中仅出现空数组，暂使用 `unknown[]`，待有非空样本再细化元素结构。完整模型已使用真实接口全部分页验证通过。

```sh
pnpm --filter bilibili-internal build
pnpm --filter bilibili-internal typecheck
pnpm --filter bilibili-internal test
```

运行产物为 `workflow/cli`，依赖已打包，可独立运行：

```sh
./workflow/cli following live --output-format json
./workflow/cli following live --output-format alfred
```

CLI 从环境变量读取 Cookie，不通过命令行传递或打印凭据。Alfred 内由现有 Update Auth Cookies 流程更新配置；独立调用时需将同名变量传入进程。认证失败时手动重新采集，不自动登录。

现有 `info.plist` 的节点及配置保持原样。本次提供 CLI，尚未添加直播列表节点。Script Filter 可使用 `/bin/bash`、argv 模式调用：

```sh
exec ./cli following live --output-format alfred
```

输出项的 `arg` 为直播间 URL，连接到 Open URL 即可打开。`match` 包含主播名、标题和分区，可供 Alfred 本地过滤。失败输出不可操作的反馈并以非零状态退出。

保持 HAR 的 `page_size=9`，根据第一页 `totalPage` 顺序遍历全部页面，按房间 ID 去重，并保留 `live_status === 1`；不假定列表按直播状态排序，不根据 `live_count` 提前结束。每页请求超时 15 秒，不自动重试，不缓存结果。翻页期间状态可能变化，接口不提供一致性快照。

注意：已有浏览器采集脚本使用 `document.cookie`，无法读取 HttpOnly Cookie。当前采集结果是否足以登录需要真实请求验证；缺失认证 Cookie 时，应在 Alfred 的 Cookies 配置中填写浏览器网络请求实际使用的 Cookie（不要提交到仓库）。

2026-12-10 实测：使用 Alfred 已保存的 Cookie 请求该接口，返回业务错误 `-101`。保存值中不包含 `SESSDATA`，因此现有采集结果未能通过认证；这不代表完整 Cookie 认证不可用。未将凭据写入源码或构建产物。构建、类型检查、模拟分页/认证错误测试和 CLI 输出测试已通过；Alfred 内的列表交互尚未验证。
