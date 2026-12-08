# 脑图编辑器 · Mind Map Editor

[简体中文](README.md) · [English](README.en.md)

开源在线脑图编辑器。在浏览器里新建、整理和编辑思维导图，直接打开和保存 XMind（`.xmind`）文件。可以用它梳理项目计划、会议要点或知识结构。

**[中文 Demo](https://jenson-zhang-linghao.github.io/hump-office-mind/?demo=1)** · [中文编辑器](https://jenson-zhang-linghao.github.io/hump-office-mind/) · **[English Demo](https://jenson-zhang-linghao.github.io/hump-office-mind/en/?demo=1)** · [English Editor](https://jenson-zhang-linghao.github.io/hump-office-mind/en/)

Demo 会载入「新产品发布」示例。演示改动保留在当前页面，刷新可恢复示例，试做的脑图可以保存为 `.xmind`。

![脑图编辑器主界面，左侧显示主题大纲，中央是双向脑图，底部有画布页签和缩放控件](docs/screenshots/editor.png)

## 产品功能

| 功能 | 可以做什么 |
| --- | --- |
| 中英文界面 | 点击底部画布页签右侧的语言链接。在正式编辑器中切换后可以继续编辑同一份草稿，已有节点内容保留原文。 |
| 编辑与组织主题 | 新增子主题和同级主题，拖动调整层级，复制、粘贴、折叠分支，并通过左侧大纲搜索和定位主题。 |
| 多选与批量插入 | 按住 `Ctrl` 或 `⌘` 逐个点击，或从空白处拖动框选。右击任一选中节点即可打开插入菜单，对所选节点批量添加内容。 |
| 补充内容与关系 | 插入备注、标签、网页链接、图片、图标和贴纸。使用 LaTeX 公式、关联线、概要和外框表达节点之间的关系。 |
| 布局与外观 | 选择双向脑图、逻辑结构图、组织结构图、分层目录或时间轴。脑图主题分为经典、深色和朴素，节点可单独设置字体、字号、形状和配色。 |
| 多画布与视图 | 在同一个文件内创建多个画布，右击页签可添加、重命名和删除。拖动画布空白处可平移整图，使用底部滑块、百分比菜单或滚轮缩放。 |
| XMind 文件 | 导入现代 XMind 文件和 XMind 8 文件，编辑后保存为现代 `.xmind`。浏览器还会保存可恢复的草稿。 |

## 产品截图

### 多选节点与批量插入

示例中选中了「需求确认」和「发布版本」，为两者添加了标签、外框和概要。右键菜单显示本次操作选中了两个节点。

![编辑器的插入工具栏、节点右键菜单，以及带有发布前标签、共享外框和发布就绪概要的两个节点](docs/screenshots/node-insert.png)

### 脑图主题预览

可以在主题菜单里预览配色，随时点击「默认主题」回到松绿经典。节点主题也有「默认」选项，恢复后会跟随当前脑图的配色。

![深色画布上的脑图主题菜单，显示经典、深色、朴素分类与默认主题按钮](docs/screenshots/themes.png)

## 工作原理

GitHub Pages 提供静态应用文件。XMind 文件的解析、编辑和重新打包都在浏览器中完成。

```mermaid
flowchart LR
    A["打开 XMind 文件"] --> B["画布与主题树"]
    C["新建脑图"] --> B
    B <-->|"渲染与编辑"| D["SVG 画布与工具栏"]
    B --> E["IndexedDB 草稿"]
    E -->|"刷新后恢复"| B
    B --> F["保存为 .xmind"]
```

1. **解析文件。** JSZip 在浏览器中打开 `.xmind` 压缩包。现代文件读取 `content.json`，XMind 8 文件读取 `content.xml`。读入的画布、主题层级、样式和资源会转换为编辑器的数据结构。
2. **排版与编辑。** 项目内维护的 Simple Mind Map 引擎负责节点布局、连线和 SVG 渲染。工具栏和右键菜单把用户操作交给引擎，主题大纲与画布共享当前选择。
3. **保存草稿。** 编辑器通过 IndexedDB 保存脑图数据、可用于重新打包的原文件，以及浏览器支持时的文件句柄。重新打开同一浏览器中的同一站点，可以继续编辑草稿。
4. **写出 XMind。** 保存现代文件时，编辑器按画布和主题 ID 合并修改，保留仍适用的原文件数据和资源，再生成 `.xmind` 压缩包。浏览器获得文件写入权限后可以保存回原文件，也可以用「另存为」生成副本。浏览器缺少文件写入能力时，保存会下载 `.xmind` 文件。

### XMind 兼容范围

- 支持多画布、普通主题层级、图片、纯文本备注、标签、网页链接以及可映射的布局和样式。
- 部分彩色旗帜、优先级和进度写入 XMind 原生标记。其他图标和 LaTeX 公式通过编辑器扩展保存，重新用本编辑器打开时可恢复。
- 原文件能保留部分高级对象，例如浮动主题。XMind 8 文件保存后会转为现代格式，旧版布局、样式和高级对象可能发生变化。

## 快速上手

1. 打开[在线 Demo](https://jenson-zhang-linghao.github.io/hump-office-mind/?demo=1) 试用示例，或前往[在线编辑器](https://jenson-zhang-linghao.github.io/hump-office-mind/)新建、打开自己的脑图。
2. 双击主题编辑文本，按 `Tab` 新增子主题，按 `Enter` 新增同级主题。拖动空白处平移画布，按住 `Ctrl` 或 `⌘` 再拖动可框选节点。
3. 点击顶部的「保存」或按 `Ctrl/⌘ + S` 保存。要生成副本时，使用「另存为」或 `Ctrl/⌘ + Shift + S`。

## 本地运行与开发

### 通过 npm 启动

安装 Node.js 22 或更新版本后，运行以下命令启动本地编辑器。

```sh
npx @hump-office/mind
```

在浏览器打开 [简体中文](http://127.0.0.1:49382/) 或 [English](http://127.0.0.1:49382/en/)。如果默认端口被占用，可以用 `npx @hump-office/mind --port 8080` 更换端口。

### 从源码运行

用 Python 启动仓库中的静态站点。

```sh
git clone https://github.com/jenson-zhang-Linghao/hump-office-mind.git
cd hump-office-mind
python3 -m http.server 49382 --bind 127.0.0.1 --directory dist
```

修改引擎、中文页面或翻译后，运行以下命令重新构建引擎、生成英文页面并更新站点地图。

```sh
npm ci
npm run build
```

| 代码位置 | 用途 |
| --- | --- |
| [`dist/app.mjs`](dist/app.mjs) | 工作区状态、工具栏、右键菜单和文件操作。 |
| [`dist/xmind.mjs`](dist/xmind.mjs) | XMind 导入、数据映射和压缩包生成。 |
| [`dist/storage.mjs`](dist/storage.mjs) | IndexedDB 草稿存取。 |
| [`dist/index.html`](dist/index.html) 与 [`dist/i18n.mjs`](dist/i18n.mjs) | 中文页面模板和英文翻译。 |
| [`scripts/build-locales.mjs`](scripts/build-locales.mjs) | 生成英文页面、各语言页面的搜索元数据和站点地图。 |
| [`engine/browser.mjs`](engine/browser.mjs) | 引擎入口，注册拖拽、框选、触控和关联线等插件。 |
| [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) | 推送到 `main` 后运行构建并将 `dist/` 部署到 GitHub Pages。 |

## 开源许可

本项目采用 MIT 许可证。[查看许可证](LICENSE)

项目包含 Simple Mind Map 0.9.0 的源码副本，浏览器端使用 JSZip 读写压缩包、KaTeX 渲染公式。第三方组件适用各自的许可证，相关声明随源码和构建产物提供。[Simple Mind Map](https://github.com/wanglin2/mind-map) · [引擎许可证](engine/LICENSE) · [JSZip 许可证](dist/vendor/jszip.LICENSE.markdown)
