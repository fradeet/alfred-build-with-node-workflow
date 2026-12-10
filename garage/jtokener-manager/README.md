# Jtokener Manager

使用 Alfred 原生 UI 按日期区间查看 **JT 净收入、MYU / ME 上游净成本和毛利**。导入的上游账单全部来自 JT 调用。JT 的多个渠道名称可以手动归属到同一个上游，成本按上游汇总一次。

需要 Node.js 24+、支持 Alfred UI Toolkit 的 Alfred / Powerpack，以及 PostgreSQL 账单数据库。Node.js 必须在 Alfred 的 PATH 中；运行时不依赖 pnpm、psql 或仓库的 node_modules。

## 构建和测试

在仓库根目录运行：

```sh
pnpm install
pnpm --filter jtokener-manager build
pnpm --filter jtokener-manager test
pnpm --filter jtokener-manager test:integration
```

集成测试需要 PATH 中有 `initdb` 和 `pg_ctl`，使用独立临时 PostgreSQL 实例与合成账单，不读取项目 `.env`，不连接真实账单数据库。

构建产物为 `garage/jtokener-manager.alfredui/`，包含 `ui.json`、打包依赖的可执行 `scripts/cli.mjs` 和 `scripts/ui.mjs`。依赖许可证位于 `workflow/THIRD_PARTY_LICENSES.txt`。构建不会重写 Alfred 编辑器维护的 `info.plist`；不复制 `.env`、凭据或渠道映射数据。

## 在 Alfred 中使用

按仓库现有方式同步 `workflow/` 运行目录，在 **Workflow Configuration** 中填写：

| 配置项 | 变量 | 说明 |
| --- | --- | --- |
| Database IP:Port | `JTM_DB_ENDPOINT` | 必填，例如 `127.0.0.1:5432`，不含协议或数据库路径 |
| Database Username | `JTM_DB_USERNAME` | 必填 |
| Database Password | `JTM_DB_PASSWORD` | 可留空 |
| Database Name | `JTM_DB_NAME` | 数据库名称；运行时留空默认 `billing_token` |
| Mapping file | `JTM_MAPPING_FILE` | 可留空，默认按数据库保存在 Alfred workflow data 目录；也可填绝对 JSON 文件路径 |

配置项在 `info.plist` 的 `userconfigurationconfig` 中定义，UI 导入配置并传给脚本。无需手动添加环境变量或编辑 `.env`。Keyword **`jyb`** 打开独立窗口；更新构建后重新打开窗口加载新 UI。

打开后查询今天；支持 `YYYY-MM-DD`、Today、Yesterday、Last 7 days、This month，回车或 `⌘R` 查询。时间按 Asia/Shanghai 解释，包含结束日全部记录。

顶部展示 JT 净收入、已导入净成本及整体毛利。表格分别展示 MYU、ME 和未映射 JT 渠道；查询控件左对齐，使用快捷日期时高亮当前选项。表格采用紧凑行距和分隔线；悬停上游记录说明可查看对应的 JT 渠道名称。零笔记录显示 No records，与有记录但金额为零的 ¥0.00 区分。所有金额先精确计算，最终展示时四舍五入为两位，悬停金额可查看原始精度。

底部 **Manage mappings…**、**Import data…**、**Calculation details** 切换同一管理面板，点击 **Done** 收起。面板保留当前选择和操作反馈；积分换算及部分毛利口径放在 Calculation details 中。没有账单记录时，整体毛利显示 —。

## 渠道映射

1. 导入 JT CSV 后，点击 **Manage mappings…**（或未映射提示旁的 **Resolve mappings…**），在 **JT channel mappings** 下拉框选择渠道。菜单优先展示未映射渠道，显示当前归属及全部日期的记录数。
2. 点击 **Assign to MYU** 或 **Assign to ME** 保存归属；多个 JT 渠道可以指定到同一上游。
3. 点击 **Unmap** 撤销所选渠道的归属。保存后刷新当前日期区间。

按渠道开头的 `#数字` 提取 ID（数字后需为空白或字符串结尾），例如 `#9 To 文本模型` 的 ID 为字符串 `"9"`。同一 ID 的不同名称使用同一上游映射，列表合并记录数并显示最近出现的名称；不同 ID 即使名称相同也独立映射。前导零会归一化。无法提取 ID 的历史渠道仍按完整字符串精确匹配，缺失名称与空名称分别处理。列表来自全部已导入日期的消费／退款记录，已保存但暂时没有账单的渠道也保留。

数据库 `jt_billing.channel` 和 CSV 导入保留原始文本；查询时提取 ID，无需改表或重新导入。JSON 报告的 `jtChannels` 增加 `channelId: string | null`。本地映射沿用 version 1 格式，`channel` 保存规范化标识（例如 `"#9"`），不再包含该 ID 后的名称。旧的完整名称映射读取时自动按 ID 合并，下次保存时写入规范化标识；同一 ID 的旧映射若指向不同上游，会报错并要求先修正映射文件，不会自动覆盖。

映射作为独立业务数据保存，不改写账单。默认文件位于 `alfred_workflow_data/channel-mappings-<database hash>.json`，数据库服务器、端口或库名不同时隔离；用户名和密码变化不影响原有映射。指定自定义文件后，所有使用该路径的数据库共享映射，切换数据库时应选择对应文件。

保存采用排他锁与临时文件原子替换，文件权限为 0600；损坏、版本不支持或重复名称的映射文件会报错，不会自动清空后覆盖。进程异常退出遗留 `.lock` 目录时，确认没有其他保存操作后可删除该目录并重试。

映射修改对全部历史日期生效；带 ID 的渠道改名无需重新指定。若同一 ID 在不同时间被复用于不同上游，当前版本无法按时间区分。没有 ID 的渠道改名仍需重新指定。

## 统计口径

| 账单来源 | 角色 | 净额计算 |
| --- | --- | --- |
| JT | 对外计费收入 | `type='消耗'` 的 `cost` 减去 `type='退款'` 的正数 `cost`；排除充值等记录 |
| MYU | 上游成本 | 仅 `type='消费'` 的 `quota`，保留负数冲正；排除系统赠送 |
| ME | 上游成本 | 所有状态的 `total_cost` 积分先汇总再乘 `0.0099`；`REFUNDED` 仅统计笔数，不调整金额 |

每个上游的毛利 = 映射到该上游的 JT 净收入 − 该上游全部已导入净成本。一个上游对应多个 JT 渠道时，成本只计一次；不按渠道数量或调用次数分摊成本。

**当前区间存在未映射 JT 记录时，整体毛利显示 —，卡片辅助说明展示已映射毛利及 Partial，卡片下方提示未映射数量、收入和 Resolve mappings… 入口；未映射行成本、毛利均为 —。** 已映射毛利仍显示，含全部上游成本而只含已归属收入，因此属于部分结果；即使未映射收入净额为零，也需完成映射。历史其他日期的未映射渠道不会影响当前区间的完整性。

账单缺失无法仅凭零条记录自动判断；请导入覆盖相同日期的 JT、MYU 和 ME 导出后再对账。该统计为同一账单日期区间的聚合，不是请求级配对；平台记账延迟可能导致跨日差额。三张表时间列按 Asia/Shanghai 的 `timestamp without time zone` 处理。

数据库使用 NUMERIC 汇总，Node.js 使用十进制整数运算计算差额，不经过浮点数。查询和全日期渠道发现共享只读 repeatable-read 快照，不缓存、不轮询。连接超时 5 秒、单条语句超时 10 秒。查询账户只需数据库连接、public schema USAGE 以及三张表 SELECT 权限；映射保存在本地，不需要数据库 DDL 或 UPDATE 权限。

## CSV 导入

1. 点击 **Import data…**，在 **CSV source** 中选择 JT revenue、MYU cost 或 ME cost。
2. 点击 **Import CSV…** 选择对应 CSV，再点击原生文件对话框中的 Import。
3. 完成后显示新增与跳过数量，并刷新当前区间；导入文件覆盖日期不受查询区间限制。

| 来源 | 示例 | 重复记录识别 |
| --- | --- | --- |
| JT | `jtokener_usage-logs-20261209-20261209.csv` | `request_id` + `log_time`，同一请求后补退款可单独入库 |
| MYU | `myu_logs_export_2026-12-09.csv` | `log_id` + `log_time`；空 ID 系统记录按完整记录比较 |
| ME | `me-h3-api-usage.csv` | `request_id` |

先校验完整 UTF-8 CSV 的表头、字段数、日期、整数及金额精度，再在单个事务中分批写入。CSV 结构由 `csv-parse` 解析，三个来源的字段由 Zod schema 校验和转换，金额始终保留为十进制字符串。数据库配置和渠道映射文件同样使用 Zod 校验；错误提示不包含凭据或账单原值。支持 BOM、引号内逗号／换行、`¥` / `￥` 前缀、列顺序变化。来源与表头不匹配时拒绝导入。JT 非消费／退款记录允许空 Token 和费用，保留为 NULL。已有记录跳过、不覆盖；数据库写入失败整份回滚，同来源导入串行处理。

导入账户另需三张表 INSERT 和对应 bigserial 序列 USAGE 权限。仅导入操作使用可写连接；导入已提交或映射已保存而刷新失败时，UI 保留成功提示、清空旧金额，并提示重新查询。

## 独立 CLI

开发时可显式指定 `--env-file`，示例见 `.env.example`，已有环境变量优先。优先读取 `JTM_DB_*`；未提供任何这类字段时兼容 `DB_URL`。Alfred 不自动加载 `.env`。

```sh
# 查看原始精度的收入、成本、毛利与渠道发现结果
garage/jtokener-manager/garage/jtokener-manager.alfredui/scripts/cli.mjs \
  --env-file garage/jtokener-manager/.env \
  --mapping-file /absolute/path/channel-mappings.json \
  billing summary --start 2026-12-09 --end 2026-12-09 --output-format json

# 渠道参数为 JSON 字符串，可传 #ID 或完整原始渠道文本
garage/jtokener-manager/garage/jtokener-manager.alfredui/scripts/cli.mjs \
  --env-file garage/jtokener-manager/.env \
  --mapping-file /absolute/path/channel-mappings.json \
  billing mapping set --jt-channel '"#9"' --upstream myu

garage/jtokener-manager/garage/jtokener-manager.alfredui/scripts/cli.mjs \
  --env-file garage/jtokener-manager/.env \
  billing import --channel jt --file "/path/to/usage-logs.csv" --output-format json
```

`--upstream` 可选 `myu`、`me`、`unmapped`（移除映射）；缺失渠道用 `--jt-channel null`，空名称用 `--jt-channel '""'`。`--mapping-file` 覆盖 `JTM_MAPPING_FILE`；独立 CLI 未提供映射路径及 Alfred 数据目录时，查询按全部未映射处理，保存映射会明确报错。

查询也支持 `--preset today|yesterday|last7days|month`，与显式起止日期互斥；`month` 为本月 1 日至今天。JSON 报告保留 `channels` 账单来源明细，新增 `upstreams`、`jtChannels`、`unmapped`、`revenueCny`、`costCny`、`mappedProfitCny` 和可为 null 的 `profitCny`。旧的三来源相加字段 `totalCny` 已移除，调用方应按收入／成本／毛利分别读取。

导入 JSON 返回 `channel`、`records`、`inserted`、`skipped`。失败退出码为 1，错误写 stderr，JSON 模式 stdout 不输出错误文本；`--output-format ui` 输出 Alfred JSON Actions。UI 适配器 `scripts/ui.mjs` 转交成功／失败动作并正常退出供 Alfred 恢复控件，业务 CLI 崩溃或超过 45 秒也会返回可恢复的错误状态。

## 验证记录

收入／成本／映射改造：构建、类型检查、20 项基础测试及 12 项 PostgreSQL 业务集成场景通过。覆盖按渠道 ID 关联、改名合并与不同 ID 隔离、旧名称映射兼容及冲突保护、多渠道归到一个上游且成本只计一次、重分配／撤销、未映射净收入为零、原始精度及退款、全日期渠道发现、映射跨进程持久化与损坏保护、实际 UI 按钮参数、保存成功但刷新失败、只读账户和脱离仓库的打包产物运行。集成验证使用合成数据；未修改真实账单或代填真实映射。Alfred 窗口的实际布局和鼠标／键盘操作仍需手动验证。
