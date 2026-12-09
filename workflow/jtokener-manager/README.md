# Jtokener Manager

使用 Alfred 原生 UI 按日期区间查看 **JT、MYU、ME 三个渠道**的消费、退款／冲正、人民币净支出与合计。打开界面自动查询今天；支持输入 `YYYY-MM-DD`，或选择 Today、Yesterday、Last 7 days、This month。回车或 `⌘R` 查询当前输入的区间。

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
```

## 在 Alfred 中接入

按仓库现有方式同步 `workflow/` 运行目录，在 Alfred 编辑器里配置：

1. 在工作流变量中设置 `DB_URL`，使用与本地 `.env` 相同的 PostgreSQL 连接地址；不把地址写入 UI JSON 或脚本参数。
2. 添加 **Alfred UI** 对象，文件路径为 `jtokener-manager.alfredui`。建议选择 **Launch Externally**。
3. 添加 Keyword 输入（建议 `jtbill`，无参数），连接到该 Alfred UI 对象。

当前 `info.plist` 仍为空白工作流；构建不生成节点、安装工作流或覆盖 Alfred 编辑器中的配置。`.env` 位于运行目录之外，构建不会复制它，Alfred 也不会自动加载它。

## CLI

本地查询显式指定环境文件；已有环境变量优先于文件。未指定 `--env-file` 时只读取环境变量 `DB_URL`。

```sh
workflow/jtokener-manager/workflow/jtokener-manager.alfredui/scripts/cli.mjs \
  --env-file workflow/jtokener-manager/.env \
  billing summary --start 2026-12-09 --end 2026-12-09 --output-format json

workflow/jtokener-manager/workflow/jtokener-manager.alfredui/scripts/cli.mjs \
  --env-file workflow/jtokener-manager/.env \
  billing summary --preset month --output-format json
```

预设值：`today`、`yesterday`、`last7days`、`month`；其中 `month` 表示本月 1 日至今天。`--preset` 与 `--start` / `--end` 互斥。JSON 报告默认输出原始精度的金额字符串；`--output-format ui` 输出 Alfred JSON Actions，供 UI 脚本使用。

## 金额与日期口径

| 渠道 | 消费 | 退款／冲正 | 净支出 |
| --- | --- | --- | --- |
| JT | `type='消耗'` 的 `cost` 合计 | `type='退款'` 的正数 `cost` 合计 | 消费减退款 |
| MYU | `type='消费'` 中正数 `quota` 合计 | 同类型负数 `quota` 的绝对值合计 | 消费减冲正；系统赠送不计入 |
| ME | 所有状态的 `total_cost` 积分合计 × `0.0099` | 金额固定为 0；`REFUNDED` 只统计状态笔数 | 等于换算后的消费 |

三个渠道对应三张表；`jt_billing.channel` 是 JT 内部细分维度，第一版不按它分组。数据来自已经导入的账单，不会自动从渠道平台同步。

当前三张表的时间列均为 `timestamp without time zone`。本工作流按 Asia/Shanghai 的本地账单日期解释这些值，快捷区间也固定使用此时区；若未来导入的文件使用其他时区，应先统一导入规则。查询从开始日零点起，到结束日次日零点前，包含结束当天全部记录。

数据库用 NUMERIC 计算并汇总，ME 先汇总积分再换算；CLI 保留十进制字符串，UI 在最终展示时四舍五入到两位。悬停金额可以查看原始精度，合计也先精确相加再舍入。没有账单时显示三个零金额渠道与明确提示；查询失败清空旧结果并恢复查询按钮。

查询只执行 SELECT，连接设置为只读；数据库账户只需连接权限、public schema 的 USAGE 和三张账单表的 SELECT 权限。连接超时为 5 秒，语句超时为 10 秒；不缓存、不轮询、不输出原始数据库错误或连接凭据。

## 验证记录

2026-12-09：构建、类型检查、5 项基础测试以及 PostgreSQL 集成测试的 5 项业务场景通过。集成测试覆盖实际 SQL、日期边界、退款及系统记录、空结果、ME 状态不调整金额、只读账户、从独立目录运行的打包脚本，以及 UI 实际脚本参数与更新目标。

已用打包后的 CLI 只读核实真实数据库的 2026-12-09 账单：JT `54.715588`、MYU `27.664000`、ME `149.771160`，人民币合计 `232.150748`，UI 格式化后为 `¥232.15`。Alfred 内的窗口布局、键盘操作和节点接入仍需手动验证。
