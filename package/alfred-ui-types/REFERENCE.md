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
| 4. DataView | 待实施 | 单元格局部作用域、绑定、行契约与过滤、增量操作 |
| 5. 变量与处理阶段 | 待实施 | 显式变量契约、占位符值类型、作用域与 Pulse 检查 |
| 6. 全局诊断 | 待实施 | 唯一性、窗口条件、布局和范围诊断；独立运行时校验模块 |

基础协议声明保持兼容。`defineUI()` 提供编译期检查和原样返回配置的函数，不执行运行时校验，也不把动态 UI 的初始结构视为全生命周期状态。边界行为未确认时采用提示或记录，不将其提升为原生解析错误。

第三阶段新增 `references.d.ts`：按 [Getters](https://www.alfredapp.com/help/alfredui/properties/getters/)、[Functions](https://www.alfredapp.com/help/alfredui/actions/json/functions/)、[Insert](https://www.alfredapp.com/help/alfredui/actions/json/insert/)、[Replace](https://www.alfredapp.com/help/alfredui/actions/json/replace/) 关联静态目标，更新仍沿用组件元信息的投影边界。Registry 解析已知内联模板的参数和 id / constraints 覆盖，不扫描未执行动作中的未来组件或 DataView 单元格；文件与动态 ID 需要显式契约。窗口 ID 单独映射到函数目标。

`ReferencedAlfredUI` 是已定义对象的第二遍纯类型检查，检查嵌套事件/菜单/快捷键及 JSON 回调。getter 名称检查与占位符处理阶段、值类型检查分开；后两者属于第五阶段。动态状态、重复 ID 与超过递归上限的结构仍不保证。API、限制与使用示例见 README 的“组件 ID 与动作引用”。

2026-12-03：新增 `defineUI()` 和 `StrictAlfredUI`，组合基础协议、上下文和引用检查；从同一输入推导模板表与 Registry，递归检查保留在输入类型中的额外键。`const` 类型参数保留字面量，单个配置参数先用 `StrictAlfredUI` 判断是否有效，仅在失败后投影 `UIError<路径, 原因>` 到错误字段；无法细分的联合关系保留整体错误，不能因诊断投影丢失信息而接受非法配置。声明继续使用 TypeScript 5.0 语法。`defineUI.withReferences<Additional>()` 允许补充外部引用契约。包附带无依赖的 CommonJS `index.js`，同时支持 ESM 命名导入；运行时不遍历或修改配置。此入口不新增协议约束，也不补齐第四至第六阶段的动态校验。
