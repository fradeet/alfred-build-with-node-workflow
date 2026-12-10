# Bilibili Internal

Node.js >=24。使用已有的 `BI_BILIBILI_COOKIES`，仅通过 `Cookie` 头认证；不发送签名、Authorization、Origin 或 Referer。API 和公开头像请求共用包含包名和版本的 User-Agent，头像请求不携带 Cookie。

`src/schemas.ts` 对关注接口的完整响应建模：主播条目、分页与统计数据、成功响应以及非零业务码的错误响应，并导出相应的推导类型。成功请求按完整模型校验，额外字段允许存在。`never_lived_faces` 在提供的响应中仅出现空数组，暂使用 `unknown[]`，待有非空样本再细化元素结构。完整模型已使用真实接口全部分页验证通过。

```sh
pnpm --filter bilibili-internal build
pnpm --filter bilibili-internal typecheck
pnpm --filter bilibili-internal test
# 可选：使用临时守护进程及本地图片服务验证真实 pueue，不操作用户已有队列
pnpm --filter bilibili-internal test:pueue
```

运行产物为 `workflow/cli`，依赖已打包，可独立运行：

```sh
./workflow/cli following live --output-format json
./workflow/cli following live --output-format alfred
./workflow/cli following live --page 2 --page-size 20 --output-format alfred
# 独立运行可显式指定缓存位置
./workflow/cli following live --output-format alfred --cache-dir /tmp/bilibili-cache
```

CLI 从环境变量读取 Cookie，不通过命令行传递或打印凭据。Alfred 内由现有 Update Auth Cookies 流程更新配置；独立调用时需将同名变量传入进程。认证失败时手动重新采集，不自动登录。

现有直播列表 Script Filter 使用 `/bin/bash`、argv 模式调用：

```sh
exec ./cli following live --page "${BI_LIVE_PAGE:-1}" --page-size "${BI_LIVE_PER_PAGE:-9}" --output-format alfred
```

输出项的 `arg` 为直播间 URL，连接到 Open URL 即可打开。`match` 包含主播名、标题和分区，可供 Alfred 本地过滤。失败输出不可操作的反馈并以非零状态退出。

默认只请求第 1 页、每页 9 条，不再自动翻页。`--page` 和 `--page-size` 接受正安全整数，分别传入接口的 `page` 和 `page_size`。Alfred Workflow Configuration 的 `Live Page`（`BI_LIVE_PAGE`，默认 1）和已有 `Live Page Items`（`BI_LIVE_PER_PAGE`，默认 9）分别控制这两个参数。每次实际获取只发出一次 API 请求；超时 15 秒，不自动重试。

结果按房间 ID 去重，并仅保留当前页中 `live_status === 1` 的房间，所以显示数量可能少于请求的分页大小。页内没有开播对象时显示当前页为空，不代表整个关注列表无人开播。JSON 输出仍为该页筛选后的房间数组，输出格式保持不变。

Alfred 输出模式缓存当前页直播列表 60 秒，避免 `rerun` 重复请求；JSON 输出模式继续实时请求指定页，不触发头像下载。快照按 Cookie 的 SHA-256 哈希、页码和分页大小隔离，缓存文件不保存 Cookie；文件权限为 `0600`。缓存损坏或过期时重新获取，API 错误不缓存。旧的全量列表 `snapshot.json` 不再读取，避免混入单页结果。

头像优先复用本地文件。pueue 为可选依赖：前台发现尚未提交的头像时，只进行一次只读可用性检查并写入批次文件，输出 Alfred JSON 后启动独立的 `avatar dispatch` 进程，再结束前台 CLI。后台进程不继承前台标准流，Alfred 无需等待其建组或提交批次。轮询中已有任务未过期或批次正在提交时，只读取本地缓存和状态，不再调用 pueue。

后台进程自动创建专用组 `bilibili-internal-avatars`，新建组默认同时执行 1 个批次；已有组的并发设置和暂停状态保持原样。每批缺失头像只提交一个 pueue 任务，调用同一份打包 CLI 的 `avatar download-batch` 子命令。在该任务的同一个 Node.js 进程内，以 3 路并发下载所有头像，复用进程和 HTTP 连接池，不再逐张启动进程。每张图片仍独立落盘，失败不会中止其他头像；任务日志输出成功数/总数，有失败时任务以非零状态结束。不传递 Cookie 或宿主凭据。

批次提交成功后，清单文件保留到下载任务执行完毕，支持 pueue 暂停或延迟执行。单张头像的任务记录仍用于去重和失败冷却，但不再代表单独的 pueue 任务。旧 `avatar download` 命令保留，兼容已有的单张头像任务。首次检查发现 pueue 缺失或守护进程不可达时，仍按 3 路同步下载并等待结束后返回列表。若返回列表后入队失败，则由调度进程直接下载整个批次，通过 `rerun` 更新图标。不自动启动用户的守护进程。

后台模式先返回列表，已下载的头像通过本地 `icon.path` 展示，其余使用默认图标。有未完成任务时输出 `rerun: 0.5`，最长刷新 30 秒；全部完成或失败时停止刷新。头像全部就绪后，Alfred 列表结果缓存 60 秒；仍在下载或存在缺失头像时不缓存结果。`BI_AVATAR_POLL_STARTED_AT` 是通过 Script Filter 输出变量传递的内部轮询起点，不是用户配置项。条目 UID 和顺序保持稳定。队列暂停或任务被外部删除时，也会在刷新时限后停止轮询；下载仍可在后台继续，下次打开列表时复用结果。

缓存根目录按 `--cache-dir`、`alfred_workflow_cache`、系统临时目录下的 `bilibili-internal` 的顺序选择：

```text
<cache>/
├── following/<Cookie哈希>/page-<页码>-size-<分页大小>.json
└── avatars/
    ├── images/<uid>-<头像URL哈希>.image
    ├── jobs/<uid>-<头像URL哈希>.json
    └── dispatch/<批次哈希>.json
```

图片保留原始 JPEG、PNG、GIF 或 WebP 数据，使用 `.image` 后缀。每次下载超时 10 秒，最多尝试两次，文件大小上限 2 MiB，并筛查图片文件头。写入使用临时文件和原子替换；跨进程锁防止重复下载。失败冷却 5 分钟，未完成任务记录在 2 分钟后允许重新调度。头像地址变化时产生新缓存键；缓存可直接清理，后续会重建。单个头像失败只影响该图标，不影响直播列表和打开直播间。

已有浏览器采集脚本使用 `document.cookie`，无法读取 HttpOnly Cookie。若采集结果缺少 `SESSDATA` 并返回 `-101`，在 Alfred 的 Cookies 配置中填写浏览器实际请求使用的完整 Cookie；不要提交到仓库。此前已使用完整 Cookie 验证接口认证成功。

验证覆盖缓存复用和失效、账户隔离、批次内并发上限、跨进程去重、部分图标加载、失败冷却和刷新时限。另用受控队列阻止提交完成，确认前台 CLI 仍能返回 JSON 并关闭 stdout，再允许后台提交继续。可选的真实 pueue 集成测试从独立打包 CLI 启动，确认多个头像仅产生 1 个批量任务，并验证带空格和引号的路径、渐进加载、缺少 pueue 及守护进程不可达时的同步回退；实际 Alfred 界面交互仍需手动验证。

此前已使用完整 Cookie 验证真实接口认证和头像下载。后台渐进加载已通过隔离的真实 pueue 队列验证；单页请求测试确认即使响应报告多页，也不会继续请求其他页。
