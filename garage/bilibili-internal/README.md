# Bilibili Internal

领域术语见本项目的 [GLOSSARY.md](GLOSSARY.md)。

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

Alfred 输出模式使用本次加载的随机缓存键，而不是 60 秒的 CLI 数据有效期。首次执行没有 `BI_LIST_CACHE_KEY` 时，始终请求指定页 API，写入快照，并在 Script Filter 的 `variables.BI_LIST_CACHE_KEY` 中返回随机 UUID。Alfred 将该变量传给后续 `rerun`，CLI 持键读取同一份快照，不根据快照年龄决定是否复用。不携带键的新一轮 CLI 加载会重新请求，即使刚刚获取过相同页面。JSON 输出模式保持实时请求，不使用或输出这个键，也不触发头像下载。

缓存键绑定 Cookie 的 SHA-256 哈希、页码和分页大小，只在 CLI 与 Alfred 之间传递，不发送给 Bilibili API。键无效、快照缺失/损坏、账户或分页不匹配时重新获取并生成新键，同时重新开始头像轮询计时。API 错误不缓存，并清空输出中的缓存键和轮询起点。快照文件权限为 `0600`，不保存 Cookie；写入失败时仍返回列表，但不启用 `rerun`，避免反复请求 API。旧的全量或按时间复用的列表文件不再读取。

磁盘回收与复用规则分开：新建快照时，同一账户及分页目录最多每小时执行一次清理，删除文件修改时间超过 24 小时的快照。持键读取本身没有 60 秒过期判断；文件若已被清理，按缓存缺失处理。

头像加载轮次以列表缓存键为边界。首次初始化只对当前页的头像做文件元数据检查：普通文件、非空、大小不超过 2 MiB 即可复用，不读取图片内容；文件缺失时，再读取该 UID 的任务记录判断等待、失败冷却或首次调度。头像身份只使用 UID，同一 UID 的头像 URL 变化不会触发刷新；需要更新时清除对应图片缓存。

pueue 为可选依赖：首次发现尚未提交的头像时，只进行一次只读可用性检查并写入批次文件，输出 Alfred JSON 后启动独立的 `avatar dispatch` 进程，再结束前台 CLI。后台进程不继承前台标准流，Alfred 无需等待其建组或提交批次。

后台进程自动创建专用组 `bilibili-internal-avatars`，新建组默认同时执行 1 个批次；已有组的并发设置和暂停状态保持原样。每批缺失头像只提交一个 pueue 任务，调用同一份打包 CLI 的 `avatar download-batch` 子命令。在该任务的同一个 Node.js 进程内，以 3 路并发下载所有头像，复用进程和 HTTP 连接池，不再逐张启动进程。每张图片仍独立落盘，失败不会中止其他头像；任务日志输出成功数/总数，有失败时任务以非零状态结束。不传递 Cookie 或宿主凭据。

批次提交成功后，清单文件保留到下载任务执行完毕，支持 pueue 暂停或延迟执行。单张头像的任务记录仍用于去重和失败冷却，但不代表单独的 pueue 任务；`avatar download <uid>` 仍可下载单张头像。首次检查发现 pueue 缺失或守护进程不可达时，按 3 路同步下载并等待结束后返回列表。若返回列表后入队失败，则由调度进程直接下载整个批次，通过 `rerun` 更新图标。不自动启动用户的守护进程。

后台模式先返回列表，已有头像通过 `icon.path` 展示，其余使用默认图标。`BI_AVATAR_STATE` 以 JSON 字符串经 Script Filter 变量传回下一次执行：

```json
{
  "listCacheKey": "本轮列表快照 UUID",
  "pending": ["433351"],
  "failed": []
}
```

每次 `rerun` 只读取 `pending` 对应的任务记录。记录成功时做一次文件元数据确认，有有效文件才移出 `pending`；明确失败则移入 `failed`。记录缺失、损坏或 UID 不匹配时继续等待，不重复入队。当前页中既不属于 `pending` 也不属于 `failed` 的头像隐含为已完成，直接按 UID 推导路径，后续不再访问其文件或任务记录；中途删除已完成图片不会在本轮重新检测，新轮次初始化时处理。

变量 JSON 损坏、缓存键不匹配、UID 超出当前页、重复或同时出现在两个集合时，重建图片状态。列表快照仍有效则不重新请求 API，沿用原刷新起点；继续中的轮次不会因此再次提交任务。列表缓存键改变才开始新的头像加载轮次。

有未完成头像且快照已成功保存时输出 `rerun: 0.5`，最长刷新 30 秒。`pending` 为空时结束；超时则保留未完成状态但停止自动刷新，不将其误记为失败，也不取消后台下载。头像全部就绪后，Alfred 最终结果仍缓存 60 秒；有缺失头像时不缓存结果。`BI_LIST_CACHE_KEY`、`BI_AVATAR_STATE`、`BI_AVATAR_POLL_STARTED_AT` 都是内部输出变量，不是用户配置项。条目 UID 和顺序保持稳定。

缓存根目录按 `--cache-dir`、`alfred_workflow_cache`、系统临时目录下的 `bilibili-internal` 的顺序选择：

```text
<cache>/
├── following/<Cookie哈希>/page-<页码>-size-<分页大小>/<缓存键UUID>.json
└── avatars/
    ├── images/<uid>.image
    ├── jobs/<uid>.json
    └── dispatch/<批次哈希>.json
```

下载保留原始响应数据，使用 `.image` 后缀；不嗅探格式、不校验文件头或解码图片。每次下载超时 10 秒，最多尝试两次，要求 HTTP 成功、响应非空且实际数据不超过 2 MiB。写入使用临时文件和原子替换；跨进程锁防止重复下载。失败冷却 5 分钟，新轮次初始化时可重新调度超过 2 分钟的未完成记录；本轮 `rerun` 不因任务记录过期而再次调度。旧的 UID 加 URL 哈希的头像缓存与任务标识不再使用，按需下载为 UID 缓存。单个头像失败只影响该图标，不影响直播列表和打开直播间。

已有浏览器采集脚本使用 `document.cookie`，无法读取 HttpOnly Cookie。若采集结果缺少 `SESSDATA` 并返回 `-101`，在 Alfred 的 Cookies 配置中填写浏览器实际请求使用的完整 Cookie；不要提交到仓库。此前已使用完整 Cookie 验证接口认证成功。

验证覆盖首次加载与持键复用、UID 缓存复用、`pending` 逐步收缩、已完成头像不再访问、旧完成记录而文件缺失、明确失败、缺失/损坏记录继续等待，以及状态损坏重建但不重新入队或重置期限。还覆盖缓存键传递、账户/分页隔离、磁盘回收、批次内并发上限、跨进程去重和前台先于入队结束返回。可选的真实 pueue 集成测试从独立打包 CLI 启动，确认多个头像仅产生 1 个批量任务，并验证持键渐进加载、URL 变化仍复用 UID 缓存、带空格和引号的路径、缺少 pueue 及守护进程不可达时的同步回退；实际 Alfred 界面交互仍需手动验证。

此前已使用完整 Cookie 验证真实接口认证和头像下载。后台渐进加载已通过隔离的真实 pueue 队列验证；单页请求测试确认即使响应报告多页，也不会继续请求其他页。
