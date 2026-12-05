# Level 1 验收报告

分支 `feat-workflow-new-api-manager`，基线 `2e26d1dd91eb0838b65952e1d86aec9f04e8d1bc`。macOS arm64、Node 24.16.0、pnpm 10.34.5。目标文档为 2026-12-05 的 Alfred 6.0.5。经用户确认，最终按最低支持的 TypeScript 5.9.3 及仓库锁定的 7.0.2 验收。[回归基线](./schema-audit.md)

## 实施阶段

| Phase | 实际交付 |
| --- | --- |
| 0 | 固定原始工作树、根入口 168 个符号、既有正反测试、四个下游、基准 tarball 和性能。 |
| 1 | 保持行为地迁移至 `schema/`、`context/` 和 `internal/`，增加两个纯类型入口及传递依赖限制。 |
| 2 | Schema 增加布局、持久化、动态 Picker 的局部表达，校对 Getter、事件、更新投影和官方文档。 |
| 3 | 保留具名实体、查询与独立组合入口；使用强类型脚本响应和完整 Schema 文档覆盖这些入口。 |
| 4 | 隔离 Registry、引用、模板、strict 和 diagnostics；保留 `defineUI` 运行时身份及原诊断行为。 |
| 5 | 执行独立编译、完整类型检查、IDE、外部打包消费和三次中位数性能测试。 |
| 6 | 更新 README、REFERENCE、覆盖矩阵、已知限制和迁移指南。 |

## G1–G9

| 门槛 | 状态 | 证据 |
| --- | --- | --- |
| G1 架构独立 | Pass | 以 `schema/index.d.ts` 为唯一根，编译器实际解析的非标准库路径全部位于 Schema 或允许的纯声明目录。逐文件遍历 AST 检查普通导入、重导出、内联类型导入、triple-slash 及声明形状。Schema/Context 无值导出。 |
| G2 API 完整 | Pass | [覆盖矩阵](./api-coverage.md) 登记 368 个官方属性/函数锚点与无锚点协议条目。71 行含 63 行实现并测试、5 行已知限制、3 行需原生确认、0 行 Missing。官方 JSON 探针识别 90 个片段，7 个文档冲突修正后均可编译。 |
| G3 局部正确 | Pass | `test/schema/{local,query,protocol,enums}.ts` 验证布局、变量和 Picker，以及 Getter、函数和事件查询；文件、模板与动态输入有边界用例。 |
| G4 可组合 | Pass | `test/schema/composition.ts` 独立检查响应、Action、Event、Button、Layout、Variables、Component 和 UI。输出可序列化，含一个外部 ID。 |
| G5 类型测试 | Pass | 仓库编译器的 Schema 正负例、官方样例、Context 原回归、字段诊断与 helper 通过。四个 workspace 消费者均通过。 |
| G6 开发体验 | Pass | TypeScript 7.0.2 的原生 API 验证十处完成项、属性文档/类型及字段错误位置；打包后的 5 个 README/REFERENCE TypeScript 示例随入口消费检查。 |
| G7 性能 | Pass | 同样的旧测试根、同样的消费 fixture、三次中位数。见性能表。仓库编译器无 TS2589 / TS2590。 |
| G8 交付包 | Pass | 实际 tarball 在 workspace 外离线安装。TypeScript 5.9.3 和 7.0.2 的根、Schema 与 Context 类型入口通过，根 ESM/CJS 运行时通过。新增运行时依赖为零。 |
| G9 文档 | Pass | README、REFERENCE、覆盖矩阵、已知限制与迁移说明公开。版本与兼容性决定均有证据。 |

## 验证命令

| 命令 | 结果 |
| --- | --- |
| `pnpm --filter alfred-ui-types typecheck` | 退出 0 |
| `pnpm --filter alfred-ui-types test` | 退出 0，Node 测试 5/5 |
| `pnpm --filter example-soundboard --filter example-sf-browsers --filter example-brain-outsourcing --filter example-try-alfred-ui typecheck` | 退出 0，4 个项目通过 |
| `pnpm --filter alfred-ui-types pack --pack-destination <tmp>` | 退出 0 |
| `node test/consumer/verify.mjs <tarball> <tsc-5.9.3> <tsc-7.0.2>` | 退出 0，每个编译器的 NodeNext Schema/混合入口和 Bundler Schema/混合入口均通过，运行时测试 2/2 |
| `node <tsc-5.9.3> -p package/alfred-ui-types/tsconfig.json` | 退出 0，完整类型测试通过 |
| `node test/performance/measure.mjs <baseline-package>` | 退出 0 |

在 workspace 外部用 npm 离线安装打包产物。发布清单仅含声明、根 `index.js`、元数据、许可和说明文档。验证 NodeNext 的 `.mts`、`.cts` 及 bundler 解析，实际执行 Node 的 ESM 和 CommonJS helper、`withReferences`、类型擦除后的 Schema 消费产物。子路径运行时导入均返回 `ERR_PACKAGE_PATH_NOT_EXPORTED`。无新增依赖。

旧版 TypeScript 5.0.4 的失败及其影响已纳入 [回归基线](./schema-audit.md) 与 [兼容性记录](./known-limitations.md#兼容性决定)。

## 性能

`tsc --extendedDiagnostics`，每个配置运行 3 次取中位数。消费的同一份只读 fixture 使用十个组件一组的嵌套 view、事件及 Action，基线版本只存在根入口。全包对比复用同一份基线测试源码和根集；含新增测试的全包单列。

| 编译根 | 入口 | Files | Check（s） | Total（s） | 内存（K） | Types | Instantiations |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 固定旧测试 | 原根入口 | 114 | 0.518 | 0.553 | 188814 | 199737 | 1391275 |
| 固定旧测试 | 重构后根入口 | 117 | 0.519 | 0.549 | 186286 | 186017 | 1320215 |
| 新增后的所有测试 | 重构后全包（含新增测试） | 124 | 0.499 | 0.528 | 195404 | 192864 | 1330429 |
| 10 个叶组件 | 原根入口 | 108 | 0.15 | 0.173 | 81230 | 64629 | 211824 |
| 10 个叶组件 | 重构后根入口 | 111 | 0.16 | 0.188 | 81995 | 64940 | 219630 |
| 10 个叶组件 | 独立 Schema | 104 | 0.143 | 0.166 | 70241 | 40164 | 61751 |
| 10 个叶组件 | SchemaAlfredUI（含局部规则） | 104 | 0.133 | 0.157 | 70749 | 40666 | 64696 |
| 100 个叶组件 | 原根入口 | 108 | 0.155 | 0.18 | 83659 | 67173 | 212078 |
| 100 个叶组件 | 重构后根入口 | 111 | 0.172 | 0.195 | 84435 | 67484 | 219884 |
| 100 个叶组件 | 独立 Schema | 104 | 0.135 | 0.159 | 72793 | 42708 | 62005 |
| 100 个叶组件 | SchemaAlfredUI（含局部规则） | 104 | 0.141 | 0.166 | 73179 | 43571 | 64950 |
| 500 个叶组件 | 原根入口 | 108 | 0.169 | 0.195 | 94383 | 78588 | 213198 |
| 500 个叶组件 | 重构后根入口 | 111 | 0.188 | 0.215 | 95179 | 78898 | 221004 |
| 500 个叶组件 | 独立 Schema | 104 | 0.145 | 0.17 | 83411 | 54123 | 63125 |
| 500 个叶组件 | SchemaAlfredUI（含局部规则） | 104 | 0.153 | 0.182 | 83791 | 56586 | 66070 |
| 1000 个叶组件 | 原根入口 | 108 | 0.222 | 0.251 | 107862 | 92838 | 214598 |
| 1000 个叶组件 | 重构后根入口 | 111 | 0.214 | 0.241 | 108656 | 93148 | 222404 |
| 1000 个叶组件 | 独立 Schema | 104 | 0.169 | 0.195 | 97008 | 68373 | 64525 |
| 1000 个叶组件 | SchemaAlfredUI（含局部规则） | 104 | 0.245 | 0.275 | 97422 | 72836 | 67470 |

根入口同负载的检查时间约为 −4% 到 +11%，实例化次数增加约 4%。完整旧测试的检查时间基本相同，实例化减少约 5%。纯 Schema 比原根入口少约 70% 的实例化。在 1000 个叶组件时，启用递归布局与持久化增加了相对基础 Schema 的检查时间（0.245s 对 0.169s），实例化增加约 5%。增强类型仍在原根同负载时间的 20% 内。两种 Schema 入口均未出现 TS2589 或 TS2590。

## 结论

G1–G9 全部通过。本包在已验收的 TypeScript 版本上达到 Level 1 Schema Release Ready。旧 Context 保留其原有算法与公共签名。交付为工作树改动和本地 tarball。
