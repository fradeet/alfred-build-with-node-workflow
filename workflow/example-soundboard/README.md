# Sound Board：TypeScript 示例

[Sound Board Alfred UI Tutorial](https://www.alfredapp.com/help/alfredui/tutorials/sound-board/)

将原示例的 UI Toolkit JSON 配置改为 TypeScript，使用 workspace 内的 `alfred-ui-types` 做静态检查。保留原有 5 行 3 列布局、14 个 macOS 系统音效，以及按钮的 JSON Action。

## 构建

开发环境使用 Node.js >=24 和仓库指定版本的 pnpm。在仓库根目录运行：

```sh
pnpm install
pnpm --filter example-soundboard build
```

`build` 先执行类型检查，再由 Node.js 直接加载 TypeScript 配置，序列化为 Alfred 读取的 JSON，无需 esbuild 或运行时 JavaScript。

```text
src/ui.ts                       # 音效列表、按钮模板和窗口配置
scripts/build.ts                # 生成 UI JSON
original/                       # 原始示例，供对照
workflow/
  info.plist                    # Alfred 维护的工作流定义
  images/about/                 # 工作流使用说明中的图片
  soundboard.alfredui/           # 构建产物，已忽略
    ui.json
```

`soundButton` 使用 `as const satisfies Button`，模板引用使用 `satisfies TemplateReference<typeof templates>`，入口使用 `satisfies ContextualAlfredUI<typeof templates>`。模板名和 `soundname` 参数名从模板定义推导；音效名称集中在只读数组中，通过 `map` 生成模板引用，生成的 JSON 与原示例结构一致。

这里保留 Alfred 原生 `templates` 和 `{param:soundname}` 占位符：TypeScript 在构建时生成配置，Alfred 在运行时展开模板并播放音效。类型包检查配置结构、静态模板引用和参数名称，不校验系统音效是否存在，也不从参数名称猜测其合法枚举。

## 在 Alfred 中使用

将构建后的 `workflow/` 作为完整工作流运行目录，沿用现有同步方式。输入关键词 `soundboard` 打开界面，点击按钮播放对应音效。运行环境需要 macOS 和支持 UI Toolkit 的 Alfred / Powerpack；最终运行目录无需 Node.js 或 `node_modules`。

`info.plist` 沿用原示例，通过相对路径 `soundboard.alfredui` 加载生成的 UI。构建只更新 UI JSON，不改写工作流定义或内嵌说明，也不会安装到 Alfred。需要安装包时可在 Alfred 中导出 `.alfredworkflow`。
