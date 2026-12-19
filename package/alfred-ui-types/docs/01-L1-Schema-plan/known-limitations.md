# 已知限制与兼容性

目标为 Alfred 6.0.5 的 JSON 协议。TypeScript 检查描述结构和值的静态关系，运行时解析和呈现由 Alfred 完成。

## 局部约束与原生行为

- `SchemaAlfredUI` 检查 bundle ID 与持久化的关系，并将 `SchemaComponent` 用于顶层 window.root 与 templates。`ViewFor` 和 `SchemaComponent` 对从每个根视图出发的前 16 条父子边检查布局关联，根深度为 0。到深度 16 时，该节点仍须满足父视图的要求，其后代回到基础 `View` / `Component` 协议。JSON Action 的 insert、replace、sheet 和 DataView cell 等其他组件槽仍使用基础 `Component`。需要验证这类槽内已知布局时，可单独用 `ViewFor` 或 `SchemaComponent` 声明再组合。已知原生子组件必须满足静态父布局。
- 占位符形式的组件种类保留原有属性支持。增强 Schema 会检查其内联 `components` 中静态已知的布局，动态包装层也计入同一 16 条父子边。若包装层种类未知，则该层的布局属性无法证明它是 view。整个组件或整个子组件数组的占位符仍留待 Alfred 解析。基础 `DynamicComponent`、`Component` 和 `AlfredUI` 可继续用于普通协议赋值。[Placeholders](https://www.alfredapp.com/help/alfredui/placeholders/)
- 深层 UI 可按 `ViewFor` 分段声明，再把有明确类型的子树组合到父视图。测试覆盖 5、10、15、20、30 层的内联视图及 50 层的分段组合。单个 50 层的 `as const` 字面量在基础 `AlfredUI` 上也可能触发 TypeScript 的 TS2321。
- 在已知 border 或 flex 父布局内，模板实例的显式 `constraints` 对象会覆盖模板字段，因此分别必须包含 `region` 或 `grid`。文件组件的 `constraints` 写在引用侧时遵循相同规则。动态组件种类仍可能解析为文件或模板，但它旁边写出的对象约束有可检查的结构。三者均保留省略 `constraints`、完整对象占位符和动态组件占位符。文件页对省略约束后的原生行为没有明确保证。[Templates](https://www.alfredapp.com/help/alfredui/templates/#overriding-constraints-and-id)、[File](https://www.alfredapp.com/help/alfredui/components/file/)、[Constraints](https://www.alfredapp.com/help/alfredui/layouts/constraints/)、[Placeholders](https://www.alfredapp.com/help/alfredui/placeholders/)
- `ComponentUpdate` 汇总跨种类的属性值。它接受单个 ID 的任意已知更新字段以及特定 DataView 增量更新。`ComponentUpdateFor<K>` 按组件分发投影，处理布局字段与具体组件行为。`ComponentUpdate` 的 `layout`、`direction`、`rows`、`cols` 允许独立下发，`ComponentUpdateFor<'view'>` 保留静态布局分支。两者均排除 `type` 和 `id`。原生 setter 支持矩阵、字段被忽略的情况和重排时机仍需原生确认。[Update](https://www.alfredapp.com/help/alfredui/actions/json/update/)
- `ComponentTriggersFor<K>` 提供已确认的组件事件；能力未知时回退通用集合。生命周期、默认 `actioned`、鼠标区域及原生交互决定具体事件会否触发。DataView 的 `changed` 由 `allowempty`、`hover` 和官方示例共同确认。[Events](https://www.alfredapp.com/help/alfredui/events/)、[DataView](https://www.alfredapp.com/help/alfredui/components/dataview/)
- Platform 条件由 Alfred 决定，包括玻璃按钮、窗口装饰、原生键盘快捷键、通知、前后台及独立运行差异。本文的原生行为测试范围仅有应用版本核对，未自动操作原生 UI。[Button](https://www.alfredapp.com/help/alfredui/components/button/)、[Window](https://www.alfredapp.com/help/alfredui/window/)

## 数据与预处理

- `number` 可表示整数或小数，不能表达有限性或区间。属性注释记录合法数值和裁剪规则。字符串颜色、路径、URL、快捷键、UTI、正则及变量输入索引仍有运行时语义。[Properties](https://www.alfredapp.com/help/alfredui/properties/)
- 完整占位符有模板字面量类型。字符串值允许复合文本，任意 `string` 内的占位符拼写或阶段无法穷举。成对花括号也不证明路径、ID 或变量存在。普通预处理布尔字段会拒绝 getter 或复合字符串；`bundleid`、`variablesconfig`、`variables`、`args`、`action.src`、`data.filter` 仍依各自处理阶段建模。Pulse 参数数组的元素为普通字符串，文档只确认完整变量占位符。[Placeholders](https://www.alfredapp.com/help/alfredui/placeholders/)、[Pulse](https://www.alfredapp.com/help/alfredui/pulse/)
- 模板文件、文件组件、外部数据及动态种类无法由 Schema 展开。文件或模板可能在展开前已有约束。由变量计算的 ID、数据行的协议外字段、运行时替换和执行命令后的引用合法性由使用者处理。[File](https://www.alfredapp.com/help/alfredui/components/file/)、[Templates](https://www.alfredapp.com/help/alfredui/templates/)
- 对象字面量可检查多余字段；已赋值对象、展开和开放字典按 TypeScript 结构类型规则赋值。例如可先检查 `Button` 再组合 `Component`。动态 kind 分支只证明字段值符合可能的原始类型，保留解析后的组合边界。

## 文档不一致

- `ui.json` 属性表未列 `window`，Window 页与教程确认其位置；`variablesconfig.default` 同时列字符串和 null 默认，声明兼容两者；脚本环境默认值采用 Variables 专页。
- PasswordField 示例写 `trigers`，Speak the Text 和 Web Browser 教程写 `trigger`，统一按 Events 表采用 `triggers`。TextField 表使用 `bordered`，Progress 表使用 `colour`，Remove 表只列 `ids`。经修订的片段见 [官方 fixture](../../test/schema/official.ts)。
- `opendialog.filetypes` 属性表是数组，官方示例也使用单字符串，声明接受两者。PopupMenu 表写 MENU，实例和共享属性使用数组。菜单分隔符类型依属性枚举采用小写 `separator`。[OpenDialog](https://www.alfredapp.com/help/alfredui/actions/json/opendialog/)、[PopupMenu](https://www.alfredapp.com/help/alfredui/actions/json/popupmenu/)、[Menu](https://www.alfredapp.com/help/alfredui/properties/menu/)
- DataView 正式字段为 `behaviour.selection.allowempty`、`data.modify`；说明文字的替代拼写不进入协议。样例里的 `uid` 支持选择和行修改，行保持开放 JSON 字典。[DataView](https://www.alfredapp.com/help/alfredui/components/dataview/)
- Window Resize 表列数值和 `auto`，正文还规定 null 或缺省保留当前尺寸。保留声明原有的 null 行为。颜色沿用 SF Symbols Browser 中未在在线属性表列出的 `{ dark, light }` 形式。[Window Resize](https://www.alfredapp.com/help/alfredui/actions/json/window/)、[Colour](https://www.alfredapp.com/help/alfredui/properties/colour/)

## 兼容性决定

- `View`、`Component`、`AlfredUI` 保留原签名。`AlfredUI` 仍可由接口扩展和声明合并。直接用递归布局规则替换 `View` 的试验使旧 `defineUI` 的诊断超过 1 MiB，破坏字段诊断测试，故采用明确的局部类型。迁移时可逐个用 `ViewFor` 检查组件，或用 `SchemaAlfredUI` 检查顶层文档。
- `PasswordField.text` 作为显式禁止的配置键，从变量赋值也不能预设。读取继续通过 `ComponentGettersFor<'passwordfield'>`。`ComponentTriggersFor<'dataview'>` 现在返回已确认的 `changed`。需要表达通用事件时使用 `EventTrigger` 或 `Event`。`PickerFor` 对宽泛项、动态项和值保留开放字符串，旧工厂的 `Input<ItemValue<Items[number]>>` 仍可直接赋给 `selected`。四个现有 workspace 消费者通过类型检查，均未改调用。
- 声明只公开根、`/schema` 和 `/context` 路径。审计未发现仓库对旧根内部文件的相对导入；子路径不提供 JS。
- 经用户确认，包的最低支持版本为 TypeScript 5.9.3。原支持目标下的 5.0.4 实测在根与 Context 的 Registry 展开处触发 TS2589，随后影响 `ValueReference` 和部分复杂的 `defineUI` 调用。独立 Schema 当时通过。Context 保留原算法和签名。[回归基线](./schema-audit.md)
