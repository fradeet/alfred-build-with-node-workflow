# 协议依据与覆盖范围

核对日期：2026-12-02。依据为 [Alfred UI Toolkit 官方文档](https://www.alfredapp.com/help/alfredui/)，保留 JSON 字段名及其英式拼写。

## 来源

| 声明文件 | 官方依据 |
| --- | --- |
| `config.d.ts` | [ui.json](https://www.alfredapp.com/help/alfredui/ui-json/)、[Window](https://www.alfredapp.com/help/alfredui/window/)、[Variables](https://www.alfredapp.com/help/alfredui/variables/)、[Pulse](https://www.alfredapp.com/help/alfredui/pulse/)、[Log](https://www.alfredapp.com/help/alfredui/log/)、[Debug](https://www.alfredapp.com/help/alfredui/debug/) |
| `values.d.ts` | [Properties](https://www.alfredapp.com/help/alfredui/properties/)、[Colour](https://www.alfredapp.com/help/alfredui/properties/colour/)、[Font](https://www.alfredapp.com/help/alfredui/properties/font/)、[Image](https://www.alfredapp.com/help/alfredui/properties/image/)、[Placeholders](https://www.alfredapp.com/help/alfredui/placeholders/) |
| `layouts.d.ts` | [六种 Layouts](https://www.alfredapp.com/help/alfredui/layouts/)、[Constraints](https://www.alfredapp.com/help/alfredui/layouts/constraints/) |
| `components.d.ts` | [Components 及各组件子页](https://www.alfredapp.com/help/alfredui/components/)、[Shared Properties](https://www.alfredapp.com/help/alfredui/components/shared-properties/)、[File](https://www.alfredapp.com/help/alfredui/components/file/)、[Templates](https://www.alfredapp.com/help/alfredui/templates/) |
| `events.d.ts` | [Events](https://www.alfredapp.com/help/alfredui/events/)、[Shortcut](https://www.alfredapp.com/help/alfredui/properties/shortcut/)、[Menu](https://www.alfredapp.com/help/alfredui/properties/menu/) |
| `actions.d.ts` | [Actions](https://www.alfredapp.com/help/alfredui/actions/)、[JSON Actions 及全部命令子页](https://www.alfredapp.com/help/alfredui/actions/json/) |
| `data.d.ts` | [DataView](https://www.alfredapp.com/help/alfredui/components/dataview/)、[Basic Provider](https://www.alfredapp.com/help/alfredui/components/dataview/providers/basic/)、[Basic Filter](https://www.alfredapp.com/help/alfredui/components/dataview/filters/basic/) |

## 文档不一致的处理

- 顶层 `ui.json` 属性表未列出 `window`；Window 文档和完整教程均将其作为顶层对象，故定义 `AlfredUI.window`，其中 `root` 必填。
- `variablesconfig.default` 的属性类型为 STRING，但默认值写为 null；采用 `string | null`。初始 `variables` 与模板参数保留任意 JSON 值，不套用 Script Filter 的字符串变量限制。
- `ui.json.variables` 的脚本环境说明与 Variables 页的 `scriptenv: false` 默认值表述不同；变量配置采用专门 Variables 页声明的默认值。
- Menu 示例出现 `Separator`，但属性枚举为小写 `separator`；采用小写。
- TextField 示例出现未列入其属性表的 `bordertype`；该字段按属性表只用于 TextArea，TextField 使用 `bordered`。
- Progress 示例出现 `color`，属性表为 `colour`；采用 `colour`。
- PasswordField 示例有 `trigers` 拼写错误；采用 Events 属性表中的 `triggers`。
- PasswordField 的 `text` 被明确描述为 getter，并要求不要预设；它不作为配置字段导出，动作中仍可通过 `{value:id.text}` 读取。
- Remove 示例出现未列入属性表的 `relayout`；删除成功本就自动重新布局，声明只包含文档列出的 `ids`。
- OpenDialog 属性表将 `filetypes` 定义为数组，官方多个示例使用单字符串；兼容两种形式，尚未在 Alfred 原生界面中验证。
- PopupMenu 的 `menu` 属性写作 MENU，但其示例和公共菜单属性均为数组；采用菜单项数组。
- Font.size 属性标作 ENUM，但列出像素数并有数字示例；接受数字与系统字号字面量。
- DataView 的说明文字提及 `behaviour.allowemptyselection`、`modifydata`，正式属性表定义为 `behaviour.selection.allowempty`、`data.modify`；采用属性表路径。
- Window 的 `dark` 外观描述误写为 light；类型保留明确的 `dark` 枚举，注释按其含义说明。

## 初始配置与更新

初始 `BasicDataProvider.src` 必填；运行时使用 `BasicDataProviderUpdate`，可仅提交 `modify`。初始 `Pulse.src` 必填；运行时 `PulseUpdate` 可仅设置 `interval`。这些区别依据官方数据修改及禁用 Pulse 的用例。

`Colour` 的 `{ dark, light }` 对象形式依据仓库中导入的 SF Symbols Browser 示例（`workflow/example-sf-browsers/original/symbolsbrowser.alfredui/ui.json`）；在线 Colour 文档尚未列出这一形式。图片 `src` 仍按在线文档声明为必填；迁移示例对后续动态赋值的图片显式使用空字符串初始化。

`ComponentUpdate` 合并各组件属性的合法值，排除组件身份字段 `type` / `id`；组件种类变更通过 `replace` 表达。这是本包对更新与替换用途的建模边界，官方 Update 页面没有逐项列出动态属性支持矩阵。目标组件是否接受某个更新字段仍由 Alfred 决定。

## 后续维护标准

新增字段时同时核对类型、必填性、默认值、可空语义、数值约束、占位符阶段、getter 和平台条件，并补充对应 JSDoc。新增组件或动作时补充正向示例与有意义的错误用例。文档无法确定的行为先记录依据与局限，不通过任意字符串或 `any` 绕过检查。

## 关联类型实施进度

2026-12-03：新增纯声明的 `component-spec.d.ts` 和 `inference.d.ts`。元信息重新核对各组件页的 getter、函数和事件标记；未列出的事件能力保留 unknown，不据此拒绝输入。更新类型按完整协议组件投影，排除 type / id，DataView.data 使用增量更新类型；这不扩展原生 setter 的证据范围。

父布局约束依据 [Constraints](https://www.alfredapp.com/help/alfredui/layouts/constraints/)；模板实例省略约束的规则依据 [Templates](https://www.alfredapp.com/help/alfredui/templates/) 的覆盖行为。持久化依赖依据 [ui.json](https://www.alfredapp.com/help/alfredui/ui-json/) 的 bundleid 要求。参数暂保留 JSONValue，不推断参数值类型，也不展开模板间转发。

| 阶段 | 状态 | 内容 |
| --- | --- | --- |
| 1. 组件元信息 | 完成 | 统一配置、更新投影、getter、函数和已确认事件；正反类型测试 |
| 2. 局部关联 | 完成 | 模板名与参数、独立 picker 选项推导、递归父布局约束、persist → bundleid；Sound Board 接入 |
| 3. 组件引用 | 完成 | ID Registry、getter 路径与 self、按目标组件约束操作；纯类型二次检查入口 |
| 4. DataView | 已实现静态契约 | 单元格局部作用域、绑定路径、业务行契约、过滤与增量更新；选择保留 null、UID 保持开放 |
| 5. 变量与处理阶段 | 已实现显式入口 | 变量名称/值契约、getter 值类型、处理阶段和 Pulse 检查；脚本与文件声明不代替运行时校验 |
| 6. 全局诊断 | 部分实现 | 确定元组唯一性、模板循环、可选窗口与部分字面量诊断；完整范围和运行时校验器仍不提供 |
| 7. Typestate | 已实现静态迁移 | 完整树状态、固定命令顺序、同步动作及声明的脚本结果；动态/异步边界显式保留 unknown |

基础协议声明保持兼容。`defineUI()` 提供编译期检查和原样返回配置的函数，不执行运行时校验，也不把动态 UI 的初始结构视为全生命周期状态。边界行为未确认时采用提示或记录，不将其提升为原生解析错误。

第三阶段新增 `references.d.ts`：按 [Getters](https://www.alfredapp.com/help/alfredui/properties/getters/)、[Functions](https://www.alfredapp.com/help/alfredui/actions/json/functions/)、[Insert](https://www.alfredapp.com/help/alfredui/actions/json/insert/)、[Replace](https://www.alfredapp.com/help/alfredui/actions/json/replace/) 关联静态目标，更新仍沿用组件元信息的投影边界。Registry 解析已知内联模板的参数和 id / constraints 覆盖，不扫描未执行动作中的未来组件或 DataView 单元格；文件与动态 ID 需要显式契约。窗口 ID 单独映射到函数目标。

`ReferencedAlfredUI` 是已定义对象的第二遍纯类型检查，检查嵌套事件/菜单/快捷键及 JSON 回调。getter 名称检查与占位符处理阶段、值类型检查分开；后两者属于第五阶段。动态状态、重复 ID 与超过递归上限的结构仍不保证。API、限制与使用示例见 README 的“组件 ID 与动作引用”。

2026-12-03：新增 `defineUI()` 和 `StrictAlfredUI`，组合基础协议、上下文和引用检查；从同一输入推导模板表与 Registry，递归检查保留在输入类型中的额外键。`const` 类型参数保留字面量，单个配置参数先用 `StrictAlfredUI` 判断是否有效，仅在失败后投影 `UIError<路径, 原因>` 到错误字段；无法细分的联合关系保留整体错误，不能因诊断投影丢失信息而接受非法配置。声明继续使用 TypeScript 5.0 语法。`defineUI.withReferences<Additional>()` 允许补充外部引用契约。包附带无依赖的 CommonJS `index.js`，同时支持 ESM 命名导入；运行时不遍历或修改配置。此入口不新增协议约束，也不补齐第四至第六阶段的动态校验。

2026-12-04：增加显式 `UIContract`、`withContract()`、变量/处理阶段/单元格推导和 `defineActions()`。普通 defineUI 保留原有开放变量与 getter 名称检查边界，同时增加静态 picker 选择、已实例化模板结果和确定元组 ID 冲突检查；契约入口使用逐阶段迁移检查内联 JSON 动作。`TemplateParameters` 保持原有 JSONValue 投影，另增 `TypedTemplateParameters`。

状态迁移以完整树为来源，Registry 是派生结果。删除移除后代；替换采用官方 retainids 默认值和实例 ID；插入/替换关联父布局；布局与选项修改供后续状态使用。JSON 命令顺序依据 [JSON Actions](https://www.alfredapp.com/help/alfredui/actions/json/)，不是 JS 属性插入顺序。父子目标在同一映射中的顺序未确认，因此作为本库严格检查规则拒绝，不声称 Alfred 必然报解析错误。

JSON 命令直接 getter 的阶段限制、变量捕获和 file/fileraw 的区别依据官方占位符及 JSON Actions 文档；finish 使用其文档说明的动态参数。脚本 argv 序列化与异步约束依据 [Actions](https://www.alfredapp.com/help/alfredui/actions/)。对话框取消与延后回调不视为必然完成；无声明脚本、动态命令和 async 带来 unknown 生命周期，不能继续假定初始树有效。

DataView.selected 的行对象依据官方 Actions 中 basket_list.selected.name 的示例，以及 DataView 页面关于空选中项为 null 的说明。基础元信息保留开放 JSONObject；显式 rows 契约才关联业务字段与绑定字段。getter 类型不收窄到初始 UID 或初始选中项。setter 仍是已有协议投影，未扩展为实测原生支持矩阵。

`UIDiagnostics` 是可选的纯类型诊断联合。borderless/toolbar、cornerradius 等结果是属性生效条件提示；DataView 列数范围提示描述 Alfred 的限制行为，均不自动升级为错误。动态数组不能证明 ID 唯一性，超出树分析深度以 uncertainty 记录。独立运行时校验模块仍作为后续可选工作，不随本次类型增强引入。

本次性能抽查使用仓库安装的编译器：变更前原类型用例 Check time 约 0.44 秒、132 万次实例化；新增声明后的原消费用例（含新的 ESM/CJS 导入检查）约 0.57 秒、209 万次实例化。完整新套件还包含状态分支、局部绑定与失败诊断用例，约 4 秒、778 万次实例化；它与原套件覆盖范围不同，不直接比较总时间。以上是本机单次观测，不作为稳定性能承诺。普通数组和宽泛模板源不强行展开，以避免泛型声明出现过深实例化。

2026-12-05：修正评审发现的八类边界，回归见 `test/review-regressions.ts`，字段级错误位置另由真实编译器诊断测试验证。

- 初始变量按原始 JSON 验证契约，字符串不触发占位符处理；动态动作变量的处理规则保持原阶段语义。
- picker 的选择集合使用预处理结果，未知选项放宽为 string。getter 不使用后续变量赋值重新解释旧选项绑定。分隔符继续不贡献选项值，变量和 fileraw 的返回内容不重复处理。
- nullable 路径查询先确认非空部分的路径有效，再传播 null / undefined；空值不能使不存在的路径合法。
- async 和 retainids 先解析布尔值，缺省分别为 false 和 true。异步可能性不再被当作同步结果；retainids 不确定时保留身份分支，显式新组件 ID 保持优先。
- finish 的引用检查移动到最后的 FinishStep，使用前序命令处理后的状态，不再用初始树预检。输出契约只增加数据形状检查，不改变 getter 合法性。依据 [JSON Actions 执行顺序](https://www.alfredapp.com/help/alfredui/actions/json/) 和 [finish 参数](https://www.alfredapp.com/help/alfredui/actions/json/finish/)。
- 动态函数命令和 ids 映射解析后再检查目标、函数和窗口关闭效果；无法排除关闭时生命周期保持不确定，确定的非关闭窗口函数可以保留 active。
- update.components 复用布局约束规则，按合并后的有效父布局检查；新 layout 在本次更新阶段处理，旧布局中的占位符不会因后来变量赋值而重新解析。

同日补充回归见 `test/validation-boundaries.ts`：部分动态函数映射及数组逐项检查已知函数能力；动态 finish 在最后执行阶段先校验引用，再保留结果不确定性；picker 的确定空集合保留 never，不再与未解析选项混为 string。字段诊断测试同时覆盖这三类错误。

再次补充的七类边界见 `test/review-validation.ts`：

- 同级 ID 收集、重复检测、Registry 收集及组件编辑采用累积遍历；不冲突的 Registry 条目直接组合，避免深层 Merge 链。100 个同级组件覆盖创建、查询、更新、删除和重复 ID 检查，嵌套分析边界不变。
- cell.init / selected 先区分占位符与内联 patch；严格入口解析已知占位符再验证绑定，普通入口保留开放边界。变量和 fileraw 的替换结果不再次处理。
- 通用输入检查先确认容器种类和必填键，再检查内部值；模板参数不能用对象或数组绕过标量属性约束。变量赋值按局部 patch 检查。
- 契约校验覆盖 window 及顶层预处理字段；原始变量配置和未实例化模板保持各自处理阶段。
- 完整行占位符在初始数据、整体更新、增量插入和替换中校验引用、业务字段及绑定路径。
- picker 更新 selected 时采用本次 items 或原有绑定；可选 items 兼顾省略 patch 的结果。
- 初始 Pulse 和 JSON Pulse 更新复用参数阶段检查，禁止 getter 和复合变量文本；错误投影保留具体字段路径。

动作契约补充回归见 `test/review-actions.ts`：

- 动态映射先验证目标、已知兄弟条目及完整占位符引用，再丢弃结构确定性；完整命令字符串不再误入可选 ids 的回退路径。已知文件按字段与回调各自的阶段验证，变量返回的对象不重复预处理。
- 普通命令使用对应协议字段检查替换值；对象/数组联合类型查找字段时，其他分支不再把已知属性类型扩大为 unknown。
- 完整组件根占位符先检查协议兼容性，组件文件中的事件不做构建期 getter 求值。
- popupmenu 的菜单属性使用命令阶段，action 和子菜单 action 使用事件上下文，并在前序结构命令之后检查。
- multiselect 先解析布尔值再推导字符串或字符串数组；不确定时保留两种可能。依据 [OpenDialog](https://www.alfredapp.com/help/alfredui/actions/json/opendialog/)。
- 脚本逻辑 args、argv 和 finish 输出契约复用递归展开；标志占位符先解析，不确定时契约须覆盖两种参数布局。finish 比较展开后的有效参数列表。依据 [Actions](https://www.alfredapp.com/help/alfredui/actions/) 和 [Finish](https://www.alfredapp.com/help/alfredui/actions/json/finish/)。
