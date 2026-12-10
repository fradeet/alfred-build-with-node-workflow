# jtokener-billing 数据库说明

> 维护： MiniMax Code · 更新：2026-12-10
> 本文件记录 `billing_token` 数据库的账单表的来源、导入方法与对账注意事项。


## 2. 表清单

| 表名 | 来源 CSV | 用途 | 唯一键（防重复导入） |
|---|---|---|---|
| `myu_billing` | `myu_logs_export_YYYY-MM-DD.csv`（13 列，无引号） | myu 平台消费账单（含视频模型） | `(log_id, log_time)` |
| `me_billing` | `me-h3-api-usage.csv`（9 列，无引号） | MiniMax H3 API 积分用量 | `request_id`（单列唯一） |
| `bana_billing` | `balance-logs-YYYY-MM-DD.xlsx`（余额明细，5 列） | Bana 人民币余额变动，退款冲减成本 | `(request_id, log_time, type, amount, reason)` 全部业务字段 |
| `xh_billing` | `billing-YYYY-MM-DD.csv`（5 列） | XH 上游成本，⚡1 = ¥1 | `log_time`（用户确认时间单列唯一） |
| `tyy_billing` | `*-账单详情（使用量明细）.csv`（仅存所选 19 列；消费时间拆为起止列） | TYY TokenHub 上游成本 | 无来源记录唯一键，按账期整体替换 |
| `jt_billing` | `jtokener_usage-logs-*.csv`（17 列，全字段带引号） | jtokener 平台用量明细 | `(request_id, log_time)` |

原三张表均含 `bigserial` 主键 `id` 与 `log_time`/`cost_time` 普通索引。下方直接 COPY 遇到唯一键冲突会整批失败；MYU 的空 `log_id` 不受普通唯一索引去重保护，直接 COPY 可能重复导入系统记录。工作流 CSV 导入使用冲突跳过及空日志 ID 的完整记录去重。

## TYY 导入补充

首次由数据库所有者执行 `migrations/001-tyy-billing.sql`。TYY 仅保存最终截图勾选的 19 列，消费时间拆为 `usage_start` / `usage_end`，20 个业务列外加 bigserial 主键。NUMERIC(20,6) 保留金额、用量和单价精度，按 `usage_start` 查日期。

TYY 不去重；UI 先选择文件，再从 Billing period 下拉框选单个账期。单事务删除该账期旧记录并写入 CSV 中该账期全部记录，其他账期不变；失败回滚。必须使用该账期的完整导出，重复行原样保留。同来源操作串行。导入账户除 SELECT、INSERT、序列 USAGE 外还需 DELETE。

成本直接汇总应付金额，不重复扣优惠，不按账期替代消费日期。样例 202612 的消费实际在 11 月，91 条应付合计 ¥1047.004225。仅接受已核对的「消费-使用」，其他账单类型先拒绝。规格保留原文；无请求级 ID，不做请求级配对。

JT 到 TYY 的归属在 Workflow Configuration 的 Channel mappings 中静态配置，例如 `tyy=15,18`。数据库未迁移时原有查询仍可用，TYY 返回零记录。迁移、权限和 CLI 示例见 README。

## XH 导入补充

首次执行 `migrations/002-xh-billing.sql`。保存时间、类型、模型、金额、说明；`log_time` 单列唯一，重复时间跳过、不覆盖。时间按 CSV 的本地时间解释为 Asia/Shanghai。金额保留正负号，NUMERIC(20,6) 存储，⚡1 = ¥1。

成本仅取 usage 的负数 amount 取反，unfreeze 完整入库但不计入花费，也不冲减花费。示例 2026-12-03 至 2026-12-10，共 20 条（18 usage、2 unfreeze），成本 ¥57.3184；+⚡11.58 unfreeze 不参与成本。未知类型和错误金额符号拒绝导入。映射支持 `xh=ID列表`。

## Bana 导入补充

首次执行 `migrations/003-bana-billing.sql`。保存五个业务字段，Excel 读取「余额明细」工作表，也支持同表头 CSV；只要求五个必要字段存在，允许额外列与列顺序变化。带时区时间转换至 Asia/Shanghai，金额按人民币余额变动保存；净成本 = 负数扣费绝对额 − 正数退款。仅导入「消费」类型；「充值」「其他」调整行排除并报告 excluded 数量，未知类型仍报错。

完整记录唯一约束 `(request_id, log_time, type, amount, reason)`；同请求同秒可同时记录扣费与退款，不能按 ID 或时间单独去重。重复完整记录跳过，不覆盖。示例 14 条，扣费 ¥0.46、退款 ¥0.10，净成本 ¥0.36。静态映射支持 `bana=ID列表`。

## 3. 导入方法

日常导入使用工作流界面底部的渠道 picker 和 **Select CSV…** → **Import**：JT、MYU、ME 分别写入对应表（TYY 见上方单账期替换说明），先校验完整 CSV，再在一个事务中分批写入，已有记录跳过。也可使用 `billing import --channel jt|myu|me --file <path> --output-format json`；配置读取方式与花费查询相同。数据库账户还需 INSERT 和序列 USAGE 权限，详见 [README](README.md#csv-导入)。

下方保留手动 COPY 方式供数据库维护使用。

统一模式：读 `.env` 取 `DB_URL` → perl 去掉 BOM 和 `¥` 前缀 → `\copy` 管道导入。以 `jt_billing` 为例：

```bash
cd "$(dirname "$0")"
DB_URL=$(sed -n 's/^DB_URL=//p' .env)

perl -CSD -pe 's/\x{FEFF}//; s/[\x{FFE5}\x{A5}]//g' /path/to/jtokener_usage-logs.csv \
| psql "$DB_URL" -c "\copy jt_billing (log_time, type, username, token_name, group_name, model, channel, stream, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, cost, duration, ip, request_id, detail) FROM STDIN WITH (FORMAT csv, HEADER true)"
```

列顺序必须与 CSV 列顺序一致。其他两表的列清单见各自表结构（`\d 表名`）。

注意事项：

- `jt_billing` 的 CSV 是**全字段带引号**格式，且「详情」字段内部含逗号，必须用 `FORMAT csv`（\copy 默认已按 CSV 处理引号），不要自行按逗号切分。
- 三份 CSV 都带 UTF-8 BOM，必须先去掉，否则首列列名解析会失败。
- `myu_billing` / `jt_billing` 的费用列带 `¥` / `￥` 前缀，导入前已用 perl 剥离（该符号不会出现在其他字段中）。
- **COPY 是原子的**：任何一行出错（如唯一键冲突），整批回滚，表内不会留下半批数据。若导出的文件与库里已有数据重叠，需先改用 `INSERT ... ON CONFLICT DO NOTHING` 方式，或确认重复行可跳过后再导入。

## 4. 数据语义与对账注意（重点）

六张表是六个账单来源：`jt_billing` 为对外计费收入，`myu_billing`、`me_billing`、`tyy_billing`、`xh_billing`、`bana_billing` 为上游成本；导入的上游记录全部来自 JT 调用。`jt_billing.channel` 保留原始文本，例如 `#9 To 文本模型`；查询时提取开头的数字 ID `9`，按 ID 手动映射到 MYU、ME、TYY、XH 或 Bana。同一 ID 改名后沿用映射，多个 ID 可以共用一个上游；没有 ID 的历史字段保持未映射。映射由 Alfred Workflow Configuration 的多行 `JTM_CHANNEL_MAPPINGS` 静态配置，每行 `myu=9,12`、`me=3` 、`tyy=15,18` 、`xh=20` 或 `bana=21`，仅支持数字渠道 ID，未配置或没有 ID 的历史名称保持未映射。UI 的 View mappings… 只查看映射，修改配置后重新打开窗口。旧 JSON 文件不再读取或写入，配置不按数据库自动隔离。映射变化不改写账单，历史账单无需重新导入。

报表按上游展示 JT 净收入、上游净成本及两者之差（毛利），成本每个上游只汇总一次，六张表的净额不能相加作为总支出。当前区间存在未映射 JT 记录时，整体毛利为空；未映射收入单列。具体映射和缺失数据处理见 [README](README.md#渠道映射)。

原三个来源的「退款/冲正」记法**互不相同**，汇总时务必区分：

| 表 | 退款记法 | 净支出计算 |
|---|---|---|
| `myu_billing` | 冲正行 `quota` 为**负数**，与原消费共用同一 `log_id`（时间差几秒） | 仅对 `type='消费'` 的 `quota` 求和，保留负数冲正；排除系统赠送等记录 |
| `jt_billing` | 退款行 `cost` 为**正数**（`type='退款'`） | `sum(cost) filter (type='消耗') - sum(cost) filter (type='退款')` |
| `me_billing` | `REFUNDED` 仅表示状态，不增加或减少花费；当前已导入的该状态记录金额均为 0 | `coalesce(sum(total_cost), 0) * 0.0099`，单位为人民币；不按状态过滤，也不额外加减退款金额 |

ME 金额口径（用户于 2026-12-09 确认）：`total_cost` 的单位是积分，**1 积分 = 0.0099 人民币**。先汇总原始积分再换算人民币，保留计算精度，最终展示时再四舍五入。退款状态可以用于笔数统计或明细展示，不参与金额调整。

其他：

- `myu_billing`.`log_id` 允许为 NULL：`type='系统'` 的行（如签到/赠送）没有平台日志ID。
- `jt_billing`.`duration` 保留原始文本（如 `50s`），需要数值时在 SQL 里去 `s` 转换。
- `jt_billing` 的唯一键含 `log_time`：若平台以同一请求ID补记多行（如消耗+退款），两行都能入库；纯重复导出则会被挡掉。

## 5. 快速查询示例

```sql
-- jt_billing 当日净支出（退款为正数，需相减）
SELECT round(sum(cost) FILTER (WHERE type='消耗'), 4)  AS consume,
       round(sum(cost) FILTER (WHERE type='退款'), 4)  AS refund,
       round(sum(cost) FILTER (WHERE type='消耗') - sum(cost) FILTER (WHERE type='退款'), 4) AS net
FROM jt_billing;

-- myu_billing 各令牌消费（排除系统记录，保留负数冲正）
SELECT token_name, round(sum(quota), 4) AS total FROM myu_billing WHERE type='消费' GROUP BY token_name ORDER BY total DESC;

-- me_billing 按接口汇总积分及人民币；退款状态不影响花费计算
SELECT endpoint,
       count(*) AS record_count,
       coalesce(sum(total_cost), 0) AS credits,
       coalesce(sum(total_cost), 0) * 0.0099 AS cost_cny
FROM me_billing
GROUP BY endpoint;
```
