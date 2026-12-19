# Jtokener Manager

使用 Alfred 原生 UI 按日期区间查看 **JT 净收入、MYU / ME / TYY / XH / Bana 上游净成本和毛利**。导入的上游账单全部来自 JT 调用。JT 的多个渠道名称可以手动归属到同一个上游，成本按上游汇总一次。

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

构建产物为 `garage/jtokener-manager/workflow/jtokener-manager.alfredui/`，包含 `ui.json`、打包依赖的可执行 `scripts/cli.mjs` 和 `scripts/ui.mjs`。编译生成的 Alfred UI JSON 使用开发依赖 `fracturedjsonjs` 的默认设置格式化，无需安装系统命令。格式化失败会中止构建。依赖许可证位于 `workflow/THIRD_PARTY_LICENSES.txt`。构建不会重写 Alfred 编辑器维护的 `info.plist`；不复制 `.env`、凭据或渠道映射数据。

## 在 Alfred 中使用

按仓库现有方式同步 `workflow/` 运行目录，在 **Workflow Configuration** 中填写：

| 配置项 | 变量 | 说明 |
| --- | --- | --- |
| 数据库地址与端口 | `JTM_DB_ENDPOINT` | 必填，例如 `127.0.0.1:5432`，不含协议或数据库路径 |
| 数据库用户名 | `JTM_DB_USERNAME` | 必填 |
| 数据库密码 | `JTM_DB_PASSWORD` | 可留空 |
| 数据库名称 | `JTM_DB_NAME` | 数据库名称；运行时留空默认 `billing_token` |
| 渠道映射 | `JTM_CHANNEL_MAPPINGS` | 多行文本，每行 `上游=渠道 ID 列表`；留空表示全部未映射 |

配置项在 `info.plist` 的 `userconfigurationconfig` 中定义，UI 导入配置并传给脚本。无需手动添加环境变量或编辑 `.env`。关键词（默认 **`jtb`**） 打开独立窗口；更新构建后重新打开窗口加载新 UI。

打开后查询今天；支持 `YYYY-MM-DD`、今天、昨天、近 7 天、本月，回车或 `⌘R` 查询。时间按 Asia/Shanghai 解释，包含结束日全部记录。

顶部左侧的开始、结束日期使用两行 form 对齐，右侧用三列等宽 grid 展示 JT 净收入、已导入净成本及整体毛利；精简汇总辅助说明，仅在收入金额右侧展示 JT 记录数。查询范围、币种和时区集中显示在下方。使用快捷日期时高亮当前选项。表格分别展示 MYU、ME、TYY、XH、Bana 和未映射 JT 渠道，表头和数据行共用四列等宽 grid。渠道数紧邻上游名称右侧，收入和成本笔数紧邻对应金额右侧，倍率紧邻毛利右侧，辅助文字统一为 11pt 灰字并与主内容底部对齐。数字单元格使用填满列宽的 border，笔数固定预留 44pt、倍率固定预留 80pt；金额右对齐，辅助文字左对齐，使不同记录数和倍率长度不会改变金额位置。顶部汇总填满各自网格，收入笔数单独预留 36pt，金额使用剩余宽度。倍率为净收入除以净成本，按原始金额计算并四舍五入至两位；净成本为零时显示 —，未映射渠道不计算倍率。悬停渠道数可查看对应的 JT 渠道名称。零笔记录显示 无记录，与有记录但金额为零的 ¥0.00 区分。所有金额先精确计算，最终展示时四舍五入为两位，悬停金额可查看原始精度。窗口使用默认大小，禁用缩放及全屏；报表和渠道映射采用原生滚动列表，管理按钮固定在报表底部，右侧突出「导入数据…」。正常查询不显示配置警告，仍保留无记录和查询失败提示。

底部 **查看映射**、**导入数据…**、**计算说明** 切换完整页面，管理页使用全部内容区域，不显示报表日期和金额摘要；点击 **返回报表** 恢复报表。页面保留当前选择和操作反馈，所有界面文案统一使用中文；积分换算及部分毛利口径放在 计算说明 中。没有账单记录时，整体毛利显示 —。

## 渠道映射

在 **Workflow Configuration → 渠道映射** 中填写多行配置，例如（仅为语法示例，不是预设归属）：

```text
myu = 9, 12
me = 3
tyy = 15, 18
xh = 20
bana = 21
```

变量名为 `JTM_CHANNEL_MAPPINGS`，默认留空。每行一个上游，支持 `myu`、`me`、`tyy`、`xh`、`bana`，不区分大小写。渠道 ID 以逗号分隔，允许 `9` / `#9`，前导零归一化，ID 不经过浮点数。忽略空行、两端空格，支持 LF、CRLF 和 CR 换行。上游可以省略或写成 `me =`；同一上游最多一行，同一行重复 ID 合并，同一 ID 归到不同上游时报错。语法错误带原始行号；不接受分号、范围、通配符、注释或渠道名称。

按渠道开头的 `#数字` 提取 ID（数字后需为空白或字符串结尾），例如 `#9 To 文本模型` 的 ID 为字符串 `"9"`。同一 ID 的不同名称共用归属，列表合并记录数并显示最近出现的名称；不同 ID 即使名称相同也独立映射。未配置的 ID、无法提取 ID 的历史名称、缺失名称和空名称都保持 未映射。

点击 **查看映射** 查看全部已导入日期的渠道、当前归属和记录数，未映射渠道优先排列；配置中存在但尚无账单的 ID 也会列出。列表支持滚动，可悬停查看完整渠道名称。此面板仅供查看。修改配置后重新打开窗口加载新值；映射对全部历史日期生效，不需要改表或重新导入。若同一 ID 在不同时间被复用于不同上游，当前版本无法按时间区分。

映射仅从静态配置读取，不再读取或写入本地 mapping JSON。旧文件保留原样，但不会自动回退或迁移；需要将原有渠道 ID 归属填入配置。旧的 `JTM_MAPPING_FILE`、`--mapping-file` 和 `billing mapping set` 不再使用。配置跟随当前工作流，切换数据库时请同步检查渠道 ID 对应关系。

## 统计口径

| 账单来源 | 角色 | 净额计算 |
| --- | --- | --- |
| JT | 对外计费收入 | `type='消耗'` 的 `cost` 减去 `type='退款'` 的正数 `cost`；排除充值等记录 |
| MYU | 上游成本 | 仅 `type='消费'` 的 `quota`，保留负数冲正；排除系统赠送 |
| ME | 上游成本 | 所有状态的 `total_cost` 积分先汇总再乘 `0.0099`；`REFUNDED` 仅统计笔数，不调整金额 |
| Bana | 上游成本 | 人民币余额变动：负数扣费，正数退款；净成本 = `-sum(amount)`，退款冲减成本 |
| XH | 上游成本 | ⚡1 = ¥1；仅对 `type='usage'` 的负数 `amount` 取反求和；`unfreeze` 保留记录但不参与金额计算 |
| TYY | 上游成本 | 汇总 `payable_amount`（应付金额，已含优惠），保留负数；按消费时间起点归属日期 |

每个上游的毛利 = 映射到该上游的 JT 净收入 − 该上游全部已导入净成本。一个上游对应多个 JT 渠道时，成本只计一次；不按渠道数量或调用次数分摊成本。

**当前区间存在未映射 JT 记录时，整体毛利显示 —，未映射行成本、毛利均为 —；主界面不显示「请在工作流配置……」警告。** 已映射毛利与部分结果口径放在「计算说明」中，含全部上游成本而只含已归属收入；即使未映射收入净额为零，也需完成映射。历史其他日期的未映射渠道不会影响当前区间的完整性。

账单缺失无法仅凭零条记录自动判断；请导入覆盖相同日期的 JT 及对应 MYU、ME、TYY、XH、Bana 导出后再对账。该统计为同一账单日期区间的聚合，不是请求级配对；平台记账延迟可能导致跨日差额。六张表时间列按 Asia/Shanghai 的 `timestamp without time zone` 处理。

数据库使用 NUMERIC 汇总，Node.js 使用十进制整数运算计算差额，不经过浮点数。查询和全日期渠道发现共享只读 repeatable-read 快照；TYY / XH / Bana 尚未建表时按零条记录处理，已有来源仍可查询，不缓存、不轮询。连接超时 5 秒、单条语句超时 10 秒。查询账户只需数据库连接、public schema USAGE 以及账单表 SELECT 权限；映射来自 Workflow Configuration，不需要数据库写入权限。

## CSV 导入

1. 点击 **导入数据…**，在 **账单来源** 中选择 JT 收入、MYU 成本、ME 成本、TYY 成本、XH 成本或 Bana 成本。
2. 点击 **选择文件…** 选择 CSV，Bana 也支持 `.xlsx`。文件校验通过后固定显示文件名和记录数，并启用 **导入账单**。只有 TYY 显示 **替换账期** 下拉框，从文件实际账期生成，默认选最新账期，只有一个账期时自动选中。其他来源导入文件中的全部记录。
3. TYY 选择一个账期后点击 **替换所选账期**，在同一个事务中删除数据库内该账期旧记录，再完整写入 CSV 中该账期所有记录。文件中其他账期不导入，数据库其他账期不变；相同行全部保留、不做去重。任何批次失败均回滚，旧数据保持原样。同一账期再次导入会替换旧数据，因此每次应使用该账期的完整导出。
4. 完成后显示替换／导入数量并刷新当前报表；报表起止日期不限制导入范围。JT、MYU、ME、XH、Bana 继续跳过已有记录。切换来源会清空已选择的文件并禁用导入，需重新选文件。导入进度显示在提交按钮上；完成后禁用提交以避免重复操作，失败后需重新选择文件校验再试。

| 来源 | 示例 | 重复记录识别 |
| --- | --- | --- |
| JT | `jtokener_usage-logs-20261209-20261209.csv` | `request_id` + `log_time`，同一请求后补退款可单独入库 |
| MYU | `myu_logs_export_2026-12-09.csv` | `log_id` + `log_time`；空 ID 系统记录按完整记录比较 |
| ME | `me-h3-api-usage.csv` | `request_id` |
| Bana | `balance-logs-2026-12-10.xlsx` | 全部五个业务字段相同才跳过；同请求、同时间的扣费和退款都保留 |
| XH | `billing-2026-12-10.csv` | `log_time`（时间单列唯一）；冲突跳过，不覆盖已有记录 |
| TYY | `*-202612-账单详情（使用量明细）.csv` | 无记录去重；按所选 `billing_period` 整批替换 |

先校验完整 UTF-8 CSV 的表头、字段数、日期、整数及金额精度，再在单个事务中分批写入。CSV 结构由 `csv-parse` 解析，各来源的字段由 Zod schema 校验和转换，金额始终保留为十进制字符串。数据库配置使用 Zod 校验，渠道映射使用按行语法和归属冲突校验；错误提示不包含凭据或账单原值。支持 BOM、引号内逗号／换行、`¥` / `￥` 前缀、列顺序变化。来源与表头不匹配时拒绝导入。TYY 必须包含下述 19 列，也支持原 40 列完整导出，额外列不入库；所有来源均按必要字段匹配表头，支持额外列和列顺序变化；重复表头或缺少必要字段仍会拒绝导入。JT 非消费／退款记录允许空 Token 和费用，保留为 NULL。JT、MYU、ME、XH、Bana 已有记录跳过、不覆盖；TYY 整账期替换；数据库写入失败整份回滚，同来源导入串行处理。

导入账户另需对应账单表 INSERT 和 bigserial 序列 USAGE 权限；TYY 还需 SELECT、DELETE 权限。仅导入操作使用可写连接；导入已提交而刷新失败时，UI 保留成功提示、清空旧金额，并提示重新查询。

### TYY 建表与字段

数据库所有者首次执行 [migrations/001-tyy-billing.sql](migrations/001-tyy-billing.sql)，创建 `public.tyy_billing` 及账期、消费起点索引。迁移不会自动执行，也不会改动原有三张表；无来源记录唯一约束。随后向查询账户授予该表 SELECT，向导入账户授予 SELECT、INSERT、DELETE 和 `public.tyy_billing_id_seq` 的 USAGE。

仅存截图选定的 19 个 CSV 字段：账期、账单类型、官网价、优惠金额、应付金额、支付类型、产品名称、计费模式、资源 ID、资源名称、规格、消费时间、交易时间、使用量类型、使用时长、使用量、计费单价、计费单位、订单号。消费时间拆为 `usage_start` / `usage_end`，因此是 20 个业务数据库列，另加 `id` 主键；不保存邮箱、用户信息及完整原始 JSON。

金额、单价、时长及使用量均为 NUMERIC(20,6)，规格保留原始换行，账期按 YYYYMM 校验。目前仅接受已核对的「消费-使用」类型，遇到其他类型拒绝导入，避免按未经确认的退款规则统计。时间按 Asia/Shanghai 本地时间解释。

账期与消费日期分别保存：样例账期为 202612，消费日期为 2026-11-12 至 2026-11-30；导入选 202612，日报查询对应 11 月日期。样例的 91 条全部保留，应付金额合计 ¥1047.004225。

### XH 建表与口径

首次由数据库所有者执行 [migrations/002-xh-billing.sql](migrations/002-xh-billing.sql)。`xh_billing` 保存 `log_time`、`type`、`model`、`amount`、`detail` 五个业务字段和 bigserial 主键；`log_time` 为用户确认的唯一键。同一 CSV 内或跨文件时间重复时跳过，其他列变化也不覆盖旧记录。同来源操作串行，分批写入共享一个事务。

支持五列表头：时间、类型、模型、金额、说明。`2026/12/9 16:19:25` 规范为本地时间 `2026-12-09 16:19:25`，按 Asia/Shanghai 查询，不做额外时区偏移；也接受规范的 YYYY-MM-DD 时间。金额去掉 ⚡ 和正号，保留原始正负方向，以 NUMERIC(20,6) 存储。模型列为空时保留空值，不从说明推测填充；说明保留原文。

用户确认 ⚡ 与人民币 1:1，只有 usage 参与成本：`-sum(amount) filter (where type='usage')`。unfreeze 虽标为退款，不加不减成本；JSON 的 records 包含全部记录，refundRecords 统计 unfreeze 条数，refundedCny 始终为 0。usage 金额必须非正、unfreeze 必须非负；未知类型拒绝导入。

文件不提供账期，因此 XH 不使用整月替换或账期选择；导入全文件，以时间唯一键跳过已有记录。工作流选择 XH 成本 导入，渠道静态映射新增 `xh=渠道ID列表`。数据库查询账户需 SELECT，导入账户需 INSERT 和 `xh_billing_id_seq` 的 USAGE。示例 20 条中 18 条 usage 成本合计 ¥57.3184，2 条 unfreeze 的 +⚡11.58 不影响成本。

### Bana Excel 导入与统计

首次由数据库所有者执行 [migrations/003-bana-billing.sql](migrations/003-bana-billing.sql)。新表 `bana_billing` 保存类型、变动金额、原因、请求日志 ID、时间五个业务字段，金额为 NUMERIC(20,6)。仅将「消费」类型（含退款）写入账单表；已知的「充值」「其他」余额调整行排除，并在预览和导入结果显示 excluded 数量，避免将充值和赠送计入成本；未知类型仍拒绝导入。

输入支持 `.xlsx` 的「余额明细」工作表，也支持同样五列表头的 UTF-8 CSV。Excel 表头必须包含这五个必要字段，支持调整列顺序及额外导出列（例如变动前、变动后、操作人）；额外列不入库，也不按其内容校验；读取原始数字值，不按显示格式四舍五入，不接受公式或错误单元格，不改写原工作簿。Bana 的 Excel 读取使用仓库现有的 vendored SheetJS 0.20.3，解析器及许可证随构建产物打包，运行时无需安装依赖。

时间必须是带时区的 ISO 字符串（例如 `2026-12-10T11:33:27+08:00`），统一转换为上海本地 timestamp，保留至微秒；报表按转换后的日期归属。金额为人民币余额变动，负数扣费、正数退款，净成本 = 扣费绝对额 − 退款 = `-sum(amount)`。退款-only 日期允许负成本。

同一个请求可能在同一秒同时扣费和退款，因此唯一约束为完整五个字段 `(request_id, log_time, type, amount, reason)`；完整记录重复跳过，不更新已有记录，也不按时间或请求 ID 单独去重。整份文件先校验，分批写入共享一个事务；失败全部回滚，同来源导入串行。

Alfred 选择 Bana 成本，再用 选择文件… 选择 `.xlsx`，确认后导入；不使用账期替换。静态映射支持 `bana=渠道ID列表`。查询账户需 SELECT，导入账户需 INSERT 及 `bana_billing_id_seq` 的 USAGE。示例 14 条中扣费 ¥0.46、退款 ¥0.10，净成本 ¥0.36；两条同请求同时间的扣费与退款均保留。

## 独立 CLI

开发时可显式指定 `--env-file`，示例见 `.env.example`，已有环境变量优先。优先读取 `JTM_DB_*`；未提供任何这类字段时兼容 `DB_URL`。Alfred 不自动加载 `.env`。

```sh
# 查看原始精度的收入、成本、毛利与渠道发现结果
garage/jtokener-manager/workflow/jtokener-manager.alfredui/scripts/cli.mjs \
  --env-file garage/jtokener-manager/.env \
  --channel-mappings 'myu=9,12
me=3
tyy=15,18
xh=20
bana=21' \
  billing summary --start 2026-12-09 --end 2026-12-09 --output-format json

garage/jtokener-manager/workflow/jtokener-manager.alfredui/scripts/cli.mjs \
  --env-file garage/jtokener-manager/.env \
  billing import --channel jt --file "/path/to/usage-logs.csv" --output-format json
```

`--channel-mappings` 覆盖 `JTM_CHANNEL_MAPPINGS`，显式传入空字符串表示全部未映射；未传该参数时沿用环境变量。显式 `--env-file` 中也可定义带实际换行的引号字符串，已有环境变量优先，见 `.env.example`。

查询也支持 `--preset today|yesterday|last7days|month`，与显式起止日期互斥；`month` 为本月 1 日至今天。JSON 报告保留 `channels` 账单来源明细，新增 `upstreams`、`jtChannels`、`unmapped`、`revenueCny`、`costCny`、`mappedProfitCny` 和可为 null 的 `profitCny`。旧的三来源相加字段 `totalCny` 已移除，调用方应按收入／成本／毛利分别读取。

导入 JSON 返回 `channel`、`records`、`inserted`、`skipped`；Bana 若存在非消费记录，另外返回 `excluded`，不混入重复跳过数，`records` 仅表示符合导入口径的记录数；TYY 另外返回 `billingPeriod` 和 `replaced`，`records` 为所选账期行数，`skipped` 恒为 0。`billing inspect-csv` 无需数据库即可校验文件并返回 `billingPeriods`。失败退出码为 1，错误写 stderr，JSON 模式 stdout 不输出错误文本；`--output-format ui` 输出 Alfred JSON Actions。UI 适配器 `scripts/ui.mjs` 转交成功／失败动作并正常退出供 Alfred 恢复控件，业务 CLI 崩溃或超过 45 秒也会返回可恢复的错误状态。

## 验证记录

静态映射验证覆盖：多种换行、空白、可选 #、大整数 ID、重复上游、归属冲突及行号、CLI／环境变量／显式环境文件的优先级、显式空配置、旧文件不再读取及保留原样、渠道改名合并、多个渠道共享一个成本、重分配／取消归属、未映射净收入为零、打包 UI 的变量导入与实际参数、只读账户及脱离仓库的打包产物。集成验证使用合成数据和临时 PostgreSQL。Alfred 窗口的实际布局和鼠标／键盘操作仍需手动验证。

TYY CLI 示例（仓库根目录）：

```sh
# 只检查文件并发现账期，无需数据库配置
garage/jtokener-manager/workflow/jtokener-manager.alfredui/scripts/cli.mjs \
  billing inspect-csv --channel tyy --file "/path/to/bill.csv" --output-format json

# 替换所选账期，要求该账期的完整导出
garage/jtokener-manager/workflow/jtokener-manager.alfredui/scripts/cli.mjs \
  --env-file garage/jtokener-manager/.env \
  billing import --channel tyy --file "/path/to/bill.csv" --billing-period 202612 --output-format json
```

TYY 验证覆盖：精简／完整表头、换行规格、重复行保留、单账期筛选与替换、不同账期隔离、消费日与账期分离、并发串行、第二批失败恢复旧数据、只读账户禁止导入、TYY 渠道映射，以及打包后的真实 UI 文件选择与账期参数传递。集成测试使用临时 PostgreSQL，不连接真实账单库。

XH CLI 导入（使用时间唯一键，重复时间跳过）：

```sh
garage/jtokener-manager/workflow/jtokener-manager.alfredui/scripts/cli.mjs \
  --env-file garage/jtokener-manager/.env \
  billing import --channel xh --file "/path/to/billing-2026-12-10.csv" --output-format json
```

Bana CLI 示例（`inspect-csv` 命令保留名称以兼容已有 UI，现也支持 Bana Excel）：

```sh
garage/jtokener-manager/workflow/jtokener-manager.alfredui/scripts/cli.mjs \
  billing inspect-csv --channel bana --file "/path/to/balance-logs.xlsx" --output-format json

garage/jtokener-manager/workflow/jtokener-manager.alfredui/scripts/cli.mjs \
  --env-file garage/jtokener-manager/.env \
  billing import --channel bana --file "/path/to/balance-logs.xlsx" --output-format json
```

Bana 完整导出兼容：新增的「变动前、变动后、操作人」列会忽略；已知充值和余额调整单独报告排除数量。示例 `balance-logs-2026-12-10 (1).xlsx` 共 213 行，其中 211 行消费／退款、2 行非消费，消费 ¥7.72、退款 ¥0.58，净成本 ¥7.14。
