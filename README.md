# 脑图编辑器

这是一个基于 Simple Mind Map 0.9.0 的本地中文脑图编辑器，支持直接打开、编辑和保存 `.xmind` 文件。浏览器另行保留恢复草稿。

[在线打开脑图编辑器](https://jenson-zhang-linghao.github.io/hump-office-mind/)

## 本地运行

服务运行时，在浏览器打开 [本地编辑器](http://127.0.0.1:49382/)。如需重新启动，在项目目录中运行以下命令。

```sh
python3 -m http.server 49382 --bind 127.0.0.1 --directory dist
```

服务只监听本机回环地址。直接运行现有版本无需安装前端依赖。

## 修改脑图引擎

脑图引擎是项目内维护的一份 [Simple Mind Map 0.9.0](https://github.com/wanglin2/mind-map) 源码，放在 `engine/`。原项目的版权和 MIT 许可证见 `engine/LICENSE`。

可以直接修改 `engine/index.js` 和 `engine/src/`。`engine/browser.mjs` 注册编辑器使用的拖拽、键盘导航、框选和触控插件。修改后在项目根目录构建，再刷新浏览器。

```sh
npm ci
npm run build:engine
```

构建生成 `dist/engine/mind-map.mjs` 和源码映射，并将引擎和打包依赖的许可声明写入生成文件。浏览器加载这个本地构建产物。修改引擎时编辑 `engine/` 下的源文件。

## 保存文件

- 在 Chrome 或 Edge 中打开本地地址。新建脑图后，点 **保存 XMind** 或按 **Ctrl/⌘+S**，选定目录和文件名，之后保存会写入同一个 `.xmind` 文件。
- 通过 **打开** 选择现有文件，授权后可直接保存到原文件。用 **另存为** 或 **Ctrl/⌘+Shift+S** 保存到其他路径。
- 浏览器未提供直接选文件和写入的能力时，会改用浏览器下载。

## XMind 兼容范围

- 导入现代 XMind 文件（`content.json`）和 XMind 8 文件（`content.xml`），支持多画布和普通主题层级。
- 可编辑主题标题、备注、标签、网页链接、标记和颜色，以及添加、删除、移动主题与切换布局。主题填充、文字、边框和连线可分别设色。
- 彩色旗帜、优先级 1–9 和进度使用 XMind 原生标记。原版 Simple Mind Map 的其他图标写入文件扩展，供编辑器重新打开时恢复。
- 保存使用现代 XMind 格式。对现代文件，保存时根据主题 ID 更新原文件，保留未编辑的画布属性、同一画布里仍可用的关联和原始归档资源。浮动主题等高级对象可随原文件保留，编辑器暂不提供其操作界面。
- XMind 8 转换以主题、纯文本备注、网页链接、标签和可识别的本地图片为主。布局、旧版样式及高级对象可能发生变化。

## 源码入口

- `dist/app.mjs` 连接本地脑图引擎、工具栏和属性面板。
- `engine/editor-markers.mjs` 保存原版旗帜、星形等图标及 XMind 标记映射。
- `dist/xmind.mjs` 读写 XMind 压缩包。主题映射参考 Simple Mind Map 源码的 `src/parse/xmind.js`。
- `dist/storage.mjs` 负责浏览器内的草稿恢复。
- `dist/vendor/` 存放 JSZip 3.10.1 的浏览器构建与许可证。

## 开源许可

本项目采用 MIT 许可证。[查看许可证](LICENSE)
