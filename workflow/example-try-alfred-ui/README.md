# Try Alfred UI：TypeScript 示例

将原示例的界面、窗口事件与三个 JXA 脚本迁移到 TypeScript，使用 workspace 内的 `alfred-ui-types` 检查界面配置和脚本返回的 JSON Actions。保留左右编辑与预览布局、实时渲染、格式化、自动 / Fit / Centre 布局，以及上次编辑内容和设置的持久化。

## 构建与验证

开发环境需要 Node.js >=24 和仓库指定版本的 pnpm。在仓库根目录执行：

```sh
pnpm install
pnpm --filter example-try-alfred-ui build
pnpm --filter example-try-alfred-ui test
```

`build` 先执行严格类型检查，再生成 UI JSON，并用 esbuild 将三个脚本分别打包为独立、可执行的 JXA 文件。构建保留 `#!/usr/bin/osascript -l JavaScript` 和全局 `run(argv)` 入口，运行时继续使用 macOS 原生剪贴板和 `NSJSONSerialization`，因此保留尾随逗号的宽松解析行为；Format 仍使用严格的 `JSON.parse`，保留键顺序并提示尾随逗号。

```text
src/
  ui.ts                         # 界面配置
  window-events.ts              # preload / launched / quit 事件
  jxa.ts                        # 本示例使用的原生桥接类型和方法
  settings.ts                   # 布局选项与校验
  scripts/
    init-editor.ts              # 输入、剪贴板、上次内容、默认模板
    render.ts                   # 渲染、格式化和反馈
    settings-buttons.ts         # 实时渲染与布局按钮状态
scripts/
  build.ts
  workflow.test.ts
original/                       # 保留原始示例作对照
workflow/
  info.plist                    # Alfred 维护的工作流定义
  icon.png
  images/about/
  LICENSE                       # 构建时复制仓库许可证
  try.alfredui/                  # 构建产物，已忽略
    ui.json
    scripts/{init-editor,render,settings-buttons}
```

界面中的窗口事件在构建时内联。相较原始 JSON，实时渲染变量的默认值改为协议要求的字符串 `"1"`，退出时保存编辑内容改用显式 `type: "json"` 动作。渲染器还会对非组件 JSON（如 `null`、数组或数字）显示 Invalid JSON，避免原脚本直接报错。用户提供的组件内容交由 Alfred 解释，不在编辑器中添加完整的组件 Schema 校验。

回归测试对比原始 JXA 与构建脚本的输出，覆盖空输入、无效 JSON、窗口根组件、自动和手动布局、格式化键顺序、尾随逗号、按钮状态和初始化输入。测试从临时运行目录直接执行产物，使用最小 PATH，不依赖源码或 `node_modules`；同时检查界面结构、脚本引用和 plist 是否保留。沙箱不允许访问 `NSPasteboard` 时，初始化测试会明确跳过；应在允许读取剪贴板的 macOS 环境执行完整验证。测试只读取剪贴板，不修改其内容。

## 在 Alfred 中使用

将构建后的 `workflow/` 作为完整工作流运行目录，沿用现有同步方式。输入默认关键词 `tryaui` 打开界面，也可使用 Universal Action 传入选中的 JSON，或自行配置 Hotkey。初始内容按输入、剪贴板、上次编辑内容、工作流配置中的默认模板依次选择能解析的 JSON。

运行环境需要 macOS 和支持 UI Toolkit 的 Alfred / Powerpack。最终运行目录不需要 Node.js 或第三方运行时依赖。`original/` 仅用于开发对照，无需同步。

构建只更新 `try.alfredui/` 和许可证，不覆盖 `info.plist`、Alfred 内的说明或配置，也不会安装工作流。需要安装包时可在 Alfred 中导出 `.alfredworkflow`。自动测试不代替 Alfred 内的窗口、点击和持久化交互验证。
