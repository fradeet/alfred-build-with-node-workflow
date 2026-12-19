# Level 1 回归基线

基准为 `feat-workflow-new-api-manager` 的 `2e26d1dd91eb0838b65952e1d86aec9f04e8d1bc`。开始时检出后继分支 `update-new-api-manager-20261204`（`12a45613cd4dca3616e3efa794d118711d5becbe`）。两个 HEAD 的包目录无差异。切到目标分支后复跑了基线，保留未跟踪的实施计划。没有锁文件改动。环境为 macOS arm64、Node 24.16.0、pnpm 10.34.5、锁定编译器 TypeScript 7.0.2。目标协议为 2026-12-05 核对的在线 Alfred UI Toolkit 技术文档，对应 Alfred 6.0.5。网页未给协议单独编号，平台门槛按具体 API 记录。[Alfred 变更记录](https://www.alfredapp.com/changelog/)

## 命令结果

| 命令或检查 | 基线 |
| --- | --- |
| `pnpm --filter alfred-ui-types typecheck` | 退出 0 |
| `pnpm --filter alfred-ui-types test` | 退出 0，3 项 Node 测试通过 |
| 四个下游 workspace 的 `typecheck` | 退出 0，Sound Board、SF Symbols Browser、Brain Outsourcing、Try Alfred UI |
| 子包下 `pnpm pack --pack-destination <temp>` | 退出 0，`alfred-ui-types-0.0.0.tgz` |
| 外部解包消费 | NodeNext `.mts`、`.cts` 在 7.0.2 退出 0，根运行时测试 2/2；5.0.4 同样的外部入口退出 2，报告 TS2589 和两处因 Registry 求值失败引起的 TS2322 |
| `tsc --extendedDiagnostics` | 退出 0，三次中位数见下表 |

基线固定测试为 `test/{config,actions,inference,references,strict}.ts`、`test/import.{mts,cts}`、`test/{runtime,diagnostics}.test.mjs`。tarball 有下表中的所有声明源，以及 `exact.d.ts`、`diagnostics.d.ts`、`index.d.ts`、`index.js`、`README.md`、`REFERENCE.md`、`LICENSE`、`package.json`。公开 exports 只有根路径。本仓库消费者通过根名导入，未发现指向旧根声明文件的相对导入。根声明是 CommonJS，ESM 也可命名导入 `defineUI`。唯一运行时导出为 `defineUI`，其命名空间包含 `withReferences<Additional extends ReferenceRegistry>()`。

## 根入口导出清单

表中符号的既有泛型签名以相同 HEAD 的原始声明为准。影响兼容性的关键签名包括 `AlfredUI` 接口、`defineUI<const UI extends AlfredUI>(ui: UI & CheckedInput<UI>): UI`、`StrictAlfredUI<UI extends AlfredUI, Additional extends ReferenceRegistry = {}>`、`TemplateReference<Templates, Parent extends Layout = 'stack'>`、`ContextualComponent<Templates, Parent extends Layout = 'stack'>`、`ContextualAlfredUI<Templates extends Readonly<Record<string, Input<Component>>>>`、`ChildConstraints<L extends Layout>`、`PickerFor<Items extends readonly PickerItem[]>`、`Component*For<K extends ComponentKind>`。

| 声明源 | 接口 | 类型别名、值和命名空间 |
| --- | --- | --- |
| `actions.d.ts` | `ActionBase`, `LogAction`, `ScriptAction`, `JSONAction`, `FunctionAction`, `DynamicAction`, `JSONActions`, `RemoveCommand`, `InsertCommand`, `UpdateCommand`, `ReplaceCommand`, `SheetContent`, `CloseSheetCommand`, `ShareCommand`, `SoundCommand`, `SpeakCommand`, `CopyCommand`, `OpenCommand`, `OpenDialogCommand`, `WindowCommand`, `WindowResize`, `Notification`, `NotificationCommand`, `FunctionsCommand`, `PopupMenuCommand`, `FinishCommand` | `ActionArguments`, `Action`, `PickerFunction`, `TextAreaFunction`, `DataViewFunction`, `WebKitViewFunction`, `WindowFunction`, `ComponentFunction`, `SheetCommand`, `ShowSheetCommand` |
| `component-spec.d.ts` | `ComponentSpecMap` | `ComponentKind`, `ComponentConfigFor`, `ComponentUpdateFor`, `ComponentGettersFor`, `ComponentFunctionsFor`, `ComponentTriggersFor` |
| `components.d.ts` | `ComponentBase`, `Accessibility`, `ViewBorder`, `ViewBase`, `Label`, `Button`, `Checkbox`, `PickerItem`, `Picker`, `TextInsets`, `TextInputBase`, `TextField`, `PasswordField`, `TextBehaviour`, `TextAreaBase`, `TextArea`, `MarkdownArea`, `Progress`, `ImageView`, `DataView`, `WebKitView`, `FileComponent`, `TemplateComponent`, `DataViewUpdateProperties` | `View`, `LabelLineBreak`, `TextAlign`, `ButtonBorderShape`, `Component`, `DynamicComponent`, `ComponentUpdate` |
| `config.d.ts` | `AlfredUI`, `Window`, `Toolbar`, `VariableConfig`, `Pulse`, `PulseUpdate`, `Log`, `Debug` |  |
| `data.d.ts` | `DataViewCell`, `DataViewBehaviour`, `DataViewSelection`, `BasicDataFilter`, `BasicDataProvider`, `BasicDataProviderUpdate`, `DataModify`, `DataInsert`, `DataReplace`, `DataDelete` | `DataRow` |
| `events.d.ts` | `Event`, `Confirmation`, `Shortcut`, `MenuItem` | `EventTrigger` |
| `inference.d.ts` |  | `TemplateParameterNames`, `TemplateParameters`, `ChildConstraints`, `TemplateReference`, `PickerFor`, `ContextualComponent`, `ContextualAlfredUI` |
| `layouts.d.ts` | `GridConstraints`, `Insets`, `Constraints`, `StackLayout`, `BorderLayout`, `FormLayout`, `InlineLayout`, `GridLayout`, `FlexLayout`, `DynamicLayout` | `Layout`, `BorderRegion`, `Position`, `LayoutProperties` |
| `references.d.ts` | `WindowTarget` | `ReferenceRegistry`, `ComponentRegistry`, `UIRegistry`, `ValueReference`, `FunctionActionFor`, `JSONActionsFor`, `ActionFor`, `CheckedAction`, `ReferencedAlfredUI` |
| `strict.d.ts` |  | `StrictAlfredUI`, `defineUI`, `defineUI` |
| `values.d.ts` | `JSONObject`, `Size`, `Font`, `Image` | `JSONValue`, `VariablePlaceholder`, `ConstantPlaceholder`, `FilePlaceholder`, `RawFilePlaceholder`, `ParameterPlaceholder`, `ValuePlaceholder`, `DataPlaceholder`, `PreprocessingPlaceholder`, `PreprocessingText`, `DynamicArgument`, `Input`, `OneOrMany`, `Variables`, `Colour`, `ImageResize` |

根入口未公开 `ExactInput`、`DiagnoseUI` 及 Registry 的实现细节。TypeScript Compiler API 另确认，原 `export type *` 还使 17 个未显式标记公开的声明可从根导入。真实 import 探针复核了这一点。

| 来源 | 兼容别名 |
| --- | --- |
| `components.d.ts` | `StaticComponent`、`UnionKeys`、`UnionValue`、`UpdateSource` |
| `component-spec.d.ts` | `Spec`、`Updates` |
| `inference.d.ts` | `ConstraintProperty`、`ContextView`、`InstanceConstraints`、`InstanceParams`、`ItemValue`、`Native`、`ParamsIn`、`Persistence`、`StaticView`、`StringParams`、`WithConstraints` |

这些别名保留在根。编译器读取旧根的 168 个符号，新根的 171 个符号。新增项为 `SchemaAlfredUI`、`SchemaComponent`、`ViewFor`。`/schema` 和 `/context` 分别公开 137 与 16 个纯类型符号，没有交叉名称。

## 已有边界与待核查项

基础 View 未按父布局限制子组件，基础 AlfredUI 未关联 `persist` 和 `bundleid`。Context 为静态快照，已有函数不遍历或修改传入 UI。旧 PickerFor 对拓宽后的 `PickerItem[]` 可能把 selected 错误收窄；原生 setter 表、字符串预处理和外部文件展开需要各自核证。历史关联类型阶段见 REFERENCE。

## 基线性能

使用 NodeNext、strict、exactOptionalPropertyTypes、skipLibCheck:false，三次中位数。消费场景只编译一个 fixture，含只读树、分组嵌套及 Event → JSONAction → Update。旧包只有根路径，因此只能实测根入口，独立 Schema 的前置信号来自同一 fixture 的根入口测量。

| 编译根 | Check（s） | Total（s） | 内存（K） | Types | Instantiations |
| --- | ---: | ---: | ---: | ---: | ---: |
| 全包原始测试 | .690 | .759 | 185440 | 186713 | 1321236 |
| 10 | .172 | .200 | 81158 | 64629 | 211824 |
| 100 | .177 | .207 | 83672 | 67173 | 212078 |
| 500 | .205 | .235 | 94405 | 78588 | 213198 |
| 1000 | .240 | .270 | 107767 | 92838 | 214598 |
