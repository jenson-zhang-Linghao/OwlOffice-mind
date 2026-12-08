# Mind Map Editor

[简体中文](README.md) · [English](README.en.md)

An open-source online mind map editor for XMind (`.xmind`) files. Create a mind map or open an existing one, edit it in your browser, and save it as an XMind workbook. Use it to plan a launch, organize meeting notes, or break down a project.

**[Try the English Demo](https://jenson-zhang-linghao.github.io/hump-office-mind/en/?demo=1)** · [Open the English Editor](https://jenson-zhang-linghao.github.io/hump-office-mind/en/) · [中文 Demo](https://jenson-zhang-linghao.github.io/hump-office-mind/?demo=1) · [中文编辑器](https://jenson-zhang-linghao.github.io/hump-office-mind/)

The demo opens a sample product launch map. Refresh to restore the sample, or save your edits as an `.xmind` file.

![English mind map editor with an outline, an editable product launch diagram, sheet tabs, and zoom controls](docs/screenshots/editor-en.png)

## Features

| Feature | What you can do |
| --- | --- |
| English and Simplified Chinese | Switch languages next to the sheet tabs. The editor keeps your draft and the original text of existing topics. |
| Topic editing | Add child and sibling topics, drag topics to reorganize the hierarchy, copy and paste, and collapse branches. Use the outline or search to find a topic. |
| Batch editing | Hold `Ctrl` or `⌘` to select individual topics or drag a selection box. Right-click a selected topic to insert content across the selection. |
| Topic content | Add notes, labels, web links, images, icons, stickers, and LaTeX formulas. Connect or group topics with relationships, summaries, and boundaries. |
| Layouts and styles | Choose a two-sided mind map, logic chart, org chart, catalog, or timeline. Switch map themes and customize individual topic fonts, shapes, and colors. |
| Sheets and navigation | Create multiple sheets in one file. Right-click a sheet tab to manage it. Drag the background to pan and use the status bar or mouse wheel to zoom. |
| XMind compatibility | Open modern XMind and XMind 8 files, edit them, and save in the modern `.xmind` format. The editor also keeps a recoverable browser draft. |

The [Chinese README](README.md#产品截图) includes screenshots of batch insertion and map theme previews.

## How it works

GitHub Pages serves the static application. The browser parses, edits, and packages XMind files locally.

1. **Import.** JSZip opens the workbook archive. The importer reads `content.json` from modern XMind files or `content.xml` from XMind 8 files and maps sheets, topics, styles, and resources to the editor's data model.
2. **Edit.** The Simple Mind Map engine maintained in this repository lays out topics, draws connections, and renders the SVG canvas. The outline and canvas share the current selection.
3. **Store a draft.** IndexedDB holds document data, the source archive for repackaging, and a file handle when the browser supports it. The editor can restore the draft in the same browser and site.
4. **Save.** The exporter merges edits into modern workbooks by sheet and topic ID, retains applicable source data and resources, and writes an `.xmind` archive. Browsers with file-write support can save back to the original file. Other browsers download the saved file.

### XMind compatibility

- The editor supports multiple sheets, topic hierarchies, images, plain text notes, labels, web links, and layouts and styles with matching XMind equivalents.
- Some flags, priorities, and progress indicators map to native XMind markers. The editor stores other icons and LaTeX formulas as extensions and restores them when reopened here.
- Some advanced objects, such as floating topics, can be retained from the original file. Saving an XMind 8 file converts it to the modern format and may change legacy layouts, styles, or advanced objects.

## Quick start

1. Start with the [English Demo](https://jenson-zhang-linghao.github.io/hump-office-mind/en/?demo=1) or open your own file in the [English Editor](https://jenson-zhang-linghao.github.io/hump-office-mind/en/).
2. Double-click a topic to edit its text. Press `Tab` to add a child topic or `Enter` to add a sibling. Hold `Ctrl` or `⌘` while dragging the background to select multiple topics.
3. Use **Save XMind** or `Ctrl/⌘ + S` to save. Use **Save XMind as** or `Ctrl/⌘ + Shift + S` to create a copy.

## Run locally

### Run with npm

With Node.js 22 or later, run the following command to start the editor on your machine.

```sh
npx @hump-office/mind
```

Open the [English editor](http://127.0.0.1:49382/en/) or the [Chinese editor](http://127.0.0.1:49382/). Use `npx @hump-office/mind --port 8080` to select a different port.

### Run from source

Clone the repository and serve `dist/` over HTTP.

```sh
git clone https://github.com/jenson-zhang-Linghao/hump-office-mind.git
cd hump-office-mind
python3 -m http.server 49382 --bind 127.0.0.1 --directory dist
```

After editing the engine, page template, or translations, run the build to regenerate the engine bundle, English page, and sitemap.

```sh
npm ci
npm run build
```

| Source | Purpose |
| --- | --- |
| [`dist/app.mjs`](dist/app.mjs) | Workspace state, menus, and file commands. |
| [`dist/xmind.mjs`](dist/xmind.mjs) | XMind import, data mapping, and export. |
| [`dist/storage.mjs`](dist/storage.mjs) | IndexedDB storage for drafts. |
| [`dist/index.html`](dist/index.html) and [`dist/i18n.mjs`](dist/i18n.mjs) | Chinese page template and English translations. |
| [`scripts/build-locales.mjs`](scripts/build-locales.mjs) | English page, localized search metadata, and sitemap generation. |
| [`engine/browser.mjs`](engine/browser.mjs) | Engine entry point and plugin registration. |
| [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) | Build and deploy to GitHub Pages after a push to `main`. |

## License

This project uses the MIT license. [License](LICENSE)

The repository includes a copy of Simple Mind Map 0.9.0, JSZip for workbook archives, and KaTeX for formulas. Each third-party component retains its own license. [Simple Mind Map](https://github.com/wanglin2/mind-map) · [Engine license](engine/LICENSE) · [JSZip license](dist/vendor/jszip.LICENSE.markdown)
