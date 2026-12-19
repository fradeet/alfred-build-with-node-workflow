# SF Symbols Browser：TypeScript 示例

[SF Symbols Browser](https://alfred.app/workflows/alfredapp/sf-symbols-browser/)

将已有 SF Symbols Browser 的 UI Toolkit JSON 配置改为 TypeScript，使用 workspace 内的 `alfred-ui-types` 做静态检查。搜索、方向键导航、选中预览和回车复制名称沿用原示例。

## 构建

开发环境使用 Node.js >=24 和仓库指定版本的 pnpm。在仓库根目录运行：

```sh
pnpm install
pnpm --filter example-sf-browsers build
```

`build` 先执行类型检查，再由 Node.js 直接加载 TypeScript 配置并序列化为 JSON。这里不需要将 TypeScript 编译成运行时 JavaScript，也不需要 esbuild。

```text
src/ui.ts                       # 窗口入口，导入组件对象
src/components/*.ts             # satisfies 检查的界面与事件配置
resources/symbols.json          # 从原示例复制的静态图标数据
scripts/build.ts                # 生成运行文件
workflow/
  info.plist                    # Alfred 维护的工作流定义
  icon.png
  images/about/
  symbolsbrowser.alfredui/       # 构建产物，已忽略
    ui.json                     # 合并所有组件后的 UI
    resources/symbols.json
```

构建不依赖 `temp/`。修改界面时编辑 `src/`，修改图标数据时编辑 `resources/symbols.json`，然后重新构建。每个组件使用 `as const satisfies TextField / DataView / View`，入口使用 `as const satisfies AlfredUI`；类型导入不会进入最终产物。

原示例的空图片改为显式 `src: ''`，选中条目后仍由 JSON Actions 或数据绑定更新图片。深浅色背景对象原样保留，类型包已补充对应结构。

## 在 Alfred 中使用

将构建后的 `workflow/` 作为完整的工作流运行目录，沿用现有同步方式。`info.plist` 已通过相对路径 `symbolsbrowser.alfredui` 引用生成的 UI，无需改写。运行环境需要支持 UI Toolkit 的 Alfred / Powerpack；最终目录只包含配置和资源，运行时无需 Node.js 或 `node_modules`。

通过默认关键词 `sfs` 打开界面，输入词语筛选符号，使用方向键选择，按回车复制名称。安装包可在 Alfred 中从该工作流导出为 `.alfredworkflow`。

构建不会改写 `info.plist` 或其中的使用说明，也不会安装到 Alfred。原作者与项目地址保留在 `info.plist` 中。
