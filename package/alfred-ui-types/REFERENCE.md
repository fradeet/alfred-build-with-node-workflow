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
