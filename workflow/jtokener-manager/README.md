# Jtokener Manager

使用 Alfred 原生 UI 按日期区间查看 **JT、MYU、ME 三个渠道**的消费、退款／冲正、人民币净支出与合计。打开界面自动查询今天；支持输入 `YYYY-MM-DD`，或选择 Today、Yesterday、Last 7 days、This month。回车或 `⌘R` 查询当前输入的区间。

支持从界面选择渠道并导入对应的 CSV 账单，成功后刷新当前日期区间的花费。

需要 Node.js 24+、支持 Alfred UI Toolkit 的 Alfred / Powerpack，以及 PostgreSQL 账单数据库。Node.js 必须在 Alfred 的 PATH 中；运行时不依赖 pnpm、psql 或仓库的 node_modules。

## 构建和测试

在仓库根目录运行：

```sh
pnpm install
pnpm --filter jtokener-manager build
pnpm --filter jtokener-manager test
```

集成测试使用独立临时 PostgreSQL 实例，不读取项目 `.env` 或连接真实账单数据库。需要 PATH 中有 `initdb` 和 `pg_ctl`：

```sh
pnpm --filter jtokener-manager test:integration
```

运行产物：

```text
workflow/
  info.plist                          # Alfred 编辑器维护，构建不重写
  THIRD_PARTY_LICENSES.txt
  jtokener-manager.alfredui/
    ui.json
    scripts/cli.mjs                    # 已打包依赖的可执行 CLI
    scripts/ui.mjs                     # Alfred UI 调用入口，转交 CLI 结果并恢复错误状态
```

## 在 Alfred 中接入

按仓库现有方式同步 `workflow/` 运行目录，在 Alfred 的 **Workflow Configuration** 中填写：

| 配置项 | 变量 | 说明 |
| --- | --- | --- |
| Database IP:Port | `JTM_DB_ENDPOINT` | 必填，例如 `127.0.0.1:5432`，不包含协议或数据库路径 |
| Database Username | `JTM_DB_USERNAME` | 必填，数据库用户名 |
| Database Password | `JTM_DB_PASSWORD` | 可留空，数据库密码 |
| Database Name | `JTM_DB_NAME` | 数据库名称，默认为 `billing_token` |

配置项已定义在 `info.plist` 的 `userconfigurationconfig` 中，UI 导入同名变量并传给脚本。无需手动添加环境变量或编辑 `.env`；用户名和密码中的特殊字符会在内部构建连接地址时正确编码。

工作流已配置 Keyword **`jyb`** → Alfred UI，路径为 `jtokener-manager.alfredui`，以独立窗口启动。构建不覆盖 Alfred 编辑器维护的节点和配置。`.env` 位于运行目录之外，构建不会复制它，Alfred 也不会自动加载它。

## CLI

本地查询可显式指定环境文件，示例见 `.env.example`；已有环境变量优先于文件中的同名字段。未指定 `--env-file` 时只读取环境变量。优先使用与工作流配置相同的 `JTM_DB_*` 字段；为兼容已有开发配置，在未提供任何 `JTM_DB_*` 字段时仍支持 `DB_URL`。这些环境文件仅用于独立 CLI 开发。

```sh
workflow/jtokener-manager/workflow/jtokener-manager.alfredui/scripts/cli.mjs \
  --env-file workflow/jtokener-manager/.env \
  billing summary --start 2026-12-09 --end 2026-12-09 --output-format json

workflow/jtokener-manager/workflow/jtokener-manager.alfredui/scripts/cli.mjs \
  --env-file workflow/jtokener-manager/.env \
  billing summary --preset month --output-format json
```

预设值：`today`、`yesterday`、`last7days`、`month`；其中 `month` 表示本月 1 日至今天。`--preset` 与 `--start` / `--end` 互斥。JSON 报告默认输出原始精度的金额字符串；`--output-format ui` 输出 Alfred JSON Actions，供 UI 脚本使用。

## CSV 导入

1. 在界面底部的 **Import channel** picker 中选择 JT、MYU 或 ME。
2. 点击 **Import CSV…**，在原生文件对话框中选择该渠道导出的 CSV，点击 **Import** 开始写入；取消选择不会执行导入。
3. 导入完成后显示新增记录数与重复跳过数，并自动刷新当前日期区间。导入文件覆盖的日期不受当前查询区间限制；若要查看其他日期的花费，调整区间后查询。

支持的格式与样例：

| 渠道 | 文件示例 | 重复记录识别 |
| --- | --- | --- |
| JT | `jtokener_usage-logs-20261209-20261209.csv` | `request_id` + `log_time`，同一请求后续补记的退款可分别入库 |
| MYU | `myu_logs_export_2026-12-09.csv` | `log_id` + `log_time`；空日志 ID 的系统记录按完整记录比较 |
| ME | `me-h3-api-usage.csv` | `request_id` |

导入先校验整份 UTF-8 CSV 的表头、字段数、日期、整数与金额精度，再通过 Kysely 在单个事务内分批写入。支持 UTF-8 BOM、带引号的逗号和换行、`¥` / `￥` 金额前缀；按表头名称映射字段，允许列顺序改变。渠道与表头不匹配时拒绝导入。已有记录跳过，不覆盖修改；数据库写入失败时整份文件的记录回滚。工作流按渠道串行导入，以处理 MYU 空日志 ID 记录的并发去重。

JT CSV 可能包含“充值”等非花费记录，Token 数量与费用列可以为空；缺失 Token 数量保留为 NULL，非消费／退款记录的空费用也保留为 NULL。消费与退款记录仍要求有效金额；充值记录不会进入花费合计。

使用工作流中配置的数据库账户；导入需要三张账单表的 **SELECT、INSERT** 权限，以及对应 bigserial 序列的 **USAGE** 权限。花费查询仍使用只读连接，只有导入操作使用可写连接。若导入已提交但花费刷新失败，界面保留导入成功提示，并提示重新查询。

独立 CLI 也支持导入：

```sh
workflow/jtokener-manager/workflow/jtokener-manager.alfredui/scripts/cli.mjs \
  --env-file workflow/jtokener-manager/.env \
  billing import --channel jt --file "/path/to/jtokener_usage-logs.csv" --output-format json
```

JSON 返回 `channel`、`records`、`inserted`、`skipped`；失败时退出码为 1，错误写 stderr，JSON 模式不向 stdout 输出错误文本。

Alfred 通过 `scripts/ui.mjs` 调用业务 CLI。此适配层会转交 CLI 的成功或失败 JSON，并正常退出以供 Alfred 更新界面；CLI 未返回有效结果或执行超过 45 秒时，会返回错误提示并恢复按钮，避免一直停在 Importing。独立 CLI 仍保留非零失败退出码。

## 金额与日期口径

| 渠道 | 消费 | 退款／冲正 | 净支出 |
| --- | --- | --- | --- |
| JT | `type='消耗'` 的 `cost` 合计 | `type='退款'` 的正数 `cost` 合计 | 消费减退款 |
| MYU | `type='消费'` 中正数 `quota` 合计 | 同类型负数 `quota` 的绝对值合计 | 消费减冲正；系统赠送不计入 |
| ME | 所有状态的 `total_cost` 积分合计 × `0.0099` | 金额固定为 0；`REFUNDED` 只统计状态笔数 | 等于换算后的消费 |

三个渠道对应三张表；`jt_billing.channel` 是 JT 内部细分维度，第一版不按它分组。数据来自导入的账单，不会自动从渠道平台同步。

当前三张表的时间列均为 `timestamp without time zone`。本工作流按 Asia/Shanghai 的本地账单日期解释这些值，快捷区间也固定使用此时区；若未来导入的文件使用其他时区，应先统一导入规则。查询从开始日零点起，到结束日次日零点前，包含结束当天全部记录。

数据库用 NUMERIC 计算并汇总，ME 先汇总积分再换算；CLI 保留十进制字符串，UI 在最终展示时四舍五入到两位。悬停金额可以查看原始精度，合计也先精确相加再舍入。没有账单时显示三个零金额渠道与明确提示；查询失败清空旧结果并恢复查询按钮。

花费查询只执行 SELECT，连接设置为只读；仅查询时数据库账户只需连接权限、public schema 的 USAGE 和三张账单表的 SELECT 权限。连接超时为 5 秒，语句超时为 10 秒；不缓存、不轮询、不输出原始数据库错误、CSV 原始行或连接凭据。

数据库访问使用 **Kysely + pg**：`src/database.ts` 定义账单字段类型和连接池，默认只读；导入显式创建可写连接。`src/billing.ts` 使用类型化查询构建器生成 CTE、UNION ALL、条件聚合与窗口合计；`src/csv.ts` 使用 csv-parse 解析和校验 CSV，`src/import.ts` 负责事务写入及去重。三个渠道在单条 SQL 中汇总，动态值由 Kysely 参数化；NUMERIC 保持十进制字符串，不转换为 JavaScript 浮点数。操作结束后销毁连接池。构建会捆绑所需依赖，并收集实际打包依赖的许可证。

## 验证记录

JT 导入卡住修复：当前 440 条记录的导出中有两条“充值”记录，其 Token 与费用为空。修复 NULL 处理后，通过真实表分批写入验证并回滚测试事务；基础测试 14 项及 PostgreSQL 集成测试的 10 项业务场景通过。新增覆盖充值空字段、UI 转交非零退出的错误 JSON、运行时崩溃／空输出及超时后的控件恢复。实际 Alfred 窗口需重新打开以加载更新后的 UI 入口。

CSV 导入：构建、类型检查、11 项基础测试及 PostgreSQL 集成测试的 10 项业务场景通过。覆盖三渠道字段映射、重复导入、MYU 空日志 ID 并发去重、重叠文件、JT 退款补记、第二批写入失败回滚、只读账户拒绝导入，以及原生文件对话框回调的实际 picker / 文件参数和导入后花费刷新。用户提供的三份样例均通过解析校验：JT 116 条、ME 651 条、MYU 33 条；未写入真实账单库。Alfred 内的 picker 和文件对话框仍需手动实测。

引入 Kysely 后，构建、类型检查、7 项基础测试及 PostgreSQL 集成测试的 5 项业务场景通过。集成测试使用新的 pg 驱动和实际 Kysely 连接验证只读设置，并从仓库外的独立目录直接运行打包脚本，确认无需运行时安装依赖。固定账单夹具的原始精度金额、退款计算及日期边界与迁移前一致。

2026-12-09：构建、类型检查、5 项基础测试以及 PostgreSQL 集成测试的 5 项业务场景通过。集成测试覆盖实际 SQL、日期边界、退款及系统记录、空结果、ME 状态不调整金额、只读账户、从独立目录运行的打包脚本，以及 UI 实际脚本参数与更新目标。

已用打包后的 CLI 只读核实真实数据库的 2026-12-09 账单：JT `54.715588`、MYU `27.664000`、ME `149.771160`，人民币合计 `232.150748`，UI 格式化后为 `¥232.15`。Alfred 内的窗口布局、键盘操作和节点接入仍需手动验证。
